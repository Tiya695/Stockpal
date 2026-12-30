import { useEffect, useState } from "react";
import { CheckCircle2, HelpCircle, PackageCheck, RefreshCw, Store } from "lucide-react";
import { getOrders, patchOrder } from "../api";
import ErrorBanner from "../components/ErrorBanner";

const STATUS_FILTERS = ["all", "pending", "accepted", "query", "delivered"];

export default function DistributorPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("all");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadIncoming() {
    setLoading(true);
    setError("");
    try {
      const data = await getOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Could not load incoming orders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncoming();
  }, []);

  async function handleAction(orderId, status) {
    setBusyId(orderId);
    setError("");
    try {
      const noteText = (notes[orderId] || "").trim() || undefined;
      const updated = await patchOrder(orderId, { status, note: noteText });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: updated.status, note: updated.note ?? o.note } : o
        )
      );
    } catch (err) {
      setError(err?.message || "Failed to update order status.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered =
    filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="space-y-5">
      <div className="stockpal-hero-gradient rounded-[24px] p-6 text-[#FBF7EF] shadow-[0_20px_50px_rgba(76,21,38,0.2)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-full border border-[#E8B25A]/45 bg-white/10 px-3 py-0.5 text-xs font-bold text-[#E8B25A]">
              Distributor Dashboard
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-white">Incoming Shop Orders</h1>
            <p className="text-base text-[#FBF7EF]/85">
              Accept, query unusual orders, or mark delivered.
            </p>
          </div>
          <button
            type="button"
            onClick={loadIncoming}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-base font-bold text-white"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`min-h-[48px] rounded-full px-4 text-sm font-extrabold uppercase transition ${
              filter === s
                ? "bg-[#4C1526] text-[#FBF7EF]"
                : "border border-[#4C1526]/20 bg-white text-[#4C1526]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={loadIncoming} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-[20px] bg-white p-5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center">
          <p className="text-lg font-extrabold text-[#4C1526]">No {filter === "all" ? "" : filter} orders found</p>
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
                    <h2 className="text-lg font-extrabold text-[#1C0D12]">
                      {order.shop_name} <span className="text-[#6B4A54]">• #{order.id}</span>
                    </h2>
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
                  placeholder="Optional note for shopkeeper (e.g. Confirm 500 kg salt?)"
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
                    onClick={() => handleAction(order.id, "query")}
                    className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#E8B25A] px-4 text-base font-extrabold text-[#2E0915] hover:bg-[#f0be6b] disabled:opacity-50"
                  >
                    <HelpCircle className="h-5 w-5" />
                    <span>Query</span>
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
    </div>
  );
}
