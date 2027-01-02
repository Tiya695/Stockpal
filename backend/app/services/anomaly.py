import math
from collections import defaultdict
from datetime import date

from sqlalchemy.orm import Session

from app.models import DemandAnomaly, Invoice, InvoiceLine, Product
from app.schemas import AnomaliesResponseOut, AnomalyAlertOut
from app.services.forecast import build_weekly_buckets
from app.services.localization import get_product_name_hi
from app.services.stock_health import compute_stock_health_for_shop


def detect_anomalies_for_shop(
    db: Session,
    shop_id: int,
    as_of_date: date | None = None,
    persist_audit: bool = False,
) -> AnomaliesResponseOut:
    today = as_of_date or date.today()
    rows = (
        db.query(Invoice.invoice_date, InvoiceLine.product_id, InvoiceLine.qty)
        .join(InvoiceLine, InvoiceLine.invoice_id == Invoice.id)
        .filter(Invoice.shop_id == shop_id, Invoice.invoice_date <= today)
        .order_by(Invoice.invoice_date.asc())
        .all()
    )

    by_product: dict[int, dict[date, float]] = defaultdict(lambda: defaultdict(float))
    for inv_date, pid, qty in rows:
        by_product[pid][inv_date] += float(qty)

    products = {
        p.id: p
        for p in db.query(Product).filter(Product.id.in_(list(by_product.keys()))).all()
    }
    health = compute_stock_health_for_shop(db, shop_id, as_of_date=today, persist_audit=False)
    health_map = {item.product_id: item for item in health.items}

    alerts: list[AnomalyAlertOut] = []
    for pid, date_qtys in sorted(by_product.items()):
        product = products.get(pid)
        if product is None:
            continue

        _, weekly_values = build_weekly_buckets(date_qtys, today)
        non_zero = [v for v in weekly_values if v > 0]
        if len(non_zero) >= 4:
            baseline = non_zero[:-1]
            latest = non_zero[-1]
            mean = sum(baseline) / len(baseline)
            variance = sum((v - mean) ** 2 for v in baseline) / len(baseline)
            std = math.sqrt(variance)
            z_score = round((latest - mean) / max(0.5, std), 2)
            pct_diff = ((latest - mean) / mean * 100.0) if mean > 1e-6 else 0.0

            if latest > float(product.max_sensible_qty or 100.0):
                alerts.append(
                    AnomalyAlertOut(
                        product_id=pid,
                        product_name=product.name,
                        name_hi=get_product_name_hi(product.name, product.aliases),
                        unit=product.unit,
                        anomaly_type="unusual_quantity",
                        severity="high",
                        z_score=z_score,
                        latest_weekly_qty=round(latest, 2),
                        baseline_weekly_avg=round(mean, 2),
                        reason=(
                            f"Latest order ({latest:g} {product.unit}) exceeds sensible cap "
                            f"({product.max_sensible_qty:g} {product.unit})."
                        ),
                    )
                )
            elif z_score >= 1.75 or pct_diff >= 35.0:
                alerts.append(
                    AnomalyAlertOut(
                        product_id=pid,
                        product_name=product.name,
                        name_hi=get_product_name_hi(product.name, product.aliases),
                        unit=product.unit,
                        anomaly_type="demand_spike",
                        severity="high" if z_score >= 2.5 or pct_diff >= 60.0 else "medium",
                        z_score=z_score,
                        latest_weekly_qty=round(latest, 2),
                        baseline_weekly_avg=round(mean, 2),
                        reason=(
                            f"Recent weekly demand ({latest:g} {product.unit}) is {pct_diff:+.1f}% "
                            f"above baseline ({mean:.1f} {product.unit}, z={z_score:.2f})."
                        ),
                    )
                )
            elif z_score <= -1.75 or pct_diff <= -35.0:
                alerts.append(
                    AnomalyAlertOut(
                        product_id=pid,
                        product_name=product.name,
                        name_hi=get_product_name_hi(product.name, product.aliases),
                        unit=product.unit,
                        anomaly_type="demand_drop",
                        severity="medium",
                        z_score=z_score,
                        latest_weekly_qty=round(latest, 2),
                        baseline_weekly_avg=round(mean, 2),
                        reason=(
                            f"Recent weekly demand ({latest:g} {product.unit}) dropped {pct_diff:.1f}% "
                            f"below baseline ({mean:.1f} {product.unit}, z={z_score:.2f})."
                        ),
                    )
                )

            cv = (std / mean) if mean > 1e-6 else 0.0
            if cv >= 0.45:
                alerts.append(
                    AnomalyAlertOut(
                        product_id=pid,
                        product_name=product.name,
                        name_hi=get_product_name_hi(product.name, product.aliases),
                        unit=product.unit,
                        anomaly_type="inconsistent_consumption",
                        severity="low",
                        z_score=round(cv, 2),
                        latest_weekly_qty=round(latest, 2),
                        baseline_weekly_avg=round(mean, 2),
                        reason=(
                            f"Irregular consumption pattern detected (coefficient of variation "
                            f"{cv:.2f} across {len(non_zero)} weeks)."
                        ),
                    )
                )

        h_item = health_map.get(pid)
        if h_item and h_item.status == "overstocked":
            alerts.append(
                AnomalyAlertOut(
                    product_id=pid,
                    product_name=product.name,
                    name_hi=get_product_name_hi(product.name, product.aliases),
                    unit=product.unit,
                    anomaly_type="potential_overstock",
                    severity="low",
                    z_score=0.0,
                    latest_weekly_qty=round(h_item.current_stock, 2),
                    baseline_weekly_avg=round(h_item.predicted_demand_7d, 2),
                    reason=(
                        f"Estimated {h_item.current_stock:g} {product.unit} on hand "
                        f"(~{h_item.days_until_stockout:.0f} days supply); pause reorders."
                    ),
                )
            )

    severity_rank = {"high": 0, "medium": 1, "low": 2}
    alerts.sort(key=lambda a: (severity_rank[a.severity], -abs(a.z_score)))

    if persist_audit and alerts:
        for al in alerts:
            db.add(
                DemandAnomaly(
                    shop_id=shop_id,
                    product_id=al.product_id,
                    anomaly_type=al.anomaly_type,
                    severity=al.severity,
                    z_score=al.z_score,
                    reason=al.reason,
                )
            )
        db.commit()

    return AnomaliesResponseOut(total_alerts=len(alerts), alerts=alerts)
