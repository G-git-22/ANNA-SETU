"""Initial normalized MySQL 8 schema for ANNA-SETU.

Revision ID: 001_initial_schema
Revises:
Create Date: 2026-12-10
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "roles",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=32), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )
    op.create_index("ix_roles_name", "roles", ["name"], unique=True)

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("role_id", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["role_id"], ["roles.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "relief_centres",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("region", sa.String(length=120), nullable=False),
        sa.Column("affected_families", sa.Integer(), nullable=False),
        sa.Column("priority_weight", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("coordinator_name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("affected_families >= 0", name="ck_relief_centres_families_nonneg"),
        sa.CheckConstraint("priority_weight >= 0.1", name="ck_relief_centres_weight_pos"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
    )
    op.create_index("ix_relief_centres_code", "relief_centres", ["code"], unique=True)
    op.create_index("ix_relief_centres_region", "relief_centres", ["region"], unique=False)
    op.create_index("ix_relief_centres_status", "relief_centres", ["status"], unique=False)
    op.create_index("ix_relief_centres_region_status", "relief_centres", ["region", "status"], unique=False)

    op.create_table(
        "family_demands",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("centre_id", sa.Integer(), nullable=False),
        sa.Column("ward_or_community", sa.String(length=160), nullable=False),
        sa.Column("total_families", sa.Integer(), nullable=False),
        sa.Column("vulnerable_members", sa.Integer(), nullable=False),
        sa.Column("daily_ration_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("urgency_level", sa.String(length=32), nullable=False),
        sa.Column("is_validated", sa.Boolean(), nullable=False),
        sa.Column("validated_by_id", sa.Integer(), nullable=True),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("total_families > 0", name="ck_family_demands_families_pos"),
        sa.CheckConstraint("vulnerable_members >= 0", name="ck_family_demands_vuln_nonneg"),
        sa.CheckConstraint("daily_ration_kg >= 0", name="ck_family_demands_ration_nonneg"),
        sa.ForeignKeyConstraint(["centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["validated_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("centre_id", "ward_or_community", name="uq_centre_ward_demand"),
    )
    op.create_index("ix_family_demands_centre_id", "family_demands", ["centre_id"], unique=False)
    op.create_index("ix_family_demands_urgency_level", "family_demands", ["urgency_level"], unique=False)

    op.create_table(
        "food_resources",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("sku", sa.String(length=48), nullable=False),
        sa.Column("item_name", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=64), nullable=False),
        sa.Column("available_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("reserved_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("warehouse", sa.String(length=120), nullable=False),
        sa.Column("expiry_window_days", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("available_kg >= 0", name="ck_food_resources_avail_nonneg"),
        sa.CheckConstraint("reserved_kg >= 0", name="ck_food_resources_res_nonneg"),
        sa.CheckConstraint("expiry_window_days >= 0", name="ck_food_resources_expiry_nonneg"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("sku"),
    )
    op.create_index("ix_food_resources_sku", "food_resources", ["sku"], unique=True)
    op.create_index("ix_food_resources_category", "food_resources", ["category"], unique=False)

    op.create_table(
        "stock_movements",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("resource_id", sa.Integer(), nullable=False),
        sa.Column("delta_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("performed_by_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["performed_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["resource_id"], ["food_resources.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_stock_movements_resource_id", "stock_movements", ["resource_id"], unique=False)

    op.create_table(
        "allocation_runs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("run_code", sa.String(length=48), nullable=False),
        sa.Column("objective", sa.String(length=32), nullable=False),
        sa.Column("total_available_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_allocated_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("fairness_index", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("total_available_kg >= 0", name="ck_alloc_runs_avail_nonneg"),
        sa.CheckConstraint("total_allocated_kg >= 0", name="ck_alloc_runs_alloc_nonneg"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("run_code"),
    )
    op.create_index("ix_allocation_runs_run_code", "allocation_runs", ["run_code"], unique=True)
    op.create_index("ix_allocation_runs_created_at", "allocation_runs", ["created_at"], unique=False)

    op.create_table(
        "allocations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("run_id", sa.Integer(), nullable=False),
        sa.Column("centre_id", sa.Integer(), nullable=False),
        sa.Column("demand_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("allocated_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("satisfaction_percent", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("allocated_kg >= 0", name="ck_allocations_nonneg"),
        sa.ForeignKeyConstraint(["centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["run_id"], ["allocation_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("run_id", "centre_id", name="uq_run_centre_allocation"),
    )
    op.create_index("ix_allocations_run_id", "allocations", ["run_id"], unique=False)
    op.create_index("ix_allocations_centre_id", "allocations", ["centre_id"], unique=False)

    op.create_table(
        "partition_calculation_records",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("n_value", sa.Integer(), nullable=False),
        sa.Column("exact_p_n", sa.Text(), nullable=False),
        sa.Column("hardy_ramanujan_approx", sa.Float(), nullable=False),
        sa.Column("relative_error_percent", sa.Float(), nullable=False),
        sa.Column("congruences_json", sa.Text(), nullable=False),
        sa.Column("requested_by_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["requested_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_partition_calculation_records_n_value", "partition_calculation_records", ["n_value"], unique=False)
    op.create_index("ix_partition_calculation_records_created_at", "partition_calculation_records", ["created_at"], unique=False)

    op.create_table(
        "simulation_scenarios",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("supply_shock_pct", sa.Float(), nullable=False),
        sa.Column("demand_surge_pct", sa.Float(), nullable=False),
        sa.Column("baseline_fairness", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("simulated_fairness", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("results_json", sa.Text(), nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("resource_type", sa.String(length=64), nullable=False),
        sa.Column("resource_id", sa.String(length=64), nullable=True),
        sa.Column("details_json", sa.Text(), nullable=False),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_logs_user_id", "audit_logs", ["user_id"], unique=False)
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)
    op.create_index("ix_audit_logs_resource_type", "audit_logs", ["resource_type"], unique=False)
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)
    op.create_index("ix_audit_logs_action_created", "audit_logs", ["action", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("simulation_scenarios")
    op.drop_table("partition_calculation_records")
    op.drop_table("allocations")
    op.drop_table("allocation_runs")
    op.drop_table("stock_movements")
    op.drop_table("food_resources")
    op.drop_table("family_demands")
    op.drop_table("relief_centres")
    op.drop_table("users")
    op.drop_table("roles")
