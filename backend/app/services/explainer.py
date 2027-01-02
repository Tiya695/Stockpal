import json
import re
from datetime import date

from sqlalchemy.orm import Session

from app.ai_client import _post_with_retry
from app.config import Settings
from app.models import Product
from app.schemas import InsightExplainOut, ProductInsightOut, StockHealthItemOut
from app.services.forecast import compute_product_forecast
from app.services.localization import get_product_name_hi, get_unit_hi
from app.services.stock_health import compute_stock_health_for_shop

_NUM_RE = re.compile(r"\d+(?:\.\d+)?")


def _extract_allowed_numbers(facts: dict) -> list[float]:
    allowed: list[float] = []
    for val in facts.values():
        if isinstance(val, (int, float)):
            allowed.append(abs(float(val)))
        elif isinstance(val, str):
            for match in _NUM_RE.findall(val):
                allowed.append(float(match))
    # Common phrasing integers like 1, 2, 3, 7, 14 days
    allowed.extend([1.0, 2.0, 3.0, 7.0, 14.0])
    return allowed


def validate_grounded_explanation(text: str, facts: dict) -> bool:
    """Reject LLM text if it introduces any number not grounded in the provided facts."""
    if not text or not text.strip():
        return False
    allowed = _extract_allowed_numbers(facts)
    for raw_num in _NUM_RE.findall(text):
        num = float(raw_num)
        if not any(abs(num - ref) <= 0.5 for ref in allowed):
            return False
    return True


def _build_deterministic_insight(
    item: StockHealthItemOut,
    trend_pct: float,
    trend_direction: str,
    data_points: int,
    language: str,
) -> ProductInsightOut:
    days_str = (
        f"{item.days_until_stockout:.1f}"
        if item.days_until_stockout is not None
        else "unknown"
    )
    risk_pct = int(round((item.stockout_probability or 0.0) * 100))

    if trend_direction == "increasing":
        trend_phrase = f"increasing ({trend_pct:+.1f}% vs prior weeks)"
    elif trend_direction == "decreasing":
        trend_phrase = f"decreasing ({trend_pct:+.1f}% vs prior weeks)"
    elif trend_direction == "stable":
        trend_phrase = f"stable ({trend_pct:+.1f}%)"
    else:
        trend_phrase = "insufficient historical weeks for trend"

    why = (
        f"Recommended {item.recommended_qty} {item.unit} because estimated stock is "
        f"{item.current_stock:.1f} {item.unit} against 7-day predicted demand of "
        f"{item.predicted_demand_7d:.1f} {item.unit} plus safety stock {item.safety_stock:.1f} {item.unit}."
    )
    basis = (
        f"Based on {data_points} week(s) of synthetic invoice deliveries averaging "
        f"{item.avg_daily_consumption:.1f} {item.unit}/day."
    )
    consequence = (
        f"Without reordering, {item.name} may run out in ~{days_str} days "
        f"({risk_pct}% stockout risk over {item.lead_time_days} day lead time)."
        if item.days_until_stockout is not None
        else f"Without reordering, {item.name} stock buffer remains uncertain."
    )

    if language == "hinglish":
        explanation = (
            f"{item.name} ki demand {trend_phrase} hai. Abhi lagbhag {item.current_stock:.1f} {item.unit} "
            f"stock bacha hai jo ~{days_str} din chalega. {item.recommended_qty} {item.unit} order karne ki salah hai."
        )
    elif language == "hi":
        hi_name = item.name_hi or get_product_name_hi(item.name)
        hi_unit = get_unit_hi(item.unit)
        explanation = (
            f"{hi_name} की मांग {trend_pct:+.1f}% है। अनुमानित स्टॉक {item.current_stock:.1f} {hi_unit} है "
            f"जो लगभग {days_str} दिन चलेगा। {item.recommended_qty} {hi_unit} मंगवाने की सलाह है।"
        )
    else:
        explanation = (
            f"{item.name} demand is {trend_phrase}. Estimated stock of {item.current_stock:.1f} {item.unit} "
            f"may last ~{days_str} days ({risk_pct}% stockout risk). Consider ordering {item.recommended_qty} {item.unit}."
        )

    facts = {
        "product": item.name,
        "unit": item.unit,
        "current_stock": item.current_stock,
        "avg_daily_consumption": item.avg_daily_consumption,
        "predicted_demand_7d": item.predicted_demand_7d,
        "safety_stock": item.safety_stock,
        "days_until_stockout": item.days_until_stockout,
        "stockout_risk_pct": risk_pct,
        "recommended_qty": item.recommended_qty,
        "trend_pct": trend_pct,
        "data_points_weeks": data_points,
        "lead_time_days": item.lead_time_days,
    }

    return ProductInsightOut(
        product_id=item.product_id,
        product_name=item.name,
        name_hi=item.name_hi or get_product_name_hi(item.name),
        unit=item.unit,
        why_recommended=why,
        historical_basis=basis,
        consequence_if_skipped=consequence,
        demand_trend=trend_phrase,
        trend_pct=trend_pct,
        confidence=item.confidence,
        missing_info=item.missing_info,
        mode="deterministic",
        explanation=explanation,
        facts=facts,
    )


async def _llm_render_insight(
    base: ProductInsightOut, language: str, settings: Settings
) -> str | None:
    if not settings.llm_api_key:
        return None

    lang_label = {
        "en": "simple English",
        "hinglish": "simple Hinglish (Hindi in Latin script)",
        "hi": "simple Hindi (Devanagari)",
    }[language]

    prompt = (
        f"Write a concise 2-sentence explanation in {lang_label} for a kirana shopkeeper "
        "using ONLY the exact numbers in this JSON. Do NOT invent any new numbers, prices, "
        "or percentages.\n"
        f"Facts: {json.dumps(base.facts, ensure_ascii=False)}\n"
        f"Confidence: {base.confidence}\n"
        f"Missing info: {json.dumps(base.missing_info)}"
    )
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.llm_model}:generateContent?key={settings.llm_api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1},
    }
    try:
        resp = await _post_with_retry(url, json_body=payload, timeout_seconds=12.0)
        if resp.status_code != 200:
            return None
        text = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
        if validate_grounded_explanation(text, base.facts):
            return text
        return None
    except Exception:
        return None


async def explain_shop_recommendations(
    db: Session,
    shop_id: int,
    settings: Settings,
    product_id: int | None = None,
    language: str = "en",
    as_of_date: date | None = None,
) -> InsightExplainOut:
    health = compute_stock_health_for_shop(db, shop_id, as_of_date=as_of_date, persist_audit=False)
    candidates = health.items
    if product_id is not None:
        candidates = [i for i in candidates if i.product_id == product_id]
    else:
        urgent = [i for i in candidates if i.recommended_qty > 0]
        candidates = urgent[:6] if urgent else candidates[:6]

    products_map = {
        p.id: p
        for p in db.query(Product).filter(Product.id.in_([c.product_id for c in candidates])).all()
    }

    insights: list[ProductInsightOut] = []
    any_ai = False

    for item in candidates:
        prod = products_map.get(item.product_id)
        forecast = compute_product_forecast(db, shop_id, prod, as_of_date=as_of_date) if prod else None
        trend_pct = forecast.trend_pct if forecast else 0.0
        trend_dir = forecast.trend_direction if forecast else "insufficient_data"
        data_points = forecast.data_points if forecast else 0

        base = _build_deterministic_insight(item, trend_pct, trend_dir, data_points, language)
        llm_text = await _llm_render_insight(base, language, settings)
        if llm_text:
            base.explanation = llm_text
            base.mode = "ai"
            any_ai = True
        insights.append(base)

    return InsightExplainOut(
        mode="ai" if any_ai else "deterministic",
        language=language,
        insights=insights,
    )
