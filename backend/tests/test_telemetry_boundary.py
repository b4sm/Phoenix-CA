import os
from uuid import uuid4

import pytest
from pydantic import ValidationError

os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://example:fixture@127.0.0.1/example")
os.environ.setdefault("SECRET_KEY", "fixture-only-do-not-use-outside-tests")
os.environ.setdefault("MINIO_ACCESS_KEY", "fixture")
os.environ.setdefault("MINIO_SECRET_KEY", "fixture")

from app.core.security import enrollment_digest, verify_enrollment
from app.main import app
from app.schemas.ws import reports


def test_scan_routes_are_read_only():
    paths = app.openapi()["paths"]
    assert set(paths["/api/v1/scans"]) == {"get"}
    assert set(paths["/api/v1/scans/{scan_id}"]) == {"get"}
    assert {
        route for route in paths
        if route.startswith("/api/v1/agents/")
    } == {"/api/v1/agents/{agent_id}", "/api/v1/agents/{agent_id}/revoke"}
    assert not any(route.startswith("/api/v1/build") for route in paths)


def test_reports_forbid_out_of_schema_fields():
    scan_id = str(uuid4())
    assert reports.validate_python({"type": "scan_started", "scan_id": scan_id}).type == "scan_started"
    with pytest.raises(ValidationError):
        reports.validate_python({"type": "scan_started", "scan_id": scan_id, "extra": "invalid"})


def test_revocation_nulls_the_accepted_digest():
    assert verify_enrollment(enrollment_digest("fixture"), "fixture")
    assert not verify_enrollment(enrollment_digest("fixture"), "other")
    assert not verify_enrollment(None, "fixture")
