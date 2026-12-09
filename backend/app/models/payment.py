from sqlalchemy import (
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint(
            "agreement_id",
            "payment_month",
            name="uq_payment_agreement_month"
        ),
        CheckConstraint("amount > 0", name="ck_payment_amount_positive"),
        CheckConstraint(
            "status IN ('Pending', 'Paid')",
            name="ck_payment_status"
        ),
        CheckConstraint(
            "(status = 'Pending' AND payment_method IS NULL AND payment_date IS NULL) "
            "OR (status = 'Paid' AND payment_method IS NOT NULL AND payment_date IS NOT NULL)",
            name="ck_payment_status_details"
        ),
        CheckConstraint(
            "payment_method IS NULL OR payment_method IN "
            "('Cash', 'Bank Transfer', 'UPI', 'Other')",
            name="ck_payment_method"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    agreement_id = Column(
        Integer,
        ForeignKey("rental_agreements.id"),
        nullable=False,
        index=True
    )
    payment_month = Column(Date, nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    status = Column(String, nullable=False, default="Pending")
    payment_method = Column(String, nullable=True)
    payment_date = Column(Date, nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    agreement = relationship("RentalAgreement", back_populates="payments")
