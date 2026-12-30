from app.models import Invoice, Order


def _shop_token(client) -> str:
    res = client.post("/auth/login", json={"phone": "9876543210", "password": "demo1234"})
    assert res.status_code == 200
    return res.json()["token"]


def test_what_if_simulation_does_not_mutate_db_and_reflects_shocks(client, db_session):
    session, _ = db_session
    token = _shop_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    inv_before = session.query(Invoice).count()
    ord_before = session.query(Order).count()

    products = client.get("/products", headers=headers).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    # Invalid simulation parameters rejected
    bad = client.post(
        "/simulation/what-if",
        headers=headers,
        json={"demand_change_pct": 9999, "delivery_delay_days": 0, "budget": 5000},
    )
    assert bad.status_code == 422

    res = client.post(
        "/simulation/what-if",
        headers=headers,
        json={
            "demand_change_pct": 30,
            "delivery_delay_days": 4,
            "budget": 2000,
            "unavailable_product_ids": [rice_id],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_simulated"] is True
    assert body["simulated"]["total_recommended_cost"] >= body["baseline"]["total_recommended_cost"]
    assert body["simulated_smartcash"]["total_cost"] <= 2000

    rice_row = next(i for i in body["items"] if i["product_id"] == rice_id)
    assert rice_row["available_from_distributor"] is False
    assert rice_row["simulated_recommended_qty"] >= rice_row["baseline_recommended_qty"]

    # Real database tables remain untouched
    assert session.query(Invoice).count() == inv_before
    assert session.query(Order).count() == ord_before


def test_voice_mispronunciation_noise_and_contradiction(client):
    token = _shop_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Mispronounced "chavl" + filler noise
    r1 = client.post(
        "/voice",
        headers=headers,
        json={"text": "bhaiya zara 10 kilo chavl bhejo please"},
    )
    assert r1.status_code == 200
    i1 = r1.json()["items"]
    assert len(i1) == 1
    assert i1[0]["qty"] == 10
    assert i1[0]["needs_check"] is False

    # Contradictory add and remove for Rice -> must flag needs_check=True
    r2 = client.post(
        "/voice",
        headers=headers,
        json={"text": "10 kilo rice bhejo aur rice mat bhejo"},
    )
    assert r2.status_code == 200
    i2 = r2.json()["items"]
    assert len(i2) == 2
    assert all(item["needs_check"] is True for item in i2)
