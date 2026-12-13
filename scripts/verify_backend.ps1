# ANNA-SETU Windows Backend & Database Verification Script
# Usage (from repository root in PowerShell after installing Python 3.11+ and MySQL 8):
#   .\scripts\verify_backend.ps1

$ErrorActionPreference = "Stop"
Set-Location backend

if (-not (Test-Path ".venv")) {
    Write-Host "Creating Python virtual environment..."
    python -m venv .venv
}

. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

if (-not (Test-Path ".env")) {
    Copy-Item .env.example .env
    Write-Host "Created backend/.env from .env.example. Ensure DB credentials are set."
}

Write-Host "Running Alembic migrations..."
alembic upgrade head

Write-Host "Running Pytest suite..."
pytest -v
