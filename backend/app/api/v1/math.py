"""Mathematical partition, congruence, and packaging API endpoints."""

from decimal import Decimal
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.mathematics.partitions import (
    bounded_partition_count,
    check_ramanujan_congruences,
    count_packaging_configurations,
    exact_partition_count,
    generate_packaging_configurations,
    generate_partitions,
    generate_structured_kit_configurations,
    hardy_ramanujan_approximation,
    partition_length_distribution,
    verify_congruences_range,
)
from app.models.domain import PartitionCalculationRecord
from app.schemas.mathematics import (
    BoundedPartitionRequest,
    BoundedPartitionResponse,
    CongruenceCheck,
    LengthBucket,
    PackagingConfigRequest,
    PackagingConfigResponse,
    PartitionCalculationRequest,
    PartitionCalculationResponse,
)

router = APIRouter(prefix="/math", tags=["Mathematics"])

EXACT_DP_FEASIBLE_LIMIT = 2000


@router.post("/partitions", response_model=PartitionCalculationResponse)
def compute_partitions(
    payload: PartitionCalculationRequest,
    db: Session = Depends(get_db),
) -> PartitionCalculationResponse:
    """Compute exact p(n) (when feasible), overflow-safe Hardy-Ramanujan approximation, and congruences."""
    approx_data = hardy_ramanujan_approximation(payload.n)
    exact_feasible = payload.n <= EXACT_DP_FEASIBLE_LIMIT

    exact_val: int | None = None
    rel_error: float | None = None
    congruences: list[CongruenceCheck] = []

    if exact_feasible:
        exact_val = exact_partition_count(payload.n)
        congruences_raw = check_ramanujan_congruences(payload.n, exact_val)
        congruences = [CongruenceCheck(**item) for item in congruences_raw]

        if exact_val > 0:
            approx_dec = Decimal(approx_data["scientific"])  # type: ignore[arg-type]
            exact_dec = Decimal(exact_val)
            rel_error = float((abs(approx_dec - exact_dec) / exact_dec) * Decimal(100))
        else:
            rel_error = 0.0
    else:
        congruences_raw = []

    samples = (
        generate_partitions(payload.n, limit=24)
        if payload.include_sample_partitions and payload.n <= 25
        else []
    )
    length_dist = [LengthBucket(**b) for b in partition_length_distribution(payload.n)]

    record = PartitionCalculationRecord(
        n_value=payload.n,
        exact_p_n=str(exact_val) if exact_val is not None else "exceeded_dp_cap",
        hardy_ramanujan_approx=(
            float(approx_data["float_value"])  # type: ignore[arg-type]
            if approx_data["float_value"] is not None
            else float("inf")
        ),
        relative_error_percent=round(rel_error, 4) if rel_error is not None else -1.0,
        congruences_json=json.dumps(congruences_raw),
    )
    db.add(record)
    db.commit()

    return PartitionCalculationResponse(
        n=payload.n,
        exact_p_n=str(exact_val) if exact_val is not None else None,
        exact_feasible=exact_feasible,
        hardy_ramanujan_approx=approx_data["float_value"],  # type: ignore[arg-type]
        hardy_ramanujan_scientific=str(approx_data["scientific"]),
        hardy_ramanujan_log10=float(approx_data["log10_value"]),  # type: ignore[arg-type]
        overflowed_ieee754=bool(approx_data["overflowed_ieee754"]),
        relative_error_percent=round(rel_error, 4) if rel_error is not None else None,
        asymptotic_note=(
            "The Hardy-Ramanujan formula is an asymptotic approximation, not an exact formula. "
            "Relative error decreases as n grows, but exact integer values require dynamic programming "
            "or Rademacher's convergent series."
        ),
        congruences=congruences,
        sample_partitions=samples,
        length_distribution=length_dist,
    )


@router.post("/bounded", response_model=BoundedPartitionResponse)
def compute_bounded_partitions(
    payload: BoundedPartitionRequest,
) -> BoundedPartitionResponse:
    """Compute bounded integer partition count with max_parts and/or max_part_size."""
    try:
        count = bounded_partition_count(
            payload.n,
            max_parts=payload.max_parts,
            max_part_size=payload.max_part_size,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return BoundedPartitionResponse(
        n=payload.n,
        max_parts=payload.max_parts,
        max_part_size=payload.max_part_size,
        count=str(count),
    )


@router.post("/packaging", response_model=PackagingConfigResponse)
def compute_packaging_configurations(
    payload: PackagingConfigRequest,
) -> PackagingConfigResponse:
    """Count and structure valid food packaging configurations for a quantity and package sizes."""
    try:
        structured = generate_structured_kit_configurations(
            payload.quantity_kg,
            payload.allowed_sizes_kg,
            max_packages=payload.max_packages,
            available_inventory_kg=payload.available_inventory_kg,
            limit=50,
        )
        samples = generate_packaging_configurations(
            payload.quantity_kg,
            payload.allowed_sizes_kg,
            max_packages=payload.max_packages,
            limit=24,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return PackagingConfigResponse(
        quantity_kg=payload.quantity_kg,
        allowed_sizes_kg=sorted(set(payload.allowed_sizes_kg)),
        max_packages=payload.max_packages,
        configuration_count=str(structured["total_configurations"]),
        sample_configurations=samples,
        structured_configurations=structured["configurations"],  # type: ignore[arg-type]
        infeasible_reason=structured["infeasible_reason"],  # type: ignore[arg-type]
        explanatory_note=(
            "Partition theory enumerates all valid discrete packaging configurations for the given "
            "quantity and package sizes. It does not independently select the optimal humanitarian "
            "allocation, which is solved separately by the Optimization Engine."
        ),
    )


@router.get("/congruences/verify")
def verify_ramanujan_congruences(
    max_k: int = Query(default=4, ge=0, le=20),
) -> dict[str, object]:
    """Verify Ramanujan's congruences mod 5, 7, and 11 for k = 0..max_k."""
    return {
        "max_k": max_k,
        "congruences": verify_congruences_range(max_k),
    }


@router.get("/history")
def list_partition_history(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """Return recent partition calculations."""
    records = (
        db.query(PartitionCalculationRecord)
        .order_by(PartitionCalculationRecord.id.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": r.id,
            "n": r.n_value,
            "exact_p_n": r.exact_p_n,
            "hardy_ramanujan_approx": r.hardy_ramanujan_approx,
            "relative_error_percent": r.relative_error_percent,
            "created_at": r.created_at.isoformat(),
        }
        for r in records
    ]
