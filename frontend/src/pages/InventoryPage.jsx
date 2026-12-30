import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  createProduct,
  discoverProduct,
  getInventory,
  getProducts,
  recordInventoryTransaction,
  uploadInvoicesCsv,
  upsertInventoryItem,
} from "../api";
import ErrorBanner from "../components/ErrorBanner";

const CATEGORIES = ["grain", "pulse", "green", "staple", "regional_produce", "spice", "dairy", "other"];
const UNITS = ["kg", "l", "packet", "bundle", "pcs", "bag", "dozen", "box"];

export default function InventoryPage({ onProductsChanged }) {
  const [inventory, setInventory] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  // Quick sale/restock modal state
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
      const [invData, prodList] = await Promise.all([getInventory(), getProducts()]);
      setInventory(invData);
      setCatalog(Array.isArray(prodList) ? prodList : []);
      if (!editPid && prodList?.length > 0) {
        setEditPid(String(prodList[0].id));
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
  const items = inventory?.items || [];
  const txs = inventory?.recent_transactions || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
            <Boxes className="h-3.5 w-3.5" />
            Real Shop Inventory & Pricing
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Inventory & Onboarding</h1>
          <p className="text-sm text-[#6B4A54]">
            Manage opening stock, verified wholesale/retail prices, daily sales, and regional products.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#4C1526]/20 bg-white px-4 text-sm font-bold text-[#4C1526]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Onboarding Checklist */}
      <section className="rounded-[20px] border border-[#4C1526]/12 bg-white p-4 sm:p-5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#6B4A54]">
          Shop Setup Checklist
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-4">
          {[
            { ok: onboarding.has_profile, label: "1. Shop Profile" },
            { ok: onboarding.has_inventory, label: "2. Opening Stock" },
            { ok: onboarding.has_verified_prices, label: "3. Real Prices Entered" },
            { ok: onboarding.has_sales_or_invoices, label: "4. Sales / Invoices Logged" },
          ].map((step) => (
            <div
              key={step.label}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                step.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-950"
              }`}
            >
              <CheckCircle2 className={`h-4 w-4 shrink-0 ${step.ok ? "text-emerald-700" : "text-amber-600"}`} />
              <span>{step.label}</span>
            </div>
          ))}
        </div>
      </section>

      <ErrorBanner message={error} onDismiss={() => setError("")} />
      {notice && (
        <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          {notice}
        </div>
      )}

      {/* Add / Update Stock & Real Prices */}
      <section className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleSaveInventoryItem}
          className="stockpal-shadow space-y-4 rounded-[22px] border border-[#4C1526]/12 bg-white p-5"
        >
          <h2 className="text-lg font-extrabold text-[#4C1526]">
            Add or Update Stock & Verified Prices
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="inv-prod" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Product
              </label>
              <select
                id="inv-prod"
                value={editPid}
                onChange={(e) => setEditPid(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-bold"
              >
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-stock" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Current Stock
              </label>
              <input
                id="inv-stock"
                type="number"
                min="0"
                step="any"
                value={editStock}
                onChange={(e) => setEditStock(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-reorder" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Reorder Alert Level (optional)
              </label>
              <input
                id="inv-reorder"
                type="number"
                min="0"
                step="any"
                value={editReorderPt}
                onChange={(e) => setEditReorderPt(e.target.value)}
                placeholder="e.g. 5"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-cost" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Wholesale Cost Price (₹)
              </label>
              <input
                id="inv-cost"
                type="number"
                min="1"
                step="any"
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                placeholder="Enter real cost"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-sell" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Selling Price (₹, optional)
              </label>
              <input
                id="inv-sell"
                type="number"
                min="1"
                step="any"
                value={editSell}
                onChange={(e) => setEditSell(e.target.value)}
                placeholder="Enter retail price"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-lead" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Lead Time (Days)
              </label>
              <input
                id="inv-lead"
                type="number"
                min="1"
                max="30"
                value={editLead}
                onChange={(e) => setEditLead(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-supplier" className="block text-xs font-bold uppercase text-[#6B4A54]">
                Supplier / Distributor
              </label>
              <input
                id="inv-supplier"
                type="text"
                value={editSupplier}
                onChange={(e) => setEditSupplier(e.target.value)}
                placeholder="Optional supplier name"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-semibold"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingStock || !editPid}
            className="min-h-[48px] w-full rounded-full bg-[#4C1526] px-6 text-base font-extrabold text-[#FBF7EF] hover:bg-[#6D1F37] disabled:opacity-50"
          >
            {savingStock ? "Saving..." : !editPid ? "Loading products..." : "Save Stock & Prices"}
          </button>
        </form>

        {/* Regional Product Discovery & Manual Catalog Expansion */}
        <div className="stockpal-shadow space-y-4 rounded-[22px] border border-[#4C1526]/12 bg-white p-5">
          <div>
            <h2 className="text-lg font-extrabold text-[#4C1526]">
              Discover or Add Regional Product
            </h2>
            <p className="text-xs text-[#6B4A54]">
              Can&apos;t find a regional item like Mahua? Look it up, confirm details, and save its regional aliases for voice ordering.
            </p>
          </div>

          <form onSubmit={handleDiscover} className="flex gap-2">
            <input
              type="text"
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              placeholder="Search regional name (e.g. Mahua)"
              className="min-h-[46px] flex-1 rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3.5 text-sm font-semibold"
            />
            <button
              type="submit"
              disabled={discovering || !discoverQuery.trim()}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#E8B25A] px-4 text-sm font-extrabold text-[#2E0915] disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              <span>{discovering ? "Searching..." : "Discover"}</span>
            </button>
          </form>

          {discoverResult && (
            <div className="rounded-xl border border-[#E8B25A] bg-amber-50/70 p-3 text-xs space-y-2">
              <p className="font-bold text-[#4C1526]">{discoverResult.message}</p>
              {discoverResult.candidates?.map((cand, idx) => (
                <div key={idx} className="rounded-lg border border-amber-200 bg-white p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#1C0D12]">{cand.name}</span>
                    <span className="rounded-full bg-[#FBF7EF] px-2 py-0.5 text-[10px] font-bold text-[#4C1526]">
                      Source: {cand.source}
                    </span>
                  </div>
                  <p className="mt-1 text-[#6B4A54]">{cand.description}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setNewName(discoverQuery.trim() || cand.name);
                      if (cand.suggested_category) setNewCategory(cand.suggested_category);
                      if (cand.suggested_unit) setNewUnit(cand.suggested_unit);
                    }}
                    className="mt-1.5 rounded-lg bg-[#4C1526] px-3 py-1 text-[11px] font-bold text-white"
                  >
                    Use Details Below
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
              placeholder="Product Name (e.g. Mahua)"
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-bold"
            />
            <input
              type="text"
              value={newAliases}
              onChange={(e) => setNewAliases(e.target.value)}
              placeholder="Aliases (e.g. mahua, महुआ)"
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm font-semibold"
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
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm"
            />
            <input
              type="number"
              min="0"
              step="any"
              value={newOpeningStock}
              onChange={(e) => setNewOpeningStock(e.target.value)}
              placeholder="Opening Stock (optional)"
              className="min-h-[44px] rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={creatingProduct}
              className="sm:col-span-2 inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#4C1526] px-5 text-sm font-extrabold text-[#FBF7EF] hover:bg-[#6D1F37]"
            >
              <Plus className="h-4 w-4" />
              <span>{creatingProduct ? "Adding..." : "Confirm & Add Regional Product"}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Current Inventory Table */}
      <section className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#4C1526]">
            Your Shop Inventory ({items.length})
          </h2>
          <p className="text-xs text-[#6B4A54]">
            Record daily sales (`- Sale`) so forecasts use real consumption instead of purchase estimates.
          </p>
        </div>

        {loading ? (
          <div className="mt-4 h-36 animate-pulse rounded-2xl bg-[#FBF7EF]" />
        ) : items.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#4C1526]/25 bg-[#FBF7EF]/60 p-8 text-center">
            <p className="text-lg font-extrabold text-[#4C1526]">No inventory items recorded yet</p>
            <p className="mt-1 text-sm text-[#6B4A54]">
              Use the form above to enter your opening stock and real prices, or upload a purchase invoice CSV below.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#4C1526]/12 text-xs uppercase text-[#6B4A54]">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">On Hand</th>
                  <th className="py-2 pr-3">Cost / Sell</th>
                  <th className="py-2 pr-3">History</th>
                  <th className="py-2 pr-3">Log Sale / Restock</th>
                  <th className="py-2">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4C1526]/8">
                {items.map((item) => (
                  <tr key={item.product_id}>
                    <td className="py-3 pr-3">
                      <p className="font-extrabold text-[#1C0D12]">{item.name}</p>
                      <p className="text-xs text-[#6B4A54]">{item.category}</p>
                    </td>
                    <td className="py-3 pr-3 font-extrabold text-[#4C1526]">
                      {item.current_stock} {item.unit}
                    </td>
                    <td className="py-3 pr-3">
                      {item.cost_price !== null ? (
                        <div>
                          <span className="font-bold text-[#1C0D12]">
                            ₹{item.cost_price}
                            {item.selling_price ? ` / ₹${item.selling_price}` : ""}
                          </span>
                          <span className="block text-[11px] font-semibold text-emerald-800">
                            {item.price_source === "user_entered" ? "User verified" : "Catalog price"}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                          <AlertTriangle className="h-3 w-3" /> Price missing
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs text-[#6B4A54]">
                      <span>{item.sales_tx_count} sales</span> • <span>{item.invoice_count} invoices</span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0.5"
                          step="any"
                          aria-label={`Transaction qty for ${item.name}`}
                          value={txQtyMap[item.product_id] ?? "1"}
                          onChange={(e) =>
                            setTxQtyMap((p) => ({ ...p, [item.product_id]: e.target.value }))
                          }
                          className="min-h-[40px] w-16 rounded-lg border border-[#4C1526]/20 bg-[#FBF7EF]/60 px-2 text-center font-bold"
                        />
                        <button
                          type="button"
                          disabled={txBusyId === item.product_id}
                          onClick={() => handleQuickTx(item.product_id, "sale")}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-rose-50 px-2.5 text-xs font-extrabold text-rose-800 border border-rose-200 hover:bg-rose-100"
                        >
                          <ArrowDownCircle className="h-3.5 w-3.5" /> Sale
                        </button>
                        <button
                          type="button"
                          disabled={txBusyId === item.product_id}
                          onClick={() => handleQuickTx(item.product_id, "purchase")}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-xs font-extrabold text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                        >
                          <ArrowUpCircle className="h-3.5 w-3.5" /> Restock
                        </button>
                      </div>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => populateEditForm(item)}
                        className="min-h-[40px] rounded-lg border border-[#4C1526]/20 px-3 text-xs font-bold text-[#4C1526] hover:bg-[#FBF7EF]"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Shop Purchase Invoice CSV Upload + Recent Transactions */}
      <section className="grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleUploadCsv}
          className="stockpal-shadow space-y-3 rounded-[22px] border border-[#4C1526]/12 bg-white p-5"
        >
          <div className="flex items-center gap-2 text-lg font-extrabold text-[#4C1526]">
            <FileSpreadsheet className="h-5 w-5" />
            <h2>Upload Purchase Invoices (CSV)</h2>
          </div>
          <p className="text-xs text-[#6B4A54]">
            Columns: <code className="font-mono font-bold">shop_phone,date,product,qty,unit</code>.
            Purchase invoices are clearly labeled as purchase-inferred unless sales are logged.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-[#6B4A54] file:mr-3 file:min-h-[42px] file:rounded-xl file:border-0 file:bg-[#4C1526] file:px-4 file:text-xs file:font-bold file:text-[#FBF7EF]"
          />
          <button
            type="submit"
            disabled={!csvFile || uploadingCsv}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#E8B25A] px-5 text-sm font-extrabold text-[#2E0915] disabled:opacity-45"
          >
            <Upload className="h-4 w-4" />
            <span>{uploadingCsv ? "Uploading..." : "Upload Shop Invoices"}</span>
          </button>

          {csvResult && (
            <div className="rounded-xl border border-[#4C1526]/15 bg-[#FBF7EF] p-3 text-xs">
              <p className="font-extrabold text-emerald-800">Added {csvResult.added} invoice line(s).</p>
              {csvResult.errors?.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-rose-800">
                  {csvResult.errors.slice(0, 5).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>

        <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-5">
          <h2 className="text-lg font-extrabold text-[#4C1526]">Recent Stock Movements</h2>
          {txs.length === 0 ? (
            <p className="mt-3 text-sm text-[#6B4A54]">No stock movements logged yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#4C1526]/8 text-sm">
              {txs.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-bold text-[#1C0D12]">{t.product_name}</span>
                    <span className="ml-2 rounded-full bg-[#FBF7EF] px-2 py-0.5 text-[11px] font-bold uppercase text-[#4C1526]">
                      {t.tx_type.replace("_", " ")}
                    </span>
                  </div>
                  <span className="font-extrabold text-[#4C1526]">
                    {t.qty} {t.unit} • {t.occurred_on}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
