from difflib import SequenceMatcher
from urllib.parse import quote

import httpx
from sqlalchemy.orm import Session

from app.models import Product, ShopInventory
from app.schemas import DiscoveryCandidateOut, ProductDiscoverOut, ProductOut


def accessible_products_filter(db: Session, shop_id: int | None):
    if shop_id is None:
        return Product.created_by_shop_id.is_(None)
    inv_pids = [
        r[0]
        for r in db.query(ShopInventory.product_id)
        .filter(ShopInventory.shop_id == shop_id)
        .all()
    ]
    if inv_pids:
        return (
            (Product.created_by_shop_id.is_(None))
            | (Product.created_by_shop_id == shop_id)
            | (Product.id.in_(inv_pids))
        )
    return (Product.created_by_shop_id.is_(None)) | (Product.created_by_shop_id == shop_id)


def shop_can_use_product(db: Session, shop_id: int, prod: Product | None) -> bool:
    if prod is None:
        return False
    if prod.created_by_shop_id in (None, shop_id):
        return True
    has_inv = (
        db.query(ShopInventory.id)
        .filter(ShopInventory.shop_id == shop_id, ShopInventory.product_id == prod.id)
        .first()
    )
    return has_inv is not None


def _to_product_out(p: Product) -> ProductOut:
    return ProductOut(
        id=p.id,
        name=p.name,
        unit=p.unit,
        aliases=p.aliases or [],
        category=p.category or "staple",
        cost_price=float(p.cost_price) if p.cost_price is not None else None,
        selling_price=float(p.selling_price) if p.selling_price is not None else None,
        is_verified_price=bool(p.is_verified_price),
        moq=float(p.moq or 1.0),
        distributor_stock=float(p.distributor_stock or 500.0),
        lead_time_days=int(p.lead_time_days or 2),
        max_sensible_qty=float(p.max_sensible_qty or 100.0),
    )


def _infer_category_and_unit(description: str) -> tuple[str, str]:
    desc = description.lower()
    if any(k in desc for k in ("flower", "mahua", "madhuca", "herb", "forest", "dried")):
        return "regional_produce", "kg"
    if any(k in desc for k in ("grain", "millet", "cereal", "rice", "wheat", "flour")):
        return "grain", "kg"
    if any(k in desc for k in ("pulse", "lentil", "bean", "dal")):
        return "pulse", "kg"
    if any(k in desc for k in ("leaf", "leaves", "spinach", "vegetable", "green")):
        return "green", "kg"
    if any(k in desc for k in ("oil", "ghee", "milk", "liquid")):
        return "staple", "l"
    return "regional_produce", "kg"


async def _lookup_wikipedia(query: str) -> list[DiscoveryCandidateOut]:
    candidates: list[DiscoveryCandidateOut] = []
    headers = {
        "User-Agent": "StockPal/1.0 (https://github.com/Tiya695/Stockpal; support@stockpal.local)"
    }
    try:
        async with httpx.AsyncClient(timeout=4.0, headers=headers) as client:
            search_url = (
                "https://en.wikipedia.org/w/api.php"
                f"?action=opensearch&search={quote(query)}&limit=3&namespace=0&format=json"
            )
            r = await client.get(search_url)
            if r.status_code != 200:
                return candidates
            data = r.json()
            titles = data[1] if isinstance(data, list) and len(data) > 1 else []
            urls = data[3] if isinstance(data, list) and len(data) > 3 else []

            for idx, title in enumerate(titles[:2]):
                sum_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(title)}"
                sr = await client.get(sum_url)
                extract = ""
                page_url = urls[idx] if idx < len(urls) else None
                if sr.status_code == 200:
                    sdata = sr.json()
                    extract = (sdata.get("extract") or "")[:240]
                    page_url = (
                        sdata.get("content_urls", {}).get("desktop", {}).get("page")
                        or page_url
                    )
                cat, unit = _infer_category_and_unit(f"{title} {extract}")
                candidates.append(
                    DiscoveryCandidateOut(
                        product_id=None,
                        name=title,
                        suggested_category=cat,
                        suggested_unit=unit,
                        description=extract or f"Wikipedia reference for {title}",
                        source="Wikipedia",
                        source_url=page_url,
                        match_type="external_lookup",
                        confidence=0.65,
                    )
                )
    except Exception:
        return []
    return candidates


async def _lookup_openfoodfacts(query: str) -> list[DiscoveryCandidateOut]:
    candidates: list[DiscoveryCandidateOut] = []
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            url = (
                "https://world.openfoodfacts.org/cgi/search.pl"
                f"?search_terms={quote(query)}&search_simple=1&action=process&json=1&page_size=2"
            )
            r = await client.get(url)
            if r.status_code != 200:
                return candidates
            prods = r.json().get("products") or []
            for p in prods[:2]:
                name = (p.get("product_name") or "").strip()
                if not name:
                    continue
                cats = (p.get("categories") or "").strip()
                cat, unit = _infer_category_and_unit(f"{name} {cats}")
                code = p.get("code")
                candidates.append(
                    DiscoveryCandidateOut(
                        product_id=None,
                        name=name,
                        suggested_category=cat,
                        suggested_unit=unit,
                        description=cats[:180] or "OpenFoodFacts catalog match",
                        source="OpenFoodFacts",
                        source_url=f"https://world.openfoodfacts.org/product/{code}" if code else None,
                        match_type="external_lookup",
                        confidence=0.60,
                    )
                )
    except Exception:
        return []
    return candidates


async def discover_product(
    db: Session,
    shop_id: int,
    query: str,
) -> ProductDiscoverOut:
    """
    Deterministic catalog search first (exact -> fuzzy/phonetic), then trusted external
    sources (Wikipedia + OpenFoodFacts). Never invents prices and never auto-saves.
    """
    cleaned = query.strip()
    q_lower = cleaned.lower()

    products = (
        db.query(Product)
        .filter(accessible_products_filter(db, shop_id))
        .order_by(Product.id.asc())
        .all()
    )

    # 1. Exact catalog / alias match
    for p in products:
        terms = [p.name.lower()] + [str(a).strip().lower() for a in (p.aliases or [])]
        if q_lower in terms:
            return ProductDiscoverOut(
                query=cleaned,
                exact_product=_to_product_out(p),
                candidates=[],
                requires_user_confirmation=False,
                message=f"Found '{p.name}' directly in your StockPal catalog.",
            )

    # 2. Fuzzy catalog match (threshold 0.72 — presented to user, never auto-substituted)
    fuzzy: list[DiscoveryCandidateOut] = []
    for p in products:
        terms = [p.name.lower()] + [str(a).strip().lower() for a in (p.aliases or [])]
        best = max(SequenceMatcher(None, q_lower, t).ratio() for t in terms if t)
        if best >= 0.72:
            fuzzy.append(
                DiscoveryCandidateOut(
                    product_id=p.id,
                    name=p.name,
                    suggested_category=p.category,
                    suggested_unit=p.unit,
                    description=f"Similar item in catalog (aliases: {', '.join((p.aliases or [])[:4])})",
                    source="StockPal Catalog",
                    source_url=None,
                    match_type="catalog_fuzzy",
                    confidence=round(best, 2),
                )
            )
    fuzzy.sort(key=lambda c: -c.confidence)
    fuzzy = fuzzy[:3]

    # 3. Trusted external lookup (Wikipedia + OpenFoodFacts, deterministic, no Gemini required)
    ext_wiki = await _lookup_wikipedia(cleaned)
    ext_off = await _lookup_openfoodfacts(cleaned)
    candidates = fuzzy + ext_wiki + ext_off

    if candidates:
        msg = (
            f"'{cleaned}' is not in your inventory yet. Review candidate matches below or add "
            f"'{cleaned}' manually after confirming details."
        )
    else:
        msg = (
            f"'{cleaned}' is not in your inventory yet and no external match was found. "
            "You can add it manually with its name, category, and unit."
        )

    return ProductDiscoverOut(
        query=cleaned,
        exact_product=None,
        candidates=candidates,
        requires_user_confirmation=True,
        message=msg,
    )
