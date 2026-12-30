import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  IndianRupee,
  Lightbulb,
  Mic,
  Package,
  PackageOpen,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import {
  explainInsights,
  getAnomalies,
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
      const [hRes, sRes, aRes, iRes] = await Promise.all([
        getStockHealth(),
        getSuggestions(),
        getAnomalies().catch(() => ({ total_alerts: 0, alerts: [] })),
        explainInsights({ language: "en" }).catch(() => ({ insights: [] })),
      ]);
      setHealth(hRes);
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
      setError(err?.message || "Could not load retail command centre.");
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

  return (
    <div className="space-y-6">
      {/* Command Centre Hero */}
      <section className="stockpal-hero-gradient relative overflow-hidden rounded-[24px] p-6 text-[#FBF7EF] shadow-[0_20px_50px_rgba(76,21,38,0.2)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E8B25A]/45 bg-white/10 px-3.5 py-1 text-xs font-bold text-[#E8B25A]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI Retail Command Centre</span>
          </span>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Namaste, {user?.name || "Shopkeeper"}
            </h1>
            <p className="mt-1.5 max-w-2xl text-base text-[#FBF7EF]/90">
              {summary && summary.tracked_products > 0
                ? `${summary.critical_count} critical and ${summary.low_stock_count} low-stock items detected for ${user?.shop_name}. Inventory health score is ${summary.health_score}%.`
                : "New shop ready. Speak or add items to build your first order — StockPal never guesses without invoice history."}
            </p>
          </div>

          {summary && (
            <div className="rounded-2xl border border-[#E8B25A]/45 bg-white/10 px-5 py-3 text-right backdrop-blur-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E8B25A]">
                Today&apos;s Inventory Health
              </p>
              <p className="text-3xl font-extrabold text-white">{summary.health_score}%</p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#E8B25A] px-6 text-base font-extrabold text-[#2E0915] shadow-md transition hover:bg-[#f0be6b]"
          >
            <Mic className="h-5 w-5" />
            <span>Speak order</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/smartcash")}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-white/35 bg-white/15 px-5 text-base font-bold text-white transition hover:bg-white/25"
          >
            <Wallet className="h-5 w-5" />
            <span>SmartCash Budget Plan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (draftItems.length === 0 && suggestions.length > 0) {
                onSeedDraftFromSuggestions(suggestions);
              }
              navigate("/review");
            }}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-white/35 bg-white/15 px-5 text-base font-bold text-white transition hover:bg-white/25"
          >
            <span>Review Order</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-[20px] border border-[#4C1526]/10 bg-white p-5"
            />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <section aria-label="Inventory key metrics" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="stockpal-shadow rounded-[20px] border border-[#4C1526]/10 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-[#6B4A54]">
                <span>Total Catalog / Tracked</span>
                <Package className="h-4 w-4 text-[#4C1526]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#4C1526]">
                {summary?.tracked_products ?? 0}{" "}
                <span className="text-sm font-semibold text-[#6B4A54]">
                  / {summary?.total_products ?? 0}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[#6B4A54]">Active products with history</p>
            </div>

            <div className="stockpal-shadow rounded-[20px] border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-rose-800">
                <span>Critical / Low Stock</span>
                <AlertOctagon className="h-4 w-4 text-rose-700" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-rose-900">
                {summary?.critical_count ?? 0} critical{" "}
                <span className="text-base font-bold text-amber-800">
                  • {summary?.low_stock_count ?? 0} low
                </span>
              </p>
              <p className="mt-0.5 text-xs font-semibold text-rose-800">
                {summary?.stockout_within_3d ?? 0} within 3d • {summary?.stockout_within_7d ?? 0} within 7d
              </p>
            </div>

            <div className="stockpal-shadow rounded-[20px] border border-[#4C1526]/10 bg-white p-4">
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

            <div className="stockpal-shadow rounded-[20px] border border-[#E8B25A]/50 bg-[#E8B25A]/12 p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-[#4C1526]">
                <span>Est. Inventory Value</span>
                <IndianRupee className="h-4 w-4 text-[#4C1526]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#4C1526]">
                ₹{(summary?.estimated_inventory_value ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#6B4A54]">
                Valued at wholesale cost price
              </p>
            </div>
          </section>

          {/* Critical Alerts Banner */}
          {criticalItems.length > 0 && (
            <section
              aria-label="Critical stockout alerts"
              className="rounded-[20px] border-2 border-rose-300 bg-rose-50 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base font-extrabold text-rose-950">
                  <AlertTriangle className="h-5 w-5 text-rose-700" />
                  <span>Critical Stockout Alerts ({criticalItems.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/smartcash")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800"
                >
                  <span>Optimise Emergency Budget</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {criticalItems.slice(0, 6).map((item) => (
                  <div
                    key={item.product_id}
                    className="rounded-xl border border-rose-200 bg-white p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#1C0D12]">{item.name}</span>
                      <span className="font-extrabold text-rose-700">
                        {item.days_until_stockout !== null ? `${item.days_until_stockout}d left` : "0 left"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#6B4A54]">
                      Est. {item.current_stock} {item.unit} left • Recommend {item.recommended_qty} {item.unit}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Trends & AI Insights Row */}
          {(leadForecast || insights.length > 0 || anomalies.length > 0) && (
            <section className="grid gap-5 lg:grid-cols-5">
              <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/10 bg-white p-5 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase text-[#6B4A54]">
                      Weekly Demand Trend
                    </span>
                    <h2 className="text-lg font-extrabold text-[#4C1526]">
                      {leadForecast
                        ? `${leadForecast.product_name} (${leadForecast.selected_model.replace(/_/g, " ")})`
                        : "Demand History"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/predict")}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#4C1526]/20 bg-[#FBF7EF] px-3.5 text-xs font-bold text-[#4C1526]"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>All Predictions</span>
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

              <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/10 bg-white p-5 lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-5 w-5 text-[#9B6B16]" />
                    <h2 className="text-lg font-extrabold text-[#4C1526]">AI Insights & Alerts</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/insights")}
                    className="text-xs font-bold text-[#4C1526] underline decoration-[#E8B25A] underline-offset-4"
                  >
                    See all
                  </button>
                </div>

                {insights.slice(0, 2).map((ins) => (
                  <div
                    key={ins.product_id}
                    className="rounded-xl border border-[#4C1526]/10 bg-[#FBF7EF]/80 p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#4C1526]">{ins.product_name}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold uppercase text-[#6B4A54]">
                        {ins.confidence} conf.
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#1C0D12]">{ins.explanation}</p>
                  </div>
                ))}

                {anomalies.slice(0, 2).map((al, i) => (
                  <div
                    key={`${al.product_id}-${i}`}
                    className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950"
                  >
                    <span className="font-extrabold uppercase">{al.anomaly_type.replace(/_/g, " ")}:</span>{" "}
                    {al.product_name} — {al.reason}
                  </div>
                ))}

                {insights.length === 0 && anomalies.length === 0 && (
                  <p className="text-sm text-[#6B4A54]">
                    Insights and anomaly alerts will appear once invoices are recorded.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Inventory Health Status Table / Cards */}
          {items.length === 0 ? (
            <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8B25A]/25 text-[#4C1526]">
                <PackageOpen className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-[#4C1526]">
                No past invoices yet for this shop
              </h2>
              <p className="mx-auto mt-2 max-w-md text-base text-[#6B4A54]">
                New shops never get fabricated forecasts. Record a voice note or add items manually
                to place your first order.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/speak")}
                  className="stockpal-liquid-btn inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-base font-bold"
                >
                  <span className="button-fill" aria-hidden="true" />
                  <Mic className="h-5 w-5" />
                  <span>Speak your first order</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/review")}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-[#4C1526]/20 bg-[#FBF7EF] px-6 text-base font-bold text-[#4C1526]"
                >
                  <span>Add items manually</span>
                </button>
              </div>
            </div>
          ) : (
            <section aria-labelledby="inventory-status-heading" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="inventory-status-heading" className="text-xl font-extrabold text-[#4C1526]">
                    Inventory Status & Suggested Reorders
                  </h2>
                  <p className="text-sm text-[#6B4A54]">
                    Every recommendation is computed from invoice history, consumption rate, and safety stock.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all", label: `All (${items.length})` },
                    { id: "critical", label: `Critical (${summary?.critical_count ?? 0})` },
                    { id: "low_stock", label: `Low (${summary?.low_stock_count ?? 0})` },
                    { id: "healthy", label: `Healthy (${summary?.healthy_count ?? 0})` },
                    { id: "overstocked", label: `Overstocked (${summary?.overstocked_count ?? 0})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`min-h-[40px] rounded-full px-3.5 text-xs font-extrabold transition ${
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

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredItems.map((item) => {
                  const selected = isInDraft(item.product_id);
                  return (
                    <div
                      key={item.product_id}
                      className={`stockpal-shadow flex flex-col justify-between rounded-[20px] border bg-white p-5 ${
                        selected ? "border-[#4C1526] ring-2 ring-[#E8B25A]/60" : "border-[#4C1526]/10"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-lg font-extrabold text-[#1C0D12]">{item.name}</h3>
                            <p className="text-xs font-semibold text-[#6B4A54]">
                              Est. stock: {item.current_stock} {item.unit} • {item.avg_daily_consumption} {item.unit}/day
                            </p>
                          </div>
                          <StatusBadge status={item.status} />
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#FBF7EF] p-3 text-xs">
                          <div>
                            <span className="font-semibold text-[#6B4A54]">Days left</span>
                            <p className="font-extrabold text-[#4C1526]">
                              {item.days_until_stockout !== null ? `${item.days_until_stockout} days` : "—"}
                            </p>
                          </div>
                          <div>
                            <span className="font-semibold text-[#6B4A54]">Recommended</span>
                            <p className="font-extrabold text-[#4C1526]">
                              {item.recommended_qty > 0 ? `${item.recommended_qty} ${item.unit}` : "Hold"}
                            </p>
                          </div>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#6B4A54]">{item.reason}</p>
                      </div>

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
                          className={`mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
                            selected
                              ? "border border-emerald-300 bg-emerald-50 text-emerald-900"
                              : "border border-[#4C1526]/20 bg-[#FBF7EF] text-[#4C1526] hover:bg-[#E8B25A]/25"
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-700" />
                              <span>In Draft Order</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-4 w-4" />
                              <span>Add {item.recommended_qty} {item.unit} to Draft</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <div className="mt-4 flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-slate-50 text-xs font-bold text-slate-600">
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          <span>No reorder needed right now</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
