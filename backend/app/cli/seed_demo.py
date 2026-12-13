"""Idempotent seeder for a realistic [SIMULATED] flood-relief demonstration scenario.

Usage (from backend/):
    python -m app.cli.seed_demo
"""

from decimal import Decimal
import os
import secrets

from app.core.security import hash_password
from app.database.session import SessionLocal
from app.models.domain import (
    FamilyDemand,
    FoodResource,
    ReliefCentre,
    Role,
    SimulationScenario,
    StockMovement,
    User,
)


def seed_simulated_flood_scenario() -> None:
    """Populate simulated flood-relief records without relying on external live data."""
    admin_pw = os.getenv("DEMO_ADMIN_PASSWORD") or secrets.token_urlsafe(12)
    coord_pw = os.getenv("DEMO_COORDINATOR_PASSWORD") or secrets.token_urlsafe(12)

    with SessionLocal() as db:
        # 1. Roles
        role_map: dict[str, Role] = {}
        for role_name, desc in [
            ("admin", "Operations Administrator"),
            ("coordinator", "Field Relief Coordinator"),
            ("analyst", "Mathematical & Optimization Analyst"),
        ]:
            role = db.query(Role).filter(Role.name == role_name).first()
            if role is None:
                role = Role(name=role_name, description=desc)
                db.add(role)
                db.flush()
            role_map[role_name] = role

        # 2. Demo Users
        if not db.query(User).filter(User.email == "admin@anna-setu.org").first():
            db.add(
                User(
                    email="admin@anna-setu.org",
                    full_name="[SIMULATED] Operations Admin",
                    hashed_password=hash_password(admin_pw),
                    role_id=role_map["admin"].id,
                    is_active=True,
                )
            )
            print(f"Created admin@anna-setu.org (password: {admin_pw})")

        if not db.query(User).filter(User.email == "coordinator@anna-setu.org").first():
            db.add(
                User(
                    email="coordinator@anna-setu.org",
                    full_name="[SIMULATED] Field Coordinator",
                    hashed_password=hash_password(coord_pw),
                    role_id=role_map["coordinator"].id,
                    is_active=True,
                )
            )
            print(f"Created coordinator@anna-setu.org (password: {coord_pw})")

        # 3. Simulated Flood-Relief Centres
        centres_data = [
            ("SIM-RC-01", "[SIMULATED] Majuli Riverbank Camp", "Assam North", 420, Decimal("1.35"), "critical"),
            ("SIM-RC-02", "[SIMULATED] Supaul Floodplain Hub", "Bihar Central", 510, Decimal("1.25"), "critical"),
            ("SIM-RC-03", "[SIMULATED] Sundarbans Delta Depot", "West Bengal South", 310, Decimal("1.20"), "active"),
            ("SIM-RC-04", "[SIMULATED] Chamoli Valley Outpost", "Uttarakhand East", 185, Decimal("1.40"), "active"),
        ]
        centre_objs: list[ReliefCentre] = []
        for code, name, region, families, weight, status_str in centres_data:
            existing = db.query(ReliefCentre).filter(ReliefCentre.code == code).first()
            if existing is None:
                existing = ReliefCentre(
                    code=code,
                    name=name,
                    region=region,
                    affected_families=families,
                    priority_weight=weight,
                    status=status_str,
                    coordinator_name="[SIMULATED] Relief Lead",
                )
                db.add(existing)
                db.flush()
            centre_objs.append(existing)

        # 4. Simulated Community Demands
        for c in centre_objs:
            ward = f"{c.region} Sector A"
            if not db.query(FamilyDemand).filter(
                FamilyDemand.centre_id == c.id, FamilyDemand.ward_or_community == ward
            ).first():
                db.add(
                    FamilyDemand(
                        centre_id=c.id,
                        ward_or_community=ward,
                        total_families=c.affected_families,
                        vulnerable_members=int(c.affected_families * 0.35),
                        daily_ration_kg=Decimal(c.affected_families * 25),
                        urgency_level="high" if c.status == "critical" else "medium",
                        is_validated=True,
                    )
                )

        # 5. Simulated Food Resources
        resources_data = [
            ("SIM-RICE-01", "[SIMULATED] Fortified Parboiled Rice", "Grains", Decimal("18500.00"), "Central Depot A"),
            ("SIM-DAL-02", "[SIMULATED] Yellow Split Lentils", "Pulses", Decimal("9400.00"), "Central Depot A"),
            ("SIM-KIT-03", "[SIMULATED] Ready-to-Eat Emergency Kits", "Emergency Kits", Decimal("7100.00"), "Forward Staging B"),
        ]
        for sku, name, cat, qty, wh in resources_data:
            if not db.query(FoodResource).filter(FoodResource.sku == sku).first():
                res = FoodResource(
                    sku=sku,
                    item_name=name,
                    category=cat,
                    available_kg=qty,
                    reserved_kg=Decimal("0.00"),
                    warehouse=wh,
                    expiry_window_days=180,
                )
                db.add(res)
                db.flush()
                db.add(
                    StockMovement(
                        resource_id=res.id,
                        delta_kg=qty,
                        reason="[SIMULATED] Initial flood-relief stock",
                    )
                )

        # 6. Simulated Scenario
        if not db.query(SimulationScenario).filter(
            SimulationScenario.name == "[SIMULATED] Monsoon Bridge Washout (-30% Supply)"
        ).first():
            db.add(
                SimulationScenario(
                    name="[SIMULATED] Monsoon Bridge Washout (-30% Supply)",
                    supply_shock_pct=-30.0,
                    demand_surge_pct=15.0,
                    baseline_fairness=Decimal("94.10"),
                    simulated_fairness=Decimal("90.40"),
                    results_json="[]",
                )
            )

        db.commit()
    print("Simulated flood-relief scenario seeded successfully.")


if __name__ == "__main__":
    seed_simulated_flood_scenario()
