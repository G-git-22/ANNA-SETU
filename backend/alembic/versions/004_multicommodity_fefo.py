"""Add multi-commodity, FEFO expiry, nutritional, and explainability schema.

Revision ID: 004_multicommodity_fefo
Revises: 003_ai_conversations
Create Date: 2026-12-13
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "004_multicommodity_fefo"
down_revision: Union[str, None] = "003_ai_conversations"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "food_resources",
        sa.Column("kcal_per_kg", sa.Integer(), nullable=False, server_default="3500"),
    )
    op.add_column(
        "food_resources",
        sa.Column("protein_g_per_kg", sa.Integer(), nullable=False, server_default="100"),
    )
    op.add_column(
        "food_resources",
        sa.Column("package_sizes_csv", sa.String(length=64), nullable=False, server_default="1,2,5"),
    )
    op.add_column(
        "food_resources",
        sa.Column("is_perishable", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    op.add_column(
        "allocation_runs",
        sa.Column("explanation_json", sa.Text(), nullable=False, server_default="{}"),
    )
    op.add_column(
        "allocation_runs",
        sa.Column("nutritional_summary_json", sa.Text(), nullable=False, server_default="{}"),
    )

    op.create_table(
        "commodity_allocations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("run_id", sa.Integer(), nullable=False),
        sa.Column("centre_id", sa.Integer(), nullable=False),
        sa.Column("resource_id", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=64), nullable=False),
        sa.Column("allocated_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("expiry_window_days_at_run", sa.Integer(), nullable=False),
        sa.Column("kcal_provided", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("protein_g_provided", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("packaging_config_count", sa.String(length=64), nullable=False, server_default="0"),
        sa.Column("rationale", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("allocated_kg >= 0", name="ck_comm_alloc_nonneg"),
        sa.ForeignKeyConstraint(["run_id"], ["allocation_runs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resource_id"], ["food_resources.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("run_id", "centre_id", "resource_id", name="uq_run_centre_resource_alloc"),
    )
    op.create_index("ix_commodity_allocations_run_id", "commodity_allocations", ["run_id"], unique=False)
    op.create_index("ix_commodity_allocations_centre_id", "commodity_allocations", ["centre_id"], unique=False)
    op.create_index("ix_commodity_allocations_resource_id", "commodity_allocations", ["resource_id"], unique=False)
    op.create_index("ix_commodity_allocations_category", "commodity_allocations", ["category"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_commodity_allocations_category", table_name="commodity_allocations")
    op.drop_index("ix_commodity_allocations_resource_id", table_name="commodity_allocations")
    op.drop_index("ix_commodity_allocations_centre_id", table_name="commodity_allocations")
    op.drop_index("ix_commodity_allocations_run_id", table_name="commodity_allocations")
    op.drop_table("commodity_allocations")

    op.drop_column("allocation_runs", "nutritional_summary_json")
    op.drop_column("allocation_runs", "explanation_json")

    op.drop_column("food_resources", "is_perishable")
    op.drop_column("food_resources", "package_sizes_csv")
    op.drop_column("food_resources", "protein_g_per_kg")
    op.drop_column("food_resources", "kcal_per_kg")
