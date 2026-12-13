"""Pydantic schemas for Relief Pulse live redistribution operations."""

from datetime import datetime
from decimal import Decimal
from typing import List, Literal

from pydantic import BaseModel, Field


class OperationalUpdateRequest(BaseModel):
    centre_id: int = Field(..., gt=0)
    event_type: Literal[
        "stock_update",
        "family_registration",
        "requirement_update",
        "food_received",
        "food_distributed",
        "shortage_report",
        "surplus_report",
    ]
    delta_stock_kg: Decimal = Field(default=Decimal("0.00"))
    delta_families: int = Field(default=0)
    new_daily_demand_kg: Decimal | None = Field(default=None, ge=Decimal("0"))
    minimum_reserve_kg: Decimal | None = Field(default=None, ge=Decimal("0"))
    receiving_capacity_kg: Decimal | None = Field(default=None, ge=Decimal("0"))
    emergency_shortage_reported: bool | None = None
    notes: str = Field(default="", max_length=255)
    idempotency_key: str | None = Field(default=None, min_length=4, max_length=64)


class TravelMatrixUpsert(BaseModel):
    source_centre_id: int = Field(..., gt=0)
    dest_centre_id: int = Field(..., gt=0)
    travel_time_hours: float = Field(..., ge=0.0, le=200.0)
    transport_capacity_kg: Decimal = Field(..., ge=Decimal("0"))
    cost_per_kg: Decimal = Field(default=Decimal("1.0000"), ge=Decimal("0"))


class TransferCreateRequest(BaseModel):
    source_centre_id: int = Field(..., gt=0)
    dest_centre_id: int = Field(..., gt=0)
    quantity_kg: Decimal = Field(..., gt=Decimal("0"))
    reason: str = Field(default="Coordinator-approved redistribution", max_length=255)
    idempotency_key: str | None = Field(default=None, min_length=4, max_length=64)


class TransferSimulationRequest(BaseModel):
    demand_overrides: dict[int, float] = Field(default_factory=dict)
    stock_overrides: dict[int, float] = Field(default_factory=dict)


class TransferResponse(BaseModel):
    id: int
    transfer_code: str
    source_centre_id: int
    source_centre_name: str
    dest_centre_id: int
    dest_centre_name: str
    quantity_kg: float
    status: str
    reason: str
    expected_shortage_reduction_kg: float
    dispatched_at: datetime | None
    received_at: datetime | None
    created_at: datetime
