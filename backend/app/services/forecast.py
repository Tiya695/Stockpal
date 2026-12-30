import math
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models import Invoice, InvoiceLine, Product, VoiceNote
from app.schemas import SuggestionOut


def _format_num(value: float) -> str:
    rounded = round(value, 1)
    if rounded.is_integer():
        return str(int(rounded))
    return f"{rounded:.1f}"


def compute_suggestions_for_shop(
    db: Session,
    shop_id: int,
    as_of_date: date | None = None,
) -> list[SuggestionOut]:
    today = as_of_date or date.today()
    window_start = today - timedelta(days=28)

    rows = (
        db.query(Invoice.invoice_date, InvoiceLine.product_id, InvoiceLine.qty)
        .join(InvoiceLine, InvoiceLine.invoice_id == Invoice.id)
        .filter(Invoice.shop_id == shop_id, Invoice.invoice_date <= today)
        .order_by(Invoice.invoice_date.asc())
        .all()
    )
    if not rows:
        return []

    by_product: dict[int, dict[date, float]] = defaultdict(lambda: defaultdict(float))
    for inv_date, product_id, qty in rows:
        by_product[product_id][inv_date] += float(qty)

    products = {
        p.id: p
        for p in db.query(Product).filter(Product.id.in_(list(by_product.keys()))).all()
    }

    # Check recent "finished" flags from voice notes
    voice_notes = (
        db.query(VoiceNote)
        .filter(VoiceNote.shop_id == shop_id)
        .order_by(VoiceNote.created_at.desc())
        .all()
    )
    finished_dates: dict[int, date] = {}
    for vn in voice_notes:
        vn_date = vn.created_at.date()
        if vn_date > today:
            continue
        for item in vn.items_json or []:
            if item.get("action") == "finished" and item.get("product_id"):
                pid = int(item["product_id"])
                if pid not in finished_dates or vn_date > finished_dates[pid]:
                    finished_dates[pid] = vn_date

    suggestions: list[SuggestionOut] = []
    for product_id, date_qtys in sorted(by_product.items()):
        product = products.get(product_id)
        if product is None:
            continue

        total_4w = sum(
            qty for inv_date, qty in date_qtys.items() if window_start <= inv_date <= today
        )
        if total_4w <= 0:
            continue

        weekly_avg = total_4w / 4.0
        daily_avg = weekly_avg / 7.0

        last_date = max(date_qtys.keys())
        last_delivery_qty = date_qtys[last_date]
        days_since = max(0, (today - last_date).days)

        is_finished = (
            product_id in finished_dates and finished_dates[product_id] >= last_date
        )
        if is_finished:
            stock_left = 0.0
        else:
            stock_left = max(0.0, last_delivery_qty - daily_avg * days_since)

        raw_suggest = weekly_avg * 1.2 - stock_left
        suggest_qty = max(0, math.ceil(raw_suggest))
        if suggest_qty <= 0:
            continue

        avg_str = _format_num(weekly_avg)
        if is_finished:
            reason = f"Marked finished; you usually order {avg_str} {product.unit} a week"
        else:
            reason = f"You usually order {avg_str} {product.unit} a week"

        suggestions.append(
            SuggestionOut(
                product_id=product.id,
                name=product.name,
                qty=suggest_qty,
                unit=product.unit,
                reason=reason,
            )
        )

    return suggestions
