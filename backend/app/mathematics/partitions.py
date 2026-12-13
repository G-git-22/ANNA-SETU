"""Mathematical intelligence modules for ANNA-SETU (independent from optimization).

Includes:
- Exact integer partition function p(n) via dynamic programming
- Bounded integer partitions (max parts / max part size)
- Restricted/packaging configuration counts for discrete package sizes
- Overflow-safe Hardy-Ramanujan asymptotic approximation
- Ramanujan's congruences mod 5, 7, and 11
"""

from decimal import Decimal, localcontext
import math
from typing import Dict, List


def exact_partition_count(n: int) -> int:
    """Compute exact integer partition count p(n) via dynamic programming."""
    if not isinstance(n, int) or isinstance(n, bool) or n < 0:
        raise ValueError("n must be a non-negative integer")
    if n > 5000:
        raise ValueError("Exact DP computation is capped at n <= 5000 for server safety")
    dp = [0] * (n + 1)
    dp[0] = 1
    for part in range(1, n + 1):
        for total in range(part, n + 1):
            dp[total] += dp[total - part]
    return dp[n]


def bounded_partition_count(
    n: int,
    max_parts: int | None = None,
    max_part_size: int | None = None,
) -> int:
    """Count partitions of n with optional bounds on number of parts and max part size."""
    if n < 0:
        raise ValueError("n must be a non-negative integer")
    if n > 1000:
        raise ValueError("Bounded partition DP is capped at n <= 1000")
    if max_parts is not None and max_parts < 0:
        raise ValueError("max_parts must be non-negative")
    if max_part_size is not None and max_part_size < 0:
        raise ValueError("max_part_size must be non-negative")

    if n == 0:
        return 1
    if max_parts == 0 or max_part_size == 0:
        return 0

    limit_size = n if max_part_size is None else min(n, max_part_size)
    limit_parts = n if max_parts is None else min(n, max_parts)

    # dp[total][parts] = ways to sum to `total` using `parts` parts from {1..limit_size}
    dp = [[0] * (limit_parts + 1) for _ in range(n + 1)]
    dp[0][0] = 1

    for part in range(1, limit_size + 1):
        for total in range(part, n + 1):
            for parts in range(1, limit_parts + 1):
                dp[total][parts] += dp[total - part][parts - 1]

    return sum(dp[n])


def count_packaging_configurations(
    quantity: int,
    allowed_sizes: List[int],
    max_packages: int | None = None,
) -> int:
    """Count distinct unordered ways to form `quantity` using `allowed_sizes`.

    Note: This counts valid packaging configurations; it does not compute an
    optimal humanitarian allocation.
    """
    if quantity < 0:
        raise ValueError("quantity must be non-negative")
    if not allowed_sizes:
        raise ValueError("allowed_sizes must contain at least one positive integer")
    unique_sizes = sorted(set(allowed_sizes))
    if any((not isinstance(s, int) or isinstance(s, bool) or s <= 0) for s in unique_sizes):
        raise ValueError("All package sizes must be positive integers")
    if max_packages is not None and max_packages < 0:
        raise ValueError("max_packages must be non-negative")

    if quantity == 0:
        return 1
    if max_packages == 0:
        return 0

    if max_packages is None:
        dp = [0] * (quantity + 1)
        dp[0] = 1
        for size in unique_sizes:
            for total in range(size, quantity + 1):
                dp[total] += dp[total - size]
        return dp[quantity]

    dp2d = [[0] * (max_packages + 1) for _ in range(quantity + 1)]
    dp2d[0][0] = 1
    for size in unique_sizes:
        for total in range(size, quantity + 1):
            for cnt in range(1, max_packages + 1):
                dp2d[total][cnt] += dp2d[total - size][cnt - 1]
    return sum(dp2d[quantity])


def generate_packaging_configurations(
    quantity: int,
    allowed_sizes: List[int],
    max_packages: int | None = None,
    limit: int = 30,
) -> List[List[int]]:
    """Generate sample packaging configurations in descending package size order."""
    if quantity <= 0 or quantity > 100 or not allowed_sizes:
        return []
    sizes = sorted((s for s in set(allowed_sizes) if s > 0), reverse=True)
    if not sizes:
        return []

    results: List[List[int]] = []

    def backtrack(remaining: int, start_idx: int, current: List[int]) -> None:
        if len(results) >= limit:
            return
        if remaining == 0:
            results.append(list(current))
            return
        if max_packages is not None and len(current) >= max_packages:
            return
        for idx in range(start_idx, len(sizes)):
            size = sizes[idx]
            if size <= remaining:
                current.append(size)
                backtrack(remaining - size, idx, current)
                current.pop()

    backtrack(quantity, 0, [])
    return results


def generate_structured_kit_configurations(
    target_kg: int,
    allowed_sizes: List[int],
    max_packages: int | None = None,
    available_inventory_kg: float | None = None,
    limit: int = 50,
) -> Dict[str, object]:
    """Generate structured relief-kit configurations from restricted integer partitions.

    Note: Partition theory enumerates feasible discrete packaging combinations;
    it does not independently select the socially optimal allocation.
    """
    total_count = count_packaging_configurations(target_kg, allowed_sizes, max_packages=max_packages)
    raw_configs = generate_packaging_configurations(
        target_kg, allowed_sizes, max_packages=max_packages, limit=limit
    )
    sizes_sorted = sorted(set(allowed_sizes), reverse=True)

    structured = []
    for idx, parts in enumerate(raw_configs, start=1):
        counts = {str(s): 0 for s in sizes_sorted}
        for p in parts:
            counts[str(p)] = counts.get(str(p), 0) + 1
        total_weight = sum(parts)
        exceeds_inventory = (
            available_inventory_kg is not None and total_weight > available_inventory_kg
        )
        feasible = (total_weight == target_kg) and not exceeds_inventory
        note = (
            f"Exceeds available inventory ({available_inventory_kg} kg)"
            if exceeds_inventory
            else "Feasible discrete kit configuration"
        )
        structured.append(
            {
                "id": f"KIT-{target_kg}-{idx}",
                "package_counts": counts,
                "total_weight_kg": total_weight,
                "package_count": len(parts),
                "remaining_kg": max(0, target_kg - total_weight),
                "feasible": feasible,
                "feasibility_note": note,
            }
        )

    infeasible_reason = None
    if total_count == 0:
        infeasible_reason = (
            f"Impossible combination: {target_kg} kg cannot be formed exactly from "
            f"package sizes {sorted(set(allowed_sizes))} kg"
            + (f" within {max_packages} packages." if max_packages is not None else ".")
        )

    return {
        "target_kg": target_kg,
        "allowed_sizes_kg": sorted(set(allowed_sizes)),
        "total_configurations": total_count,
        "configurations": structured,
        "infeasible_reason": infeasible_reason,
    }


def hardy_ramanujan_approximation(n: int) -> Dict[str, object]:
    """Compute the leading Hardy-Ramanujan asymptotic estimate safely without float overflow.

    Formula: p(n) ~ (1 / (4 * n * sqrt(3))) * exp(pi * sqrt(2n / 3))
    """
    if not isinstance(n, int) or isinstance(n, bool) or n <= 0:
        raise ValueError("n must be a positive integer for Hardy-Ramanujan approximation")

    with localcontext() as ctx:
        ctx.prec = 60
        pi = Decimal(str(math.pi))
        n_dec = Decimal(n)
        exponent = pi * ((Decimal(2) * n_dec / Decimal(3)).sqrt())
        denom = Decimal(4) * n_dec * Decimal(3).sqrt()
        approx_dec = exponent.exp() / denom
        log10_val = float(approx_dec.log10())

        float_val: float | None
        try:
            f = float(approx_dec)
            float_val = f if math.isfinite(f) else None
        except OverflowError:
            float_val = None

        scientific_str = f"{approx_dec:.6e}"

    return {
        "float_value": float_val,
        "scientific": scientific_str,
        "log10_value": round(log10_val, 6),
        "overflowed_ieee754": float_val is None,
    }


def generate_partitions(n: int, limit: int = 25) -> List[List[int]]:
    """Generate integer partitions of n in descending order, capped at `limit`."""
    if n < 0 or n > 25:
        return []
    results: List[List[int]] = []

    def backtrack(remaining: int, max_part: int, current: List[int]) -> None:
        if len(results) >= limit:
            return
        if remaining == 0:
            results.append(list(current))
            return
        for part in range(min(remaining, max_part), 0, -1):
            current.append(part)
            backtrack(remaining - part, part, current)
            current.pop()

    backtrack(n, n, [])
    return results


def partition_length_distribution(n: int) -> List[Dict[str, int]]:
    """Compute exact distribution of partition lengths (number of parts) for n <= 40."""
    if n <= 0 or n > 40:
        return []
    dp = [[0] * (n + 1) for _ in range(n + 1)]
    dp[0][0] = 1
    for part in range(1, n + 1):
        for total in range(part, n + 1):
            for length in range(1, n + 1):
                dp[total][length] += dp[total - part][length - 1]
    return [{"parts": length, "count": dp[n][length]} for length in range(1, n + 1) if dp[n][length] > 0]


def check_ramanujan_congruences(n: int, p_n: int) -> List[Dict[str, object]]:
    """Evaluate Ramanujan's three classical congruences mod 5, 7, and 11."""
    rules = [
        (5, 4, "p(5k + 4) ≡ 0 (mod 5)"),
        (7, 5, "p(7k + 5) ≡ 0 (mod 7)"),
        (11, 6, "p(11k + 6) ≡ 0 (mod 11)"),
    ]
    checks: List[Dict[str, object]] = []
    for mod, offset, expr in rules:
        applies = n >= offset and (n - offset) % mod == 0
        divisible = applies and (p_n % mod == 0)
        checks.append(
            {
                "modulus": mod,
                "offset": offset,
                "applies_to_n": applies,
                "divisible": divisible,
                "expression": expr,
            }
        )
    return checks


def verify_congruences_range(max_k: int = 5) -> List[Dict[str, object]]:
    """Verify Ramanujan's congruences for k = 0..max_k."""
    if max_k < 0 or max_k > 25:
        raise ValueError("max_k must be between 0 and 25")
    results: List[Dict[str, object]] = []
    for mod, offset, expr in [
        (5, 4, "p(5k + 4) ≡ 0 (mod 5)"),
        (7, 5, "p(7k + 5) ≡ 0 (mod 7)"),
        (11, 6, "p(11k + 6) ≡ 0 (mod 11)"),
    ]:
        cases = []
        for k in range(max_k + 1):
            n_val = mod * k + offset
            p_val = exact_partition_count(n_val)
            cases.append(
                {
                    "k": k,
                    "n": n_val,
                    "p_n": str(p_val),
                    "remainder_mod": p_val % mod,
                    "holds": (p_val % mod == 0),
                }
            )
        results.append({"modulus": mod, "expression": expr, "cases": cases})
    return results
