import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class UserRegister(BaseModel):
    username: Optional[str] = Field(None, max_length=50, description="Optional username; auto-generated from email if not provided")
    email: str = Field(
        ...,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
        description="Valid email address"
    )
    password: str = Field(..., min_length=6, description="Password with minimum 6 characters")
    role: Literal["user"] = Field(
        default="user",
        description="Role can only be 'user' (researcher). Admin registration is restricted."
    )

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter (A-Z).")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one number (0-9).")
        return v


class UserLogin(BaseModel):
    username_or_email: str = Field(..., description="Username or email address")
    password: str = Field(..., description="User account password")


class UserResponse(BaseModel):
    username: str
    email: str
    role: str
    created_at: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None
