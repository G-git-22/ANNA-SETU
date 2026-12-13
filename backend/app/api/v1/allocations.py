"""Transactional Food Allocation endpoints with stock and demand integrity checks."""

from decimal import Decimal
import json
import threading
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import apply_org_scope, assert_org_access, get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import (
    Allocation,
    AllocationRun,
    CommodityAllocation,
    FamilyDemand,
    FoodResource,
    ReliefCentre,
    StockMovement,
    User,
)
from app.optimization.allocator import (
    CentreDemand,
    CentreNutritionalDemand,
    CommodityBatch,
    solve_allocation,
    solve_multicommodity_allocation,
)
from app.schemas.operations import (
    AllocationItemResponse,
    AllocationRunCreate,
    AllocationRunResponse,
    CentreNutritionalOutcomeResponse,
    CommodityAllocationLineResponse,
    MultiCommodityAllocationRequest,
    MultiCommodityAllocationResponse,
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
    current_user: User = Depends(get_current_user),
) -> list[AllocationRunResponse]:
    """View historical allocation runs with eager-loaded centre allocations."""
    runs = (
        apply_org_scope(db.query(AllocationRun), AllocationRun, current_user)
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
    current_user: User = Depends(get_current_user),
) -> AllocationRunResponse:
    run = (
        db.query(AllocationRun)
        .options(joinedload(AllocationRun.allocations).joinedload(Allocation.centre))
        .filter(AllocationRun.id == run_id)
        .first()
    )
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Allocation run not found.")
    assert_org_access(run, current_user)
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
        apply_org_scope(db.query(ReliefCentre), ReliefCentre, current_user)
        .filter(ReliefCentre.affected_families > 0)
        .order_by(ReliefCentre.id.asc())
        .all()
    )
    if not centres:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active relief centres with positive demand are registered.",
        )

    total_stock_pool = apply_org_scope(db.query(FoodResource), FoodResource, current_user).all()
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
        organization_id=current_user.organization_id,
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


def _parse_package_sizes(csv_str: str) -> tuple[int, ...]:
    sizes = []
    for part in csv_str.split(","):
        part = part.strip()
        if part.isdigit() and int(part) > 0:
            sizes.append(int(part))
    return tuple(sorted(set(sizes))) or (1, 2, 5)


@router.post(
    "/multicommodity",
    response_model=MultiCommodityAllocationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_multicommodity_allocation_run(
    payload: MultiCommodityAllocationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> MultiCommodityAllocationResponse:
    """Execute transactional FEFO multi-commodity nutritional optimization with OR-Tools CP-SAT."""
    with _ALLOCATION_LOCK:
        return _execute_multicommodity_run(payload, db, current_user)


def _execute_multicommodity_run(
    payload: MultiCommodityAllocationRequest,
    db: Session,
    current_user: User,
) -> MultiCommodityAllocationResponse:
    if payload.idempotency_key:
        existing_run = (
            db.query(AllocationRun)
            .filter(AllocationRun.run_code == payload.idempotency_key.strip())
            .first()
        )
        if existing_run is not None:
            saved_expl = json.loads(existing_run.explanation_json or "{}")
            saved_nutri = json.loads(existing_run.nutritional_summary_json or "{}")
            return MultiCommodityAllocationResponse(
                id=existing_run.id,
                run_code=existing_run.run_code,
                solver_status=saved_expl.get("solver_status", existing_run.status),
                used_ortools=bool(saved_expl.get("used_ortools", True)),
                enforce_fefo=bool(saved_expl.get("enforce_fefo", payload.enforce_fefo)),
                total_available_kg=float(existing_run.total_available_kg),
                total_allocated_kg=float(existing_run.total_allocated_kg),
                total_demand_kg=float(saved_nutri.get("total_demand_kg", 0.0)),
                fairness_index=float(existing_run.fairness_index),
                category_totals_kg=saved_nutri.get("category_totals_kg", {}),
                warnings=saved_expl.get("warnings", []),
                explanation_summary=saved_expl.get("explanation_summary", ""),
                centre_outcomes=[
                    CentreNutritionalOutcomeResponse(**item)
                    for item in saved_nutri.get("centre_outcomes", [])
                ],
                commodity_lines=[
                    CommodityAllocationLineResponse(**item)
                    for item in saved_expl.get("commodity_lines", [])
                ],
                created_at=existing_run.created_at,
            )

    centre_query = apply_org_scope(db.query(ReliefCentre), ReliefCentre, current_user).filter(
        ReliefCentre.affected_families > 0
    )
    if payload.centre_ids:
        centre_query = centre_query.filter(ReliefCentre.id.in_(payload.centre_ids))
    centres = centre_query.order_by(ReliefCentre.id.asc()).all()
    if not centres:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active relief centres with positive demand are available.",
        )

    res_query = apply_org_scope(db.query(FoodResource), FoodResource, current_user).filter(
        FoodResource.available_kg > 0
    )
    if payload.resource_ids:
        res_query = res_query.filter(FoodResource.id.in_(payload.resource_ids))
    resources = (
        res_query.order_by(FoodResource.expiry_window_days.asc(), FoodResource.id.asc())
        .with_for_update()
        .all()
    )
    if not resources:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No positive-stock food resource batches are available for allocation.",
        )

    # Aggregate vulnerable members & demographic counts per centre from FamilyDemand if registered
    vuln_by_centre: dict[int, int] = {}
    adults_by_centre: dict[int, int] = {}
    children_by_centre: dict[int, int] = {}
    infants_by_centre: dict[int, int] = {}
    days_by_centre: dict[int, int] = {}
    demands_rows = (
        db.query(FamilyDemand)
        .filter(FamilyDemand.centre_id.in_([c.id for c in centres]))
        .all()
    )
    for drow in demands_rows:
        vuln_by_centre[drow.centre_id] = vuln_by_centre.get(drow.centre_id, 0) + int(drow.vulnerable_members)
        adults_by_centre[drow.centre_id] = adults_by_centre.get(drow.centre_id, 0) + int(drow.adults_count)
        children_by_centre[drow.centre_id] = children_by_centre.get(drow.centre_id, 0) + int(drow.children_count)
        infants_by_centre[drow.centre_id] = infants_by_centre.get(drow.centre_id, 0) + int(drow.infants_count)
        days_by_centre[drow.centre_id] = max(days_by_centre.get(drow.centre_id, 5), int(drow.coverage_days))

    batches = [
        CommodityBatch(
            resource_id=r.id,
            sku=r.sku,
            item_name=r.item_name,
            category=r.category,
            available_kg=int(Decimal(r.available_kg)),
            expiry_window_days=r.expiry_window_days,
            kcal_per_kg=r.kcal_per_kg,
            protein_g_per_kg=r.protein_g_per_kg,
            package_sizes=_parse_package_sizes(r.package_sizes_csv),
            is_perishable=r.is_perishable,
            min_reserve_kg=int(Decimal(r.min_reserve_kg)),
        )
        for r in resources
        if int(Decimal(r.available_kg)) > 0
    ]
    if not batches:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Available stock is under 1 kg per batch; integer kg allocation cannot proceed.",
        )

    centre_inputs = [
        CentreNutritionalDemand(
            centre_id=c.id,
            centre_code=c.code,
            centre_name=c.name,
            families=c.affected_families,
            vulnerable_members=vuln_by_centre.get(c.id, 0),
            adults_count=adults_by_centre.get(c.id, 0),
            children_count=children_by_centre.get(c.id, 0),
            infants_count=infants_by_centre.get(c.id, 0),
            coverage_days=days_by_centre.get(c.id, 5),
            priority_weight=float(c.priority_weight),
        )
        for c in centres
    ]

    outcome = solve_multicommodity_allocation(
        batches,
        centre_inputs,
        min_kcal_per_family=payload.min_kcal_per_family,
        min_protein_g_per_family=payload.min_protein_g_per_family,
        enforce_fefo=payload.enforce_fefo,
    )

    if outcome.total_allocated_kg <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=outcome.explanation_summary or "Multi-commodity optimization produced zero feasible allocation.",
        )

    run_code = (
        payload.idempotency_key.strip()
        if payload.idempotency_key
        else f"MCRUN-{uuid.uuid4().hex[:8].upper()}"
    )

    centre_outcomes_dump = [
        {
            "centre_id": o.centre_id,
            "centre_code": o.centre_code,
            "centre_name": o.centre_name,
            "demand_kg": float(o.demand_kg),
            "allocated_kg": float(o.allocated_kg),
            "satisfaction_percent": o.satisfaction_percent,
            "kcal_provided": o.kcal_provided,
            "kcal_target": o.kcal_target,
            "kcal_coverage_percent": o.kcal_coverage_percent,
            "protein_g_provided": o.protein_g_provided,
            "protein_target_g": o.protein_target_g,
            "protein_coverage_percent": o.protein_coverage_percent,
            "rationale": o.rationale,
        }
        for o in outcome.centre_outcomes
    ]
    commodity_lines_dump = [
        {
            "centre_id": ln.centre_id,
            "centre_code": ln.centre_code,
            "centre_name": ln.centre_name,
            "resource_id": ln.resource_id,
            "sku": ln.sku,
            "item_name": ln.item_name,
            "category": ln.category,
            "allocated_kg": float(ln.allocated_kg),
            "expiry_window_days": ln.expiry_window_days,
            "kcal_provided": ln.kcal_provided,
            "protein_g_provided": ln.protein_g_provided,
            "packaging_config_count": ln.packaging_config_count,
            "sample_kit_breakdown": ln.sample_kit_breakdown,
            "rationale": ln.rationale,
        }
        for ln in outcome.commodity_lines
    ]

    explanation_payload = {
        "solver_status": outcome.solver_status,
        "used_ortools": outcome.used_ortools,
        "enforce_fefo": outcome.enforce_fefo,
        "warnings": outcome.warnings,
        "explanation_summary": outcome.explanation_summary,
        "commodity_lines": commodity_lines_dump,
    }
    nutritional_payload = {
        "total_demand_kg": float(outcome.total_demand_kg),
        "category_totals_kg": outcome.category_totals_kg,
        "centre_outcomes": centre_outcomes_dump,
    }

    run = AllocationRun(
        organization_id=current_user.organization_id,
        run_code=run_code,
        objective="multicommodity-fefo" if payload.enforce_fefo else "multicommodity-maxmin",
        total_available_kg=Decimal(outcome.total_available_kg),
        total_allocated_kg=Decimal(outcome.total_allocated_kg),
        fairness_index=Decimal(str(outcome.fairness_index)),
        status="completed",
        explanation_json=json.dumps(explanation_payload),
        nutritional_summary_json=json.dumps(nutritional_payload),
        created_by_id=current_user.id,
    )

    res_by_id = {r.id: r for r in resources}
    deduct_by_res: dict[int, Decimal] = {}
    for ln in outcome.commodity_lines:
        deduct_by_res[ln.resource_id] = deduct_by_res.get(ln.resource_id, Decimal("0")) + Decimal(ln.allocated_kg)

    try:
        db.add(run)
        db.flush()

        for co in outcome.centre_outcomes:
            db.add(
                Allocation(
                    run_id=run.id,
                    centre_id=co.centre_id,
                    demand_kg=Decimal(co.demand_kg),
                    allocated_kg=Decimal(co.allocated_kg),
                    satisfaction_percent=Decimal(str(co.satisfaction_percent)),
                )
            )

        for ln in outcome.commodity_lines:
            db.add(
                CommodityAllocation(
                    run_id=run.id,
                    centre_id=ln.centre_id,
                    resource_id=ln.resource_id,
                    category=ln.category,
                    allocated_kg=Decimal(ln.allocated_kg),
                    expiry_window_days_at_run=ln.expiry_window_days,
                    kcal_provided=ln.kcal_provided,
                    protein_g_provided=ln.protein_g_provided,
                    packaging_config_count=ln.packaging_config_count,
                    rationale=ln.rationale,
                )
            )

        for res_id, amt in deduct_by_res.items():
            res = res_by_id[res_id]
            if amt > Decimal(res.available_kg):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Insufficient stock on {res.sku} during transactional lock.",
                )
            res.available_kg = Decimal(res.available_kg) - amt
            db.add(
                StockMovement(
                    resource_id=res.id,
                    delta_kg=-amt,
                    reason=f"FEFO multi-commodity allocation {run.run_code}",
                    performed_by_id=current_user.id,
                )
            )

        record_audit_log(
            db,
            action="allocation.multicommodity_created",
            resource_type="allocation_run",
            resource_id=run.id,
            user_id=current_user.id,
            details={
                "run_code": run.run_code,
                "allocated_kg": outcome.total_allocated_kg,
                "solver_status": outcome.solver_status,
                "enforce_fefo": payload.enforce_fefo,
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(run)
    return MultiCommodityAllocationResponse(
        id=run.id,
        run_code=run.run_code,
        solver_status=outcome.solver_status,
        used_ortools=outcome.used_ortools,
        enforce_fefo=outcome.enforce_fefo,
        total_available_kg=float(outcome.total_available_kg),
        total_allocated_kg=float(outcome.total_allocated_kg),
        total_demand_kg=float(outcome.total_demand_kg),
        fairness_index=outcome.fairness_index,
        category_totals_kg=outcome.category_totals_kg,
        warnings=outcome.warnings,
        explanation_summary=outcome.explanation_summary,
        centre_outcomes=[CentreNutritionalOutcomeResponse(**item) for item in centre_outcomes_dump],
        commodity_lines=[CommodityAllocationLineResponse(**item) for item in commodity_lines_dump],
        created_at=run.created_at,
    )
