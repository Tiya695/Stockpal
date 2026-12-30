import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, MessageSquareWarning, RefreshCw } from "lucide-react";
import { getOrders } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { useLanguage } from "../i18n";

const STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-900 border-amber-200",
  accepted: "bg-[#E5EFE3] text-[#1E4D2B] border-[#DCE3D5]",
  query: "bg-red-50 text-red-800 border-red-200",
  delivered: "bg-[#1E4D2B] text-white border-[#1E4D2B]",
};

export default function OrdersPage() {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadOrders() {
    setLoading(true);
    setError("");
    try {
      const data = await getOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  const filtered =
    filter === "all"
      ? orders
      : filter === "delivered"
      ? orders.filter((o) => o.status === "delivered")
      : orders.filter((o) => o.status !== "delivered");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.orders.title}</h1>
          <p className="mt-0.5 text-base text-[#5A685D]">{t.orders.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DCE3D5] bg-white px-4 text-sm font-bold text-[#1E4D2B]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>{t.common.refresh}</span>
        </button>
      </div>

      {/* Filter Pills */}
      {orders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `${t.orders.all} (${orders.length})` },
            {
              id: "pending",
              label: `${t.orders.pending} (${orders.filter((o) => o.status !== "delivered").length})`,
            },
            {
              id: "delivered",
              label: `${t.orders.delivered} (${orders.filter((o) => o.status === "delivered").length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] rounded-full px-4 text-sm font-bold ${
                filter === tab.id
                  ? "bg-[#1E4D2B] text-white"
                  : "border border-[#DCE3D5] bg-white text-[#4A584E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadOrders} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="stockpal-surface rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E5EFE3] text-[#1E4D2B]">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#1F2922]">{t.orders.emptyTitle}</h2>
          <p className="mt-1 text-base text-[#5A685D]">{t.orders.emptySub}</p>
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="mt-5 inline-flex min-h-[46px] items-center rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white"
          >
            {t.orders.speakBtn}
          </button>
        </div>
      ) : (
        <div className="stockpal-surface divide-y divide-[#ECEEE6] rounded-2xl">
          {filtered.map((order) => {
            const stepIdx =
              order.status === "delivered" ? 3 : order.status === "accepted" ? 2 : 1;
            return (
              <div key={order.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#1F2922]">
                      {t.orders.orderPrefix}{order.id}
                    </h2>
                    <p className="text-sm text-[#5A685D]">
                      {new Date(order.created_at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold ${
                      STATUS_STYLE[order.status] || STATUS_STYLE.pending
                    }`}
                  >
                    {t.orders.statusLabels?.[order.status] || order.status}
                  </span>
                </div>

                {/* Simple product summary */}
                <p className="text-base font-semibold text-[#1F2922]">
                  {order.items.map((item) => `${item.name} (${item.qty} ${item.unit})`).join(", ")}
                </p>

                {/* Simple 3-step visual tracking */}
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="text-[#1E4D2B]">● {t.orders.steps.placed}</span>
                  <span className={`h-0.5 flex-1 ${stepIdx >= 2 ? "bg-[#1E4D2B]" : "bg-[#DCE3D5]"}`} />
                  <span className={stepIdx >= 2 ? "text-[#1E4D2B]" : "text-[#8B978E]"}>
                    ● {t.orders.steps.accepted}
                  </span>
                  <span className={`h-0.5 flex-1 ${stepIdx >= 3 ? "bg-[#1E4D2B]" : "bg-[#DCE3D5]"}`} />
                  <span className={stepIdx >= 3 ? "text-[#1E4D2B]" : "text-[#8B978E]"}>
                    ● {t.orders.steps.delivered}
                  </span>
                </div>

                {order.note && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-amber-950">
                    <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      {t.orders.distributorNote}: {order.note}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
