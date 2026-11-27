from typing import List, Union, Optional
from fastapi import Depends, HTTPException, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from auth.security import decode_access_token
from database.mongodb import users_collection

security_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    token_query: Optional[str] = Query(None, alias="token")
) -> dict:
    """
    Validates JWT Bearer token from Authorization header or URL query parameter,
    and retrieves the user document from MongoDB.
    """
    token = None
    if credentials and credentials.credentials:
        token = credentials.credentials
    elif token_query:
        token = token_query

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials or token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials or token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    username: str = payload.get("sub")
    if username is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token payload is missing subject identifier",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user = users_collection.find_one({"username": username})
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found in system",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Exclude MongoDB internal _id or convert to string for safety
    user["_id"] = str(user["_id"])
    return user


def require_role(allowed_roles: Union[str, List[str]]):
    """
    Dependency factory to enforce Role-Based Access Control (RBAC).
    Allowed roles can be a single role string or list of permitted roles.
    """
    if isinstance(allowed_roles, str):
        permitted_roles = [allowed_roles]
    else:
        permitted_roles = list(allowed_roles)

    async def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = current_user.get("role", "user")
        if user_role not in permitted_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Operation requires {permitted_roles} role, your role is '{user_role}'"
            )
        return current_user

    return role_checker
