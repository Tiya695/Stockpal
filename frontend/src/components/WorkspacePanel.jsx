import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  HelpCircle,
  MessageCircle,
  Minus,
  PackageCheck,
  PackageOpen,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  Volume2,
} from "lucide-react";

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-900 border-amber-200",
  accepted: "bg-teal-50 text-teal-800 border-teal-200",
  query: "bg-rose-50 text-rose-800 border-rose-200",
  delivered: "bg-blue-50 text-blue-800 border-blue-200",
};

const SAMPLE_CSV = `shop_phone,date,product,qty,unit
9876543210,2026-12-28,Rice,18,kg
9876543210,2026-12-28,Sugar,10,kg
9876543212,2026-12-28,Oil,6,l
`;

function speakReplyAloud(voiceResult, products) {
  if (!("speechSynthesis" in window) || !voiceResult) return;
  const items = voiceResult.items || [];
  let text = "Koi valid item nahi mila. Kripya dubara bolein.";
  if (items.length > 0) {
    text = items
      .map((item) => {
        const prod = products.find((p) => p.id === item.product_id);
        const label = prod?.name || item.heard || "item";
        if (item.needs_check) return `${label} kripya check karein`;
        if (item.action === "remove") return `${label} hata diya`;
        return `${item.qty || ""} ${item.unit || ""} ${label} joda gaya`.trim();
      })
      .join(". ");
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
  if (hiVoice) utter.voice = hiVoice;
  utter.lang = "hi-IN";
  utter.rate = 0.96;
  window.speechSynthesis.speak(utter);
}

export default function WorkspacePanel({
  user,
  products,
  suggestions,
  suggestionsLoading,
  onRefreshSuggestions,
  voiceResult,
  onApplyVoiceToDraft,
  draftItems,
  onSeedAllSuggestions,
  onToggleSuggestionInDraft,
  onUpdateDraftItem,
  onRemoveDraftItem,
  onAddManualProduct,
  onConfirmOrder,
  confirmingOrder,
  confirmedOrderId,
  orders,
  ordersLoading,
  onRefreshOrders,
  onPatchOrder,
  onUploadCsv,
  csvResult,
  csvUploading,
  onOpenAuth,
}) {
  const isDistributor = user?.role === "distributor";
  const [selectedProdId, setSelectedProdId] = useState(
    products[0]?.id ? String(products[0].id) : "1"
  );
  const [manualQty, setManualQty] = useState("5");
  const [orderFilter, setOrderFilter] = useState("all");
  const [distNotes, setDistNotes] = useState({});
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [csvFile, setCsvFile] = useState(null);

  const flaggedCount = draftItems.filter(
    (item) => item.needs_check || !item.product_id || !item.qty || Number(item.qty) <= 0
  ).length;
  const canConfirm = Boolean(user && !isDistributor && draftItems.length > 0 && flaggedCount === 0 && !confirmingOrder);

  function handleDownloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stockpal-sample-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      id="workspace-heading"
      className="no-print animate-fade-slide-up mx-auto max-w-6xl space-y-6 px-4 pb-10 sm:px-6"
    >
      {/* 1. VOICE TRANSCRIPT & SAFETY CHECK CARD */}
      {voiceResult && (
        <div
          id="voice-section"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                  Voice Parser
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-600">
                  mode: {voiceResult.mode}
                </span>
              </div>
              <h2 className="mt-1.5 text-xl font-extrabold text-[#0a0a0a]">
                &ldquo;{voiceResult.transcript}&rdquo;
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => speakReplyAloud(voiceResult, products)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition hover:border-[#4580f7] hover:text-[#0876ed]"
              >
                <Volume2 className="h-4 w-4 text-[#0876ed]" />
                <span>Play Hindi Reply</span>
              </button>

              {voiceResult.items?.length > 0 && !isDistributor && (
                <button
                  type="button"
                  onClick={() => onApplyVoiceToDraft(voiceResult.items)}
                  className="instantly-liquid-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
                >
                  <span className="button-fill" aria-hidden="true" />
                  <span className="btn-label">Apply to Order Draft</span>
                </button>
              )}
            </div>
          </div>

          {!voiceResult.items || voiceResult.items.length === 0 ? (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
              <MessageCircle className="h-4 w-4 text-[#0876ed]" />
              <span>No valid order items extracted (prompt injection or non-order speech safely ignored).</span>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {voiceResult.items.map((item, idx) => {
                const prod = products.find((p) => p.id === item.product_id);
                const label = prod?.name || item.heard || "Unknown item";
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-4 ${
                      item.needs_check
                        ? "border-amber-300 bg-amber-50/70"
                        : "border-teal-200 bg-teal-50/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-[#0a0a0a]">{label}</div>
                        <div className="text-xs text-[#6d727e]">Heard: &ldquo;{item.heard}&rdquo;</div>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#0876ed] shadow-2xs">
                        {item.qty !== null && item.qty !== undefined
                          ? `${item.qty} ${item.unit || ""}`
                          : "qty?"}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {item.action}
                      </span>
                      {item.needs_check ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-900">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                          {item.why || "Please check"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DISTRIBUTOR VIEW */}
      {isDistributor ? (
        <div className="space-y-6">
          {/* Incoming Orders */}
          <div
            id="orders-section"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                  01 / Distributor Queue
                </span>
                <h2 className="mt-1 text-xl font-extrabold text-[#0a0a0a]">
                  Incoming Shop Orders
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {["all", "pending", "accepted", "query", "delivered"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOrderFilter(s)}
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase transition ${
                      orderFilter === s
                        ? "bg-[#0a0a0a] text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {s}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onRefreshOrders}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:border-[#4580f7]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>

            {ordersLoading ? (
              <div className="mt-4 h-32 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {orders
                  .filter((o) => orderFilter === "all" || o.status === orderFilter)
                  .map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#0876ed]">
                            <Store className="h-4 w-4" />
                          </span>
                          <div>
                            <div className="text-sm font-extrabold text-[#0a0a0a]">
                              {order.shop_name} · #{order.id}
                            </div>
                            <div className="text-xs text-[#6d727e]">
                              {order.shop_phone} · {new Date(order.created_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            STATUS_BADGE[order.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-1.5">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-800">{it.name}</span>
                            <span className="font-bold text-[#0876ed]">
                              {it.qty} {it.unit}
                            </span>
                          </div>
                        ))}
                      </div>

                      {order.note && (
                        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                          Note: {order.note}
                        </p>
                      )}

                      <input
                        type="text"
                        value={distNotes[order.id] ?? ""}
                        onChange={(e) =>
                          setDistNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Optional note (e.g. Confirm unusual qty?)"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#0876ed] focus:outline-none"
                      />

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            await onPatchOrder(order.id, "accepted", distNotes[order.id]);
                            setBusyOrderId(null);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-teal-600 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            await onPatchOrder(order.id, "query", distNotes[order.id]);
                            setBusyOrderId(null);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                          <HelpCircle className="h-3.5 w-3.5" /> Query
                        </button>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            await onPatchOrder(order.id, "delivered", distNotes[order.id]);
                            setBusyOrderId(null);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0a0a0a] py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <PackageCheck className="h-3.5 w-3.5" /> Delivered
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* CSV Upload */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                  02 / Invoice Import
                </span>
                <h2 className="mt-1 text-xl font-extrabold text-[#0a0a0a]">
                  Upload Distributor Invoice CSV
                </h2>
              </div>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#4580f7]"
              >
                <Download className="h-3.5 w-3.5" /> Sample CSV
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (csvFile) onUploadCsv(csvFile);
              }}
              className="mt-4 flex flex-wrap items-center gap-3"
            >
              <label className="flex flex-1 min-w-[220px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#fbfbfc] px-4 py-3 text-xs font-semibold text-slate-700">
                <FileSpreadsheet className="h-4 w-4 text-[#0876ed]" />
                <span>{csvFile ? csvFile.name : "Choose .csv (shop_phone,date,product,qty,unit)"}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={!csvFile || csvUploading}
                className="instantly-liquid-btn inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
              >
                <span className="button-fill" aria-hidden="true" />
                <Upload className="h-3.5 w-3.5" />
                <span>{csvUploading ? "Uploading..." : "Upload CSV"}</span>
              </button>
            </form>

            {csvResult && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="font-bold text-teal-700">
                  Added {csvResult.added} invoice line{csvResult.added === 1 ? "" : "s"}.
                </div>
                {csvResult.errors?.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-amber-800">
                    {csvResult.errors.map((errMsg, idx) => (
                      <li key={idx}>{errMsg}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SHOPKEEPER WORKSPACE */
        <div className="space-y-6">
          {/* 01 / Suggested Reorder */}
          {user && (
            <div
              id="suggestions-section"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                    01 / 4-Week Forecast
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-[#0a0a0a]">
                    Suggested Reorder for {user.shop_name}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshSuggestions}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${suggestionsLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                  {suggestions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSeedAllSuggestions(suggestions)}
                      className="instantly-liquid-btn inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
                    >
                      <span className="button-fill" aria-hidden="true" />
                      <span>Use All Suggestions</span>
                    </button>
                  )}
                </div>
              </div>

              {suggestionsLoading ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
                  ))}
                </div>
              ) : suggestions.length === 0 ? (
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200 bg-[#fbfbfc] p-6 text-center">
                  <PackageOpen className="h-8 w-8 text-[#0876ed]" />
                  <h3 className="mt-2 text-base font-extrabold text-[#0a0a0a]">
                    No past invoices yet for this shop
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-[#6d727e]">
                    New shops never get guessed numbers. Speak or type items above, or add items
                    manually below.
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {suggestions.map((item, idx) => {
                    const selected = draftItems.some((d) => d.product_id === item.product_id);
                    return (
                      <div
                        key={item.product_id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                          selected
                            ? "border-[#0876ed] bg-blue-50/35"
                            : "border-slate-200 bg-[#fbfbfc]"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-bold text-[#6d727e]">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <h3 className="text-base font-extrabold text-[#0a0a0a]">{item.name}</h3>
                            </div>
                            <span className="rounded-full bg-[#0876ed] px-3 py-0.5 text-xs font-extrabold text-white">
                              {item.qty} {item.unit}
                            </span>
                          </div>
                          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                            <TrendingUp className="h-3.5 w-3.5 text-[#0876ed]" />
                            <span>{item.reason}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleSuggestionInDraft(item)}
                          className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                            selected
                              ? "border border-teal-300 bg-teal-50 text-teal-800"
                              : "border border-slate-200 bg-white text-slate-800 hover:border-[#0876ed]"
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Added to Draft
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" /> Add to Draft
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 02 / Review & Confirm Order */}
          <div
            id="review-section"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                  02 / Shopkeeper Confirmation Gate
                </span>
                <h2 className="mt-1 text-xl font-extrabold text-[#0a0a0a]">
                  Review &amp; Confirm Order ({draftItems.length})
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6d727e]">
                <ShieldCheck className="h-4 w-4 text-[#0876ed]" />
                Nothing sends until you confirm
              </span>
            </div>

            {confirmedOrderId && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm font-bold text-teal-900">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  Order #{confirmedOrderId} confirmed and sent to your distributor!
                </span>
              </div>
            )}

            {flaggedCount > 0 && (
              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {flaggedCount} item{flaggedCount > 1 ? "s" : ""} marked &ldquo;Please check&rdquo;.
                  Resolve or remove before confirming.
                </span>
              </div>
            )}

            {draftItems.length === 0 ? (
              <p className="mt-4 text-sm text-[#6d727e]">
                Draft is empty. Add items from Suggestions, speak/parse above, or pick a product below.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {draftItems.map((item) => {
                  const isFlagged =
                    item.needs_check || !item.product_id || !item.qty || Number(item.qty) <= 0;
                  return (
                    <div
                      key={item.key}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                        isFlagged ? "border-amber-300 bg-amber-50/50" : "border-slate-200 bg-[#fbfbfc]"
                      }`}
                    >
                      <div className="min-w-[180px] flex-1">
                        {item.product_id ? (
                          <div className="text-sm font-extrabold text-[#0a0a0a]">{item.name}</div>
                        ) : (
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
                            className="w-full rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold"
                          >
                            <option value="">
                              Heard &ldquo;{item.heard}&rdquo; — select product...
                            </option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.unit})
                              </option>
                            ))}
                          </select>
                        )}
                        {isFlagged && (
                          <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Please check: {item.why || "Verify item"}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(1, (Number(item.qty) || 1) - 1);
                            onUpdateDraftItem(item.key, {
                              qty: next,
                              needs_check: !item.product_id,
                              why: !item.product_id ? item.why : null,
                            });
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0.5"
                          step="any"
                          value={item.qty ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? null : Number(e.target.value);
                            const bad = val === null || val <= 0 || val > 100;
                            onUpdateDraftItem(item.key, {
                              qty: val,
                              needs_check: !item.product_id || bad,
                              why: !item.product_id
                                ? "Unknown item: please check"
                                : val === null || val <= 0
                                ? "Quantity missing: please check"
                                : val > 100
                                ? "Unusual quantity: please check"
                                : null,
                            });
                          }}
                          className="h-8 w-16 rounded-lg border border-slate-200 bg-white text-center text-xs font-extrabold"
                        />
                        <span className="w-10 text-xs font-bold text-[#6d727e]">{item.unit}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (Number(item.qty) || 0) + 1;
                            onUpdateDraftItem(item.key, {
                              qty: next,
                              needs_check: !item.product_id || next > 100,
                              why: !item.product_id
                                ? item.why
                                : next > 100
                                ? "Unusual quantity: please check"
                                : null,
                            });
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveDraftItem(item.key)}
                          aria-label="Remove item"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add item manually */}
            {products.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <select
                  value={selectedProdId}
                  onChange={(e) => setSelectedProdId(e.target.value)}
                  className="min-w-[180px] flex-1 rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-xs font-bold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={manualQty}
                  onChange={(e) => setManualQty(e.target.value)}
                  className="w-20 rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const p = products.find((x) => x.id === Number(selectedProdId));
                    const q = Number(manualQty);
                    if (p && q > 0) onAddManualProduct(p, q);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#4580f7]/35 bg-[#4580f7]/10 px-4 py-2 text-xs font-bold text-[#0876ed]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add item
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              {!user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="instantly-liquid-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                >
                  <span className="button-fill" aria-hidden="true" />
                  <span className="btn-label">Sign in to Confirm Order</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={onConfirmOrder}
                  className="instantly-liquid-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="button-fill" aria-hidden="true" />
                  <span className="btn-label inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{confirmingOrder ? "Sending..." : "Confirm & Send Order"}</span>
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 03 / Shop Order History */}
          {user && (
            <div
              id="orders-section"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_36px_rgba(15,23,42,0.05)] sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                    03 / Order Tracking
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-[#0a0a0a]">Your Orders</h2>
                </div>
                <button
                  type="button"
                  onClick={onRefreshOrders}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="mt-4 flex items-center gap-2 text-sm text-[#6d727e]">
                  <ClipboardList className="h-4 w-4" />
                  <span>No orders placed yet.</span>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-[#0a0a0a]">
                          Order #{order.id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            STATUS_BADGE[order.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#6d727e]">
                        {new Date(order.created_at).toLocaleString()}
                      </div>
                      {order.note && (
                        <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                          Distributor note: {order.note}
                        </div>
                      )}
                      <div className="rounded-xl border border-slate-200/80 bg-white p-3 space-y-1">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-xs font-semibold">
                            <span>{it.name}</span>
                            <span className="font-bold text-[#0876ed]">
                              {it.qty} {it.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
