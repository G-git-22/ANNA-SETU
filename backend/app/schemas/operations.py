"""Pydantic schemas for relief centres, demands, resources, allocations, and simulations."""

from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Literal

from pydantic import BaseModel, Field


class ReliefCentreCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    name: str = Field(..., min_length=2, max_length=160)
    region: str = Field(..., min_length=2, max_length=120)
    affected_families: int = Field(..., ge=0)
    priority_weight: Decimal = Field(default=Decimal("1.00"), ge=Decimal("0.1"), le=Decimal("5.0"))
    status: Literal["active", "critical", "standby"] = "active"
    coordinator_name: str = Field(default="Unassigned", min_length=2, max_length=120)


class ReliefCentreUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    region: str | None = Field(default=None, min_length=2, max_length=120)
    affected_families: int | None = Field(default=None, ge=0)
    priority_weight: Decimal | None = Field(default=None, ge=Decimal("0.1"), le=Decimal("5.0"))
    status: Literal["active", "critical", "standby"] | None = None
    coordinator_name: str | None = Field(default=None, min_length=2, max_length=120)


class ReliefCentreResponse(BaseModel):
    id: int
    code: str
    name: str
    region: str
    affected_families: int
    priority_weight: float
    status: str
    coordinator_name: str
    created_at: datetime


class FamilyDemandCreate(BaseModel):
    centre_id: int = Field(..., gt=0)
    ward_or_community: str = Field(..., min_length=2, max_length=160)
    total_families: int = Field(..., gt=0)
    vulnerable_members: int = Field(default=0, ge=0)
    daily_ration_kg: Decimal = Field(..., ge=Decimal("0"))
    urgency_level: Literal["high", "medium", "standard"] = "standard"


class FamilyDemandUpdate(BaseModel):
    total_families: int | None = Field(default=None, gt=0)
    vulnerable_members: int | None = Field(default=None, ge=0)
    daily_ration_kg: Decimal | None = Field(default=None, ge=Decimal("0"))
    urgency_level: Literal["high", "medium", "standard"] | None = None


class FamilyDemandResponse(BaseModel):
    id: int
    centre_id: int
    ward_or_community: str
    total_families: int
    vulnerable_members: int
    daily_ration_kg: float
    urgency_level: str
    is_validated: bool
    last_verified_at: datetime | None
    created_at: datetime


class FoodResourceCreate(BaseModel):
    sku: str = Field(..., min_length=2, max_length=48)
    item_name: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=64)
    available_kg: Decimal = Field(..., ge=Decimal("0"))
    reserved_kg: Decimal = Field(default=Decimal("0"), ge=Decimal("0"))
    warehouse: str = Field(..., min_length=2, max_length=120)
    expiry_window_days: int = Field(default=180, ge=0)
    kcal_per_kg: int = Field(default=3500, ge=0, le=10000)
    protein_g_per_kg: int = Field(default=100, ge=0, le=1000)
    package_sizes_csv: str = Field(default="1,2,5", min_length=1, max_length=64)
    is_perishable: bool = Field(default=False)


class StockAdjustmentRequest(BaseModel):
    delta_kg: Decimal = Field(..., description="Positive to add stock, negative to deduct")
    reason: str = Field(..., min_length=3, max_length=255)


class FoodResourceResponse(BaseModel):
    id: int
    sku: str
    item_name: str
    category: str
    available_kg: float
    reserved_kg: float
    warehouse: str
    expiry_window_days: int
    kcal_per_kg: int = 3500
    protein_g_per_kg: int = 100
    package_sizes_csv: str = "1,2,5"
    is_perishable: bool = False
    updated_at: datetime


class AllocationRunCreate(BaseModel):
    available_kg: Decimal = Field(..., gt=Decimal("0"))
    objective: Literal["equal", "max-min", "proportional", "jain-index"] = "max-min"
    resource_id: int | None = Field(
        default=None,
        description="Optional FoodResource ID to validate and deduct stock atomically",
    )
    idempotency_key: str | None = Field(
        default=None,
        min_length=4,
        max_length=48,
        description="Optional unique key to prevent duplicate allocation execution",
    )


class AllocationItemResponse(BaseModel):
    centre_id: int
    centre_code: str
    centre_name: str
    demand_kg: float
    allocated_kg: float
    satisfaction_percent: float


class AllocationRunResponse(BaseModel):
    id: int
    run_code: str
    objective: str
    total_available_kg: float
    total_allocated_kg: float
    fairness_index: float
    status: str
    created_at: datetime
    allocations: List[AllocationItemResponse]


class MultiCommodityAllocationRequest(BaseModel):
    resource_ids: List[int] | None = Field(
        default=None,
        description="Optional list of FoodResource IDs to include; defaults to all positive-stock batches",
    )
    centre_ids: List[int] | None = Field(
        default=None,
        description="Optional list of ReliefCentre IDs to include; defaults to all active centres with positive demand",
    )
    min_kcal_per_family: int = Field(default=12000, ge=0, le=100000)
    min_protein_g_per_family: int = Field(default=300, ge=0, le=5000)
    enforce_fefo: bool = Field(default=True)
    idempotency_key: str | None = Field(default=None, min_length=4, max_length=48)


class CommodityAllocationLineResponse(BaseModel):
    centre_id: int
    centre_code: str
    centre_name: str
    resource_id: int
    sku: str
    item_name: str
    category: str
    allocated_kg: float
    expiry_window_days: int
    kcal_provided: int
    protein_g_provided: int
    packaging_config_count: str
    sample_kit_breakdown: Dict[str, int]
    rationale: str


class CentreNutritionalOutcomeResponse(BaseModel):
    centre_id: int
    centre_code: str
    centre_name: str
    demand_kg: float
    allocated_kg: float
    satisfaction_percent: float
    kcal_provided: int
    kcal_target: int
    kcal_coverage_percent: float
    protein_g_provided: int
    protein_target_g: int
    protein_coverage_percent: float
    rationale: str


class MultiCommodityAllocationResponse(BaseModel):
    id: int
    run_code: str
    solver_status: str
    used_ortools: bool
    enforce_fefo: bool
    total_available_kg: float
    total_allocated_kg: float
    total_demand_kg: float
    fairness_index: float
    category_totals_kg: Dict[str, int]
    warnings: List[str]
    explanation_summary: str
    centre_outcomes: List[CentreNutritionalOutcomeResponse]
    commodity_lines: List[CommodityAllocationLineResponse]
    created_at: datetime


class SimulationScenarioCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    supply_shock_pct: float = Field(..., ge=-90.0, le=200.0)
    demand_surge_pct: float = Field(..., ge=-50.0, le=300.0)
    base_supply_kg: float = Field(default=35000.0, gt=0)


class SimulationScenarioUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    supply_shock_pct: float | None = Field(default=None, ge=-90.0, le=200.0)
    demand_surge_pct: float | None = Field(default=None, ge=-50.0, le=300.0)


class SimulationScenarioResponse(BaseModel):
    id: int
    name: str
    supply_shock_pct: float
    demand_surge_pct: float
    baseline_fairness: float
    simulated_fairness: float
    results_json: str
    created_at: datetime
    updated_at: datetime
