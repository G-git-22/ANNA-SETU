"""ANNA-SETU FastAPI Application Entrypoint."""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.health import get_health
from app.api.v1.router import api_v1_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Mathematical Intelligence for Equitable Humanitarian Food Distribution "
        "(Team INFINOVA)"
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach standard HTTP security headers to every response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.url.path.startswith("/api/v1/auth"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(SQLAlchemyError)
async def safe_database_exception_handler(
    _request: Request, _exc: SQLAlchemyError
) -> JSONResponse:
    """Handle database connectivity or transaction failures safely."""
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database service is temporarily unavailable."},
    )


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(
    _request: Request, _exc: Exception
) -> JSONResponse:
    """Return a safe generic error payload without leaking stack traces or secrets."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


app.include_router(api_v1_router, prefix=settings.api_v1_prefix)


@app.get("/", tags=["Root"])
def read_root() -> dict[str, str]:
    """Root endpoint providing basic service identity."""
    return {
        "project": "ANNA-SETU",
        "team": "INFINOVA",
        "tagline": "Mathematical Intelligence for Equitable Humanitarian Food Distribution.",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def root_health():
    """Top-level health endpoint alias."""
    return get_health()
