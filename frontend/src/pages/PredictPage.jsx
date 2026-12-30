import { useEffect, useState } from "react";
import { Activity, AlertCircle, BarChart3, Lightbulb, RefreshCw } from "lucide-react";
import { explainInsights, getProductForecast, getStockHealth } from "../api";
import DemandChart from "../components/DemandChart";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";

export default function PredictPage() {
  const [items, setItems] = useState([]);
  const [horizonDays, setHorizonDays] = useState(7);
  const [selectedId, setSelectedId] = useState(null);
  const [forecastDetail, setForecastDetail] = useState(null);
  const [insightDetail, setInsightDetail] = useState(null);
  const [language, setLanguage] = useState("en");
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadProductDetail(pid, lang = language) {
    setChartLoading(true);
    try {
      const [fc, ins] = await Promise.all([
        getProductForecast(pid),
        explainInsights({ product_id: pid, language: lang }).catch(() => null),
      ]);
      setForecastDetail(fc);
      setInsightDetail(ins?.insights?.[0] || null);
    } catch (err) {
      setError(err?.message || "Failed to load product forecast.");
    } finally {
      setChartLoading(false);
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
        await loadProductDetail(firstId, language);
      } else {
        setForecastDetail(null);
        setInsightDetail(null);
      }
    } catch (err) {
      setError(err?.message || "Could not load predictive stock intelligence.");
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            <Activity className="h-3.5 w-3.5" />
            Real-Data Forecasting & Stockout Risk
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">
            Predictive Stock Intelligence
          </h1>
          <p className="text-sm text-[#6B4A54]">
            Distinguishes recorded shop sales from purchase-invoice estimates and labels preliminary forecasts clearly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#4C1526]/15 bg-white p-1">
            {[3, 7, 14].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setHorizonDays(d)}
                className={`min-h-[40px] rounded-full px-4 text-sm font-extrabold transition ${
                  horizonDays === d
                    ? "bg-[#4C1526] text-[#FBF7EF]"
                    : "text-[#6B4A54] hover:text-[#4C1526]"
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadAll}
            aria-label="Refresh predictions"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#4C1526]/20 bg-white text-[#4C1526]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAll} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-4">
          <div className="h-64 animate-pulse rounded-[22px] bg-white" />
          <div className="h-48 animate-pulse rounded-[22px] bg-white" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center shadow-2xs">
          <h2 className="text-xl font-extrabold text-[#4C1526]">
            Insufficient historical data for predictions
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-base text-[#6B4A54]">
            Your shop has no recorded sales or purchase invoices yet. Add opening stock, record sales,
            or upload purchase invoices in <strong>Inventory</strong> to generate real forecasts.
          </p>
        </div>
      ) : (
        <>
          {forecastDetail && (
            <section className="rounded-[22px] border border-[#4C1526]/12 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase text-[#6B4A54]">
                    {horizonDays}-Day Forecast • Source:{" "}
                    {forecastDetail.data_source === "recorded_sales"
                      ? "Recorded Shop Sales"
                      : forecastDetail.data_source === "purchase_inferred"
                      ? "Purchase-Inferred Estimate"
                      : "Insufficient Data"}
                  </span>
                  <h2 className="text-xl font-extrabold text-[#4C1526]">
                    {forecastDetail.product_name}{" "}
                    {forecastDetail.data_points > 0 && (
                      <span className="text-sm font-bold text-[#6B4A54]">
                        • Model: {forecastDetail.selected_model.replace(/_/g, " ")}
                      </span>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-[#6B4A54]">{forecastDetail.reason}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#E8B25A]/25 px-3 py-1 text-xs font-extrabold uppercase text-[#4C1526]">
                    Confidence: {forecastDetail.confidence}
                  </span>
                  {forecastDetail.is_preliminary && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                      Preliminary ({forecastDetail.data_points} wk)
                    </span>
                  )}
                </div>
              </div>

              {chartLoading ? (
                <div className="h-52 animate-pulse rounded-2xl bg-[#FBF7EF]" />
              ) : (
                <DemandChart
                  historicalSeries={forecastDetail.historical_series}
                  predictedWeekly={forecastDetail.weekly_forecast}
                  horizonDays={horizonDays}
                  unit={forecastDetail.unit}
                />
              )}

              {/* Integrated Explainability Card */}
              {insightDetail && (
                <div className="rounded-2xl border border-[#4C1526]/12 bg-[#FBF7EF]/75 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#4C1526]">
                      <Lightbulb className="h-4 w-4 text-[#9B6B16]" />
                      <span>Why & What Happens If Skipped</span>
                    </div>
                    <div className="flex gap-1">
                      {["en", "hinglish", "hi"].map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            setLanguage(lang);
                            loadProductDetail(selectedId, lang);
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            language === lang
                              ? "bg-[#4C1526] text-white"
                              : "bg-white text-[#4C1526] border border-[#4C1526]/15"
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-[#1C0D12]">{insightDetail.explanation}</p>
                  <p className="text-xs text-[#6B4A54]">{insightDetail.historical_basis}</p>
                  <p className="text-xs font-semibold text-rose-800">{insightDetail.consequence_if_skipped}</p>
                </div>
              )}

              {forecastDetail.model_comparison?.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-[#4C1526]">
                    <BarChart3 className="h-4 w-4" />
                    <span>Walk-Forward Backtest Comparison</span>
                  </h3>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#4C1526]/12 text-xs uppercase text-[#6B4A54]">
                          <th className="py-2 pr-3">Model</th>
                          <th className="py-2 pr-3">MAE</th>
                          <th className="py-2 pr-3">RMSE</th>
                          <th className="py-2 pr-3">WAPE</th>
                          <th className="py-2">Next Week ({forecastDetail.unit})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#4C1526]/8">
                        {forecastDetail.model_comparison.map((row) => {
                          const isBest = row.model === forecastDetail.selected_model;
                          return (
                            <tr key={row.model} className={isBest ? "bg-[#E8B25A]/15 font-bold" : ""}>
                              <td className="py-2 pr-3 capitalize">
                                {row.model.replace(/_/g, " ")} {isBest && "★"}
                              </td>
                              <td className="py-2 pr-3">{row.mae}</td>
                              <td className="py-2 pr-3">{row.rmse}</td>
                              <td className="py-2 pr-3">{row.wape}%</td>
                              <td className="py-2">{row.weekly_prediction}</td>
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

          {/* Product-by-Product Predictive Cards */}
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-[#4C1526]">
              Tracked Products — Click any product to inspect forecast & backtest
            </h2>

            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => {
                const isSelected = item.product_id === selectedId;
                return (
                  <div
                    key={item.product_id}
                    onClick={() => {
                      setSelectedId(item.product_id);
                      loadProductDetail(item.product_id, language);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(item.product_id);
                        loadProductDetail(item.product_id, language);
                      }
                    }}
                    className={`cursor-pointer rounded-[20px] border bg-white p-5 shadow-2xs transition ${
                      isSelected
                        ? "border-[#4C1526] ring-2 ring-[#E8B25A]"
                        : "border-[#4C1526]/12 hover:border-[#4C1526]/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-extrabold text-[#1C0D12]">{item.name}</h3>
                        <p className="text-xs font-semibold text-[#6B4A54]">
                          Confidence: <span className="uppercase">{item.confidence}</span> •{" "}
                          {item.data_source.replace(/_/g, " ")}
                          {item.is_preliminary ? " • Preliminary" : ""}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FBF7EF] p-3 text-xs">
                      <div>
                        <span className="text-[#6B4A54]">Current Stock</span>
                        <p className="text-sm font-extrabold text-[#4C1526]">
                          {item.current_stock} {item.unit}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B4A54]">Daily Use</span>
                        <p className="text-sm font-extrabold text-[#4C1526]">
                          {item.avg_daily_consumption > 0 ? `${item.avg_daily_consumption} ${item.unit}` : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B4A54]">{horizonDays}d Demand</span>
                        <p className="text-sm font-extrabold text-[#4C1526]">
                          {demandForHorizon(item) > 0 ? `${demandForHorizon(item)} ${item.unit}` : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B4A54]">Stockout Date</span>
                        <p className="text-sm font-extrabold text-[#1C0D12]">
                          {item.estimated_stockout_date || (item.days_until_stockout !== null ? `${item.days_until_stockout}d` : "—")}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B4A54]">Stockout Risk</span>
                        <p className="text-sm font-extrabold text-rose-800">
                          {item.stockout_probability !== null && item.stockout_probability !== undefined
                            ? `${Math.round(item.stockout_probability * 100)}%`
                            : "Unavailable"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#6B4A54]">Reorder Qty</span>
                        <p className="text-sm font-extrabold text-emerald-800">
                          {item.recommended_qty > 0 ? `${item.recommended_qty} ${item.unit}` : "—"}
                        </p>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs text-[#6B4A54]">{item.reason}</p>
                    {item.missing_info?.length > 0 && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-amber-800">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.missing_info[0]}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
