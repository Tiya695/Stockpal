import csv
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models import Invoice, InvoiceLine, Product, Shop, User
from app.security import hash_password, normalize_phone

# (name, unit, category, cost_price, selling_price, moq, distributor_stock, lead_time_days, max_sensible_qty, aliases)
DEFAULT_PRODUCTS = [
    # Grains, millets, and flours
    {"name": "Rice", "unit": "kg", "category": "grain", "cost_price": 56.0, "selling_price": 65.0, "moq": 5.0, "distributor_stock": 800.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["chawal", "basmati", "basmati rice", "sona masoori", "kolam", "parmal", "rice", "चावल", "बासमती"]},
    {"name": "Wheat", "unit": "kg", "category": "grain", "cost_price": 32.0, "selling_price": 38.0, "moq": 5.0, "distributor_stock": 900.0, "lead_time_days": 2, "max_sensible_qty": 150.0, "aliases": ["gehu", "gehun", "wheat", "lokwan", "sharbati", "गेहूं", "गेहूँ"]},
    {"name": "Wheat Flour", "unit": "kg", "category": "grain", "cost_price": 38.0, "selling_price": 45.0, "moq": 5.0, "distributor_stock": 850.0, "lead_time_days": 2, "max_sensible_qty": 150.0, "aliases": ["atta", "aata", "gehu atta", "chakki atta", "flour", "आटा"]},
    {"name": "Maida", "unit": "kg", "category": "grain", "cost_price": 40.0, "selling_price": 48.0, "moq": 2.0, "distributor_stock": 500.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["maida", "refined flour", "all purpose flour", "मैदा"]},
    {"name": "Suji", "unit": "kg", "category": "grain", "cost_price": 44.0, "selling_price": 52.0, "moq": 2.0, "distributor_stock": 450.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["suji", "sooji", "rava", "semolina", "सूजी", "रवा"]},
    {"name": "Besan", "unit": "kg", "category": "pulse", "cost_price": 82.0, "selling_price": 96.0, "moq": 2.0, "distributor_stock": 420.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["besan", "gram flour", "chana atta", "बेसन"]},
    {"name": "Poha", "unit": "kg", "category": "grain", "cost_price": 48.0, "selling_price": 58.0, "moq": 2.0, "distributor_stock": 400.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["poha", "chivda", "flattened rice", "aval", "पोहा"]},
    {"name": "Dalia", "unit": "kg", "category": "grain", "cost_price": 46.0, "selling_price": 55.0, "moq": 2.0, "distributor_stock": 350.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["dalia", "daliya", "broken wheat", "दलिया"]},
    {"name": "Bajra", "unit": "kg", "category": "grain", "cost_price": 36.0, "selling_price": 44.0, "moq": 5.0, "distributor_stock": 500.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["bajra", "bajri", "pearl millet", "बाजरा"]},
    {"name": "Jowar", "unit": "kg", "category": "grain", "cost_price": 42.0, "selling_price": 50.0, "moq": 5.0, "distributor_stock": 450.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["jowar", "jawar", "sorghum", "ज्वार"]},
    {"name": "Ragi", "unit": "kg", "category": "grain", "cost_price": 54.0, "selling_price": 64.0, "moq": 2.0, "distributor_stock": 350.0, "lead_time_days": 3, "max_sensible_qty": 100.0, "aliases": ["ragi", "nachni", "finger millet", "रागी", "नाचनी"]},
    {"name": "Maize", "unit": "kg", "category": "grain", "cost_price": 34.0, "selling_price": 42.0, "moq": 5.0, "distributor_stock": 450.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["makka", "makki", "makka atta", "corn", "bhutta", "maize", "मक्का", "मक्की"]},
    {"name": "Barley", "unit": "kg", "category": "grain", "cost_price": 48.0, "selling_price": 58.0, "moq": 2.0, "distributor_stock": 300.0, "lead_time_days": 3, "max_sensible_qty": 100.0, "aliases": ["jau", "barley", "जौ"]},
    {"name": "Oats", "unit": "kg", "category": "grain", "cost_price": 120.0, "selling_price": 145.0, "moq": 1.0, "distributor_stock": 250.0, "lead_time_days": 3, "max_sensible_qty": 80.0, "aliases": ["oats", "jai", "ओट्स"]},
    {"name": "Sabudana", "unit": "kg", "category": "grain", "cost_price": 68.0, "selling_price": 80.0, "moq": 2.0, "distributor_stock": 300.0, "lead_time_days": 2, "max_sensible_qty": 80.0, "aliases": ["sabudana", "sago", "साबूदाना"]},
    {"name": "Brown Rice", "unit": "kg", "category": "grain", "cost_price": 78.0, "selling_price": 92.0, "moq": 2.0, "distributor_stock": 280.0, "lead_time_days": 3, "max_sensible_qty": 100.0, "aliases": ["brown rice", "bhura chawal", "ब्राउन राइस"]},
    {"name": "Murmura", "unit": "kg", "category": "grain", "cost_price": 52.0, "selling_price": 64.0, "moq": 2.0, "distributor_stock": 320.0, "lead_time_days": 2, "max_sensible_qty": 80.0, "aliases": ["murmura", "puffed rice", "laiya", "kurmura", "मुरमुरा", "लइया"]},
    {"name": "Sattu", "unit": "kg", "category": "grain", "cost_price": 95.0, "selling_price": 115.0, "moq": 1.0, "distributor_stock": 260.0, "lead_time_days": 2, "max_sensible_qty": 80.0, "aliases": ["sattu", "chana sattu", "सत्तू"]},
    {"name": "Rajgira", "unit": "kg", "category": "grain", "cost_price": 110.0, "selling_price": 130.0, "moq": 1.0, "distributor_stock": 220.0, "lead_time_days": 3, "max_sensible_qty": 80.0, "aliases": ["rajgira", "ramdana", "amaranth grain", "राजगीरा", "रामदाना"]},
    {"name": "Kuttu", "unit": "kg", "category": "grain", "cost_price": 115.0, "selling_price": 138.0, "moq": 1.0, "distributor_stock": 200.0, "lead_time_days": 3, "max_sensible_qty": 80.0, "aliases": ["kuttu", "buckwheat", "kuttu atta", "कुट्टू"]},
    {"name": "Kangni", "unit": "kg", "category": "grain", "cost_price": 88.0, "selling_price": 105.0, "moq": 1.0, "distributor_stock": 200.0, "lead_time_days": 3, "max_sensible_qty": 80.0, "aliases": ["kangni", "foxtail millet", "kakum", "कंगनी"]},
    {"name": "Quinoa", "unit": "kg", "category": "grain", "cost_price": 210.0, "selling_price": 250.0, "moq": 1.0, "distributor_stock": 140.0, "lead_time_days": 4, "max_sensible_qty": 60.0, "aliases": ["quinoa", "क्विनोआ"]},
    {"name": "Makhana", "unit": "kg", "category": "grain", "cost_price": 520.0, "selling_price": 620.0, "moq": 1.0, "distributor_stock": 120.0, "lead_time_days": 3, "max_sensible_qty": 50.0, "aliases": ["makhana", "fox nuts", "lotus seeds", "मखाना"]},
    # Pulses and dals
    {"name": "Toor Dal", "unit": "kg", "category": "pulse", "cost_price": 132.0, "selling_price": 152.0, "moq": 2.0, "distributor_stock": 600.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["dal", "arhar", "toor", "tuvar dal", "arhar dal", "तूर दाल", "अरहर दाल", "दाल"]},
    {"name": "Moong Dal", "unit": "kg", "category": "pulse", "cost_price": 110.0, "selling_price": 128.0, "moq": 2.0, "distributor_stock": 550.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["moong", "mung", "moong dal", "hari moong", "sabut moong", "मूंग", "मूंग दाल"]},
    {"name": "Masoor Dal", "unit": "kg", "category": "pulse", "cost_price": 92.0, "selling_price": 108.0, "moq": 2.0, "distributor_stock": 500.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["masoor", "masur", "masoor dal", "lal dal", "मसूर", "मसूर दाल"]},
    {"name": "Chana Dal", "unit": "kg", "category": "pulse", "cost_price": 84.0, "selling_price": 98.0, "moq": 2.0, "distributor_stock": 550.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["chana dal", "bengal gram", "चना दाल"]},
    {"name": "Urad Dal", "unit": "kg", "category": "pulse", "cost_price": 118.0, "selling_price": 136.0, "moq": 2.0, "distributor_stock": 450.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["urad", "udad", "urad dal", "kali dal", "उड़द", "उड़द दाल"]},
    {"name": "Rajma", "unit": "kg", "category": "pulse", "cost_price": 125.0, "selling_price": 146.0, "moq": 2.0, "distributor_stock": 400.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["rajma", "kidney beans", "राजमा"]},
    {"name": "Kabuli Chana", "unit": "kg", "category": "pulse", "cost_price": 122.0, "selling_price": 142.0, "moq": 2.0, "distributor_stock": 380.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["kabuli chana", "chhole", "chole", "chickpeas", "safed chana", "काबुली चना", "छोले"]},
    {"name": "Kala Chana", "unit": "kg", "category": "pulse", "cost_price": 76.0, "selling_price": 90.0, "moq": 2.0, "distributor_stock": 480.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["kala chana", "chana", "desi chana", "काला चना", "चना"]},
    {"name": "Soyabean", "unit": "kg", "category": "pulse", "cost_price": 96.0, "selling_price": 114.0, "moq": 2.0, "distributor_stock": 360.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["soyabean", "soybean", "soya", "soya chunks", "सोयाबीन"]},
    # Market greens and fresh produce
    {"name": "Spinach", "unit": "bundle", "category": "green", "cost_price": 18.0, "selling_price": 25.0, "moq": 2.0, "distributor_stock": 300.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["palak", "spinach", "saag", "greens", "पालक", "साग"]},
    {"name": "Coriander Leaves", "unit": "bundle", "category": "green", "cost_price": 14.0, "selling_price": 20.0, "moq": 2.0, "distributor_stock": 320.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["hara dhaniya", "kothmir", "coriander leaves", "dhaniya patta", "हरा धनिया", "धनिया"]},
    {"name": "Fenugreek Leaves", "unit": "bundle", "category": "green", "cost_price": 16.0, "selling_price": 24.0, "moq": 2.0, "distributor_stock": 280.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["methi", "methi patta", "kasuri methi", "fenugreek", "मेथी"]},
    {"name": "Mint Leaves", "unit": "bundle", "category": "green", "cost_price": 12.0, "selling_price": 18.0, "moq": 2.0, "distributor_stock": 260.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["pudina", "mint", "mint leaves", "पुदीना"]},
    {"name": "Mustard Greens", "unit": "bundle", "category": "green", "cost_price": 20.0, "selling_price": 28.0, "moq": 2.0, "distributor_stock": 240.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["sarson", "sarson saag", "mustard greens", "सरसों", "सरसों साग"]},
    {"name": "Bathua", "unit": "bundle", "category": "green", "cost_price": 18.0, "selling_price": 25.0, "moq": 2.0, "distributor_stock": 220.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["bathua", "bathua saag", "chenopodium", "बथुआ"]},
    {"name": "Amaranth Leaves", "unit": "bundle", "category": "green", "cost_price": 16.0, "selling_price": 22.0, "moq": 2.0, "distributor_stock": 220.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["chaulai", "lal saag", "amaranth leaves", "चौलाई", "लाल साग"]},
    {"name": "Curry Leaves", "unit": "bundle", "category": "green", "cost_price": 10.0, "selling_price": 15.0, "moq": 2.0, "distributor_stock": 250.0, "lead_time_days": 1, "max_sensible_qty": 80.0, "aliases": ["kadi patta", "curry patta", "curry leaves", "मीठा नीम", "कड़ी पत्ता"]},
    {"name": "Cabbage", "unit": "kg", "category": "green", "cost_price": 24.0, "selling_price": 32.0, "moq": 2.0, "distributor_stock": 400.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["patta gobhi", "band gobhi", "cabbage", "पत्ता गोभी", "बंद गोभी"]},
    {"name": "Cauliflower", "unit": "kg", "category": "green", "cost_price": 32.0, "selling_price": 42.0, "moq": 2.0, "distributor_stock": 380.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["phool gobhi", "gobhi", "cauliflower", "फूल गोभी", "गोभी"]},
    {"name": "Okra", "unit": "kg", "category": "green", "cost_price": 44.0, "selling_price": 56.0, "moq": 2.0, "distributor_stock": 300.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["bhindi", "okra", "ladyfinger", "भिंडी"]},
    {"name": "Green Peas", "unit": "kg", "category": "green", "cost_price": 52.0, "selling_price": 66.0, "moq": 2.0, "distributor_stock": 320.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["matar", "hara matar", "green peas", "peas", "मटर"]},
    {"name": "Potato", "unit": "kg", "category": "green", "cost_price": 22.0, "selling_price": 30.0, "moq": 5.0, "distributor_stock": 900.0, "lead_time_days": 1, "max_sensible_qty": 150.0, "aliases": ["aloo", "alu", "potato", "batata", "आलू"]},
    {"name": "Onion", "unit": "kg", "category": "green", "cost_price": 30.0, "selling_price": 40.0, "moq": 5.0, "distributor_stock": 850.0, "lead_time_days": 1, "max_sensible_qty": 150.0, "aliases": ["pyaz", "pyaaz", "kanda", "onion", "प्याज", "प्याज़"]},
    {"name": "Tomato", "unit": "kg", "category": "green", "cost_price": 28.0, "selling_price": 38.0, "moq": 2.0, "distributor_stock": 600.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["tamatar", "tomato", "टमाटर"]},
    {"name": "Green Chilli", "unit": "kg", "category": "green", "cost_price": 60.0, "selling_price": 78.0, "moq": 1.0, "distributor_stock": 220.0, "lead_time_days": 1, "max_sensible_qty": 50.0, "aliases": ["hari mirch", "mirchi", "green chilli", "chilli", "हरी मिर्च", "मिर्च"]},
    # Everyday kirana staples
    {"name": "Sugar", "unit": "kg", "category": "staple", "cost_price": 42.0, "selling_price": 48.0, "moq": 5.0, "distributor_stock": 800.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["cheeni", "chini", "shakkar", "sugar", "चीनी", "शक्कर"]},
    {"name": "Jaggery", "unit": "kg", "category": "staple", "cost_price": 52.0, "selling_price": 64.0, "moq": 2.0, "distributor_stock": 400.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["gud", "gur", "jaggery", "गुड़"]},
    {"name": "Oil", "unit": "l", "category": "staple", "cost_price": 135.0, "selling_price": 155.0, "moq": 2.0, "distributor_stock": 700.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["tel", "cooking oil", "mustard oil", "refined oil", "sarson tel", "oil", "तेल"]},
    {"name": "Ghee", "unit": "l", "category": "staple", "cost_price": 540.0, "selling_price": 610.0, "moq": 1.0, "distributor_stock": 240.0, "lead_time_days": 2, "max_sensible_qty": 60.0, "aliases": ["ghee", "desi ghee", "घी"]},
    {"name": "Salt", "unit": "kg", "category": "staple", "cost_price": 20.0, "selling_price": 26.0, "moq": 5.0, "distributor_stock": 950.0, "lead_time_days": 2, "max_sensible_qty": 100.0, "aliases": ["namak", "tata salt", "salt", "नमक"]},
    {"name": "Tea", "unit": "packet", "category": "staple", "cost_price": 115.0, "selling_price": 135.0, "moq": 2.0, "distributor_stock": 500.0, "lead_time_days": 2, "max_sensible_qty": 80.0, "aliases": ["chai", "chai patti", "chai ki patti", "chay patti", "chay ki patti", "tea", "चाय", "चाय पत्ती", "चाय की पत्ती"]},
    {"name": "Milk", "unit": "l", "category": "staple", "cost_price": 54.0, "selling_price": 62.0, "moq": 2.0, "distributor_stock": 500.0, "lead_time_days": 1, "max_sensible_qty": 100.0, "aliases": ["doodh", "dudh", "milk", "दूध"]},
    {"name": "Biscuits", "unit": "packet", "category": "staple", "cost_price": 9.0, "selling_price": 10.0, "moq": 10.0, "distributor_stock": 1200.0, "lead_time_days": 2, "max_sensible_qty": 120.0, "aliases": ["biscuit", "parle", "parle g", "बिस्कुट"]},
    {"name": "Soap", "unit": "pcs", "category": "staple", "cost_price": 28.0, "selling_price": 35.0, "moq": 5.0, "distributor_stock": 900.0, "lead_time_days": 2, "max_sensible_qty": 120.0, "aliases": ["sabun", "bathing soap", "soap", "साबुन"]},
    {"name": "Turmeric", "unit": "kg", "category": "staple", "cost_price": 195.0, "selling_price": 230.0, "moq": 1.0, "distributor_stock": 300.0, "lead_time_days": 2, "max_sensible_qty": 50.0, "aliases": ["haldi", "turmeric", "हल्दी"]},
    {"name": "Cumin", "unit": "kg", "category": "staple", "cost_price": 340.0, "selling_price": 395.0, "moq": 1.0, "distributor_stock": 250.0, "lead_time_days": 2, "max_sensible_qty": 50.0, "aliases": ["jeera", "zeera", "cumin", "जीरा"]},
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
                        "category": (row.get("category") or "staple").strip(),
                        "cost_price": float(row.get("cost_price") or 50.0),
                        "selling_price": float(row.get("selling_price") or 60.0),
                        "moq": float(row.get("moq") or 1.0),
                        "distributor_stock": float(row.get("distributor_stock") or 500.0),
                        "lead_time_days": int(float(row.get("lead_time_days") or 2)),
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
                category=entry.get("category", "staple"),
                aliases=entry["aliases"],
                max_sensible_qty=entry.get("max_sensible_qty", 100.0),
                cost_price=entry.get("cost_price"),
                selling_price=entry.get("selling_price"),
                is_verified_price=entry.get("cost_price") is not None,
                moq=entry.get("moq", 1.0),
                distributor_stock=entry.get("distributor_stock", 500.0),
                lead_time_days=entry.get("lead_time_days", 2),
            )
            db.add(existing)
            db.flush()
        else:
            existing.unit = entry["unit"]
            existing.category = entry.get("category", existing.category)
            existing.aliases = entry["aliases"]
            existing.max_sensible_qty = entry.get("max_sensible_qty", existing.max_sensible_qty)
            existing.cost_price = entry.get("cost_price", existing.cost_price)
            existing.selling_price = entry.get("selling_price", existing.selling_price)
            if existing.cost_price is not None:
                existing.is_verified_price = True
            existing.moq = entry.get("moq", existing.moq)
            existing.distributor_stock = entry.get("distributor_stock", existing.distributor_stock)
            existing.lead_time_days = entry.get("lead_time_days", existing.lead_time_days)
            db.add(existing)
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

    # Built-in 12-week synthetic history for the primary demo shop when /data CSVs are absent
    demo_shop = shops_by_phone.get(normalize_phone(DEMO_SHOPS[0]["phone"]))
    if demo_shop is None:
        return

    today = date.today()
    # 12 weekly deliveries with realistic demand trends (e.g. Rice trending up, Oil steady, Bajra growing)
    weekly_series = [
        ("rice", [14, 15, 14, 16, 15, 17, 16, 18, 18, 19, 20, 21]),
        ("wheat flour", [22, 24, 22, 25, 24, 25, 26, 25, 25, 26, 27, 26]),
        ("sugar", [9, 10, 9, 11, 10, 10, 9, 10, 11, 10, 11, 10]),
        ("oil", [8, 8, 9, 8, 7, 8, 8, 9, 8, 8, 8, 7]),
        ("toor dal", [5, 6, 6, 5, 6, 7, 6, 6, 7, 7, 8, 7]),
        ("salt", [5, 5, 4, 5, 5, 6, 5, 5, 5, 5, 6, 5]),
        ("bajra", [3, 4, 3, 4, 4, 5, 5, 5, 6, 6, 7, 7]),
        ("spinach", [6, 7, 6, 8, 7, 8, 7, 8, 9, 8, 9, 9]),
    ]
    for week_idx in range(12):
        days_ago = (11 - week_idx) * 7 + 5
        inv_date = today - timedelta(days=days_ago)
        inv = Invoice(
            shop_id=demo_shop.id,
            distributor_id=distributor.id,
            invoice_date=inv_date,
            source="seed",
        )
        for prod_key, series in weekly_series:
            prod = products_lookup.get(prod_key)
            if prod:
                inv.lines.append(InvoiceLine(product_id=prod.id, qty=float(series[week_idx]), unit=prod.unit))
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
