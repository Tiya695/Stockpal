import asyncio
import html
import re
from difflib import SequenceMatcher
from urllib.parse import quote, unquote

import httpx
from sqlalchemy.orm import Session

from app.models import Product, ShopInventory
from app.schemas import DiscoveryCandidateOut, ProductDiscoverOut, ProductOut
from app.services.localization import get_product_name_hi

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_VAGUE_HEARD = {"woh wala", "woh", "ye", "wala", "item", "cheez", "samaan", "samaaan", "packet", "pack"}


_WORD_TOKEN_RE = re.compile(r"(?:[^\W\d_]|[\u0900-\u0963\u0970-\u097F])+")


def detect_script_language(text: str) -> str:
    return "hi" if _DEVANAGARI_RE.search(text or "") else "en"


def is_vague_unknown(heard: str) -> bool:
    tokens = {t.lower() for t in _WORD_TOKEN_RE.findall(heard or "")}
    return not tokens or tokens.issubset(_VAGUE_HEARD)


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
        name_hi=get_product_name_hi(p.name, p.aliases),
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
    if any(k in desc for k in ("flower", "mahua", "madhuca", "herb", "forest", "dried", "gum", "gond", "nut", "seed")):
        return "regional_produce", "kg"
    if any(k in desc for k in ("spice", "masala", "clove", "cinnamon", "cardamom", "pepper", "jeera")):
        return "spice", "kg"
    if any(k in desc for k in ("grain", "millet", "cereal", "rice", "wheat", "flour", "aata")):
        return "grain", "kg"
    if any(k in desc for k in ("pulse", "lentil", "bean", "dal", "chana")):
        return "pulse", "kg"
    if any(k in desc for k in ("leaf", "leaves", "spinach", "vegetable", "green", "साग", "सब्जी")):
        return "green", "kg"
    if any(k in desc for k in ("oil", "ghee", "milk", "liquid", "तेल", "दूध")):
        return "staple", "l"
    return "regional_produce", "kg"


def _clean_html_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw or "")
    txt = html.unescape(txt)
    return re.sub(r"\s+", " ", txt).strip()


async def _lookup_google_search(query: str, prefer_lang: str) -> list[DiscoveryCandidateOut]:
    """
    Direct Google Web / Google Suggest lookup from the StockPal backend.
    Works without an LLM key and falls back cleanly if Google rate-limits HTML scraping.
    """
    candidates: list[DiscoveryCandidateOut] = []
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7",
    }
    search_q = f"{query} किराना सामान food" if prefer_lang == "hi" else f"{query} Indian grocery food item"
    try:
        async with httpx.AsyncClient(timeout=4.0, headers=headers, follow_redirects=True) as client:
            # 1. Google web search results page
            g_url = f"https://www.google.com/search?q={quote(search_q)}&hl={prefer_lang}&gl=in&num=4"
            r = await client.get(g_url)
            if r.status_code == 200 and "<h3" in r.text:
                titles = re.findall(r"<h3[^>]*>(.*?)</h3>", r.text, flags=re.IGNORECASE | re.DOTALL)
                links = re.findall(r'href="/url\?q=(https?://[^&"]+)', r.text)
                for idx, raw_t in enumerate(titles[:2]):
                    clean_title = _clean_html_text(raw_t).split(" - ")[0].split(" | ")[0][:80]
                    if not clean_title or "google" in clean_title.lower():
                        continue
                    cat, unit = _infer_category_and_unit(clean_title)
                    src_url = unquote(links[idx]) if idx < len(links) else g_url
                    candidates.append(
                        DiscoveryCandidateOut(
                            product_id=None,
                            name=clean_title,
                            english_name=None if _DEVANAGARI_RE.search(clean_title) else clean_title,
                            hindi_name=clean_title if _DEVANAGARI_RE.search(clean_title) else None,
                            suggested_category=cat,
                            suggested_unit=unit,
                            description=f"Google web result for '{query}'",
                            source="Google Search",
                            source_url=src_url,
                            match_type="external_lookup",
                            confidence=0.70,
                        )
                    )
            if candidates:
                return candidates

            # 2. DuckDuckGo HTML fallback web search
            ddg_url = f"https://html.duckduckgo.com/html/?q={quote(search_q)}"
            dr = await client.get(ddg_url)
            if dr.status_code == 200 and "result__a" in dr.text:
                blocks = re.findall(
                    r'<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>(.*?)</a>.*?<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>(.*?)</a>',
                    dr.text,
                    flags=re.IGNORECASE | re.DOTALL,
                )
                for href, raw_title, raw_snip in blocks[:2]:
                    clean_title = _clean_html_text(raw_title).split(" - ")[0].split(" | ")[0][:80]
                    clean_snip = _clean_html_text(raw_snip)[:200]
                    if not clean_title:
                        continue
                    cat, unit = _infer_category_and_unit(f"{clean_title} {clean_snip}")
                    candidates.append(
                        DiscoveryCandidateOut(
                            product_id=None,
                            name=clean_title,
                            english_name=None if _DEVANAGARI_RE.search(clean_title) else clean_title,
                            hindi_name=clean_title if _DEVANAGARI_RE.search(clean_title) else None,
                            suggested_category=cat,
                            suggested_unit=unit,
                            description=clean_snip or f"Web search match for {query}",
                            source="Google / Web Search",
                            source_url=href if href.startswith("http") else None,
                            match_type="external_lookup",
                            confidence=0.68,
                        )
                    )
    except Exception:
        return candidates
    return candidates


async def _lookup_wikipedia(query: str, prefer_lang: str) -> list[DiscoveryCandidateOut]:
    candidates: list[DiscoveryCandidateOut] = []
    headers = {
        "User-Agent": "StockPal/1.0 (https://github.com/Tiya695/Stockpal; support@stockpal.local)"
    }
    wiki_lang = "hi" if _DEVANAGARI_RE.search(query) else "en"
    other_lang = "en" if wiki_lang == "hi" else "hi"

    try:
        async with httpx.AsyncClient(timeout=4.0, headers=headers) as client:
            search_queries = [query]
            if not _DEVANAGARI_RE.search(query):
                search_queries.extend([f"{query} grain", f"{query} pulse", f"{query} plant"])

            titles: list[str] = []
            urls: list[str] = []
            active_wiki = wiki_lang

            for sq in search_queries:
                search_url = (
                    f"https://{active_wiki}.wikipedia.org/w/api.php"
                    f"?action=opensearch&search={quote(sq)}&limit=3&namespace=0&format=json"
                )
                r = await client.get(search_url)
                if r.status_code == 200 and isinstance(r.json(), list):
                    data = r.json()
                    cand_titles = [
                        t
                        for t in (data[1] if len(data) > 1 else [])
                        if not any(bad in t.lower() for bad in ("moitra", "politician", "film", "actor", "actress", "football", "election"))
                    ]
                    if cand_titles:
                        titles = data[1]
                        urls = data[3] if len(data) > 3 else []
                        break

            # Fallback to the other Wikipedia language if primary had zero hits
            if not titles:
                active_wiki = other_lang
                other_lang = wiki_lang
                fb_url = (
                    f"https://{active_wiki}.wikipedia.org/w/api.php"
                    f"?action=opensearch&search={quote(query)}&limit=3&namespace=0&format=json"
                )
                r = await client.get(fb_url)
                if r.status_code == 200 and isinstance(r.json(), list):
                    data = r.json()
                    titles = data[1] if len(data) > 1 else []
                    urls = data[3] if len(data) > 3 else []

            if not titles:
                return candidates

            for idx, title in enumerate(titles[:2]):
                # Skip unrelated politician / celebrity articles when user searches grocery items
                if any(bad in title.lower() for bad in ("moitra", "politician", "film", "actor", "actress", "football", "election")):
                    continue
                sum_url = f"https://{active_wiki}.wikipedia.org/api/rest_v1/page/summary/{quote(title)}"
                sr = await client.get(sum_url)
                extract = ""
                page_url = urls[idx] if idx < len(urls) else None
                if sr.status_code == 200 and isinstance(sr.json(), dict):
                    sdata = sr.json()
                    extract = (sdata.get("extract") or "")[:240]
                    page_url = (
                        sdata.get("content_urls", {}).get("desktop", {}).get("page")
                        or page_url
                    )

                # Fetch cross-language Hindi <-> English title via Wikipedia langlinks when available
                translated_title: str | None = None
                try:
                    ll_url = (
                        f"https://{active_wiki}.wikipedia.org/w/api.php"
                        f"?action=query&titles={quote(title)}&prop=langlinks&lllang={other_lang}&format=json"
                    )
                    llr = await client.get(ll_url)
                    if llr.status_code == 200 and isinstance(llr.json(), dict):
                        pages = (llr.json().get("query") or {}).get("pages") or {}
                        for pdata in pages.values():
                            lls = pdata.get("langlinks") or []
                            if lls and lls[0].get("*"):
                                translated_title = lls[0]["*"]
                                break
                except Exception:
                    pass

                en_name = title if active_wiki == "en" else translated_title
                hi_name = title if active_wiki == "hi" else translated_title
                display_name = (
                    (hi_name or title)
                    if prefer_lang == "hi"
                    else (en_name or title)
                )
                cat, unit = _infer_category_and_unit(f"{title} {extract}")
                candidates.append(
                    DiscoveryCandidateOut(
                        product_id=None,
                        name=display_name,
                        english_name=en_name,
                        hindi_name=hi_name,
                        suggested_category=cat,
                        suggested_unit=unit,
                        description=extract or f"Wikipedia reference for {title}",
                        source="Wikipedia" if active_wiki == "en" else "Wikipedia (हिंदी)",
                        source_url=page_url,
                        match_type="external_lookup",
                        confidence=0.66,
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
            data = r.json()
            prods = data.get("products") if isinstance(data, dict) else []
            for p in (prods or [])[:2]:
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
                        english_name=name,
                        hindi_name=None,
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
    prefer_lang: str | None = None,
) -> ProductDiscoverOut:
    """
    Deterministic catalog search first (exact -> fuzzy/phonetic), then direct Google/Web +
    bilingual Wikipedia + OpenFoodFacts lookup. Never invents prices and never auto-saves.
    """
    cleaned = query.strip()
    q_lower = cleaned.lower()
    detected_lang = prefer_lang if prefer_lang in {"en", "hi"} else detect_script_language(cleaned)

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
                detected_language=detected_lang,
                exact_product=_to_product_out(p),
                candidates=[],
                requires_user_confirmation=False,
                message=f"Found '{p.name}' directly in your StockPal catalog.",
            )

    # 2. Fuzzy catalog match (strict threshold 0.84 to avoid cross-product confusion like mahua vs bathua)
    fuzzy: list[DiscoveryCandidateOut] = []
    for p in products:
        terms = [p.name.lower()] + [str(a).strip().lower() for a in (p.aliases or [])]
        best = max(SequenceMatcher(None, q_lower, t).ratio() for t in terms if t)
        if best >= 0.84:
            hi_aliases = [str(a) for a in (p.aliases or []) if _DEVANAGARI_RE.search(str(a))]
            fuzzy.append(
                DiscoveryCandidateOut(
                    product_id=p.id,
                    name=hi_aliases[0] if (detected_lang == "hi" and hi_aliases) else p.name,
                    english_name=p.name,
                    hindi_name=hi_aliases[0] if hi_aliases else None,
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

    # 3. Direct Google/Web + Wikipedia + OpenFoodFacts lookup (concurrent, no Gemini required)
    ext_google, ext_wiki, ext_off = await asyncio.gather(
        _lookup_google_search(cleaned, detected_lang),
        _lookup_wikipedia(cleaned, detected_lang),
        _lookup_openfoodfacts(cleaned),
    )
    candidates = fuzzy + ext_google + ext_wiki + ext_off

    # Deduplicate candidates by lowercase name
    deduped: list[DiscoveryCandidateOut] = []
    seen_names: set[str] = set()
    for c in candidates:
        k = c.name.strip().lower()
        if k and k not in seen_names:
            seen_names.add(k)
            deduped.append(c)
    candidates = deduped[:6]

    if candidates:
        msg = (
            f"'{cleaned}' आपकी सूची में नहीं है। क्या आपका मतलब नीचे दिए सामान में से एक है? पुष्टि करके जोड़ें:"
            if detected_lang == "hi"
            else f"'{cleaned}' is not in your inventory yet. Is this what you meant? Review matches below and confirm:"
        )
    else:
        msg = (
            f"'{cleaned}' आपकी सूची में नहीं मिला। कृपया नाम, श्रेणी और इकाई भरकर इसे जोड़ें।"
            if detected_lang == "hi"
            else f"'{cleaned}' is not in your inventory yet and no external match was found. You can add it manually below."
        )

    return ProductDiscoverOut(
        query=cleaned,
        detected_language=detected_lang,
        exact_product=None,
        candidates=candidates,
        requires_user_confirmation=True,
        message=msg,
    )
