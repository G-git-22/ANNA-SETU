"""Analytics overview and downloadable report generation endpoints."""

import csv
from datetime import datetime, timezone
import io
from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy.orm import Session, joinedload

from app.core.security import apply_org_scope, get_current_user
from app.database.session import get_db
from app.models.domain import (
    Allocation,
    AllocationRun,
    FamilyDemand,
    FoodResource,
    ReliefCentre,
    SimulationScenario,
    User,
)

router = APIRouter(prefix="/analytics", tags=["Analytics & Reporting"])


def _assemble_analytics_payload(db: Session, current_user: User) -> dict[str, object]:
    centres = apply_org_scope(db.query(ReliefCentre), ReliefCentre, current_user).order_by(ReliefCentre.id.asc()).all()
    centre_ids = [c.id for c in centres]
    demands = db.query(FamilyDemand).filter(FamilyDemand.centre_id.in_(centre_ids)).all() if centre_ids else []
    resources = apply_org_scope(db.query(FoodResource), FoodResource, current_user).all()
    runs = (
        apply_org_scope(db.query(AllocationRun), AllocationRun, current_user)
        .options(joinedload(AllocationRun.allocations))
        .order_by(AllocationRun.id.asc())
        .all()
    )
    scenarios = (
        apply_org_scope(db.query(SimulationScenario), SimulationScenario, current_user)
        .order_by(SimulationScenario.id.desc())
        .limit(10)
        .all()
    )

    latest_run = runs[-1] if runs else None
    alloc_by_centre = (
        {a.centre_id: a for a in latest_run.allocations} if latest_run else {}
    )

    demands_by_centre: dict[int, list[FamilyDemand]] = {}
    for d in demands:
        demands_by_centre.setdefault(d.centre_id, []).append(d)

    centre_rows = []
    total_demand_kg = 0.0
    total_allocated_kg = 0.0
    total_unmet_kg = 0.0
    total_families = 0
    total_vulnerable = 0

    for c in centres:
        alloc = alloc_by_centre.get(c.id)
        demand_kg = float(alloc.demand_kg) if alloc else float(c.affected_families * 25)
        allocated_kg = float(alloc.allocated_kg) if alloc else 0.0
        unmet_kg = max(0.0, demand_kg - allocated_kg)
        satisfaction_pct = float(alloc.satisfaction_percent) if alloc else 0.0

        c_demands = demands_by_centre.get(c.id, [])
        vulnerable_count = sum(d.vulnerable_members for d in c_demands)

        total_demand_kg += demand_kg
        total_allocated_kg += allocated_kg
        total_unmet_kg += unmet_kg
        total_families += c.affected_families
        total_vulnerable += vulnerable_count

        centre_rows.append(
            {
                "centre_id": c.id,
                "centre_code": c.code,
                "centre_name": c.name,
                "region": c.region,
                "affected_families": c.affected_families,
                "vulnerable_members": vulnerable_count,
                "demand_kg": round(demand_kg, 2),
                "allocated_kg": round(allocated_kg, 2),
                "unmet_kg": round(unmet_kg, 2),
                "satisfaction_percent": round(satisfaction_pct, 2),
                "status": c.status,
            }
        )

    total_supply_kg = sum(float(r.available_kg) for r in resources if r.expiry_window_days > 0)
    total_reserved_kg = sum(float(r.reserved_kg) for r in resources)
    expiring_soon_kg = sum(float(r.available_kg) for r in resources if 0 < r.expiry_window_days <= 30)
    expired_kg = sum(float(r.available_kg) for r in resources if r.expiry_window_days <= 0)

    historical_trends = [
        {
            "run_code": r.run_code,
            "objective": r.objective,
            "total_allocated_kg": float(r.total_allocated_kg),
            "fairness_index": float(r.fairness_index),
            "created_at": r.created_at.isoformat(),
        }
        for r in runs
    ]

    scenario_comparisons = [
        {
            "id": s.id,
            "name": s.name,
            "supply_shock_pct": s.supply_shock_pct,
            "demand_surge_pct": s.demand_surge_pct,
            "baseline_fairness": float(s.baseline_fairness),
            "simulated_fairness": float(s.simulated_fairness),
        }
        for s in scenarios
    ]

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "total_centres": len(centres),
            "total_families": total_families,
            "total_vulnerable_members": total_vulnerable,
            "total_supply_kg": round(total_supply_kg, 2),
            "total_reserved_kg": round(total_reserved_kg, 2),
            "expiring_soon_kg": round(expiring_soon_kg, 2),
            "expired_kg": round(expired_kg, 2),
            "total_demand_kg": round(total_demand_kg, 2),
            "total_allocated_kg": round(total_allocated_kg, 2),
            "total_unmet_kg": round(total_unmet_kg, 2),
            "latest_fairness_index": float(latest_run.fairness_index) if latest_run else 0.0,
            "latest_run_code": latest_run.run_code if latest_run else None,
            "latest_objective": latest_run.objective if latest_run else None,
            "solver_status": latest_run.status if latest_run else "no_runs_recorded",
        },
        "centre_allocations": centre_rows,
        "historical_trends": historical_trends,
        "scenario_comparisons": scenario_comparisons,
    }


@router.get("/overview")
def get_analytics_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, object]:
    """Return live analytics aggregated from MySQL operational tables."""
    return _assemble_analytics_payload(db, current_user)


@router.get("/report")
def generate_report(
    report_format: Literal["json", "markdown", "csv"] = Query(default="markdown", alias="format"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate a downloadable humanitarian allocation report from actual DB records."""
    data = _assemble_analytics_payload(db, current_user)
    summary: dict[str, object] = data["summary"]  # type: ignore[assignment]
    centres: list[dict[str, object]] = data["centre_allocations"]  # type: ignore[assignment]
    scenarios: list[dict[str, object]] = data["scenario_comparisons"]  # type: ignore[assignment]

    recommendations = []
    if centres:
        highest_unmet = max(centres, key=lambda c: float(c["unmet_kg"]))  # type: ignore[arg-type]
        if float(highest_unmet["unmet_kg"]) > 0:
            recommendations.append(
                f"Prioritize replenishment for {highest_unmet['centre_name']} "
                f"({highest_unmet['unmet_kg']} kg unmet demand)."
            )
    if float(summary["total_supply_kg"]) < float(summary["total_demand_kg"]):
        recommendations.append(
            "Total verified food supply is below aggregate demand; activate emergency procurement."
        )
    if not recommendations:
        recommendations.append("All registered centre demands are currently covered by available stock.")

    report_payload = {
        "title": "ANNA-SETU Humanitarian Food Allocation Report",
        "generated_at": data["generated_at"],
        "mathematical_model": "Weighted Max-Min / Proportional Equity with Jain's Fairness Index",
        "solver_status": summary["solver_status"],
        "resource_availability": {
            "available_kg": summary["total_supply_kg"],
            "reserved_kg": summary["total_reserved_kg"],
        },
        "fairness_metrics": {
            "latest_run_code": summary["latest_run_code"],
            "objective": summary["latest_objective"],
            "jain_fairness_index_percent": summary["latest_fairness_index"],
        },
        "unmet_demand_total_kg": summary["total_unmet_kg"],
        "centre_wise_allocations": centres,
        "scenario_details": scenarios,
        "recommendations": recommendations,
    }

    if report_format == "json":
        return JSONResponse(
            content=report_payload,
            headers={"Content-Disposition": 'attachment; filename="anna-setu-report.json"'},
        )

    if report_format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "Centre Code",
            "Centre Name",
            "Region",
            "Affected Families",
            "Vulnerable Members",
            "Demand (kg)",
            "Allocated (kg)",
            "Unmet (kg)",
            "Satisfaction (%)",
            "Status",
        ])
        for c in centres:
            writer.writerow([
                c["centre_code"],
                c["centre_name"],
                c["region"],
                c["affected_families"],
                c["vulnerable_members"],
                c["demand_kg"],
                c["allocated_kg"],
                c["unmet_kg"],
                c["satisfaction_percent"],
                c["status"],
            ])
        return PlainTextResponse(
            content=buf.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="anna-setu-report.csv"'},
        )

    lines = [
        "# ANNA-SETU Humanitarian Food Allocation Report",
        f"**Generated:** {data['generated_at']}",
        f"**Mathematical Model:** {report_payload['mathematical_model']}",
        f"**Solver Status:** {summary['solver_status']}",
        "",
        "## 1. Resource Availability & Fairness Metrics",
        f"- **Available Food Stock:** {summary['total_supply_kg']} kg",
        f"- **Reserved Stock:** {summary['total_reserved_kg']} kg",
        f"- **Total Demand:** {summary['total_demand_kg']} kg",
        f"- **Total Allocated:** {summary['total_allocated_kg']} kg",
        f"- **Total Unmet Demand:** {summary['total_unmet_kg']} kg",
        f"- **Jain's Fairness Index:** {summary['latest_fairness_index']}%",
        "",
        "## 2. Centre-Wise Allocations",
        "| Centre | Region | Families | Demand (kg) | Allocated (kg) | Unmet (kg) | Satisfaction |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for c in centres:
        lines.append(
            f"| {c['centre_name']} ({c['centre_code']}) | {c['region']} | {c['affected_families']} | "
            f"{c['demand_kg']} | {c['allocated_kg']} | {c['unmet_kg']} | {c['satisfaction_percent']}% |"
        )

    lines.extend(["", "## 3. Emergency Scenario Comparisons"])
    if not scenarios:
        lines.append("- No simulation scenarios recorded.")
    else:
        for s in scenarios:
            lines.append(
                f"- **{s['name']}**: Supply Shock {s['supply_shock_pct']}%, "
                f"Demand Surge +{s['demand_surge_pct']}% → "
                f"Baseline Fairness {s['baseline_fairness']}% vs. Simulated {s['simulated_fairness']}%"
            )

    lines.extend(["", "## 4. Recommendations"])
    for rec in recommendations:
        lines.append(f"- {rec}")

    return PlainTextResponse(
        content="\n".join(lines),
        media_type="text/markdown",
        headers={"Content-Disposition": 'attachment; filename="anna-setu-report.md"'},
    )
