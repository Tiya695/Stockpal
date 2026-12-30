from datetime import date, timedelta

from app.models import ForecastHistory, Invoice, InvoiceLine, Product, Shop, User
from app.security import hash_password
from app.services.forecast import backtest_weekly_models, compute_product_forecast


def _login(client, phone: str, password: str = "demo1234") -> str:
    res = client.post("/auth/login", json={"phone": phone, "password": password})
    assert res.status_code == 200
    return res.json()["token"]


def test_backtest_compares_all_models_on_trending_series():
    # Steady upward trend from 10 to 32 over 12 weeks
    series = [10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 22.0, 24.0, 26.0, 28.0, 30.0, 32.0]
    best_model, scores = backtest_weekly_models(series)
    names = {s.model for s in scores}
    assert {
        "four_week_avg",
        "simple_moving_average",
        "weighted_moving_average",
        "exponential_smoothing",
        "damped_linear_trend",
    } == names
    score_map = {s.model: s for s in scores}
    # On an upward trend, damped_linear_trend should beat 4-week simple average
    assert score_map["damped_linear_trend"].rmse < score_map["four_week_avg"].rmse
    assert best_model == "damped_linear_trend"
    for s in scores:
        assert s.mae >= 0.0
        assert s.rmse >= 0.0
        assert s.wape >= 0.0


def test_forecast_sparse_history_labels_estimate_and_missing_info(db_session):
    session, _ = db_session
    today = date(2026, 12, 30)
    user = User(name="Sparse", phone="9111111110", password_hash=hash_password("password123"), role="shop")
    session.add(user)
    session.flush()
    shop = Shop(user_id=user.id, name="Sparse Shop", phone="9111111110")
    prod = Product(name="Sparse Rice", unit="kg", aliases=["chawal"])
    session.add_all([shop, prod])
    session.flush()

    for days_ago, qty in [(12, 10.0), (5, 12.0)]:
        inv = Invoice(shop_id=shop.id, invoice_date=today - timedelta(days=days_ago))
        inv.lines.append(InvoiceLine(product_id=prod.id, qty=qty, unit="kg"))
        session.add(inv)
    session.commit()

    out = compute_product_forecast(session, shop.id, prod, as_of_date=today)
    assert out.is_estimate is True
    assert out.confidence == "low"
    assert out.data_points == 2
    assert len(out.missing_info) >= 1
    assert [h.horizon_days for h in out.horizons] == [3, 7, 14]


def test_forecast_endpoint_and_persistence(client, db_session):
    session, _ = db_session
    shop_token = _login(client, "9876543210")
    dist_token = _login(client, "9876543211")

    products = client.get("/products", headers={"Authorization": f"Bearer {shop_token}"}).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    # Distributor blocked from shop-only forecast endpoint
    dist_res = client.get(
        f"/forecast/{rice_id}", headers={"Authorization": f"Bearer {dist_token}"}
    )
    assert dist_res.status_code == 403

    res = client.get(
        f"/forecast/{rice_id}?persist=true",
        headers={"Authorization": f"Bearer {shop_token}"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["product_name"] == "Rice"
    assert body["data_points"] >= 4
    assert len(body["model_comparison"]) >= 4
    assert len(body["horizons"]) == 3
    assert session.query(ForecastHistory).count() >= 1

    missing_res = client.get(
        "/forecast/999999", headers={"Authorization": f"Bearer {shop_token}"}
    )
    assert missing_res.status_code == 400
