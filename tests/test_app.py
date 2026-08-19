import pytest

from app import app


@pytest.fixture()
def client():
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["name"] == "MotoFlash"


def test_index_renders(client):
    response = client.get("/")
    assert response.status_code == 200
    html = response.get_data(as_text=True)
    assert "MotoFlash" in html
    assert "bike.js" in html


def test_catalog_endpoint(client):
    response = client.get("/api/catalog")
    data = response.get_json()
    assert response.status_code == 200
    assert "parts" in data
    assert len(data["slots"]) == 10


def test_analyze_default(client):
    catalog = client.get("/api/catalog").get_json()
    response = client.post("/api/analyze", json=catalog["defaultBuild"])
    data = response.get_json()
    assert response.status_code == 200
    assert data["ok"]
    assert "narrative" in data
    assert data["klass"]["className"]


def test_analyze_rejects_unknown_part(client):
    response = client.post(
        "/api/analyze",
        json={"paint": "onyx", "parts": {"chasis": "no-existe"}},
    )
    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_preset_and_random(client):
    pista = client.get("/api/presets/pista")
    assert pista.status_code == 200
    assert pista.get_json()["preset"]["id"] == "pista"

    missing = client.get("/api/presets/nope")
    assert missing.status_code == 404

    randomized = client.post("/api/random", json={"seed": 7})
    assert randomized.status_code == 200
    assert randomized.get_json()["ok"]
