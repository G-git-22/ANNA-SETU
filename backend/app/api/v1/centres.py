"""Relief Centres CRUD and search endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import apply_org_scope, assert_org_access, get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import ReliefCentre, User
from app.schemas.operations import (
    ReliefCentreCreate,
    ReliefCentreResponse,
    ReliefCentreUpdate,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/centres", tags=["Relief Centres"])


def _to_response(c: ReliefCentre) -> ReliefCentreResponse:
    return ReliefCentreResponse(
        id=c.id,
        code=c.code,
        name=c.name,
        region=c.region,
        affected_families=c.affected_families,
        priority_weight=float(c.priority_weight),
        status=c.status,
        coordinator_name=c.coordinator_name,
        created_at=c.created_at,
    )


@router.get("", response_model=list[ReliefCentreResponse])
def list_centres(
    q: str | None = Query(default=None, max_length=100),
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ReliefCentreResponse]:
    """List or search relief centres with pagination."""
    query = apply_org_scope(db.query(ReliefCentre), ReliefCentre, current_user)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                ReliefCentre.name.ilike(pattern),
                ReliefCentre.code.ilike(pattern),
                ReliefCentre.region.ilike(pattern),
            )
        )
    if status_filter:
        query = query.filter(ReliefCentre.status == status_filter)
    centres = query.order_by(ReliefCentre.id.desc()).offset(offset).limit(limit).all()
    return [_to_response(c) for c in centres]


@router.get("/{centre_id}", response_model=ReliefCentreResponse)
def get_centre(
    centre_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReliefCentreResponse:
    centre = db.query(ReliefCentre).filter(ReliefCentre.id == centre_id).first()
    if centre is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relief centre not found.")
    assert_org_access(centre, current_user)
    return _to_response(centre)


@router.post("", response_model=ReliefCentreResponse, status_code=status.HTTP_201_CREATED)
def create_centre(
    payload: ReliefCentreCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> ReliefCentreResponse:
    code_norm = payload.code.strip().upper()
    if db.query(ReliefCentre).filter(ReliefCentre.code == code_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A relief centre with this code already exists.",
        )

    centre = ReliefCentre(
        organization_id=current_user.organization_id,
        code=code_norm,
        name=payload.name.strip(),
        region=payload.region.strip(),
        affected_families=payload.affected_families,
        priority_weight=payload.priority_weight,
        status=payload.status,
        coordinator_name=payload.coordinator_name.strip(),
    )
    db.add(centre)
    db.flush()
    record_audit_log(
        db,
        action="centre.created",
        resource_type="relief_centre",
        resource_id=centre.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(centre)
    return _to_response(centre)


@router.patch("/{centre_id}", response_model=ReliefCentreResponse)
def update_centre(
    centre_id: int,
    payload: ReliefCentreUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> ReliefCentreResponse:
    centre = db.query(ReliefCentre).filter(ReliefCentre.id == centre_id).first()
    if centre is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relief centre not found.")
    assert_org_access(centre, current_user)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(centre, field, value)

    record_audit_log(
        db,
        action="centre.updated",
        resource_type="relief_centre",
        resource_id=centre.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(centre)
    return _to_response(centre)


@router.delete("/{centre_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_centre(
    centre_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
) -> None:
    centre = db.query(ReliefCentre).filter(ReliefCentre.id == centre_id).first()
    if centre is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relief centre not found.")
    assert_org_access(centre, current_user)

    record_audit_log(
        db,
        action="centre.deleted",
        resource_type="relief_centre",
        resource_id=centre.id,
        user_id=current_user.id,
    )
    db.delete(centre)
    db.commit()
