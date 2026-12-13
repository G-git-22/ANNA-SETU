"""Audit logging helper for security and operational traceability."""

import json
from typing import Any

from sqlalchemy.orm import Session

from app.models.domain import AuditLog


def record_audit_log(
    db: Session,
    *,
    action: str,
    resource_type: str,
    resource_id: str | int | None = None,
    user_id: int | None = None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    """Append an audit log entry to the active SQLAlchemy session."""
    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        details_json=json.dumps(details or {}),
        ip_address=ip_address,
    )
    db.add(entry)
    return entry
