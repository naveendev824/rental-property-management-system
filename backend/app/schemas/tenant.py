
from pydantic import BaseModel
from typing import Optional


class TenantCreate(BaseModel):
    user_id: int
    phone: str
    address: str
    emergency_contact: Optional[str] = None


class TenantResponse(BaseModel):
    id: int
    user_id: int
    phone: str
    address: str
    emergency_contact: Optional[str]

    class Config:
        from_attributes = True


class TenantUpdate(BaseModel):
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
