"""Security utilities: Argon2 password hashing, JWT auth, RBAC, and rate limiting."""

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import time
from typing import Callable
import uuid

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.models.domain import RateLimitBucket, RevokedToken, User

ph = PasswordHasher()
bearer_scheme = HTTPBearer(auto_error=False)

# In-memory token revocation set (for logout) and sliding-window rate limiter
_REVOKED_TOKENS: set[str] = set()
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return ph.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against an Argon2 hash."""
    try:
        return ph.verify(hashed_password, plain_password)
    except VerifyMismatchError:
        return False


def create_access_token(
    user_id: int,
    email: str,
    role: str,
    organization_id: int | None = None,
) -> str:
    """Create a signed JWT access token with unique jti and optional organization_id."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "org_id": organization_id,
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.access_token_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def revoke_token(
    token: str,
    db: Session | None = None,
    user_id: int | None = None,
) -> None:
    """Revoke a JWT token persistently in DB (by jti) and in-memory fallback."""
    _REVOKED_TOKENS.add(token)
    if db is None:
        return
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"verify_exp": False},
        )
        jti = payload.get("jti") or uuid.uuid4().hex
        exp_ts = payload.get("exp")
        expires_at = (
            datetime.fromtimestamp(int(exp_ts), tz=timezone.utc)
            if exp_ts
            else datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
        )
        # Clean up already-expired revocation rows
        db.query(RevokedToken).filter(RevokedToken.expires_at < datetime.now(timezone.utc)).delete(
            synchronize_session=False
        )
        exists = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
        if exists is None:
            db.add(RevokedToken(jti=jti, user_id=user_id, expires_at=expires_at))
            db.flush()
    except jwt.PyJWTError:
        pass


def rate_limit(max_requests: int = 10, window_seconds: int = 60) -> Callable[[Request, Session], None]:
    """FastAPI dependency enforcing a persistent DB-backed (or Redis) sliding-window rate limit."""

    def _limiter(request: Request, db: Session = Depends(get_db)) -> None:
        client_ip = request.client.host if request.client else "unknown"
        key = f"{request.url.path}:{client_ip}"
        now = time.time()

        # Persistent DB-backed rate limit bucket
        try:
            bucket_row = db.query(RateLimitBucket).filter(RateLimitBucket.bucket_key == key).first()
            if bucket_row is None:
                db.add(RateLimitBucket(bucket_key=key, window_start=now, count=1))
                db.commit()
                return
            if now - bucket_row.window_start > window_seconds:
                bucket_row.window_start = now
                bucket_row.count = 1
                db.commit()
                return
            if bucket_row.count >= max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait before retrying.",
                )
            bucket_row.count += 1
            db.commit()
            return
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            # Safe in-memory fallback if rate_limit_buckets table is unavailable
            bucket = _RATE_BUCKETS[key]
            while bucket and now - bucket[0] > window_seconds:
                bucket.popleft()
            if len(bucket) >= max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please wait before retrying.",
                )
            bucket.append(now)

    return _limiter


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the authenticated user from a Bearer JWT."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
        )

    token = credentials.credentials
    if token in _REVOKED_TOKENS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out.",
        )

    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub", "iat"]},
        )
        user_id = int(payload["sub"])
        jti = payload.get("jti")
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    if jti:
        try:
            if db.query(RevokedToken).filter(RevokedToken.jti == jti).first() is not None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Session has been logged out.",
                )
        except HTTPException:
            raise
        except Exception:
            pass

    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or does not exist.",
        )
    return user


def require_roles(*allowed_roles: str) -> Callable[[User], User]:
    """RBAC dependency restricting endpoint access to specific roles."""

    def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name if current_user.role else ""
        if role_name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return _role_guard


def apply_org_scope(query, model, current_user: User):
    """Scope a SQLAlchemy query to the current user's organization (or legacy None pool)."""
    if current_user.organization_id is not None:
        return query.filter(model.organization_id == current_user.organization_id)
    return query.filter(model.organization_id.is_(None))


def assert_org_access(record, current_user: User) -> None:
    """Verify the record belongs to the current user's organization."""
    if getattr(record, "organization_id", None) != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requested resource was not found in your organization.",
        )
