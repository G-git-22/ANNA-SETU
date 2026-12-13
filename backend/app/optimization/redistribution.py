"""RELIEF PULSE — Shortage Detection & Dynamic Redistribution Optimizer.

Mathematically independent from Ramanujan's integer partition module.
Uses Google OR-Tools MIP/LP on decision variables T_ij (transfer from source i to dest j)
with deterministic priority-greedy fallback.
"""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Dict, List, Literal, Tuple

GRAMS_PER_KG = 1000


def _kg_to_grams(kg: float) -> int:
    """Convert kilograms to integer grams safely without float truncation bugs."""
    if kg <= 0:
        return 0
    return max(0, int((Decimal(str(round(kg, 3))) * GRAMS_PER_KG)))

SeverityLevel = Literal["CRITICAL", "HIGH", "MODERATE", "STABLE", "SURPLUS"]


@dataclass(frozen=True)
class ShortageThresholds:
    """Configurable classification thresholds for Relief Pulse shortage detection."""

    critical_ratio: float = 0.40
    high_ratio: float = 0.65
    moderate_ratio: float = 0.90
    stable_ratio: float = 1.00


@dataclass(frozen=True)
class CentrePulseInput:
    """Snapshot of a relief centre's live operational state."""

    centre_id: int
    centre_code: str
    centre_name: str
    current_stock_kg: float
    minimum_reserve_kg: float
    receiving_capacity_kg: float
    daily_demand_kg: float
    priority_weight: float = 1.0
    vulnerable_families: int = 0
    emergency_shortage_reported: bool = False


@dataclass(frozen=True)
class CentreShortageStatus:
    """Evaluated shortage / surplus classification for a single centre."""

    centre_id: int
    centre_code: str
    centre_name: str
    daily_demand_kg: float
    current_stock_kg: float
    stock_deficit_kg: float
    transferable_surplus_kg: float
    satisfaction_ratio: float
    severity: SeverityLevel
    urgency_score: float


@dataclass(frozen=True)
class TravelEdge:
    """Administrator-configured travel time, cost, and transport capacity."""

    source_centre_id: int
    dest_centre_id: int
    travel_time_hours: float = 2.0
    transport_capacity_kg: float = 5000.0
    cost_per_kg: float = 1.0


@dataclass(frozen=True)
class TransferRecommendation:
    """Single recommended transfer T_ij from source i to destination j."""

    source_centre_id: int
    source_centre_name: str
    dest_centre_id: int
    dest_centre_name: str
    quantity_kg: float
    reason: str
    expected_shortage_reduction_kg: float
    estimated_travel_hours: float


@dataclass(frozen=True)
class RedistributionPlan:
    """Complete mathematically validated redistribution recommendation."""

    centre_statuses: List[CentreShortageStatus]
    recommendations: List[TransferRecommendation]
    total_unmet_demand_before_kg: float
    total_unmet_demand_after_kg: float
    total_transferable_surplus_kg: float
    expected_shortage_reduction_kg: float
    influencing_constraints: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


def evaluate_centre_shortage(
    centre: CentrePulseInput,
    thresholds: ShortageThresholds = ShortageThresholds(),
) -> CentreShortageStatus:
    """Classify a relief centre's shortage severity and transferable surplus."""
    demand = max(0.0, centre.daily_demand_kg)
    stock = max(0.0, centre.current_stock_kg)
    reserve = max(0.0, centre.minimum_reserve_kg)

    deficit = max(0.0, demand - stock)
    protected_floor = max(demand, reserve)
    surplus = max(0.0, stock - protected_floor)

    ratio = (stock / demand) if demand > 0 else 1.0
    ratio = round(ratio, 4)

    if surplus > 0 and not centre.emergency_shortage_reported:
        severity: SeverityLevel = "SURPLUS"
    elif centre.emergency_shortage_reported or (demand > 0 and ratio < thresholds.critical_ratio):
        severity = "CRITICAL"
    elif demand > 0 and ratio < thresholds.high_ratio:
        severity = "HIGH"
    elif demand > 0 and ratio < thresholds.moderate_ratio:
        severity = "MODERATE"
    else:
        severity = "STABLE"

    severity_boost = {"CRITICAL": 3.0, "HIGH": 2.0, "MODERATE": 1.3, "STABLE": 1.0, "SURPLUS": 0.5}[severity]
    vuln_factor = 1.0 + min(1.0, centre.vulnerable_families / 500.0)
    urgency_score = round(centre.priority_weight * severity_boost * vuln_factor, 4)

    return CentreShortageStatus(
        centre_id=centre.centre_id,
        centre_code=centre.centre_code,
        centre_name=centre.centre_name,
        daily_demand_kg=round(demand, 2),
        current_stock_kg=round(stock, 2),
        stock_deficit_kg=round(deficit, 2),
        transferable_surplus_kg=round(surplus, 2),
        satisfaction_ratio=ratio,
        severity=severity,
        urgency_score=urgency_score,
    )


def optimize_redistribution(
    centres: List[CentrePulseInput],
    travel_edges: List[TravelEdge] | None = None,
    thresholds: ShortageThresholds = ShortageThresholds(),
    default_transport_capacity_kg: float = 5000.0,
) -> RedistributionPlan:
    """Compute optimal inter-centre transfers T_ij using OR-Tools LP/MIP."""
    statuses = [evaluate_centre_shortage(c, thresholds) for c in centres]
    status_by_id = {s.centre_id: s for s in statuses}
    input_by_id = {c.centre_id: c for c in centres}

    sources = [s for s in statuses if s.transferable_surplus_kg > 0]
    sinks = [s for s in statuses if s.stock_deficit_kg > 0]

    total_unmet_before = round(sum(s.stock_deficit_kg for s in statuses), 2)
    total_surplus = round(sum(s.transferable_surplus_kg for s in statuses), 2)

    edge_map: Dict[Tuple[int, int], TravelEdge] = {}
    for e in travel_edges or []:
        edge_map[(e.source_centre_id, e.dest_centre_id)] = e

    constraints_used = [
        "Source minimum reserve and daily demand preserved (only transferable surplus dispatched)",
        "Destination inbound capped by min(stock deficit, receiving capacity)",
        "Pairwise transport capacity limits enforced per corridor",
    ]
    warnings: List[str] = []

    if not sinks:
        warnings.append("No centres currently report a stock deficit.")
        return RedistributionPlan(
            centre_statuses=statuses,
            recommendations=[],
            total_unmet_demand_before_kg=0.0,
            total_unmet_demand_after_kg=0.0,
            total_transferable_surplus_kg=total_surplus,
            expected_shortage_reduction_kg=0.0,
            influencing_constraints=constraints_used,
            warnings=warnings,
        )

    if not sources:
        warnings.append("Zero transferable surplus available across all relief centres.")
        return RedistributionPlan(
            centre_statuses=statuses,
            recommendations=[],
            total_unmet_demand_before_kg=total_unmet_before,
            total_unmet_demand_after_kg=total_unmet_before,
            total_transferable_surplus_kg=0.0,
            expected_shortage_reduction_kg=0.0,
            influencing_constraints=constraints_used,
            warnings=warnings,
        )

    # Solve T_ij via OR-Tools GLOP/CBC when available, else deterministic greedy
    flows: Dict[Tuple[int, int], float] = _solve_ortools_redistribution(
        sources, sinks, input_by_id, edge_map, default_transport_capacity_kg
    )
    if flows is None:
        flows = _solve_greedy_redistribution(
            sources, sinks, input_by_id, edge_map, default_transport_capacity_kg
        )

    recommendations: List[TransferRecommendation] = []
    total_transferred = 0.0
    for (src_id, dst_id), qty in sorted(flows.items()):
        if qty <= 0.0:
            continue
        qty_rounded = round(qty, 3)
        src = status_by_id[src_id]
        dst = status_by_id[dst_id]
        edge = edge_map.get(
            (src_id, dst_id),
            TravelEdge(src_id, dst_id, 2.0, default_transport_capacity_kg, 1.0),
        )
        total_transferred += qty_rounded
        recommendations.append(
            TransferRecommendation(
                source_centre_id=src_id,
                source_centre_name=src.centre_name,
                dest_centre_id=dst_id,
                dest_centre_name=dst.centre_name,
                quantity_kg=qty_rounded,
                reason=(
                    f"{dst.severity} shortage ({dst.stock_deficit_kg:,.0f} kg deficit, "
                    f"urgency {dst.urgency_score}x) matched with {src.centre_name} surplus"
                ),
                expected_shortage_reduction_kg=qty_rounded,
                estimated_travel_hours=edge.travel_time_hours,
            )
        )

    total_unmet_after = round(max(0.0, total_unmet_before - total_transferred), 2)
    if total_unmet_after > 0:
        warnings.append(
            f"Residual unmet demand of {total_unmet_after:,.2f} kg remains due to surplus or transport constraints."
        )

    return RedistributionPlan(
        centre_statuses=statuses,
        recommendations=recommendations,
        total_unmet_demand_before_kg=total_unmet_before,
        total_unmet_demand_after_kg=total_unmet_after,
        total_transferable_surplus_kg=total_surplus,
        expected_shortage_reduction_kg=round(total_transferred, 2),
        influencing_constraints=constraints_used,
        warnings=warnings,
    )


def _solve_ortools_redistribution(
    sources: List[CentreShortageStatus],
    sinks: List[CentreShortageStatus],
    input_by_id: Dict[int, CentrePulseInput],
    edge_map: Dict[Tuple[int, int], TravelEdge],
    default_cap: float,
) -> Dict[Tuple[int, int], float] | None:
    """Solve redistribution T_ij in integer grams using OR-Tools CP-SAT.

    Converts fractional kg (up to 0.001 kg = 1 g) into exact integer grams so
    CP-SAT enforces constraints without continuous LP rounding violations.
    """
    try:
        from ortools.sat.python import cp_model
    except ImportError:
        return None

    model = cp_model.CpModel()
    vars_ij: Dict[Tuple[int, int], object] = {}

    for src in sources:
        for dst in sinks:
            edge = edge_map.get(
                (src.centre_id, dst.centre_id),
                TravelEdge(src.centre_id, dst.centre_id, 2.0, default_cap, 1.0),
            )
            ub_g = _kg_to_grams(edge.transport_capacity_kg)
            vars_ij[(src.centre_id, dst.centre_id)] = model.NewIntVar(
                0, ub_g, f"T_{src.centre_id}_{dst.centre_id}"
            )

    # Source transferable surplus constraint in grams
    for src in sources:
        model.Add(
            sum(vars_ij[(src.centre_id, dst.centre_id)] for dst in sinks)
            <= _kg_to_grams(src.transferable_surplus_kg)
        )

    # Destination deficit & receiving capacity constraint in grams
    for dst in sinks:
        max_recv_kg = min(
            dst.stock_deficit_kg,
            max(0.0, input_by_id[dst.centre_id].receiving_capacity_kg),
        )
        model.Add(
            sum(vars_ij[(src.centre_id, dst.centre_id)] for src in sources)
            <= _kg_to_grams(max_recv_kg)
        )

    # Integer objective: maximize weighted shortage reduction - small travel cost penalty
    obj_terms = []
    for src in sources:
        for dst in sinks:
            edge = edge_map.get(
                (src.centre_id, dst.centre_id),
                TravelEdge(src.centre_id, dst.centre_id, 2.0, default_cap, 1.0),
            )
            weight = max(1, int(round(dst.urgency_score * 1000)) - int(round(edge.cost_per_kg * 10)))
            obj_terms.append(vars_ij[(src.centre_id, dst.centre_id)] * weight)
    model.Maximize(sum(obj_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None

    return {
        pair: solver.Value(var) / float(GRAMS_PER_KG)
        for pair, var in vars_ij.items()
        if solver.Value(var) > 0
    }


def _solve_greedy_redistribution(
    sources: List[CentreShortageStatus],
    sinks: List[CentreShortageStatus],
    input_by_id: Dict[int, CentrePulseInput],
    edge_map: Dict[Tuple[int, int], TravelEdge],
    default_cap: float,
) -> Dict[Tuple[int, int], float]:
    rem_surplus = {s.centre_id: s.transferable_surplus_kg for s in sources}
    rem_need = {
        d.centre_id: min(d.stock_deficit_kg, max(0.0, input_by_id[d.centre_id].receiving_capacity_kg))
        for d in sinks
    }
    sorted_sinks = sorted(sinks, key=lambda d: d.urgency_score, reverse=True)
    flows: Dict[Tuple[int, int], float] = {}

    for dst in sorted_sinks:
        if rem_need[dst.centre_id] <= 0:
            continue
        ordered_sources = sorted(
            sources,
            key=lambda s: edge_map.get(
                (s.centre_id, dst.centre_id),
                TravelEdge(s.centre_id, dst.centre_id, 2.0, default_cap, 1.0),
            ).cost_per_kg,
        )
        for src in ordered_sources:
            if rem_need[dst.centre_id] <= 0:
                break
            if rem_surplus[src.centre_id] <= 0:
                continue
            edge = edge_map.get(
                (src.centre_id, dst.centre_id),
                TravelEdge(src.centre_id, dst.centre_id, 2.0, default_cap, 1.0),
            )
            qty = min(
                rem_surplus[src.centre_id],
                rem_need[dst.centre_id],
                max(0.0, edge.transport_capacity_kg),
            )
            if qty > 0:
                flows[(src.centre_id, dst.centre_id)] = qty
                rem_surplus[src.centre_id] -= qty
                rem_need[dst.centre_id] -= qty
    return flows
