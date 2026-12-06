from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


VerificationOutcomeType = Literal["Verified", "Needs Rework", "Unable to Confirm"]
RecurrenceDecisionType = Literal["confirmed", "rejected"]


class RepairAssignRequest(BaseModel):
    crew_id: str
    due_date: str = Field(min_length=8, max_length=30)
    notes: str = ""
    contract_override_note: Optional[str] = None


class RepairReassignRequest(BaseModel):
    crew_id: str


class RepairProgressRequest(BaseModel):
    status: Literal["In Progress", "Awaiting Verification"]
    notes: Optional[str] = None
    after_image_urls: Optional[list[str]] = None


class RepairReopenRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=1000)


class RepairTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    inspection_id: str
    crew_id: str
    assigned_by: str
    assignment_date: datetime
    due_date: str
    contract_override_note: Optional[str] = None
    status: str
    notes: str
    created_at: datetime
    is_sample: bool
    is_overdue: bool = False


class RepairEvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    repair_task_id: str
    before_image_url: str
    after_image_urls: list[str]
    notes: str
    uploaded_by: str
    uploaded_at: datetime
    is_sample: bool


class VerificationDecisionCreate(BaseModel):
    outcome: VerificationOutcomeType
    reason: str = Field(min_length=3, max_length=1000)


class VerificationDecisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    repair_task_id: str
    inspection_id: str
    outcome: str
    reason: str
    reviewer_id: str
    reviewer_name: str
    decided_at: datetime
    is_sample: bool


class RecurrenceFlagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    new_inspection_id: str
    prior_inspection_id: str
    prior_repair_task_id: str
    road_id: str
    distance_meters: float
    status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    reason: Optional[str] = None
    created_at: datetime
    is_sample: bool
    new_inspection_code: Optional[str] = None
    prior_inspection_code: Optional[str] = None
    prior_inspection_date: Optional[str] = None
    prior_repair_status: Optional[str] = None
    prior_repair_due_date: Optional[str] = None
    prior_after_image_urls: list[str] = Field(default_factory=list)
    road_code: Optional[str] = None
    road_name: Optional[str] = None


class RecurrenceReviewRequest(BaseModel):
    decision: RecurrenceDecisionType
    reason: str = Field(min_length=3, max_length=1000)
