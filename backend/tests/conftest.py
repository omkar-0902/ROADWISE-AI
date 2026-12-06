import io
from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.database import Base, build_engine, get_db
from app.main import create_app
from app.services.ai_detector import reset_detector


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Generator[dict, None, None]:
    db_file = tmp_path / "test_roadwise.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    reset_detector()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-for-pytest-only-32chars")
    # Point to nonexistent weights by default with ALLOW_MOCK_DETECTOR=true for fast workflow tests
    monkeypatch.setenv("AI_MODEL_WEIGHTS_PATH", str(tmp_path / "no_weights.pt"))
    monkeypatch.setenv("ALLOW_MOCK_DETECTOR", "true")
    get_settings.cache_clear()

    engine = build_engine(f"sqlite:///{db_file.as_posix()}")
    import app.models.domain  # noqa: F401

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)

    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield {
            "client": client,
            "session_factory": TestingSessionLocal,
            "upload_dir": upload_dir,
            "tmp_path": tmp_path,
        }

    app.dependency_overrides.clear()
    engine.dispose()
    reset_detector()
    get_settings.cache_clear()


@pytest.fixture()
def client(test_env: dict) -> TestClient:
    return test_env["client"]


def make_png_bytes(width: int = 120, height: int = 80, color: tuple[int, int, int] = (70, 70, 70)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=color)
    img.save(buf, format="PNG")
    return buf.getvalue()


def register_org(
    client: TestClient,
    org_name: str = "Alpha Roads Ltd",
    email: str = "owner@alpha.test",
    owner_name: str = "Alice Owner",
    password: str = "Password123!",
) -> dict:
    res = client.post(
        "/api/v1/auth/register-org",
        json={
            "org_name": org_name,
            "region": "South Zone",
            "owner_name": owner_name,
            "email": email,
            "password": password,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def invite_and_accept(
    client: TestClient,
    owner_token: str,
    email: str,
    name: str,
    role: str,
    password: str = "Password123!",
) -> dict:
    inv_res = client.post(
        "/api/v1/team/invitations",
        headers=auth_headers(owner_token),
        json={"email": email, "name": name, "role": role},
    )
    assert inv_res.status_code == 201, inv_res.text
    token = inv_res.json()["token"]

    acc_res = client.post(
        "/api/v1/auth/accept-invite",
        json={"token": token, "name": name, "password": password},
    )
    assert acc_res.status_code == 200, acc_res.text
    return acc_res.json()
