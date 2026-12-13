# ANNA-SETU Architecture & Foundation Guide

## 1. Layer Separation

ANNA-SETU enforces strict separation of concerns:

- **Frontend (`frontend/`)**: Pure presentation, state management, responsive UI, and typed HTTP API clients. Zero backend or database logic.
- **API Layer (`backend/app/api/`)**: FastAPI routers, request validation via Pydantic, dependency injection, and HTTP response formatting.
- **Core (`backend/app/core/`)**: Environment-driven configuration (`pydantic-settings`), CORS policy, structured logging, and security utilities.
- **Database (`backend/app/database/` & `backend/alembic/`)**: SQLAlchemy 2 engine, `SessionLocal`, declarative `Base`, and Alembic migration environment targeting MySQL 8.
- **Models & Schemas (`backend/app/models/`, `backend/app/schemas/`)**: ORM entities separated from Pydantic DTOs.
- **Mathematics (`backend/app/mathematics/`)**: Pure mathematical modules for Ramanujan's Integer Partition function $p(n)$, Hardy–Ramanujan asymptotic approximation, and Ramanujan congruences.
- **Optimization (`backend/app/optimization/`)**: Linear/integer programming and dynamic programming allocation solvers (Google OR-Tools).
- **Services (`backend/app/services/`)**: Orchestration services and Gemini API integration boundary.

## 2. Database Configuration (MySQL 8)

Connection strings are constructed from environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) or `DATABASE_URL` in `backend/.env`. Credentials are never hardcoded.

## 3. Environment Templates

- `backend/.env.example` — Template for local and CI environments
- `backend/.env.development` — Development defaults
- `backend/.env.production` — Production template (strict CORS, `DEBUG=false`, secure secrets required)
- `frontend/.env.example`, `frontend/.env.development`, `frontend/.env.production` — Vite `VITE_*` configuration templates
