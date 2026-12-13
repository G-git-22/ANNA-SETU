"""Add Relief Pulse operational state, events, travel matrix, and transfers.

Revision ID: 002_relief_pulse
Revises: 001_initial_schema
Create Date: 2026-12-13
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "002_relief_pulse"
down_revision: Union[str, None] = "001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "centre_operational_states",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("centre_id", sa.Integer(), nullable=False),
        sa.Column("current_stock_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("minimum_reserve_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("receiving_capacity_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("daily_demand_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("vulnerable_families", sa.Integer(), nullable=False),
        sa.Column("emergency_shortage_reported", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("current_stock_kg >= 0", name="ck_op_state_stock_nonneg"),
        sa.CheckConstraint("minimum_reserve_kg >= 0", name="ck_op_state_reserve_nonneg"),
        sa.CheckConstraint("receiving_capacity_kg >= 0", name="ck_op_state_capacity_nonneg"),
        sa.CheckConstraint("daily_demand_kg >= 0", name="ck_op_state_demand_nonneg"),
        sa.CheckConstraint("vulnerable_families >= 0", name="ck_op_state_vuln_nonneg"),
        sa.ForeignKeyConstraint(["centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("centre_id"),
    )
    op.create_index("ix_centre_operational_states_centre_id", "centre_operational_states", ["centre_id"], unique=True)

    op.create_table(
        "centre_operational_events",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("centre_id", sa.Integer(), nullable=False),
        sa.Column("event_type", sa.String(length=48), nullable=False),
        sa.Column("delta_stock_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("delta_families", sa.Integer(), nullable=False),
        sa.Column("notes", sa.String(length=255), nullable=False),
        sa.Column("idempotency_key", sa.String(length=64), nullable=True),
        sa.Column("recorded_by_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["recorded_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("idempotency_key"),
    )
    op.create_index("ix_centre_operational_events_centre_id", "centre_operational_events", ["centre_id"], unique=False)
    op.create_index("ix_centre_operational_events_event_type", "centre_operational_events", ["event_type"], unique=False)
    op.create_index("ix_centre_operational_events_created_at", "centre_operational_events", ["created_at"], unique=False)

    op.create_table(
        "centre_travel_matrix",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("source_centre_id", sa.Integer(), nullable=False),
        sa.Column("dest_centre_id", sa.Integer(), nullable=False),
        sa.Column("travel_time_hours", sa.Float(), nullable=False),
        sa.Column("transport_capacity_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("cost_per_kg", sa.Numeric(precision=8, scale=4), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("travel_time_hours >= 0", name="ck_travel_time_nonneg"),
        sa.CheckConstraint("transport_capacity_kg >= 0", name="ck_transport_cap_nonneg"),
        sa.CheckConstraint("cost_per_kg >= 0", name="ck_cost_per_kg_nonneg"),
        sa.ForeignKeyConstraint(["dest_centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["source_centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("source_centre_id", "dest_centre_id", name="uq_travel_pair"),
    )

    op.create_table(
        "redistribution_transfers",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("transfer_code", sa.String(length=48), nullable=False),
        sa.Column("source_centre_id", sa.Integer(), nullable=False),
        sa.Column("dest_centre_id", sa.Integer(), nullable=False),
        sa.Column("quantity_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("expected_shortage_reduction_kg", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("idempotency_key", sa.String(length=64), nullable=True),
        sa.Column("proposed_by_id", sa.Integer(), nullable=True),
        sa.Column("approved_by_id", sa.Integer(), nullable=True),
        sa.Column("dispatched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("quantity_kg > 0", name="ck_transfer_qty_pos"),
        sa.CheckConstraint("source_centre_id != dest_centre_id", name="ck_transfer_distinct_centres"),
        sa.ForeignKeyConstraint(["approved_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["dest_centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["proposed_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["source_centre_id"], ["relief_centres.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("idempotency_key"),
        sa.UniqueConstraint("transfer_code"),
    )
    op.create_index("ix_redistribution_transfers_transfer_code", "redistribution_transfers", ["transfer_code"], unique=True)
    op.create_index("ix_redistribution_transfers_status", "redistribution_transfers", ["status"], unique=False)


def downgrade() -> None:
    op.drop_table("redistribution_transfers")
    op.drop_table("centre_travel_matrix")
    op.drop_table("centre_operational_events")
    op.drop_table("centre_operational_states")
