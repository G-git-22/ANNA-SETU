"""Emergency Simulation Scenario endpoints."""

from decimal import Decimal
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import ReliefCentre, SimulationScenario, User
from app.optimization.allocator import CentreDemand, proportional_baseline_allocation
from app.schemas.operations import (
    SimulationScenarioCreate,
    SimulationScenarioResponse,
    SimulationScenarioUpdate,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/simulations", tags=["Simulations"])


def _compute_simulation(
    db: Session,
    supply_shock_pct: float,
    demand_surge_pct: float,
    base_supply_kg: float,
) -> tuple[Decimal, Decimal, str]:
    centres = db.query(ReliefCentre).order_by(ReliefCentre.id.asc()).all()
    if not centres:
        return Decimal("100.00"), Decimal("100.00"), json.dumps([])

    base_demands = [
        CentreDemand(c.code, max(1, c.affected_families), float(c.priority_weight))
        for c in centres
    ]
    shocked_demands = [
        CentreDemand(
            c.code,
            max(1, int(round(c.affected_families * (1 + demand_surge_pct / 100.0)))),
            float(c.priority_weight),
        )
        for c in centres
    ]

    sim_supply = max(0, int(round(base_supply_kg * (1 + supply_shock_pct / 100.0))))
    base_alloc = proportional_baseline_allocation(int(base_supply_kg), base_demands)
    sim_alloc = proportional_baseline_allocation(sim_supply, shocked_demands)

    def _jain(allocs, dems) -> Decimal:
        ratios = [
            min(1.0, a.allocated_units / max(1, d.families * 25))
            for a, d in zip(allocs, dems)
        ]
        s = sum(ratios)
        s2 = sum(r * r for r in ratios)
        score = (s * s) / (len(ratios) * s2) * 100.0 if s2 > 0 else 0.0
        return Decimal(f"{score:.2f}")

    rows = [
        {
            "centre_code": b.centre_code,
            "baseline_units": b.allocated_units,
            "simulated_units": s.allocated_units,
        }
        for b, s in zip(base_alloc, sim_alloc)
    ]
    return _jain(base_alloc, base_demands), _jain(sim_alloc, shocked_demands), json.dumps(rows)


def _to_response(s: SimulationScenario) -> SimulationScenarioResponse:
    return SimulationScenarioResponse(
        id=s.id,
        name=s.name,
        supply_shock_pct=s.supply_shock_pct,
        demand_surge_pct=s.demand_surge_pct,
        baseline_fairness=float(s.baseline_fairness),
        simulated_fairness=float(s.simulated_fairness),
        results_json=s.results_json,
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


@router.get("", response_model=list[SimulationScenarioResponse])
def list_scenarios(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[SimulationScenarioResponse]:
    items = db.query(SimulationScenario).order_by(SimulationScenario.id.desc()).offset(offset).limit(limit).all()
    return [_to_response(i) for i in items]


@router.post("", response_model=SimulationScenarioResponse, status_code=status.HTTP_201_CREATED)
def create_scenario(
    payload: SimulationScenarioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator", "analyst")),
) -> SimulationScenarioResponse:
    base_f, sim_f, res_json = _compute_simulation(
        db, payload.supply_shock_pct, payload.demand_surge_pct, payload.base_supply_kg
    )
    scenario = SimulationScenario(
        name=payload.name.strip(),
        supply_shock_pct=payload.supply_shock_pct,
        demand_surge_pct=payload.demand_surge_pct,
        baseline_fairness=base_f,
        simulated_fairness=sim_f,
        results_json=res_json,
        created_by_id=current_user.id,
    )
    db.add(scenario)
    db.flush()
    record_audit_log(
        db,
        action="simulation.created",
        resource_type="simulation_scenario",
        resource_id=scenario.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(scenario)
    return _to_response(scenario)


@router.patch("/{scenario_id}", response_model=SimulationScenarioResponse)
def update_and_recalculate_scenario(
    scenario_id: int,
    payload: SimulationScenarioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator", "analyst")),
) -> SimulationScenarioResponse:
    scenario = db.query(SimulationScenario).filter(SimulationScenario.id == scenario_id).first()
    if scenario is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scenario not found.")

    if payload.name is not None:
        scenario.name = payload.name.strip()
    if payload.supply_shock_pct is not None:
        scenario.supply_shock_pct = payload.supply_shock_pct
    if payload.demand_surge_pct is not None:
        scenario.demand_surge_pct = payload.demand_surge_pct

    base_f, sim_f, res_json = _compute_simulation(
        db, scenario.supply_shock_pct, scenario.demand_surge_pct, 35000.0
    )
    scenario.baseline_fairness = base_f
    scenario.simulated_fairness = sim_f
    scenario.results_json = res_json

    record_audit_log(
        db,
        action="simulation.recalculated",
        resource_type="simulation_scenario",
        resource_id=scenario.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(scenario)
    return _to_response(scenario)
