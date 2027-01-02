import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ClipboardList, MessageSquareWarning, RefreshCw } from "lucide-react";
import { getOrders } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { ScrollItem } from "../components/MotionPrimitives";
import { formatNum, translateProductName, translateUnit, useLanguage } from "../i18n";

const STATUS_STYLE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  accepted: "bg-[#FFF5F5] text-[#B91C1C] border-[#FECACA]",
  query: "bg-rose-50 text-rose-700 border-rose-200",
  delivered: "bg-[#B91C1C] text-white border-[#B91C1C]",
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
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-3 border-b border-[#E2E8F0] pb-5 text-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">{t.orders.title}</h1>
          <span className="stockpal-heading-rule mx-auto" />
          <p className="mt-2 text-base text-[#475569]">{t.orders.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#B91C1C] hover:border-[#B91C1C]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>{t.common.refresh}</span>
        </button>
      </div>

      {/* Filter Pills */}
      {orders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `${t.orders.all} (${formatNum(orders.length, lang)})` },
            {
              id: "pending",
              label: `${t.orders.pending} (${formatNum(orders.filter((o) => o.status !== "delivered").length, lang)})`,
            },
            {
              id: "delivered",
              label: `${t.orders.delivered} (${formatNum(orders.filter((o) => o.status === "delivered").length, lang)})`,
            },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`relative min-h-[38px] rounded-full px-4 text-sm font-bold transition-colors ${
                  active
                    ? "text-white"
                    : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#B91C1C]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="orders-filter-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#B91C1C] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadOrders} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="stockpal-surface rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF5F5] text-[#B91C1C]">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-xl font-bold text-[#0F172A]">{t.orders.emptyTitle}</h2>
          <p className="mt-1 text-base text-[#64748B]">{t.orders.emptySub}</p>
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="mt-5 inline-flex min-h-[46px] items-center rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white hover:bg-[#881313]"
          >
            {t.orders.speakBtn}
          </button>
        </div>
      ) : (
        <div className="stockpal-surface divide-y divide-[#F1F5F9] rounded-3xl overflow-hidden">
          {filtered.map((order) => {
            const stepIdx =
              order.status === "delivered" ? 3 : order.status === "accepted" ? 2 : 1;
            return (
              <ScrollItem key={order.id}>
                <div className="p-5 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#0F172A]">
                        {t.orders.orderPrefix}{formatNum(order.id, lang, { useGrouping: false })}
                      </h2>
                      <p className="text-sm text-[#64748B]">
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
                  <p className="text-base font-semibold text-[#0F172A]">
                    {order.items
                      .map(
                        (item) =>
                          `${translateProductName(item.name, lang, [], item.name_hi)} (${formatNum(item.qty, lang)} ${translateUnit(item.unit, lang)})`
                      )
                      .join(", ")}
                  </p>

                  {/* Simple 3-step visual tracking */}
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-[#B91C1C]">● {t.orders.steps.placed}</span>
                    <span className={`h-0.5 flex-1 ${stepIdx >= 2 ? "bg-[#B91C1C]" : "bg-[#E2E8F0]"}`} />
                    <span className={stepIdx >= 2 ? "text-[#B91C1C]" : "text-[#94A3B8]"}>
                      ● {t.orders.steps.accepted}
                    </span>
                    <span className={`h-0.5 flex-1 ${stepIdx >= 3 ? "bg-[#B91C1C]" : "bg-[#E2E8F0]"}`} />
                    <span className={stepIdx >= 3 ? "text-[#B91C1C]" : "text-[#94A3B8]"}>
                      ● {t.orders.steps.delivered}
                    </span>
                  </div>

                  {order.note && (
                    <div className="flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-amber-900">
                      <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        {t.orders.distributorNote}: {order.note}
                      </span>
                    </div>
                  )}
                </div>
              </ScrollItem>
            );
          })}
        </div>
      )}
    </div>
  );
}
