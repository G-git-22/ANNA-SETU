"""Pydantic schemas for mathematical partition and packaging endpoints."""

from typing import List

from pydantic import BaseModel, Field


class PartitionCalculationRequest(BaseModel):
    """Request payload for computing integer partition metrics."""

    n: int = Field(..., ge=1, le=100000, description="Positive integer to evaluate")
    include_sample_partitions: bool = Field(
        default=True,
        description="Whether to return sample partitions (for n <= 25)",
    )


class CongruenceCheck(BaseModel):
    """Result of checking a Ramanujan partition congruence."""

    modulus: int
    offset: int
    applies_to_n: bool
    divisible: bool
    expression: str


class LengthBucket(BaseModel):
    """Count of partitions of n having a given number of parts."""

    parts: int
    count: int


class PartitionCalculationResponse(BaseModel):
    """Exact and Hardy-Ramanujan approximate partition results."""

    n: int
    exact_p_n: str | None
    exact_feasible: bool
    hardy_ramanujan_approx: float | None
    hardy_ramanujan_scientific: str
    hardy_ramanujan_log10: float
    overflowed_ieee754: bool
    relative_error_percent: float | None
    asymptotic_note: str
    congruences: List[CongruenceCheck]
    sample_partitions: List[List[int]]
    length_distribution: List[LengthBucket]


class BoundedPartitionRequest(BaseModel):
    """Request for bounded integer partition count."""

    n: int = Field(..., ge=0, le=500)
    max_parts: int | None = Field(default=None, ge=0, le=500)
    max_part_size: int | None = Field(default=None, ge=0, le=500)


class BoundedPartitionResponse(BaseModel):
    """Response for bounded integer partition count."""

    n: int
    max_parts: int | None
    max_part_size: int | None
    count: str


class PackagingConfigRequest(BaseModel):
    """Request for food packaging configuration counting."""

    quantity_kg: int = Field(..., ge=0, le=1000)
    allowed_sizes_kg: List[int] = Field(..., min_length=1, max_length=20)
    max_packages: int | None = Field(default=None, ge=0, le=500)
    available_inventory_kg: float | None = Field(default=None, ge=0.0)


class StructuredKitConfig(BaseModel):
    """Structured relief-kit configuration derived from an integer partition."""

    id: str
    package_counts: dict[str, int]
    total_weight_kg: int
    package_count: int
    remaining_kg: int
    feasible: bool
    feasibility_note: str


class PackagingConfigResponse(BaseModel):
    """Response for food packaging configuration counting."""

    quantity_kg: int
    allowed_sizes_kg: List[int]
    max_packages: int | None
    configuration_count: str
    sample_configurations: List[List[int]]
    structured_configurations: List[StructuredKitConfig]
    infeasible_reason: str | None = None
    explanatory_note: str
