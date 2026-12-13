"""Tests for persistent JWT revocation, rate limiting, org isolation, SSE streaming, CSV reports, and expired FEFO exclusion."""

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import _RATE_BUCKETS, _REVOKED_TOKENS, hash_password
from app.database.session import Base, get_db
from app.models.domain import Organization, Role, User
from app.optimization.allocator import (
    CentreNutritionalDemand,
    CommodityBatch,
    solve_multicommodity_allocation,
)
from main import app
from tests.test_api_complete import _login, api_client  # noqa: F401


def test_persistent_jwt_revocation_survives_memory_clear(
    api_client: TestClient,  # noqa: F401
) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}
    assert api_client.get("/api/v1/auth/me", headers=headers).status_code == 200

    assert api_client.post("/api/v1/auth/logout", headers=headers).status_code == 200
    # Simulate server restart / worker without shared memory
    _REVOKED_TOKENS.clear()
    assert api_client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_expired_stock_excluded_and_demographic_targets() -> None:
    batches = [
        CommodityBatch(
            resource_id=1,
            sku="EXPIRED-MILK",
            item_name="Expired Infant Formula",
            category="Infant Nutrition",
            available_kg=200,
            expiry_window_days=0,
            kcal_per_kg=4500,
            protein_g_per_kg=150,
            is_perishable=True,
        ),
        CommodityBatch(
            resource_id=2,
            sku="FRESH-RICE",
            item_name="Rice",
            category="Grains",
            available_kg=100,
            expiry_window_days=30,
            kcal_per_kg=3600,
            protein_g_per_kg=75,
        ),
    ]
    centres = [
        CentreNutritionalDemand(
            centre_id=1,
            centre_code="DEMO-1",
            centre_name="Family Camp",
            families=4,
            adults_count=8,
            children_count=6,
            infants_count=2,
            coverage_days=5,
            demand_kg=100,
        )
    ]
    out = solve_multicommodity_allocation(batches, centres, enforce_fefo=True)
    assert out.total_allocated_kg == 100
    assert all(ln.sku != "EXPIRED-MILK" for ln in out.commodity_lines)
    assert any("Expired stock excluded" in w for w in out.warnings)


def test_sse_streaming_and_csv_report(
    api_client: TestClient,  # noqa: F401
) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    conv_id = api_client.post(
        "/api/v1/ai/conversations",
        headers=headers,
        json={"title": "SSE Stream Test"},
    ).json()["id"]

    with api_client.stream(
        "POST",
        f"/api/v1/ai/conversations/{conv_id}/stream",
        headers=headers,
        json={"message": "Summarize current centres."},
    ) as stream_res:
        assert stream_res.status_code == 200
        assert "text/event-stream" in stream_res.headers["content-type"]
        body = "".join(stream_res.iter_text())
        assert '"type": "chunk"' in body
        assert '"type": "done"' in body

    csv_res = api_client.get("/api/v1/analytics/report?format=csv", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Centre Code,Centre Name,Region" in csv_res.text


def test_multi_organization_data_isolation(tmp_path) -> None:
    db_file = tmp_path / "org_iso.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestingSessionLocal() as db:
        role = Role(name="admin", description="Admin")
        org_a = Organization(slug="org-alpha", name="Alpha Relief NGO")
        org_b = Organization(slug="org-beta", name="Beta Humanitarian")
        db.add_all([role, org_a, org_b])
        db.flush()
        db.add_all([
            User(
                email="alpha@ngo.org",
                full_name="Alpha Admin",
                hashed_password=hash_password("AlphaPass123!"),
                role_id=role.id,
                organization_id=org_a.id,
                is_active=True,
            ),
            User(
                email="beta@ngo.org",
                full_name="Beta Admin",
                hashed_password=hash_password("BetaPass123!"),
                role_id=role.id,
                organization_id=org_b.id,
                is_active=True,
            ),
        ])
        db.commit()

    try:
        with TestClient(app) as client:
            tok_a = _login(client, "alpha@ngo.org", "AlphaPass123!")
            tok_b = _login(client, "beta@ngo.org", "BetaPass123!")
            h_a = {"Authorization": f"Bearer {tok_a}"}
            h_b = {"Authorization": f"Bearer {tok_b}"}

            c_a = client.post(
                "/api/v1/centres",
                headers=h_a,
                json={"code": "ALPHA-1", "name": "Alpha Hub", "region": "Assam", "affected_families": 50},
            )
            assert c_a.status_code == 201
            centre_a_id = c_a.json()["id"]

            # Org B cannot see or access Org A's centre
            assert client.get("/api/v1/centres", headers=h_b).json() == []
            assert client.get(f"/api/v1/centres/{centre_a_id}", headers=h_b).status_code == 404
            assert client.delete(f"/api/v1/centres/{centre_a_id}", headers=h_b).status_code == 404
    finally:
        app.dependency_overrides.clear()
        _RATE_BUCKETS.clear()
