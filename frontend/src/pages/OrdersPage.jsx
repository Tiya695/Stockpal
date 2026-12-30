import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, MessageSquareWarning, RefreshCw } from "lucide-react";
import { getOrders } from "../api";
import ErrorBanner from "../components/ErrorBanner";

const STATUS_BADGE = {
  pending: "bg-[#E8B25A]/30 text-[#4C1526] border-[#E8B25A]",
  accepted: "bg-emerald-100 text-emerald-900 border-emerald-300",
  query: "bg-rose-100 text-rose-900 border-rose-300",
  delivered: "bg-[#4C1526] text-[#FBF7EF] border-[#4C1526]",
};

export default function OrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            Shop Order History
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Your Orders</h1>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#4C1526]/20 bg-white px-4 text-base font-bold text-[#4C1526]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadOrders} onDismiss={() => setError("")} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-[20px] bg-white p-5" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8B25A]/25 text-[#4C1526]">
            <ClipboardList className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#4C1526]">No orders yet</h2>
          <p className="mt-1 text-base text-[#6B4A54]">
            Start by speaking your order or reviewing suggested items.
          </p>
          <button
            type="button"
            onClick={() => navigate("/speak")}
            className="stockpal-liquid-btn mt-5 inline-flex min-h-[48px] items-center rounded-full px-6 text-base font-bold"
          >
            <span className="button-fill" aria-hidden="true" />
            <span>Speak order</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="stockpal-shadow rounded-[20px] border border-[#4C1526]/12 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4C1526]/10 pb-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#4C1526]">Order #{order.id}</h2>
                  <p className="text-sm font-medium text-[#6B4A54]">
                    {new Date(order.created_at).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3.5 py-1 text-sm font-extrabold uppercase ${
                    STATUS_BADGE[order.status] || STATUS_BADGE.pending
                  }`}
                >
                  {order.status}
                </span>
              </div>

              {order.note && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E8B25A] bg-[#E8B25A]/15 px-3.5 py-2.5 text-base font-semibold text-[#4C1526]">
                  <MessageSquareWarning className="mt-0.5 h-5 w-5 shrink-0 text-[#9B6B16]" />
                  <span>Distributor note: {order.note}</span>
                </div>
              )}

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
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
