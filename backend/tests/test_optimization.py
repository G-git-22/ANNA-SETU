"""Independent mathematical & constraint tests for ANNA-SETU optimization engine."""

import pytest

from app.optimization.allocator import CentreDemand, solve_allocation


def test_zero_supply_and_zero_demand_boundaries() -> None:
    demands = [CentreDemand("RC-1", families=100, priority_weight=1.2)]
    zero_sup = solve_allocation(0, demands, strategy="max-min")
    assert zero_sup[0].allocated_units == 0
    assert zero_sup[0].satisfaction_ratio == 0.0

    assert solve_allocation(500, [], strategy="max-min") == []

    # All centres have zero demand
    all_zero = solve_allocation(500, [CentreDemand("RC-Z", families=0)], strategy="max-min")
    assert all_zero[0].allocated_units == 0


def test_zero_demand_centre_does_not_break_max_min_for_others() -> None:
    demands = [
        CentreDemand("RC-ZERO", families=0, demand_units=0),
        CentreDemand("RC-A", families=40, demand_units=1000),
        CentreDemand("RC-B", families=40, demand_units=1000),
    ]
    res = solve_allocation(1000, demands, strategy="max-min")
    assert res[0].allocated_units == 0
    assert res[1].allocated_units == 500
    assert res[2].allocated_units == 500


def test_never_over_allocates_beyond_demand_and_supply_equal_or_excess() -> None:
    demands = [
        CentreDemand("RC-1", families=10, demand_units=250),
        CentreDemand("RC-2", families=20, demand_units=500),
    ]
    for strategy in ("equal", "proportional", "max-min"):
        # Supply > total demand (750)
        excess = solve_allocation(5000, demands, strategy=strategy)
        assert sum(r.allocated_units for r in excess) == 750
        assert excess[0].allocated_units <= 250
        assert excess[1].allocated_units <= 500

        # Supply == total demand
        exact = solve_allocation(750, demands, strategy=strategy)
        assert sum(r.allocated_units for r in exact) == 750


def test_identical_demands_skewed_demands_large_inputs_and_reproducibility() -> None:
    identical = [CentreDemand("RC-1", 10, demand_units=500), CentreDemand("RC-2", 10, demand_units=500)]
    r1 = solve_allocation(600, identical, strategy="max-min")
    r2 = solve_allocation(600, identical, strategy="max-min")
    assert r1 == r2
    assert r1[0].allocated_units == 300 and r1[1].allocated_units == 300

    skewed = [CentreDemand("RC-BIG", 1000, demand_units=25000), CentreDemand("RC-SM", 10, demand_units=250)]
    res_skew = solve_allocation(10000, skewed, strategy="proportional")
    assert sum(r.allocated_units for r in res_skew) == 10000

    # Large inputs
    large = solve_allocation(1_000_000, [CentreDemand("RC-L1", 20000), CentreDemand("RC-L2", 20000)], strategy="proportional")
    assert sum(r.allocated_units for r in large) == 1_000_000


def test_negative_and_invalid_inputs_rejected() -> None:
    with pytest.raises(ValueError):
        solve_allocation(-10, [CentreDemand("RC-1", 10)])
    with pytest.raises(ValueError):
        solve_allocation(100, [CentreDemand("RC-1", -5)])
    with pytest.raises(ValueError):
        solve_allocation(100, [CentreDemand("RC-1", 10, priority_weight=0)])


def test_ortools_and_water_filling_fallback_consistency(monkeypatch) -> None:
    import app.optimization.allocator as alloc_mod

    demands = [
        CentreDemand("RC-1", families=40, priority_weight=1.0, demand_units=1000),
        CentreDemand("RC-2", families=40, priority_weight=1.0, demand_units=1000),
    ]
    ortools_res = solve_allocation(1000, demands, strategy="max-min")

    monkeypatch.setattr(alloc_mod, "_solve_max_min_ortools", lambda pool, dems: None)
    fallback_res = solve_allocation(1000, demands, strategy="max-min")

    assert sum(r.allocated_units for r in ortools_res) == 1000
    assert sum(r.allocated_units for r in fallback_res) == 1000
    assert ortools_res == fallback_res
