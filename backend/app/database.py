from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import get_settings

Base = declarative_base()


def create_db_engine(database_url: str | None = None):
    url = database_url or get_settings().database_url
    kwargs: dict = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        kwargs = {"connect_args": {"check_same_thread": False}}
    return create_engine(url, **kwargs)


engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _ensure_product_columns(target_engine) -> None:
    insp = inspect(target_engine)
    if "products" not in insp.get_table_names():
        return
    existing = {col["name"] for col in insp.get_columns("products")}
    alter_stmts = {
        "category": "ALTER TABLE products ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'staple'",
        "cost_price": "ALTER TABLE products ADD COLUMN cost_price FLOAT NOT NULL DEFAULT 50.0",
        "selling_price": "ALTER TABLE products ADD COLUMN selling_price FLOAT NOT NULL DEFAULT 60.0",
        "moq": "ALTER TABLE products ADD COLUMN moq FLOAT NOT NULL DEFAULT 1.0",
        "distributor_stock": "ALTER TABLE products ADD COLUMN distributor_stock FLOAT NOT NULL DEFAULT 500.0",
        "lead_time_days": "ALTER TABLE products ADD COLUMN lead_time_days INTEGER NOT NULL DEFAULT 2",
    }
    with target_engine.begin() as conn:
        for col, stmt in alter_stmts.items():
            if col not in existing:
                conn.execute(text(stmt))


def init_db(target_engine=None) -> None:
    from app import models  # noqa: F401

    eng = target_engine or engine
    Base.metadata.create_all(bind=eng)
    _ensure_product_columns(eng)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
