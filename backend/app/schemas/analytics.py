from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class AnalyticsSummaryOut(BaseModel):
    org_id: str
    total_inspections: int
    by_status: dict[str, int]
    by_priority_band: dict[str, int]
    by_verification_outcome: dict[str, int]
    by_detection_review_status: dict[str, int]
    high_or_critical_count: int
    pending_repairs_count: int
    overdue_repairs_count: int
    awaiting_verification_count: int
    verified_count: int
    pending_recurrence_flags: int
    confirmed_recurrence_flags: int
    possible_recurrence_cases: int


class ActivityEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    entity_type: str
    entity_id: str
    actor_id: str
    actor_name: str
    actor_role: str
    action: str
    from_status: Optional[str] = None
    to_status: Optional[str] = None
    reason: Optional[str] = None
    summary: str
    created_at: datetime
    is_sample: bool


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    recipient_role: Optional[str] = None
    recipient_user_id: Optional[str] = None
    title: str
    body: str
    entity_url: str
    read: bool
    created_at: datetime
    is_sample: bool
