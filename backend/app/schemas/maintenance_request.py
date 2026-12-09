from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


MaintenancePriority = Literal["Low", "Medium", "High", "Urgent"]
MaintenanceStatus = Literal[
    "Submitted",
    "In Progress",
    "Completed",
    "Rejected"
]


class MaintenanceRequestCreate(BaseModel):
    agreement_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=150)
    description: str = Field(min_length=1, max_length=5000)
    priority: MaintenancePriority = "Medium"


class MaintenanceRequestStatusUpdate(BaseModel):
    status: Literal["In Progress", "Completed", "Rejected"]


class MaintenanceRequestResponse(BaseModel):
    id: int
    agreement_id: int
    property_id: int
    tenant_id: int
    title: str
    description: str
    priority: MaintenancePriority
    status: MaintenanceStatus
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
