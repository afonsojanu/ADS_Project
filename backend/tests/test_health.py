from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from ads.main import create_app


def test_health_does_not_require_database():
    with TestClient(create_app()) as client:
        response = client.get("/api/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"
        assert response.headers["x-request-id"]
        assert response.headers["x-content-type-options"] == "nosniff"


def test_readiness_reports_database_failure_without_details():
    app = create_app()
    with TestClient(app) as client:
        engine = app.state.engine
        app.state.engine = MagicMock()
        app.state.engine.connect.side_effect = RuntimeError("password=private")
        response = client.get("/api/ready")
        assert response.status_code == 503
        assert "private" not in response.text
        app.state.engine = engine


def test_untrusted_host_is_rejected():
    with TestClient(create_app()) as client:
        assert client.get("/api/health", headers={"host": "unexpected.example"}).status_code == 400


def test_openapi_describes_implemented_routes_only():
    with TestClient(create_app()) as client:
        paths = client.get("/api/openapi.json").json()["paths"]
        assert "/api/health" in paths
        assert "/api/ready" in paths
        assert "/api/datasets" in paths
        assert "/api/collections" in paths
        assert "/api/preparations" in paths


def test_documented_api_contract_is_accessible_at_proxy_paths():
    client = TestClient(create_app())
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    assert "/api/preparations/{identifier}/export" in response.json()["paths"]
    assert client.get("/api/docs").status_code == 200
