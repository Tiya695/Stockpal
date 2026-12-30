import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import ResetCode, Shop, User
from app.schemas import (
    AuthOut,
    ForgotIn,
    ForgotOut,
    LoginIn,
    MeOut,
    OkOut,
    ResetIn,
    SignupIn,
)
from app.security import (
    create_access_token,
    hash_password,
    hash_reset_code,
    normalize_phone,
    rate_limiter,
    verify_password,
    verify_reset_code,
)

router = APIRouter(tags=["auth"])


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/auth/signup", response_model=AuthOut)
def signup(
    body: SignupIn,
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    ip = _client_ip(request)
    if not rate_limiter.allow(f"signup:{ip}", limit=10, window_seconds=300):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many signup attempts. Please try again later.",
        )

    try:
        phone = normalize_phone(body.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    existing = db.query(User).filter(User.phone == phone).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number is already registered",
        )

    default_distributor = (
        db.query(User).filter(User.role == "distributor").order_by(User.id.asc()).first()
    )

    user = User(
        name=body.name.strip(),
        phone=phone,
        password_hash=hash_password(body.password),
        role="shop",
        token_version=1,
        is_demo=False,
    )
    db.add(user)
    db.flush()

    shop = Shop(
        user_id=user.id,
        name=body.shop_name.strip(),
        phone=phone,
        distributor_id=default_distributor.id if default_distributor else None,
    )
    db.add(shop)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role, user.token_version, settings)
    return AuthOut(token=token, role=user.role)


@router.post("/auth/login", response_model=AuthOut)
def login(
    body: LoginIn,
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    ip = _client_ip(request)
    try:
        phone = normalize_phone(body.phone)
    except ValueError:
        phone = body.phone.strip()

    if not rate_limiter.allow(f"login:{ip}:{phone}", limit=10, window_seconds=300):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )

    user = db.query(User).filter(User.phone == phone).first()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid phone or password",
        )

    token = create_access_token(user.id, user.role, user.token_version, settings)
    return AuthOut(token=token, role=user.role)


@router.post("/auth/logout", response_model=OkOut)
def logout(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.token_version += 1
    db.add(current_user)
    db.commit()
    return OkOut(ok=True)


@router.post("/auth/forgot", response_model=ForgotOut, response_model_exclude_none=True)
def forgot_password(
    body: ForgotIn,
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    ip = _client_ip(request)
    if not rate_limiter.allow(f"forgot:{ip}", limit=10, window_seconds=300):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many reset requests. Please try again later.",
        )

    try:
        phone = normalize_phone(body.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    user = db.query(User).filter(User.phone == phone).first()
    if user is None:
        return ForgotOut(ok=True)

    if user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password reset is disabled for demo accounts",
        )

    # Invalidate previous unused reset codes for this user
    db.query(ResetCode).filter(
        ResetCode.user_id == user.id, ResetCode.used.is_(False)
    ).update({"used": True})

    code = f"{secrets.randbelow(900000) + 100000}"
    reset_entry = ResetCode(
        user_id=user.id,
        code_hash=hash_reset_code(code, settings.jwt_secret),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        attempts=0,
        used=False,
    )
    db.add(reset_entry)
    db.commit()

    if settings.demo_mode:
        return ForgotOut(ok=True, demo_code=code)
    return ForgotOut(ok=True)


@router.post("/auth/reset", response_model=OkOut)
def reset_password(
    body: ResetIn,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    try:
        phone = normalize_phone(body.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    user = db.query(User).filter(User.phone == phone).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    if user.is_demo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password reset is disabled for demo accounts",
        )

    entry = (
        db.query(ResetCode)
        .filter(ResetCode.user_id == user.id, ResetCode.used.is_(False))
        .order_by(ResetCode.id.desc())
        .first()
    )
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    now = datetime.now(timezone.utc)
    expires_at = entry.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= now or entry.attempts >= 5:
        entry.used = True
        db.add(entry)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    if not verify_reset_code(body.code.strip(), entry.code_hash, settings.jwt_secret):
        entry.attempts += 1
        if entry.attempts >= 5:
            entry.used = True
        db.add(entry)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    entry.used = True
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1
    db.add(entry)
    db.add(user)
    db.commit()
    return OkOut(ok=True)


@router.get("/me", response_model=MeOut)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    shop_name = current_user.name
    if current_user.role == "shop":
        shop = db.query(Shop).filter(Shop.user_id == current_user.id).first()
        if shop:
            shop_name = shop.name
    return MeOut(name=current_user.name, role=current_user.role, shop_name=shop_name)
