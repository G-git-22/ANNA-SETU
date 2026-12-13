"""Controlled, read-only backend tools exposed to Gemini function calling.

Security guarantees:
- Read-only: zero DB writes, zero raw SQL, zero transfer approvals/dispatches.
- Argument-validated: rejects out-of-range inputs cleanly.
- Privacy-safe: excludes passwords, tokens, emails, and PII.
"""

from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any, Callable

from sqlalchemy.orm import Session

from app.mathematics.partitions import (
    exact_partition_count,
    generate_structured_kit_configurations,
    hardy_ramanujan_approximation,
)
from app.models.domain import (
    AllocationRun,
    CentreOperationalState,
    FamilyDemand,
    FoodResource,
    RedistributionTransfer,
    ReliefCentre,
    SimulationScenario,
)
from app.optimization.allocator import CentreDemand, solve_allocation
from app.optimization.redistribution import CentrePulseInput, evaluate_centre_shortage


def build_read_only_tools(db: Session, tools_called: list[str]) -> list[Callable[..., dict[str, Any]]]:
    """Return bound read-only Python functions for Gemini automatic function calling."""

    def get_dashboard_summary() -> dict[str, Any]:
        """Retrieve current operational totals across relief centres, inventory, and latest allocation."""
        tools_called.append("get_dashboard_summary")
        centres = db.query(ReliefCentre).all()
        resources = db.query(FoodResource).all()
        latest_run = db.query(AllocationRun).order_by(AllocationRun.id.desc()).first()
        return {
            "data_type": "current_operational",
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "total_centres": len(centres),
            "total_affected_families": sum(c.affected_families for c in centres),
            "total_available_stock_kg": round(sum(float(r.available_kg) for r in resources), 2),
            "latest_run_code": latest_run.run_code if latest_run else None,
            "latest_fairness_percent": float(latest_run.fairness_index) if latest_run else None,
        }

    def get_centre_status(centre_id: int) -> dict[str, Any]:
        """Retrieve shortage severity, stock, and demand for a specific relief centre ID."""
        tools_called.append("get_centre_status")
        if centre_id <= 0:
            return {"error": "centre_id must be a positive integer."}
        c = db.query(ReliefCentre).filter(ReliefCentre.id == centre_id).first()
        if c is None:
            return {"error": f"Relief centre {centre_id} not found."}
        st = db.query(CentreOperationalState).filter(CentreOperationalState.centre_id == c.id).first()
        if st is None:
            return {
                "data_type": "current_operational",
                "centre_code": c.code,
                "centre_name": c.name,
                "region": c.region,
                "affected_families": c.affected_families,
                "priority_weight": float(c.priority_weight),
                "status": c.status,
            }
        shortage = evaluate_centre_shortage(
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
        return {"data_type": "current_operational", **asdict(shortage)}

    def get_inventory_summary() -> dict[str, Any]:
        """Retrieve available and reserved warehouse food inventory by category."""
        tools_called.append("get_inventory_summary")
        items = db.query(FoodResource).all()
        return {
            "data_type": "current_operational",
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "items": [
                {
                    "sku": r.sku,
                    "item_name": r.item_name,
                    "category": r.category,
                    "available_kg": float(r.available_kg),
                    "reserved_kg": float(r.reserved_kg),
                    "expiry_window_days": r.expiry_window_days,
                }
                for r in items
            ],
        }

    def get_family_demand_summary() -> dict[str, Any]:
        """Retrieve aggregate community demand and urgency breakdown without personal details."""
        tools_called.append("get_family_demand_summary")
        demands = db.query(FamilyDemand).all()
        return {
            "data_type": "current_operational",
            "total_records": len(demands),
            "total_families": sum(d.total_families for d in demands),
            "total_vulnerable_members": sum(d.vulnerable_members for d in demands),
            "high_urgency_communities": [
                {
                    "ward": d.ward_or_community,
                    "families": d.total_families,
                    "daily_ration_kg": float(d.daily_ration_kg),
                }
                for d in demands
                if d.urgency_level == "high"
            ],
        }

    def get_allocation_run(allocation_id: int = 0) -> dict[str, Any]:
        """Retrieve a specific allocation run by ID, or the latest run when allocation_id is 0."""
        tools_called.append("get_allocation_run")
        q = db.query(AllocationRun)
        run = (
            q.filter(AllocationRun.id == allocation_id).first()
            if allocation_id > 0
            else q.order_by(AllocationRun.id.desc()).first()
        )
        if run is None:
            return {"error": "No matching allocation run found."}
        return {
            "data_type": "historical_allocation",
            "run_code": run.run_code,
            "objective": run.objective,
            "total_allocated_kg": float(run.total_allocated_kg),
            "fairness_index_percent": float(run.fairness_index),
            "created_at": run.created_at.isoformat(),
            "centres": [
                {
                    "centre_name": a.centre.name if a.centre else str(a.centre_id),
                    "demand_kg": float(a.demand_kg),
                    "allocated_kg": float(a.allocated_kg),
                    "satisfaction_percent": float(a.satisfaction_percent),
                }
                for a in run.allocations
            ],
        }

    def compare_allocation_strategies(available_kg: float) -> dict[str, Any]:
        """Compare equal, proportional, and max-min allocation strategies on current centres."""
        tools_called.append("compare_allocation_strategies")
        if available_kg <= 0:
            return {"error": "available_kg must be positive."}
        centres = db.query(ReliefCentre).filter(ReliefCentre.affected_families > 0).all()
        if not centres:
            return {"error": "No centres with positive demand."}
        dems = [
            CentreDemand(c.code, c.affected_families, float(c.priority_weight))
            for c in centres
        ]
        out: dict[str, Any] = {"data_type": "simulated_comparison", "available_kg": available_kg}
        for strat in ("equal", "proportional", "max-min"):
            res = solve_allocation(int(available_kg), dems, strategy=strat)
            out[strat] = [
                {
                    "centre_code": r.centre_code,
                    "allocated_kg": r.allocated_units,
                    "satisfaction_ratio": r.satisfaction_ratio,
                }
                for r in res
            ]
        return out

    def get_relief_pulse_overview() -> dict[str, Any]:
        """Retrieve live Relief Pulse shortage/surplus statuses and pending transfers."""
        tools_called.append("get_relief_pulse_overview")
        centres = db.query(ReliefCentre).all()
        statuses = []
        for c in centres:
            st = db.query(CentreOperationalState).filter(CentreOperationalState.centre_id == c.id).first()
            if st:
                statuses.append(
                    asdict(
                        evaluate_centre_shortage(
                            CentrePulseInput(
                                c.id,
                                c.code,
                                c.name,
                                float(st.current_stock_kg),
                                float(st.minimum_reserve_kg),
                                float(st.receiving_capacity_kg),
                                float(st.daily_demand_kg),
                                float(c.priority_weight),
                                st.vulnerable_families,
                                st.emergency_shortage_reported,
                            )
                        )
                    )
                )
        transfers = db.query(RedistributionTransfer).order_by(RedistributionTransfer.id.desc()).limit(10).all()
        return {
            "data_type": "current_operational",
            "centre_statuses": statuses,
            "recent_transfers": [
                {
                    "id": t.id,
                    "transfer_code": t.transfer_code,
                    "quantity_kg": float(t.quantity_kg),
                    "status": t.status,
                    "reason": t.reason,
                }
                for t in transfers
            ],
        }

    def get_transfer_status(transfer_id: int) -> dict[str, Any]:
        """Retrieve status and details of a specific Relief Pulse redistribution transfer."""
        tools_called.append("get_transfer_status")
        if transfer_id <= 0:
            return {"error": "transfer_id must be positive."}
        t = db.query(RedistributionTransfer).filter(RedistributionTransfer.id == transfer_id).first()
        if t is None:
            return {"error": f"Transfer {transfer_id} not found."}
        return {
            "data_type": "current_operational",
            "transfer_code": t.transfer_code,
            "quantity_kg": float(t.quantity_kg),
            "status": t.status,
            "reason": t.reason,
            "dispatched_at": t.dispatched_at.isoformat() if t.dispatched_at else None,
            "received_at": t.received_at.isoformat() if t.received_at else None,
        }

    def calculate_partition_count(n: int) -> dict[str, Any]:
        """Compute exact integer partition count p(n) and Hardy-Ramanujan approximation."""
        tools_called.append("calculate_partition_count")
        if n < 0 or n > 2000:
            return {"error": "n must be between 0 and 2000 for exact calculation."}
        exact = exact_partition_count(n)
        approx = hardy_ramanujan_approximation(max(1, n)) if n > 0 else None
        return {
            "data_type": "deterministic_math",
            "n": n,
            "exact_p_n": str(exact),
            "hardy_ramanujan_scientific": approx["scientific"] if approx else "1",
        }

    def get_packaging_configurations(total_quantity_kg: int, package_sizes: list[int]) -> dict[str, Any]:
        """Enumerate valid unordered relief-kit packaging configurations for a target kg."""
        tools_called.append("get_packaging_configurations")
        if total_quantity_kg < 0 or total_quantity_kg > 500 or not package_sizes:
            return {"error": "Invalid quantity or package sizes."}
        return {
            "data_type": "deterministic_math",
            **generate_structured_kit_configurations(total_quantity_kg, package_sizes, limit=15),
        }

    def run_emergency_simulation(supply_shock_pct: float, demand_surge_pct: float) -> dict[str, Any]:
        """Run an in-memory emergency simulation without modifying live database records."""
        tools_called.append("run_emergency_simulation")
        if supply_shock_pct < -90 or demand_surge_pct > 300:
            return {"error": "Simulation shock percentages out of valid bounds."}
        centres = db.query(ReliefCentre).filter(ReliefCentre.affected_families > 0).all()
        if not centres:
            return {"error": "No active centres to simulate."}
        base_supply = 35000.0
        sim_supply = max(0, int(round(base_supply * (1 + supply_shock_pct / 100.0))))
        dems = [
            CentreDemand(
                c.code,
                max(1, int(round(c.affected_families * (1 + demand_surge_pct / 100.0)))),
                float(c.priority_weight),
            )
            for c in centres
        ]
        res = solve_allocation(sim_supply, dems, strategy="max-min")
        return {
            "data_type": "SIMULATED_ONLY",
            "simulated": True,
            "supply_shock_pct": supply_shock_pct,
            "demand_surge_pct": demand_surge_pct,
            "simulated_supply_kg": sim_supply,
            "results": [
                {"centre_code": r.centre_code, "allocated_kg": r.allocated_units, "satisfaction_ratio": r.satisfaction_ratio}
                for r in res
            ],
        }

    def get_impact_metrics() -> dict[str, Any]:
        """Retrieve historical allocation trends and saved emergency simulation scenarios."""
        tools_called.append("get_impact_metrics")
        runs = db.query(AllocationRun).order_by(AllocationRun.id.desc()).limit(5).all()
        sims = db.query(SimulationScenario).order_by(SimulationScenario.id.desc()).limit(5).all()
        return {
            "data_type": "historical_and_simulated",
            "recent_runs": [
                {"run_code": r.run_code, "allocated_kg": float(r.total_allocated_kg), "fairness": float(r.fairness_index)}
                for r in runs
            ],
            "recent_simulations": [
                {"name": s.name, "baseline_fairness": float(s.baseline_fairness), "simulated_fairness": float(s.simulated_fairness)}
                for s in sims
            ],
        }

    return [
        get_dashboard_summary,
        get_centre_status,
        get_inventory_summary,
        get_family_demand_summary,
        get_allocation_run,
        compare_allocation_strategies,
        get_relief_pulse_overview,
        get_transfer_status,
        calculate_partition_count,
        get_packaging_configurations,
        run_emergency_simulation,
        get_impact_metrics,
    ]
