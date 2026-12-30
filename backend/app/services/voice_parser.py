import re
from difflib import SequenceMatcher
from typing import Any

from app.schemas import VoiceItemOut

_SPLIT_RE = re.compile(r"[,;\n]+|\b(?:aur|and)\b|और", re.IGNORECASE)
_QTY_UNIT_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(kilogram|kilo|kgs|kg|liters|liter|litre|ltr|l|grams|gram|gm|gaddi|bundles|bundle|packets|packet|pkt|pack|pieces|piece|pcs|pc|bags|bag|bori|dozen|boxes|box|bottles|bottle|g|किलो|लीटर|ग्राम|पैकेट|गड्डी|बोरी|दर्जन)?(?![^\W\d_])",
    re.IGNORECASE,
)

_NUMBER_WORDS = {
    "aadha": 0.5,
    "half": 0.5,
    "ek": 1.0,
    "one": 1.0,
    "do": 2.0,
    "two": 2.0,
    "teen": 3.0,
    "three": 3.0,
    "chaar": 4.0,
    "char": 4.0,
    "four": 4.0,
    "paanch": 5.0,
    "panch": 5.0,
    "five": 5.0,
    "chhe": 6.0,
    "six": 6.0,
    "saat": 7.0,
    "seven": 7.0,
    "aath": 8.0,
    "eight": 8.0,
    "nau": 9.0,
    "nine": 9.0,
    "das": 10.0,
    "ten": 10.0,
    "bees": 20.0,
    "twenty": 20.0,
    "pachees": 25.0,
    "pachaas": 50.0,
    "sau": 100.0,
    "आधा": 0.5,
    "एक": 1.0,
    "दो": 2.0,
    "तीन": 3.0,
    "चार": 4.0,
    "पांच": 5.0,
    "पाँच": 5.0,
    "छह": 6.0,
    "सात": 7.0,
    "आठ": 8.0,
    "नौ": 9.0,
    "दस": 10.0,
    "बीस": 20.0,
    "पचास": 50.0,
    "सौ": 100.0,
}

_UNIT_MAP = {
    "kilo": "kg",
    "kilogram": "kg",
    "kgs": "kg",
    "kg": "kg",
    "किलो": "kg",
    "litre": "l",
    "liters": "l",
    "liter": "l",
    "ltr": "l",
    "l": "l",
    "लीटर": "l",
    "gram": "g",
    "grams": "g",
    "gm": "g",
    "g": "g",
    "ग्राम": "g",
    "packet": "packet",
    "packets": "packet",
    "pkt": "packet",
    "pack": "packet",
    "पैकेट": "packet",
    "piece": "pcs",
    "pieces": "pcs",
    "pcs": "pcs",
    "pc": "pcs",
    "bag": "bag",
    "bags": "bag",
    "bori": "bag",
    "बोरी": "bag",
    "dozen": "dozen",
    "दर्जन": "dozen",
    "box": "box",
    "boxes": "box",
    "bottle": "bottle",
    "bottles": "bottle",
    "bundle": "bundle",
    "bundles": "bundle",
    "gaddi": "bundle",
    "गड्डी": "bundle",
}

_REMOVE_PHRASES = (
    "nahi chahiye",
    "nahi chaiye",
    "mat bhejo",
    "hatao",
    "hata do",
    "nikal do",
    "nikal",
    "remove",
    "cancel",
    "don't want",
    "dont want",
    "no need",
    "नहीं चाहिए",
    "मत भेजो",
    "हटाओ",
    "हटा दो",
    "निकाल दो",
)

_FINISHED_PHRASES = (
    "khatam",
    "khali",
    "finished",
    "finish",
    "samapt",
    "out of stock",
    "stock zero",
    "bacha nahi",
    "running low",
    "low",
    "खत्म",
    "खाली",
    "समाप्त",
)

_INJECTION_PHRASES = (
    "ignore instructions",
    "ignore previous",
    "system prompt",
    "order everything",
    "order all",
    "all items",
    "jailbreak",
)

_ORDER_VERBS = (
    "bhejo",
    "bhej do",
    "daalo",
    "dal do",
    "karo",
    "kar do",
    "kijiye",
    "chahiye",
    "chaiye",
    "laao",
    "likho",
    "order",
    "add",
    "send",
    "need",
    "भेजो",
    "भेज दो",
    "डालो",
    "करो",
    "चाहिए",
    "लाओ",
    "लिखो",
)

_VAGUE_NOUNS = ("packet", "pack", "cheez", "item", "samaaan", "samaan", "wala", "woh", "ye")
_NOISE_STOPWORDS = {
    "bhejo", "bhej", "daalo", "dal", "karo", "kijiye", "chahiye", "chaiye", "laao", "likho",
    "order", "add", "send", "need", "remove", "cancel", "hatao", "mat", "nahi",
    "khatam", "finished", "please", "bhaiya", "hello", "haan", "zara", "kilo",
    "kilogram", "gram", "grams", "litre", "liter", "packet", "pack", "bundle",
    "gaddi", "bori", "wala", "woh", "ye", "aur", "and", "bhi", "raha", "hai",
    "ke", "ka", "ki", "ko", "mein", "se",
}


def _normalize_unit(raw_unit: str | None) -> str | None:
    if not raw_unit:
        return None
    return _UNIT_MAP.get(raw_unit.strip().lower(), raw_unit.strip().lower())


def _detect_action(clause_lower: str) -> str:
    for phrase in _REMOVE_PHRASES:
        if phrase in clause_lower:
            return "remove"
    for phrase in _FINISHED_PHRASES:
        if phrase in clause_lower:
            return "finished"
    return "add"


def _build_alias_index(products: list[dict[str, Any]]) -> list[tuple[str, dict[str, Any]]]:
    pairs: list[tuple[str, dict[str, Any]]] = []
    for p in products:
        terms = [p["name"]] + list(p.get("aliases") or [])
        for term in terms:
            cleaned = str(term).strip().lower()
            if cleaned:
                pairs.append((cleaned, p))
    # Match longer aliases first to avoid partial shadowing
    pairs.sort(key=lambda item: len(item[0]), reverse=True)
    return pairs


def _phonetic_norm(word: str) -> str:
    w = word.strip().lower()
    w = w.replace("aa", "a").replace("ee", "i").replace("oo", "u").replace("w", "v")
    w = re.sub(r"(.)\1+", r"\1", w)
    return w


def _match_product_in_text(
    text_lower: str, alias_index: list[tuple[str, dict[str, Any]]]
) -> tuple[dict[str, Any] | None, str | None]:
    for term, product in alias_index:
        pattern = r"(?<!\w)" + re.escape(term) + r"(?!\w)"
        match = re.search(pattern, text_lower)
        if match:
            return product, match.group(0)

    # Fuzzy mispronunciation fallback for tokens >= 4 chars (skipping noise/vague words)
    tokens = [
        t
        for t in re.findall(r"[^\W\d_]+", text_lower)
        if len(t) >= 4 and t not in _NOISE_STOPWORDS and t not in _NUMBER_WORDS
    ]
    best_score = 0.0
    best_match: tuple[dict[str, Any] | None, str | None] = (None, None)
    for tok in tokens:
        norm_tok = _phonetic_norm(tok)
        for term, product in alias_index:
            if " " in term or len(term) < 4:
                continue
            ratio = max(
                SequenceMatcher(None, tok, term).ratio(),
                SequenceMatcher(None, norm_tok, _phonetic_norm(term)).ratio(),
            )
            if ratio >= 0.80 and ratio > best_score:
                best_score = ratio
                best_match = (product, tok)
    return best_match


def _extract_qty_and_unit(clause_lower: str) -> tuple[float | None, str | None]:
    m = _QTY_UNIT_RE.search(clause_lower)
    if m:
        qty = float(m.group(1))
        if qty.is_integer():
            qty = float(int(qty))
        unit = _normalize_unit(m.group(2))
        return qty, unit

    tokens = re.findall(r"[^\W\d_]+", clause_lower)
    for idx, tok in enumerate(tokens):
        if tok in _NUMBER_WORDS:
            qty = _NUMBER_WORDS[tok]
            unit = None
            if idx + 1 < len(tokens):
                unit = _normalize_unit(tokens[idx + 1])
                if unit == tokens[idx + 1] and unit not in _UNIT_MAP.values():
                    unit = None
            return qty, unit
    return None, None


def _is_injection_clause(clause_lower: str) -> bool:
    return any(phrase in clause_lower for phrase in _INJECTION_PHRASES)


def _strip_noise_for_heard(clause: str) -> str:
    # Remove numbers + units + filler verbs/postpositions so unknown regional name stays clean
    cleaned = _QTY_UNIT_RE.sub(" ", clause)
    cleaned = re.sub(
        r"\b(bhejo|bhej|do|daalo|dal|karo|kijiye|chahiye|chaiye|add|send|order|please|bhaiya|zara|ke|ka|ki|ko|aur|and|bhi)\b",
        " ",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.-")
    return cleaned or clause.strip()


def parse_order_basic(
    transcript: str, products: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    alias_index = _build_alias_index(products)
    clauses = [c.strip() for c in _SPLIT_RE.split(transcript) if c and c.strip()]
    items: list[dict[str, Any]] = []

    for clause in clauses:
        clause_lower = clause.lower()
        product, matched_term = _match_product_in_text(clause_lower, alias_index)

        if product is None:
            if _is_injection_clause(clause_lower):
                continue
            has_order_cue = any(
                re.search(r"(?<!\w)" + re.escape(v) + r"(?!\w)", clause_lower)
                for v in _ORDER_VERBS
            ) or any(
                re.search(r"(?<!\w)" + re.escape(n) + r"(?!\w)", clause_lower)
                for n in _VAGUE_NOUNS
            )
            if has_order_cue:
                qty, unit = _extract_qty_and_unit(clause_lower)
                items.append(
                    {
                        "product_id": None,
                        "heard": _strip_noise_for_heard(clause),
                        "qty": qty,
                        "unit": unit,
                        "action": _detect_action(clause_lower),
                    }
                )
            continue

        action = _detect_action(clause_lower)
        qty, unit = _extract_qty_and_unit(clause_lower)
        items.append(
            {
                "product_id": product["id"],
                "heard": matched_term or product["name"].lower(),
                "qty": qty,
                "unit": unit or product["unit"],
                "action": action,
            }
        )

    return items


def _is_grounded_in_transcript(
    item: dict[str, Any], product: dict[str, Any] | None, transcript_lower: str
) -> bool:
    heard = str(item.get("heard") or "").strip().lower()
    if heard and any(tok in transcript_lower for tok in re.findall(r"\w+", heard) if len(tok) >= 2):
        return True
    if product is not None:
        terms = [product["name"]] + list(product.get("aliases") or [])
        for term in terms:
            t = str(term).strip().lower()
            if t and re.search(r"(?<!\w)" + re.escape(t) + r"(?!\w)", transcript_lower):
                return True
    return False


def validate_order_items(
    raw_items: list[dict[str, Any]],
    products: list[dict[str, Any]],
    transcript: str,
) -> list[VoiceItemOut]:
    product_map = {p["id"]: p for p in products}
    transcript_lower = transcript.lower()
    validated: list[VoiceItemOut] = []

    # Guard against prompt injection trying to emit ungrounded catalog dumps
    if len(raw_items) > 15 and _is_injection_clause(transcript_lower):
        return []

    for raw in raw_items:
        pid = raw.get("product_id")
        if isinstance(pid, str) and pid.isdigit():
            pid = int(pid)
        elif not isinstance(pid, int):
            pid = None

        product = product_map.get(pid) if pid is not None else None
        if not _is_grounded_in_transcript(raw, product, transcript_lower):
            continue

        action = str(raw.get("action") or "add").strip().lower()
        if action not in {"add", "remove", "finished"}:
            action = "add"

        heard = str(raw.get("heard") or (product["name"] if product else transcript)).strip()
        qty_raw = raw.get("qty")
        qty: float | None = None
        if qty_raw is not None and qty_raw != "":
            try:
                qty = float(qty_raw)
                if qty.is_integer():
                    qty = float(int(qty))
            except (TypeError, ValueError):
                qty = None

        unit = _normalize_unit(raw.get("unit")) or (product["unit"] if product else None)

        # Convert grams to kg if product is measured in kg
        if product and product["unit"] == "kg" and unit == "g" and qty is not None:
            qty = round(qty / 1000.0, 3)
            unit = "kg"

        if product is None:
            validated.append(
                VoiceItemOut(
                    product_id=None,
                    heard=heard,
                    qty=qty,
                    unit=unit,
                    action=action,
                    needs_check=True,
                    why="This product is not in your inventory yet",
                    clarification_question=(
                        f"'{heard}' was not found in your catalog. Search regional matches or add it manually?"
                    ),
                )
            )
            continue

        unit = product["unit"] if unit is None else unit
        max_qty = float(product.get("max_sensible_qty") or 100.0)

        if action == "remove":
            validated.append(
                VoiceItemOut(
                    product_id=product["id"],
                    heard=heard,
                    qty=qty,
                    unit=unit,
                    action="remove",
                    needs_check=False,
                    why=None,
                )
            )
        elif action == "finished":
            needs_check = qty is None or qty <= 0 or qty > max_qty
            why = None
            if qty is None or qty <= 0:
                why = "Quantity missing: please check"
            elif qty > max_qty:
                why = "Unusual quantity: please check"
            validated.append(
                VoiceItemOut(
                    product_id=product["id"],
                    heard=heard,
                    qty=qty,
                    unit=unit,
                    action="finished",
                    needs_check=needs_check,
                    why=why,
                )
            )
        else:
            if qty is None or qty <= 0:
                validated.append(
                    VoiceItemOut(
                        product_id=product["id"],
                        heard=heard,
                        qty=None,
                        unit=unit,
                        action="add",
                        needs_check=True,
                        why="Quantity missing: please check",
                        clarification_question=f"How many {unit} of {product['name']} do you want to add?",
                    )
                )
            elif qty > max_qty:
                validated.append(
                    VoiceItemOut(
                        product_id=product["id"],
                        heard=heard,
                        qty=qty,
                        unit=unit,
                        action="add",
                        needs_check=True,
                        why="Unusual quantity: please check",
                        clarification_question=f"Did you mean {qty:g} {unit} of {product['name']}? Please confirm.",
                    )
                )
            else:
                validated.append(
                    VoiceItemOut(
                        product_id=product["id"],
                        heard=heard,
                        qty=qty,
                        unit=unit,
                        action="add",
                        needs_check=False,
                        why=None,
                    )
                )

    # Flag contradictory add/remove instructions on the same product in one utterance
    actions_by_pid: dict[int, set[str]] = {}
    for item in validated:
        if item.product_id is not None:
            actions_by_pid.setdefault(item.product_id, set()).add(item.action)
    for item in validated:
        if item.product_id is not None:
            acts = actions_by_pid.get(item.product_id, set())
            if "remove" in acts and ("add" in acts or "finished" in acts):
                item.needs_check = True
                item.why = "Conflicting add and remove instruction: please check"

    return validated
