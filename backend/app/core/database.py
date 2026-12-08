from importlib.util import find_spec
from typing import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


def normalize_database_url(url: str) -> str:
    """Normalize Postgres/Supabase URLs so SQLAlchemy picks an installed driver cleanly."""
    normalized = url.strip()
    if normalized.startswith("postgres://"):
        normalized = "postgresql://" + normalized[len("postgres://") :]
    if normalized.startswith("postgresql://"):
        has_psycopg3 = find_spec("psycopg") is not None
        has_psycopg2 = find_spec("psycopg2") is not None
        if has_psycopg3 and not has_psycopg2:
            normalized = "postgresql+psycopg://" + normalized[len("postgresql://") :]
    return normalized


class Base(DeclarativeBase):
    """Declarative base for all ROADWISE AI SQLAlchemy models."""


def build_engine(database_url: str | None = None) -> Engine:
    settings = get_settings()
    raw_url = database_url or settings.database_url
    url = normalize_database_url(raw_url)
    is_sqlite = url.startswith("sqlite")

    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine_kwargs = {"connect_args": connect_args}
    if not is_sqlite:
        engine_kwargs["pool_pre_ping"] = True

    eng = create_engine(url, **engine_kwargs)

    if is_sqlite:
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return eng


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine: Engine | None = None) -> None:
    """Create all tables (safe for local dev and tests)."""
    # Import models so metadata is populated before create_all
    import app.models.domain  # noqa: F401

    eng = target_engine or engine
    Base.metadata.create_all(bind=eng)
    inspector = inspect(eng)
    if "crews" in inspector.get_table_names():
        cols = {col["name"] for col in inspector.get_columns("crews")}
        if "lead_id" not in cols:
            with eng.begin() as conn:
                conn.execute(text("ALTER TABLE crews ADD COLUMN lead_id VARCHAR(36)"))
