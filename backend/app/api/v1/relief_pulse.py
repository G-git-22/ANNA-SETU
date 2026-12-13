"""RELIEF PULSE — Live Humanitarian Redistribution API & Transfer State Machine."""

from dataclasses import asdict
from datetime import datetime, timezone
from decimal import Decimal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import (
    CentreOperationalEvent,
    CentreOperationalState,
    CentreTravelMatrix,
    RedistributionTransfer,
    ReliefCentre,
    User,
)
from app.optimization.redistribution import (
    CentrePulseInput,
    TravelEdge,
    evaluate_centre_shortage,
    optimize_redistribution,
)
from app.schemas.relief_pulse import (
    OperationalUpdateRequest,
    TransferCreateRequest,
    TransferResponse,
    TransferSimulationRequest,
    TravelMatrixUpsert,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/relief-pulse", tags=["Relief Pulse"])


def _ensure_state(db: Session, centre: ReliefCentre, lock: bool = False) -> CentreOperationalState:
    q = db.query(CentreOperationalState).filter(CentreOperationalState.centre_id == centre.id)
    if lock:
        q = q.with_for_update()
    state = q.first()
    if state is None:
        state = CentreOperationalState(
            centre_id=centre.id,
            current_stock_kg=Decimal("0.00"),
            minimum_reserve_kg=Decimal("500.00"),
            receiving_capacity_kg=Decimal("10000.00"),
            daily_demand_kg=Decimal(centre.affected_families * 25),
            vulnerable_families=int(centre.affected_families * 0.35),
            emergency_shortage_reported=(centre.status == "critical"),
        )
        db.add(state)
        db.flush()
    return state


def _load_pulse_inputs(db: Session) -> tuple[list[CentrePulseInput], list[TravelEdge]]:
    centres = db.query(ReliefCentre).order_by(ReliefCentre.id.asc()).all()
    inputs: list[CentrePulseInput] = []
    for c in centres:
        st = _ensure_state(db, c)
        inputs.append(
            CentrePulseInput(
                centre_id=c.id,
                centre_code=c.code,
                centre_name=c.name,
                current_stock_kg=float(st.current_stock_kg),
                minimum_reserve_kg=float(st.minimum_reserve_kg),
                receiving_capacity_kg=float(st.receiving_capacity_kg),
                daily_demand_kg=float(st.daily_demand_kg),
                priority_weight=float(c.priority_weight),
                vulnerable_families=st.vulnerable_families,
                emergency_shortage_reported=st.emergency_shortage_reported,
            )
        )

    edges = [
        TravelEdge(
            source_centre_id=e.source_centre_id,
            dest_centre_id=e.dest_centre_id,
            travel_time_hours=e.travel_time_hours,
            transport_capacity_kg=float(e.transport_capacity_kg),
            cost_per_kg=float(e.cost_per_kg),
        )
        for e in db.query(CentreTravelMatrix).all()
    ]
    return inputs, edges


def _transfer_to_response(t: RedistributionTransfer, centre_names: dict[int, str]) -> TransferResponse:
    return TransferResponse(
        id=t.id,
        transfer_code=t.transfer_code,
        source_centre_id=t.source_centre_id,
        source_centre_name=centre_names.get(t.source_centre_id, f"Centre #{t.source_centre_id}"),
        dest_centre_id=t.dest_centre_id,
        dest_centre_name=centre_names.get(t.dest_centre_id, f"Centre #{t.dest_centre_id}"),
        quantity_kg=float(t.quantity_kg),
        status=t.status,
        reason=t.reason,
        expected_shortage_reduction_kg=float(t.expected_shortage_reduction_kg),
        dispatched_at=t.dispatched_at,
        received_at=t.received_at,
        created_at=t.created_at,
    )


@router.get("/overview")
def get_relief_pulse_overview(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict[str, object]:
    """Return live centre shortage classification, recent events, and transfer queue."""
    inputs, _ = _load_pulse_inputs(db)
    db.commit()  # persist any newly initialized operational state rows
    statuses = [asdict(evaluate_centre_shortage(inp)) for inp in inputs]

    centres = db.query(ReliefCentre).all()
    name_map = {c.id: c.name for c in centres}

    transfers = (
        db.query(RedistributionTransfer)
        .order_by(RedistributionTransfer.id.desc())
        .limit(50)
        .all()
    )
    events = (
        db.query(CentreOperationalEvent)
        .order_by(CentreOperationalEvent.id.desc())
        .limit(25)
        .all()
    )

    return {
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "centres": statuses,
        "total_unmet_demand_kg": round(sum(s["stock_deficit_kg"] for s in statuses), 2),
        "total_transferable_surplus_kg": round(sum(s["transferable_surplus_kg"] for s in statuses), 2),
        "transfers": [_transfer_to_response(t, name_map).model_dump(mode="json") for t in transfers],
        "recent_events": [
            {
                "id": ev.id,
                "centre_id": ev.centre_id,
                "centre_name": name_map.get(ev.centre_id, f"Centre #{ev.centre_id}"),
                "event_type": ev.event_type,
                "delta_stock_kg": float(ev.delta_stock_kg),
                "delta_families": ev.delta_families,
                "notes": ev.notes,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in events
        ],
    }


@router.post("/events", status_code=status.HTTP_201_CREATED)
def record_operational_event(
    payload: OperationalUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> dict[str, object]:
    """Record a validated live centre update with idempotency and non-negative stock check."""
    if payload.idempotency_key:
        existing = (
            db.query(CentreOperationalEvent)
            .filter(CentreOperationalEvent.idempotency_key == payload.idempotency_key.strip())
            .first()
        )
        if existing is not None:
            return {"detail": "Duplicate event ignored via idempotency key.", "event_id": existing.id}

    centre = db.query(ReliefCentre).filter(ReliefCentre.id == payload.centre_id).first()
    if centre is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relief centre not found.")

    state = _ensure_state(db, centre, lock=True)

    new_stock = Decimal(state.current_stock_kg) + payload.delta_stock_kg
    if new_stock < Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Update rejected: centre stock cannot become negative.",
        )

    new_families = centre.affected_families + payload.delta_families
    if new_families < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Update rejected: affected families cannot become negative.",
        )

    state.current_stock_kg = new_stock
    centre.affected_families = new_families
    if payload.delta_families != 0 and payload.new_daily_demand_kg is None:
        state.daily_demand_kg = Decimal(new_families * 25)
    if payload.new_daily_demand_kg is not None:
        state.daily_demand_kg = payload.new_daily_demand_kg
    if payload.minimum_reserve_kg is not None:
        state.minimum_reserve_kg = payload.minimum_reserve_kg
    if payload.receiving_capacity_kg is not None:
        state.receiving_capacity_kg = payload.receiving_capacity_kg
    if payload.emergency_shortage_reported is not None:
        state.emergency_shortage_reported = payload.emergency_shortage_reported
    elif payload.event_type == "shortage_report":
        state.emergency_shortage_reported = True
    elif payload.event_type == "surplus_report":
        state.emergency_shortage_reported = False

    event = CentreOperationalEvent(
        centre_id=centre.id,
        event_type=payload.event_type,
        delta_stock_kg=payload.delta_stock_kg,
        delta_families=payload.delta_families,
        notes=payload.notes.strip(),
        idempotency_key=payload.idempotency_key.strip() if payload.idempotency_key else None,
        recorded_by_id=current_user.id,
    )
    db.add(event)
    db.flush()
    record_audit_log(
        db,
        action=f"relief_pulse.{payload.event_type}",
        resource_type="centre_operational_state",
        resource_id=centre.id,
        user_id=current_user.id,
        details={"delta_stock_kg": str(payload.delta_stock_kg), "delta_families": payload.delta_families},
    )
    db.commit()

    return {
        "event_id": event.id,
        "centre_id": centre.id,
        "current_stock_kg": float(state.current_stock_kg),
        "daily_demand_kg": float(state.daily_demand_kg),
    }


@router.post("/travel-matrix")
def upsert_travel_matrix(
    payload: TravelMatrixUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> dict[str, object]:
    """Configure administrator travel time, transport capacity, and cost between two centres."""
    if payload.source_centre_id == payload.dest_centre_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source and destination centres must differ.",
        )

    edge = (
        db.query(CentreTravelMatrix)
        .filter(
            CentreTravelMatrix.source_centre_id == payload.source_centre_id,
            CentreTravelMatrix.dest_centre_id == payload.dest_centre_id,
        )
        .first()
    )
    if edge is None:
        edge = CentreTravelMatrix(
            source_centre_id=payload.source_centre_id,
            dest_centre_id=payload.dest_centre_id,
            travel_time_hours=payload.travel_time_hours,
            transport_capacity_kg=payload.transport_capacity_kg,
            cost_per_kg=payload.cost_per_kg,
        )
        db.add(edge)
    else:
        edge.travel_time_hours = payload.travel_time_hours
        edge.transport_capacity_kg = payload.transport_capacity_kg
        edge.cost_per_kg = payload.cost_per_kg

    record_audit_log(
        db,
        action="relief_pulse.travel_matrix_updated",
        resource_type="centre_travel_matrix",
        user_id=current_user.id,
    )
    db.commit()
    return {"status": "saved"}


@router.post("/optimize")
def run_redistribution_optimizer(
    propose: bool = Query(default=True, description="Persist recommended transfers as PROPOSED"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator", "analyst")),
) -> dict[str, object]:
    """Run OR-Tools redistribution optimizer on live operational states."""
    inputs, edges = _load_pulse_inputs(db)
    plan = optimize_redistribution(inputs, edges)

    created_codes: list[str] = []
    if propose and plan.recommendations:
        role_name = current_user.role.name if current_user.role else ""
        if role_name not in ("admin", "coordinator"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only coordinators or admins can persist proposed transfers.",
            )
        for rec in plan.recommendations:
            code = f"TRF-{uuid.uuid4().hex[:8].upper()}"
            db.add(
                RedistributionTransfer(
                    transfer_code=code,
                    source_centre_id=rec.source_centre_id,
                    dest_centre_id=rec.dest_centre_id,
                    quantity_kg=Decimal(str(rec.quantity_kg)),
                    status="PROPOSED",
                    reason=rec.reason[:255],
                    expected_shortage_reduction_kg=Decimal(str(rec.expected_shortage_reduction_kg)),
                    proposed_by_id=current_user.id,
                )
            )
            created_codes.append(code)
        record_audit_log(
            db,
            action="relief_pulse.plan_proposed",
            resource_type="redistribution_transfer",
            user_id=current_user.id,
            details={"transfers_proposed": len(created_codes)},
        )
    db.commit()

    return {
        "is_simulation": False,
        "created_transfer_codes": created_codes,
        "plan": {
            "centre_statuses": [asdict(s) for s in plan.centre_statuses],
            "recommendations": [asdict(r) for r in plan.recommendations],
            "total_unmet_demand_before_kg": plan.total_unmet_demand_before_kg,
            "total_unmet_demand_after_kg": plan.total_unmet_demand_after_kg,
            "total_transferable_surplus_kg": plan.total_transferable_surplus_kg,
            "expected_shortage_reduction_kg": plan.expected_shortage_reduction_kg,
            "influencing_constraints": plan.influencing_constraints,
            "warnings": plan.warnings,
        },
    }


@router.post("/simulate")
def simulate_redistribution(
    payload: TransferSimulationRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict[str, object]:
    """Simulate demand/stock shifts in memory without mutating operational records."""
    inputs, edges = _load_pulse_inputs(db)
    sim_inputs: list[CentrePulseInput] = []
    for inp in inputs:
        sim_inputs.append(
            CentrePulseInput(
                centre_id=inp.centre_id,
                centre_code=inp.centre_code,
                centre_name=inp.centre_name,
                current_stock_kg=max(0.0, payload.stock_overrides.get(inp.centre_id, inp.current_stock_kg)),
                minimum_reserve_kg=inp.minimum_reserve_kg,
                receiving_capacity_kg=inp.receiving_capacity_kg,
                daily_demand_kg=max(0.0, payload.demand_overrides.get(inp.centre_id, inp.daily_demand_kg)),
                priority_weight=inp.priority_weight,
                vulnerable_families=inp.vulnerable_families,
                emergency_shortage_reported=inp.emergency_shortage_reported,
            )
        )

    plan = optimize_redistribution(sim_inputs, edges)
    return {
        "is_simulation": True,
        "plan": {
            "centre_statuses": [asdict(s) for s in plan.centre_statuses],
            "recommendations": [asdict(r) for r in plan.recommendations],
            "total_unmet_demand_before_kg": plan.total_unmet_demand_before_kg,
            "total_unmet_demand_after_kg": plan.total_unmet_demand_after_kg,
            "total_transferable_surplus_kg": plan.total_transferable_surplus_kg,
            "expected_shortage_reduction_kg": plan.expected_shortage_reduction_kg,
            "influencing_constraints": plan.influencing_constraints,
            "warnings": plan.warnings,
        },
    }


@router.post("/transfers", response_model=TransferResponse, status_code=status.HTTP_201_CREATED)
def propose_transfer(
    payload: TransferCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> TransferResponse:
    """Propose a manual inter-centre transfer without deducting stock yet."""
    if payload.source_centre_id == payload.dest_centre_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source and destination centres must differ.",
        )

    centres = db.query(ReliefCentre).filter(
        ReliefCentre.id.in_([payload.source_centre_id, payload.dest_centre_id])
    ).all()
    name_map = {c.id: c.name for c in centres}
    if len(name_map) < 2:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Centre not found.")

    if payload.idempotency_key:
        dup = (
            db.query(RedistributionTransfer)
            .filter(RedistributionTransfer.idempotency_key == payload.idempotency_key.strip())
            .first()
        )
        if dup is not None:
            return _transfer_to_response(dup, name_map)

    transfer = RedistributionTransfer(
        transfer_code=f"TRF-{uuid.uuid4().hex[:8].upper()}",
        source_centre_id=payload.source_centre_id,
        dest_centre_id=payload.dest_centre_id,
        quantity_kg=payload.quantity_kg,
        status="PROPOSED",
        reason=payload.reason.strip(),
        expected_shortage_reduction_kg=payload.quantity_kg,
        idempotency_key=payload.idempotency_key.strip() if payload.idempotency_key else None,
        proposed_by_id=current_user.id,
    )
    db.add(transfer)
    db.flush()
    record_audit_log(
        db,
        action="relief_pulse.transfer_proposed",
        resource_type="redistribution_transfer",
        resource_id=transfer.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(transfer)
    return _transfer_to_response(transfer, name_map)


@router.post("/transfers/{transfer_id}/{action}", response_model=TransferResponse)
def transition_transfer(
    transfer_id: int,
    action: str,
    returned_to_source: bool = Query(
        default=False,
        description="For 'fail' action: restore source stock only if goods physically returned to source",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> TransferResponse:
    """Execute human-approved transfer state transitions atomically with row locking."""
    transfer = (
        db.query(RedistributionTransfer)
        .filter(RedistributionTransfer.id == transfer_id)
        .with_for_update()
        .first()
    )
    if transfer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")

    centres = db.query(ReliefCentre).filter(
        ReliefCentre.id.in_([transfer.source_centre_id, transfer.dest_centre_id])
    ).all()
    centre_by_id = {c.id: c for c in centres}
    name_map = {c.id: c.name for c in centres}

    try:
        if action == "approve":
            if transfer.status != "PROPOSED":
                raise HTTPException(status_code=400, detail="Only PROPOSED transfers can be approved.")
            transfer.status = "APPROVED"
            transfer.approved_by_id = current_user.id

        elif action == "reject":
            if transfer.status != "PROPOSED":
                raise HTTPException(status_code=400, detail="Only PROPOSED transfers can be rejected.")
            transfer.status = "REJECTED"

        elif action == "cancel":
            if transfer.status not in ("PROPOSED", "APPROVED"):
                raise HTTPException(status_code=400, detail="Only PROPOSED or APPROVED transfers can be cancelled.")
            transfer.status = "CANCELLED"

        elif action == "dispatch":
            if transfer.status != "APPROVED":
                raise HTTPException(status_code=400, detail="Transfer must be APPROVED before dispatch.")
            src_state = _ensure_state(db, centre_by_id[transfer.source_centre_id], lock=True)
            available_surplus = Decimal(src_state.current_stock_kg) - Decimal(src_state.minimum_reserve_kg)
            if Decimal(transfer.quantity_kg) > available_surplus or Decimal(transfer.quantity_kg) > Decimal(src_state.current_stock_kg):
                raise HTTPException(
                    status_code=400,
                    detail="Dispatch rejected: insufficient transferable stock above minimum reserve.",
                )
            src_state.current_stock_kg = Decimal(src_state.current_stock_kg) - Decimal(transfer.quantity_kg)
            transfer.status = "DISPATCHED"
            transfer.dispatched_at = datetime.now(timezone.utc)

        elif action == "receive":
            if transfer.status != "DISPATCHED":
                raise HTTPException(status_code=400, detail="Transfer must be DISPATCHED before receipt.")
            dst_state = _ensure_state(db, centre_by_id[transfer.dest_centre_id], lock=True)
            dst_state.current_stock_kg = Decimal(dst_state.current_stock_kg) + Decimal(transfer.quantity_kg)
            if dst_state.current_stock_kg >= dst_state.daily_demand_kg:
                dst_state.emergency_shortage_reported = False
            transfer.status = "RECEIVED"
            transfer.received_at = datetime.now(timezone.utc)

        elif action == "fail":
            if transfer.status != "DISPATCHED":
                raise HTTPException(status_code=400, detail="Only DISPATCHED transfers can be marked FAILED.")
            if returned_to_source:
                src_state = _ensure_state(db, centre_by_id[transfer.source_centre_id], lock=True)
                src_state.current_stock_kg = Decimal(src_state.current_stock_kg) + Decimal(transfer.quantity_kg)
            transfer.status = "FAILED"

        else:
            raise HTTPException(status_code=400, detail="Unsupported transfer action.")

        record_audit_log(
            db,
            action=f"relief_pulse.transfer_{action}",
            resource_type="redistribution_transfer",
            resource_id=transfer.id,
            user_id=current_user.id,
            details={"transfer_code": transfer.transfer_code, "quantity_kg": str(transfer.quantity_kg)},
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(transfer)
    return _transfer_to_response(transfer, name_map)
