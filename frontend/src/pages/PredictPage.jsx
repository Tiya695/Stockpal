import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { getProductForecast, getStockHealth } from "../api";
import DemandChart from "../components/DemandChart";
import ErrorBanner from "../components/ErrorBanner";
import { FadeUp, ScrollItem } from "../components/MotionPrimitives";
import ProductVisual from "../components/ProductVisual";
import StatusBadge from "../components/StatusBadge";
import { formatNum, translateProductName, translateUnit, useLanguage } from "../i18n";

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
    const dispName = translateProductName(item.name, lang);
    const dispUnit = translateUnit(item.unit, lang);
    if (item.data_source === "none" && item.current_stock > 0 && item.recommended_qty <= 0) {
      return t.predict.noDataYet;
    }
    if (item.current_stock <= 0) {
      return lang === "hi"
        ? `${dispName} ${t.predict.alreadyEmpty}${item.recommended_qty > 0 ? ` कम से कम ${formatNum(item.recommended_qty, lang)} ${dispUnit} मंगाएं।` : ""}`
        : `${dispName} ${t.predict.alreadyEmpty}${item.recommended_qty > 0 ? ` Consider ordering ${item.recommended_qty} ${dispUnit}.` : ""}`;
    }
    if (item.days_until_stockout !== null && item.days_until_stockout <= horizonDays) {
      const daysRounded = Math.max(1, Math.round(item.days_until_stockout));
      return lang === "hi"
        ? `${dispName} लगभग ${formatNum(daysRounded, lang)} ${t.predict.daysWord} में खत्म हो सकता है।${item.recommended_qty > 0 ? ` कम से कम ${formatNum(item.recommended_qty, lang)} ${dispUnit} और खरीदें।` : ""}`
        : `${dispName} ${t.predict.mayRunOutIn} ${daysRounded} ${t.predict.daysWord}.${item.recommended_qty > 0 ? ` Consider ordering ${item.recommended_qty} ${dispUnit}.` : ""}`;
    }
    if (item.recommended_qty > 0) {
      return lang === "hi"
        ? `${t.predict.needMorePrefix} ${formatNum(horizonDays, lang)} ${t.predict.daysWord} में ${formatNum(item.recommended_qty, lang)} ${dispUnit} ${dispName} ${t.predict.moreSuffix}`
        : `${t.predict.needMorePrefix} ${item.recommended_qty} ${dispUnit} ${t.predict.moreSuffix} ${horizonDays} ${t.predict.daysWord}.`;
    }
    return `${t.predict.sufficientStock} ${formatNum(horizonDays, lang)} ${t.predict.daysWord}.`;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col items-center gap-4 border-b border-[#E2E8F0] pb-5 text-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            {t.predict.title}
          </h1>
          <p className="mt-1.5 text-base text-[#475569]">{t.predict.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div className="inline-flex rounded-full border border-[#E2E8F0] bg-white p-1 shadow-2xs">
            {[
              { d: 3, label: t.predict.days3 },
              { d: 7, label: t.predict.days7 },
              { d: 14, label: t.predict.days14 },
            ].map((opt) => {
              const active = horizonDays === opt.d;
              return (
                <button
                  key={opt.d}
                  type="button"
                  onClick={() => setHorizonDays(opt.d)}
                  className={`relative min-h-[38px] rounded-full px-4 text-sm font-semibold transition-colors ${
                    active ? "text-white" : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="predict-horizon-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#B91C1C] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={loadAll}
            aria-label={t.common.refresh}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#B91C1C] hover:border-[#B91C1C]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAll} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-3xl border border-[#E2E8F0] bg-white" />
          <div className="h-40 animate-pulse rounded-3xl border border-[#E2E8F0] bg-white" />
        </div>
      ) : items.length === 0 ? (
        <FadeUp>
          <div className="stockpal-surface rounded-3xl p-10 text-center">
            <h2 className="text-xl font-bold text-[#B91C1C]">{t.predict.emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-lg text-base text-[#64748B]">{t.predict.emptySub}</p>
            <button
              type="button"
              onClick={() => navigate("/inventory")}
              className="mt-5 inline-flex min-h-[46px] items-center rounded-full bg-[#B91C1C] px-6 text-sm font-semibold text-white hover:bg-[#881313]"
            >
              {t.predict.goInventory}
            </button>
          </div>
        </FadeUp>
      ) : (
        <>
          {/* Spacious, Well-Proportioned Prediction Cards */}
          <div className="grid gap-4 lg:grid-cols-2">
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
                <ScrollItem key={item.product_id}>
                  <div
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
                    className={`stockpal-surface flex h-full cursor-pointer flex-col justify-between gap-5 rounded-3xl p-6 transition ${
                      isSelected
                        ? "border-[#B91C1C] ring-2 ring-[#B91C1C]/15"
                        : "hover:border-[#FCA5A5]"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <ProductVisual name={item.name} category={item.category} size="sm" />
                          <h2 className="text-lg font-bold text-[#0F172A]">
                            {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                          </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={item.status} />
                          {item.is_preliminary && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                              {t.predict.preliminaryBadge}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-[15px] font-medium leading-relaxed text-[#334155]">
                        {plainMsg}
                      </p>
                    </div>

                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                          <span className="block text-xs font-semibold text-[#64748B]">
                            {t.predict.currentStock}
                          </span>
                          <span className="mt-1 block text-lg font-bold text-[#0F172A]">
                            {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}
                          </span>
                        </div>
                        <div className="rounded-2xl border border-[#FECACA] bg-[#FFF5F5] px-4 py-3">
                          <span className="block text-xs font-semibold text-[#B91C1C]">
                            {t.predict.suggestedOrder}
                          </span>
                          <span className="mt-1 block text-lg font-bold text-[#B91C1C]">
                            {item.recommended_qty > 0
                              ? `${formatNum(item.recommended_qty, lang)} ${translateUnit(item.unit, lang)}`
                              : "—"}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-xs font-medium text-[#64748B]">
                        <span>{srcLabel}</span>
                        {demandForHorizon(item) > 0 && (
                          <span>
                            {t.predict.neededForHorizon} ({formatNum(horizonDays, lang)} {t.predict.daysWord}):{" "}
                            <strong className="text-[#0F172A]">
                              {formatNum(demandForHorizon(item), lang)} {translateUnit(item.unit, lang)}
                            </strong>
                          </span>
                        )}
                      </div>

                      {item.missing_info?.length > 0 && (
                        <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.missing_info[0]}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </ScrollItem>
              );
            })}
          </div>

          {/* Selected Product Demand Visual + Optional Hidden Technical Metrics */}
          {forecastDetail && (
            <FadeUp>
              <section className="stockpal-surface rounded-3xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      {translateProductName(forecastDetail.product_name, lang, [], forecastDetail.name_hi)} — {formatNum(horizonDays, lang)} {t.predict.daysWord}
                    </h2>
                  </div>
                  {forecastDetail.model_comparison?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0F172A] hover:border-[#B91C1C]"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-[#B91C1C]" />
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
                  <div className="border-t border-[#F1F5F9] pt-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      {t.predict.backtestHeading}
                    </h3>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[480px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                            <th className="py-2.5 pr-3">Model</th>
                            <th className="py-2.5 pr-3">MAE</th>
                            <th className="py-2.5 pr-3">RMSE</th>
                            <th className="py-2.5 pr-3">WAPE</th>
                            <th className="py-2.5">Next Week</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {forecastDetail.model_comparison.map((row) => {
                            const isBest = row.model === forecastDetail.selected_model;
                            return (
                              <tr key={row.model} className={isBest ? "bg-[#FFF5F5] font-bold text-[#B91C1C]" : ""}>
                                <td className="py-2.5 pr-3 capitalize">
                                  {row.model.replace(/_/g, " ")} {isBest && "★"}
                                </td>
                                <td className="py-2.5 pr-3">{formatNum(row.mae, lang)}</td>
                                <td className="py-2.5 pr-3">{formatNum(row.rmse, lang)}</td>
                                <td className="py-2.5 pr-3">{formatNum(row.wape, lang)}%</td>
                                <td className="py-2.5">{formatNum(row.weekly_prediction, lang)} {translateUnit(forecastDetail.unit, lang)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            </FadeUp>
          )}
        </>
      )}
    </div>
  );
}
