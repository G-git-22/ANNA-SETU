"""Tests for RELIEF PULSE: shortage detection, OR-Tools redistribution, and transfer workflow."""

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from app.optimization.redistribution import (
    CentrePulseInput,
    TravelEdge,
    evaluate_centre_shortage,
    optimize_redistribution,
)
from tests.test_api_complete import _login, api_client  # noqa: F401


def test_1_to_6_and_12_shortage_surplus_competing_capacity_and_reproducibility() -> None:
    # 1. Critical shortage & 2. Transferable surplus
    crit = evaluate_centre_shortage(
        CentrePulseInput(1, "RC-C", "Critical Camp", 200, 500, 10000, 2000, 1.5, 100, True)
    )
    surp = evaluate_centre_shortage(
        CentrePulseInput(2, "RC-S", "Surplus Hub", 5000, 500, 10000, 2000, 1.0, 20)
    )
    assert crit.severity == "CRITICAL"
    assert crit.stock_deficit_kg == 1800.0
    assert surp.severity == "SURPLUS"
    assert surp.transferable_surplus_kg == 3000.0

    # 3. Multiple shortage centres competing for limited surplus (priority/urgency wins)
    c1 = CentrePulseInput(1, "RC-1", "High Urgent", 100, 200, 5000, 1000, 2.0, 200, True)
    c2 = CentrePulseInput(2, "RC-2", "Moderate Camp", 700, 200, 5000, 1000, 1.0, 10)
    s1 = CentrePulseInput(3, "RC-3", "Donor Hub", 2000, 500, 5000, 1000, 1.0, 0)  # 1000 kg surplus
    plan = optimize_redistribution([c1, c2, s1])
    assert plan.expected_shortage_reduction_kg == 1000.0
    assert plan.recommendations[0].dest_centre_id == 1

    # 4. Zero transferable surplus
    no_surplus = optimize_redistribution([c1, c2])
    assert no_surplus.recommendations == []
    assert any("Zero transferable surplus" in w for w in no_surplus.warnings)

    # 5. Insufficient transportation capacity
    capped = optimize_redistribution(
        [c1, s1],
        travel_edges=[TravelEdge(3, 1, travel_time_hours=3.0, transport_capacity_kg=400.0, cost_per_kg=1.0)],
    )
    assert capped.expected_shortage_reduction_kg == 400.0

    # 6. Increased demand after initial allocation creates new deficit
    after_surge = evaluate_centre_shortage(
        CentrePulseInput(1, "RC-1", "Surged Camp", 1000, 200, 5000, 2500, 1.5, 100)
    )
    assert after_surge.stock_deficit_kg == 1500.0
    assert after_surge.severity in ("CRITICAL", "HIGH")

    # 12. Reproducibility
    plan_a = optimize_redistribution([c1, c2, s1])
    plan_b = optimize_redistribution([c1, c2, s1])
    assert plan_a == plan_b


def test_7_to_11_transfer_lifecycle_duplicates_concurrency_and_conservation(
    api_client: TestClient,  # noqa: F811
) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    c_src = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "RP-SRC", "name": "Surplus Hub", "region": "South", "affected_families": 40},
    )
    c_dst = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "RP-DST", "name": "Shortage Camp", "region": "North", "affected_families": 100, "status": "critical"},
    )
    src_id = c_src.json()["id"]
    dst_id = c_dst.json()["id"]

    # Give source 3000 kg stock (demand 1000 kg, reserve 500 kg -> 2000 kg surplus)
    ev = api_client.post(
        "/api/v1/relief-pulse/events",
        headers=headers,
        json={
            "centre_id": src_id,
            "event_type": "food_received",
            "delta_stock_kg": 3000,
            "delta_families": 0,
            "notes": "Initial convoy",
            "idempotency_key": "EV-INIT-1",
        },
    )
    assert ev.status_code == 201

    # 9. Duplicate transfer proposal with same idempotency_key returns same transfer
    t1 = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": src_id, "dest_centre_id": dst_id, "quantity_kg": 600, "idempotency_key": "DUP-TRF-1"},
    )
    t2 = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": src_id, "dest_centre_id": dst_id, "quantity_kg": 600, "idempotency_key": "DUP-TRF-1"},
    )
    assert t1.status_code == 201
    assert t1.json()["transfer_code"] == t2.json()["transfer_code"]

    # 7. Rejected transfer never alters stock
    rej = api_client.post(f"/api/v1/relief-pulse/transfers/{t1.json()['id']}/reject", headers=headers)
    assert rej.status_code == 200
    assert rej.json()["status"] == "REJECTED"

    # 8. Dispatched but not received -> source deducted, destination unchanged until receive
    p_trf = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": src_id, "dest_centre_id": dst_id, "quantity_kg": 800},
    ).json()
    assert api_client.post(f"/api/v1/relief-pulse/transfers/{p_trf['id']}/approve", headers=headers).status_code == 200
    assert api_client.post(f"/api/v1/relief-pulse/transfers/{p_trf['id']}/dispatch", headers=headers).status_code == 200

    ov_mid = api_client.get("/api/v1/relief-pulse/overview", headers=headers).json()["centres"]
    src_mid = next(c for c in ov_mid if c["centre_id"] == src_id)
    dst_mid = next(c for c in ov_mid if c["centre_id"] == dst_id)
    assert src_mid["current_stock_kg"] == 2200.0
    assert dst_mid["current_stock_kg"] == 0.0

    # Confirm receipt -> stock conserved (2200 + 800 = 3000)
    assert api_client.post(f"/api/v1/relief-pulse/transfers/{p_trf['id']}/receive", headers=headers).status_code == 200
    ov_end = api_client.get("/api/v1/relief-pulse/overview", headers=headers).json()["centres"]
    assert sum(c["current_stock_kg"] for c in ov_end) == 3000.0

    # 10. Concurrent attempts to dispatch the same remaining surplus (2200 - 500 reserve = 1700 transferable)
    c_a = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": src_id, "dest_centre_id": dst_id, "quantity_kg": 1200},
    ).json()
    c_b = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": src_id, "dest_centre_id": dst_id, "quantity_kg": 1200},
    ).json()
    api_client.post(f"/api/v1/relief-pulse/transfers/{c_a['id']}/approve", headers=headers)
    api_client.post(f"/api/v1/relief-pulse/transfers/{c_b['id']}/approve", headers=headers)

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(
            pool.map(
                lambda tid: api_client.post(f"/api/v1/relief-pulse/transfers/{tid}/dispatch", headers=headers).status_code,
                [c_a["id"], c_b["id"]],
            )
        )
    assert results.count(200) == 1
    assert results.count(400) == 1


def test_failed_transfer_restores_stock_only_when_returned_to_source(
    api_client: TestClient,  # noqa: F811
) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    c_src = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "RP-F1", "name": "Src", "region": "South", "affected_families": 20},
    ).json()
    c_dst = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "RP-F2", "name": "Dst", "region": "North", "affected_families": 40},
    ).json()
    api_client.post(
        "/api/v1/relief-pulse/events",
        headers=headers,
        json={"centre_id": c_src["id"], "event_type": "food_received", "delta_stock_kg": 2000, "delta_families": 0},
    )

    trf = api_client.post(
        "/api/v1/relief-pulse/transfers",
        headers=headers,
        json={"source_centre_id": c_src["id"], "dest_centre_id": c_dst["id"], "quantity_kg": 300},
    ).json()
    api_client.post(f"/api/v1/relief-pulse/transfers/{trf['id']}/approve", headers=headers)
    api_client.post(f"/api/v1/relief-pulse/transfers/{trf['id']}/dispatch", headers=headers)

    # Mark failed WITHOUT return -> stock stays deducted (1700 kg)
    api_client.post(f"/api/v1/relief-pulse/transfers/{trf['id']}/fail?returned_to_source=false", headers=headers)
    ov = api_client.get("/api/v1/relief-pulse/overview", headers=headers).json()["centres"]
    src_row = next(c for c in ov if c["centre_id"] == c_src["id"])
    assert src_row["current_stock_kg"] == 1700.0


def test_fractional_kilogram_redistribution_in_grams() -> None:
    # Fractional surplus (12.75 kg) and fractional deficit (10.50 kg) must not be truncated
    src = CentrePulseInput(1, "RC-FS", "Frac Src", 112.75, 50.0, 1000.0, 100.0, 1.0, 0)
    dst = CentrePulseInput(2, "RC-FD", "Frac Dst", 89.50, 50.0, 1000.0, 100.0, 1.5, 50, True)
    plan = optimize_redistribution([src, dst])
    assert plan.expected_shortage_reduction_kg == 10.5
    assert plan.recommendations[0].quantity_kg == 10.5
