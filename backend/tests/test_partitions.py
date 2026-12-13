"""Comprehensive tests for Ramanujan partition theory, congruences, packaging, and Hardy-Ramanujan."""

from fastapi.testclient import TestClient
import pytest

from app.mathematics.partitions import (
    bounded_partition_count,
    check_ramanujan_congruences,
    count_packaging_configurations,
    exact_partition_count,
    hardy_ramanujan_approximation,
    verify_congruences_range,
)
from tests.test_api_complete import api_client  # noqa: F401


def test_known_exact_partition_values() -> None:
    known = {0: 1, 1: 1, 2: 2, 3: 3, 4: 5, 5: 7, 6: 11, 7: 15, 10: 42, 20: 627, 50: 204226}
    for n, expected in known.items():
        assert exact_partition_count(n) == expected


def test_bounded_partitions_and_boundaries() -> None:
    assert bounded_partition_count(0) == 1
    assert bounded_partition_count(5, max_parts=0) == 0
    assert bounded_partition_count(5, max_part_size=0) == 0
    # Partitions of 5 with max 2 parts: [5], [4,1], [3,2] -> 3
    assert bounded_partition_count(5, max_parts=2) == 3
    # Partitions of 5 with max part size 2: [2,2,1], [2,1,1,1], [1,1,1,1,1] -> 3
    assert bounded_partition_count(5, max_part_size=2) == 3


def test_packaging_configurations_20kg_example() -> None:
    # Allowed sizes {1, 2, 5} for 20 kg -> 29 distinct unordered configurations
    assert count_packaging_configurations(20, [1, 2, 5]) == 29
    assert count_packaging_configurations(0, [1, 2, 5]) == 1

    with pytest.raises(ValueError):
        count_packaging_configurations(20, [])
    with pytest.raises(ValueError):
        count_packaging_configurations(20, [1, -2])


def test_ramanujan_congruences_multiple_k() -> None:
    results = verify_congruences_range(max_k=6)
    assert len(results) == 3
    for group in results:
        for case in group["cases"]:
            assert case["holds"] is True
            assert case["remainder_mod"] == 0

    p_4 = exact_partition_count(4)
    checks_4 = check_ramanujan_congruences(4, p_4)
    mod5 = next(c for c in checks_4 if c["modulus"] == 5)
    assert mod5["applies_to_n"] is True
    assert mod5["divisible"] is True


def test_hardy_ramanujan_approximation_and_large_n_safety() -> None:
    exact_100 = exact_partition_count(100)
    approx_100 = hardy_ramanujan_approximation(100)
    assert approx_100["float_value"] is not None
    rel_err = abs(approx_100["float_value"] - exact_100) / exact_100
    assert rel_err < 0.05

    # Large n = 100,000 exceeds IEEE-754 float (~1e345) but must not crash
    large = hardy_ramanujan_approximation(100000)
    assert large["overflowed_ieee754"] is True
    assert large["float_value"] is None
    assert "e+" in str(large["scientific"])

    with pytest.raises(ValueError):
        hardy_ramanujan_approximation(0)


def test_math_api_endpoints(api_client: TestClient) -> None:  # noqa: F811
    p_res = api_client.post("/api/v1/math/partitions", json={"n": 100000, "include_sample_partitions": False})
    assert p_res.status_code == 200
    p_json = p_res.json()
    assert p_json["overflowed_ieee754"] is True
    assert p_json["exact_feasible"] is False

    pkg_res = api_client.post(
        "/api/v1/math/packaging",
        json={"quantity_kg": 20, "allowed_sizes_kg": [1, 2, 5]},
    )
    assert pkg_res.status_code == 200
    assert pkg_res.json()["configuration_count"] == "29"

    bad_res = api_client.post(
        "/api/v1/math/packaging",
        json={"quantity_kg": 20, "allowed_sizes_kg": []},
    )
    assert bad_res.status_code == 422

    # Structured configurations & impossible combination check
    ok_kit = api_client.post(
        "/api/v1/math/packaging",
        json={"quantity_kg": 20, "allowed_sizes_kg": [1, 2, 5], "available_inventory_kg": 20},
    )
    assert ok_kit.status_code == 200
    assert len(ok_kit.json()["structured_configurations"]) == 29
    assert all(k["feasible"] is True for k in ok_kit.json()["structured_configurations"])

    impossible = api_client.post(
        "/api/v1/math/packaging",
        json={"quantity_kg": 3, "allowed_sizes_kg": [2, 5]},
    )
    assert impossible.status_code == 200
    assert impossible.json()["configuration_count"] == "0"
    assert impossible.json()["infeasible_reason"] is not None
