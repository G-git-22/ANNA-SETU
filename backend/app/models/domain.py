"""Normalized MySQL 8 SQLAlchemy ORM models for ANNA-SETU."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Organization(Base):
    """Humanitarian organization / NGO tenant for data isolation."""

    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    users: Mapped[list["User"]] = relationship(back_populates="organization")


class RevokedToken(Base):
    """Persistent JWT revocation list (jti) surviving restarts and multi-worker setups."""

    __tablename__ = "revoked_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    jti: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    revoked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class RateLimitBucket(Base):
    """Persistent database-backed sliding-window rate limit counter."""

    __tablename__ = "rate_limit_buckets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    bucket_key: Mapped[str] = mapped_column(String(190), unique=True, nullable=False, index=True)
    window_start: Mapped[float] = mapped_column(Float, nullable=False)
    count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)


class Role(Base):
    """RBAC role definition (admin, coordinator, analyst)."""

    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base):
    """Authenticated platform user."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    role: Mapped["Role"] = relationship(back_populates="users")
    organization: Mapped["Organization | None"] = relationship(back_populates="users")
    audit_logs: Mapped[list["AuditLog"]] = relationship(back_populates="user")


class ReliefCentre(Base):
    """Humanitarian relief distribution centre serving affected families."""

    __tablename__ = "relief_centres"
    __table_args__ = (
        CheckConstraint("affected_families >= 0", name="ck_relief_centres_families_nonneg"),
        CheckConstraint("priority_weight >= 0.1", name="ck_relief_centres_weight_pos"),
        Index("ix_relief_centres_region_status", "region", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    region: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    affected_families: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    priority_weight: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("1.00"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False, index=True)
    coordinator_name: Mapped[str] = mapped_column(String(120), default="Unassigned", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    demands: Mapped[list["FamilyDemand"]] = relationship(
        back_populates="centre", cascade="all, delete-orphan"
    )
    allocations: Mapped[list["Allocation"]] = relationship(
        back_populates="centre", cascade="all, delete-orphan"
    )


class FamilyDemand(Base):
    """Community or ward food demand linked to a relief centre."""

    __tablename__ = "family_demands"
    __table_args__ = (
        CheckConstraint("total_families > 0", name="ck_family_demands_families_pos"),
        CheckConstraint("vulnerable_members >= 0", name="ck_family_demands_vuln_nonneg"),
        CheckConstraint("daily_ration_kg >= 0", name="ck_family_demands_ration_nonneg"),
        UniqueConstraint("centre_id", "ward_or_community", name="uq_centre_ward_demand"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ward_or_community: Mapped[str] = mapped_column(String(160), nullable=False)
    total_families: Mapped[int] = mapped_column(Integer, nullable=False)
    adults_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    children_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    infants_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    coverage_days: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    vulnerable_members: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    daily_ration_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    urgency_level: Mapped[str] = mapped_column(String(32), default="standard", nullable=False, index=True)
    is_validated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    validated_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    centre: Mapped["ReliefCentre"] = relationship(back_populates="demands")


class FoodResource(Base):
    """Food resource inventory tracked in kg with non-negative constraints."""

    __tablename__ = "food_resources"
    __table_args__ = (
        CheckConstraint("available_kg >= 0", name="ck_food_resources_avail_nonneg"),
        CheckConstraint("reserved_kg >= 0", name="ck_food_resources_res_nonneg"),
        CheckConstraint("expiry_window_days >= 0", name="ck_food_resources_expiry_nonneg"),
        CheckConstraint("kcal_per_kg >= 0", name="ck_food_resources_kcal_nonneg"),
        CheckConstraint("protein_g_per_kg >= 0", name="ck_food_resources_protein_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sku: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    item_name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    unit_of_measure: Mapped[str] = mapped_column(String(16), default="kg", nullable=False)
    available_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    reserved_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    min_reserve_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    warehouse: Mapped[str] = mapped_column(String(120), nullable=False)
    storage_type: Mapped[str] = mapped_column(String(32), default="dry", nullable=False)
    expiry_window_days: Mapped[int] = mapped_column(Integer, default=180, nullable=False)
    expiry_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    kcal_per_kg: Mapped[int] = mapped_column(Integer, default=3500, nullable=False)
    protein_g_per_kg: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    package_sizes_csv: Mapped[str] = mapped_column(String(64), default="1,2,5", nullable=False)
    is_perishable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    movements: Mapped[list["StockMovement"]] = relationship(
        back_populates="resource", cascade="all, delete-orphan"
    )


class StockMovement(Base):
    """Immutable ledger of food inventory additions and deductions."""

    __tablename__ = "stock_movements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    resource_id: Mapped[int] = mapped_column(
        ForeignKey("food_resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    delta_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    performed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    resource: Mapped["FoodResource"] = relationship(back_populates="movements")


class AllocationRun(Base):
    """Header record for a transactional equitable food allocation execution."""

    __tablename__ = "allocation_runs"
    __table_args__ = (
        CheckConstraint("total_available_kg >= 0", name="ck_alloc_runs_avail_nonneg"),
        CheckConstraint("total_allocated_kg >= 0", name="ck_alloc_runs_alloc_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    run_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    objective: Mapped[str] = mapped_column(String(32), nullable=False)
    total_available_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total_allocated_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    fairness_index: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="completed", nullable=False)
    explanation_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    nutritional_summary_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False, index=True
    )

    allocations: Mapped[list["Allocation"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )
    commodity_allocations: Mapped[list["CommodityAllocation"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class Allocation(Base):
    """Per-centre allocation line item within an allocation run."""

    __tablename__ = "allocations"
    __table_args__ = (
        CheckConstraint("allocated_kg >= 0", name="ck_allocations_nonneg"),
        UniqueConstraint("run_id", "centre_id", name="uq_run_centre_allocation"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[int] = mapped_column(
        ForeignKey("allocation_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    demand_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    allocated_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    satisfaction_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    run: Mapped["AllocationRun"] = relationship(back_populates="allocations")
    centre: Mapped["ReliefCentre"] = relationship(back_populates="allocations")


class CommodityAllocation(Base):
    """Per-centre, per-commodity FEFO & nutritional allocation breakdown."""

    __tablename__ = "commodity_allocations"
    __table_args__ = (
        CheckConstraint("allocated_kg >= 0", name="ck_comm_alloc_nonneg"),
        UniqueConstraint("run_id", "centre_id", "resource_id", name="uq_run_centre_resource_alloc"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[int] = mapped_column(
        ForeignKey("allocation_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    resource_id: Mapped[int] = mapped_column(
        ForeignKey("food_resources.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    allocated_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    expiry_window_days_at_run: Mapped[int] = mapped_column(Integer, nullable=False)
    kcal_provided: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    protein_g_provided: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    packaging_config_count: Mapped[str] = mapped_column(String(64), default="0", nullable=False)
    rationale: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    run: Mapped["AllocationRun"] = relationship(back_populates="commodity_allocations")
    centre: Mapped["ReliefCentre"] = relationship()
    resource: Mapped["FoodResource"] = relationship()


class PartitionCalculationRecord(Base):
    """Historical log of Ramanujan integer partition computations."""

    __tablename__ = "partition_calculation_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    n_value: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    exact_p_n: Mapped[str] = mapped_column(Text, nullable=False)
    hardy_ramanujan_approx: Mapped[float] = mapped_column(Float, nullable=False)
    relative_error_percent: Mapped[float] = mapped_column(Float, nullable=False)
    congruences_json: Mapped[str] = mapped_column(Text, nullable=False)
    requested_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False, index=True
    )


class SimulationScenario(Base):
    """Saved emergency shock and demand surge simulation scenario."""

    __tablename__ = "simulation_scenarios"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    supply_shock_pct: Mapped[float] = mapped_column(Float, nullable=False)
    demand_surge_pct: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_fairness: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    simulated_fairness: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    results_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class AuditLog(Base):
    """Security and operational audit trail."""

    __tablename__ = "audit_logs"
    __table_args__ = (Index("ix_audit_logs_action_created", "action", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    resource_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    details_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False, index=True
    )

    user: Mapped["User | None"] = relationship(back_populates="audit_logs")


class CentreOperationalState(Base):
    """Live stock, reserve, demand, and capacity state for a relief centre."""

    __tablename__ = "centre_operational_states"
    __table_args__ = (
        CheckConstraint("current_stock_kg >= 0", name="ck_op_state_stock_nonneg"),
        CheckConstraint("minimum_reserve_kg >= 0", name="ck_op_state_reserve_nonneg"),
        CheckConstraint("receiving_capacity_kg >= 0", name="ck_op_state_capacity_nonneg"),
        CheckConstraint("daily_demand_kg >= 0", name="ck_op_state_demand_nonneg"),
        CheckConstraint("vulnerable_families >= 0", name="ck_op_state_vuln_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    current_stock_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    minimum_reserve_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("500.00"), nullable=False)
    receiving_capacity_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("10000.00"), nullable=False)
    daily_demand_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    vulnerable_families: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    emergency_shortage_reported: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class CentreOperationalEvent(Base):
    """Auditable ledger of live relief centre operational updates."""

    __tablename__ = "centre_operational_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    delta_stock_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    delta_families: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    recorded_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)


class CentreTravelMatrix(Base):
    """Administrator-configured travel time, cost, and transport capacity between centres."""

    __tablename__ = "centre_travel_matrix"
    __table_args__ = (
        UniqueConstraint("source_centre_id", "dest_centre_id", name="uq_travel_pair"),
        CheckConstraint("travel_time_hours >= 0", name="ck_travel_time_nonneg"),
        CheckConstraint("transport_capacity_kg >= 0", name="ck_transport_cap_nonneg"),
        CheckConstraint("cost_per_kg >= 0", name="ck_cost_per_kg_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    dest_centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    travel_time_hours: Mapped[float] = mapped_column(Float, default=2.0, nullable=False)
    transport_capacity_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("5000.00"), nullable=False)
    cost_per_kg: Mapped[Decimal] = mapped_column(Numeric(8, 4), default=Decimal("1.0000"), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class RedistributionTransfer(Base):
    """Human-approved inter-centre food redistribution transfer record."""

    __tablename__ = "redistribution_transfers"
    __table_args__ = (
        CheckConstraint("quantity_kg > 0", name="ck_transfer_qty_pos"),
        CheckConstraint("source_centre_id != dest_centre_id", name="ck_transfer_distinct_centres"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    transfer_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    source_centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    dest_centre_id: Mapped[int] = mapped_column(
        ForeignKey("relief_centres.id", ondelete="CASCADE"), nullable=False, index=True
    )
    quantity_kg: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="PROPOSED", nullable=False, index=True)
    reason: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    expected_shortage_reduction_kg: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), default=Decimal("0.00"), nullable=False
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    proposed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    dispatched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class AiConversation(Base):
    """User-owned multi-turn AI assistant conversation."""

    __tablename__ = "ai_conversations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int | None] = mapped_column(
        ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), default="New Conversation", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False, index=True
    )

    messages: Mapped[list["AiMessage"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan"
    )


class AiMessage(Base):
    """Persisted message within an AI conversation."""

    __tablename__ = "ai_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("ai_conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(24), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    model_used: Mapped[str | None] = mapped_column(String(80), nullable=True)
    used_gemini: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    tokens_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tools_called_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    conversation: Mapped["AiConversation"] = relationship(back_populates="messages")
