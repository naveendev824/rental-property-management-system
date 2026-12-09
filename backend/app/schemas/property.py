
from pydantic import BaseModel
from typing import Optional
from decimal import Decimal


class PropertyCreate(BaseModel):
    property_name: str
    property_type: str
    address: str
    city: str
    state: str
    pin_code: str
    bedrooms: int
    bathrooms: int
    monthly_rent: Decimal
    security_deposit: Decimal
    description: Optional[str] = None


class PropertyResponse(BaseModel):
    id: int
    owner_id: int
    property_name: str
    property_type: str
    address: str
    city: str
    state: str
    pin_code: str
    bedrooms: int
    bathrooms: int
    monthly_rent: Decimal
    security_deposit: Decimal
    description: Optional[str]
    status: str

    class Config:
        from_attributes = True

class PropertyUpdate(BaseModel):
    property_name: Optional[str] = None
    property_type: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pin_code: Optional[str] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    monthly_rent: Optional[Decimal] = None
    security_deposit: Optional[Decimal] = None
    description: Optional[str] = None
    status: Optional[str] = None

