import math
from datetime import date, datetime, timedelta, timezone

from app.models import Invoice, InvoiceLine, Product, Shop, User, VoiceNote
from app.security import hash_password
from app.services.forecast import compute_suggestions_for_shop
from seed import seed_database


def test_seed_is_idempotent(db_session, tmp_path):
    session, _ = db_session
    missing_data = tmp_path / "no_data"
    seed_database(session, data_dir=missing_data)
    counts_1 = (
        session.query(User).count(),
        session.query(Shop).count(),
        session.query(Product).count(),
        session.query(Invoice).count(),
    )
    seed_database(session, data_dir=missing_data)
    counts_2 = (
        session.query(User).count(),
        session.query(Shop).count(),
        session.query(Product).count(),
        session.query(Invoice).count(),
    )
    assert counts_1 == counts_2
    assert counts_1[0] >= 3
    assert counts_1[2] >= 10


def test_forecast_hand_calculation_and_finished_flag(db_session):
    session, _ = db_session
    as_of = date(2026, 12, 30)

    user = User(
        name="Calc Shop",
        phone="9123456780",
        password_hash=hash_password("password123"),
        role="shop",
    )
    session.add(user)
    session.flush()
    shop = Shop(user_id=user.id, name="Calc Kirana", phone="9123456780")
    session.add(shop)
    rice = Product(name="Calc Rice", unit="kg", aliases=["chawal"])
    oil = Product(name="Calc Oil", unit="l", aliases=["tel"])
    session.add_all([rice, oil])
    session.flush()

    # 4 weekly deliveries of 18 kg rice -> total 72 kg -> weekly_avg = 18 kg
    # Last delivery: 18 kg 6 days ago -> daily_avg = 18/7
    # stock_left = 18 - (18/7)*6 = 18/7 = 2.5714...
    # suggest = ceil(18 * 1.2 - 18/7) = ceil(21.6 - 2.5714) = ceil(19.0286) = 20
    for days_ago in (27, 20, 13, 6):
        inv = Invoice(shop_id=shop.id, invoice_date=as_of - timedelta(days=days_ago))
        inv.lines.append(InvoiceLine(product_id=rice.id, qty=18.0, unit="kg"))
        # Oil: 4 kg/week (4,4,4,4 -> total 16 -> weekly_avg=4), but huge last delivery 20 l 1 day ago
        # stock_left = 20 - (4/7)*1 = 19.428 -> 4*1.2 - 19.428 < 0 -> should not be suggested
        oil_qty = 20.0 if days_ago == 6 else 4.0
        inv.lines.append(InvoiceLine(product_id=oil.id, qty=oil_qty, unit="l"))
        session.add(inv)
    session.commit()

    suggestions = compute_suggestions_for_shop(session, shop.id, as_of_date=as_of)
    assert len(suggestions) == 1
    assert suggestions[0].product_id == rice.id
    expected_qty = math.ceil(18.0 * 1.2 - (18.0 - (18.0 / 7.0) * 6))
    assert suggestions[0].qty == expected_qty == 20
    assert "18 kg a week" in suggestions[0].reason

    # Now mark Rice finished via voice note after last delivery -> stock_left becomes 0
    # suggest = ceil(18 * 1.2 - 0) = ceil(21.6) = 22
    vn = VoiceNote(
        user_id=user.id,
        shop_id=shop.id,
        transcript="chawal khatam ho raha hai",
        mode="basic",
        items_json=[{"product_id": rice.id, "action": "finished"}],
        created_at=datetime(2026, 12, 29, 10, 0, tzinfo=timezone.utc),
    )
    session.add(vn)
    session.commit()

    suggestions_finished = compute_suggestions_for_shop(session, shop.id, as_of_date=as_of)
    assert len(suggestions_finished) == 1
    assert suggestions_finished[0].qty == 22


def test_new_shop_suggestions_empty(client):
    login = client.post(
        "/auth/login", json={"phone": "9876543212", "password": "demo1234"}
    )
    token = login.json()["token"]
    res = client.get("/suggestions", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json() == []
