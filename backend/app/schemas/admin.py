
from pydantic import BaseModel, EmailStr, Field


class OwnerCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str
    password: str = Field(min_length=8)


class UserStatusUpdate(BaseModel):
    is_active: bool
