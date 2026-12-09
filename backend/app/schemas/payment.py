from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


PaymentMethod = Literal["Cash", "Bank Transfer", "UPI", "Other"]
PaymentStatus = Literal["Pending", "Paid", "Overdue"]


class PaymentCreate(BaseModel):
    agreement_id: int = Field(gt=0)
    payment_month: date
    amount: Optional[Decimal] = Field(
        default=None,
        gt=0,
        max_digits=10,
        decimal_places=2
    )
    status: Literal["Pending", "Paid"] = "Pending"
    payment_method: Optional[PaymentMethod] = None
    payment_date: Optional[date] = None

    @model_validator(mode="after")
    def validate_payment_record(self):
        if self.payment_month.day != 1:
            raise ValueError("payment_month must be the first day of a month")

        if self.status == "Paid" and (
            self.payment_method is None or self.payment_date is None
        ):
            raise ValueError("Paid payments require a method and payment date")

        if self.status == "Pending" and (
            self.payment_method is not None or self.payment_date is not None
        ):
            raise ValueError("Pending payments cannot have payment details")

        if self.payment_date is not None and self.payment_date > date.today():
            raise ValueError("payment_date cannot be in the future")

        return self


class PaymentUpdate(BaseModel):
    status: Optional[Literal["Pending", "Paid"]] = None
    payment_method: Optional[PaymentMethod] = None
    payment_date: Optional[date] = None

    @model_validator(mode="after")
    def validate_payment_date(self):
        if self.status is None and "status" in self.model_fields_set:
            raise ValueError("status cannot be null")
        if self.payment_date is not None and self.payment_date > date.today():
            raise ValueError("payment_date cannot be in the future")
        return self


class PaymentResponse(BaseModel):
    id: int
    agreement_id: int
    payment_month: date
    amount: Decimal
    status: PaymentStatus
    payment_method: Optional[PaymentMethod]
    payment_date: Optional[date]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
