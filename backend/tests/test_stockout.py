from datetime import date, datetime, timedelta, timezone

from app.models import (
    Invoice,
    InvoiceLine,
    Product,
    Shop,
    ShopInventory,
    StockoutPrediction,
    User,
    VoiceNote,
)
from app.security import hash_password
from app.services.stock_health import compute_stock_health_for_shop


def _login(client, phone: str, password: str = "demo1234") -> str:
    res = client.post("/auth/login", json={"phone": phone, "password": password})
    assert res.status_code == 200
    return res.json()["token"]


def test_stockout_risk_tiers_and_finished_override(db_session):
    session, _ = db_session
    today = date(2026, 12, 30)

    user = User(name="Tier Shop", phone="9222222220", password_hash=hash_password("password123"), role="shop")
    session.add(user)
    session.flush()
    shop = Shop(user_id=user.id, name="Tier Kirana", phone="9222222220")
    session.add(shop)

    p_crit = Product(name="Crit Rice", unit="kg", cost_price=50, selling_price=60, is_verified_price=True, lead_time_days=2)
    p_over = Product(name="Over Salt", unit="kg", cost_price=20, selling_price=25, is_verified_price=True, lead_time_days=2)
    p_fin = Product(name="Fin Sugar", unit="kg", cost_price=40, selling_price=48, is_verified_price=True, lead_time_days=2)
    session.add_all([p_crit, p_over, p_fin])
    session.flush()

    # 8 weekly deliveries of 21 kg/week (3 kg/day)
    for wk in range(8):
        d = today - timedelta(days=(7 - wk) * 7 + 6)
        inv = Invoice(shop_id=shop.id, invoice_date=d)
        # Crit Rice: last delivery 21 kg 6 days ago -> ~3 kg left (~1 day left <= 2 day lead time) -> critical
        inv.lines.append(InvoiceLine(product_id=p_crit.id, qty=21.0, unit="kg"))
        # Over Salt: 7 kg/wk, but explicit stock 100 kg -> ~100 days -> overstocked
        inv.lines.append(InvoiceLine(product_id=p_over.id, qty=7.0, unit="kg"))
        # Fin Sugar: 14 kg/wk delivered yesterday, then marked finished today -> stock 0 -> critical
        inv.lines.append(InvoiceLine(product_id=p_fin.id, qty=14.0, unit="kg"))
        session.add(inv)

    session.add(ShopInventory(shop_id=shop.id, product_id=p_over.id, current_stock=100.0))
    session.add(
        VoiceNote(
            user_id=user.id,
            shop_id=shop.id,
            transcript="sugar khatam",
            mode="basic",
            items_json=[{"product_id": p_fin.id, "action": "finished"}],
            created_at=datetime(2026, 12, 30, 8, 0, tzinfo=timezone.utc),
        )
    )
    session.commit()

    health = compute_stock_health_for_shop(session, shop.id, as_of_date=today, persist_audit=True)
    by_name = {i.name: i for i in health.items}

    assert by_name["Crit Rice"].status == "critical"
    assert by_name["Crit Rice"].stockout_probability >= 0.70
    assert by_name["Crit Rice"].recommended_qty > 0

    assert by_name["Fin Sugar"].current_stock == 0.0
    assert by_name["Fin Sugar"].status == "critical"

    assert by_name["Over Salt"].status == "overstocked"
    assert by_name["Over Salt"].recommended_qty == 0

    assert health.summary.critical_count == 2
    assert health.summary.overstocked_count == 1
    assert health.summary.estimated_inventory_value > 0
    assert session.query(StockoutPrediction).count() == 3


def test_stock_health_endpoint_and_shop_privacy(client):
    shop1_token = _login(client, "9876543210")
    shop2_token = _login(client, "9876543212")  # empty history shop
    dist_token = _login(client, "9876543211")

    r1 = client.get("/analytics/stock-health", headers={"Authorization": f"Bearer {shop1_token}"})
    assert r1.status_code == 200
    b1 = r1.json()
    assert b1["summary"]["tracked_products"] >= 1
    assert b1["summary"]["total_products"] >= 10
    assert len(b1["items"]) == b1["summary"]["tracked_products"]

    # New shop sees only its own empty tracked state, never shop1's data
    r2 = client.get("/analytics/stock-health", headers={"Authorization": f"Bearer {shop2_token}"})
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["summary"]["tracked_products"] == 0
    assert b2["items"] == []

    # Distributor blocked from shop-private inventory endpoint
    r3 = client.get("/analytics/stock-health", headers={"Authorization": f"Bearer {dist_token}"})
    assert r3.status_code == 403
