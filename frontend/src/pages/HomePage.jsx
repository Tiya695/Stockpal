import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Mic,
  PackageOpen,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getSuggestions } from "../api";
import ErrorBanner from "../components/ErrorBanner";

export default function HomePage({
  user,
  draftItems,
  onSeedDraftFromSuggestions,
  onToggleSuggestionInDraft,
}) {
  const navigate = useNavigate();
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadSuggestions() {
    setLoading(true);
    setError("");
    try {
      const data = await getSuggestions();
      setSuggestions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Could not load suggested reorder list.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSuggestions();
  }, []);

  function isInDraft(productId) {
    return draftItems.some((item) => item.product_id === productId);
  }

  function handleReviewAll() {
    if (draftItems.length === 0 && suggestions.length > 0) {
      onSeedDraftFromSuggestions(suggestions);
    }
    navigate("/review");
  }

  return (
    <div className="space-y-6">
      <section className="stockpal-hero-gradient relative overflow-hidden rounded-[24px] p-6 text-[#FBF7EF] shadow-[0_20px_50px_rgba(76,21,38,0.2)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#E8B25A]/45 bg-white/10 px-3.5 py-1 text-xs font-bold text-[#E8B25A]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>4-Week Forecast + Stock Estimate</span>
          </span>
          <button
            type="button"
            onClick={loadSuggestions}
            aria-label="Refresh suggestions"
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Namaste, {user?.name || "Shopkeeper"}
        </h1>
        <p className="mt-1.5 max-w-xl text-base text-[#FBF7EF]/90">
          {suggestions.length > 0
            ? `We suggest ${suggestions.length} items to restock today for ${user?.shop_name || "your shop"}. Speak changes in Hindi or Hinglish, then confirm.`
            : "Ready when you are. Speak or add items to build your next distributor order."}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#E8B25A] px-6 text-base font-extrabold text-[#2E0915] shadow-md transition hover:-translate-y-0.5 hover:bg-[#f0be6b]"
          >
            <Mic className="h-5 w-5" />
            <span>Speak order</span>
          </button>
          <button
            type="button"
            onClick={handleReviewAll}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full border border-white/35 bg-white/15 px-6 text-base font-bold text-white backdrop-blur-xs transition hover:bg-white/25"
          >
            <span>Review order</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      <ErrorBanner message={error} onRetry={loadSuggestions} onDismiss={() => setError("")} />

      <section aria-labelledby="suggested-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-[#4C1526]/8 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
              01 / Suggested Reorder
            </span>
            <h2 id="suggested-heading" className="mt-1 text-xl font-extrabold text-[#1C0D12]">
              Items running low this week
            </h2>
          </div>
          {suggestions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSeedDraftFromSuggestions(suggestions);
                navigate("/review");
              }}
              className="stockpal-liquid-btn inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs"
            >
              <span className="button-fill" aria-hidden="true" />
              <span>Use all suggestions</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-[20px] border border-[#4C1526]/10 bg-white p-5"
              />
            ))}
          </div>
        ) : suggestions.length === 0 ? (
          <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 text-center sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8B25A]/25 text-[#4C1526]">
              <PackageOpen className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-xl font-extrabold text-[#4C1526]">
              No past invoices yet for this shop
            </h3>
            <p className="mx-auto mt-2 max-w-md text-base text-[#6B4A54]">
              New shops never get guessed numbers. Record a voice note or add items directly in
              Review to place your first order.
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
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-[#4C1526]/20 bg-[#FBF7EF] px-6 text-base font-bold text-[#4C1526] hover:border-[#4C1526]"
              >
                <span>Add items manually</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {suggestions.map((item, idx) => {
              const selected = isInDraft(item.product_id);
              return (
                <motion.div
                  key={item.product_id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: idx * 0.04 }}
                  className={`stockpal-shadow flex flex-col justify-between rounded-[20px] border bg-white p-5 transition ${
                    selected ? "border-[#4C1526] ring-2 ring-[#E8B25A]/50" : "border-[#4C1526]/10"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-extrabold text-[#6B4A54]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3 className="text-xl font-extrabold text-[#1C0D12]">{item.name}</h3>
                      </div>
                      <span className="rounded-xl bg-[#4C1526] px-3.5 py-1.5 text-base font-extrabold text-[#E8B25A]">
                        {item.qty} {item.unit}
                      </span>
                    </div>

                    <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#FBF7EF] px-3 py-2 text-sm font-semibold text-[#4C1526]">
                      <TrendingUp className="h-4 w-4 shrink-0 text-[#9B6B16]" aria-hidden="true" />
                      <span>{item.reason}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleSuggestionInDraft(item)}
                    className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-base font-bold transition ${
                      selected
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-300"
                        : "bg-[#FBF7EF] text-[#4C1526] border border-[#4C1526]/20 hover:bg-[#E8B25A]/25"
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-5 w-5 text-emerald-700" />
                        <span>In draft order</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-5 w-5" />
                        <span>Add to draft</span>
                      </>
                    )}
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
