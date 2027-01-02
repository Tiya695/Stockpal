from __future__ import annotations

import re

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

# Bilingual Hindi names for the Kirana catalog, grains, pulses, greens, and staples.
PRODUCT_NAMES_HI: dict[str, str] = {
    "rice": "चावल",
    "basmati rice": "बासमती चावल",
    "sona masoori": "सोना मसूरी चावल",
    "wheat": "गेहूं",
    "wheat flour": "गेहूं का आटा",
    "atta": "आटा",
    "maida": "मैदा",
    "suji": "सूजी",
    "besan": "बेसन",
    "poha": "पोहा",
    "dalia": "दलिया",
    "bajra": "बाजरा",
    "jowar": "ज्वार",
    "ragi": "रागी",
    "maize": "मक्का",
    "barley": "जौ",
    "oats": "ओट्स",
    "sabudana": "साबूदाना",
    "brown rice": "ब्राउन राइस",
    "murmura": "मुरमुरा",
    "sattu": "सत्तू",
    "rajgira": "राजगीरा",
    "kuttu": "कुट्टू",
    "kangni": "कंगनी",
    "quinoa": "क्विनोआ",
    "makhana": "मखाना",
    "toor dal": "तूर दाल",
    "arhar dal": "अरहर दाल",
    "moong dal": "मूंग दाल",
    "masoor dal": "मसूर दाल",
    "chana dal": "चना दाल",
    "urad dal": "उड़द दाल",
    "rajma": "राजमा",
    "kabuli chana": "काबुली चना",
    "kala chana": "काला चना",
    "soyabean": "सोयाबीन",
    "spinach": "पालक",
    "coriander leaves": "हरा धनिया",
    "fenugreek leaves": "मेथी",
    "mint leaves": "पुदीना",
    "mustard greens": "सरसों साग",
    "bathua": "बथुआ",
    "amaranth leaves": "चौलाई साग",
    "curry leaves": "कड़ी पत्ता",
    "cabbage": "पत्ता गोभी",
    "cauliflower": "फूल गोभी",
    "okra": "भिंडी",
    "green peas": "मटर",
    "potato": "आलू",
    "onion": "प्याज",
    "tomato": "टमाटर",
    "green chilli": "हरी मिर्च",
    "sugar": "चीनी",
    "jaggery": "गुड़",
    "oil": "तेल",
    "mustard oil": "सरसों का तेल",
    "ghee": "घी",
    "salt": "नमक",
    "tea": "चाय की पत्ती",
    "milk": "दूध",
    "biscuits": "बिस्कुट",
    "soap": "साबुन",
    "turmeric": "हल्दी",
    "cumin": "जीरा",
    "mahua": "महुआ",
}

UNIT_NAMES_HI: dict[str, str] = {
    "kg": "किलो",
    "l": "लीटर",
    "g": "ग्राम",
    "packet": "पैकेट",
    "bundle": "गड्डी",
    "pcs": "पीस",
    "bag": "बोरी",
    "dozen": "दर्जन",
    "box": "डिब्बा",
    "bottle": "बोतल",
}


def resolve_lang(lang: str | None = None, accept_language: str | None = None) -> str:
    """Resolve 'hi' vs 'en' from explicit lang query or Accept-Language header."""
    for candidate in (lang, accept_language):
        if candidate and candidate.strip().lower().startswith("hi"):
            return "hi"
    return "en"


def get_product_name_hi(name: str | None, aliases: list[str] | None = None) -> str:
    """Return canonical Hindi name for a catalog or user-added regional product."""
    if not name:
        return ""
    cleaned = name.strip()
    if _DEVANAGARI_RE.search(cleaned):
        return cleaned
    lower = cleaned.lower()
    if lower in PRODUCT_NAMES_HI:
        return PRODUCT_NAMES_HI[lower]
    for alias in aliases or []:
        alias_str = str(alias).strip()
        if _DEVANAGARI_RE.search(alias_str):
            return alias_str
        if alias_str.lower() in PRODUCT_NAMES_HI:
            return PRODUCT_NAMES_HI[alias_str.lower()]
    return cleaned


def localize_name(name: str | None, aliases: list[str] | None, lang: str) -> str:
    if not name:
        return ""
    if lang == "hi":
        return get_product_name_hi(name, aliases)
    return name


def get_unit_hi(unit: str | None) -> str:
    if not unit:
        return ""
    return UNIT_NAMES_HI.get(unit.strip().lower(), unit)
