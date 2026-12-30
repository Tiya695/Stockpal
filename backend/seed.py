import csv
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models import Invoice, InvoiceLine, Product, Shop, User
from app.security import hash_password, normalize_phone

DEFAULT_PRODUCTS = [
    {"name": "Rice", "unit": "kg", "aliases": ["chawal", "basmati", "rice"], "max_sensible_qty": 100.0},
    {"name": "Sugar", "unit": "kg", "aliases": ["cheeni", "shakkar", "sugar"], "max_sensible_qty": 100.0},
    {"name": "Oil", "unit": "l", "aliases": ["tel", "cooking oil", "mustard oil", "refined oil", "oil"], "max_sensible_qty": 100.0},
    {"name": "Salt", "unit": "kg", "aliases": ["namak", "tata salt", "salt"], "max_sensible_qty": 100.0},
    {"name": "Wheat Flour", "unit": "kg", "aliases": ["atta", "aata", "gehu atta", "flour"], "max_sensible_qty": 150.0},
    {"name": "Toor Dal", "unit": "kg", "aliases": ["dal", "arhar", "toor", "tuvar dal"], "max_sensible_qty": 100.0},
    {"name": "Tea", "unit": "packet", "aliases": ["chai", "chai patti", "tea"], "max_sensible_qty": 80.0},
    {"name": "Milk", "unit": "l", "aliases": ["doodh", "dudh", "milk"], "max_sensible_qty": 100.0},
    {"name": "Biscuits", "unit": "packet", "aliases": ["biscuit", "parle", "parle g"], "max_sensible_qty": 120.0},
    {"name": "Soap", "unit": "pcs", "aliases": ["sabun", "bathing soap", "soap"], "max_sensible_qty": 120.0},
]

DEMO_DISTRIBUTOR = {
    "name": "Sharma Wholesale",
    "phone": "9876543211",
    "password": "demo1234",
}

DEMO_SHOPS = [
    {
        "name": "Tiwari Kirana Store",
        "owner": "Ramesh Tiwari",
        "phone": "9876543210",
        "password": "demo1234",
        "with_history": True,
    },
    {
        "name": "Naya Kirana Corner",
        "owner": "Suresh Gupta",
        "phone": "9876543212",
        "password": "demo1234",
        "with_history": False,
    },
]


def _load_products_from_csv(csv_path: Path) -> list[dict]:
    items: list[dict] = []
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = (row.get("name") or row.get("product") or "").strip()
            unit = (row.get("unit") or "kg").strip()
            raw_aliases = row.get("aliases") or ""
            aliases = [a.strip().lower() for a in raw_aliases.replace("|", ",").split(",") if a.strip()]
            if name:
                items.append(
                    {
                        "name": name,
                        "unit": unit,
                        "aliases": aliases,
                        "max_sensible_qty": float(row.get("max_sensible_qty") or 100.0),
                    }
                )
    return items


def _ensure_products(db: Session, data_dir: Path) -> dict[str, Product]:
    products_csv = data_dir / "products.csv"
    catalog = _load_products_from_csv(products_csv) if products_csv.exists() else DEFAULT_PRODUCTS

    by_name: dict[str, Product] = {}
    for entry in catalog:
        existing = db.query(Product).filter(Product.name == entry["name"]).first()
        if existing is None:
            existing = Product(
                name=entry["name"],
                unit=entry["unit"],
                aliases=entry["aliases"],
                max_sensible_qty=entry.get("max_sensible_qty", 100.0),
            )
            db.add(existing)
            db.flush()
        by_name[existing.name.lower()] = existing
        for alias in existing.aliases or []:
            by_name.setdefault(str(alias).lower(), existing)
    return by_name


def _ensure_demo_users(db: Session, data_dir: Path) -> tuple[User, dict[str, Shop]]:
    dist_phone = normalize_phone(DEMO_DISTRIBUTOR["phone"])
    distributor = db.query(User).filter(User.phone == dist_phone).first()
    if distributor is None:
        distributor = User(
            name=DEMO_DISTRIBUTOR["name"],
            phone=dist_phone,
            password_hash=hash_password(DEMO_DISTRIBUTOR["password"]),
            role="distributor",
            token_version=1,
            is_demo=True,
        )
        db.add(distributor)
        db.flush()

    shops_csv = data_dir / "shops.csv"
    shop_entries = list(DEMO_SHOPS)
    if shops_csv.exists():
        with open(shops_csv, "r", encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                role = (row.get("role") or "shop").strip().lower()
                raw_phone = (row.get("phone") or "").strip()
                if not raw_phone:
                    continue
                try:
                    norm_phone = normalize_phone(raw_phone)
                except ValueError:
                    continue
                if role == "distributor":
                    continue
                if all(s["phone"] != norm_phone for s in shop_entries):
                    shop_entries.append(
                        {
                            "name": (row.get("shop_name") or row.get("name") or f"Shop {norm_phone}").strip(),
                            "owner": (row.get("owner") or row.get("name") or "Shopkeeper").strip(),
                            "phone": norm_phone,
                            "password": "demo1234",
                            "with_history": False,
                        }
                    )

    shops_by_phone: dict[str, Shop] = {}
    for entry in shop_entries:
        phone = normalize_phone(entry["phone"])
        user = db.query(User).filter(User.phone == phone).first()
        if user is None:
            user = User(
                name=entry["owner"],
                phone=phone,
                password_hash=hash_password(entry["password"]),
                role="shop",
                token_version=1,
                is_demo=True,
            )
            db.add(user)
            db.flush()

        shop = db.query(Shop).filter(Shop.phone == phone).first()
        if shop is None:
            shop = Shop(
                user_id=user.id,
                name=entry["name"],
                phone=phone,
                distributor_id=distributor.id,
            )
            db.add(shop)
            db.flush()
        shops_by_phone[phone] = shop

    return distributor, shops_by_phone


def _ensure_invoices(
    db: Session,
    data_dir: Path,
    distributor: User,
    shops_by_phone: dict[str, Shop],
    products_lookup: dict[str, Product],
) -> None:
    existing_count = db.query(Invoice).count()
    if existing_count > 0:
        return

    invoices_csv = data_dir / "invoices.csv"
    if invoices_csv.exists():
        grouped: dict[tuple[int, date], list[tuple[Product, float, str]]] = {}
        with open(invoices_csv, "r", encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                try:
                    phone = normalize_phone(row.get("shop_phone", ""))
                    inv_date = date.fromisoformat((row.get("date") or "").strip())
                    prod = products_lookup.get((row.get("product") or "").strip().lower())
                    qty = float(row.get("qty") or 0)
                    unit = (row.get("unit") or "").strip()
                except Exception:
                    continue
                shop = shops_by_phone.get(phone)
                if not shop or not prod or qty <= 0:
                    continue
                grouped.setdefault((shop.id, inv_date), []).append((prod, qty, unit or prod.unit))

        for (shop_id, inv_date), lines in grouped.items():
            inv = Invoice(
                shop_id=shop_id,
                distributor_id=distributor.id,
                invoice_date=inv_date,
                source="seed",
            )
            for prod, qty, unit in lines:
                inv.lines.append(InvoiceLine(product_id=prod.id, qty=qty, unit=unit))
            db.add(inv)
        return

    # Built-in 4-week synthetic history for the primary demo shop
    demo_shop = shops_by_phone.get(normalize_phone(DEMO_SHOPS[0]["phone"]))
    if demo_shop is None:
        return

    today = date.today()
    weekly_plan = [
        ("rice", 18.0),
        ("sugar", 10.0),
        ("oil", 8.0),
        ("salt", 5.0),
        ("wheat flour", 25.0),
        ("toor dal", 6.0),
    ]
    for weeks_ago in (27, 20, 13, 6):
        inv_date = today - timedelta(days=weeks_ago)
        inv = Invoice(
            shop_id=demo_shop.id,
            distributor_id=distributor.id,
            invoice_date=inv_date,
            source="seed",
        )
        for prod_key, qty in weekly_plan:
            prod = products_lookup.get(prod_key)
            if prod:
                inv.lines.append(InvoiceLine(product_id=prod.id, qty=qty, unit=prod.unit))
        db.add(inv)


def seed_database(db: Session, data_dir: Path | None = None) -> None:
    resolved_data = data_dir or (Path(__file__).resolve().parent.parent / "data")
    products_lookup = _ensure_products(db, resolved_data)
    distributor, shops_by_phone = _ensure_demo_users(db, resolved_data)
    _ensure_invoices(db, resolved_data, distributor, shops_by_phone, products_lookup)
    db.commit()


if __name__ == "__main__":
    init_db()
    session = SessionLocal()
    try:
        seed_database(session)
        print("Seed complete.")
    finally:
        session.close()
