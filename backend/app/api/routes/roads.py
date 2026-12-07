from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_org_record_or_404, require_permission
from app.core.database import get_db
from app.core.rbac import Permission
from app.models.domain import Road, User
from app.schemas.roads import RoadCreate, RoadOut, RoadUpdate
from app.services.audit import log_activity


router = APIRouter(prefix="/roads", tags=["roads"])


@router.get("", response_model=list[RoadOut])
def list_roads(
    current_user: User = Depends(require_permission(Permission.ROADS_VIEW)),
    db: Session = Depends(get_db),
):
    return (
        db.query(Road)
        .filter(Road.org_id == current_user.org_id)
        .order_by(Road.code.asc())
        .all()
    )


@router.get("/{road_id}", response_model=RoadOut)
def get_road(
    road_id: str,
    current_user: User = Depends(require_permission(Permission.ROADS_VIEW)),
    db: Session = Depends(get_db),
):
    return get_org_record_or_404(db, Road, road_id, current_user.org_id, label="Road")


@router.post("", response_model=RoadOut, status_code=status.HTTP_201_CREATED)
def create_road(
    payload: RoadCreate,
    current_user: User = Depends(require_permission(Permission.ROADS_MANAGE)),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    existing = (
        db.query(Road)
        .filter(Road.org_id == current_user.org_id, Road.code == code)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Road code '{code}' already exists in your organisation.",
        )

    road = Road(
        org_id=current_user.org_id,
        code=code,
        name=payload.name.strip(),
        geometry_geojson=payload.geometry_geojson,
        responsibility_type=payload.responsibility_type,
        contract_reference=payload.contract_reference,
        coverage_start=payload.coverage_start,
        coverage_end=payload.coverage_end,
        road_importance=payload.road_importance,
        notes=payload.notes,
        is_sample=False,
    )
    db.add(road)
    db.flush()

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="road",
        entity_id=road.id,
        actor=current_user,
        action="road.created",
        summary=f"Added road {road.code} ({road.name}) — {road.responsibility_type}",
    )
    db.commit()
    db.refresh(road)
    return road


@router.patch("/{road_id}", response_model=RoadOut)
def update_road(
    road_id: str,
    payload: RoadUpdate,
    current_user: User = Depends(require_permission(Permission.ROADS_MANAGE)),
    db: Session = Depends(get_db),
):
    road = get_org_record_or_404(db, Road, road_id, current_user.org_id, label="Road")

    if payload.code is not None:
        new_code = payload.code.strip().upper()
        if new_code != road.code:
            dup = (
                db.query(Road)
                .filter(Road.org_id == current_user.org_id, Road.code == new_code, Road.id != road.id)
                .first()
            )
            if dup is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Road code '{new_code}' already exists in your organisation.",
                )
            road.code = new_code

    for field in (
        "name",
        "geometry_geojson",
        "responsibility_type",
        "contract_reference",
        "coverage_start",
        "coverage_end",
        "road_importance",
        "notes",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(road, field, val.strip() if isinstance(val, str) else val)

    log_activity(
        db=db,
        org_id=current_user.org_id,
        entity_type="road",
        entity_id=road.id,
        actor=current_user,
        action="road.updated",
        summary=f"Updated road {road.code} ({road.responsibility_type})",
    )
    db.commit()
    db.refresh(road)
    return road
