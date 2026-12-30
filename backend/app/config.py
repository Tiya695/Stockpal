import os
from dataclasses import dataclass, field
from pathlib import Path
from dotenv import load_dotenv

_BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BASE_DIR / ".env")
load_dotenv(_BASE_DIR.parent / ".env")


def _normalize_database_url(raw: str) -> str:
    url = raw.strip()
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def _parse_bool(val: str, default: bool = False) -> bool:
    if not val:
        return default
    return val.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str) -> list[str]:
    if not raw:
        return ["http://localhost:5173", "http://127.0.0.1:5173"]
    origins = []
    for item in raw.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned:
            origins.append(cleaned)
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


@dataclass
class Settings:
    database_url: str = field(
        default_factory=lambda: _normalize_database_url(
            os.getenv("DATABASE_URL") or f"sqlite:///{(_BASE_DIR / 'stockpal.db').as_posix()}"
        )
    )
    jwt_secret: str = field(
        default_factory=lambda: os.getenv(
            "JWT_SECRET", "dev-insecure-secret-change-me-in-production"
        )
    )
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    speech_api_key: str = field(default_factory=lambda: os.getenv("SPEECH_API_KEY", "").strip())
    speech_provider: str = field(
        default_factory=lambda: os.getenv("SPEECH_PROVIDER", "sarvam").strip().lower()
    )
    speech_model: str = field(
        default_factory=lambda: os.getenv("SPEECH_MODEL", "saarika:v2.5").strip()
    )
    llm_api_key: str = field(default_factory=lambda: os.getenv("LLM_API_KEY", "").strip())
    llm_model: str = field(
        default_factory=lambda: os.getenv("LLM_MODEL", "gemini-2.5-flash").strip()
    )
    allowed_origins: list[str] = field(
        default_factory=lambda: _parse_origins(
            os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        )
    )
    demo_mode: bool = field(
        default_factory=lambda: _parse_bool(os.getenv("DEMO_MODE", "true"), default=True)
    )
    max_audio_bytes: int = 5 * 1024 * 1024
    max_audio_seconds: int = 30


def get_settings() -> Settings:
    return Settings()
