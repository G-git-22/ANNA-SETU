"""Family Demands endpoints with validation workflow."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import FamilyDemand, ReliefCentre, User
from app.schemas.operations import (
    FamilyDemandCreate,
    FamilyDemandResponse,
    FamilyDemandUpdate,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/demands", tags=["Family Demands"])


def _to_response(d: FamilyDemand) -> FamilyDemandResponse:
    return FamilyDemandResponse(
        id=d.id,
        centre_id=d.centre_id,
        ward_or_community=d.ward_or_community,
        total_families=d.total_families,
        vulnerable_members=d.vulnerable_members,
        daily_ration_kg=float(d.daily_ration_kg),
        urgency_level=d.urgency_level,
        is_validated=d.is_validated,
        last_verified_at=d.last_verified_at,
        created_at=d.created_at,
    )


@router.get("", response_model=list[FamilyDemandResponse])
def list_demands(
    centre_id: int | None = None,
    urgency: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[FamilyDemandResponse]:
    query = db.query(FamilyDemand)
    if centre_id is not None:
        query = query.filter(FamilyDemand.centre_id == centre_id)
    if urgency:
        query = query.filter(FamilyDemand.urgency_level == urgency)
    return [_to_response(d) for d in query.order_by(FamilyDemand.id.desc()).offset(offset).limit(limit).all()]


@router.post("", response_model=FamilyDemandResponse, status_code=status.HTTP_201_CREATED)
def create_demand(
    payload: FamilyDemandCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> FamilyDemandResponse:
    centre = db.query(ReliefCentre).filter(ReliefCentre.id == payload.centre_id).first()
    if centre is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relief centre not found.")

    existing = (
        db.query(FamilyDemand)
        .filter(
            FamilyDemand.centre_id == payload.centre_id,
            FamilyDemand.ward_or_community == payload.ward_or_community.strip(),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Demand record already exists for this centre and community.",
        )

    demand = FamilyDemand(
        centre_id=payload.centre_id,
        ward_or_community=payload.ward_or_community.strip(),
        total_families=payload.total_families,
        vulnerable_members=payload.vulnerable_members,
        daily_ration_kg=payload.daily_ration_kg,
        urgency_level=payload.urgency_level,
    )
    db.add(demand)
    db.flush()
    record_audit_log(
        db,
        action="demand.created",
        resource_type="family_demand",
        resource_id=demand.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(demand)
    return _to_response(demand)


@router.patch("/{demand_id}", response_model=FamilyDemandResponse)
def update_demand(
    demand_id: int,
    payload: FamilyDemandUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> FamilyDemandResponse:
    demand = db.query(FamilyDemand).filter(FamilyDemand.id == demand_id).first()
    if demand is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demand record not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(demand, field, value)

    record_audit_log(
        db,
        action="demand.updated",
        resource_type="family_demand",
        resource_id=demand.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(demand)
    return _to_response(demand)


@router.post("/{demand_id}/validate", response_model=FamilyDemandResponse)
def validate_demand(
    demand_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> FamilyDemandResponse:
    """Mark a family demand record as field-verified."""
    demand = db.query(FamilyDemand).filter(FamilyDemand.id == demand_id).first()
    if demand is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demand record not found.")

    demand.is_validated = True
    demand.validated_by_id = current_user.id
    demand.last_verified_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="demand.validated",
        resource_type="family_demand",
        resource_id=demand.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(demand)
    return _to_response(demand)
