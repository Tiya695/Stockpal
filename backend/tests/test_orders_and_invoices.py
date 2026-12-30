def _login(client, phone: str, password: str = "demo1234") -> str:
    res = client.post("/auth/login", json={"phone": phone, "password": password})
    assert res.status_code == 200
    return res.json()["token"]


def test_order_idempotency_and_access_control(client):
    shop1_token = _login(client, "9876543210")
    shop2_token = _login(client, "9876543212")
    dist_token = _login(client, "9876543211")

    products = client.get(
        "/products", headers={"Authorization": f"Bearer {shop1_token}"}
    ).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    payload = {
        "request_id": "req-double-tap-001",
        "items": [{"product_id": rice_id, "qty": 10}],
    }
    r1 = client.post(
        "/orders", headers={"Authorization": f"Bearer {shop1_token}"}, json=payload
    )
    r2 = client.post(
        "/orders", headers={"Authorization": f"Bearer {shop1_token}"}, json=payload
    )
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["order_id"] == r2.json()["order_id"]
    order_id = r1.json()["order_id"]

    # Shop 1 sees its order once; Shop 2 does NOT see Shop 1's order
    s1_orders = client.get(
        "/orders", headers={"Authorization": f"Bearer {shop1_token}"}
    ).json()
    assert len(s1_orders) == 1
    assert s1_orders[0]["id"] == order_id

    s2_orders = client.get(
        "/orders", headers={"Authorization": f"Bearer {shop2_token}"}
    ).json()
    assert s2_orders == []

    # Shop cannot PATCH order status
    forbidden_patch = client.patch(
        f"/orders/{order_id}",
        headers={"Authorization": f"Bearer {shop1_token}"},
        json={"status": "accepted"},
    )
    assert forbidden_patch.status_code == 403

    # Distributor accepts order and shop sees updated status
    dist_patch = client.patch(
        f"/orders/{order_id}",
        headers={"Authorization": f"Bearer {dist_token}"},
        json={"status": "accepted", "note": "Sending morning van"},
    )
    assert dist_patch.status_code == 200
    assert dist_patch.json()["status"] == "accepted"

    s1_orders_after = client.get(
        "/orders", headers={"Authorization": f"Bearer {shop1_token}"}
    ).json()
    assert s1_orders_after[0]["status"] == "accepted"
    assert s1_orders_after[0]["note"] == "Sending morning van"


def test_invoices_csv_upload_valid_and_bad_rows(client):
    shop_token = _login(client, "9876543210")
    dist_token = _login(client, "9876543211")

    csv_content = (
        "shop_phone,date,product,qty,unit\n"
        "9876543212,2026-12-28,Rice,12,kg\n"
        "9876543212,bad-date,Rice,5,kg\n"
        "9876543212,2026-12-28,UnknownItem,5,kg\n"
        "9876543212,2026-12-28,Sugar,-2,kg\n"
        "9999999999,2026-12-28,Rice,5,kg\n"
        "9876543212,2026-12-28,chawal,8,kg\n"
    )

    # Shop cannot upload invoices belonging to another shop (9876543212)
    shop_other = client.post(
        "/invoices",
        headers={"Authorization": f"Bearer {shop_token}"},
        files={"file": ("invoices.csv", csv_content.encode("utf-8"), "text/csv")},
    )
    assert shop_other.status_code == 200
    assert shop_other.json()["added"] == 0
    assert len(shop_other.json()["errors"]) == 6

    # Shop CAN upload its own purchase invoice (9876543210)
    own_csv = "shop_phone,date,product,qty,unit\n9876543210,2026-12-28,Rice,5,kg\n"
    shop_own = client.post(
        "/invoices",
        headers={"Authorization": f"Bearer {shop_token}"},
        files={"file": ("own.csv", own_csv.encode("utf-8"), "text/csv")},
    )
    assert shop_own.status_code == 200
    assert shop_own.json()["added"] == 1

    res = client.post(
        "/invoices",
        headers={"Authorization": f"Bearer {dist_token}"},
        files={"file": ("invoices.csv", csv_content.encode("utf-8"), "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["added"] == 2
    assert len(body["errors"]) == 4
