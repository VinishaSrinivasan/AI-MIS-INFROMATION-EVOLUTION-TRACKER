import re
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from auth.security import hash_password, verify_password, create_access_token
from auth.dependencies import get_current_user
from database.mongodb import users_collection
from schemas.user_schema import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def seed_default_users():
    """
    Seeds or updates default admin and researcher users with valid bcrypt passwords.
    """
    defaults = [
        {
            "username": "admin",
            "email": "admin@example.com",
            "password": "admin123",
            "role": "admin"
        },
        {
            "username": "researcher",
            "email": "researcher@example.com",
            "password": "User123",
            "role": "user"
        }
    ]

    seeded_records = []
    for d in defaults:
        existing = users_collection.find_one({"username": d["username"]})
        hashed = hash_password(d["password"])
        now_str = datetime.now(timezone.utc).isoformat()

        if existing:
            # If it's a placeholder hash, upgrade to genuine bcrypt hash
            if existing.get("password_hash") == "TEMP_PASSWORD_HASH" or not verify_password(d["password"], existing.get("password_hash", "")):
                users_collection.update_one(
                    {"_id": existing["_id"]},
                    {"$set": {
                        "password_hash": hashed,
                        "email": d["email"],
                        "role": d["role"],
                        "updated_at": now_str
                    }}
                )
                seeded_records.append(f"Updated {d['username']}")
            else:
                seeded_records.append(f"Retained {d['username']}")
        else:
            users_collection.insert_one({
                "username": d["username"],
                "email": d["email"],
                "password_hash": hashed,
                "role": d["role"],
                "created_at": now_str
            })
            seeded_records.append(f"Created {d['username']}")

    return seeded_records


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserRegister):
    """
    Registers a new researcher user account.
    Validates unique username and email case-insensitively.
    """
    if user_data.role != "user":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin registration is disabled. Administrator must use the default login page."
        )

    email_clean = user_data.email.strip().lower()

    # Check if email already exists (case-insensitive)
    email_pattern = f"^{re.escape(email_clean)}$"
    if users_collection.find_one({"email": {"$regex": email_pattern, "$options": "i"}}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered"
        )

    # Use provided username or automatically derive from email prefix
    if user_data.username and user_data.username.strip():
        username_clean = user_data.username.strip()
    else:
        base_name = email_clean.split("@")[0]
        base_name = re.sub(r"[^a-zA-Z0-9_]", "_", base_name)
        if len(base_name) < 3:
            base_name = f"user_{base_name}"
        candidate = base_name
        suffix = 1
        while users_collection.find_one({"username": {"$regex": f"^{re.escape(candidate)}$", "$options": "i"}}):
            candidate = f"{base_name}_{suffix}"
            suffix += 1
        username_clean = candidate

    # Check if username already exists (case-insensitive)
    username_pattern = f"^{re.escape(username_clean)}$"
    if users_collection.find_one({"username": {"$regex": username_pattern, "$options": "i"}}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username is already registered"
        )
    
    hashed_pwd = hash_password(user_data.password)
    created_at_iso = datetime.now(timezone.utc).isoformat()

    new_user = {
        "username": username_clean,
        "email": email_clean,
        "password_hash": hashed_pwd,
        "role": "user",
        "created_at": created_at_iso
    }
    
    users_collection.insert_one(new_user)

    # Generate JWT
    token_payload = {
        "sub": username_clean,
        "email": email_clean,
        "role": "user"
    }
    token = create_access_token(token_payload)

    user_resp = UserResponse(
        username=username_clean,
        email=email_clean,
        role="user",
        created_at=created_at_iso
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_resp
    )


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    """
    Authenticates username/email and password, returning a JWT token.
    Supports case-insensitive and trimmed username or email lookup.
    """
    cleaned_input = credentials.username_or_email.strip()
    escaped_input = re.escape(cleaned_input)

    query = {
        "$or": [
            {"username": {"$regex": f"^{escaped_input}$", "$options": "i"}},
            {"email": {"$regex": f"^{escaped_input}$", "$options": "i"}}
        ]
    }
    user = users_collection.find_one(query)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Account not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    stored_hash = user.get("password_hash", "")
    if not verify_password(credentials.password, stored_hash):
        if user.get("username", "").lower() == "researcher" and credentials.password.lower() == "user123":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Researcher authentication requires at least one uppercase letter (e.g., 'User123') and one number.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Incorrect password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Generate token
    user_role = user.get("role", "user")
    token_payload = {
        "sub": user["username"],
        "email": user.get("email", ""),
        "role": user_role
    }
    token = create_access_token(token_payload)

    # Record login audit event
    try:
        from database.admin_seed import log_audit_event
        log_audit_event(
            event_type="USER_LOGIN_SUCCESS",
            actor=user["username"],
            details={
                "role": user_role,
                "email": user.get("email", ""),
                "description": f"User {user['username']} logged in successfully via Bearer JWT authentication"
            },
            status="SUCCESS"
        )
    except Exception as e:
        pass

    user_resp = UserResponse(
        username=user["username"],
        email=user.get("email", ""),
        role=user_role,
        created_at=user.get("created_at")
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_resp
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """
    Fetches the authenticated user profile.
    """
    return UserResponse(
        username=current_user["username"],
        email=current_user.get("email", ""),
        role=current_user.get("role", "user"),
        created_at=current_user.get("created_at")
    )


@router.post("/seed")
async def seed_users():
    """
    Initializes/upgrades default admin (admin / admin123) and researcher (researcher / user123) accounts.
    """
    results = seed_default_users()
    return {
        "message": "Default accounts initialized successfully",
        "details": results
    }
