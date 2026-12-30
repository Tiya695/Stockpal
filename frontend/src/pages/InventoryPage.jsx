import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import {
  createProduct,
  discoverProduct,
  getInventory,
  getProducts,
  getStockHealth,
  recordInventoryTransaction,
  uploadInvoicesCsv,
  upsertInventoryItem,
} from "../api";
import ErrorBanner from "../components/ErrorBanner";
import StatusBadge from "../components/StatusBadge";
import { useLanguage } from "../i18n";

const CATEGORIES = ["grain", "pulse", "green", "staple", "regional_produce", "spice", "dairy", "other"];
const UNITS = ["kg", "l", "packet", "bundle", "pcs", "bag", "dozen", "box"];

export default function InventoryPage({ onProductsChanged }) {
  const { t } = useLanguage();
  const [inventory, setInventory] = useState(null);
  const [healthMap, setHealthMap] = useState({});
  const [catalog, setCatalog] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Toggleable forms so the main product list stays clean & uncluttered
  const [showStockForm, setShowStockForm] = useState(false);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);

  // Add / Edit existing catalog product into shop inventory
  const [editPid, setEditPid] = useState("");
  const [editStock, setEditStock] = useState("10");
  const [editCost, setEditCost] = useState("");
  const [editSell, setEditSell] = useState("");
  const [editLead, setEditLead] = useState("2");
  const [editMoq, setEditMoq] = useState("1");
  const [editReorderPt, setEditReorderPt] = useState("");
  const [editSupplier, setEditSupplier] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  // Regional product discovery + manual creation
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discoverResult, setDiscoverResult] = useState(null);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("regional_produce");
  const [newUnit, setNewUnit] = useState("kg");
  const [newAliases, setNewAliases] = useState("");
  const [newCost, setNewCost] = useState("");
  const [newSell, setNewSell] = useState("");
  const [newOpeningStock, setNewOpeningStock] = useState("");
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Quick sale/restock state
  const [txBusyId, setTxBusyId] = useState(null);
  const [txQtyMap, setTxQtyMap] = useState({});

  // Purchase CSV upload
  const [csvFile, setCsvFile] = useState(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [csvResult, setCsvResult] = useState(null);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [invData, prodList, hData] = await Promise.all([
        getInventory(),
        getProducts(),
        getStockHealth().catch(() => null),
      ]);
      setInventory(invData);
      setCatalog(Array.isArray(prodList) ? prodList : []);
      const hMap = {};
      for (const it of hData?.items || []) {
        hMap[it.product_id] = it.status;
      }
      setHealthMap(hMap);

      if (!editPid && prodList?.length > 0) {
        setEditPid(String(prodList[0].id));
      }
      if (!invData?.items?.length) {
        setShowStockForm(true);
      }
      if (onProductsChanged && Array.isArray(prodList)) {
        onProductsChanged(prodList);
      }
    } catch (err) {
      setError(err?.message || "Could not load shop inventory.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function populateEditForm(item) {
    setEditPid(String(item.product_id));
    setEditStock(String(item.current_stock));
    setEditCost(item.cost_price !== null && item.cost_price !== undefined ? String(item.cost_price) : "");
    setEditSell(item.selling_price !== null && item.selling_price !== undefined ? String(item.selling_price) : "");
    setEditLead(String(item.lead_time_days || 2));
    setEditMoq(String(item.moq || 1));
    setEditReorderPt(item.reorder_point !== null && item.reorder_point !== undefined ? String(item.reorder_point) : "");
    setEditSupplier(item.supplier_name || "");
    setShowStockForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveInventoryItem(e) {
    e.preventDefault();
    if (!editPid) return;
    setSavingStock(true);
    setError("");
    setNotice("");
    try {
      const pid = Number(editPid);
      await upsertInventoryItem(pid, {
        current_stock: Math.max(0, Number(editStock) || 0),
        custom_cost_price: editCost.trim() ? Number(editCost) : null,
        custom_selling_price: editSell.trim() ? Number(editSell) : null,
        moq: Math.max(1, Number(editMoq) || 1),
        lead_time_days: Math.max(1, Number(editLead) || 2),
        reorder_point: editReorderPt.trim() ? Number(editReorderPt) : null,
        supplier_name: editSupplier.trim() || null,
      });
      setNotice("Inventory and pricing saved.");
      await loadAll();
    } catch (err) {
      setError(err?.message || "Could not save inventory item.");
    } finally {
      setSavingStock(false);
    }
  }

  async function handleQuickTx(productId, txType) {
    const qty = Number(txQtyMap[productId] || 1);
    if (!qty || qty <= 0) return;
    setTxBusyId(productId);
    setError("");
    setNotice("");
    try {
      await recordInventoryTransaction({ product_id: productId, tx_type: txType, qty });
      setNotice(`Recorded ${txType} of ${qty}.`);
      await loadAll();
    } catch (err) {
      setError(err?.message || `Failed to record ${txType}.`);
    } finally {
      setTxBusyId(null);
    }
  }

  async function handleDiscover(e) {
    e.preventDefault();
    const q = discoverQuery.trim();
    if (!q) return;
    setDiscovering(true);
    setError("");
    setNotice("");
    try {
      const res = await discoverProduct(q);
      setDiscoverResult(res);
      setNewName(q);
      setNewAliases(q.toLowerCase());
      if (res.candidates?.length > 0 && res.candidates[0].suggested_category) {
        setNewCategory(res.candidates[0].suggested_category);
      }
      if (res.candidates?.length > 0 && res.candidates[0].suggested_unit) {
        setNewUnit(res.candidates[0].suggested_unit);
      }
    } catch (err) {
      setError(err?.message || "Product discovery failed.");
    } finally {
      setDiscovering(false);
    }
  }

  async function handleCreateRegionalProduct(e) {
    e.preventDefault();
    if (!newName.trim()) {
      setError("Enter a product name before saving.");
      return;
    }
    setCreatingProduct(true);
    setError("");
    setNotice("");
    try {
      const created = await createProduct({
        name: newName.trim(),
        category: newCategory,
        unit: newUnit,
        aliases: newAliases
          .split(",")
          .map((a) => a.trim().toLowerCase())
          .filter(Boolean),
        cost_price: newCost.trim() ? Number(newCost) : null,
        selling_price: newSell.trim() ? Number(newSell) : null,
        opening_stock: newOpeningStock.trim() ? Number(newOpeningStock) : 0,
      });
      setNotice(`Added "${created.name}" (${created.unit}) to your catalog and inventory.`);
      setDiscoverQuery("");
      setDiscoverResult(null);
      setNewName("");
      setNewAliases("");
      setNewCost("");
      setNewSell("");
      setNewOpeningStock("");
      await loadAll();
    } catch (err) {
      setError(err?.message || "Failed to add product.");
    } finally {
      setCreatingProduct(false);
    }
  }

  async function handleUploadCsv(e) {
    e.preventDefault();
    if (!csvFile) return;
    setUploadingCsv(true);
    setError("");
    setCsvResult(null);
    try {
      const res = await uploadInvoicesCsv(csvFile);
      setCsvResult(res);
      await loadAll();
    } catch (err) {
      setError(err?.message || "Invoice CSV upload failed.");
    } finally {
      setUploadingCsv(false);
    }
  }

  const onboarding = inventory?.onboarding || {};
  const allItems = inventory?.items || [];
  const filteredItems = searchQuery.trim()
    ? allItems.filter((it) => it.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : allItems;
  const txs = inventory?.recent_transactions || [];

  function resolveItemStatus(item) {
    if (healthMap[item.product_id]) return healthMap[item.product_id];
    if (item.current_stock <= 0) return "critical";
    if (item.reorder_point !== null && item.current_stock <= item.reorder_point) return "low_stock";
    return "healthy";
  }

  return (
    <div className="space-y-5">
      {/* Header & Simple Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.inventory.title}</h1>
          <p className="mt-0.5 text-base text-[#5A685D]">{t.inventory.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowStockForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white hover:bg-[#163B20]"
          >
            {showStockForm ? <ChevronUp className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showStockForm ? t.inventory.hideForm : t.inventory.addProductBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdvancedTools((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#DCE3D5] bg-white px-4 text-sm font-bold text-[#1E4D2B] hover:bg-[#E5EFE3]"
          >
            {showAdvancedTools ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>{showAdvancedTools ? t.inventory.hideAdvanced : t.inventory.advancedToolsBtn}</span>
          </button>
        </div>
      </div>

      {/* Compact Shop Setup Checklist when not complete */}
      {(!onboarding.has_inventory || !onboarding.has_verified_prices || !onboarding.has_sales_or_invoices) && (
        <section className="stockpal-cream-panel rounded-2xl p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5A685D]">
            {t.inventory.checklistTitle}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-4">
            {[
              { ok: onboarding.has_profile, label: t.inventory.stepProfile },
              { ok: onboarding.has_inventory, label: t.inventory.stepStock },
              { ok: onboarding.has_verified_prices, label: t.inventory.stepPrices },
              { ok: onboarding.has_sales_or_invoices, label: t.inventory.stepHistory },
            ].map((step) => (
              <div
                key={step.label}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
                  step.ok ? "bg-[#E5EFE3] text-[#1E4D2B]" : "bg-white text-[#5A685D]"
                }`}
              >
                <CheckCircle2 className={`h-4 w-4 shrink-0 ${step.ok ? "text-[#1E4D2B]" : "text-amber-500"}`} />
                <span>{step.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ErrorBanner message={error} onDismiss={() => setError("")} />
      {notice && (
        <div role="status" className="rounded-2xl border border-[#DCE3D5] bg-[#E5EFE3] px-4 py-3 text-sm font-bold text-[#1E4D2B]">
          {notice}
        </div>
      )}

      {/* Simple Expandable Form: Add / Update Stock & Prices */}
      {showStockForm && (
        <form
          onSubmit={handleSaveInventoryItem}
          className="stockpal-surface space-y-4 rounded-2xl p-5"
        >
          <h2 className="text-lg font-extrabold text-[#1E4D2B]">{t.inventory.formTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="inv-prod" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.productField}
              </label>
              <select
                id="inv-prod"
                value={editPid}
                onChange={(e) => setEditPid(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-bold"
              >
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-stock" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.currentStockField}
              </label>
              <input
                id="inv-stock"
                type="number"
                min="0"
                step="any"
                value={editStock}
                onChange={(e) => setEditStock(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-cost" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.costField}
              </label>
              <input
                id="inv-cost"
                type="number"
                min="1"
                step="any"
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                placeholder="₹ e.g. 55"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-reorder" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.reorderField}
              </label>
              <input
                id="inv-reorder"
                type="number"
                min="0"
                step="any"
                value={editReorderPt}
                onChange={(e) => setEditReorderPt(e.target.value)}
                placeholder="e.g. 5"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-sell" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.sellField}
              </label>
              <input
                id="inv-sell"
                type="number"
                min="1"
                step="any"
                value={editSell}
                onChange={(e) => setEditSell(e.target.value)}
                placeholder="Optional"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-lead" className="block text-xs font-bold text-[#5A685D]">
                {t.inventory.leadField}
              </label>
              <input
                id="inv-lead"
                type="number"
                min="1"
                max="30"
                value={editLead}
                onChange={(e) => setEditLead(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-base font-bold"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingStock || !editPid}
            className="min-h-[48px] rounded-full bg-[#1E4D2B] px-7 text-base font-bold text-white hover:bg-[#163B20] disabled:opacity-50"
          >
            {savingStock ? t.inventory.savingStock : !editPid ? t.common.pleaseWait : t.inventory.saveStockBtn}
          </button>
        </form>
      )}

      {/* Optional Advanced Tools: Regional Discovery + CSV Upload */}
      {showAdvancedTools && (
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="stockpal-surface space-y-4 rounded-2xl p-5">
            <div>
              <h2 className="text-lg font-extrabold text-[#1E4D2B]">{t.inventory.discoverTitle}</h2>
              <p className="text-sm text-[#5A685D]">{t.inventory.discoverSub}</p>
            </div>

            <form onSubmit={handleDiscover} className="flex gap-2">
              <input
                type="text"
                value={discoverQuery}
                onChange={(e) => setDiscoverQuery(e.target.value)}
                placeholder={t.inventory.discoverPlaceholder}
                className="min-h-[44px] flex-1 rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3.5 text-sm font-semibold"
              />
              <button
                type="submit"
                disabled={discovering || !discoverQuery.trim()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E5EFE3] px-4 text-sm font-bold text-[#1E4D2B] disabled:opacity-50"
              >
                <Search className="h-4 w-4" />
                <span>{discovering ? t.inventory.searching : t.inventory.discoverBtn}</span>
              </button>
            </form>

            {discoverResult && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs space-y-2">
                <p className="font-bold text-[#1F2922]">{discoverResult.message}</p>
                {discoverResult.candidates?.map((cand, idx) => (
                  <div key={idx} className="rounded-lg border border-amber-200 bg-white p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#1F2922]">{cand.name}</span>
                      <span className="rounded-full bg-[#F5EFE0] px-2 py-0.5 text-[10px] font-bold text-[#1E4D2B]">
                        {cand.source}
                      </span>
                    </div>
                    <p className="mt-1 text-[#5A685D]">{cand.description}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewName(discoverQuery.trim() || cand.name);
                        if (cand.suggested_category) setNewCategory(cand.suggested_category);
                        if (cand.suggested_unit) setNewUnit(cand.suggested_unit);
                      }}
                      className="mt-1.5 rounded-lg bg-[#1E4D2B] px-3 py-1 text-[11px] font-bold text-white"
                    >
                      {t.inventory.useDetails}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleCreateRegionalProduct} className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name (e.g. Mahua)"
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-bold"
              />
              <input
                type="text"
                value={newAliases}
                onChange={(e) => setNewAliases(e.target.value)}
                placeholder="Aliases (mahua, महुआ)"
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm font-semibold"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="any"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                placeholder="Cost ₹ (optional)"
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={newOpeningStock}
                onChange={(e) => setNewOpeningStock(e.target.value)}
                placeholder="Opening Stock (optional)"
                className="min-h-[44px] rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 px-3 text-sm"
              />
              <button
                type="submit"
                disabled={creatingProduct}
                className="sm:col-span-2 inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white hover:bg-[#163B20]"
              >
                <Plus className="h-4 w-4" />
                <span>{creatingProduct ? t.inventory.addingRegional : t.inventory.confirmAddRegional}</span>
              </button>
            </form>
          </div>

          <div className="space-y-4">
            <form onSubmit={handleUploadCsv} className="stockpal-surface space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-lg font-extrabold text-[#1E4D2B]">
                <FileSpreadsheet className="h-5 w-5" />
                <h2>{t.inventory.csvTitle}</h2>
              </div>
              <p className="text-xs text-[#5A685D]">{t.inventory.csvSub}</p>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-[#5A685D] file:mr-3 file:min-h-[40px] file:rounded-xl file:border-0 file:bg-[#E5EFE3] file:px-4 file:text-xs file:font-bold file:text-[#1E4D2B]"
              />
              <button
                type="submit"
                disabled={!csvFile || uploadingCsv}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1E4D2B] px-5 text-sm font-bold text-white disabled:opacity-45"
              >
                <Upload className="h-4 w-4" />
                <span>{uploadingCsv ? t.common.pleaseWait : t.inventory.csvBtn}</span>
              </button>

              {csvResult && (
                <div className="rounded-xl bg-[#E5EFE3] p-3 text-xs font-bold text-[#1E4D2B]">
                  Added {csvResult.added} invoice line(s).
                </div>
              )}
            </form>

            <div className="stockpal-surface rounded-2xl p-5">
              <h2 className="text-base font-extrabold text-[#1F2922]">{t.inventory.recentTitle}</h2>
              {txs.length === 0 ? (
                <p className="mt-2 text-sm text-[#5A685D]">{t.inventory.noMovements}</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#ECEEE6] text-sm">
                  {txs.slice(0, 5).map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between py-2">
                      <span className="font-semibold text-[#1F2922]">
                        {tx.product_name}{" "}
                        <span className="text-xs text-[#5A685D]">({tx.tx_type.replace("_", " ")})</span>
                      </span>
                      <span className="font-bold text-[#1E4D2B]">
                        {tx.qty} {tx.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Clean Kirana Product List (Matches Reference Screen) */}
      <section className="stockpal-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-[#1F2922]">
            Your Shop Inventory ({allItems.length})
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A685D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.common.search}
              className="min-h-[40px] w-full rounded-full border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-9 pr-4 text-sm outline-none focus:border-[#1E4D2B] focus:bg-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="h-36 animate-pulse rounded-xl bg-[#F5EFE0]" />
        ) : allItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DCE3D5] bg-[#FBF7EC]/70 p-8 text-center">
            <p className="text-lg font-extrabold text-[#1E4D2B]">{t.inventory.emptyTitle}</p>
            <p className="mt-1 text-sm text-[#5A685D]">{t.inventory.emptySub}</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEEE6]">
            {filteredItems.map((item) => {
              const st = resolveItemStatus(item);
              return (
                <li
                  key={item.product_id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-[180px]">
                    <div className="flex items-center gap-2">
                      <p className="text-base font-extrabold text-[#1F2922]">{item.name}</p>
                      <StatusBadge status={st} />
                    </div>
                    <p className="mt-0.5 text-sm text-[#5A685D]">
                      {t.inventory.stockLabel}:{" "}
                      <strong className="text-[#1F2922]">
                        {item.current_stock} {item.unit}
                      </strong>
                      {item.cost_price !== null ? (
                        <> • ₹{item.cost_price}/{item.unit}</>
                      ) : (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3" /> {t.inventory.priceMissing}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="number"
                      min="0.5"
                      step="any"
                      aria-label={`Transaction qty for ${item.name}`}
                      value={txQtyMap[item.product_id] ?? "1"}
                      onChange={(e) =>
                        setTxQtyMap((p) => ({ ...p, [item.product_id]: e.target.value }))
                      }
                      className="min-h-[38px] w-14 rounded-lg border border-[#DCE3D5] bg-[#FBF7EC]/70 px-1.5 text-center text-sm font-bold"
                    />
                    <button
                      type="button"
                      disabled={txBusyId === item.product_id}
                      onClick={() => handleQuickTx(item.product_id, "sale")}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-amber-50 px-3 text-xs font-bold text-amber-900 border border-amber-200 hover:bg-amber-100"
                    >
                      <ArrowDownCircle className="h-3.5 w-3.5" /> {t.inventory.saleBtn}
                    </button>
                    <button
                      type="button"
                      disabled={txBusyId === item.product_id}
                      onClick={() => handleQuickTx(item.product_id, "purchase")}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#E5EFE3] px-3 text-xs font-bold text-[#1E4D2B] hover:bg-[#D6E7D4]"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" /> {t.inventory.restockBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => populateEditForm(item)}
                      className="min-h-[38px] rounded-full border border-[#DCE3D5] bg-white px-3.5 text-xs font-bold text-[#1F2922] hover:bg-[#F5EFE0]"
                    >
                      {t.common.edit}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
