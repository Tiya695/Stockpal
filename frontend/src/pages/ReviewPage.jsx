import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { createOrder } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import ErrorBanner from "../components/ErrorBanner";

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
      <div className="stockpal-shadow animate-fade-slide-up rounded-[24px] border border-emerald-200 bg-white p-6 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[#4C1526]">
          Order #{confirmedOrderId} Sent!
        </h1>
        <p className="mx-auto mt-2 max-w-md text-base text-[#6B4A54]">
          Your distributor has received this order and can now Accept or Query it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="stockpal-liquid-btn inline-flex min-h-[52px] items-center rounded-full px-6 text-base font-bold"
          >
            <span className="button-fill" aria-hidden="true" />
            <span>View Order History</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex min-h-[52px] items-center rounded-full border-2 border-[#4C1526]/20 bg-[#FBF7EF] px-6 text-base font-bold text-[#4C1526]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Shopkeeper Always Confirms
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Review & Confirm Order</h1>
        <p className="text-base text-[#6B4A54]">
          Nothing is ordered until you fix every &ldquo;Please check&rdquo; flag and tap Confirm.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {flaggedCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border-2 border-[#E8B25A] bg-amber-50 px-4 py-3.5 text-base font-bold text-amber-950"
        >
          <AlertTriangle className="h-6 w-6 shrink-0 text-amber-700" />
          <span>
            {flaggedCount} item{flaggedCount > 1 ? "s" : ""} marked &ldquo;Please check&rdquo;. Fix or remove{" "}
            {flaggedCount > 1 ? "them" : "it"} before confirming.
          </span>
        </div>
      )}

      {draftItems.length === 0 ? (
        <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 text-center">
          <p className="text-lg font-bold text-[#4C1526]">Your draft order is empty.</p>
          <p className="mt-1 text-base text-[#6B4A54]">
            Add an item below, use Suggested items from Dashboard, or speak your order.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {draftItems.map((item) => {
            const isFlagged =
              item.needs_check || !item.product_id || !item.qty || Number(item.qty) <= 0;
            const maxSensible = getMaxSensible(item.product_id);
            return (
              <div
                key={item.key}
                className={`stockpal-shadow rounded-[20px] border-2 bg-white p-4 sm:p-5 ${
                  isFlagged ? "border-[#E8B25A] bg-amber-50/40" : "border-[#4C1526]/10"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    {item.product_id ? (
                      <h2 className="text-lg font-extrabold text-[#1C0D12]">{item.name}</h2>
                    ) : (
                      <div>
                        <label className="block text-sm font-bold text-amber-950">
                          Heard &ldquo;{item.heard}&rdquo; — choose product:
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
                          className="mt-1.5 min-h-[48px] w-full rounded-xl border border-amber-400 bg-white px-3 text-base font-bold text-[#1C0D12]"
                        >
                          <option value="">Select matching product...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.unit})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {isFlagged && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#E8B25A]/30 px-2.5 py-1 text-sm font-bold text-[#4C1526]">
                        <AlertTriangle className="h-4 w-4 text-amber-700" />
                        <span>Please check: {item.why || "Verify product and quantity"}</span>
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
                      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF] text-[#4C1526]"
                    >
                      <Minus className="h-5 w-5" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0.5"
                        step="any"
                        aria-label={`Quantity for ${item.name || item.heard}`}
                        value={item.qty ?? ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? null : Number(e.target.value);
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
                        className="min-h-[48px] w-20 rounded-xl border border-[#4C1526]/25 bg-white px-2 text-center text-base font-extrabold text-[#1C0D12]"
                      />
                      <span className="text-base font-bold text-[#6B4A54]">{item.unit || ""}</span>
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
                      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF] text-[#4C1526]"
                    >
                      <Plus className="h-5 w-5" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Remove ${item.name || item.heard}`}
                      onClick={() => onRemoveDraftItem(item.key)}
                      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-5 w-5" />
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
          className="stockpal-shadow flex flex-wrap items-end gap-3 rounded-[20px] border border-[#4C1526]/12 bg-white p-4"
        >
          <div className="flex-1 min-w-[180px]">
            <label htmlFor="add-product-select" className="block text-sm font-bold text-[#6B4A54]">
              Add Product
            </label>
            <select
              id="add-product-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.unit})
                </option>
              ))}
            </select>
          </div>
          <div className="w-28">
            <label htmlFor="add-product-qty" className="block text-sm font-bold text-[#6B4A54]">
              Qty
            </label>
            <input
              id="add-product-qty"
              type="number"
              min="1"
              value={addQty}
              onChange={(e) => setAddQty(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#E8B25A] px-5 text-base font-extrabold text-[#2E0915] hover:bg-[#f0be6b]"
          >
            <Plus className="h-5 w-5" />
            <span>Add</span>
          </button>
        </form>
      )}

      <div className="pt-2">
        <button
          type="button"
          disabled={!canConfirm}
          onClick={() => setConfirmOpen(true)}
          className="stockpal-liquid-btn flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full px-6 text-lg font-extrabold shadow-lg disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="button-fill" aria-hidden="true" />
          <CheckCircle2 className="h-6 w-6" />
          <span>{submitting ? "Sending order..." : "Confirm & Send Order"}</span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Send order to distributor?"
        message={`You are placing an order for ${draftItems.length} item(s). Once sent, your distributor can Accept or Query it.`}
        confirmLabel="Send Order"
        busy={submitting}
        onConfirm={handleConfirmOrder}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
