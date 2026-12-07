import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.core.database import get_db
from app.core.rbac import Permission, Role
from app.models.domain import Crew, CrewMember, Invitation, User
from app.schemas.auth import (
    CrewOut,
    CrewUpsertRequest,
    InvitationOut,
    InviteCreateRequest,
    MemberRoleUpdate,
    MemberStatusUpdate,
    UserOut,
)
from app.services.audit import log_activity


router = APIRouter(prefix="/team", tags=["team"])


def _serialize_crew(crew: Crew) -> CrewOut:
    return CrewOut(
        id=crew.id,
        org_id=crew.org_id,
        name=crew.name,
        member_ids=[m.user_id for m in crew.members],
        created_at=crew.created_at,
        is_sample=crew.is_sample,
    )


def _serialize_invitation(invite: Invitation) -> InvitationOut:
    out = InvitationOut.model_validate(invite)
    out.invite_url = f"/accept-invite?token={invite.token}"
    return out


@router.get("/users", response_model=list[UserOut])
def list_users(
    current_user: User = Depends(require_permission(Permission.TEAM_VIEW)),
    db: Session = Depends(get_db),
):
    return (
        db.query(User)
        .filter(User.org_id == current_user.org_id)
        .order_by(User.created_at.asc())
        .all()
    )


@router.get("/invitations", response_model=list[InvitationOut])
def list_invitations(
    current_user: User = Depends(require_permission(Permission.TEAM_VIEW)),
    db: Session = Depends(get_db),
):
    invites = (
        db.query(Invitation)
        .filter(Invitation.org_id == current_user.org_id)
        .order_by(Invitation.created_at.desc())
        .all()
    )
    return [_serialize_invitation(inv) for inv in invites]


@router.post("/invitations", response_model=InvitationOut, status_code=status.HTTP_201_CREATED)
def invite_member(
    payload: InviteCreateRequest,
    current_user: User = Depends(require_permission(Permission.TEAM_MANAGE_MEMBERS)),
    db: Session = Depends(get_db),
):
    if payload.role == Role.OWNER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The 'owner' role cannot be assigned through an invitation.",
        )
    if payload.role == Role.ADMIN and current_user.role != Role.OWNER.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the organisation owner can invite admins.",
        )

    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    invite = Invitation(
        org_id=current_user.org_id,
        email=email,
        name=payload.name.strip(),
        role=payload.role.value,
        token=secrets.token_urlsafe(24),
        created_by=current_user.id,
        is_sample=False,
    )
    db.add(invite)
    db.flush()

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=invite.id,
        actor=current_user,
        action="team.member_invited",
        summary=f"Invited {email} as {payload.role.value}",
    )
    db.commit()
    db.refresh(invite)
    return _serialize_invitation(invite)


@router.patch("/users/{user_id}/role", response_model=UserOut)
def update_member_role(
    user_id: str,
    payload: MemberRoleUpdate,
    current_user: User = Depends(require_permission(Permission.TEAM_MANAGE_MEMBERS)),
    db: Session = Depends(get_db),
):
    target = get_org_record_or_404(db, User, user_id, current_user.org_id, label="User")
    if target.id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot change your own role.")

    if (
        target.role in (Role.OWNER.value, Role.ADMIN.value)
        or payload.role in (Role.OWNER, Role.ADMIN)
    ) and current_user.role != Role.OWNER.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the organisation owner can assign or modify owner/admin roles.",
        )

    old_role = target.role
    target.role = payload.role.value
    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=target.id,
        actor=current_user,
        action="team.role_changed",
        summary=f"Changed {target.name}'s role from {old_role} to {target.role}",
    )
    db.commit()
    db.refresh(target)
    return target


@router.patch("/users/{user_id}/status", response_model=UserOut)
def update_member_status(
    user_id: str,
    payload: MemberStatusUpdate,
    current_user: User = Depends(require_permission(Permission.TEAM_MANAGE_MEMBERS)),
    db: Session = Depends(get_db),
):
    target = get_org_record_or_404(db, User, user_id, current_user.org_id, label="User")
    if target.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot deactivate your own account.",
        )
    if target.role in (Role.OWNER.value, Role.ADMIN.value) and current_user.role != Role.OWNER.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the organisation owner can change status of owners or admins.",
        )

    target.status = payload.status
    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=target.id,
        actor=current_user,
        action="team.status_changed",
        summary=f"Set {target.name} status to {target.status}",
    )
    db.commit()
    db.refresh(target)
    return target


@router.get("/crews", response_model=list[CrewOut])
def list_crews(
    current_user: User = Depends(require_permission(Permission.TEAM_VIEW, Permission.REPAIR_VIEW_ASSIGNED)),
    db: Session = Depends(get_db),
):
    crews = (
        db.query(Crew)
        .filter(Crew.org_id == current_user.org_id)
        .order_by(Crew.created_at.asc())
        .all()
    )
    return [_serialize_crew(c) for c in crews]


@router.post("/crews", response_model=CrewOut, status_code=status.HTTP_201_CREATED)
def create_crew(
    payload: CrewUpsertRequest,
    current_user: User = Depends(require_permission(Permission.TEAM_MANAGE_CREWS, Permission.TEAM_MANAGE_MEMBERS)),
    db: Session = Depends(get_db),
):
    crew = Crew(org_id=current_user.org_id, name=payload.name.strip(), is_sample=False)
    db.add(crew)
    db.flush()

    _sync_crew_members(db, crew, payload.member_ids, current_user.org_id)
    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=crew.id,
        actor=current_user,
        action="team.crew_created",
        summary=f"Created crew {crew.name} with {len(payload.member_ids)} member(s)",
    )
    db.commit()
    db.refresh(crew)
    return _serialize_crew(crew)


@router.put("/crews/{crew_id}", response_model=CrewOut)
@router.patch("/crews/{crew_id}", response_model=CrewOut)
def update_crew(
    crew_id: str,
    payload: CrewUpsertRequest,
    current_user: User = Depends(require_permission(Permission.TEAM_MANAGE_CREWS, Permission.TEAM_MANAGE_MEMBERS)),
    db: Session = Depends(get_db),
):
    crew = get_org_record_or_404(db, Crew, crew_id, current_user.org_id, label="Crew")
    crew.name = payload.name.strip()
    _sync_crew_members(db, crew, payload.member_ids, current_user.org_id)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=crew.id,
        actor=current_user,
        action="team.crew_updated",
        summary=f"Updated crew {crew.name}",
    )
    db.commit()
    db.refresh(crew)
    return _serialize_crew(crew)


def _sync_crew_members(db: Session, crew: Crew, member_ids: list[str], org_id: str) -> None:
    unique_ids = list(dict.fromkeys(member_ids))
    if unique_ids:
        valid_users = (
            db.query(User)
            .filter(User.org_id == org_id, User.id.in_(unique_ids))
            .all()
        )
        valid_map = {u.id: u for u in valid_users}
        if len(valid_map) != len(unique_ids):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more crew members were not found in your organisation.",
            )
        for uid, u in valid_map.items():
            if u.role != Role.FIELD_INSPECTOR.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"User {u.name} has role '{u.role}'; only field_inspector users can be linked to a crew.",
                )

    db.query(CrewMember).filter(CrewMember.org_id == org_id, CrewMember.crew_id == crew.id).delete()
    db.flush()
    for uid in unique_ids:
        db.add(CrewMember(org_id=org_id, crew_id=crew.id, user_id=uid))
    db.flush()
