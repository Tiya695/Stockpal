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
      <div className="stockpal-hero-gradient rounded-[24px] p-6 text-[#FBF7EF] shadow-[0_20px_50px_rgba(76,21,38,0.2)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-[#E8B25A]/45 bg-white/10 px-3 py-0.5 text-xs font-bold text-[#E8B25A]">
              Distributor Intelligence & Collective Demand
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              Wholesale Command Centre
            </h1>
            <p className="text-base text-[#FBF7EF]/85">
              Aggregated predicted demand across participating shops + incoming orders.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-base font-bold text-white"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {collective && (
          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/12 p-3.5">
              <span className="text-xs font-bold uppercase text-[#E8B25A]">Connected Shops</span>
              <p className="mt-1 text-2xl font-extrabold text-white">{collective.total_shops}</p>
            </div>
            <div className="rounded-2xl bg-white/12 p-3.5">
              <span className="text-xs font-bold uppercase text-[#E8B25A]">Pending / Accepted</span>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {collective.pending_orders_count} / {collective.accepted_orders_count}
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 p-3.5">
              <span className="text-xs font-bold uppercase text-[#E8B25A]">Rising Demand</span>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {collective.products_increasing_demand} products
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 p-3.5">
              <span className="text-xs font-bold uppercase text-[#E8B25A]">Need Replenishment</span>
              <p className="mt-1 text-2xl font-extrabold text-white">
                {collective.products_needing_replenishment} products
              </p>
            </div>
          </div>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Collective Demand Section */}
      <section aria-labelledby="collective-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-[#4C1526]" />
          <h2 id="collective-heading" className="text-xl font-extrabold text-[#4C1526]">
            Collective Demand Across Participating Shops (Anonymized)
          </h2>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-[22px] bg-white" />
        ) : colItems.length === 0 ? (
          <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 text-center text-sm font-semibold text-[#6B4A54]">
            No collective demand signals recorded yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {colItems.map((item) => (
              <div
                key={item.product_id}
                className="stockpal-shadow rounded-[20px] border border-[#4C1526]/12 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#1C0D12]">{item.product_name}</h3>
                    <p className="text-xs font-semibold text-[#6B4A54]">
                      Across {item.participating_shops_count} participating shop(s) • Dist. stock:{" "}
                      <strong>
                        {item.distributor_stock} {item.unit}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.increasing_demand && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8B25A]/30 px-2.5 py-0.5 text-[11px] font-extrabold text-[#4C1526]">
                        <TrendingUp className="h-3 w-3" /> Rising
                      </span>
                    )}
                    {item.needs_replenishment && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-900">
                        <AlertTriangle className="h-3 w-3" /> Replenish
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FBF7EF] p-3 text-xs">
                  <div>
                    <span className="text-[#6B4A54]">Predicted 7d</span>
                    <p className="text-sm font-extrabold text-[#4C1526]">
                      {item.combined_predicted_7d_qty} {item.unit}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#6B4A54]">Pending Orders</span>
                    <p className="text-sm font-extrabold text-[#1C0D12]">
                      {item.pending_order_qty} {item.unit}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#6B4A54]">Combined Need</span>
                    <p className="text-sm font-extrabold text-[#4C1526]">
                      {item.total_required_qty} {item.unit}
                    </p>
                  </div>
                </div>

                {item.shop_breakdown?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {item.shop_breakdown.map((sb) => (
                      <span
                        key={sb.shop_label}
                        className="rounded-lg border border-[#4C1526]/12 bg-[#FBF7EF]/70 px-2.5 py-1 font-semibold text-[#4C1526]"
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
          <h2 id="incoming-orders-heading" className="text-xl font-extrabold text-[#4C1526]">
            Incoming Shop Orders
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`min-h-[42px] rounded-full px-4 text-xs font-extrabold uppercase transition ${
                  filter === s
                    ? "bg-[#4C1526] text-[#FBF7EF]"
                    : "border border-[#4C1526]/20 bg-white text-[#4C1526]"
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
              <div key={n} className="h-44 animate-pulse rounded-[20px] bg-white p-5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center">
            <p className="text-lg font-extrabold text-[#4C1526]">
              No {filter === "all" ? "" : filter} orders found
            </p>
            <p className="mt-1 text-base text-[#6B4A54]">
              Shopkeeper confirmed orders will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((order) => (
              <div
                key={order.id}
                className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#4C1526]/10 pb-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF7EF] text-[#4C1526]">
                      <Store className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-[#1C0D12]">
                        {order.shop_name} <span className="text-[#6B4A54]">• #{order.id}</span>
                      </h3>
                      <p className="text-sm font-semibold text-[#6B4A54]">
                        Phone: {order.shop_phone} • {new Date(order.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#E8B25A]/30 px-3.5 py-1 text-sm font-extrabold uppercase text-[#4C1526]">
                    {order.status}
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-[#4C1526]/8">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between py-2 text-base">
                      <span className="font-bold text-[#1C0D12]">{item.name}</span>
                      <span className="font-extrabold text-[#4C1526]">
                        {item.qty} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.note && (
                  <p className="mt-2 rounded-xl bg-[#FBF7EF] px-3 py-2 text-sm font-bold text-[#4C1526]">
                    Saved note: {order.note}
                  </p>
                )}

                <div className="mt-4 space-y-3 border-t border-[#4C1526]/10 pt-3">
                  <input
                    type="text"
                    value={notes[order.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [order.id]: e.target.value }))}
                    placeholder="Add note or suggest an alternative (e.g. Swap Basmati for Sona Masoori)"
                    className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3.5 text-base outline-none focus:border-[#4C1526] focus:bg-white"
                  />

                  <div className="grid gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleAction(order.id, "accepted")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-base font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-5 w-5" />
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
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#E8B25A] px-4 text-base font-extrabold text-[#2E0915] hover:bg-[#f0be6b] disabled:opacity-50"
                    >
                      <HelpCircle className="h-5 w-5" />
                      <span>Query / Suggest Alt</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleAction(order.id, "delivered")}
                      className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#4C1526] px-4 text-base font-bold text-[#FBF7EF] hover:bg-[#6D1F37] disabled:opacity-50"
                    >
                      <PackageCheck className="h-5 w-5" />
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
