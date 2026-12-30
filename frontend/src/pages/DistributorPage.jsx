import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Layers,
  PackageCheck,
  RefreshCw,
  Store,
  TrendingUp,
} from "lucide-react";
import { getCollectiveDemand, getOrders, patchOrder } from "../api";
import ErrorBanner from "../components/ErrorBanner";

const STATUS_FILTERS = ["all", "pending", "accepted", "query", "delivered"];

export default function DistributorPage() {
  const [orders, setOrders] = useState([]);
  const [collective, setCollective] = useState(null);
  const [filter, setFilter] = useState("all");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [ordData, colData] = await Promise.all([
        getOrders(),
        getCollectiveDemand().catch(() => null),
      ]);
      setOrders(Array.isArray(ordData) ? ordData : []);
      setCollective(colData);
    } catch (err) {
      setError(err?.message || "Could not load distributor intelligence.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleAction(orderId, status, customNote = null) {
    setBusyId(orderId);
    setError("");
    setSuccessMsg("");
    try {
      const noteText =
        customNote !== null
          ? customNote
          : (notes[orderId] || "").trim() || undefined;
      const updated = await patchOrder(orderId, { status, note: noteText });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: updated.status, note: updated.note ?? o.note } : o
        )
      );
      setSuccessMsg(`Order #${orderId} updated to ${updated.status}.`);
    } catch (err) {
      setError(err?.message || "Failed to update order status.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const colItems = collective?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-[#E5EFE3] px-3 py-0.5 text-xs font-bold text-[#1E4D2B]">
            Distributor Portal
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#1F2922] sm:text-3xl">
            Wholesale Command Centre
          </h1>
          <p className="text-base text-[#5A685D]">
            Aggregated demand across participating shops + incoming orders.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DCE3D5] bg-white px-4 text-sm font-bold text-[#1E4D2B]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {collective && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="stockpal-surface rounded-2xl p-4">
            <span className="text-xs font-bold text-[#5A685D]">Connected Shops</span>
            <p className="mt-1 text-2xl font-extrabold text-[#1F2922]">{collective.total_shops}</p>
          </div>
          <div className="rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3]/70 p-4">
            <span className="text-xs font-bold text-[#1E4D2B]">Pending / Accepted</span>
            <p className="mt-1 text-2xl font-extrabold text-[#1E4D2B]">
              {collective.pending_orders_count} / {collective.accepted_orders_count}
            </p>
          </div>
          <div className="stockpal-surface rounded-2xl p-4">
            <span className="text-xs font-bold text-[#5A685D]">Rising Demand</span>
            <p className="mt-1 text-2xl font-extrabold text-[#1F2922]">
              {collective.products_increasing_demand}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <span className="text-xs font-bold text-amber-900">Need Replenishment</span>
            <p className="mt-1 text-2xl font-extrabold text-amber-950">
              {collective.products_needing_replenishment}
            </p>
          </div>
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3] px-4 py-3 text-sm font-bold text-[#1E4D2B]"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Collective Demand Section */}
      <section aria-labelledby="collective-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-[#1E4D2B]" />
          <h2 id="collective-heading" className="text-xl font-extrabold text-[#1F2922]">
            Collective Demand Across Participating Shops (Anonymized)
          </h2>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : colItems.length === 0 ? (
          <div className="stockpal-surface rounded-2xl p-6 text-center text-sm font-semibold text-[#5A685D]">
            No collective demand signals recorded yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {colItems.map((item) => (
              <div key={item.product_id} className="stockpal-surface rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#1F2922]">{item.product_name}</h3>
                    <p className="text-xs font-semibold text-[#5A685D]">
                      Across {item.participating_shops_count} shop(s) • Stock:{" "}
                      <strong>
                        {item.distributor_stock} {item.unit}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.increasing_demand && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        <TrendingUp className="h-3 w-3" /> Rising
                      </span>
                    )}
                    {item.needs_replenishment && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
                        <AlertTriangle className="h-3 w-3" /> Replenish
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F5EFE0] p-3 text-xs">
                  <div>
                    <span className="text-[#5A685D]">Predicted 7d</span>
                    <p className="text-sm font-extrabold text-[#1E4D2B]">
                      {item.combined_predicted_7d_qty} {item.unit}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#5A685D]">Pending Orders</span>
                    <p className="text-sm font-extrabold text-[#1F2922]">
                      {item.pending_order_qty} {item.unit}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#5A685D]">Combined Need</span>
                    <p className="text-sm font-extrabold text-[#1E4D2B]">
                      {item.total_required_qty} {item.unit}
                    </p>
                  </div>
                </div>

                {item.shop_breakdown?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {item.shop_breakdown.map((sb) => (
                      <span
                        key={sb.shop_label}
                        className="rounded-lg border border-[#DCE3D5] bg-[#FBF7EC] px-2.5 py-1 font-semibold text-[#1E4D2B]"
                      >
                        {sb.shop_label}: {Math.max(sb.predicted_7d_qty, sb.pending_qty)} {item.unit}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Incoming Orders Section */}
      <section aria-labelledby="incoming-orders-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="incoming-orders-heading" className="text-xl font-extrabold text-[#1F2922]">
            Incoming Shop Orders
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`min-h-[38px] rounded-full px-4 text-xs font-bold uppercase transition ${
                  filter === s
                    ? "bg-[#1E4D2B] text-white"
                    : "border border-[#DCE3D5] bg-white text-[#4A584E]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-40 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="stockpal-surface rounded-2xl p-8 text-center">
            <p className="text-lg font-extrabold text-[#1E4D2B]">
              No {filter === "all" ? "" : filter} orders found
            </p>
            <p className="mt-1 text-base text-[#5A685D]">
              Shopkeeper confirmed orders will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((order) => (
              <div key={order.id} className="stockpal-surface rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ECEEE6] pb-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5EFE3] text-[#1E4D2B]">
                      <Store className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-[#1F2922]">
                        {order.shop_name} <span className="text-[#5A685D]">• #{order.id}</span>
                      </h3>
                      <p className="text-sm font-semibold text-[#5A685D]">
                        Phone: {order.shop_phone} • {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#E5EFE3] px-3.5 py-1 text-xs font-extrabold uppercase text-[#1E4D2B]">
                    {order.status}
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-[#ECEEE6]">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between py-2 text-base">
                      <span className="font-bold text-[#1F2922]">{item.name}</span>
                      <span className="font-extrabold text-[#1E4D2B]">
                        {item.qty} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.note && (
                  <p className="mt-2 rounded-xl bg-[#F5EFE0] px-3 py-2 text-sm font-bold text-[#1F2922]">
                    Saved note: {order.note}
                  </p>
                )}

                <div className="mt-4 space-y-3 border-t border-[#ECEEE6] pt-3">
                  <input
                    type="text"
                    value={notes[order.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [order.id]: e.target.value }))}
                    placeholder="Add note or suggest an alternative (e.g. Swap Basmati for Sona Masoori)"
                    className="min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3.5 text-base outline-none focus:border-[#1E4D2B] focus:bg-white"
                  />

                  <div className="grid gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleAction(order.id, "accepted")}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#1E4D2B] px-4 text-sm font-bold text-white hover:bg-[#163B20] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() =>
                        handleAction(
                          order.id,
                          "query",
                          (notes[order.id] || "").trim() ||
                            "Suggested alternative: adjust quantity or brand before dispatch"
                        )
                      }
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <HelpCircle className="h-4 w-4" />
                      <span>Query / Suggest Alt</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleAction(order.id, "delivered")}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#E5EFE3] px-4 text-sm font-bold text-[#1E4D2B] hover:bg-[#D6E7D4] disabled:opacity-50"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>Delivered</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
