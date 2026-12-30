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


def _add_missing_columns(target_engine, table_name: str, alter_stmts: dict[str, str]) -> None:
    insp = inspect(target_engine)
    if table_name not in insp.get_table_names():
        return
    existing = {col["name"] for col in insp.get_columns(table_name)}
    with target_engine.begin() as conn:
        for col, stmt in alter_stmts.items():
            if col not in existing:
                conn.execute(text(stmt))


def _ensure_additive_migrations(target_engine) -> None:
    _add_missing_columns(
        target_engine,
        "products",
        {
            "category": "ALTER TABLE products ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'staple'",
            "cost_price": "ALTER TABLE products ADD COLUMN cost_price FLOAT",
            "selling_price": "ALTER TABLE products ADD COLUMN selling_price FLOAT",
            "moq": "ALTER TABLE products ADD COLUMN moq FLOAT NOT NULL DEFAULT 1.0",
            "distributor_stock": "ALTER TABLE products ADD COLUMN distributor_stock FLOAT NOT NULL DEFAULT 500.0",
            "lead_time_days": "ALTER TABLE products ADD COLUMN lead_time_days INTEGER NOT NULL DEFAULT 2",
            "is_verified_price": "ALTER TABLE products ADD COLUMN is_verified_price BOOLEAN NOT NULL DEFAULT true",
            "created_by_shop_id": "ALTER TABLE products ADD COLUMN created_by_shop_id INTEGER",
        },
    )
    _add_missing_columns(
        target_engine,
        "shop_inventories",
        {
            "custom_cost_price": "ALTER TABLE shop_inventories ADD COLUMN custom_cost_price FLOAT",
            "custom_selling_price": "ALTER TABLE shop_inventories ADD COLUMN custom_selling_price FLOAT",
            "moq": "ALTER TABLE shop_inventories ADD COLUMN moq FLOAT NOT NULL DEFAULT 1.0",
            "lead_time_days": "ALTER TABLE shop_inventories ADD COLUMN lead_time_days INTEGER NOT NULL DEFAULT 2",
            "reorder_point": "ALTER TABLE shop_inventories ADD COLUMN reorder_point FLOAT",
            "price_verified": "ALTER TABLE shop_inventories ADD COLUMN price_verified BOOLEAN NOT NULL DEFAULT false",
            "supplier_name": "ALTER TABLE shop_inventories ADD COLUMN supplier_name VARCHAR(120)",
        },
    )


def init_db(target_engine=None) -> None:
    from app import models  # noqa: F401

    eng = target_engine or engine
    Base.metadata.create_all(bind=eng)
    _ensure_additive_migrations(eng)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
