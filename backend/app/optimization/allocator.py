"""Equitable food allocation optimization engine (independent from partition math).

Supports three deterministic strategies with strict integer, non-negativity,
supply-conservation, and demand-cap constraints:
- equal: Equal split capped by each centre's demand
- proportional: Weighted proportional split by families * priority_weight, capped by demand
- max-min: Lexicographic Max-Min fairness (uses Google OR-Tools MIP/LP when installed,
  with deterministic integer water-filling fallback)
"""

from dataclasses import dataclass, field
from typing import Dict, List, Literal, Tuple

from app.mathematics.partitions import count_packaging_configurations


@dataclass(frozen=True)
class CentreDemand:
    """Input demand specification for a relief centre."""

    centre_code: str
    families: int
    priority_weight: float = 1.0
    demand_units: int | None = None

    @property
    def effective_demand(self) -> int:
        if self.demand_units is not None:
            return max(0, self.demand_units)
        return max(0, self.families * 25)


@dataclass(frozen=True)
class AllocationResult:
    """Computed allocation for a single relief centre."""

    centre_code: str
    demand_units: int
    allocated_units: int
    satisfaction_ratio: float


def _solve_max_min_ortools(
    effective_pool: int,
    demands: List[CentreDemand],
) -> List[int] | None:
    """Solve integer Max-Min weighted fairness via Google OR-Tools CP-SAT if available."""
    try:
        from ortools.sat.python import cp_model
    except ImportError:
        return None

    model = cp_model.CpModel()
    n = len(demands)
    alloc_vars = [
        model.NewIntVar(0, demands[i].effective_demand, f"alloc_{i}")
        for i in range(n)
    ]
    model.Add(sum(alloc_vars) <= effective_pool)

    # Maximize minimum weighted satisfaction ratio scaled by 10,000
    # Skip zero-demand centres so they do not force min_ratio == 0.
    scale = 10000
    min_ratio = model.NewIntVar(0, scale, "min_ratio")
    for i in range(n):
        if demands[i].effective_demand <= 0:
            continue
        cap = max(1, int(round(demands[i].effective_demand * demands[i].priority_weight)))
        # min_ratio <= (alloc_i * scale) / cap  <=>  min_ratio * cap <= alloc_i * scale
        model.Add(min_ratio * cap <= alloc_vars[i] * scale)

    # Secondary objective: maximize total allocated units
    model.Maximize(min_ratio * (effective_pool + 1) + sum(alloc_vars))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    return [int(solver.Value(v)) for v in alloc_vars]


def solve_allocation(
    total_units: int,
    demands: List[CentreDemand],
    strategy: Literal["equal", "proportional", "max-min"] = "max-min",
) -> List[AllocationResult]:
    """Compute equitable integer allocations obeying supply and demand caps.

    Note on limitations: Max-Min fairness equalizes weighted demand satisfaction
    ratios mathematically, but social fairness also depends on accurate priority
    weights, vulnerability data, and logistics constraints outside this solver.
    """
    if total_units < 0:
        raise ValueError("total_units must be non-negative")
    for d in demands:
        if d.families < 0:
            raise ValueError(f"families cannot be negative for centre {d.centre_code}")
        if d.priority_weight <= 0:
            raise ValueError(f"priority_weight must be positive for centre {d.centre_code}")

    if not demands:
        return []
    if total_units <= 0:
        return [
            AllocationResult(
                centre_code=d.centre_code,
                demand_units=d.effective_demand,
                allocated_units=0,
                satisfaction_ratio=0.0,
            )
            for d in demands
        ]

    total_demand = sum(d.effective_demand for d in demands)
    if total_demand <= 0:
        return [
            AllocationResult(
                centre_code=d.centre_code,
                demand_units=0,
                allocated_units=0,
                satisfaction_ratio=1.0,
            )
            for d in demands
        ]

    effective_pool = min(int(total_units), total_demand)
    n = len(demands)

    if strategy == "max-min":
        ortools_alloc = _solve_max_min_ortools(effective_pool, demands)
        if ortools_alloc is not None:
            allocations = ortools_alloc
        else:
            # Deterministic integer water-filling fallback
            allocations = [0] * n
            remaining = effective_pool
            while remaining > 0:
                min_idx = -1
                min_ratio = float("inf")
                for i in range(n):
                    if allocations[i] >= demands[i].effective_demand:
                        continue
                    denom = max(1.0, demands[i].effective_demand * demands[i].priority_weight)
                    ratio = allocations[i] / denom
                    if ratio < min_ratio:
                        min_ratio = ratio
                        min_idx = i
                if min_idx == -1:
                    break
                allocations[min_idx] += 1
                remaining -= 1
    elif strategy == "equal":
        allocations = [0] * n
        remaining = effective_pool
        while remaining > 0:
            progressed = False
            for i in range(n):
                if remaining <= 0:
                    break
                if allocations[i] < demands[i].effective_demand:
                    allocations[i] += 1
                    remaining -= 1
                    progressed = True
            if not progressed:
                break
    else:
        # Weighted proportional capped at each centre's demand
        weights = [max(0.0, d.effective_demand * d.priority_weight) for d in demands]
        total_weight = sum(weights)
        if total_weight <= 0:
            allocations = [0] * n
        else:
            raw = [
                min(float(demands[i].effective_demand), (weights[i] / total_weight) * effective_pool)
                for i in range(n)
            ]
            allocations = [int(v) for v in raw]
            remainder = effective_pool - sum(allocations)
            by_frac = sorted(
                range(n),
                key=lambda idx: raw[idx] - allocations[idx],
                reverse=True,
            )
            for idx in by_frac:
                if remainder <= 0:
                    break
                if allocations[idx] < demands[idx].effective_demand:
                    allocations[idx] += 1
                    remainder -= 1

    return [
        AllocationResult(
            centre_code=demands[i].centre_code,
            demand_units=demands[i].effective_demand,
            allocated_units=allocations[i],
            satisfaction_ratio=round(
                allocations[i] / demands[i].effective_demand, 4
            )
            if demands[i].effective_demand > 0
            else 1.0,
        )
        for i in range(n)
    ]


def proportional_baseline_allocation(
    total_units: int,
    demands: List[CentreDemand],
) -> List[AllocationResult]:
    """Backward-compatible wrapper for proportional allocation."""
    return solve_allocation(total_units, demands, strategy="proportional")


@dataclass(frozen=True)
class CommodityBatch:
    """Food resource batch with FEFO expiry and nutritional density."""

    resource_id: int
    sku: str
    item_name: str
    category: str
    available_kg: int
    expiry_window_days: int
    kcal_per_kg: int = 3500
    protein_g_per_kg: int = 100
    package_sizes: Tuple[int, ...] = (1, 2, 5)
    is_perishable: bool = False
    min_reserve_kg: int = 0

    @property
    def is_expired(self) -> bool:
        return self.expiry_window_days <= 0

    @property
    def dispatchable_kg(self) -> int:
        if self.is_expired:
            return 0
        return max(0, self.available_kg - max(0, self.min_reserve_kg))


@dataclass(frozen=True)
class CentreNutritionalDemand:
    """Relief centre demand with vulnerability and demographic nutritional context."""

    centre_id: int
    centre_code: str
    centre_name: str
    families: int
    vulnerable_members: int = 0
    adults_count: int = 0
    children_count: int = 0
    infants_count: int = 0
    coverage_days: int = 5
    priority_weight: float = 1.0
    demand_kg: int | None = None

    @property
    def effective_demand_kg(self) -> int:
        if self.demand_kg is not None:
            return max(0, self.demand_kg)
        return max(0, self.families * 25)

    def nutritional_targets(self, default_kcal_per_family: int, default_protein_per_family: int) -> Tuple[int, int]:
        """Compute configurable kcal and protein targets using demographics if registered."""
        if self.adults_count + self.children_count + self.infants_count > 0:
            days = max(1, self.coverage_days)
            # Configurable Sphere-aligned reference defaults (kcal/day & protein g/day):
            # Adult ~2100 kcal / 53g, Child ~1600 kcal / 35g, Infant ~800 kcal / 15g
            kcal = days * (self.adults_count * 2100 + self.children_count * 1600 + self.infants_count * 800)
            prot = days * (self.adults_count * 53 + self.children_count * 35 + self.infants_count * 15)
            return kcal, prot
        return self.families * default_kcal_per_family, self.families * default_protein_per_family


@dataclass(frozen=True)
class CommodityAllocationLine:
    """Explainable single-batch allocation to a relief centre."""

    centre_id: int
    centre_code: str
    centre_name: str
    resource_id: int
    sku: str
    item_name: str
    category: str
    allocated_kg: int
    expiry_window_days: int
    kcal_provided: int
    protein_g_provided: int
    packaging_config_count: str
    sample_kit_breakdown: Dict[str, int]
    rationale: str


@dataclass(frozen=True)
class CentreNutritionalOutcome:
    """Aggregated allocation and nutritional coverage for one relief centre."""

    centre_id: int
    centre_code: str
    centre_name: str
    demand_kg: int
    allocated_kg: int
    satisfaction_percent: float
    kcal_provided: int
    kcal_target: int
    kcal_coverage_percent: float
    protein_g_provided: int
    protein_target_g: int
    protein_coverage_percent: float
    rationale: str


@dataclass(frozen=True)
class MultiCommodityAllocationOutcome:
    """Complete multi-commodity FEFO optimization output with explanations."""

    solver_status: str
    used_ortools: bool
    enforce_fefo: bool
    total_available_kg: int
    total_allocated_kg: int
    total_demand_kg: int
    fairness_index: float
    centre_outcomes: List[CentreNutritionalOutcome]
    commodity_lines: List[CommodityAllocationLine]
    category_totals_kg: Dict[str, int]
    warnings: List[str] = field(default_factory=list)
    explanation_summary: str = ""


def _sample_kit_breakdown(quantity_kg: int, package_sizes: Tuple[int, ...]) -> Dict[str, int]:
    """Compute a concrete feasible package breakdown using permitted sizes."""
    if quantity_kg <= 0 or not package_sizes:
        return {}
    sizes = sorted({s for s in package_sizes if s > 0}, reverse=True)
    rem = quantity_kg
    counts: Dict[str, int] = {}
    for s in sizes:
        c, rem = divmod(rem, s)
        if c > 0:
            counts[f"{s}kg"] = c
    if rem > 0:
        counts["unpacked_remainder_kg"] = rem
    return counts


def _compute_jain(ratios: List[float]) -> float:
    if not ratios:
        return 0.0
    s = sum(ratios)
    s2 = sum(r * r for r in ratios)
    if s2 == 0:
        return 0.0
    return round(((s * s) / (len(ratios) * s2)) * 100.0, 2)


def solve_multicommodity_allocation(
    batches: List[CommodityBatch],
    centres: List[CentreNutritionalDemand],
    *,
    min_kcal_per_family: int = 12000,
    min_protein_g_per_family: int = 300,
    enforce_fefo: bool = True,
) -> MultiCommodityAllocationOutcome:
    """Solve multi-commodity, FEFO expiry-aware, nutritionally balanced allocation.

    Uses Google OR-Tools CP-SAT with hard conservation and demand-cap constraints,
    maximizing weighted max-min fairness, FEFO expiry urgency, and nutritional coverage,
    with deterministic FEFO water-filling fallback if OR-Tools is unavailable.
    Ramanujan bounded partition counts are computed separately on each positive integer
    allocation to report feasible packaging configurations.
    """
    for b in batches:
        if b.available_kg < 0 or b.expiry_window_days < 0 or b.kcal_per_kg < 0 or b.protein_g_per_kg < 0:
            raise ValueError(f"Negative inventory or nutritional metadata for batch {b.sku}")
    for c in centres:
        if c.families < 0 or c.vulnerable_members < 0 or c.priority_weight <= 0:
            raise ValueError(f"Invalid demand parameters for centre {c.centre_code}")

    expired_excluded_kg = sum(b.available_kg for b in batches if b.is_expired and b.available_kg > 0)
    ordered_batches = sorted(
        [b for b in batches if b.dispatchable_kg > 0],
        key=lambda b: (b.expiry_window_days, b.resource_id),
    )
    total_available = sum(b.dispatchable_kg for b in ordered_batches)
    total_demand = sum(c.effective_demand_kg for c in centres)
    warnings: List[str] = []
    if expired_excluded_kg > 0:
        warnings.append(
            f"Expired stock excluded from dispatch: {expired_excluded_kg:,} kg (expiry_window_days <= 0)."
        )

    if not centres:
        return MultiCommodityAllocationOutcome(
            solver_status="NO_CENTRES",
            used_ortools=False,
            enforce_fefo=enforce_fefo,
            total_available_kg=total_available,
            total_allocated_kg=0,
            total_demand_kg=0,
            fairness_index=0.0,
            centre_outcomes=[],
            commodity_lines=[],
            category_totals_kg={},
            warnings=["No relief centres provided for optimization."],
            explanation_summary="No relief centres available.",
        )

    if total_available <= 0 or total_demand <= 0:
        status_label = "NO_SUPPLY" if total_available <= 0 else "NO_DEMAND"
        if total_available <= 0:
            warnings.append("Zero available inventory across selected commodity batches.")
        if total_demand <= 0:
            warnings.append("Zero effective demand across selected relief centres.")
        outcomes = [
            CentreNutritionalOutcome(
                centre_id=c.centre_id,
                centre_code=c.centre_code,
                centre_name=c.centre_name,
                demand_kg=c.effective_demand_kg,
                allocated_kg=0,
                satisfaction_percent=100.0 if c.effective_demand_kg == 0 else 0.0,
                kcal_provided=0,
                kcal_target=c.families * min_kcal_per_family,
                kcal_coverage_percent=0.0,
                protein_g_provided=0,
                protein_target_g=c.families * min_protein_g_per_family,
                protein_coverage_percent=0.0,
                rationale="No allocation executed due to zero supply or zero demand.",
            )
            for c in centres
        ]
        return MultiCommodityAllocationOutcome(
            solver_status=status_label,
            used_ortools=False,
            enforce_fefo=enforce_fefo,
            total_available_kg=total_available,
            total_allocated_kg=0,
            total_demand_kg=total_demand,
            fairness_index=0.0,
            centre_outcomes=outcomes,
            commodity_lines=[],
            category_totals_kg={},
            warnings=warnings,
            explanation_summary=warnings[0],
        )

    if total_available < total_demand:
        warnings.append(
            f"Supply deficit: {total_available:,} kg available vs {total_demand:,} kg total demand "
            f"({round((total_available / total_demand) * 100, 1)}% max possible coverage)."
        )

    nc = len(centres)
    nb = len(ordered_batches)
    matrix: List[List[int]] = [[0] * nb for _ in range(nc)]
    used_ortools = False
    solver_status = "FALLBACK_FEFO"

    try:
        from ortools.sat.python import cp_model

        model = cp_model.CpModel()
        x = [
            [
                model.NewIntVar(
                    0,
                    min(ordered_batches[b].dispatchable_kg, centres[c].effective_demand_kg),
                    f"x_{c}_{b}",
                )
                for b in range(nb)
            ]
            for c in range(nc)
        ]

        for b in range(nb):
            model.Add(sum(x[c][b] for c in range(nc)) <= ordered_batches[b].dispatchable_kg)

        centre_totals = [model.NewIntVar(0, centres[c].effective_demand_kg, f"ctot_{c}") for c in range(nc)]
        for c in range(nc):
            model.Add(centre_totals[c] == sum(x[c][b] for b in range(nb)))

        # Max-Min weighted fairness across positive-demand centres
        scale = 1000
        min_ratio = model.NewIntVar(0, scale, "min_ratio")
        for c in range(nc):
            dem = centres[c].effective_demand_kg
            if dem <= 0:
                continue
            vuln_boost = 1.0 + min(0.5, centres[c].vulnerable_members / max(1, centres[c].families * 4))
            eff_weight = centres[c].priority_weight * vuln_boost
            cap = max(1, int(round(dem * eff_weight)))
            model.Add(min_ratio * cap <= centre_totals[c] * scale)

        # FEFO urgency bonus: batches expiring sooner receive higher dispatch preference
        fefo_terms = []
        for b in range(nb):
            urgency = max(1, 365 - min(364, ordered_batches[b].expiry_window_days)) if enforce_fefo else 1
            for c in range(nc):
                fefo_terms.append(x[c][b] * urgency)

        # Nutritional shortfall soft penalties (in 100-kcal and 10g-protein units to keep ints small)
        nutri_penalties = []
        for c in range(nc):
            if centres[c].families <= 0:
                continue
            c_kcal_target, c_prot_target = centres[c].nutritional_targets(
                min_kcal_per_family, min_protein_g_per_family
            )
            kcal_target_100 = c_kcal_target // 100
            if kcal_target_100 > 0:
                kcal_short = model.NewIntVar(0, kcal_target_100, f"ks_{c}")
                kcal_expr = sum(x[c][b] * (ordered_batches[b].kcal_per_kg // 100) for b in range(nb))
                model.Add(kcal_short >= kcal_target_100 - kcal_expr)
                nutri_penalties.append(kcal_short)

            prot_target_10 = c_prot_target // 10
            if prot_target_10 > 0:
                prot_short = model.NewIntVar(0, prot_target_10, f"ps_{c}")
                prot_expr = sum(x[c][b] * (ordered_batches[b].protein_g_per_kg // 10) for b in range(nb))
                model.Add(prot_short >= prot_target_10 - prot_expr)
                nutri_penalties.append(prot_short)

        # Category diversity: softly discourage >70% single-category concentration when >1 category exists
        distinct_categories = sorted({b.category for b in ordered_batches})
        cat_penalties = []
        if len(distinct_categories) > 1:
            for c in range(nc):
                for cat in distinct_categories:
                    cat_indices = [b for b in range(nb) if ordered_batches[b].category == cat]
                    cat_sum = sum(x[c][b] for b in cat_indices)
                    excess = model.NewIntVar(0, centres[c].effective_demand_kg, f"ex_{c}_{cat}")
                    # 10 * cat_sum - 7 * centre_totals[c] <= 10 * excess
                    model.Add(10 * cat_sum - 7 * centre_totals[c] <= 10 * excess)
                    cat_penalties.append(excess)

        total_alloc_expr = sum(centre_totals)
        model.Maximize(
            min_ratio * 100_000
            + total_alloc_expr * 1_000
            + sum(fefo_terms)
            - sum(nutri_penalties) * 5
            - sum(cat_penalties) * 20
        )

        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 5.0
        status = solver.Solve(model)
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            used_ortools = True
            solver_status = "OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE"
            for c in range(nc):
                for b in range(nb):
                    matrix[c][b] = int(solver.Value(x[c][b]))
    except ImportError:
        pass

    if not used_ortools:
        # Deterministic FEFO water-filling fallback
        base_demands = [
            CentreDemand(
                centre_code=c.centre_code,
                families=c.families,
                priority_weight=c.priority_weight,
                demand_units=c.effective_demand_kg,
            )
            for c in centres
        ]
        target_totals = [r.allocated_units for r in solve_allocation(total_available, base_demands, strategy="max-min")]
        rem_centre = list(target_totals)
        for b, batch in enumerate(ordered_batches):
            rem_batch = batch.dispatchable_kg
            for c in range(nc):
                if rem_batch <= 0:
                    break
                take = min(rem_batch, rem_centre[c])
                if take > 0:
                    matrix[c][b] = take
                    rem_batch -= take
                    rem_centre[c] -= take

    # Build explainable line items & centre nutritional summaries
    lines: List[CommodityAllocationLine] = []
    outcomes: List[CentreNutritionalOutcome] = []
    category_totals: Dict[str, int] = {}
    ratios: List[float] = []
    total_allocated = 0
    fefo_critical_kg = 0

    for c_idx, centre in enumerate(centres):
        c_alloc = 0
        c_kcal = 0
        c_prot = 0
        c_cats: List[str] = []

        for b_idx, batch in enumerate(ordered_batches):
            qty = matrix[c_idx][b_idx]
            if qty <= 0:
                continue
            c_alloc += qty
            kcal = qty * batch.kcal_per_kg
            prot = qty * batch.protein_g_per_kg
            c_kcal += kcal
            c_prot += prot
            c_cats.append(f"{batch.item_name} ({qty} kg)")
            category_totals[batch.category] = category_totals.get(batch.category, 0) + qty
            if batch.expiry_window_days <= 14:
                fefo_critical_kg += qty

            pkg_count = (
                str(count_packaging_configurations(qty, batch.package_sizes))
                if qty <= 5000
                else f">{count_packaging_configurations(5000, batch.package_sizes)}"
            )
            fefo_note = (
                f"FEFO urgent dispatch (expires in {batch.expiry_window_days}d)"
                if batch.expiry_window_days <= 30
                else f"Standard shelf reserve ({batch.expiry_window_days}d)"
            )
            lines.append(
                CommodityAllocationLine(
                    centre_id=centre.centre_id,
                    centre_code=centre.centre_code,
                    centre_name=centre.centre_name,
                    resource_id=batch.resource_id,
                    sku=batch.sku,
                    item_name=batch.item_name,
                    category=batch.category,
                    allocated_kg=qty,
                    expiry_window_days=batch.expiry_window_days,
                    kcal_provided=kcal,
                    protein_g_provided=prot,
                    packaging_config_count=pkg_count,
                    sample_kit_breakdown=_sample_kit_breakdown(qty, batch.package_sizes),
                    rationale=f"{fefo_note}; {pkg_count} Ramanujan feasible kit configs for sizes {list(batch.package_sizes)} kg.",
                )
            )

        total_allocated += c_alloc
        dem = centre.effective_demand_kg
        sat_pct = round(min(100.0, (c_alloc / dem) * 100.0), 2) if dem > 0 else 100.0
        if dem > 0:
            ratios.append(sat_pct / 100.0)

        kcal_target, prot_target = centre.nutritional_targets(
            min_kcal_per_family, min_protein_g_per_family
        )
        kcal_cov = round(min(100.0, (c_kcal / kcal_target) * 100.0), 1) if kcal_target > 0 else 100.0
        prot_cov = round(min(100.0, (c_prot / prot_target) * 100.0), 1) if prot_target > 0 else 100.0

        if kcal_cov < 80.0 or prot_cov < 80.0:
            warnings.append(
                f"{centre.centre_name} ({centre.centre_code}): nutritional target shortfall "
                f"({kcal_cov}% kcal, {prot_cov}% protein)."
            )

        outcomes.append(
            CentreNutritionalOutcome(
                centre_id=centre.centre_id,
                centre_code=centre.centre_code,
                centre_name=centre.centre_name,
                demand_kg=dem,
                allocated_kg=c_alloc,
                satisfaction_percent=sat_pct,
                kcal_provided=c_kcal,
                kcal_target=kcal_target,
                kcal_coverage_percent=kcal_cov,
                protein_g_provided=c_prot,
                protein_target_g=prot_target,
                protein_coverage_percent=prot_cov,
                rationale=(
                    f"Priority {centre.priority_weight:.2f}x ({centre.vulnerable_members} vulnerable); "
                    f"received {c_alloc:,}/{dem:,} kg ({sat_pct}%) across {', '.join(c_cats) or '0 batches'}."
                ),
            )
        )

    fairness = _compute_jain(ratios)
    summary = (
        f"{solver_status} ({'OR-Tools CP-SAT' if used_ortools else 'FEFO Water-Filling'}): "
        f"Allocated {total_allocated:,} kg of {total_available:,} kg available across "
        f"{len(outcomes)} centres (Jain fairness {fairness}%, FEFO urgent <=14d dispatched: {fefo_critical_kg:,} kg)."
    )
    return MultiCommodityAllocationOutcome(
        solver_status=solver_status,
        used_ortools=used_ortools,
        enforce_fefo=enforce_fefo,
        total_available_kg=total_available,
        total_allocated_kg=total_allocated,
        total_demand_kg=total_demand,
        fairness_index=fairness,
        centre_outcomes=outcomes,
        commodity_lines=lines,
        category_totals_kg=category_totals,
        warnings=warnings,
        explanation_summary=summary,
    )
