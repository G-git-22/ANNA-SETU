"""Pydantic schemas for health check endpoints."""

from datetime import datetime

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Standard API health status payload."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: datetime


class DatabaseHealthResponse(BaseModel):
    """Database connectivity health payload."""

    status: str
    database: str
    detail: str
    timestamp: datetime
