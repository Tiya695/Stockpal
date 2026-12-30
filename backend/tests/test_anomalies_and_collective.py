from datetime import date, timedelta

from app.models import Invoice, InvoiceLine, Product, Shop, User
from app.security import hash_password
from app.services.anomaly import detect_anomalies_for_shop
from app.services.collective import compute_collective_demand_for_distributor


def _login(client, phone: str, password: str = "demo1234") -> str:
    res = client.post("/auth/login", json={"phone": phone, "password": password})
    assert res.status_code == 200
    return res.json()["token"]


def test_anomaly_detection_spike_drop_and_unusual_qty(db_session):
    session, _ = db_session
    today = date(2026, 12, 30)

    user = User(name="Anom", phone="9333333330", password_hash=hash_password("password123"), role="shop")
    session.add(user)
    session.flush()
    shop = Shop(user_id=user.id, name="Anom Kirana", phone="9333333330")
    p_spike = Product(name="Spike Rice", unit="kg", max_sensible_qty=100.0)
    p_drop = Product(name="Drop Oil", unit="l", max_sensible_qty=100.0)
    p_huge = Product(name="Huge Salt", unit="kg", max_sensible_qty=50.0)
    session.add_all([shop, p_spike, p_drop, p_huge])
    session.flush()

    # 5 prior weeks steady + week 6 anomaly
    for wk in range(6):
        d = today - timedelta(days=(5 - wk) * 7 + 3)
        inv = Invoice(shop_id=shop.id, invoice_date=d)
        spike_qty = 35.0 if wk == 5 else 10.0
        drop_qty = 2.0 if wk == 5 else 20.0
        huge_qty = 80.0 if wk == 5 else 5.0
        inv.lines.append(InvoiceLine(product_id=p_spike.id, qty=spike_qty, unit="kg"))
        inv.lines.append(InvoiceLine(product_id=p_drop.id, qty=drop_qty, unit="l"))
        inv.lines.append(InvoiceLine(product_id=p_huge.id, qty=huge_qty, unit="kg"))
        session.add(inv)
    session.commit()

    res = detect_anomalies_for_shop(session, shop.id, as_of_date=today, persist_audit=True)
    by_type = {(a.product_name, a.anomaly_type): a for a in res.alerts}

    assert ("Spike Rice", "demand_spike") in by_type
    assert ("Drop Oil", "demand_drop") in by_type
    assert ("Huge Salt", "unusual_quantity") in by_type


def test_collective_demand_aggregation_and_privacy(db_session, client):
    session, _ = db_session
    today = date(2026, 12, 30)

    dist = session.query(User).filter(User.role == "distributor").first()
    prod = Product(name="Collective Basmati", unit="kg", distributor_stock=35.0)
    session.add(prod)
    session.flush()

    for idx in range(3):
        phone = f"944444440{idx}"
        u = User(name=f"S{idx}", phone=phone, password_hash=hash_password("password123"), role="shop")
        session.add(u)
        session.flush()
        s = Shop(user_id=u.id, name=f"Private Shop {idx}", phone=phone, distributor_id=dist.id)
        session.add(s)
        session.flush()
        for wk in range(4):
            inv = Invoice(shop_id=s.id, distributor_id=dist.id, invoice_date=today - timedelta(days=(3 - wk) * 7 + 5))
            inv.lines.append(InvoiceLine(product_id=prod.id, qty=15.0, unit="kg"))
            session.add(inv)
    session.commit()

    agg = compute_collective_demand_for_distributor(session, dist.id, as_of_date=today, persist_snapshot=True)
    col_item = next(i for i in agg.items if i.product_name == "Collective Basmati")
    assert col_item.participating_shops_count == 3
    assert col_item.combined_predicted_7d_qty > 0
    assert col_item.needs_replenishment is True
    # Shop labels are anonymized ("Shop A", "Shop B", ...), not leaking shop private metadata
    assert all(share.shop_label.startswith("Shop ") for share in col_item.shop_breakdown)

    # API access control: shop blocked with 403, distributor gets 200
    shop_token = _login(client, "9876543210")
    dist_token = _login(client, "9876543211")
    assert client.get("/distributor/collective-demand", headers={"Authorization": f"Bearer {shop_token}"}).status_code == 403
    d_res = client.get("/distributor/collective-demand", headers={"Authorization": f"Bearer {dist_token}"})
    assert d_res.status_code == 200
    assert d_res.json()["total_shops"] >= 2
