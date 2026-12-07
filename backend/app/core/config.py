from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]


def resolve_backend_path(raw_path: str) -> Path:
    p = Path(raw_path)
    return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "ROADWISE AI Backend"
    app_env: str = "development"
    debug: bool = True

    # Database (SQLite locally, switchable to Postgres/Supabase via DATABASE_URL)
    database_url: str = f"sqlite:///{(BACKEND_ROOT / 'roadwise.db').as_posix()}"

    # JWT auth (supports SECRET_KEY or legacy JWT_SECRET_KEY)
    secret_key: str = Field(
        default="dev-insecure-secret-change-in-production-roadwise-ai-2026",
        validation_alias=AliasChoices("SECRET_KEY", "JWT_SECRET_KEY"),
    )
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 480

    # CORS
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
    )

    # File uploads
    upload_dir: str = "./uploads"
    max_upload_bytes: int = 15 * 1024 * 1024  # 15 MB
    signed_url_ttl_seconds: int = 600  # 10 minutes

    # ML / AI Pothole Detector (relative paths resolve against backend/)
    ai_detector_script_path: str = "ml/ai_detector.py"
    ai_model_weights_path: str = "ml/best.pt"
    ai_confidence_threshold: float = Field(default=0.25, ge=0.0, le=1.0)
    allow_mock_detector: bool = False

    # Recurrence matching
    recurrence_radius_meters: float = 50.0

    # Priority prototype scoring weights (sum = 100)
    priority_severity_points: dict[str, int] = {
        "Low": 10,
        "low": 10,
        "Moderate": 22,
        "medium": 22,
        "High": 35,
        "high": 35,
    }
    priority_road_importance_points: dict[str, int] = {"Low": 8, "Medium": 16, "High": 25}
    priority_sensitive_place_points: int = 15
    priority_recurrence_points: int = 15
    priority_waiting_time_max_points: int = 10
    priority_waiting_time_max_days: int = 14

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        return resolve_backend_path(self.upload_dir)

    @property
    def resolved_detector_script_path(self) -> Path:
        return resolve_backend_path(self.ai_detector_script_path)

    @property
    def resolved_model_weights_path(self) -> Path:
        return resolve_backend_path(self.ai_model_weights_path)


@lru_cache
def get_settings() -> Settings:
    return Settings()
