import { useEffect, useState } from "react";
import { AlertCircle, Lightbulb, RefreshCw, TrendingUp } from "lucide-react";
import { explainInsights } from "../api";
import ErrorBanner from "../components/ErrorBanner";

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
  { id: "hi", label: "हिन्दी" },
];

export default function InsightsPage() {
  const [language, setLanguage] = useState("en");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadInsights(lang = language) {
    setLoading(true);
    setError("");
    try {
      const res = await explainInsights({ language: lang });
      setData(res);
    } catch (err) {
      setError(err?.message || "Could not load AI explanations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInsights(language);
  }, [language]);

  const insights = data?.insights || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            <Lightbulb className="h-3.5 w-3.5" />
            Grounded Explainability (No Fabricated Numbers)
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">
            AI Insights & Explanations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#4C1526]/15 bg-white p-1">
            {LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLanguage(l.id)}
                className={`min-h-[40px] rounded-full px-3.5 text-xs font-extrabold transition ${
                  language === l.id
                    ? "bg-[#4C1526] text-[#FBF7EF]"
                    : "text-[#6B4A54] hover:text-[#4C1526]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => loadInsights(language)}
            aria-label="Refresh insights"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#4C1526]/20 bg-white text-[#4C1526]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => loadInsights(language)} onDismiss={() => setError("")} />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-[22px] bg-white" />
          ))}
        </div>
      ) : insights.length === 0 ? (
        <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-[#4C1526]">No recommendations to explain yet</h2>
          <p className="mt-1 text-base text-[#6B4A54]">
            Add historical invoices or speak an order to generate grounded recommendation insights.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {insights.map((ins) => (
            <article
              key={ins.product_id}
              className="stockpal-shadow flex flex-col justify-between rounded-[22px] border border-[#4C1526]/12 bg-white p-5 sm:p-6 space-y-4"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-[#4C1526]">{ins.product_name}</h2>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#E8B25A]/25 px-3 py-0.5 text-xs font-extrabold uppercase text-[#4C1526]">
                      {ins.confidence} confidence
                    </span>
                    <span className="rounded-full bg-[#FBF7EF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#6B4A54]">
                      {ins.mode}
                    </span>
                  </div>
                </div>

                <div className="mt-3 rounded-2xl border border-[#E8B25A]/60 bg-[#FBF7EF] p-4 text-base font-semibold text-[#1C0D12]">
                  &ldquo;{ins.explanation}&rdquo;
                </div>

                <dl className="mt-4 space-y-2.5 text-sm">
                  <div>
                    <dt className="font-extrabold text-[#4C1526]">Why recommended</dt>
                    <dd className="text-[#6B4A54]">{ins.why_recommended}</dd>
                  </div>
                  <div>
                    <dt className="font-extrabold text-[#4C1526]">Historical basis</dt>
                    <dd className="text-[#6B4A54]">{ins.historical_basis}</dd>
                  </div>
                  <div>
                    <dt className="font-extrabold text-rose-800">If not reordered</dt>
                    <dd className="text-rose-900">{ins.consequence_if_skipped}</dd>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <TrendingUp className="h-4 w-4 text-[#9B6B16]" />
                    <span className="font-bold text-[#1C0D12]">Trend: {ins.demand_trend}</span>
                  </div>
                </dl>
              </div>

              {ins.missing_info?.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <AlertCircle className="h-4 w-4 text-amber-700" />
                    <span>Missing information affecting confidence</span>
                  </div>
                  <ul className="mt-1 list-disc pl-5">
                    {ins.missing_info.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
