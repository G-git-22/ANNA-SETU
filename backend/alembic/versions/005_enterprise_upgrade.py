"""Add organizations, persistent revoked_tokens, rate_limit_buckets, and batch/demographic fields.

Revision ID: 005_enterprise_upgrade
Revises: 004_multicommodity_fefo
Create Date: 2026-12-13
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "005_enterprise_upgrade"
down_revision: Union[str, None] = "004_multicommodity_fefo"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_organizations_slug"),
    )
    op.create_index("ix_organizations_slug", "organizations", ["slug"], unique=True)

    op.create_table(
        "revoked_tokens",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("jti", sa.String(length=64), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("jti", name="uq_revoked_tokens_jti"),
    )
    op.create_index("ix_revoked_tokens_jti", "revoked_tokens", ["jti"], unique=True)
    op.create_index("ix_revoked_tokens_expires_at", "revoked_tokens", ["expires_at"], unique=False)

    op.create_table(
        "rate_limit_buckets",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("bucket_key", sa.String(length=190), nullable=False),
        sa.Column("window_start", sa.Float(), nullable=False),
        sa.Column("count", sa.Integer(), nullable=False, server_default="1"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("bucket_key", name="uq_rate_limit_buckets_key"),
    )
    op.create_index("ix_rate_limit_buckets_bucket_key", "rate_limit_buckets", ["bucket_key"], unique=True)

    for tbl in (
        "users",
        "relief_centres",
        "food_resources",
        "allocation_runs",
        "simulation_scenarios",
        "redistribution_transfers",
        "ai_conversations",
    ):
        op.add_column(tbl, sa.Column("organization_id", sa.Integer(), nullable=True))
        op.create_foreign_key(
            f"fk_{tbl}_organization_id", tbl, "organizations", ["organization_id"], ["id"], ondelete="SET NULL"
        )
        op.create_index(f"ix_{tbl}_organization_id", tbl, ["organization_id"], unique=False)

    op.add_column("family_demands", sa.Column("adults_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("family_demands", sa.Column("children_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("family_demands", sa.Column("infants_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("family_demands", sa.Column("coverage_days", sa.Integer(), nullable=False, server_default="5"))

    op.add_column("food_resources", sa.Column("unit_of_measure", sa.String(length=16), nullable=False, server_default="kg"))
    op.add_column("food_resources", sa.Column("min_reserve_kg", sa.Numeric(12, 2), nullable=False, server_default="0.00"))
    op.add_column("food_resources", sa.Column("storage_type", sa.String(length=32), nullable=False, server_default="dry"))
    op.add_column("food_resources", sa.Column("expiry_date", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("food_resources", "expiry_date")
    op.drop_column("food_resources", "storage_type")
    op.drop_column("food_resources", "min_reserve_kg")
    op.drop_column("food_resources", "unit_of_measure")

    op.drop_column("family_demands", "coverage_days")
    op.drop_column("family_demands", "infants_count")
    op.drop_column("family_demands", "children_count")
    op.drop_column("family_demands", "adults_count")

    for tbl in (
        "ai_conversations",
        "redistribution_transfers",
        "simulation_scenarios",
        "allocation_runs",
        "food_resources",
        "relief_centres",
        "users",
    ):
        op.drop_index(f"ix_{tbl}_organization_id", table_name=tbl)
        op.drop_constraint(f"fk_{tbl}_organization_id", tbl, type_="foreignkey")
        op.drop_column(tbl, "organization_id")

    op.drop_index("ix_rate_limit_buckets_bucket_key", table_name="rate_limit_buckets")
    op.drop_table("rate_limit_buckets")
    op.drop_index("ix_revoked_tokens_expires_at", table_name="revoked_tokens")
    op.drop_index("ix_revoked_tokens_jti", table_name="revoked_tokens")
    op.drop_table("revoked_tokens")
    op.drop_index("ix_organizations_slug", table_name="organizations")
    op.drop_table("organizations")
