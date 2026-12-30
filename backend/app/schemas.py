from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class HealthOut(BaseModel):
    status: str


class SignupIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    shop_name: str = Field(min_length=1, max_length=160)
    phone: str = Field(min_length=10, max_length=15)
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    phone: str = Field(min_length=10, max_length=15)
    password: str = Field(min_length=1, max_length=128)


class AuthOut(BaseModel):
    token: str
    role: str


class OkOut(BaseModel):
    ok: bool = True


class ForgotIn(BaseModel):
    phone: str = Field(min_length=10, max_length=15)


class ForgotOut(BaseModel):
    ok: bool = True
    demo_code: Optional[str] = None


class ResetIn(BaseModel):
    phone: str = Field(min_length=10, max_length=15)
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)


class MeOut(BaseModel):
    name: str
    role: str
    shop_name: str


class ProductOut(BaseModel):
    id: int
    name: str
    unit: str
    aliases: list[str]


class SuggestionOut(BaseModel):
    product_id: int
    name: str
    qty: int
    unit: str
    reason: str


class VoiceTextIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class VoiceItemOut(BaseModel):
    product_id: Optional[int]
    heard: str
    qty: Optional[float] = None
    unit: Optional[str] = None
    action: Literal["add", "remove", "finished"] = "add"
    needs_check: bool = False
    why: Optional[str] = None


class VoiceOut(BaseModel):
    transcript: str
    mode: Literal["ai", "basic"]
    items: list[VoiceItemOut]


class OrderItemIn(BaseModel):
    product_id: int
    qty: float = Field(gt=0)


class OrderCreateIn(BaseModel):
    request_id: str = Field(min_length=1, max_length=120)
    items: list[OrderItemIn] = Field(min_length=1)


class OrderCreateOut(BaseModel):
    order_id: int


class OrderLineOut(BaseModel):
    product_id: int
    name: str
    qty: float
    unit: str


class OrderOut(BaseModel):
    id: int
    request_id: str
    shop_name: str
    shop_phone: str
    status: str
    note: Optional[str] = None
    created_at: datetime
    items: list[OrderLineOut]


class OrderPatchIn(BaseModel):
    status: Literal["accepted", "query", "delivered"]
    note: Optional[str] = Field(default=None, max_length=500)


class OrderPatchOut(BaseModel):
    id: int
    status: str
    note: Optional[str] = None


class InvoiceUploadOut(BaseModel):
    added: int
    errors: list[str]
