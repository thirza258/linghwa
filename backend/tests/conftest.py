import os
from pathlib import Path

TEST_DB = Path("test_mandarin.db")
if TEST_DB.exists():
    TEST_DB.unlink()
os.environ["DATABASE_URL"] = "sqlite:///./test_mandarin.db"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-32bytes-plus"
os.environ["CORS_ORIGINS"] = "http://testserver"
os.environ["OPENAI_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def demo_headers(client):
    response = client.post("/api/auth/login", json={"email": "demo@mandarin.academy", "password": "Mandarin123!"})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture(scope="session")
def admin_headers(client):
    response = client.post("/api/auth/login", json={"email": "admin@mandarin.academy", "password": "Admin123!"})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
