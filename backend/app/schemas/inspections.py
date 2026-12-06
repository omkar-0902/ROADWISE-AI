from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.repairs import (
    RecurrenceFlagOut,
    RepairEvidenceOut,
    RepairTaskOut,
    VerificationDecisionOut,
)
from app.schemas.roads import RoadOut


class SubmitterSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    role: str


class CrewSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str


SeverityType = Literal["Low", "Moderate", "High"]
AiSeverityType = Literal["none", "low", "medium", "high"]
DetectionSeverityType = Literal["low", "medium", "high"]
SensitivePlaceType = Literal["school", "hospital", "other"]
LocationSource = Literal["gps", "manual_pin"]


class BboxSchema(BaseModel):
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    w: float = Field(gt=0.0, le=1.0)
    h: float = Field(gt=0.0, le=1.0)


class InspectionAssignmentCreate(BaseModel):
    road_id: str
    assignee_id: str
    due_date: Optional[str] = None
    note: Optional[str] = None


class InspectionAssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    road_id: str
    assignee_id: str
    assigned_by: str
    due_date: Optional[str] = None
    note: Optional[str] = None
    status: str
    created_at: datetime
    is_sample: bool


class InspectionCreate(BaseModel):
    road_id: str
    image_url: str = Field(min_length=1, max_length=500)
    thumbnail_url: Optional[str] = Field(default=None, max_length=500)
    image_width: int = Field(default=1280, ge=1)
    image_height: int = Field(default=720, ge=1)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_source: LocationSource = "gps"
    chainage: Optional[str] = Field(default=None, max_length=100)
    inspection_date: str = Field(min_length=8, max_length=30)
    notes: str = ""
    severity: Optional[SeverityType] = None
    sensitive_places: list[SensitivePlaceType] = Field(default_factory=list)
    sensitive_place_note: Optional[str] = None
    assignment_id: Optional[str] = None
    run_ai_detection: bool = True


class InspectionReviewInputsUpdate(BaseModel):
    severity: Optional[SeverityType] = None
    sensitive_places: Optional[list[SensitivePlaceType]] = None
    sensitive_place_note: Optional[str] = None
    notes: Optional[str] = None


class DetectionRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    inspection_id: str
    provider: str
    model_name: str
    model_version: str
    status: str
    duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    annotated_image_url: Optional[str] = None
    raw_response: Optional[dict[str, Any]] = None
    mock: bool = False
    created_at: datetime
    is_sample: bool
    no_detection_message: Optional[str] = None
    suggestion_notice: str = (
        "AI detections are suggestions only and require human review before repair assignment."
    )


class DetectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    inspection_id: str
    run_id: Optional[str] = None
    source: str
    class_label: str
    confidence: Optional[float] = None
    area_percent: Optional[float] = None
    severity: Optional[str] = None
    bbox: dict[str, float]
    original_bbox: Optional[dict[str, float]] = None
    review_status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    is_sample: bool


class DetectionReviewRequest(BaseModel):
    action: Literal["confirm", "reject", "adjust"]
    bbox: Optional[BboxSchema] = None


class BulkDetectionReviewRequest(BaseModel):
    detection_ids: list[str] = Field(min_length=1)
    action: Literal["confirm", "reject"]


class ManualDetectionCreate(BaseModel):
    bbox: BboxSchema
    class_label: str = Field(default="pothole", min_length=1, max_length=80)
    severity: Optional[DetectionSeverityType] = None


class PrioritySnapshotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    inspection_id: str
    score: int
    band: str
    factors: dict[str, int]
    computed_at: datetime
    is_sample: bool
    disclaimer: str = "Prototype decision-support score"


class InspectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    code: str
    image_url: str
    thumbnail_url: Optional[str] = None
    image_width: int
    image_height: int
    latitude: float
    longitude: float
    location_source: str
    road_id: str
    chainage: Optional[str] = None
    inspection_date: str
    notes: str
    submitted_by: str
    submitted_at: datetime
    status: str
    severity: Optional[str] = None
    ai_suggested_severity: Optional[str] = None
    sensitive_places: list[str]
    sensitive_place_note: Optional[str] = None
    unable_to_confirm_flag: Optional[dict[str, Any]] = None
    is_sample: bool


class InspectionDetailOut(BaseModel):
    inspection: InspectionOut
    road: RoadOut
    submitter: SubmitterSummaryOut
    is_repair_eligible: bool
    priority: Optional[PrioritySnapshotOut] = None
    latest_run: Optional[DetectionRunOut] = None
    detections: list[DetectionOut] = Field(default_factory=list)
    repair_task: Optional[RepairTaskOut] = None
    crew: Optional[CrewSummaryOut] = None
    evidence: Optional[RepairEvidenceOut] = None
    verification_decisions: list[VerificationDecisionOut] = Field(default_factory=list)
    recurrence_flags: list[RecurrenceFlagOut] = Field(default_factory=list)
    is_overdue: bool = False
    ai_disclaimer: str = "AI results are suggestions only; human confirmation is required."


class PaginatedInspectionsOut(BaseModel):
    items: list[InspectionDetailOut]
    total: int
    page: int
    page_size: int


class InspectionMapMarkerOut(BaseModel):
    id: str
    code: str
    latitude: float
    longitude: float
    priority_score: int
    priority_band: str
    status: str
    severity: Optional[str] = None
    ai_suggested_severity: Optional[str] = None
    road_id: str
    road_code: str
    road_name: str
    responsibility_type: str
    is_repair_eligible: bool
    is_overdue: bool


class UploadImageResponse(BaseModel):
    image_url: str
    filename: str
    content_type: str
    size_bytes: int
    image_width: int
    image_height: int


class DetectEndpointItemOut(BaseModel):
    bbox: dict[str, int]
    confidence: Optional[float] = None
    area_percent: float
    severity: DetectionSeverityType


class DetectEndpointResponse(BaseModel):
    has_pothole: bool
    detection_count: int
    overall_severity: AiSeverityType
    detections: list[DetectEndpointItemOut]
