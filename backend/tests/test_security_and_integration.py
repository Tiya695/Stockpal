from datetime import datetime, timedelta, timezone

import jwt

from app.models import Order


def _login(client, phone: str, password: str = "demo1234") -> str:
    res = client.post("/auth/login", json={"phone": phone, "password": password})
    assert res.status_code == 200
    return res.json()["token"]


def test_security_expired_jwt_and_role_isolation(client, test_settings):
    shop1_token = _login(client, "9876543210")
    shop2_token = _login(client, "9876543212")
    dist_token = _login(client, "9876543211")

    # 1. Expired JWT rejected with 401
    expired_payload = {
        "sub": "1",
        "role": "shop",
        "tv": 1,
        "iat": datetime.now(timezone.utc) - timedelta(days=10),
        "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
    }
    expired_jwt = jwt.encode(
        expired_payload, test_settings.jwt_secret, algorithm=test_settings.jwt_algorithm
    )
    assert (
        client.get("/me", headers={"Authorization": f"Bearer {expired_jwt}"}).status_code
        == 401
    )

    # 2. SQL injection string in login phone fails cleanly with 401, no crash/leak
    sqli = client.post(
        "/auth/login", json={"phone": "9876543210' OR '1'='1", "password": "x"}
    )
    assert sqli.status_code in (401, 422)

    # 3. Malicious CSV upload (formula/script rows & missing columns) rejected cleanly
    bad_csv = "shop_phone,date,product,qty,unit\n=CMD('calc'),2026-12-28,Rice,5,kg\n9876543210,2026-12-28,<script>,5,kg\n"
    csv_res = client.post(
        "/invoices",
        headers={"Authorization": f"Bearer {dist_token}"},
        files={"file": ("evil.csv", bad_csv.encode("utf-8"), "text/csv")},
    )
    assert csv_res.status_code == 200
    assert csv_res.json()["added"] == 0
    assert len(csv_res.json()["errors"]) == 2

    # 4. Cross-shop & role separation checks
    assert (
        client.get("/distributor/collective-demand", headers={"Authorization": f"Bearer {shop1_token}"}).status_code
        == 403
    )
    assert (
        client.get("/analytics/anomalies", headers={"Authorization": f"Bearer {dist_token}"}).status_code
        == 403
    )
    assert (
        client.post("/smartcash/optimise", headers={"Authorization": f"Bearer {dist_token}"}, json={"budget": 1000}).status_code
        == 403
    )
    # Shop 2 cannot read Shop 1's stock health
    s2_health = client.get("/analytics/stock-health", headers={"Authorization": f"Bearer {shop2_token}"}).json()
    assert s2_health["summary"]["tracked_products"] == 0


def test_full_end_to_end_round2_workflow(client, db_session):
    session, _ = db_session
    # 1. Shopkeeper logs in
    shop_token = _login(client, "9876543210")
    shop_headers = {"Authorization": f"Bearer {shop_token}"}

    # 2-4. Inventory & predictions load with stockout insights
    health = client.get("/analytics/stock-health", headers=shop_headers)
    assert health.status_code == 200
    health_data = health.json()
    assert health_data["summary"]["tracked_products"] >= 5

    # 5-6. Shopkeeper enters budget and SmartCash builds optimised plan
    sc = client.post(
        "/smartcash/optimise",
        headers=shop_headers,
        json={"budget": 2500, "scenario": "balanced", "include_all_scenarios": True},
    )
    assert sc.status_code == 200
    plan = sc.json()["active_scenario"]
    assert plan["total_cost"] <= 2500
    assert len(plan["selected_items"]) >= 1

    # 7-8. Shopkeeper places order from selected items
    order_items = [
        {"product_id": item["product_id"], "qty": item["qty"]}
        for item in plan["selected_items"][:3]
    ]
    created = client.post(
        "/orders",
        headers=shop_headers,
        json={"request_id": "e2e-smartcash-001", "items": order_items},
    )
    assert created.status_code == 200
    order_id = created.json()["order_id"]

    # 9-11. Distributor logs in, views collective demand, sees order, accepts with note, shop sees update
    dist_token = _login(client, "9876543211")
    dist_headers = {"Authorization": f"Bearer {dist_token}"}

    col = client.get("/distributor/collective-demand", headers=dist_headers)
    assert col.status_code == 200
    assert col.json()["pending_orders_count"] >= 1

    incoming = client.get("/orders", headers=dist_headers).json()
    assert any(o["id"] == order_id for o in incoming)

    patch = client.patch(
        f"/orders/{order_id}",
        headers=dist_headers,
        json={"status": "accepted", "note": "Confirmed; delivering tomorrow morning"},
    )
    assert patch.status_code == 200
    assert patch.json()["status"] == "accepted"

    shop_orders = client.get("/orders", headers=shop_headers).json()
    matched = next(o for o in shop_orders if o["id"] == order_id)
    assert matched["status"] == "accepted"
    assert "delivering tomorrow" in matched["note"]
    assert session.query(Order).filter(Order.id == order_id).first() is not None
