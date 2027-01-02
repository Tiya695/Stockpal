from datetime import date, datetime
from typing import Any, Literal, Optional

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
    name_hi: Optional[str] = None
    unit: str
    aliases: list[str]
    category: str = "staple"
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    is_verified_price: bool = False
    moq: float = 1.0
    distributor_stock: float = 500.0
    lead_time_days: int = 2
    max_sensible_qty: float = 100.0


class ProductCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    unit: str = Field(min_length=1, max_length=30)
    category: str = Field(default="regional", min_length=1, max_length=40)
    aliases: list[str] = Field(default_factory=list)
    cost_price: Optional[float] = Field(default=None, gt=0)
    selling_price: Optional[float] = Field(default=None, gt=0)
    moq: float = Field(default=1.0, gt=0)
    lead_time_days: int = Field(default=2, ge=1, le=30)
    opening_stock: Optional[float] = Field(default=None, ge=0)


class ProductAliasAddIn(BaseModel):
    alias: str = Field(min_length=1, max_length=80)


class ProductDiscoverIn(BaseModel):
    query: str = Field(min_length=1, max_length=120)


class DiscoveryCandidateOut(BaseModel):
    product_id: Optional[int] = None
    name: str
    english_name: Optional[str] = None
    hindi_name: Optional[str] = None
    suggested_category: Optional[str] = None
    suggested_unit: Optional[str] = None
    description: str
    source: str
    source_url: Optional[str] = None
    match_type: Literal["catalog_fuzzy", "external_lookup"]
    confidence: float


class ProductDiscoverOut(BaseModel):
    query: str
    detected_language: Literal["en", "hi"] = "en"
    exact_product: Optional[ProductOut] = None
    candidates: list[DiscoveryCandidateOut] = Field(default_factory=list)
    requires_user_confirmation: bool = True
    message: str


class InventoryUpsertIn(BaseModel):
    product_id: int
    current_stock: float = Field(ge=0)
    custom_cost_price: Optional[float] = Field(default=None, gt=0)
    custom_selling_price: Optional[float] = Field(default=None, gt=0)
    moq: float = Field(default=1.0, gt=0)
    lead_time_days: int = Field(default=2, ge=1, le=30)
    reorder_point: Optional[float] = Field(default=None, ge=0)
    supplier_name: Optional[str] = Field(default=None, max_length=120)


class InventoryTxIn(BaseModel):
    product_id: int
    tx_type: Literal["opening_stock", "sale", "purchase", "adjustment"]
    qty: float = Field(gt=0)
    unit_price: Optional[float] = Field(default=None, gt=0)
    note: Optional[str] = Field(default=None, max_length=255)
    occurred_on: Optional[date] = None


class InventoryItemOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
    unit: str
    category: str
    aliases: list[str]
    current_stock: float
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    price_source: Literal["user_entered", "catalog_verified", "missing"]
    moq: float
    lead_time_days: int
    reorder_point: Optional[float] = None
    supplier_name: Optional[str] = None
    sales_tx_count: int = 0
    invoice_count: int = 0
    updated_at: Optional[datetime] = None


class InventoryTxOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    name_hi: Optional[str] = None
    unit: str
    tx_type: str
    qty: float
    unit_price: Optional[float] = None
    note: Optional[str] = None
    occurred_on: date


class InventoryResponseOut(BaseModel):
    onboarding: dict[str, bool]
    items: list[InventoryItemOut]
    recent_transactions: list[InventoryTxOut]


class SuggestionOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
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
    clarification_question: Optional[str] = None
    detected_language: Literal["en", "hi"] = "en"
    discovery_candidates: list[DiscoveryCandidateOut] = Field(default_factory=list)


class VoiceOut(BaseModel):
    transcript: str
    mode: Literal["ai", "basic"]
    detected_language: Literal["en", "hi"] = "en"
    items: list[VoiceItemOut]


class VoiceStatusOut(BaseModel):
    speech_api_configured: bool
    llm_configured: bool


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
    name_hi: Optional[str] = None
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


# --- Forecasting & Stock Health Schemas ---


class ModelBacktestScoreOut(BaseModel):
    model: str
    mae: float
    rmse: float
    wape: float
    weekly_prediction: float


class HorizonForecastOut(BaseModel):
    horizon_days: int
    predicted_qty: float


class HistoryPointOut(BaseModel):
    date: date
    qty: float


class ProductForecastOut(BaseModel):
    product_id: int
    product_name: str
    name_hi: Optional[str] = None
    unit: str
    data_points: int
    data_source: Literal["recorded_sales", "purchase_inferred", "none"] = "none"
    is_preliminary: bool = True
    is_estimate: bool
    confidence: Literal["high", "medium", "low", "unavailable"]
    missing_info: list[str] = Field(default_factory=list)
    selected_model: str
    baseline_model: str = "four_week_avg"
    trend_pct: float
    trend_direction: Literal["increasing", "stable", "decreasing", "insufficient_data"]
    weekly_forecast: float
    horizons: list[HorizonForecastOut]
    model_comparison: list[ModelBacktestScoreOut]
    historical_series: list[HistoryPointOut]
    reason: str


class StockHealthItemOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
    unit: str
    category: str
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    price_source: Literal["user_entered", "catalog_verified", "missing"] = "missing"
    moq: float
    distributor_stock: float
    lead_time_days: int
    current_stock: float
    avg_daily_consumption: float
    demand_std: float
    predicted_demand_3d: float
    predicted_demand_7d: float
    predicted_demand_14d: float
    safety_stock: float
    days_until_stockout: Optional[float] = None
    estimated_stockout_date: Optional[date] = None
    stockout_probability: Optional[float] = None
    risk_level: Literal["critical", "high", "medium", "low", "insufficient_data"]
    status: Literal["critical", "low_stock", "healthy", "overstocked", "insufficient_data"]
    recommended_qty: int
    confidence: Literal["high", "medium", "low", "unavailable"]
    data_source: Literal["recorded_sales", "purchase_inferred", "opening_stock_only", "none"] = "none"
    is_preliminary: bool = True
    is_estimate: bool
    reason: str
    missing_info: list[str] = Field(default_factory=list)


class StockHealthSummaryOut(BaseModel):
    total_products: int
    tracked_products: int
    critical_count: int
    low_stock_count: int
    healthy_count: int
    overstocked_count: int
    insufficient_data_count: int = 0
    stockout_within_3d: int
    stockout_within_7d: int
    pending_orders_count: int
    expected_deliveries_count: int
    estimated_inventory_value: Optional[float] = None
    unpriced_products_count: int = 0
    health_score: Optional[int] = None


class StockHealthResponseOut(BaseModel):
    summary: StockHealthSummaryOut
    items: list[StockHealthItemOut]


class SmartCashOptimiseIn(BaseModel):
    budget: float = Field(gt=0, le=10_000_000)
    scenario: Literal["emergency", "balanced", "full"] = "balanced"
    include_all_scenarios: bool = True


class SmartCashItemOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
    unit: str
    qty: float
    recommended_qty: float
    unit_cost: float
    selling_price: Optional[float] = None
    price_source: Literal["user_entered", "catalog_verified"] = "user_entered"
    line_cost: float
    estimated_profit: Optional[float] = None
    urgency_score: float
    status: str
    priority_rank: int
    reason: str


class SmartCashExcludedOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
    unit: str
    needed_qty: float
    min_cost_required: Optional[float] = None
    reason: str


class SmartCashScenarioOut(BaseModel):
    scenario: Literal["emergency", "balanced", "full"]
    label: str
    budget: float
    total_cost: float
    remaining_budget: float
    total_estimated_profit: Optional[float] = None
    selected_items: list[SmartCashItemOut]
    excluded_items: list[SmartCashExcludedOut]


class SmartCashOptimiseOut(BaseModel):
    budget: float
    active_scenario: SmartCashScenarioOut
    scenarios: dict[str, SmartCashScenarioOut] = Field(default_factory=dict)


class InsightExplainIn(BaseModel):
    product_id: Optional[int] = None
    language: Literal["en", "hinglish", "hi"] = "en"
    budget: Optional[float] = Field(default=None, gt=0)


class ProductInsightOut(BaseModel):
    product_id: int
    product_name: str
    name_hi: Optional[str] = None
    unit: str
    why_recommended: str
    historical_basis: str
    consequence_if_skipped: str
    demand_trend: str
    trend_pct: float
    confidence: str
    missing_info: list[str]
    mode: Literal["ai", "deterministic"]
    explanation: str
    facts: dict[str, Any] = Field(default_factory=dict)


class InsightExplainOut(BaseModel):
    mode: Literal["ai", "deterministic"]
    language: Literal["en", "hinglish", "hi"]
    insights: list[ProductInsightOut]


class AnomalyAlertOut(BaseModel):
    product_id: int
    product_name: str
    name_hi: Optional[str] = None
    unit: str
    anomaly_type: Literal[
        "demand_spike",
        "demand_drop",
        "unusual_quantity",
        "inconsistent_consumption",
        "potential_overstock",
    ]
    severity: Literal["high", "medium", "low"]
    z_score: float
    latest_weekly_qty: float
    baseline_weekly_avg: float
    reason: str


class AnomaliesResponseOut(BaseModel):
    total_alerts: int
    alerts: list[AnomalyAlertOut]


class CollectiveShopShareOut(BaseModel):
    shop_label: str
    predicted_7d_qty: float
    pending_qty: float


class CollectiveDemandItemOut(BaseModel):
    product_id: int
    product_name: str
    name_hi: Optional[str] = None
    unit: str
    category: str
    participating_shops_count: int
    combined_predicted_7d_qty: float
    pending_order_qty: float
    total_required_qty: float
    distributor_stock: float
    shortfall_qty: float
    needs_replenishment: bool
    increasing_demand: bool
    shop_breakdown: list[CollectiveShopShareOut] = Field(default_factory=list)


class CollectiveDemandOut(BaseModel):
    total_shops: int
    pending_orders_count: int
    accepted_orders_count: int
    products_increasing_demand: int
    products_needing_replenishment: int
    items: list[CollectiveDemandItemOut]


class WhatIfSimulationIn(BaseModel):
    demand_change_pct: float = Field(default=0.0, ge=-80.0, le=300.0)
    delivery_delay_days: int = Field(default=0, ge=0, le=30)
    budget: float = Field(default=5000.0, gt=0, le=10_000_000)
    product_demand_overrides: dict[int, float] = Field(default_factory=dict)
    unavailable_product_ids: list[int] = Field(default_factory=list)


class SimulatedProductOut(BaseModel):
    product_id: int
    name: str
    name_hi: Optional[str] = None
    unit: str
    baseline_stock: float
    simulated_stock: float
    baseline_days_left: Optional[float] = None
    simulated_days_left: Optional[float] = None
    baseline_risk: str
    simulated_risk: str
    baseline_recommended_qty: int
    simulated_recommended_qty: int
    available_from_distributor: bool


class WhatIfScenarioSnapshotOut(BaseModel):
    critical_count: int
    low_stock_count: int
    total_recommended_cost: float
    affordable_cost: float
    remaining_budget: float
    selected_count: int
    excluded_count: int


class WhatIfSimulationOut(BaseModel):
    is_simulated: bool = True
    disclaimer: str
    parameters: WhatIfSimulationIn
    baseline: WhatIfScenarioSnapshotOut
    simulated: WhatIfScenarioSnapshotOut
    items: list[SimulatedProductOut]
    simulated_smartcash: SmartCashScenarioOut
