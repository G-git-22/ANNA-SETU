"""Comprehensive API tests for auth, RBAC, CRUD, stock constraints, and allocations."""

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import _RATE_BUCKETS, hash_password
from app.database.session import Base, get_db
from app.models.domain import Role, User
from main import app


@pytest.fixture
def api_client(tmp_path):
    """Provide a TestClient backed by an isolated test database."""
    db_file = tmp_path / "test_suite.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    # Seed admin and coordinator users
    with TestingSessionLocal() as db:
        admin_role = Role(name="admin", description="Administrator")
        coord_role = Role(name="coordinator", description="Field Coordinator")
        db.add_all([admin_role, coord_role])
        db.flush()
        db.add_all(
            [
                User(
                    email="admin@anna-setu.org",
                    full_name="System Admin",
                    hashed_password=hash_password("AdminPass123!"),
                    role_id=admin_role.id,
                    is_active=True,
                ),
                User(
                    email="coord@anna-setu.org",
                    full_name="Field Coordinator",
                    hashed_password=hash_password("CoordPass123!"),
                    role_id=coord_role.id,
                    is_active=True,
                ),
            ]
        )
        db.commit()

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    _RATE_BUCKETS.clear()


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_auth_login_me_rbac_and_logout(api_client: TestClient) -> None:
    # Unauthenticated request rejected
    assert api_client.get("/api/v1/auth/me").status_code == 401

    # Invalid password rejected
    bad = api_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@anna-setu.org", "password": "wrongpassword"},
    )
    assert bad.status_code == 401

    # Coordinator cannot access admin user list
    coord_token = _login(api_client, "coord@anna-setu.org", "CoordPass123!")
    assert (
        api_client.get(
            "/api/v1/auth/users", headers={"Authorization": f"Bearer {coord_token}"}
        ).status_code
        == 403
    )

    # Admin can access user list and /me, then logout revokes token
    admin_token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {admin_token}"}
    assert api_client.get("/api/v1/auth/users", headers=headers).status_code == 200
    assert api_client.get("/api/v1/auth/me", headers=headers).json()["role"] == "admin"

    assert api_client.post("/api/v1/auth/logout", headers=headers).status_code == 200
    assert api_client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_centres_resources_constraints_and_allocations(api_client: TestClient) -> None:
    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    # Create two relief centres
    c1 = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={
            "code": "RC-01",
            "name": "North Hub",
            "region": "Assam",
            "affected_families": 200,
            "priority_weight": 1.2,
        },
    )
    assert c1.status_code == 201
    c2 = api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={
            "code": "RC-02",
            "name": "South Hub",
            "region": "Assam",
            "affected_families": 100,
            "priority_weight": 1.0,
        },
    )
    assert c2.status_code == 201

    # Search relief centres
    search = api_client.get("/api/v1/centres?q=North", headers=headers)
    assert search.status_code == 200
    assert len(search.json()) == 1

    # Add food resource
    res_add = api_client.post(
        "/api/v1/resources",
        headers=headers,
        json={
            "sku": "RICE-01",
            "item_name": "Parboiled Rice",
            "category": "Grains",
            "available_kg": 1000,
            "warehouse": "Depot A",
        },
    )
    assert res_add.status_code == 201
    resource_id = res_add.json()["id"]

    # Prevent negative inventory
    neg = api_client.post(
        f"/api/v1/resources/{resource_id}/adjust",
        headers=headers,
        json={"delta_kg": -1500, "reason": "Over-deduction test"},
    )
    assert neg.status_code == 400

    # Prevent allocation exceeding available stock
    over_alloc = api_client.post(
        "/api/v1/allocations",
        headers=headers,
        json={"available_kg": 1500, "objective": "max-min", "resource_id": resource_id},
    )
    assert over_alloc.status_code == 400

    # Valid transactional allocation deducts stock and records fairness
    alloc = api_client.post(
        "/api/v1/allocations",
        headers=headers,
        json={"available_kg": 600, "objective": "max-min", "resource_id": resource_id},
    )
    assert alloc.status_code == 201
    data = alloc.json()
    assert data["total_allocated_kg"] == 600.0
    assert len(data["allocations"]) == 2

    # Verify remaining stock is 400 kg
    inv = api_client.get("/api/v1/resources", headers=headers).json()
    assert inv[0]["available_kg"] == 400.0

    # Pagination validation
    assert api_client.get("/api/v1/centres?limit=1&offset=0", headers=headers).status_code == 200
    assert api_client.get("/api/v1/centres?limit=0", headers=headers).status_code == 422
    assert api_client.get("/api/v1/centres?offset=-1", headers=headers).status_code == 422

    # Invalid token rejected
    assert (
        api_client.get("/api/v1/centres", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
        == 401
    )


def test_simultaneous_allocations_cannot_double_spend_stock(api_client: TestClient) -> None:
    from concurrent.futures import ThreadPoolExecutor

    token = _login(api_client, "admin@anna-setu.org", "AdminPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    api_client.post(
        "/api/v1/centres",
        headers=headers,
        json={"code": "RC-CONC-1", "name": "Conc Hub", "region": "Assam", "affected_families": 100},
    )
    res_add = api_client.post(
        "/api/v1/resources",
        headers=headers,
        json={"sku": "CONC-RICE", "item_name": "Rice", "category": "Grains", "available_kg": 600, "warehouse": "Depot"},
    )
    resource_id = res_add.json()["id"]

    def attempt_alloc():
        return api_client.post(
            "/api/v1/allocations",
            headers=headers,
            json={"available_kg": 400, "objective": "max-min", "resource_id": resource_id},
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(lambda _: attempt_alloc(), range(2)))

    # At most one 400 kg allocation can succeed out of 600 kg stock
    assert statuses.count(201) == 1
    assert statuses.count(400) == 1
    inv = api_client.get("/api/v1/resources", headers=headers).json()
    assert inv[0]["available_kg"] == 200.0

    # Analytics overview & downloadable reports
    overview = api_client.get("/api/v1/analytics/overview", headers=headers)
    assert overview.status_code == 200
    ov_json = overview.json()
    assert ov_json["summary"]["total_centres"] == 1
    assert ov_json["summary"]["total_allocated_kg"] == 400.0

    report_json = api_client.get("/api/v1/analytics/report?format=json", headers=headers)
    assert report_json.status_code == 200
    assert report_json.json()["solver_status"] == "completed"

    report_md = api_client.get("/api/v1/analytics/report?format=markdown", headers=headers)
    assert report_md.status_code == 200
    assert "ANNA-SETU Humanitarian Food Allocation Report" in report_md.text

    # AI Decision Assistant (grounded in verified DB records, no secret leakage)
    ai_res = api_client.post(
        "/api/v1/ai/explain",
        headers=headers,
        json={"question": "Summarize the latest allocation run."},
    )
    assert ai_res.status_code == 200
    ai_json = ai_res.json()
    assert "400.00 kg" in ai_json["answer"]
    assert "AdminPass123!" not in ai_json["answer"]
