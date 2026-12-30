import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Check,
  ClipboardList,
  IndianRupee,
  Mic,
  Package,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { getOrders, getStockHealth, getSuggestions } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";
import { useLanguage } from "../i18n";

export default function HomePage({
  user,
  draftItems,
  onSeedDraftFromSuggestions,
  onToggleSuggestionInDraft,
}) {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [health, setHealth] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [hRes, sRes, oRes] = await Promise.all([
        getStockHealth(),
        getSuggestions(),
        getOrders().catch(() => []),
      ]);
      setHealth(hRes);
      setSuggestions(Array.isArray(sRes) ? sRes : []);
      setOrders(Array.isArray(oRes) ? oRes : []);
    } catch (err) {
      setError(err?.message || "Could not load dashboard.");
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
  const lowAndCritical = items.filter(
    (i) => i.status === "critical" || i.status === "low_stock"
  );
  const activeOrders = orders.filter((o) => o.status !== "delivered");
  const lowCount = (summary?.critical_count ?? 0) + (summary?.low_stock_count ?? 0);

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions — Clean Cream Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">
            {t.dashboard.greeting}, {user?.name || "Shopkeeper"}
          </h1>
          <p className="mt-1 text-base text-[#5A685D]">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white hover:bg-[#163B20]"
          >
            <Mic className="h-4 w-4" />
            <span>{t.dashboard.speakBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/smartcash")}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#DCE3D5] bg-[#E5EFE3] px-5 text-sm font-bold text-[#1E4D2B] hover:bg-[#D6E7D4]"
          >
            <Wallet className="h-4 w-4" />
            <span>{t.dashboard.smartcashBtn}</span>
          </button>
          {suggestions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (draftItems.length === 0) onSeedDraftFromSuggestions(suggestions);
                navigate("/review");
              }}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-[#DCE3D5] bg-white px-4 text-sm font-bold text-[#1F2922] hover:bg-[#F5EFE0]"
            >
              <span>{t.dashboard.reviewBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={loadDashboard}
            aria-label={t.common.refresh}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#DCE3D5] bg-white text-[#1E4D2B] hover:bg-[#E5EFE3]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </section>

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <>
          {/* 4 Simple Shop Summary Tiles (Matching Reference) */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="stockpal-surface rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#5A685D]">
                <Package className="h-4 w-4 text-[#1E4D2B]" />
                <span>{t.dashboard.totalProducts}</span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#1F2922]">
                {summary?.tracked_products ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3]/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E4D2B]">
                <IndianRupee className="h-4 w-4" />
                <span>{t.dashboard.inventoryValue}</span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#1E4D2B]">
                {summary?.estimated_inventory_value !== null &&
                summary?.estimated_inventory_value !== undefined
                  ? `₹${summary.estimated_inventory_value.toLocaleString("en-IN", {
                      maximumFractionDigits: 0,
                    })}`
                  : t.dashboard.notPriced}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>{t.dashboard.lowStockItems}</span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-amber-950">{lowCount}</p>
            </div>

            <div className="stockpal-surface rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#5A685D]">
                <ClipboardList className="h-4 w-4 text-[#1E4D2B]" />
                <span>{t.dashboard.pendingOrders}</span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#1F2922]">
                {summary?.pending_orders_count ?? 0}
              </p>
            </div>
          </section>

          {/* Important Shop Updates / Urgent Alerts */}
          {lowAndCritical.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base font-extrabold text-[#1F2922]">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <span>{t.dashboard.criticalTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/predict")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1E4D2B] px-4 text-xs font-bold text-white hover:bg-[#163B20]"
                >
                  <span>{t.dashboard.viewPredict}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="divide-y divide-amber-200/70 rounded-xl bg-white px-4">
                {lowAndCritical.slice(0, 5).map((item) => {
                  const selected = isInDraft(item.product_id);
                  return (
                    <div
                      key={item.product_id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <StatusBadge status={item.status} />
                        <div>
                          <p className="text-base font-bold text-[#1F2922]">
                            {item.name} {t.dashboard.runningLowMsg}
                          </p>
                          <p className="text-sm text-[#5A685D]">
                            {t.dashboard.onlyLeft} {item.current_stock} {item.unit}{" "}
                            {t.dashboard.leftInStock}
                            {item.days_until_stockout !== null
                              ? ` (~${item.days_until_stockout} ${t.dashboard.daysLeft})`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {item.recommended_qty > 0 && (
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
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold ${
                            selected
                              ? "bg-[#E5EFE3] text-[#1E4D2B]"
                              : "bg-[#1E4D2B] text-white hover:bg-[#163B20]"
                          }`}
                        >
                          {selected ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {selected
                              ? t.dashboard.inOrder
                              : `${t.dashboard.addToOrder} ${item.recommended_qty} ${item.unit}`}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Onboarding Empty State for Fresh Accounts */}
          {items.length === 0 ? (
            <section className="stockpal-surface rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-[#1E4D2B]">
                  {t.dashboard.emptyTitle}
                </h2>
                <p className="mt-1 text-base text-[#5A685D]">{t.dashboard.emptySub}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="stockpal-cream-panel rounded-xl p-4">
                  <p className="text-sm font-extrabold text-[#1E4D2B]">{t.dashboard.step1Title}</p>
                  <p className="mt-1 text-sm text-[#5A685D]">{t.dashboard.step1Desc}</p>
                </div>
                <div className="stockpal-cream-panel rounded-xl p-4">
                  <p className="text-sm font-extrabold text-[#1E4D2B]">{t.dashboard.step2Title}</p>
                  <p className="mt-1 text-sm text-[#5A685D]">{t.dashboard.step2Desc}</p>
                </div>
                <div className="stockpal-cream-panel rounded-xl p-4">
                  <p className="text-sm font-extrabold text-[#1E4D2B]">{t.dashboard.step3Title}</p>
                  <p className="mt-1 text-sm text-[#5A685D]">{t.dashboard.step3Desc}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/inventory")}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#1E4D2B] px-6 text-sm font-bold text-white hover:bg-[#163B20]"
                >
                  <Boxes className="h-4 w-4" />
                  <span>{t.dashboard.goInventory}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/speak")}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E5EFE3] px-6 text-sm font-bold text-[#1E4D2B] hover:bg-[#D6E7D4]"
                >
                  <Mic className="h-4 w-4" />
                  <span>{t.dashboard.goSpeak}</span>
                </button>
              </div>
            </section>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Simple Clean Product List */}
              <section className="stockpal-surface rounded-2xl p-5 lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[#1F2922]">
                    {t.dashboard.shopListTitle} ({items.length})
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: `${t.dashboard.filterAll} (${items.length})` },
                      { id: "critical", label: `${t.status.critical} (${summary?.critical_count ?? 0})` },
                      { id: "low_stock", label: `${t.status.low_stock} (${summary?.low_stock_count ?? 0})` },
                      { id: "healthy", label: `${t.status.healthy} (${summary?.healthy_count ?? 0})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`min-h-[36px] rounded-full px-3 text-xs font-bold transition ${
                          statusFilter === tab.id
                            ? "bg-[#1E4D2B] text-white"
                            : "bg-[#F5EFE0] text-[#4A584E] hover:bg-[#E5EFE3]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="divide-y divide-[#ECEEE6]">
                  {filteredItems.map((item) => {
                    const selected = isInDraft(item.product_id);
                    return (
                      <li
                        key={item.product_id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-base font-bold text-[#1F2922]">{item.name}</p>
                          <p className="text-sm text-[#5A685D]">
                            {t.dashboard.available}:{" "}
                            <strong className="text-[#1F2922]">
                              {item.current_stock} {item.unit}
                            </strong>
                            {item.cost_price !== null
                              ? ` • ₹${item.cost_price}/${item.unit}`
                              : ` • ${t.common.unitCostMissing}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <StatusBadge status={item.status} />
                          {item.recommended_qty > 0 && (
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
                              className={`inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 text-xs font-bold ${
                                selected
                                  ? "bg-[#E5EFE3] text-[#1E4D2B]"
                                  : "border border-[#DCE3D5] bg-white text-[#1E4D2B] hover:bg-[#E5EFE3]"
                              }`}
                            >
                              {selected ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {selected ? t.dashboard.inOrder : `${item.recommended_qty} ${item.unit}`}
                              </span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Simple Pending Orders Summary */}
              <section className="stockpal-surface rounded-2xl p-5 space-y-3 h-fit">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#1F2922]">
                    {t.dashboard.pendingTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate("/orders")}
                    className="text-xs font-bold text-[#1E4D2B] hover:underline"
                  >
                    {t.dashboard.viewAllOrders} →
                  </button>
                </div>

                {activeOrders.length === 0 ? (
                  <p className="rounded-xl bg-[#F5EFE0] p-4 text-sm text-[#5A685D]">
                    {t.dashboard.noPendingOrders}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#ECEEE6]">
                    {activeOrders.slice(0, 4).map((o) => (
                      <li key={o.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#1F2922]">
                            {t.orders.orderPrefix}{o.id}
                          </span>
                          <span className="rounded-full bg-[#E5EFE3] px-2.5 py-0.5 text-xs font-bold text-[#1E4D2B]">
                            {t.orders.statusLabels?.[o.status] || o.status}
                          </span>
                        </div>
                        <p className="text-sm text-[#5A685D]">
                          {o.items.map((it) => `${it.name} (${it.qty} ${it.unit})`).join(", ")}
                        </p>
                        <p className="text-xs text-[#7A877D]">
                          {new Date(o.created_at).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN")}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
