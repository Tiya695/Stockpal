def _auth_headers(client, phone: str = "9876543210", password: str = "demo1234") -> dict[str, str]:
    resp = client.post("/auth/login", json={"phone": phone, "password": password})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_backend_hindi_grain_and_product_names(client):
    headers = _auth_headers(client)

    # 1. /products includes name_hi for all catalog items, and ?lang=hi localizes name directly
    en_resp = client.get("/products", headers=headers)
    assert en_resp.status_code == 200
    by_name = {p["name"]: p for p in en_resp.json()}
    assert by_name["Wheat"]["name_hi"] == "गेहूं"
    assert by_name["Rice"]["name_hi"] == "चावल"
    assert by_name["Tea"]["name_hi"] == "चाय की पत्ती"

    hi_resp = client.get("/products?lang=hi", headers=headers)
    assert hi_resp.status_code == 200
    hi_names = {p["name"] for p in hi_resp.json()}
    assert "गेहूं" in hi_names
    assert "चावल" in hi_names
    assert "चाय की पत्ती" in hi_names

    # 2. /analytics/stock-health, /forecast/{id}, /inventory, /smartcash/optimise populate name_hi
    health = client.get("/analytics/stock-health", headers=headers).json()
    health_by_name = {i["name"]: i for i in health["items"]}
    assert health_by_name["Rice"]["name_hi"] == "चावल"
    assert health_by_name["Sugar"]["name_hi"] == "चीनी"

    rice_id = by_name["Rice"]["id"]
    fc = client.get(f"/forecast/{rice_id}", headers=headers).json()
    assert fc["name_hi"] == "चावल"

    sc = client.post(
        "/smartcash/optimise",
        headers=headers,
        json={"budget": 5000, "scenario": "balanced", "include_all_scenarios": True},
    ).json()
    all_sc_items = (
        sc["active_scenario"]["selected_items"]
        + sc["active_scenario"]["excluded_items"]
    )
    assert all(item.get("name_hi") for item in all_sc_items)

    # 3. Custom regional product with Devanagari alias populates name_hi automatically
    created = client.post(
        "/products",
        headers=headers,
        json={
            "name": "Chironji",
            "unit": "kg",
            "category": "regional_produce",
            "aliases": ["chironji", "चिरौंजी"],
            "cost_price": 900,
            "opening_stock": 4,
        },
    )
    assert created.status_code == 200
    assert created.json()["name_hi"] == "चिरौंजी"

    inv = client.get("/inventory", headers=headers).json()
    inv_map = {i["name"]: i for i in inv["items"]}
    assert inv_map["Chironji"]["name_hi"] == "चिरौंजी"
    assert any(tx["name_hi"] == "चिरौंजी" for tx in inv["recent_transactions"])
