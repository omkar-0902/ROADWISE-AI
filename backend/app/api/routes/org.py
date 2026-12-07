from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_permission
from app.core.database import get_db
from app.core.rbac import Permission
from app.models.domain import Organisation, User
from app.schemas.auth import OrganisationOut, OrganisationUpdate
from app.services.audit import log_activity


router = APIRouter(prefix="/org", tags=["organisation"])


@router.get("", response_model=OrganisationOut)
def get_organisation(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organisation).filter(Organisation.id == current_user.org_id).first()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organisation not found.")
    return org


@router.patch("", response_model=OrganisationOut)
def update_organisation(
    payload: OrganisationUpdate,
    current_user: User = Depends(require_permission(Permission.ORG_EDIT_PROFILE)),
    db: Session = Depends(get_db),
):
    org = db.query(Organisation).filter(Organisation.id == current_user.org_id).first()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organisation not found.")

    if payload.name is not None:
        org.name = payload.name.strip()
    if payload.region is not None:
        org.region = payload.region.strip()

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="team",
        entity_id=org.id,
        actor=current_user,
        action="organisation.updated",
        summary=f"Updated organisation profile ({org.name})",
    )
    db.commit()
    db.refresh(org)
    return org
