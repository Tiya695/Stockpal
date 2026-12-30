import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Boxes,
  Check,
  IndianRupee,
  Mic,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";
import {
  explainInsights,
  getAnomalies,
  getInventory,
  getProductForecast,
  getStockHealth,
  getSuggestions,
} from "../api";
import DemandChart from "../components/DemandChart";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";

export default function HomePage({
  user,
  draftItems,
  onSeedDraftFromSuggestions,
  onToggleSuggestionInDraft,
}) {
  const navigate = useNavigate();
  const [health, setHealth] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [insights, setInsights] = useState([]);
  const [leadForecast, setLeadForecast] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [hRes, invRes, sRes, aRes, iRes] = await Promise.all([
        getStockHealth(),
        getInventory().catch(() => null),
        getSuggestions(),
        getAnomalies().catch(() => ({ total_alerts: 0, alerts: [] })),
        explainInsights({ language: "en" }).catch(() => ({ insights: [] })),
      ]);
      setHealth(hRes);
      setInventory(invRes);
      setSuggestions(Array.isArray(sRes) ? sRes : []);
      setAnomalies(Array.isArray(aRes?.alerts) ? aRes.alerts : []);
      setInsights(Array.isArray(iRes?.insights) ? iRes.insights : []);

      const topProduct = hRes?.items?.[0];
      if (topProduct) {
        const fc = await getProductForecast(topProduct.product_id).catch(() => null);
        setLeadForecast(fc);
      } else {
        setLeadForecast(null);
      }
    } catch (err) {
      setError(err?.message || "Could not load shop dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  function isInDraft(productId) {
    return draftItems.some((item) => item.product_id === productId);
  }

  const summary = health?.summary;
  const items = health?.items || [];
  const filteredItems =
    statusFilter === "all" ? items : items.filter((i) => i.status === statusFilter);
  const criticalItems = items.filter((i) => i.status === "critical");
  const onboarding = inventory?.onboarding || {};

  return (
    <div className="space-y-6">
      {/* Clean Retail Command Header */}
      <section className="rounded-[22px] border border-[#4C1526]/15 bg-[#4C1526] p-6 text-[#FBF7EF] shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#E8B25A]">
              {user?.shop_name || "Shop Dashboard"}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Namaste, {user?.name || "Shopkeeper"}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#FBF7EF]/90 sm:text-base">
              {summary && summary.tracked_products > 0
                ? `${summary.critical_count} critical and ${summary.low_stock_count} low-stock items based on your recorded shop data.`
                : "Set up your opening stock, real prices, or upload invoices in Inventory to unlock forecasts and SmartCash."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[#E8B25A]/40 bg-white/10 px-4 py-2.5 text-right">
              <p className="text-[11px] font-bold uppercase text-[#E8B25A]">Inventory Health</p>
              <p className="text-2xl font-extrabold text-white">
                {summary?.health_score !== null && summary?.health_score !== undefined
                  ? `${summary.health_score}%`
                  : "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              aria-label="Refresh dashboard"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E8B25A] px-5 text-sm font-extrabold text-[#2E0915] hover:bg-[#f0be6b]"
          >
            <Mic className="h-4 w-4" />
            <span>Speak Order</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/inventory")}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-white/12 px-5 text-sm font-bold text-white hover:bg-white/20"
          >
            <Boxes className="h-4 w-4" />
            <span>Manage Inventory</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/smartcash")}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-white/12 px-5 text-sm font-bold text-white hover:bg-white/20"
          >
            <Wallet className="h-4 w-4" />
            <span>SmartCash Plan</span>
          </button>
          {suggestions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (draftItems.length === 0) onSeedDraftFromSuggestions(suggestions);
                navigate("/review");
              }}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-white/12 px-5 text-sm font-bold text-white hover:bg-white/20"
            >
              <span>Review Order</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-[18px] bg-white" />
          ))}
        </div>
      ) : (
        <>
          {/* Real KPI Summary */}
          <section aria-label="Inventory key metrics" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[18px] border border-[#4C1526]/12 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-[#6B4A54]">
                <span>Tracked Inventory</span>
                <Package className="h-4 w-4 text-[#4C1526]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#4C1526]">
                {summary?.tracked_products ?? 0}{" "}
                <span className="text-sm font-semibold text-[#6B4A54]">
                  items ({summary?.total_products ?? 0} in catalog)
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[#6B4A54]">
                {summary?.insufficient_data_count ?? 0} awaiting sales/invoice history
              </p>
            </div>

            <div className="rounded-[18px] border border-rose-200 bg-rose-50/70 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-rose-800">
                <span>Stockout Alerts</span>
                <AlertOctagon className="h-4 w-4 text-rose-700" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-rose-900">
                {summary?.critical_count ?? 0} critical{" "}
                <span className="text-base font-bold text-amber-800">
                  • {summary?.low_stock_count ?? 0} low
                </span>
              </p>
              <p className="mt-0.5 text-xs font-semibold text-rose-800">
                {summary?.stockout_within_3d ?? 0} in 3 days • {summary?.stockout_within_7d ?? 0} in 7 days
              </p>
            </div>

            <div className="rounded-[18px] border border-[#4C1526]/12 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-[#6B4A54]">
                <span>Orders & Deliveries</span>
                <Truck className="h-4 w-4 text-[#4C1526]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#4C1526]">
                {summary?.pending_orders_count ?? 0} pending
              </p>
              <p className="mt-0.5 text-xs font-semibold text-emerald-800">
                {summary?.expected_deliveries_count ?? 0} accepted / expected delivery
              </p>
            </div>

            <div className="rounded-[18px] border border-[#E8B25A]/50 bg-[#E8B25A]/12 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-[#4C1526]">
                <span>Verified Inventory Value</span>
                <IndianRupee className="h-4 w-4 text-[#4C1526]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#4C1526]">
                {summary?.estimated_inventory_value !== null &&
                summary?.estimated_inventory_value !== undefined
                  ? `₹${summary.estimated_inventory_value.toLocaleString("en-IN", {
                      maximumFractionDigits: 0,
                    })}`
                  : "Not priced"}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#6B4A54]">
                {summary?.unpriced_products_count
                  ? `${summary.unpriced_products_count} item(s) missing cost price`
                  : "From entered/verified cost prices"}
              </p>
            </div>
          </section>

          {/* Critical Stockout Alerts */}
          {criticalItems.length > 0 && (
            <section className="rounded-[18px] border-2 border-rose-300 bg-rose-50 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base font-extrabold text-rose-950">
                  <AlertTriangle className="h-5 w-5 text-rose-700" />
                  <span>Critical Stockout Alerts ({criticalItems.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/smartcash")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-rose-700 px-4 text-xs font-bold text-white"
                >
                  <span>Optimise Emergency Budget</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {criticalItems.slice(0, 6).map((item) => (
                  <div key={item.product_id} className="rounded-xl border border-rose-200 bg-white p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#1C0D12]">{item.name}</span>
                      <span className="font-extrabold text-rose-700">
                        {item.days_until_stockout !== null ? `${item.days_until_stockout}d left` : "0 left"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B4A54]">
                      Stock: {item.current_stock} {item.unit} • Reorder {item.recommended_qty} {item.unit}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Weekly Trend + Inline Explanations */}
          {items.length > 0 && (
            <section className="grid gap-5 lg:grid-cols-5">
              <div className="rounded-[20px] border border-[#4C1526]/12 bg-white p-5 shadow-2xs lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase text-[#6B4A54]">
                      Weekly Demand Trend
                    </span>
                    <h2 className="text-lg font-extrabold text-[#4C1526]">
                      {leadForecast
                        ? `${leadForecast.product_name} (${leadForecast.data_source.replace("_", " ")})`
                        : "Historical Demand"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/predict")}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#4C1526]/20 bg-[#FBF7EF] px-3.5 text-xs font-bold text-[#4C1526]"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>Open Predict</span>
                  </button>
                </div>
                <div className="mt-3">
                  <DemandChart
                    historicalSeries={leadForecast?.historical_series || []}
                    predictedWeekly={leadForecast?.weekly_forecast || 0}
                    horizonDays={7}
                    unit={leadForecast?.unit || "kg"}
                  />
                </div>
              </div>

              <div className="rounded-[20px] border border-[#4C1526]/12 bg-white p-5 shadow-2xs lg:col-span-2 space-y-3">
                <h2 className="text-lg font-extrabold text-[#4C1526]">
                  Stock Insights & Anomalies
                </h2>
                {insights.slice(0, 2).map((ins) => (
                  <div key={ins.product_id} className="rounded-xl border border-[#4C1526]/10 bg-[#FBF7EF]/70 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#4C1526]">{ins.product_name}</span>
                      <span className="font-bold uppercase text-[#6B4A54]">{ins.confidence}</span>
                    </div>
                    <p className="mt-1 text-[#1C0D12]">{ins.explanation}</p>
                    <p className="mt-1 font-semibold text-rose-800">{ins.consequence_if_skipped}</p>
                  </div>
                ))}
                {anomalies.slice(0, 2).map((al, i) => (
                  <div key={`${al.product_id}-${i}`} className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                    <span className="font-extrabold uppercase">{al.anomaly_type.replace(/_/g, " ")}:</span>{" "}
                    {al.product_name} — {al.reason}
                  </div>
                ))}
                {insights.length === 0 && anomalies.length === 0 && (
                  <p className="text-sm text-[#6B4A54]">
                    Log sales or upload invoices in Inventory to generate stock insights.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Onboarding Empty State OR Real Product Table */}
          {items.length === 0 ? (
            <section className="rounded-[20px] border border-[#4C1526]/12 bg-white p-6 sm:p-8">
              <h2 className="text-xl font-extrabold text-[#4C1526]">
                Welcome to StockPal — Set up your real shop data
              </h2>
              <p className="mt-1 text-sm text-[#6B4A54]">
                No dummy inventory or fake forecasts are generated for new accounts. Complete these steps to begin:
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#4C1526]/12 bg-[#FBF7EF]/60 p-4">
                  <p className="text-sm font-extrabold text-[#4C1526]">1. Add Opening Stock & Prices</p>
                  <p className="mt-1 text-xs text-[#6B4A54]">
                    Enter quantities currently in your shop and your real wholesale cost prices.
                  </p>
                </div>
                <div className="rounded-xl border border-[#4C1526]/12 bg-[#FBF7EF]/60 p-4">
                  <p className="text-sm font-extrabold text-[#4C1526]">2. Upload Invoices / Log Sales</p>
                  <p className="mt-1 text-xs text-[#6B4A54]">
                    Upload past distributor invoice CSVs or log daily sales to unlock Predict.
                  </p>
                </div>
                <div className="rounded-xl border border-[#4C1526]/12 bg-[#FBF7EF]/60 p-4">
                  <p className="text-sm font-extrabold text-[#4C1526]">3. Order by Voice in Speak</p>
                  <p className="mt-1 text-xs text-[#6B4A54]">
                    Speak Hindi, Hinglish, or regional names like Mahua — confirm before sending.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/inventory")}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#4C1526] px-6 text-sm font-extrabold text-[#FBF7EF]"
                >
                  <Boxes className="h-4 w-4" />
                  <span>Go to Inventory Setup</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/speak")}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E8B25A] px-6 text-sm font-extrabold text-[#2E0915]"
                >
                  <Mic className="h-4 w-4" />
                  <span>Speak an Order</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-[#4C1526]">
                  Shop Stock Overview ({items.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all", label: `All (${items.length})` },
                    { id: "critical", label: `Critical (${summary?.critical_count ?? 0})` },
                    { id: "low_stock", label: `Low (${summary?.low_stock_count ?? 0})` },
                    { id: "healthy", label: `Healthy (${summary?.healthy_count ?? 0})` },
                    { id: "overstocked", label: `Overstocked (${summary?.overstocked_count ?? 0})` },
                    { id: "insufficient_data", label: `Needs History (${summary?.insufficient_data_count ?? 0})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`min-h-[38px] rounded-full px-3 text-xs font-extrabold transition ${
                        statusFilter === tab.id
                          ? "bg-[#4C1526] text-[#FBF7EF]"
                          : "border border-[#4C1526]/15 bg-white text-[#4C1526]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-[20px] border border-[#4C1526]/12 bg-white p-4 shadow-2xs">
                <table className="w-full min-w-[740px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#4C1526]/12 text-xs uppercase text-[#6B4A54]">
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Stock</th>
                      <th className="py-2 pr-3">Daily Use / Source</th>
                      <th className="py-2 pr-3">Days Left</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#4C1526]/8">
                    {filteredItems.map((item) => {
                      const selected = isInDraft(item.product_id);
                      return (
                        <tr key={item.product_id}>
                          <td className="py-3 pr-3">
                            <p className="font-extrabold text-[#1C0D12]">{item.name}</p>
                            <p className="text-xs text-[#6B4A54]">
                              {item.cost_price !== null ? `₹${item.cost_price}/${item.unit}` : "Price missing"}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="py-3 pr-3 font-bold text-[#4C1526]">
                            {item.current_stock} {item.unit}
                          </td>
                          <td className="py-3 pr-3 text-xs text-[#6B4A54]">
                            {item.avg_daily_consumption > 0 ? (
                              <>
                                <strong className="text-[#1C0D12]">
                                  {item.avg_daily_consumption} {item.unit}/day
                                </strong>
                                <span className="block">{item.data_source.replace(/_/g, " ")}</span>
                              </>
                            ) : (
                              <span>Needs sales/invoice history</span>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-bold">
                            {item.days_until_stockout !== null ? `${item.days_until_stockout}d` : "—"}
                          </td>
                          <td className="py-3">
                            {item.recommended_qty > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleSuggestionInDraft({
                                    product_id: item.product_id,
                                    name: item.name,
                                    qty: item.recommended_qty,
                                    unit: item.unit,
                                  })
                                }
                                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-extrabold ${
                                  selected
                                    ? "bg-emerald-100 text-emerald-900"
                                    : "bg-[#FBF7EF] text-[#4C1526] border border-[#4C1526]/20"
                                }`}
                              >
                                {selected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                                <span>{selected ? "In Draft" : `Add ${item.recommended_qty} ${item.unit}`}</span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B4A54]">
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                                <span>Hold</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
