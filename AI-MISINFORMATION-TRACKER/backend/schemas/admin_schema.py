from typing import Optional
from pydantic import BaseModel, Field

class CreateUserCredential(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., min_length=6)
    role: str = "user"
    clearance: Optional[str] = "Level 2 (Intelligence)"
    title: Optional[str] = "Disinformation Researcher"

class UpdateUserStatus(BaseModel):
    status: str  # "active" or "suspended"

class ResetUserPassword(BaseModel):
    new_password: str = Field(..., min_length=6)
