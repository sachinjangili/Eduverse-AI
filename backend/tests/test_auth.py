import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app

# Test SQLite in-memory database with StaticPool so all connections share the same memory DB
TEST_SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
test_engine = create_engine(
    TEST_SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    Base.metadata.drop_all(bind=test_engine)
    app.dependency_overrides.clear()


@pytest.fixture
def client():
    return TestClient(app)


def test_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_user_registration_and_login(client):
    # 1. Register student
    reg_data = {
        "email": "student@eduverse.ai",
        "password": "Password123!",
        "full_name": "Sachin Student",
        "role": "student",
        "education_level": "Intermediate",
        "grade": "11",
        "preferred_language": "en"
    }
    reg_res = client.post("/api/v1/auth/register", json=reg_data)
    assert reg_res.status_code == 201
    reg_json = reg_res.json()
    assert "access_token" in reg_json
    assert reg_json["role"] == "student"
    assert reg_json["full_name"] == "Sachin Student"

    # 2. Prevent duplicate email
    dup_res = client.post("/api/v1/auth/register", json=reg_data)
    assert dup_res.status_code == 400

    # 3. Login
    login_data = {
        "email": "student@eduverse.ai",
        "password": "Password123!"
    }
    login_res = client.post("/api/v1/auth/login", json=login_data)
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    # 4. Get Current User Profile
    headers = {"Authorization": f"Bearer {token}"}
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    me_json = me_res.json()
    assert me_json["email"] == "student@eduverse.ai"
    assert me_json["education_level"] == "Intermediate"
    assert me_json["grade"] == "11"
    assert me_json["preferred_language"] == "en"

    # 5. Update Language Preferences to Telugu & Hindi
    pref_data = {
        "preferred_language": "en",
        "explanation_language": "te",
        "narration_language": "en",
        "subtitle_language": "te",
        "assessment_language": "en"
    }
    pref_res = client.put("/api/v1/users/preferences", json=pref_data, headers=headers)
    assert pref_res.status_code == 200
    updated_json = pref_res.json()
    assert updated_json["explanation_language"] == "te"
    assert updated_json["subtitle_language"] == "te"

    # 6. Update Full Profile (Name, Academic details, board, learning goals)
    profile_update_data = {
        "full_name": "Sachin J. Kumar",
        "education_level": "College",
        "grade": "B.Tech 3rd Year",
        "board": "JNTU",
        "learning_goals": "Master SQL, Database Query Optimization, and Algorithms"
    }
    prof_res = client.put("/api/v1/users/profile", json=profile_update_data, headers=headers)
    assert prof_res.status_code == 200
    prof_json = prof_res.json()
    assert prof_json["full_name"] == "Sachin J. Kumar"
    assert prof_json["education_level"] == "College"
    assert prof_json["grade"] == "B.Tech 3rd Year"
    assert prof_json["board"] == "JNTU"
    assert prof_json["learning_goals"] == "Master SQL, Database Query Optimization, and Algorithms"

    # 7. Verify GET /api/v1/auth/me returns the updated profile
    me_after = client.get("/api/v1/auth/me", headers=headers)
    assert me_after.status_code == 200
    me_after_json = me_after.json()
    assert me_after_json["full_name"] == "Sachin J. Kumar"
    assert me_after_json["board"] == "JNTU"
    assert me_after_json["learning_goals"] == "Master SQL, Database Query Optimization, and Algorithms"


def test_invalid_login_credentials(client):
    res = client.post("/api/v1/auth/login", json={
        "email": "nonexistent@eduverse.ai",
        "password": "WrongPassword"
    })
    assert res.status_code == 401


def test_public_registration_rejects_admin_role(client):
    result = client.post("/api/v1/auth/register", json={
        "email": "privilege-test@example.com",
        "password": "TestOnly123!",
        "full_name": "Test User",
        "role": "admin",
    })
    assert result.status_code == 400
    assert "access_token" not in result.json()
