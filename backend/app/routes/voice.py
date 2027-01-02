import asyncio

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.ai_client import (
    AudioValidationError,
    SpeechAPIError,
    extract_order_items_with_llm,
    transcribe_audio,
)
from app.config import Settings, get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import Product, Shop, User, VoiceNote
from app.schemas import VoiceOut, VoiceStatusOut, VoiceTextIn
from app.security import rate_limiter
from app.services.localization import resolve_lang
from app.services.product_discovery import (
    accessible_products_filter,
    detect_script_language,
    discover_product,
    is_vague_unknown,
)
from app.services.voice_parser import (
    detect_script_language as detect_voice_lang,
    parse_order_basic,
    validate_order_items,
)

router = APIRouter(tags=["voice"])


@router.get("/voice/status", response_model=VoiceStatusOut)
def get_voice_status(
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    return VoiceStatusOut(
        speech_api_configured=bool(settings.speech_api_key or settings.llm_api_key),
        llm_configured=bool(settings.llm_api_key),
    )


@router.post("/voice", response_model=VoiceOut)
async def process_voice(
    request: Request,
    file: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    if not rate_limiter.allow(f"voice:{current_user.id}", limit=20, window_seconds=60):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many voice requests. Please wait a moment.",
        )

    transcript = ""
    if file is not None:
        raw_bytes = await file.read()
        try:
            transcript = await transcribe_audio(
                raw_bytes, file.filename, file.content_type, settings
            )
        except AudioValidationError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        except SpeechAPIError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            )
    else:
        content_type = request.headers.get("content-type", "")
        if "application/json" not in content_type.lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Provide an audio file or JSON {'text': '...'}",
            )
        try:
            payload = await request.json()
            body = VoiceTextIn(**payload)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid text payload",
            )
        transcript = body.text.strip()
        if not transcript:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Text cannot be empty",
            )

    shop = db.query(Shop).filter(Shop.user_id == current_user.id).first()
    db_products = (
        db.query(Product)
        .filter(accessible_products_filter(db, shop.id if shop is not None else None))
        .order_by(Product.id.asc())
        .all()
    )
    products_dicts = [
        {
            "id": p.id,
            "name": p.name,
            "unit": p.unit,
            "aliases": p.aliases or [],
            "max_sensible_qty": p.max_sensible_qty,
        }
        for p in db_products
    ]

    llm_items = await extract_order_items_with_llm(transcript, products_dicts, settings)
    if llm_items is not None:
        mode = "ai"
        basic_fallback = parse_order_basic(transcript, products_dicts)
        raw_items = list(llm_items)
        llm_pids = {r.get("product_id") for r in raw_items if r.get("product_id") is not None}
        llm_heard = {str(r.get("heard") or "").strip().lower() for r in raw_items}
        for b_item in basic_fallback:
            b_pid = b_item.get("product_id")
            b_heard = str(b_item.get("heard") or "").strip().lower()
            if b_pid is not None and b_pid not in llm_pids:
                raw_items.append(b_item)
                llm_pids.add(b_pid)
            elif b_pid is None and b_heard and b_heard not in llm_heard and raw_items:
                raw_items.append(b_item)
                llm_heard.add(b_heard)
    else:
        mode = "basic"
        raw_items = parse_order_basic(transcript, products_dicts)

    items = validate_order_items(raw_items, products_dicts, transcript)
    detected_lang = detect_voice_lang(transcript)
    ui_lang = resolve_lang(None, request.headers.get("accept-language"))

    # Auto-run Wikipedia + Google/Web discovery concurrently when any grain/item is unknown
    if shop is not None:
        unknown_items = [
            item
            for item in items
            if item.product_id is None and item.heard and not is_vague_unknown(item.heard)
        ]
        if unknown_items:
            disc_results = await asyncio.gather(
                *[
                    discover_product(
                        db,
                        shop.id,
                        item.heard,
                        prefer_lang="hi"
                        if (detect_script_language(item.heard) == "hi" or detected_lang == "hi" or ui_lang == "hi")
                        else "en",
                    )
                    for item in unknown_items
                ]
            )
            for item, disc in zip(unknown_items, disc_results):
                item.discovery_candidates = disc.candidates
                pref_hi = (
                    detect_script_language(item.heard) == "hi"
                    or detected_lang == "hi"
                    or ui_lang == "hi"
                )
                item.detected_language = "hi" if pref_hi else "en"
                if disc.candidates:
                    top = disc.candidates[0]
                    best_title = (
                        (top.hindi_name or top.name)
                        if pref_hi
                        else (top.english_name or top.name)
                    )
                    if pref_hi:
                        item.clarification_question = (
                            f"मैंने विकिपीडिया पर '{item.heard}' के लिए '{best_title}' ({top.source}) खोजा। "
                            "क्या आप यही मंगाना चाहते हैं?"
                        )
                    else:
                        item.clarification_question = (
                            f"I searched Wikipedia for '{item.heard}' and found '{best_title}' ({top.source}). "
                            "Is this what you were asking for?"
                        )

    voice_note = VoiceNote(
        user_id=current_user.id,
        shop_id=shop.id if shop else None,
        transcript=transcript,
        mode=mode,
        items_json=[item.model_dump() for item in items],
    )
    db.add(voice_note)
    db.commit()

    return VoiceOut(
        transcript=transcript,
        mode=mode,
        detected_language=detected_lang,
        items=items,
    )
