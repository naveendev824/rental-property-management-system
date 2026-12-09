
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    Date,
    Numeric,
    String,
    DateTime
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class RentalAgreement(Base):
    __tablename__ = "rental_agreements"

    id = Column(Integer, primary_key=True, index=True)

    property_id = Column(
        Integer,
        ForeignKey("properties.id"),
        nullable=False
    )

    tenant_id = Column(
        Integer,
        ForeignKey("tenants.id"),
        nullable=False
    )

    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)

    monthly_rent = Column(Numeric(10, 2), nullable=False)

    security_deposit = Column(Numeric(10, 2), nullable=False)

    rent_due_day = Column(Integer, nullable=False)

    status = Column(
        String,
        default="Active",
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    payments = relationship("Payment", back_populates="agreement")
    maintenance_requests = relationship(
        "MaintenanceRequest",
        back_populates="agreement"
    )
