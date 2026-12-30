import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  IndianRupee,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Wallet,
} from "lucide-react";
import { createOrder, optimiseSmartCash } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";

const SCENARIOS = [
  { id: "emergency", title: "A. Emergency", desc: "Critical items only" },
  { id: "balanced", title: "B. Balanced", desc: "Critical + high demand" },
  { id: "full", title: "C. Full Replenishment", desc: "All recommended items" },
];

export default function SmartCashPage({ onReplaceDraftFromSmartCash }) {
  const navigate = useNavigate();
  const [budgetInput, setBudgetInput] = useState("5000");
  const [activeTab, setActiveTab] = useState("balanced");
  const [data, setData] = useState(null);
  const [editableItems, setEditableItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState(null);

  const numericBudget = Math.max(0, Number(budgetInput) || 0);

  async function runOptimiser(targetBudget = numericBudget) {
    if (targetBudget <= 0) {
      setError("Please enter a purchasing budget greater than ₹0.");
      return;
    }
    setLoading(true);
    setError("");
    setPlacedOrderId(null);
    try {
      const res = await optimiseSmartCash({
        budget: targetBudget,
        scenario: activeTab,
        include_all_scenarios: true,
      });
      setData(res);
      const sc = res.scenarios?.[activeTab] || res.active_scenario;
      setEditableItems(sc?.selected_items || []);
    } catch (err) {
      setError(err?.message || "Could not run SmartCash budget optimisation.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runOptimiser(5000);
  }, []);

  function handleSwitchScenario(scId) {
    setActiveTab(scId);
    const sc = data?.scenarios?.[scId];
    if (sc) {
      setEditableItems(sc.selected_items || []);
    }
  }

  const totalCost = Number(
    editableItems
      .reduce((sum, item) => sum + Number(item.qty) * Number(item.unit_cost), 0)
      .toFixed(2)
  );
  const remainingBudget = Number((numericBudget - totalCost).toFixed(2));
  const profitItems = editableItems.filter(
    (item) => item.selling_price !== null && item.selling_price !== undefined
  );
  const totalProfit =
    profitItems.length > 0
      ? Number(
          profitItems
            .reduce(
              (sum, item) =>
                sum +
                Number(item.qty) * Math.max(0, Number(item.selling_price) - Number(item.unit_cost)),
              0
            )
            .toFixed(2)
        )
      : null;
  const currentScenarioObj = data?.scenarios?.[activeTab] || data?.active_scenario;
  const overBudget = totalCost > numericBudget;

  function adjustQty(productId, delta) {
    setError("");
    setEditableItems((prev) =>
      prev.map((item) => {
        if (item.product_id !== productId) return item;
        const nextQty = Math.max(1, Number(item.qty) + delta);
        const projectedTotal =
          totalCost - Number(item.qty) * item.unit_cost + nextQty * item.unit_cost;
        if (projectedTotal > numericBudget) {
          setError(
            `Cannot increase ${item.name}: ₹${projectedTotal.toFixed(0)} exceeds your ₹${numericBudget.toFixed(0)} budget. Change your budget above if needed.`
          );
          return item;
        }
        return {
          ...item,
          qty: nextQty,
          line_cost: Number((nextQty * item.unit_cost).toFixed(2)),
        };
      })
    );
  }

  function removeItem(productId) {
    setError("");
    setEditableItems((prev) => prev.filter((item) => item.product_id !== productId));
  }

  async function handleConfirmSmartCashOrder() {
    if (overBudget || editableItems.length === 0) return;
    setPlacing(true);
    setError("");
    try {
      const reqId = `sc-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
      const res = await createOrder({
        request_id: reqId,
        items: editableItems.map((i) => ({ product_id: i.product_id, qty: Number(i.qty) })),
      });
      setPlacedOrderId(res.order_id);
      setConfirmOpen(false);
    } catch (err) {
      setError(err?.message || "Failed to place SmartCash order.");
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[22px] border border-[#4C1526]/15 bg-[#4C1526] p-6 text-[#FBF7EF] shadow-sm sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8B25A]/45 bg-white/10 px-3.5 py-1 text-xs font-bold text-[#E8B25A]">
          <Wallet className="h-3.5 w-3.5" />
          SmartCash — Verified Price & Budget Purchasing
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
          Optimise your reorder within cash on hand
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#FBF7EF]/90">
          Uses only verified unit prices from Inventory, stockout urgency, MOQ, and distributor availability. Products missing prices are excluded rather than guessed.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runOptimiser(numericBudget);
          }}
          className="mt-5 flex flex-wrap items-end gap-3"
        >
          <div className="min-w-[200px] flex-1 max-w-xs">
            <label htmlFor="smartcash-budget" className="block text-xs font-bold uppercase text-[#E8B25A]">
              Available Purchasing Budget (₹)
            </label>
            <div className="relative mt-1">
              <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4C1526]" />
              <input
                id="smartcash-budget"
                type="number"
                min="1"
                step="50"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="min-h-[48px] w-full rounded-xl bg-white pl-10 pr-4 text-lg font-extrabold text-[#1C0D12] outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[1500, 3000, 5000, 10000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setBudgetInput(String(preset));
                  runOptimiser(preset);
                }}
                className="min-h-[48px] rounded-xl border border-white/30 bg-white/15 px-4 text-sm font-bold text-white hover:bg-white/25"
              >
                ₹{preset.toLocaleString("en-IN")}
              </button>
            ))}
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] rounded-full bg-[#E8B25A] px-6 text-base font-extrabold text-[#2E0915] hover:bg-[#f0be6b]"
            >
              {loading ? "Optimising..." : "Optimise Plan"}
            </button>
          </div>
        </form>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {placedOrderId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
          <div className="flex items-center gap-2.5 font-extrabold">
            <CheckCircle2 className="h-6 w-6 text-emerald-700" />
            <span>SmartCash Order #{placedOrderId} sent to your distributor!</span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="min-h-[44px] rounded-full bg-emerald-700 px-5 text-sm font-bold text-white"
          >
            View Orders
          </button>
        </div>
      )}

      {/* Three Scenarios */}
      <div className="grid gap-3 sm:grid-cols-3">
        {SCENARIOS.map((sc) => {
          const scData = data?.scenarios?.[sc.id];
          const active = activeTab === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleSwitchScenario(sc.id)}
              className={`rounded-[18px] border p-4 text-left transition ${
                active
                  ? "border-[#4C1526] bg-[#4C1526] text-[#FBF7EF]"
                  : "border-[#4C1526]/15 bg-white text-[#1C0D12] hover:border-[#4C1526]/40"
              }`}
            >
              <p className="text-base font-extrabold">{sc.title}</p>
              <p className={`text-xs ${active ? "text-[#E8B25A]" : "text-[#6B4A54]"}`}>
                {sc.desc}
              </p>
              {scData && (
                <p className="mt-2 text-sm font-extrabold">
                  ₹{scData.total_cost.toLocaleString("en-IN")} • {scData.selected_items.length} items
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Live Budget Totals */}
      <div className="grid gap-3 rounded-[20px] border border-[#4C1526]/12 bg-white p-5 shadow-2xs sm:grid-cols-4">
        <div>
          <span className="text-xs font-bold uppercase text-[#6B4A54]">Approved Budget</span>
          <p className="text-xl font-extrabold text-[#4C1526]">
            ₹{numericBudget.toLocaleString("en-IN")}
          </p>
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-[#6B4A54]">Calculated Cost</span>
          <p className={`text-xl font-extrabold ${overBudget ? "text-rose-700" : "text-[#1C0D12]"}`}>
            ₹{totalCost.toLocaleString("en-IN")}
          </p>
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-[#6B4A54]">Remaining Cash</span>
          <p className="text-xl font-extrabold text-emerald-800">
            ₹{Math.max(0, remainingBudget).toLocaleString("en-IN")}
          </p>
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-[#6B4A54]">Est. Profit (Where Priced)</span>
          <p className="text-xl font-extrabold text-[#9B6B16]">
            {totalProfit !== null ? `₹${totalProfit.toLocaleString("en-IN")}` : "Sell price missing"}
          </p>
        </div>
      </div>

      {/* Selected Items */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#4C1526]">
            Recommended Purchases ({editableItems.length})
          </h2>
          {editableItems.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onReplaceDraftFromSmartCash(editableItems);
                  navigate("/review");
                }}
                className="min-h-[44px] rounded-full border-2 border-[#4C1526]/20 bg-white px-5 text-sm font-bold text-[#4C1526]"
              >
                Edit in Draft Review
              </button>
              <button
                type="button"
                disabled={overBudget || editableItems.length === 0}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#4C1526] px-6 text-sm font-extrabold text-[#FBF7EF] disabled:opacity-45"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Order Plan (₹{totalCost.toLocaleString("en-IN")})</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-[20px] bg-white" />
        ) : editableItems.length === 0 ? (
          <div className="rounded-[22px] border border-[#4C1526]/12 bg-white p-6 text-center">
            <p className="text-lg font-extrabold text-[#4C1526]">
              No priced items require purchase inside ₹{numericBudget.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-sm text-[#6B4A54]">
              Enter wholesale prices and stock levels in Inventory, or increase your budget above.
            </p>
            <button
              type="button"
              onClick={() => navigate("/inventory")}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E8B25A] px-5 text-sm font-extrabold text-[#2E0915]"
            >
              <Boxes className="h-4 w-4" />
              <span>Update Prices in Inventory</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {editableItems.map((item) => (
              <div
                key={item.product_id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[#4C1526]/12 bg-white p-4 shadow-2xs sm:p-5"
              >
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#4C1526] px-2.5 py-0.5 text-xs font-extrabold text-[#E8B25A]">
                      #{item.priority_rank}
                    </span>
                    <h3 className="text-lg font-extrabold text-[#1C0D12]">{item.name}</h3>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#6B4A54]">
                    Unit cost: ₹{item.unit_cost}/{item.unit} ({item.price_source.replace("_", " ")}) •
                    Line total: <strong className="text-[#4C1526]">₹{(item.qty * item.unit_cost).toFixed(0)}</strong>
                  </p>
                  <p className="mt-1 text-xs text-[#6B4A54]">{item.reason}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${item.name}`}
                    onClick={() => adjustQty(item.product_id, -1)}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF] text-[#4C1526]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[74px] text-center text-base font-extrabold text-[#1C0D12]">
                    {item.qty} {item.unit}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${item.name}`}
                    onClick={() => adjustQty(item.product_id, 1)}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF] text-[#4C1526]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.product_id)}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {currentScenarioObj?.excluded_items?.length > 0 && (
        <section className="rounded-[20px] border border-[#E8B25A] bg-amber-50/70 p-5">
          <div className="flex items-center gap-2 text-base font-extrabold text-amber-950">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <span>Excluded Products ({currentScenarioObj.excluded_items.length})</span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {currentScenarioObj.excluded_items.map((ex) => (
              <div key={ex.product_id} className="rounded-xl border border-amber-200 bg-white p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1C0D12]">{ex.name}</span>
                  <span className="text-xs font-bold text-[#6B4A54]">
                    Needed {ex.needed_qty} {ex.unit}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-amber-900">{ex.reason}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm SmartCash Order"
        message={`Send ${editableItems.length} item(s) totalling ₹${totalCost.toLocaleString("en-IN")} (within your ₹${numericBudget.toLocaleString("en-IN")} budget) to your distributor?`}
        confirmLabel="Confirm & Send"
        busy={placing}
        onConfirm={handleConfirmSmartCashOrder}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
