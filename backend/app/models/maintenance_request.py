from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class MaintenanceRequest(Base):
    __tablename__ = "maintenance_requests"
    __table_args__ = (
        CheckConstraint(
            "status IN ('Submitted', 'In Progress', 'Completed', 'Rejected')",
            name="ck_maintenance_request_status"
        ),
        CheckConstraint(
            "priority IN ('Low', 'Medium', 'High', 'Urgent')",
            name="ck_maintenance_request_priority"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    agreement_id = Column(
        Integer,
        ForeignKey("rental_agreements.id"),
        nullable=False,
        index=True
    )
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    priority = Column(String(20), nullable=False, default="Medium")
    status = Column(String(20), nullable=False, default="Submitted")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now()
    )

    agreement = relationship(
        "RentalAgreement",
        back_populates="maintenance_requests"
    )
