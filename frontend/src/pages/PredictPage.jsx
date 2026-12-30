import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { getProductForecast, getStockHealth } from "../api";
import DemandChart from "../components/DemandChart";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";
import { useLanguage } from "../i18n";

export default function PredictPage() {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [items, setItems] = useState([]);
  const [horizonDays, setHorizonDays] = useState(7);
  const [selectedId, setSelectedId] = useState(null);
  const [forecastDetail, setForecastDetail] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadProductDetail(pid) {
    try {
      const fc = await getProductForecast(pid);
      setForecastDetail(fc);
    } catch {
      setForecastDetail(null);
    }
  }

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const h = await getStockHealth();
      const list = h?.items || [];
      setItems(list);
      if (list.length > 0) {
        const firstId = list[0].product_id;
        setSelectedId(firstId);
        await loadProductDetail(firstId);
      } else {
        setForecastDetail(null);
      }
    } catch (err) {
      setError(err?.message || "Could not load stock predictions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function demandForHorizon(item) {
    if (horizonDays === 3) return item.predicted_demand_3d;
    if (horizonDays === 14) return item.predicted_demand_14d;
    return item.predicted_demand_7d;
  }

  function buildPlainMessage(item) {
    if (item.data_source === "none" && item.current_stock > 0 && item.recommended_qty <= 0) {
      return t.predict.noDataYet;
    }
    if (item.current_stock <= 0) {
      return lang === "hi"
        ? `${item.name} ${t.predict.alreadyEmpty}${item.recommended_qty > 0 ? ` कम से कम ${item.recommended_qty} ${item.unit} मंगाएं।` : ""}`
        : `${item.name} ${t.predict.alreadyEmpty}${item.recommended_qty > 0 ? ` Consider ordering ${item.recommended_qty} ${item.unit}.` : ""}`;
    }
    if (item.days_until_stockout !== null && item.days_until_stockout <= horizonDays) {
      const daysRounded = Math.max(1, Math.round(item.days_until_stockout));
      return lang === "hi"
        ? `${item.name} लगभग ${daysRounded} ${t.predict.daysWord} में खत्म हो सकता है।${item.recommended_qty > 0 ? ` कम से कम ${item.recommended_qty} ${item.unit} और खरीदें।` : ""}`
        : `${item.name} ${t.predict.mayRunOutIn} ${daysRounded} ${t.predict.daysWord}.${item.recommended_qty > 0 ? ` Consider ordering ${item.recommended_qty} ${item.unit}.` : ""}`;
    }
    if (item.recommended_qty > 0) {
      return lang === "hi"
        ? `${t.predict.needMorePrefix} ${horizonDays} ${t.predict.daysWord} में ${item.recommended_qty} ${item.unit} ${item.name} ${t.predict.moreSuffix}`
        : `${t.predict.needMorePrefix} ${item.recommended_qty} ${item.unit} ${t.predict.moreSuffix} ${horizonDays} ${t.predict.daysWord}.`;
    }
    return `${t.predict.sufficientStock} ${horizonDays} ${t.predict.daysWord}.`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.predict.title}</h1>
          <p className="mt-0.5 text-base text-[#5A685D]">{t.predict.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#DCE3D5] bg-[#F5EFE0] p-1">
            {[
              { d: 3, label: t.predict.days3 },
              { d: 7, label: t.predict.days7 },
              { d: 14, label: t.predict.days14 },
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => setHorizonDays(opt.d)}
                className={`min-h-[38px] rounded-full px-4 text-sm font-bold transition ${
                  horizonDays === opt.d
                    ? "bg-[#1E4D2B] text-white"
                    : "text-[#4A584E] hover:text-[#1E4D2B]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadAll}
            aria-label={t.common.refresh}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full border border-[#DCE3D5] bg-white text-[#1E4D2B]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAll} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-3">
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
        </div>
      ) : items.length === 0 ? (
        <div className="stockpal-surface rounded-2xl p-8 text-center">
          <h2 className="text-xl font-extrabold text-[#1E4D2B]">{t.predict.emptyTitle}</h2>
          <p className="mx-auto mt-2 max-w-lg text-base text-[#5A685D]">{t.predict.emptySub}</p>
          <button
            type="button"
            onClick={() => navigate("/inventory")}
            className="mt-5 inline-flex min-h-[46px] items-center rounded-full bg-[#1E4D2B] px-6 text-sm font-bold text-white"
          >
            {t.predict.goInventory}
          </button>
        </div>
      ) : (
        <>
          {/* Clean Human-Readable Prediction List */}
          <div className="space-y-3">
            {items.map((item) => {
              const isSelected = item.product_id === selectedId;
              const plainMsg = buildPlainMessage(item);
              const srcLabel =
                item.data_source === "recorded_sales"
                  ? t.predict.sourceSales
                  : item.data_source === "purchase_inferred"
                  ? t.predict.sourcePurchase
                  : t.predict.sourceNone;

              return (
                <div
                  key={item.product_id}
                  onClick={() => {
                    setSelectedId(item.product_id);
                    loadProductDetail(item.product_id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(item.product_id);
                      loadProductDetail(item.product_id);
                    }
                  }}
                  className={`stockpal-surface cursor-pointer rounded-2xl p-5 transition ${
                    isSelected ? "border-[#1E4D2B] ring-1 ring-[#1E4D2B]" : "hover:border-[#1E4D2B]/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-[#1F2922]">{item.name}</h2>
                        <StatusBadge status={item.status} />
                        {item.is_preliminary && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
                            {t.predict.preliminaryBadge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-base font-bold text-[#1E4D2B]">{plainMsg}</p>
                    </div>

                    <div className="flex flex-wrap gap-3 text-sm">
                      <div className="rounded-xl bg-[#F5EFE0] px-3.5 py-2 text-center">
                        <span className="block text-[11px] font-bold text-[#5A685D]">
                          {t.predict.currentStock}
                        </span>
                        <span className="font-extrabold text-[#1F2922]">
                          {item.current_stock} {item.unit}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#E5EFE3] px-3.5 py-2 text-center">
                        <span className="block text-[11px] font-bold text-[#1E4D2B]">
                          {t.predict.suggestedOrder}
                        </span>
                        <span className="font-extrabold text-[#1E4D2B]">
                          {item.recommended_qty > 0 ? `${item.recommended_qty} ${item.unit}` : "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-medium text-[#5A685D]">
                    <span>{srcLabel}</span>
                    {demandForHorizon(item) > 0 && (
                      <span>
                        {t.predict.neededForHorizon} ({horizonDays}d):{" "}
                        <strong className="text-[#1F2922]">
                          {demandForHorizon(item)} {item.unit}
                        </strong>
                      </span>
                    )}
                    {item.missing_info?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-800">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {item.missing_info[0]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Product Demand Visual + Optional Hidden Technical Metrics */}
          {forecastDetail && (
            <section className="stockpal-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#1F2922]">
                  {forecastDetail.product_name} — {horizonDays}d Trend
                </h2>
                {forecastDetail.model_comparison?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAdvanced((v) => !v)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-3.5 text-xs font-bold text-[#1F2922]"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[#1E4D2B]" />
                    <span>
                      {showAdvanced ? t.predict.advancedToggleHide : t.predict.advancedToggleShow}
                    </span>
                    {showAdvanced ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              <DemandChart
                historicalSeries={forecastDetail.historical_series}
                predictedWeekly={forecastDetail.weekly_forecast}
                horizonDays={horizonDays}
                unit={forecastDetail.unit}
              />

              {showAdvanced && forecastDetail.model_comparison?.length > 0 && (
                <div className="border-t border-[#ECEEE6] pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5A685D]">
                    {t.predict.backtestHeading}
                  </h3>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#DCE3D5] text-xs text-[#5A685D]">
                          <th className="py-2 pr-3">Model</th>
                          <th className="py-2 pr-3">MAE</th>
                          <th className="py-2 pr-3">RMSE</th>
                          <th className="py-2 pr-3">WAPE</th>
                          <th className="py-2">Next Week</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEEE6]">
                        {forecastDetail.model_comparison.map((row) => {
                          const isBest = row.model === forecastDetail.selected_model;
                          return (
                            <tr key={row.model} className={isBest ? "bg-[#E5EFE3]/60 font-bold" : ""}>
                              <td className="py-2 pr-3 capitalize">
                                {row.model.replace(/_/g, " ")} {isBest && "★"}
                              </td>
                              <td className="py-2 pr-3">{row.mae}</td>
                              <td className="py-2 pr-3">{row.rmse}</td>
                              <td className="py-2 pr-3">{row.wape}%</td>
                              <td className="py-2">{row.weekly_prediction} {forecastDetail.unit}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
