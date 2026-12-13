"""Equitable food allocation optimization engine (independent from partition math).

Supports three deterministic strategies with strict integer, non-negativity,
supply-conservation, and demand-cap constraints:
- equal: Equal split capped by each centre's demand
- proportional: Weighted proportional split by families * priority_weight, capped by demand
- max-min: Lexicographic Max-Min fairness (uses Google OR-Tools MIP/LP when installed,
  with deterministic integer water-filling fallback)
"""

from dataclasses import dataclass
from typing import List, Literal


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
