"""Comprehensive tests for Multi-Commodity FEFO & Nutritional OR-Tools Optimization."""

from fastapi.testclient import TestClient
import pytest

from app.optimization.allocator import (
    CentreNutritionalDemand,
    CommodityBatch,
    solve_multicommodity_allocation,
)
from tests.test_api_complete import _login, api_client  # noqa: F401


def test_fefo_dispatches_near_expiry_batch_first() -> None:
    batches = [
        CommodityBatch(
            resource_id=1,
            sku="RICE-FRESH",
            item_name="Rice Reserve",
            category="Grains",
            available_kg=500,
            expiry_window_days=180,
            kcal_per_kg=3600,
            protein_g_per_kg=70,
            package_sizes=(1, 2, 5),
        ),
        CommodityBatch(
            resource_id=2,
            sku="RICE-URGENT",
            item_name="Rice Near-Expiry",
            category="Grains",
            available_kg=300,
            expiry_window_days=5,
            kcal_per_kg=3600,
            protein_g_per_kg=70,
            package_sizes=(1, 2, 5),
        ),
    ]
    centres = [
        CentreNutritionalDemand(
            centre_id=1,
            centre_code="RC-1",
            centre_name="Flood Hub",
            families=12,
            demand_kg=300,
        )
    ]
    outcome = solve_multicommodity_allocation(batches, centres, enforce_fefo=True)
    assert outcome.total_allocated_kg == 300
    urgent_alloc = sum(ln.allocated_kg for ln in outcome.commodity_lines if ln.sku == "RICE-URGENT")
    assert urgent_alloc == 300


def test_multicommodity_nutrition_and_ramanujan_packaging() -> None:
    batches = [
        CommodityBatch(
            resource_id=10,
            sku="GRAIN-01",
            item_name="Rice",
            category="Grains",
            available_kg=20,
            expiry_window_days=15,
            kcal_per_kg=3600,
            protein_g_per_kg=70,
            package_sizes=(1, 2, 5),
        ),
        CommodityBatch(
            resource_id=11,
            sku="PULSE-01",
            item_name="Lentils",
            category="Pulses",
            available_kg=20,
            expiry_window_days=25,
            kcal_per_kg=3400,
            protein_g_per_kg=240,
            package_sizes=(1, 2, 5),
        ),
    ]
    centres = [
        CentreNutritionalDemand(
            centre_id=1,
            centre_code="RC-A",
            centre_name="Centre A",
            families=1,
            vulnerable_members=2,
            priority_weight=1.2,
            demand_kg=20,
        ),
        CentreNutritionalDemand(
            centre_id=2,
            centre_code="RC-B",
            centre_name="Centre B",
            families=1,
            vulnerable_members=0,
            priority_weight=1.0,
            demand_kg=20,
        ),
    ]
    outcome = solve_multicommodity_allocation(batches, centres, enforce_fefo=True)
    assert outcome.total_allocated_kg == 40
    assert outcome.fairness_index == 100.0
    for co in outcome.centre_outcomes:
        assert co.allocated_kg == 20
        assert co.kcal_provided > 0
        assert co.protein_g_provided > 0
    # Verify Ramanujan p_{1,2,5}(20) == 29 when a 20 kg line exists
    for ln in outcome.commodity_lines:
        if ln.allocated_kg == 20:
            assert ln.packaging_config_count == "29"


def test_multicommodity_boundaries_and_invalid_inputs() -> None:
    centres = [CentreNutritionalDemand(centre_id=1, centre_code="RC-1", centre_name="Hub", families=10)]
    zero_supply = solve_multicommodity_allocation([], centres)
    assert zero_supply.solver_status == "NO_SUPPLY"
    assert zero_supply.total_allocated_kg == 0

    with pytest.raises(ValueError):
        solve_multicommodity_allocation(
            [
                CommodityBatch(
                    resource_id=1,
                    sku="BAD",
                    item_name="Bad",
                    category="Grains",
                    available_kg=-5,
                    expiry_window_days=10,
                )
            ],
            centres,
        )


def test_multicommodity_api_end_to_end_and_idempotency(
    api_client: TestClient,  # noqa: F811
) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "MC-C1", "name": "River Hub", "region": "Assam", "affected_families": 40, "priority_weight": 1.3},
    )
    api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "MC-C2", "name": "Hill Hub", "region": "Assam", "affected_families": 40, "priority_weight": 1.0},
    )

    r1 = api_client.post(
        "/api/v1/resources",
        headers=headers,
        json={
            "sku": "MC-RICE",
            "item_name": "Fortified Rice",
            "category": "Grains",
            "available_kg": 600,
            "warehouse": "Depot A",
            "expiry_window_days": 10,
            "kcal_per_kg": 3600,
            "protein_g_per_kg": 75,
            "package_sizes_csv": "1,2,5",
            "is_perishable": True,
        },
    )
    assert r1.status_code == 201
    r2 = api_client.post(
        "/api/v1/resources",
        headers=headers,
        json={
            "sku": "MC-DAL",
            "item_name": "Yellow Lentils",
            "category": "Pulses",
            "available_kg": 400,
            "warehouse": "Depot A",
            "expiry_window_days": 45,
            "kcal_per_kg": 3400,
            "protein_g_per_kg": 240,
            "package_sizes_csv": "1,2,5",
            "is_perishable": False,
        },
    )
    assert r2.status_code == 201

    # FEFO sort returns 10-day batch before 45-day batch
    fefo_list = api_client.get("/api/v1/resources?sort=fefo", headers=headers).json()
    assert fefo_list[0]["sku"] == "MC-RICE"

    # Run multi-commodity FEFO allocation with idempotency key
    mc_res = api_client.post(
        "/api/v1/allocations/multicommodity",
        headers=headers,
        json={"enforce_fefo": True, "idempotency_key": "MC-IDEM-001"},
    )
    assert mc_res.status_code == 201
    mc_json = mc_res.json()
    assert mc_json["total_allocated_kg"] == 1000.0
    assert mc_json["enforce_fefo"] is True
    assert len(mc_json["centre_outcomes"]) == 2
    assert len(mc_json["commodity_lines"]) >= 2

    # Idempotent replay returns exact same run without double deducting
    replay = api_client.post(
        "/api/v1/allocations/multicommodity",
        headers=headers,
        json={"enforce_fefo": True, "idempotency_key": "MC-IDEM-001"},
    )
    assert replay.status_code == 201
    assert replay.json()["id"] == mc_json["id"]

    # Stock is atomically deducted to 0 across both batches
    inv_after = api_client.get("/api/v1/resources?sort=fefo", headers=headers).json()
    assert sum(item["available_kg"] for item in inv_after) == 0.0
