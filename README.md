# ANNA-SETU

**Team:** INFINOVA  
**Tagline:** *Mathematical Intelligence for Equitable Humanitarian Food Distribution*

ANNA-SETU is an intelligent mathematical software platform designed to help NGOs, food banks, and disaster-relief organizations distribute limited food resources fairly among multiple communities during emergencies. It combines Ramanujan's Integer Partition Theory, mathematical optimization (Google OR-Tools), dynamic programming, and AI-assisted decision explanations (Gemini API).

---

## Architecture Overview

```text
ANNA-SETU/
├── frontend/               # React + TypeScript + Vite + Tailwind CSS + Recharts
│   ├── src/
│   │   ├── assets/
│   │   ├── components/     # Reusable UI primitives, charts, tables, modals
│   │   ├── hooks/          # Custom React hooks
│   │   ├── layouts/        # PublicLayout & CommandLayout (responsive sidebar)
│   │   ├── pages/          # 15 application pages (Public, Ops, Math, AI, Settings)
│   │   ├── services/       # Typed API client & backend integration layer
│   │   ├── types/          # TypeScript domain & API interfaces
│   │   └── utils/          # Formatting, validation, and mathematical helpers
│   ├── .env.example
│   ├── .env.development
│   ├── .env.production
│   └── package.json
├── backend/                # Python + FastAPI + SQLAlchemy + Alembic + OR-Tools
│   ├── alembic/            # Database migrations
│   ├── app/
│   │   ├── api/            # Versioned REST endpoints (/api/v1/health, ...)
│   │   ├── core/           # Settings, CORS, security, logging
│   │   ├── database/       # SQLAlchemy engine, Base, session management
│   │   ├── mathematics/    # Integer partition theory & Hardy-Ramanujan module
│   │   ├── models/         # ORM models
│   │   ├── optimization/   # OR-Tools & dynamic programming solvers
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   └── services/       # Business logic & Gemini AI service boundary
│   ├── tests/              # Pytest test suite
│   ├── alembic.ini
│   ├── main.py             # FastAPI ASGI entrypoint
│   └── requirements.txt
├── docs/                   # Architecture & setup documentation
├── .env.example
├── .gitignore
└── README.md
```

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide Icons, Vitest + React Testing Library
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic
- **Database:** MySQL 8 (`pymysql` / `mysql-connector-python` via SQLAlchemy)
- **Mathematics & Optimization:** NumPy, SymPy, Google OR-Tools
- **AI:** Google Gemini API (`google-genai`)
- **Testing:** Pytest (backend), Vitest (frontend)

---

## Quick Start

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your MySQL 8 credentials and GEMINI_API_KEY
```

Run database migrations (requires MySQL 8 running):

```bash
alembic upgrade head
```

Start the FastAPI development server:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Verify health endpoints:
- `GET http://localhost:8000/health`
- `GET http://localhost:8000/api/v1/health`
- `GET http://localhost:8000/api/v1/health/db`

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The frontend runs at `http://localhost:5173`.

### 3. Running Tests

Backend:
```bash
cd backend
pytest
```

Frontend:
```bash
cd frontend
npm test
```
