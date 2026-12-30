import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings, get_settings
from app.database import Base, get_db
from app.main import create_app
from app.security import rate_limiter
from seed import seed_database


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        database_url="sqlite:///:memory:",
        jwt_secret="test-secret-key-for-pytest-only-32bytes",
        speech_api_key="",
        llm_api_key="",
        llm_model="gemini-2.5-flash",
        allowed_origins=["http://localhost:5173"],
        demo_mode=True,
    )


@pytest.fixture()
def db_session(tmp_path: Path):
    db_file = tmp_path / "test_stockpal.db"
    engine = create_engine(
        f"sqlite:///{db_file}", connect_args={"check_same_thread": False}
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session, TestingSessionLocal
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session, test_settings: Settings):
    session, SessionFactory = db_session
    seed_database(session, data_dir=tmp_path_nonexistent())
    rate_limiter.reset()

    app = create_app()

    def override_get_db():
        db = SessionFactory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    with TestClient(app) as c:
        yield c

    rate_limiter.reset()


def tmp_path_nonexistent() -> Path:
    return BACKEND_DIR / "__nonexistent_data_dir__"
