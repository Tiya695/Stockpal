import { useEffect, useState } from "react";
import { motion } from "framer-motion";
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
import { FadeUp, ScrollItem } from "../components/MotionPrimitives";
import StatusBadge from "../components/StatusBadge";
import {
  formatCurrency,
  formatNum,
  fromHindiDigits,
  toHindiDigits,
  translateProductName,
  translateUnit,
  useLanguage,
} from "../i18n";

export default function SmartCashPage({ onReplaceDraftFromSmartCash }) {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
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

  const numericBudget = Math.max(0, Number(fromHindiDigits(budgetInput)) || 0);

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
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-5 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.smartcash.title}</h1>
        <p className="mt-1.5 text-base text-[#475569]">{t.smartcash.subtitle}</p>
      </div>

      {/* Budget Input Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runOptimiser(numericBudget);
        }}
        className="stockpal-surface rounded-3xl p-5 sm:p-6 flex flex-wrap items-end gap-3.5"
      >
        <div className="w-full sm:w-auto sm:min-w-[200px] sm:flex-1 sm:max-w-xs">
          <label htmlFor="smartcash-budget" className="block text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
            {t.smartcash.budgetLabel}
          </label>
          <div className="relative mt-1.5">
            <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#B91C1C]" />
            <input
              id="smartcash-budget"
              type="text"
              inputMode="decimal"
              value={lang === "hi" ? toHindiDigits(budgetInput) : budgetInput}
              onChange={(e) => {
                const raw = fromHindiDigits(e.target.value).replace(/[^\d.]/g, "");
                setBudgetInput(raw);
              }}
              className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 text-xl font-bold text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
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
              className="min-h-[44px] rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-semibold text-[#0F172A] hover:border-[#B91C1C] hover:bg-[#FFF5F5] hover:text-[#B91C1C]"
            >
              {formatCurrency(preset, lang)}
            </button>
          ))}
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-sm hover:bg-[#881313]"
          >
            {loading ? t.smartcash.optimising : t.smartcash.optimiseBtn}
          </button>
        </div>
      </form>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {placedOrderId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FFF5F5] p-4 text-[#B91C1C]">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              {t.smartcash.orderSentPrefix}{formatNum(placedOrderId, lang, { useGrouping: false })} {t.smartcash.orderSentSuffix}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="min-h-[40px] rounded-full bg-[#B91C1C] px-5 text-sm font-semibold text-white"
          >
            {t.smartcash.viewOrders}
          </button>
        </div>
      )}

      {/* Three Clean Scenario Cards */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        {scenarios.map((sc) => {
          const scData = data?.scenarios?.[sc.id];
          const active = activeTab === sc.id;
          return (
            <motion.button
              key={sc.id}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleSwitchScenario(sc.id)}
              className={`rounded-2xl border p-5 text-left transition ${
                active
                  ? "border-[#B91C1C] bg-[#B91C1C] text-white shadow-lg shadow-[#B91C1C]/20"
                  : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#B91C1C]/50"
              }`}
            >
              <p className="text-base font-bold">{sc.title}</p>
              <p className={`mt-0.5 text-xs ${active ? "text-[#FEE2E2]" : "text-[#64748B]"}`}>
                {sc.desc}
              </p>
              {scData && (
                <p className={`mt-3 text-xl font-bold ${active ? "text-white" : "text-[#B91C1C]"}`}>
                  {formatCurrency(scData.total_cost, lang)}
                </p>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Live Totals Bar */}
      <FadeUp>
        <div className="stockpal-emerald-glow grid gap-3 rounded-2xl border border-[#FEE2E2] p-5 sm:grid-cols-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
              {t.smartcash.approvedBudget}
            </span>
            <p className="mt-1 text-2xl font-bold text-[#0F172A]">
              {formatCurrency(numericBudget, lang)}
            </p>
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
              {t.smartcash.totalCost}
            </span>
            <p className={`mt-1 text-2xl font-bold ${overBudget ? "text-rose-600" : "text-[#0F172A]"}`}>
              {formatCurrency(totalCost, lang)}
            </p>
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
              {t.smartcash.remainingCash}
            </span>
            <p className="mt-1 text-2xl font-bold text-[#B91C1C]">
              {formatCurrency(Math.max(0, remainingBudget), lang)}
            </p>
          </div>
        </div>
      </FadeUp>

      {/* Clean Recommended Product List */}
      <FadeUp>
        <section className="stockpal-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                {t.smartcash.recommendedTitle} ({formatNum(editableItems.length, lang)})
              </h2>
            </div>
            {editableItems.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onReplaceDraftFromSmartCash(editableItems);
                    navigate("/review");
                  }}
                  className="min-h-[42px] rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-semibold text-[#0F172A] hover:border-[#B91C1C]"
                >
                  {t.smartcash.editDraftBtn}
                </button>
                <button
                  type="button"
                  disabled={overBudget || editableItems.length === 0}
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#B91C1C] px-5 text-sm font-semibold text-white shadow-sm hover:bg-[#881313] disabled:opacity-45"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>{t.smartcash.orderPlanBtn} ({formatCurrency(totalCost, lang)})</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-2xl bg-[#F8FAFC]" />
          ) : editableItems.length === 0 ? (
            <div className="rounded-2xl bg-[#F8FAFC] p-8 text-center">
              <p className="text-lg font-bold text-[#B91C1C]">{t.smartcash.emptyPlanTitle}</p>
              <p className="mt-1 text-sm text-[#64748B]">{t.smartcash.emptyPlanSub}</p>
              <button
                type="button"
                onClick={() => navigate("/inventory")}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#B91C1C] px-5 text-sm font-semibold text-white"
              >
                <Boxes className="h-4 w-4" />
                <span>{t.smartcash.updatePricesBtn}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {editableItems.map((item) => (
                <ScrollItem key={item.product_id}>
                  <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#0F172A]">
                          {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                        </h3>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="mt-0.5 text-sm text-[#64748B]">
                        {t.smartcash.unitCostLabel}: {formatCurrency(item.unit_cost, lang)}/{translateUnit(item.unit, lang)} •{" "}
                        {t.smartcash.lineTotalLabel}:{" "}
                        <strong className="text-[#B91C1C]">
                          {formatCurrency(Math.round(item.qty * item.unit_cost), lang)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name}`}
                        onClick={() => adjustQty(item.product_id, -1)}
                        className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#B91C1C] hover:bg-[#FFF5F5]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[70px] text-center text-base font-bold text-[#0F172A]">
                        {formatNum(item.qty, lang)} {translateUnit(item.unit, lang)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name}`}
                        onClick={() => adjustQty(item.product_id, 1)}
                        className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#B91C1C] hover:bg-[#FFF5F5]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(item.product_id)}
                        className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                </ScrollItem>
              ))}
            </ul>
          )}
        </section>
      </FadeUp>

      {currentScenarioObj?.excluded_items?.length > 0 && (
        <section className="rounded-2xl border border-[#F5DF9D] bg-[#FEF8E6] p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#946305]">
            <AlertTriangle className="h-4 w-4 text-[#F4B83A]" />
            <span>
              {t.smartcash.excludedTitle} ({formatNum(currentScenarioObj.excluded_items.length, lang)})
            </span>
          </div>
          <ul className="divide-y divide-[#F5DF9D]/60 rounded-xl bg-white px-4">
            {currentScenarioObj.excluded_items.map((ex) => (
              <li key={ex.product_id} className="py-2.5 text-sm">
                <span className="font-bold text-[#0F172A]">{translateProductName(ex.name, lang, ex.aliases, ex.name_hi)}</span>{" "}
                <span className="text-xs text-[#475569]">— {ex.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={t.smartcash.confirmDialogTitle}
        message={`${formatNum(editableItems.length, lang)} ${lang === "hi" ? "सामान" : "item(s)"} — ${formatCurrency(totalCost, lang)} / ${formatCurrency(numericBudget, lang)}`}
        confirmLabel={t.smartcash.confirmDialogBtn}
        busy={placing}
        onConfirm={handleConfirmSmartCashOrder}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
