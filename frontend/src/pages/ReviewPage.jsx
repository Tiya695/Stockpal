import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { createOrder } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorBanner from "../components/ErrorBanner";
import {
  formatNum,
  fromHindiDigits,
  toHindiDigits,
  translateProductName,
  translateUnit,
  useLanguage,
} from "../i18n";

export default function ReviewPage({
  products,
  draftItems,
  requestId,
  onUpdateDraftItem,
  onRemoveDraftItem,
  onAddProductToDraft,
  onClearDraft,
}) {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const [selectedProductId, setSelectedProductId] = useState(
    products[0]?.id ? String(products[0].id) : ""
  );
  const [addQty, setAddQty] = useState("5");
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrderId, setConfirmedOrderId] = useState(null);

  function getMaxSensible(productId) {
    const prod = products.find((p) => p.id === productId);
    return Number(prod?.max_sensible_qty || 100);
  }

  const flaggedCount = draftItems.filter(
    (item) => item.needs_check || !item.product_id || !item.qty || Number(item.qty) <= 0
  ).length;

  const canConfirm = draftItems.length > 0 && flaggedCount === 0 && !submitting;

  function handleAddManual(e) {
    e.preventDefault();
    const pid = Number(selectedProductId);
    const qty = Number(addQty);
    const prod = products.find((p) => p.id === pid);
    if (!prod || !qty || qty <= 0) return;
    onAddProductToDraft(prod, qty);
  }

  async function handleConfirmOrder() {
    if (!canConfirm) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        request_id: requestId,
        items: draftItems.map((item) => ({
          product_id: Number(item.product_id),
          qty: Number(item.qty),
        })),
      };
      const res = await createOrder(payload);
      setConfirmedOrderId(res.order_id);
      setConfirmOpen(false);
      onClearDraft();
    } catch (err) {
      setError(err?.message || "Could not confirm order. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmedOrderId !== null) {
    return (
      <div className="stockpal-surface rounded-3xl p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF5F5] text-[#B91C1C]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#B91C1C]">
          #{confirmedOrderId} — {t.review.sentTitle}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-base text-[#64748B]">{t.review.sentSub}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="inline-flex min-h-[48px] items-center rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-sm hover:bg-[#881313]"
          >
            {t.review.viewHistory}
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex min-h-[48px] items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-6 text-base font-semibold text-[#0F172A]"
          >
            {t.common.backToDashboard}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-5 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.review.title}</h1>
        <p className="mt-1.5 text-base text-[#475569]">{t.review.subtitle}</p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {flaggedCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#F5DF9D] bg-[#FEF8E6] px-4 py-3.5 text-base font-bold text-[#946305]"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#F4B83A]" />
          <span>
            {formatNum(flaggedCount, lang)} {t.review.flagAlertPrefix}
          </span>
        </div>
      )}

      {draftItems.length === 0 ? (
        <div className="stockpal-surface rounded-3xl p-8 text-center">
          <p className="text-lg font-bold text-[#B91C1C]">{t.review.emptyTitle}</p>
          <p className="mt-1 text-base text-[#475569]">{t.review.emptySub}</p>
        </div>
      ) : (
        <div className="stockpal-surface divide-y divide-[#F1F5F9] rounded-3xl overflow-hidden">
          {draftItems.map((item) => {
            const isFlagged =
              item.needs_check || !item.product_id || !item.qty || Number(item.qty) <= 0;
            const maxSensible = getMaxSensible(item.product_id);
            return (
              <div
                key={item.key}
                className={`p-5 ${isFlagged ? "bg-[#FEF8E6]/60" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {item.product_id ? (
                      <h2 className="text-lg font-extrabold text-[#0F172A]">
                        {translateProductName(item.name, lang, [], item.name_hi)}
                      </h2>
                    ) : (
                      <div>
                        <label className="block text-sm font-bold text-[#946305]">
                          &ldquo;{item.heard}&rdquo; — {t.review.chooseProduct}:
                        </label>
                        <select
                          value=""
                          onChange={(e) => {
                            const prod = products.find((p) => p.id === Number(e.target.value));
                            if (prod) {
                              onUpdateDraftItem(item.key, {
                                product_id: prod.id,
                                name: prod.name,
                                unit: prod.unit,
                                needs_check: !item.qty || Number(item.qty) <= 0,
                                why:
                                  !item.qty || Number(item.qty) <= 0
                                    ? "Quantity missing: please check"
                                    : null,
                              });
                            }
                          }}
                          className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F5DF9D] bg-white px-3 text-base font-bold"
                        >
                          <option value="">{t.review.chooseProduct}...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {translateProductName(p.name, lang, p.aliases, p.name_hi)} ({translateUnit(p.unit, lang)})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {isFlagged && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#FEF8E6] border border-[#F5DF9D] px-3 py-0.5 text-xs font-bold text-[#946305]">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#F4B83A]" />
                        <span>{t.review.flagAlertPrefix}: {item.why || "Verify item"}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Decrease quantity for ${item.name || item.heard}`}
                      onClick={() => {
                        const next = Math.max(1, (Number(item.qty) || 1) - 1);
                        onUpdateDraftItem(item.key, {
                          qty: next,
                          needs_check: !item.product_id || next > maxSensible,
                          why: !item.product_id ? item.why : null,
                        });
                      }}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#B91C1C] hover:bg-[#FFF5F5]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Quantity for ${item.name || item.heard}`}
                        value={lang === "hi" ? toHindiDigits(item.qty ?? "") : item.qty ?? ""}
                        onChange={(e) => {
                          const raw = fromHindiDigits(e.target.value).replace(/[^\d.]/g, "");
                          const val = raw === "" ? null : Number(raw);
                          const invalid = val === null || val <= 0 || val > maxSensible;
                          onUpdateDraftItem(item.key, {
                            qty: val,
                            needs_check: !item.product_id || invalid,
                            why: !item.product_id
                              ? "Unknown item: please check"
                              : val === null || val <= 0
                              ? "Quantity missing: please check"
                              : val > maxSensible
                              ? "Unusual quantity: please check"
                              : null,
                          });
                        }}
                        className="min-h-[44px] w-20 rounded-xl border border-[#E2E8F0] bg-white px-2 text-center text-base font-extrabold outline-none focus:border-[#B91C1C]"
                      />
                      <span className="text-sm font-bold text-[#475569]">
                        {translateUnit(item.unit, lang)}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`Increase quantity for ${item.name || item.heard}`}
                      onClick={() => {
                        const next = (Number(item.qty) || 0) + 1;
                        onUpdateDraftItem(item.key, {
                          qty: next,
                          needs_check: !item.product_id || next > maxSensible,
                          why: !item.product_id
                            ? item.why
                            : next > maxSensible
                            ? "Unusual quantity: please check"
                            : null,
                        });
                      }}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#B91C1C] hover:bg-[#FFF5F5]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Remove ${item.name || item.heard}`}
                      onClick={() => onRemoveDraftItem(item.key)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#F5C2BC] bg-[#FDF1F0] text-[#B4382A]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {products.length > 0 && (
        <form
          onSubmit={handleAddManual}
          className="stockpal-surface flex flex-wrap items-end gap-3 rounded-2xl p-4 sm:p-5"
        >
          <div className="flex-1 min-w-[180px]">
            <label htmlFor="add-product-select" className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {t.review.addProduct}
            </label>
            <select
              id="add-product-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base font-semibold outline-none focus:border-[#B91C1C]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {translateProductName(p.name, lang, p.aliases, p.name_hi)} ({translateUnit(p.unit, lang)})
                </option>
              ))}
            </select>
          </div>
          <div className="w-28">
            <label htmlFor="add-product-qty" className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {t.review.qty}
            </label>
            <input
              id="add-product-qty"
              type="text"
              inputMode="decimal"
              value={lang === "hi" ? toHindiDigits(addQty) : addQty}
              onChange={(e) => setAddQty(fromHindiDigits(e.target.value).replace(/[^\d.]/g, ""))}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-base font-bold outline-none focus:border-[#B91C1C]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#FFF5F5] px-5 text-sm font-bold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            <Plus className="h-4 w-4" />
            <span>{t.common.add}</span>
          </button>
        </form>
      )}

      <div className="pt-2">
        <button
          type="button"
          disabled={!canConfirm}
          onClick={() => setConfirmOpen(true)}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#B91C1C] px-6 text-lg font-semibold text-white shadow-sm hover:bg-[#881313] disabled:opacity-45"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>{submitting ? t.review.sending : t.review.sendBtn}</span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={t.review.dialogTitle}
        message={`${formatNum(draftItems.length, lang)} ${lang === "hi" ? "सामान" : "item(s)"}`}
        confirmLabel={t.review.dialogBtn}
        busy={submitting}
        onConfirm={handleConfirmOrder}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
