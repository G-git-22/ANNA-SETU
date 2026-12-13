"""Authentication and RBAC user management endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.security import (
    bearer_scheme,
    create_access_token,
    get_current_user,
    hash_password,
    rate_limit,
    require_roles,
    revoke_token,
    verify_password,
)
from app.database.session import get_db
from app.models.domain import Role, User
from app.schemas.auth import (
    LoginRequest,
    TokenResponse,
    UserCreateRequest,
    UserResponse,
    UserStatusUpdate,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.name if user.role else "coordinator",
        is_active=user.is_active,
        created_at=user.created_at,
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit(max_requests=10, window_seconds=60))],
)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate user with Argon2 password verification and issue JWT."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        record_audit_log(
            db,
            action="auth.login_failed",
            resource_type="user",
            details={"email": payload.email.lower()},
            ip_address=request.client.host if request.client else None,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )

    role_name = user.role.name if user.role else "coordinator"
    token = create_access_token(user.id, user.email, role_name, organization_id=user.organization_id)
    record_audit_log(
        db,
        action="auth.login_success",
        resource_type="user",
        resource_id=user.id,
        user_id=user.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return TokenResponse(access_token=token, user=_to_user_response(user))


@router.post("/logout")
def logout(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Revoke the current Bearer JWT token."""
    if credentials and credentials.credentials:
        revoke_token(credentials.credentials, db=db, user_id=current_user.id)
    record_audit_log(
        db,
        action="auth.logout",
        resource_type="user",
        resource_id=current_user.id,
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"detail": "Successfully logged out."}


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user's profile."""
    return _to_user_response(current_user)


@router.get("/users", response_model=list[UserResponse])
def list_users(
    _: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    """List all users (admin only)."""
    users = db.query(User).order_by(User.id.asc()).all()
    return [_to_user_response(u) for u in users]


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Create a new user with an RBAC role (admin only)."""
    email_norm = payload.email.lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    role = db.query(Role).filter(Role.name == payload.role).first()
    if role is None:
        role = Role(name=payload.role, description=f"{payload.role.title()} role")
        db.add(role)
        db.flush()

    user = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role_id=role.id,
        organization_id=admin_user.organization_id,
        is_active=True,
    )
    db.add(user)
    db.flush()
    record_audit_log(
        db,
        action="auth.user_created",
        resource_type="user",
        resource_id=user.id,
        user_id=admin_user.id,
        details={"email": email_norm, "role": payload.role},
    )
    db.commit()
    db.refresh(user)
    return _to_user_response(user)


@router.patch("/users/{user_id}", response_model=UserResponse)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update a user's role or active state (admin only)."""
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if payload.role is not None:
        role = db.query(Role).filter(Role.name == payload.role).first()
        if role is None:
            role = Role(name=payload.role, description=f"{payload.role.title()} role")
            db.add(role)
            db.flush()
        user.role_id = role.id

    if payload.is_active is not None:
        user.is_active = payload.is_active

    record_audit_log(
        db,
        action="auth.user_updated",
        resource_type="user",
        resource_id=user.id,
        user_id=admin_user.id,
    )
    db.commit()
    db.refresh(user)
    return _to_user_response(user)
