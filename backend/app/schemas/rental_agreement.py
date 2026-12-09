
from pydantic import BaseModel, Field, ConfigDict
from datetime import date, datetime
from decimal import Decimal
from typing import Optional


class RentalAgreementCreate(BaseModel):
    property_id: int
    tenant_id: int
    start_date: date
    end_date: date
    monthly_rent: Decimal = Field(gt=0)
    security_deposit: Decimal = Field(ge=0)
    rent_due_day: int = Field(ge=1, le=31)


class RentalAgreementUpdate(BaseModel):
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    monthly_rent: Optional[Decimal] = Field(default=None, gt=0)
    security_deposit: Optional[Decimal] = Field(default=None, ge=0)
    rent_due_day: Optional[int] = Field(default=None, ge=1, le=31)


class RentalAgreementResponse(BaseModel):
    id: int
    property_id: int
    tenant_id: int
    start_date: date
    end_date: date
    monthly_rent: Decimal
    security_deposit: Decimal
    rent_due_day: int
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
