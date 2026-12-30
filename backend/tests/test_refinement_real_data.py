from datetime import date, timedelta

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models import InventoryTransaction, Invoice, InvoiceLine, Product
from app.services.forecast import compute_product_forecast


def _signup_fresh_shop(client, phone="9888811111", name="Meena Devi", shop_name="Meena Kirana"):
    res = client.post(
        "/auth/signup",
        json={
            "name": name,
            "shop_name": shop_name,
            "phone": phone,
            "password": "password123",
        },
    )
    assert res.status_code == 200
    return res.json()["token"]


def test_fresh_shop_has_no_dummy_stats_and_onboarding_is_clean(client):
    token = _signup_fresh_shop(client, phone="9888811112")
    headers = {"Authorization": f"Bearer {token}"}

    inv = client.get("/inventory", headers=headers)
    assert inv.status_code == 200
    inv_body = inv.json()
    assert inv_body["items"] == []
    assert inv_body["onboarding"]["has_inventory"] is False
    assert inv_body["onboarding"]["has_verified_prices"] is False
    assert inv_body["onboarding"]["has_sales_or_invoices"] is False

    health = client.get("/analytics/stock-health", headers=headers)
    assert health.status_code == 200
    h_body = health.json()
    assert h_body["summary"]["tracked_products"] == 0
    assert h_body["summary"]["estimated_inventory_value"] is None
    assert h_body["summary"]["health_score"] is None
    assert h_body["items"] == []


def test_regional_product_mahua_discovery_confirmation_and_smartcash_missing_price(client, monkeypatch):
    token = _signup_fresh_shop(client, phone="9888811113")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Speak "Mahua ke 5 kilo add karo" -> not in catalog, must NOT silently substitute another product
    v1 = client.post("/voice", headers=headers, json={"text": "Mahua ke 5 kilo add karo"})
    assert v1.status_code == 200
    items1 = v1.json()["items"]
    assert len(items1) == 1
    assert items1[0]["product_id"] is None
    assert items1[0]["heard"].lower() == "mahua"
    assert items1[0]["qty"] == 5
    assert items1[0]["unit"] == "kg"
    assert items1[0]["needs_check"] is True
    assert "not in your inventory" in items1[0]["why"].lower()
    assert items1[0]["clarification_question"]

    # 2. Discover "Mahua" via external lookup (mocked Wikipedia response; works even if offline)
    async def fake_get(self, url, **kwargs):
        if "wikipedia.org/w/api.php" in str(url):
            return httpx.Response(200, json=["Mahua", ["Madhuca longifolia"], [""], ["https://en.wikipedia.org/wiki/Madhuca_longifolia"]])
        if "wikipedia.org/api/rest_v1" in str(url):
            return httpx.Response(
                200,
                json={
                    "extract": "Madhuca longifolia (Mahua) is an Indian tropical tree valued for its edible flowers.",
                    "content_urls": {"desktop": {"page": "https://en.wikipedia.org/wiki/Madhuca_longifolia"}},
                },
            )
        return httpx.Response(200, json={"products": []})

    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    disc = client.post("/products/discover", headers=headers, json={"query": "Mahua"})
    assert disc.status_code == 200
    d_body = disc.json()
    assert d_body["requires_user_confirmation"] is True
    assert d_body["exact_product"] is None
    assert any(c["source"] == "Wikipedia" for c in d_body["candidates"])

    # Verify Mahua was NOT auto-added before user confirmation
    prods_before = client.get("/products", headers=headers).json()
    assert all(p["name"].lower() != "mahua" for p in prods_before)

    # 3. User confirms Mahua WITHOUT price -> cost_price must stay null (not invented!)
    created = client.post(
        "/products",
        headers=headers,
        json={
            "name": "Mahua",
            "unit": "kg",
            "category": "regional_produce",
            "aliases": ["mahua", "महुआ"],
            "opening_stock": 2.0,
        },
    )
    assert created.status_code == 200
    mahua = created.json()
    assert mahua["cost_price"] is None
    assert mahua["is_verified_price"] is False
    mahua_id = mahua["id"]

    # 4. Speaking "Mahua ke 5 kilo add karo" now resolves Mahua automatically
    v2 = client.post("/voice", headers=headers, json={"text": "Mahua ke 5 kilo add karo"})
    assert v2.status_code == 200
    items2 = v2.json()["items"]
    assert len(items2) == 1
    assert items2[0]["product_id"] == mahua_id
    assert items2[0]["qty"] == 5
    assert items2[0]["needs_check"] is False

    # 5. Add a custom alias ("madhuca") to Mahua and verify voice recognizes it
    alias_res = client.post(
        f"/products/{mahua_id}/aliases",
        headers=headers,
        json={"alias": "madhuca"},
    )
    assert alias_res.status_code == 200
    v3 = client.post("/voice", headers=headers, json={"text": "3 kilo madhuca bhejo"})
    assert v3.status_code == 200
    assert v3.json()["items"][0]["product_id"] == mahua_id

    # 6. Give Mahua a reorder point so it needs restock, then test SmartCash WITHOUT price -> excluded!
    up1 = client.put(
        f"/inventory/{mahua_id}",
        headers=headers,
        json={"product_id": mahua_id, "current_stock": 1.0, "reorder_point": 5.0, "moq": 2.0, "lead_time_days": 2},
    )
    assert up1.status_code == 200
    sc1 = client.post(
        "/smartcash/optimise",
        headers=headers,
        json={"budget": 2000, "scenario": "full", "include_all_scenarios": False},
    ).json()
    excl = sc1["active_scenario"]["excluded_items"]
    assert any(e["name"] == "Mahua" and "Price missing" in e["reason"] for e in excl)

    # 7. User enters real wholesale cost ₹90/kg -> SmartCash includes Mahua with user_entered price!
    up2 = client.put(
        f"/inventory/{mahua_id}",
        headers=headers,
        json={
            "product_id": mahua_id,
            "current_stock": 1.0,
            "custom_cost_price": 90.0,
            "custom_selling_price": 120.0,
            "reorder_point": 5.0,
            "moq": 2.0,
            "lead_time_days": 2,
        },
    )
    assert up2.status_code == 200
    sc2 = client.post(
        "/smartcash/optimise",
        headers=headers,
        json={"budget": 2000, "scenario": "full", "include_all_scenarios": False},
    ).json()
    sel = sc2["active_scenario"]["selected_items"]
    m_sel = next(i for i in sel if i["name"] == "Mahua")
    assert m_sel["unit_cost"] == 90.0
    assert m_sel["price_source"] == "user_entered"
    assert sc2["active_scenario"]["total_cost"] <= 2000


def test_forecast_distinguishes_recorded_sales_vs_purchase_invoices_and_3_week_preliminary(db_session, client):
    session, _ = db_session
    token = _signup_fresh_shop(client, phone="9888811114")
    headers = {"Authorization": f"Bearer {token}"}

    # Find shop and a product
    products = client.get("/products", headers=headers).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    # Add 3 weeks of purchase invoices only -> must be labeled purchase_inferred & preliminary & low confidence!
    from app.models import Shop
    shop = session.query(Shop).filter(Shop.phone == "9888811114").first()
    today = date.today()
    for wk in range(3):
        inv = Invoice(shop_id=shop.id, invoice_date=today - timedelta(days=(2 - wk) * 7 + 3), source="purchase_invoice")
        inv.lines.append(InvoiceLine(product_id=rice_id, qty=10.0, unit="kg"))
        session.add(inv)
    session.commit()

    fc_3w = client.get(f"/forecast/{rice_id}", headers=headers).json()
    assert fc_3w["data_source"] == "purchase_inferred"
    assert fc_3w["is_preliminary"] is True
    assert fc_3w["confidence"] == "low"
    assert any("Preliminary estimate" in m for m in fc_3w["missing_info"])

    # Now record 6 weeks of actual recorded sales -> switches to recorded_sales & non-preliminary!
    for wk in range(6):
        session.add(
            InventoryTransaction(
                shop_id=shop.id,
                product_id=rice_id,
                tx_type="sale",
                qty=12.0,
                occurred_on=today - timedelta(days=(5 - wk) * 7 + 2),
            )
        )
    session.commit()

    prod_obj = session.query(Product).filter(Product.id == rice_id).first()
    fc_sales = compute_product_forecast(session, shop.id, prod_obj, as_of_date=today)
    assert fc_sales.data_source == "recorded_sales"
    assert fc_sales.is_preliminary is False
    assert fc_sales.confidence == "high"


def test_inventory_sale_guard_and_db_restart_persistence(client, tmp_path):
    # 1. Sale guard: cannot record sale greater than stock on hand
    token = _signup_fresh_shop(client, phone="9888811115")
    headers = {"Authorization": f"Bearer {token}"}
    products = client.get("/products", headers=headers).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    client.put(
        f"/inventory/{rice_id}",
        headers=headers,
        json={"product_id": rice_id, "current_stock": 5.0, "custom_cost_price": 55.0},
    )
    bad_sale = client.post(
        "/inventory/transactions",
        headers=headers,
        json={"product_id": rice_id, "tx_type": "sale", "qty": 10.0},
    )
    assert bad_sale.status_code == 400

    ok_sale = client.post(
        "/inventory/transactions",
        headers=headers,
        json={"product_id": rice_id, "tx_type": "sale", "qty": 2.0},
    )
    assert ok_sale.status_code == 200
    inv_after = client.get("/inventory", headers=headers).json()
    assert inv_after["items"][0]["current_stock"] == 3.0

    # 2. Persistence across DB engine restart on disk
    db_file = tmp_path / "persist_check.db"
    from app.database import Base
    eng1 = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=eng1)
    S1 = sessionmaker(bind=eng1)
    s1 = S1()
    s1.add(Product(name="Persisted Mahua", unit="kg", category="regional", aliases=["mahua"]))
    s1.commit()
    s1.close()
    eng1.dispose()

    eng2 = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    S2 = sessionmaker(bind=eng2)
    s2 = S2()
    found = s2.query(Product).filter(Product.name == "Persisted Mahua").first()
    assert found is not None
    assert "mahua" in found.aliases
    s2.close()
    eng2.dispose()
