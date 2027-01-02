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
        raw_items = llm_items
    else:
        mode = "basic"
        raw_items = parse_order_basic(transcript, products_dicts)

    items = validate_order_items(raw_items, products_dicts, transcript)
    detected_lang = detect_voice_lang(transcript)

    # Auto-run web/Google discovery directly when Speak encounters an unknown regional product
    if shop is not None:
        for item in items:
            if item.product_id is None and item.heard and not is_vague_unknown(item.heard):
                disc = await discover_product(
                    db,
                    shop.id,
                    item.heard,
                    prefer_lang=detect_script_language(item.heard),
                )
                item.discovery_candidates = disc.candidates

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
