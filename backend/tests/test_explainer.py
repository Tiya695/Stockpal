import httpx

from app.services.explainer import validate_grounded_explanation


def _shop_token(client) -> str:
    res = client.post("/auth/login", json={"phone": "9876543210", "password": "demo1234"})
    assert res.status_code == 200
    return res.json()["token"]


def test_grounding_validator_rejects_hallucinated_numbers():
    facts = {
        "product": "Rice",
        "current_stock": 4.0,
        "recommended_qty": 18,
        "trend_pct": 22.0,
        "stockout_risk_pct": 78,
    }
    assert validate_grounded_explanation(
        "Rice demand rose 22% with 4 kg left; order 18 kg.", facts
    ) is True
    assert validate_grounded_explanation(
        "Rice demand rose 95% with 500 kg left; order 18 kg.", facts
    ) is False


def test_insights_explain_deterministic_languages(client):
    token = _shop_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    for lang in ("en", "hinglish", "hi"):
        res = client.post("/insights/explain", headers=headers, json={"language": lang})
        assert res.status_code == 200
        body = res.json()
        assert body["mode"] == "deterministic"
        assert body["language"] == lang
        assert len(body["insights"]) >= 1
        first = body["insights"][0]
        assert first["why_recommended"]
        assert first["consequence_if_skipped"]
        assert first["confidence"] in {"high", "medium", "low"}


def test_insights_explain_rejects_ungrounded_llm_and_falls_back(client, test_settings, monkeypatch):
    test_settings.llm_api_key = "fake-gemini-key"
    token = _shop_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    products = client.get("/products", headers=headers).json()
    rice_id = next(p["id"] for p in products if p["name"] == "Rice")

    # Mock LLM hallucinating an ungrounded number "9999"
    async def fake_post(self, url, **kwargs):
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {"text": "Order 9999 kg Rice immediately due to 99% spike!"}
                            ]
                        }
                    }
                ]
            },
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    res = client.post(
        "/insights/explain",
        headers=headers,
        json={"product_id": rice_id, "language": "en"},
    )
    assert res.status_code == 200
    body = res.json()
    # Must fall back to deterministic because 9999 and 99 are ungrounded
    assert body["mode"] == "deterministic"
    assert "9999" not in body["insights"][0]["explanation"]
