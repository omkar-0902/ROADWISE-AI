from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.rbac import ALL_ROLES, Role
from app.core.security import create_access_token, hash_password, verify_password
from app.models.domain import Invitation, Organisation, User
from app.schemas.auth import (
    AcceptInviteRequest,
    LoginRequest,
    OrganisationOut,
    RegisterOrgRequest,
    TokenResponse,
    UserOut,
)
from app.services.audit import log_activity


router = APIRouter(prefix="/auth", tags=["auth"])


def _make_initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "U"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


@router.post("/register-org", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_organisation(payload: RegisterOrgRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    org = Organisation(
        name=payload.org_name.strip(),
        region=payload.region.strip(),
        is_sample=False,
    )
    db.add(org)
    db.flush()

    owner = User(
        org_id=org.id,
        name=payload.owner_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role=Role.OWNER.value,
        status="active",
        avatar_initials=_make_initials(payload.owner_name),
        is_sample=False,
    )
    db.add(owner)
    db.flush()

    log_activity(
        db=db,
        org_id=org.id,
        entity_type="team",
        entity_id=org.id,
        actor=owner,
        action="organisation.registered",
        summary=f"Created organisation workspace {org.name}",
    )
    db.commit()
    db.refresh(org)
    db.refresh(owner)

    token = create_access_token(user_id=owner.id, org_id=org.id, role=owner.role)
    return TokenResponse(
        access_token=token,
        user=UserOut.model_validate(owner),
        organisation=OrganisationOut.model_validate(org),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is {user.status}.",
        )
    if payload.role is not None:
        requested_role = payload.role.strip()
        if requested_role != user.role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Selected role '{requested_role}' does not match this account's role ('{user.role}').",
            )

    org = db.query(Organisation).filter(Organisation.id == user.org_id).first()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organisation not found.")

    user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, org_id=user.org_id, role=user.role)
    return TokenResponse(
        access_token=token,
        user=UserOut.model_validate(user),
        organisation=OrganisationOut.model_validate(org),
    )


@router.post("/accept-invite", response_model=TokenResponse)
def accept_invite(payload: AcceptInviteRequest, db: Session = Depends(get_db)):
    invite = db.query(Invitation).filter(Invitation.token == payload.token).first()
    if invite is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation token not found.")
    if invite.accepted_at is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation has already been accepted.")

    if invite.role == Role.OWNER.value or invite.role not in {r.value for r in ALL_ROLES}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation specifies a role that cannot be assigned.",
        )

    email = invite.email.strip().lower()
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    org = db.query(Organisation).filter(Organisation.id == invite.org_id).first()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organisation not found.")

    user = User(
        org_id=invite.org_id,
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role=invite.role,
        status="active",
        avatar_initials=_make_initials(payload.name),
        is_sample=invite.is_sample,
    )
    db.add(user)
    invite.accepted_at = datetime.now(timezone.utc)
    db.flush()

    log_activity(
        db=db,
        org_id=invite.org_id,
        entity_type="team",
        entity_id=user.id,
        actor=user,
        action="team.invite_accepted",
        summary=f"{user.name} accepted invitation as {user.role}",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, org_id=user.org_id, role=user.role)
    return TokenResponse(
        access_token=token,
        user=UserOut.model_validate(user),
        organisation=OrganisationOut.model_validate(org),
    )


@router.get("/me", response_model=TokenResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org = db.query(Organisation).filter(Organisation.id == current_user.org_id).first()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organisation not found.")

    fresh_token = create_access_token(
        user_id=current_user.id,
        org_id=current_user.org_id,
        role=current_user.role,
    )
    return TokenResponse(
        access_token=fresh_token,
        user=UserOut.model_validate(current_user),
        organisation=OrganisationOut.model_validate(org),
    )
