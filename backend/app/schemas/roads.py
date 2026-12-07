from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


ResponsibilityType = Literal["client_owned", "contract", "external"]
RoadImportance = Literal["Low", "Medium", "High"]


class RoadCreate(BaseModel):
    code: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=200)
    geometry_geojson: Optional[dict[str, Any]] = None
    responsibility_type: ResponsibilityType
    contract_reference: Optional[str] = Field(default=None, max_length=120)
    coverage_start: Optional[str] = Field(default=None, max_length=30)
    coverage_end: Optional[str] = Field(default=None, max_length=30)
    road_importance: RoadImportance = "Medium"
    notes: Optional[str] = None


class RoadUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=2, max_length=50)
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    geometry_geojson: Optional[dict[str, Any]] = None
    responsibility_type: Optional[ResponsibilityType] = None
    contract_reference: Optional[str] = Field(default=None, max_length=120)
    coverage_start: Optional[str] = Field(default=None, max_length=30)
    coverage_end: Optional[str] = Field(default=None, max_length=30)
    road_importance: Optional[RoadImportance] = None
    notes: Optional[str] = None


class RoadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    code: str
    name: str
    geometry_geojson: Optional[dict[str, Any]] = None
    responsibility_type: ResponsibilityType
    contract_reference: Optional[str] = None
    coverage_start: Optional[str] = None
    coverage_end: Optional[str] = None
    road_importance: RoadImportance
    notes: Optional[str] = None
    created_at: datetime
    is_sample: bool
    responsibility_disclaimer: str = (
        "Responsibility is recorded as entered by your organisation. ROADWISE AI does not verify legal permission."
    )
