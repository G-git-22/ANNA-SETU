"""Transactional Food Allocation endpoints with stock and demand integrity checks."""

from decimal import Decimal
import threading
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import (
    Allocation,
    AllocationRun,
    FoodResource,
    ReliefCentre,
    StockMovement,
    User,
)
from app.optimization.allocator import CentreDemand, solve_allocation
from app.schemas.operations import (
    AllocationItemResponse,
    AllocationRunCreate,
    AllocationRunResponse,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/allocations", tags=["Allocations"])
_ALLOCATION_LOCK = threading.Lock()


def _compute_jain_fairness(ratios: list[float]) -> float:
    if not ratios:
        return 0.0
    sum_r = sum(ratios)
    sum_r2 = sum(r * r for r in ratios)
    if sum_r2 == 0:
        return 0.0
    return round(((sum_r * sum_r) / (len(ratios) * sum_r2)) * 100.0, 2)


def _run_to_response(run: AllocationRun) -> AllocationRunResponse:
    return AllocationRunResponse(
        id=run.id,
        run_code=run.run_code,
        objective=run.objective,
        total_available_kg=float(run.total_available_kg),
        total_allocated_kg=float(run.total_allocated_kg),
        fairness_index=float(run.fairness_index),
        status=run.status,
        created_at=run.created_at,
        allocations=[
            AllocationItemResponse(
                centre_id=a.centre_id,
                centre_code=a.centre.code if a.centre else "",
                centre_name=a.centre.name if a.centre else "",
                demand_kg=float(a.demand_kg),
                allocated_kg=float(a.allocated_kg),
                satisfaction_percent=float(a.satisfaction_percent),
            )
            for a in run.allocations
        ],
    )


@router.get("", response_model=list[AllocationRunResponse])
def list_allocation_runs(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[AllocationRunResponse]:
    """View historical allocation runs with eager-loaded centre allocations."""
    runs = (
        db.query(AllocationRun)
        .options(joinedload(AllocationRun.allocations).joinedload(Allocation.centre))
        .order_by(AllocationRun.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [_run_to_response(r) for r in runs]


@router.get("/{run_id}", response_model=AllocationRunResponse)
def get_allocation_run(
    run_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> AllocationRunResponse:
    run = (
        db.query(AllocationRun)
        .options(joinedload(AllocationRun.allocations).joinedload(Allocation.centre))
        .filter(AllocationRun.id == run_id)
        .first()
    )
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Allocation run not found.")
    return _run_to_response(run)


@router.post("", response_model=AllocationRunResponse, status_code=status.HTTP_201_CREATED)
def create_allocation_run(
    payload: AllocationRunCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> AllocationRunResponse:
    """Compute and persist a multi-table allocation run inside a database transaction."""
    with _ALLOCATION_LOCK:
        return _execute_allocation_run(payload, db, current_user)


def _execute_allocation_run(
    payload: AllocationRunCreate,
    db: Session,
    current_user: User,
) -> AllocationRunResponse:
    if payload.idempotency_key:
        existing_run = (
            db.query(AllocationRun)
            .options(joinedload(AllocationRun.allocations).joinedload(Allocation.centre))
            .filter(AllocationRun.run_code == payload.idempotency_key.strip())
            .first()
        )
        if existing_run is not None:
            return _run_to_response(existing_run)

    centres = (
        db.query(ReliefCentre)
        .filter(ReliefCentre.affected_families > 0)
        .order_by(ReliefCentre.id.asc())
        .all()
    )
    if not centres:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active relief centres with positive demand are registered.",
        )

    total_stock_pool = db.query(FoodResource).all()
    if total_stock_pool:
        aggregate_available = sum(Decimal(r.available_kg) for r in total_stock_pool)
        if payload.available_kg > aggregate_available:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Requested allocation exceeds total available inventory across warehouses.",
            )

    resource: FoodResource | None = None
    if payload.resource_id is not None:
        resource = (
            db.query(FoodResource)
            .filter(FoodResource.id == payload.resource_id)
            .with_for_update()
            .first()
        )
        if resource is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food resource not found.")
        if payload.available_kg > Decimal(resource.available_kg):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Requested allocation exceeds available stock for this resource.",
            )

    demands = [
        CentreDemand(
            centre_code=c.code,
            families=c.affected_families,
            priority_weight=float(c.priority_weight),
        )
        for c in centres
    ]
    strategy: Literal["equal", "proportional", "max-min"] = (
        "max-min" if payload.objective in ("max-min", "jain-index") else payload.objective
    )
    results = solve_allocation(int(payload.available_kg), demands, strategy=strategy)

    ratios: list[float] = []
    total_allocated = Decimal("0")
    centre_by_code = {c.code: c for c in centres}
    allocation_rows: list[Allocation] = []

    for res in results:
        centre = centre_by_code[res.centre_code]
        demand_kg = Decimal(centre.affected_families * 25)
        alloc_kg = Decimal(res.allocated_units)
        sat_pct = (
            min(Decimal("100.00"), (alloc_kg / demand_kg * Decimal("100")).quantize(Decimal("0.01")))
            if demand_kg > 0
            else Decimal("100.00")
        )
        ratios.append(float(sat_pct) / 100.0)
        total_allocated += alloc_kg
        allocation_rows.append(
            Allocation(
                centre_id=centre.id,
                demand_kg=demand_kg,
                allocated_kg=alloc_kg,
                satisfaction_percent=sat_pct,
            )
        )

    fairness = Decimal(str(_compute_jain_fairness(ratios)))
    run_code = (
        payload.idempotency_key.strip()
        if payload.idempotency_key
        else f"RUN-{uuid.uuid4().hex[:8].upper()}"
    )
    run = AllocationRun(
        run_code=run_code,
        objective=payload.objective,
        total_available_kg=payload.available_kg,
        total_allocated_kg=total_allocated,
        fairness_index=fairness,
        status="completed",
        created_by_id=current_user.id,
    )

    try:
        db.add(run)
        db.flush()
        for row in allocation_rows:
            row.run_id = run.id
            db.add(row)

        if resource is not None:
            resource.available_kg = Decimal(resource.available_kg) - total_allocated
            db.add(
                StockMovement(
                    resource_id=resource.id,
                    delta_kg=-total_allocated,
                    reason=f"Allocated in {run.run_code}",
                    performed_by_id=current_user.id,
                )
            )

        record_audit_log(
            db,
            action="allocation.run_created",
            resource_type="allocation_run",
            resource_id=run.id,
            user_id=current_user.id,
            details={"run_code": run.run_code, "allocated_kg": str(total_allocated)},
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(run)
    return _run_to_response(run)
