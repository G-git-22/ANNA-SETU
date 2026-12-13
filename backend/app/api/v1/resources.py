"""Food Resource Inventory and Stock Movement endpoints."""

from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import apply_org_scope, assert_org_access, get_current_user, require_roles
from app.database.session import get_db
from app.models.domain import FoodResource, StockMovement, User
from app.schemas.operations import (
    FoodResourceCreate,
    FoodResourceResponse,
    StockAdjustmentRequest,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/resources", tags=["Food Resources"])


def _to_response(r: FoodResource) -> FoodResourceResponse:
    return FoodResourceResponse(
        id=r.id,
        sku=r.sku,
        item_name=r.item_name,
        category=r.category,
        available_kg=float(r.available_kg),
        reserved_kg=float(r.reserved_kg),
        warehouse=r.warehouse,
        expiry_window_days=r.expiry_window_days,
        kcal_per_kg=r.kcal_per_kg,
        protein_g_per_kg=r.protein_g_per_kg,
        package_sizes_csv=r.package_sizes_csv,
        is_perishable=r.is_perishable,
        updated_at=r.updated_at,
    )


@router.get("", response_model=list[FoodResourceResponse])
def list_resources(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    sort: str = Query(default="recent", pattern="^(recent|fefo)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[FoodResourceResponse]:
    query = apply_org_scope(db.query(FoodResource), FoodResource, current_user)
    if sort == "fefo":
        query = query.order_by(FoodResource.expiry_window_days.asc(), FoodResource.id.asc())
    else:
        query = query.order_by(FoodResource.id.desc())
    items = query.offset(offset).limit(limit).all()
    return [_to_response(i) for i in items]


@router.post("", response_model=FoodResourceResponse, status_code=status.HTTP_201_CREATED)
def add_resource(
    payload: FoodResourceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> FoodResourceResponse:
    sku_norm = payload.sku.strip().upper()
    if db.query(FoodResource).filter(FoodResource.sku == sku_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A resource with this SKU already exists.",
        )

    resource = FoodResource(
        organization_id=current_user.organization_id,
        sku=sku_norm,
        item_name=payload.item_name.strip(),
        category=payload.category.strip(),
        available_kg=payload.available_kg,
        reserved_kg=payload.reserved_kg,
        warehouse=payload.warehouse.strip(),
        expiry_window_days=payload.expiry_window_days,
        kcal_per_kg=payload.kcal_per_kg,
        protein_g_per_kg=payload.protein_g_per_kg,
        package_sizes_csv=payload.package_sizes_csv.strip(),
        is_perishable=payload.is_perishable,
    )
    db.add(resource)
    db.flush()

    if payload.available_kg > Decimal("0"):
        db.add(
            StockMovement(
                resource_id=resource.id,
                delta_kg=payload.available_kg,
                reason="Initial stock registration",
                performed_by_id=current_user.id,
            )
        )

    record_audit_log(
        db,
        action="resource.created",
        resource_type="food_resource",
        resource_id=resource.id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(resource)
    return _to_response(resource)


@router.post("/{resource_id}/adjust", response_model=FoodResourceResponse)
def adjust_stock(
    resource_id: int,
    payload: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "coordinator")),
) -> FoodResourceResponse:
    """Atomically adjust stock and record movement, preventing negative inventory."""
    resource = (
        db.query(FoodResource)
        .filter(FoodResource.id == resource_id)
        .with_for_update()
        .first()
    )
    if resource is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found.")
    assert_org_access(resource, current_user)

    new_available = Decimal(resource.available_kg) + payload.delta_kg
    if new_available < Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock adjustment rejected: available inventory cannot become negative.",
        )

    resource.available_kg = new_available
    db.add(
        StockMovement(
            resource_id=resource.id,
            delta_kg=payload.delta_kg,
            reason=payload.reason.strip(),
            performed_by_id=current_user.id,
        )
    )
    record_audit_log(
        db,
        action="resource.stock_adjusted",
        resource_type="food_resource",
        resource_id=resource.id,
        user_id=current_user.id,
        details={"delta_kg": str(payload.delta_kg)},
    )
    db.commit()
    db.refresh(resource)
    return _to_response(resource)
