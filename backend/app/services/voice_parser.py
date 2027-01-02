import re
from difflib import SequenceMatcher
from typing import Any

from app.schemas import VoiceItemOut

_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

_WORD_TOKEN_RE = re.compile(r"(?:[^\W\d_]|[\u0900-\u0963\u0970-\u097F])+")
_ALNUM_TOKEN_RE = re.compile(r"(?:[^\W\d_]|[\u0900-\u0963\u0970-\u097F])+|\d+(?:\.\d+)?")
_WB_LEFT = r"(?<![\w\u0900-\u0963\u0970-\u097F])"
_WB_RIGHT = r"(?![\w\u0900-\u0963\u0970-\u097F])"

_SPLIT_RE = re.compile(
    r"[,;\n।|]+|(?<!\d)\.(?!\d)|\b(?:aur|and|tatha|evam|phir|saath mein)\b|और|तथा|एवं|फिर",
    re.IGNORECASE,
)
_QTY_UNIT_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(kilogram|kilo|kgs|kg|liters|liter|litre|ltr|l|grams|gram|gm|gaddi|bundles|bundle|packets|packet|pkt|pack|pudiya|thaili|pieces|piece|pcs|pc|nag|bags|bag|bori|bora|dozen|darjan|boxes|box|dabba|peti|bottles|bottle|botal|pao|paav|g|kilograms|किलोग्राम|किग्रा|किलो|लीटर|लिटर|ग्राम|पैकेट|पुड़िया|थैली|गड्डी|बोरी|बोरा|दर्जन|पीस|नग|डिब्बा|डब्बा|पेटी|बोतल)?(?![\w\u0900-\u0963\u0970-\u097F])",
    re.IGNORECASE,
)

_NUMBER_WORDS = {
    "pao": 0.25,
    "paav": 0.25,
    "pav": 0.25,
    "quarter": 0.25,
    "aadha": 0.5,
    "adha": 0.5,
    "half": 0.5,
    "ek": 1.0,
    "one": 1.0,
    "sava": 1.25,
    "dedh": 1.5,
    "do": 2.0,
    "two": 2.0,
    "dhai": 2.5,
    "teen": 3.0,
    "three": 3.0,
    "chaar": 4.0,
    "char": 4.0,
    "four": 4.0,
    "paanch": 5.0,
    "panch": 5.0,
    "five": 5.0,
    "chhe": 6.0,
    "cheh": 6.0,
    "six": 6.0,
    "saat": 7.0,
    "sat": 7.0,
    "seven": 7.0,
    "aath": 8.0,
    "ath": 8.0,
    "eight": 8.0,
    "nau": 9.0,
    "nine": 9.0,
    "das": 10.0,
    "ten": 10.0,
    "gyarah": 11.0,
    "barah": 12.0,
    "pandrah": 15.0,
    "bees": 20.0,
    "twenty": 20.0,
    "pachees": 25.0,
    "tees": 30.0,
    "chalis": 40.0,
    "pachaas": 50.0,
    "sau": 100.0,
    "पाव": 0.25,
    "आधा": 0.5,
    "आधी": 0.5,
    "एक": 1.0,
    "सवा": 1.25,
    "डेढ़": 1.5,
    "दो": 2.0,
    "ढाई": 2.5,
    "तीन": 3.0,
    "चार": 4.0,
    "पांच": 5.0,
    "पाँच": 5.0,
    "छह": 6.0,
    "सात": 7.0,
    "आठ": 8.0,
    "नौ": 9.0,
    "दस": 10.0,
    "ग्यारह": 11.0,
    "बारह": 12.0,
    "पंद्रह": 15.0,
    "बीस": 20.0,
    "पच्चीस": 25.0,
    "तीस": 30.0,
    "पचास": 50.0,
    "सौ": 100.0,
}

_UNIT_MAP = {
    "kilo": "kg",
    "kilogram": "kg",
    "kilograms": "kg",
    "kgs": "kg",
    "kg": "kg",
    "किलो": "kg",
    "किलोग्राम": "kg",
    "किग्रा": "kg",
    "litre": "l",
    "liters": "l",
    "liter": "l",
    "ltr": "l",
    "l": "l",
    "लीटर": "l",
    "लिटर": "l",
    "gram": "g",
    "grams": "g",
    "gm": "g",
    "g": "g",
    "ग्राम": "g",
    "packet": "packet",
    "packets": "packet",
    "pkt": "packet",
    "pack": "packet",
    "pudiya": "packet",
    "thaili": "packet",
    "पैकेट": "packet",
    "पुड़िया": "packet",
    "थैली": "packet",
    "piece": "pcs",
    "pieces": "pcs",
    "pcs": "pcs",
    "pc": "pcs",
    "nag": "pcs",
    "पीस": "pcs",
    "नग": "pcs",
    "bag": "bag",
    "bags": "bag",
    "bori": "bag",
    "bora": "bag",
    "बोरी": "bag",
    "बोरा": "bag",
    "dozen": "dozen",
    "darjan": "dozen",
    "दर्जन": "dozen",
    "box": "box",
    "boxes": "box",
    "dabba": "box",
    "peti": "box",
    "डिब्बा": "box",
    "डब्बा": "box",
    "पेटी": "box",
    "bottle": "bottle",
    "bottles": "bottle",
    "botal": "bottle",
    "बोतल": "bottle",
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
    "खत्म",
    "खाली",
    "समाप्त",
    "बचा नहीं",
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
    "bhejwa do",
    "daalo",
    "dal do",
    "karo",
    "kar do",
    "kijiye",
    "chahiye",
    "chaiye",
    "mangwana",
    "manga do",
    "mangao",
    "de do",
    "dijiye",
    "lena",
    "laao",
    "lao",
    "likho",
    "rakh do",
    "order",
    "add",
    "send",
    "need",
    "want",
    "भेजो",
    "भेज दो",
    "मंगाना",
    "मंगवाना",
    "मंगाओ",
    "डालो",
    "जोड़ो",
    "करो",
    "कर दो",
    "चाहिए",
    "दे दो",
    "दीजिए",
    "लाओ",
    "लिखो",
    "रख दो",
)

_VAGUE_NOUNS = ("packet", "pack", "cheez", "item", "samaaan", "samaan", "wala", "woh", "ye", "वो", "वाला", "सामान", "चीज")
_CONNECTORS = {"ka", "ke", "ki", "kaa", "kee", "wali", "wale", "wala", "का", "के", "की", "वाली", "वाले", "वाला"}

_NOISE_STOPWORDS = {
    "bhejo", "bhej", "bhejwa", "daalo", "dal", "karo", "kijiye", "chahiye", "chaiye",
    "laao", "lao", "likho", "mangwana", "mangao", "manga", "lena", "rakh", "order",
    "add", "send", "need", "want", "remove", "cancel", "hatao", "mat", "nahi",
    "khatam", "finished", "please", "bhaiya", "hello", "haan", "han", "zara", "thoda",
    "kilo", "kilogram", "gram", "grams", "litre", "liter", "packet", "pack", "bundle",
    "gaddi", "bori", "bora", "wala", "wali", "wale", "woh", "ye", "aur", "and", "bhi",
    "raha", "rahi", "hai", "hain", "tha", "ke", "ka", "ki", "ko", "mein", "se", "do",
    "चाहिए", "भेजो", "भेज", "दो", "डालो", "जोड़ो", "करो", "कीजिए", "दीजिए", "लाओ",
    "मंगाओ", "लिखो", "नहीं", "मत", "हटाओ", "भैया", "जी", "ज़रा", "जरा", "और", "भी",
    "के", "का", "की", "को", "में", "से", "रहा", "है", "हैं", "हो", "गया", "गई",
}

# Built-in day-to-day regional Hindi & Hinglish kirana NLP synonyms keyed by canonical English product name
_EXTRA_COLLOQUIAL_ALIASES: dict[str, list[str]] = {
    "tea": ["chai patti", "chai ki patti", "chay patti", "chay ki patti", "chay", "chai", "चाय पत्ती", "चाय की पत्ती", "चायपत्ती", "चाय"],
    "sugar": ["cheeni", "chini", "shakkar", "shakar", "bura", "चीनी", "शक्कर", "शकर", "बूरा"],
    "oil": ["tel", "khane ka tel", "sarson tel", "sarso tel", "sarson ka tel", "sarso ka tel", "refined oil", "mitha tel", "तेल", "सरसों का तेल", "सरसों तेल", "मीठा तेल"],
    "ghee": ["ghee", "desi ghee", "asli ghee", "देसी घी", "घी"],
    "rice": ["chawal", "chavl", "chaval", "basmati", "basmati chawal", "chaawal", "चावल", "बासमती चावल"],
    "wheat flour": ["atta", "aata", "gehu atta", "gehu ka atta", "gehun ka atta", "chakki atta", "गेहूं का आटा", "आटा"],
    "wheat": ["gehu", "gehun", "gehoo", "गेहूं", "गेहूँ"],
    "salt": ["namak", "namk", "sada namak", "sendha namak", "नमक"],
    "toor dal": ["toor dal", "tuvar dal", "tuar dal", "tuar ki dal", "tuar", "arhar dal", "arhar ki dal", "toor ki dal", "अरहर दाल", "अरहर की दाल", "तूर की दाल", "तूर दाल", "तुअर दाल", "तुअर", "दाल"],
    "moong dal": ["moong dal", "moong ki dal", "mung dal", "hari moong", "मूंग की दाल", "मूंग दाल"],
    "masoor dal": ["masoor dal", "masoor ki dal", "lal dal", "मसूर की दाल", "मसूर दाल"],
    "chana dal": ["chana dal", "chane ki dal", "चना दाल", "चने की दाल"],
    "urad dal": ["urad dal", "urad ki dal", "udad dal", "kali dal", "उड़द की दाल", "उड़द दाल"],
    "milk": ["doodh", "dudh", "milk", "गाय का दूध", "दूध"],
    "potato": ["aloo", "alu", "aaloo", "batata", "आलू"],
    "onion": ["pyaz", "pyaaz", "piyaz", "kanda", "प्याज", "प्याज़", "कांदा"],
    "tomato": ["tamatar", "tamaatar", "टमाटर"],
    "green chilli": ["hari mirch", "mirchi", "hari mirchi", "हरी मिर्च", "मिर्ची", "मिर्च"],
    "coriander leaves": ["dhaniya", "hara dhaniya", "dhaniya patta", "dhaniya patti", "dhniya", "kothmir", "हरा धनिया", "धनिया पत्ती", "धनिया"],
    "spinach": ["palak", "palak saag", "पालक"],
    "fenugreek leaves": ["methi", "methi patta", "kasuri methi", "मेथी"],
    "mint leaves": ["pudina", "podina", "पुदीना"],
    "turmeric": ["haldi", "haldi powder", "हल्दी"],
    "cumin": ["jeera", "zeera", "jira", "जीरा"],
    "jaggery": ["gud", "gur", "गुड़"],
    "cauliflower": ["gobhi", "phool gobhi", "ful gobhi", "फूल गोभी", "गोभी"],
    "cabbage": ["patta gobhi", "band gobhi", "पत्ता गोभी", "बंद गोभी"],
    "okra": ["bhindi", "bhendi", "भिंडी"],
    "green peas": ["matar", "hara matar", "मटर"],
    "biscuits": ["biscuit", "biskit", "parle", "parle g", "बिस्कुट", "बिस्किट"],
    "soap": ["sabun", "nahane ka sabun", "kapde ka sabun", "साबुन"],
}


_COMPOUND_SAU_MAP = {
    "ek": 100, "one": 100, "एक": 100,
    "dedh": 150, "डेढ़": 150,
    "do": 200, "two": 200, "दो": 200,
    "dhai": 250, "ढाई": 250,
    "teen": 300, "three": 300, "तीन": 300,
    "chaar": 400, "char": 400, "four": 400, "चार": 400,
    "paanch": 500, "panch": 500, "five": 500, "पांच": 500, "पाँच": 500,
    "chhe": 600, "cheh": 600, "six": 600, "छह": 600,
    "saat": 700, "sat": 700, "seven": 700, "सात": 700,
    "aath": 800, "ath": 800, "eight": 800, "आठ": 800,
    "nau": 900, "nine": 900, "नौ": 900,
}

_SAU_PATTERN = re.compile(
    r"(?<!\w)(" + "|".join(re.escape(k) for k in _COMPOUND_SAU_MAP) + r")\s+(?:sau|सौ)(?!\w)",
    re.IGNORECASE,
)


def detect_script_language(text: str) -> str:
    return "hi" if _DEVANAGARI_RE.search(text or "") else "en"


def normalize_digits_and_text(text: str) -> str:
    cleaned = (text or "").translate(_DEVANAGARI_DIGITS)
    return _SAU_PATTERN.sub(lambda m: str(_COMPOUND_SAU_MAP[m.group(1).lower()]), cleaned)


def _strip_connectors(phrase: str) -> str:
    toks = [t for t in _WORD_TOKEN_RE.findall(phrase.lower()) if t not in _CONNECTORS]
    return " ".join(toks)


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


def _build_alias_index(products: list[dict[str, Any]]) -> list[tuple[str, str, dict[str, Any]]]:
    pairs: list[tuple[str, str, dict[str, Any]]] = []
    for p in products:
        terms = [p["name"]] + list(p.get("aliases") or [])
        extra = _EXTRA_COLLOQUIAL_ALIASES.get(str(p["name"]).strip().lower(), [])
        terms.extend(extra)

        seen_terms: set[str] = set()
        for term in terms:
            cleaned = str(term).strip().lower()
            if not cleaned or cleaned in seen_terms:
                continue
            seen_terms.add(cleaned)
            pairs.append((cleaned, _strip_connectors(cleaned), p))
    # Match longer phrases first so "wheat flour" / "chai ki patti" win over short fragments
    pairs.sort(key=lambda item: len(item[0]), reverse=True)
    return pairs


def _phonetic_norm(word: str) -> str:
    w = word.strip().lower()
    w = (
        w.replace("aa", "a")
        .replace("ee", "i")
        .replace("oo", "u")
        .replace("ph", "f")
        .replace("bh", "b")
        .replace("kh", "k")
        .replace("th", "t")
        .replace("dh", "d")
        .replace("sh", "s")
        .replace("w", "v")
        .replace("z", "j")
        .replace("y", "i")
    )
    w = re.sub(r"(.)\1+", r"\1", w)
    return w


def _match_product_in_text(
    text_lower: str, alias_index: list[tuple[str, str, dict[str, Any]]]
) -> tuple[dict[str, Any] | None, str | None]:
    # 1. Exact phrase / word-boundary match
    for term, _, product in alias_index:
        pattern = _WB_LEFT + re.escape(term) + _WB_RIGHT
        match = re.search(pattern, text_lower)
        if match:
            return product, match.group(0)

    # 2. Connector-normalized match (handles "chai ki patti", "gehu ka atta", "sarso ka tel", "चाय की पत्ती")
    collapsed_clause = _strip_connectors(text_lower)
    for _, collapsed_term, product in alias_index:
        if collapsed_term and re.search(_WB_LEFT + re.escape(collapsed_term) + _WB_RIGHT, collapsed_clause):
            return product, collapsed_term

    # 3. Fuzzy / phonetic matching across single words & consecutive word pairs (bigrams)
    raw_tokens = [
        t
        for t in _WORD_TOKEN_RE.findall(text_lower)
        if len(t) >= 3 and t not in _NOISE_STOPWORDS and t not in _NUMBER_WORDS
    ]
    candidates: list[str] = list(raw_tokens)
    for i in range(len(raw_tokens) - 1):
        candidates.append(f"{raw_tokens[i]} {raw_tokens[i + 1]}")

    best_score = 0.0
    best_match: tuple[dict[str, Any] | None, str | None] = (None, None)
    for cand in candidates:
        if len(cand) < 4:
            continue
        norm_cand = _phonetic_norm(cand)
        for term, collapsed_term, product in alias_index:
            target = collapsed_term or term
            if len(target) < 4:
                continue
            if (" " in cand) != (" " in target):
                continue
            norm_target = _phonetic_norm(target)
            # Avoid false positives like "mahua" matching "bathua" when short & distinct initials
            if " " not in cand and len(cand) <= 6 and cand[0] != target[0] and norm_cand[0] != norm_target[0]:
                continue
            ratio = max(
                SequenceMatcher(None, cand, target).ratio(),
                SequenceMatcher(None, norm_cand, norm_target).ratio(),
            )
            threshold = 0.84 if " " in target else 0.86
            if ratio >= threshold and ratio > best_score:
                best_score = ratio
                best_match = (product, cand)
    return best_match


def _extract_qty_and_unit(clause_lower: str) -> tuple[float | None, str | None]:
    # Handle "sadhe teen / साढ़े तीन" -> N + 0.5
    tokens = _ALNUM_TOKEN_RE.findall(clause_lower)
    for idx, tok in enumerate(tokens[:-1]):
        if tok in {"sadhe", "saadhe", "साढ़े", "साढे"}:
            nxt = tokens[idx + 1]
            base = float(nxt) if re.fullmatch(r"\d+(?:\.\d+)?", nxt) else _NUMBER_WORDS.get(nxt)
            if base is not None:
                unit = _normalize_unit(tokens[idx + 2]) if idx + 2 < len(tokens) else None
                if unit == (tokens[idx + 2] if idx + 2 < len(tokens) else None) and unit not in _UNIT_MAP.values():
                    unit = None
                return base + 0.5, unit

    m = _QTY_UNIT_RE.search(clause_lower)
    if m:
        qty = float(m.group(1))
        if qty.is_integer():
            qty = float(int(qty))
        unit = _normalize_unit(m.group(2))
        return qty, unit

    word_tokens = _WORD_TOKEN_RE.findall(clause_lower)
    for idx, tok in enumerate(word_tokens):
        if tok in _NUMBER_WORDS:
            qty = _NUMBER_WORDS[tok]
            unit = None
            if idx + 1 < len(word_tokens):
                unit = _normalize_unit(word_tokens[idx + 1])
                if unit == word_tokens[idx + 1] and unit not in _UNIT_MAP.values():
                    unit = None
            return qty, unit

    # Handle standalone unit like "Kilo chana dal" where the number was omitted
    for tok in word_tokens:
        if tok in _UNIT_MAP:
            return None, _UNIT_MAP[tok]
    return None, None


def _is_injection_clause(clause_lower: str) -> bool:
    return any(phrase in clause_lower for phrase in _INJECTION_PHRASES)


def _strip_noise_for_heard(clause: str) -> str:
    cleaned = normalize_digits_and_text(clause)
    cleaned = _QTY_UNIT_RE.sub(" ", cleaned)
    tokens = _WORD_TOKEN_RE.findall(cleaned)
    kept = [
        t
        for t in tokens
        if t.lower() not in _NOISE_STOPWORDS and t.lower() not in _NUMBER_WORDS
    ]
    result = " ".join(kept).strip()
    return result or re.sub(r"\s+", " ", cleaned).strip(" ,.-")


_MULTI_ITEM_QTY_SPAN_RE = re.compile(
    _WB_LEFT + r"(?:\d+(?:\.\d+)?|" + "|".join(re.escape(k) for k in sorted(_NUMBER_WORDS.keys(), key=len, reverse=True)) + r")\s+(?:kilograms?|kilos?|kgs?|kg|liters?|litres?|ltr|grams?|gms?|packet|packets|pkt|pack|gaddi|bundles?|bags?|bori|bora|dozen|darjan|box|boxes|bottles?|pao|paav|किलो|किलोग्राम|किग्रा|लीटर|लिटर|ग्राम|पैकेट|गड्डी|बोरी|बोरा|दर्जन|पीस|डिब्बा|बोतल)" + _WB_RIGHT,
    re.IGNORECASE,
)


def _split_clauses(normalized: str) -> list[str]:
    base_clauses = [c.strip() for c in _SPLIT_RE.split(normalized) if c and c.strip()]
    out: list[str] = []
    for cl in base_clauses:
        spans = list(_MULTI_ITEM_QTY_SPAN_RE.finditer(cl))
        if len(spans) <= 1:
            out.append(cl)
        else:
            prev = 0
            for idx, m in enumerate(spans):
                if idx == 0:
                    continue
                part = cl[prev:m.start()].strip()
                if part:
                    out.append(part)
                prev = m.start()
            tail = cl[prev:].strip()
            if tail:
                out.append(tail)
    return out


def parse_order_basic(
    transcript: str, products: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    normalized = normalize_digits_and_text(transcript)
    alias_index = _build_alias_index(products)
    clauses = _split_clauses(normalized)
    items: list[dict[str, Any]] = []

    for clause in clauses:
        clause_lower = clause.lower()
        product, matched_term = _match_product_in_text(clause_lower, alias_index)

        if product is None:
            if _is_injection_clause(clause_lower):
                continue
            qty, unit = _extract_qty_and_unit(clause_lower)
            has_order_cue = (
                qty is not None
                or unit is not None
                or any(
                    re.search(_WB_LEFT + re.escape(v) + _WB_RIGHT, clause_lower)
                    for v in _ORDER_VERBS
                )
                or any(
                    re.search(_WB_LEFT + re.escape(n) + _WB_RIGHT, clause_lower)
                    for n in _VAGUE_NOUNS
                )
            )
            if has_order_cue:
                heard_clean = _strip_noise_for_heard(clause)
                items.append(
                    {
                        "product_id": None,
                        "heard": heard_clean,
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
    if heard and any(tok in transcript_lower for tok in _ALNUM_TOKEN_RE.findall(heard) if len(tok) >= 2):
        return True
    if product is not None:
        terms = [product["name"]] + list(product.get("aliases") or []) + _EXTRA_COLLOQUIAL_ALIASES.get(
            str(product["name"]).strip().lower(), []
        )
        collapsed_t = _strip_connectors(transcript_lower)
        for term in terms:
            t = str(term).strip().lower()
            if t and (
                re.search(_WB_LEFT + re.escape(t) + _WB_RIGHT, transcript_lower)
                or (
                    _strip_connectors(t)
                    and re.search(_WB_LEFT + re.escape(_strip_connectors(t)) + _WB_RIGHT, collapsed_t)
                )
            ):
                return True
    return False


def validate_order_items(
    raw_items: list[dict[str, Any]],
    products: list[dict[str, Any]],
    transcript: str,
) -> list[VoiceItemOut]:
    product_map = {p["id"]: p for p in products}
    transcript_norm = normalize_digits_and_text(transcript)
    transcript_lower = transcript_norm.lower()
    detected_lang = detect_script_language(transcript)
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
            clarify_msg = (
                f"'{heard}' आपकी सूची में नहीं मिला। नीचे खोज परिणाम देखें या नया सामान जोड़ें?"
                if detected_lang == "hi"
                else f"'{heard}' was not found in your catalog. Review matches below or add it?"
            )
            validated.append(
                VoiceItemOut(
                    product_id=None,
                    heard=heard,
                    qty=qty,
                    unit=unit,
                    action=action,
                    needs_check=True,
                    why="This product is not in your inventory yet",
                    clarification_question=clarify_msg,
                    detected_language=detected_lang,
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
                    detected_language=detected_lang,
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
                    detected_language=detected_lang,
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
                        detected_language=detected_lang,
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
                        detected_language=detected_lang,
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
                        detected_language=detected_lang,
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
