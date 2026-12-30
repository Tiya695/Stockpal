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
} from "lucide-react";
import { createOrder, optimiseSmartCash } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";
import { useLanguage } from "../i18n";

export default function SmartCashPage({ onReplaceDraftFromSmartCash }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [budgetInput, setBudgetInput] = useState("5000");
  const [activeTab, setActiveTab] = useState("balanced");
  const [data, setData] = useState(null);
  const [editableItems, setEditableItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState(null);

  const scenarios = [
    { id: "emergency", title: t.smartcash.scenEmergency, desc: t.smartcash.scenEmergencyDesc },
    { id: "balanced", title: t.smartcash.scenBalanced, desc: t.smartcash.scenBalancedDesc },
    { id: "full", title: t.smartcash.scenFull, desc: t.smartcash.scenFullDesc },
  ];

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
      setError(err?.message || "Could not run SmartCash budget plan.");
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
          setError(`${item.name}: ₹${projectedTotal.toFixed(0)} — ${t.smartcash.budgetWarning}`);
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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.smartcash.title}</h1>
        <p className="mt-0.5 text-base text-[#5A685D]">{t.smartcash.subtitle}</p>
      </div>

      {/* Budget Input Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runOptimiser(numericBudget);
        }}
        className="stockpal-surface rounded-2xl p-5 flex flex-wrap items-end gap-3"
      >
        <div className="min-w-[200px] flex-1 max-w-xs">
          <label htmlFor="smartcash-budget" className="block text-xs font-bold uppercase text-[#5A685D]">
            {t.smartcash.budgetLabel}
          </label>
          <div className="relative mt-1">
            <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#1E4D2B]" />
            <input
              id="smartcash-budget"
              type="number"
              min="1"
              step="50"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-10 pr-4 text-xl font-extrabold text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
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
              className="min-h-[44px] rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-4 text-sm font-bold text-[#1F2922] hover:bg-[#E5EFE3] hover:text-[#1E4D2B]"
            >
              ₹{preset.toLocaleString("en-IN")}
            </button>
          ))}
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20]"
          >
            {loading ? t.smartcash.optimising : t.smartcash.optimiseBtn}
          </button>
        </div>
      </form>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {placedOrderId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3] p-4 text-[#1E4D2B]">
          <div className="flex items-center gap-2 font-extrabold">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              {t.smartcash.orderSentPrefix}{placedOrderId} {t.smartcash.orderSentSuffix}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="min-h-[40px] rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white"
          >
            {t.smartcash.viewOrders}
          </button>
        </div>
      )}

      {/* Three Clean Scenario Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {scenarios.map((sc) => {
          const scData = data?.scenarios?.[sc.id];
          const active = activeTab === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleSwitchScenario(sc.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-[#1E4D2B] bg-[#1E4D2B] text-white"
                  : "border-[#DCE3D5] bg-white text-[#1F2922] hover:bg-[#E5EFE3]/40"
              }`}
            >
              <p className="text-base font-extrabold">{sc.title}</p>
              <p className={`text-xs ${active ? "text-[#D6E7D4]" : "text-[#5A685D]"}`}>
                {sc.desc}
              </p>
              {scData && (
                <p className="mt-2 text-lg font-extrabold">
                  ₹{scData.total_cost.toLocaleString("en-IN")}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Live Totals Bar */}
      <div className="stockpal-cream-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
        <div>
          <span className="text-xs font-bold uppercase text-[#5A685D]">
            {t.smartcash.approvedBudget}
          </span>
          <p className="text-xl font-extrabold text-[#1F2922]">
            ₹{numericBudget.toLocaleString("en-IN")}
          </p>
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-[#5A685D]">
            {t.smartcash.totalCost}
          </span>
          <p className={`text-xl font-extrabold ${overBudget ? "text-red-700" : "text-[#1E4D2B]"}`}>
            ₹{totalCost.toLocaleString("en-IN")}
          </p>
        </div>
        <div>
          <span className="text-xs font-bold uppercase text-[#5A685D]">
            {t.smartcash.remainingCash}
          </span>
          <p className="text-xl font-extrabold text-[#1E4D2B]">
            ₹{Math.max(0, remainingBudget).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Clean Recommended Product List */}
      <section className="stockpal-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#1F2922]">
            {t.smartcash.recommendedTitle} ({editableItems.length})
          </h2>
          {editableItems.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onReplaceDraftFromSmartCash(editableItems);
                  navigate("/review");
                }}
                className="min-h-[42px] rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-4 text-sm font-bold text-[#1F2922]"
              >
                {t.smartcash.editDraftBtn}
              </button>
              <button
                type="button"
                disabled={overBudget || editableItems.length === 0}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white hover:bg-[#163B20] disabled:opacity-45"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>{t.smartcash.orderPlanBtn} (₹{totalCost.toLocaleString("en-IN")})</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-[#F5EFE0]" />
        ) : editableItems.length === 0 ? (
          <div className="rounded-xl bg-[#FBF7EC] p-6 text-center">
            <p className="text-lg font-extrabold text-[#1E4D2B]">{t.smartcash.emptyPlanTitle}</p>
            <p className="mt-1 text-sm text-[#5A685D]">{t.smartcash.emptyPlanSub}</p>
            <button
              type="button"
              onClick={() => navigate("/inventory")}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white"
            >
              <Boxes className="h-4 w-4" />
              <span>{t.smartcash.updatePricesBtn}</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEEE6]">
            {editableItems.map((item) => (
              <li
                key={item.product_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-[200px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#1F2922]">{item.name}</h3>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-0.5 text-sm text-[#5A685D]">
                    {t.smartcash.unitCostLabel}: ₹{item.unit_cost}/{item.unit} •{" "}
                    {t.smartcash.lineTotalLabel}:{" "}
                    <strong className="text-[#1E4D2B]">
                      ₹{(item.qty * item.unit_cost).toFixed(0)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${item.name}`}
                    onClick={() => adjustQty(item.product_id, -1)}
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#DCE3D5] bg-[#F5EFE0] text-[#1E4D2B]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[70px] text-center text-base font-extrabold text-[#1F2922]">
                    {item.qty} {item.unit}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${item.name}`}
                    onClick={() => adjustQty(item.product_id, 1)}
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#DCE3D5] bg-[#F5EFE0] text-[#1E4D2B]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.product_id)}
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {currentScenarioObj?.excluded_items?.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>
              {t.smartcash.excludedTitle} ({currentScenarioObj.excluded_items.length})
            </span>
          </div>
          <ul className="divide-y divide-amber-200/70 rounded-xl bg-white px-4">
            {currentScenarioObj.excluded_items.map((ex) => (
              <li key={ex.product_id} className="py-2.5 text-sm">
                <span className="font-bold text-[#1F2922]">{ex.name}</span>{" "}
                <span className="text-xs text-[#5A685D]">— {ex.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={t.smartcash.confirmDialogTitle}
        message={`${editableItems.length} item(s) — ₹${totalCost.toLocaleString("en-IN")} / ₹${numericBudget.toLocaleString("en-IN")}`}
        confirmLabel={t.smartcash.confirmDialogBtn}
        busy={placing}
        onConfirm={handleConfirmSmartCashOrder}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
