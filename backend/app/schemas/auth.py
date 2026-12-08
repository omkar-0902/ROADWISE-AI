from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.core.rbac import Role


class OrganisationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    region: str
    created_at: datetime
    is_sample: bool


class OrganisationUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    region: Optional[str] = Field(default=None, max_length=200)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    name: str
    email: str
    role: Role
    status: str
    last_active_at: datetime
    avatar_initials: str
    is_sample: bool


class RegisterOrgRequest(BaseModel):
    org_name: str = Field(min_length=2, max_length=200)
    region: str = Field(default="", max_length=200)
    owner_name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    organisation: OrganisationOut


class InviteCreateRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    name: str = Field(default="", max_length=150)
    role: Role


class InvitationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    org_id: str
    email: str
    name: str
    role: Role
    token: str
    invite_url: str = ""
    created_by: str
    created_at: datetime
    accepted_at: Optional[datetime] = None
    is_sample: bool


class AcceptInviteRequest(BaseModel):
    token: str = Field(min_length=6)
    name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8, max_length=128)


class MemberRoleUpdate(BaseModel):
    role: Role


class MemberStatusUpdate(BaseModel):
    status: Literal["active", "deactivated"]


class CrewUpsertRequest(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    lead_id: Optional[str] = None
    member_ids: list[str] = Field(default_factory=list)


class CrewOut(BaseModel):
    id: str
    org_id: str
    name: str
    lead_id: Optional[str] = None
    member_ids: list[str]
    created_at: datetime
    is_sample: bool
