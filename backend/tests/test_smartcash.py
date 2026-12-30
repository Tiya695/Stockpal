import pytest

from app.schemas import StockHealthItemOut
from app.services.smartcash import optimise_scenario_items


def _sample_items() -> list[StockHealthItemOut]:
    return [
        StockHealthItemOut(
            product_id=1,
            name="Rice",
            unit="kg",
            category="grain",
            cost_price=56.0,
            selling_price=65.0,
            price_source="catalog_verified",
            moq=5.0,
            distributor_stock=500.0,
            lead_time_days=2,
            current_stock=2.0,
            avg_daily_consumption=3.0,
            demand_std=0.5,
            predicted_demand_3d=9.0,
            predicted_demand_7d=21.0,
            predicted_demand_14d=42.0,
            safety_stock=2.0,
            days_until_stockout=0.7,
            stockout_probability=0.95,
            risk_level="critical",
            status="critical",
            recommended_qty=21,
            confidence="high",
            is_estimate=False,
            reason="Critical rice",
        ),
        StockHealthItemOut(
            product_id=2,
            name="Oil",
            unit="l",
            category="staple",
            cost_price=135.0,
            selling_price=155.0,
            price_source="catalog_verified",
            moq=2.0,
            distributor_stock=300.0,
            lead_time_days=2,
            current_stock=1.0,
            avg_daily_consumption=1.2,
            demand_std=0.3,
            predicted_demand_3d=3.6,
            predicted_demand_7d=8.4,
            predicted_demand_14d=16.8,
            safety_stock=1.0,
            days_until_stockout=0.8,
            stockout_probability=0.90,
            risk_level="critical",
            status="critical",
            recommended_qty=9,
            confidence="high",
            is_estimate=False,
            reason="Critical oil",
        ),
        StockHealthItemOut(
            product_id=3,
            name="Sugar",
            unit="kg",
            category="staple",
            cost_price=42.0,
            selling_price=48.0,
            price_source="catalog_verified",
            moq=5.0,
            distributor_stock=500.0,
            lead_time_days=2,
            current_stock=6.0,
            avg_daily_consumption=1.5,
            demand_std=0.3,
            predicted_demand_3d=4.5,
            predicted_demand_7d=10.5,
            predicted_demand_14d=21.0,
            safety_stock=1.5,
            days_until_stockout=4.0,
            stockout_probability=0.55,
            risk_level="high",
            status="low_stock",
            recommended_qty=6,
            confidence="medium",
            is_estimate=False,
            reason="Low sugar",
        ),
        StockHealthItemOut(
            product_id=4,
            name="Toor Dal",
            unit="kg",
            category="pulse",
            cost_price=132.0,
            selling_price=152.0,
            price_source="catalog_verified",
            moq=2.0,
            distributor_stock=4.0,  # capped distributor stock!
            lead_time_days=2,
            current_stock=4.0,
            avg_daily_consumption=1.0,
            demand_std=0.2,
            predicted_demand_3d=3.0,
            predicted_demand_7d=7.0,
            predicted_demand_14d=14.0,
            safety_stock=1.0,
            days_until_stockout=4.0,
            stockout_probability=0.52,
            risk_level="high",
            status="low_stock",
            recommended_qty=6,
            confidence="medium",
            is_estimate=False,
            reason="Low dal",
        ),
        StockHealthItemOut(
            product_id=5,
            name="Ghee",
            unit="l",
            category="staple",
            cost_price=540.0,
            selling_price=610.0,
            price_source="catalog_verified",
            moq=1.0,
            distributor_stock=0.0,  # out of stock at distributor
            lead_time_days=2,
            current_stock=1.0,
            avg_daily_consumption=0.3,
            demand_std=0.1,
            predicted_demand_3d=0.9,
            predicted_demand_7d=2.1,
            predicted_demand_14d=4.2,
            safety_stock=0.5,
            days_until_stockout=3.3,
            stockout_probability=0.45,
            risk_level="medium",
            status="low_stock",
            recommended_qty=2,
            confidence="low",
            is_estimate=True,
            reason="Low ghee",
        ),
    ]


@pytest.mark.parametrize(
    "budget,scenario",
    [
        (50, "emergency"),
        (150, "emergency"),
        (300, "emergency"),
        (500, "emergency"),
        (1000, "emergency"),
        (1500, "emergency"),
        (3000, "emergency"),
        (50, "balanced"),
        (250, "balanced"),
        (500, "balanced"),
        (750, "balanced"),
        (1000, "balanced"),
        (1500, "balanced"),
        (2000, "balanced"),
        (3000, "balanced"),
        (5000, "balanced"),
        (100, "full"),
        (600, "full"),
        (1200, "full"),
        (2500, "full"),
        (4000, "full"),
        (10000, "full"),
    ],
)
def test_smartcash_22_budget_scenarios_never_exceed_budget(budget, scenario):
    items = _sample_items()
    res1 = optimise_scenario_items(items, budget=budget, scenario=scenario)
    res2 = optimise_scenario_items(items, budget=budget, scenario=scenario)

    # Strict budget safety & determinism
    assert res1.total_cost <= budget
    assert res1.remaining_budget >= 0
    assert res1.remaining_budget == round(budget - res1.total_cost, 2)
    assert res1 == res2  # deterministic

    for sel in res1.selected_items:
        assert sel.qty > 0
        assert sel.line_cost == round(sel.qty * sel.unit_cost, 2)
        src = next(i for i in items if i.product_id == sel.product_id)
        assert sel.qty <= src.distributor_stock
        assert sel.qty <= src.recommended_qty

    # Ghee (0 distributor stock) must never be selected
    assert all(sel.name != "Ghee" for sel in res1.selected_items)
    if scenario in {"balanced", "full"}:
        ghee_excl = [e for e in res1.excluded_items if e.name == "Ghee"]
        assert len(ghee_excl) == 1
        assert "Unavailable" in ghee_excl[0].reason


def test_smartcash_endpoint_validation_and_scenarios(client):
    login = client.post("/auth/login", json={"phone": "9876543210", "password": "demo1234"})
    token = login.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Invalid budget rejected
    bad = client.post("/smartcash/optimise", headers=headers, json={"budget": -100, "scenario": "balanced"})
    assert bad.status_code == 422

    res = client.post(
        "/smartcash/optimise",
        headers=headers,
        json={"budget": 1500, "scenario": "balanced", "include_all_scenarios": True},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["budget"] == 1500
    assert set(body["scenarios"].keys()) == {"emergency", "balanced", "full"}
    for sc in body["scenarios"].values():
        assert sc["total_cost"] <= 1500
        assert sc["remaining_budget"] >= 0
