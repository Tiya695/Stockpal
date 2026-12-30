import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ClipboardList,
  Home,
  Mic,
  ShoppingBag,
  User,
  WifiOff,
} from "lucide-react";
import {
  clearAuthSession,
  createOrder,
  getMe,
  getOrders,
  getProducts,
  getStoredToken,
  getSuggestions,
  login,
  patchOrder,
  sendVoice,
  uploadInvoicesCsv,
} from "./api";
import AccountDrawer from "./components/AccountDrawer";
import ErrorBanner from "./components/ErrorBanner";
import FeatureBento from "./components/FeatureBento";
import FooterAndFaq from "./components/FooterAndFaq";
import HowItWorks from "./components/HowItWorks";
import InputPanel from "./components/InputPanel";
import PainPoints from "./components/PainPoints";
import PipelineShowcase from "./components/PipelineShowcase";
import WorkspacePanel from "./components/WorkspacePanel";
import { MOCK_PRODUCTS, mockParseVoiceText } from "./mock/mockData";

function newRequestId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState(MOCK_PRODUCTS);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const [voiceText, setVoiceText] = useState("");
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceResult, setVoiceResult] = useState(null);

  const [draftItems, setDraftItems] = useState([]);
  const [requestId, setRequestId] = useState(() => newRequestId());
  const [confirmingOrder, setConfirmingOrder] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState(null);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [csvResult, setCsvResult] = useState(null);
  const [csvUploading, setCsvUploading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("how-it-works-heading");
  const [error, setError] = useState("");
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  async function loadUserData(me) {
    try {
      const prods = await getProducts();
      if (Array.isArray(prods) && prods.length > 0) setProducts(prods);
    } catch {
      // keep fallback products
    }

    if (me.role === "shop") {
      setSuggestionsLoading(true);
      getSuggestions()
        .then((s) => setSuggestions(Array.isArray(s) ? s : []))
        .catch(() => {})
        .finally(() => setSuggestionsLoading(false));
    } else {
      setSuggestions([]);
    }

    setOrdersLoading(true);
    getOrders()
      .then((o) => setOrders(Array.isArray(o) ? o : []))
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }

  useEffect(() => {
    if (!getStoredToken()) return;
    let active = true;
    getMe()
      .then((me) => {
        if (!active) return;
        setUser(me);
        loadUserData(me);
      })
      .catch(() => {
        clearAuthSession();
      });
    return () => {
      active = false;
    };
  }, []);

  function handleAuthenticated(me) {
    setUser(me);
    setError("");
    setConfirmedOrderId(null);
    setDraftItems([]);
    setRequestId(newRequestId());
    loadUserData(me);
  }

  function handleLoggedOut() {
    setUser(null);
    setSuggestions([]);
    setOrders([]);
    setDraftItems([]);
    setVoiceResult(null);
    setConfirmedOrderId(null);
    setCsvResult(null);
    setRequestId(newRequestId());
  }

  async function handleDemoLogin(phone, password) {
    setError("");
    try {
      await login({ phone, password });
      const me = await getMe();
      handleAuthenticated(me);
      setTimeout(() => {
        document.getElementById("workspace-heading")?.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } catch (err) {
      setError(err?.message || "Could not sign in to demo account.");
    }
  }

  async function handleSubmitText(text) {
    const cleaned = text.trim();
    if (!cleaned) return;
    setVoiceLoading(true);
    setError("");
    try {
      if (!getStoredToken()) {
        // Ensure seamless interactive try even before manual sign-in
        try {
          await login({ phone: "9876543210", password: "demo1234" });
          const me = await getMe();
          setUser(me);
          loadUserData(me);
        } catch {
          // Offline / standalone fallback
          setVoiceResult({
            transcript: cleaned,
            mode: "basic",
            items: mockParseVoiceText(cleaned),
          });
          setVoiceLoading(false);
          return;
        }
      }
      const res = await sendVoice({ text: cleaned });
      setVoiceResult(res);
      setTimeout(() => {
        document.getElementById("workspace-heading")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } catch (err) {
      setError(err?.message || "Could not parse order text.");
    } finally {
      setVoiceLoading(false);
    }
  }

  async function handleSubmitAudio({ file, fallbackTranscript }) {
    setVoiceLoading(true);
    setError("");
    try {
      if (!getStoredToken()) {
        await login({ phone: "9876543210", password: "demo1234" });
        const me = await getMe();
        setUser(me);
        loadUserData(me);
      }
      if (file) {
        try {
          const res = await sendVoice({ file });
          setVoiceResult(res);
          setVoiceText(res.transcript || "");
          return;
        } catch (err) {
          const msg = (err?.message || "").toLowerCase();
          if (msg.includes("speech api key is not configured") || err?.status === 422) {
            if (fallbackTranscript) {
              const res = await sendVoice({ text: fallbackTranscript });
              setVoiceResult(res);
              setVoiceText(res.transcript || fallbackTranscript);
              return;
            }
            setError(
              "Audio transcription key is not configured in .env. Type your order above or tap one of the Hinglish chips (Chrome live speech fallback also works when speaking clearly)."
            );
            return;
          }
          throw err;
        }
      } else if (fallbackTranscript) {
        const res = await sendVoice({ text: fallbackTranscript });
        setVoiceResult(res);
      }
    } catch (err) {
      setError(err?.message || "Voice request failed.");
    } finally {
      setVoiceLoading(false);
    }
  }

  function handleQuickTry(sampleText) {
    setVoiceText(sampleText);
    window.scrollTo({ top: 0, behavior: "smooth" });
    handleSubmitText(sampleText);
  }

  function handleApplyVoiceToDraft(voiceItems) {
    setConfirmedOrderId(null);
    setDraftItems((prev) => {
      let next = [...prev];
      for (const vi of voiceItems) {
        if (vi.action === "remove" && vi.product_id) {
          next = next.filter((i) => i.product_id !== vi.product_id);
          continue;
        }
        const prod = vi.product_id ? products.find((p) => p.id === vi.product_id) : null;
        if (vi.product_id) {
          const idx = next.findIndex((i) => i.product_id === vi.product_id);
          const entry = {
            key: `p-${vi.product_id}`,
            product_id: vi.product_id,
            name: prod?.name || vi.heard,
            qty: vi.qty,
            unit: vi.unit || prod?.unit || "",
            needs_check: Boolean(vi.needs_check),
            why: vi.why || null,
          };
          if (idx >= 0) next[idx] = entry;
          else next.push(entry);
        } else {
          next.push({
            key: `u-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            product_id: null,
            heard: vi.heard,
            name: vi.heard,
            qty: vi.qty,
            unit: vi.unit || "",
            needs_check: true,
            why: vi.why || "Unknown item: please check",
          });
        }
      }
      return next;
    });
    document.getElementById("review-section")?.scrollIntoView({ behavior: "smooth" });
  }

  function handleSeedAllSuggestions(list) {
    setConfirmedOrderId(null);
    setDraftItems((prev) => {
      const next = [...prev];
      for (const s of list) {
        if (!next.some((i) => i.product_id === s.product_id)) {
          next.push({
            key: `p-${s.product_id}`,
            product_id: s.product_id,
            name: s.name,
            qty: s.qty,
            unit: s.unit,
            needs_check: false,
            why: null,
          });
        }
      }
      return next;
    });
    document.getElementById("review-section")?.scrollIntoView({ behavior: "smooth" });
  }

  function handleToggleSuggestionInDraft(s) {
    setConfirmedOrderId(null);
    setDraftItems((prev) => {
      if (prev.some((i) => i.product_id === s.product_id)) {
        return prev.filter((i) => i.product_id !== s.product_id);
      }
      return [
        ...prev,
        {
          key: `p-${s.product_id}`,
          product_id: s.product_id,
          name: s.name,
          qty: s.qty,
          unit: s.unit,
          needs_check: false,
          why: null,
        },
      ];
    });
  }

  function handleUpdateDraftItem(key, patch) {
    setDraftItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function handleRemoveDraftItem(key) {
    setDraftItems((prev) => prev.filter((i) => i.key !== key));
  }

  function handleAddManualProduct(prod, qty) {
    setConfirmedOrderId(null);
    setDraftItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id);
      const entry = {
        key: `p-${prod.id}`,
        product_id: prod.id,
        name: prod.name,
        qty,
        unit: prod.unit,
        needs_check: qty > 100,
        why: qty > 100 ? "Unusual quantity: please check" : null,
      };
      if (idx >= 0) return prev.map((item, k) => (k === idx ? entry : item));
      return [...prev, entry];
    });
  }

  async function handleConfirmOrder() {
    if (confirmingOrder || draftItems.length === 0) return;
    setConfirmingOrder(true);
    setError("");
    try {
      const res = await createOrder({
        request_id: requestId,
        items: draftItems.map((i) => ({ product_id: Number(i.product_id), qty: Number(i.qty) })),
      });
      setConfirmedOrderId(res.order_id);
      setDraftItems([]);
      setRequestId(newRequestId());
      const fresh = await getOrders();
      setOrders(Array.isArray(fresh) ? fresh : []);
    } catch (err) {
      setError(err?.message || "Failed to submit order.");
    } finally {
      setConfirmingOrder(false);
    }
  }

  async function handlePatchOrder(orderId, status, note) {
    setError("");
    try {
      const updated = await patchOrder(orderId, {
        status,
        note: note?.trim() || undefined,
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: updated.status, note: updated.note ?? o.note } : o
        )
      );
    } catch (err) {
      setError(err?.message || "Failed to update order status.");
    }
  }

  async function handleUploadCsv(file) {
    setCsvUploading(true);
    setError("");
    try {
      const res = await uploadInvoicesCsv(file);
      setCsvResult(res);
    } catch (err) {
      setError(err?.message || "CSV upload failed.");
    } finally {
      setCsvUploading(false);
    }
  }

  const hasWorkspace = Boolean(user || voiceResult);

  return (
    <div className="min-h-screen bg-[#fbfbfc] text-[#0a0a0a] pb-20 md:pb-6">
      {/* Floating glassmorphic navbar styled like BriefReady */}
      <header className="no-print sticky top-0 z-30 border-b border-[#0f0f0f]/8 bg-[#fbfbfc]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0281ff] text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(2,129,255,0.28)]">
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M13 2L4.5 13.5h6L9 22l9.5-11.5h-6L13 2z" />
              </svg>
            </span>
            <span className="text-sm font-extrabold tracking-tight text-[#0a0a0a]">
              StockPal
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-[#0f0f0f]/10 bg-white/90 p-1 shadow-[0_4px_16px_rgba(10,10,10,0.03)] md:flex"
          >
            {[
              { id: "features", label: "Features" },
              { id: "how-it-works-heading", label: "How it works" },
              { id: "faq", label: "FAQ" },
              ...(hasWorkspace ? [{ id: "workspace-heading", label: "Workspace" }] : []),
              ...(user ? [{ id: "orders-section", label: "Orders" }] : []),
            ].map((navItem) => {
              const isSelected = activeNav === navItem.id;
              return (
                <a
                  key={navItem.id}
                  href={`#${navItem.id}`}
                  onClick={() => setActiveNav(navItem.id)}
                  className={`relative rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                    isSelected ? "text-white" : "text-[#6d727e] hover:text-[#0a0a0a]"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-[#0a0a0a] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{navItem.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setVoiceText("");
                setVoiceResult(null);
                setError("");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="instantly-liquid-btn rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              <span className="button-fill" aria-hidden="true" />
              <span className="btn-label">New order</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={user ? `Open profile for ${user.name}` : "Log in or view demo accounts"}
              className="relative flex h-9 items-center gap-1.5 rounded-full border border-[#0f0f0f]/12 bg-white px-2.5 text-xs font-bold text-[#0a0a0a] shadow-2xs transition hover:border-[#4580f7]/45 hover:bg-[#4580f7]/5"
            >
              {user ? (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0876ed] text-[10px] font-extrabold text-white">
                    {user.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline">{user.role}</span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4 text-[#0a0a0a]" />
                  <span className="hidden sm:inline">Log in</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="pb-6">
        <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">
          <ErrorBanner
            message={error}
            onRetry={voiceText.trim() ? () => handleSubmitText(voiceText) : undefined}
            onDismiss={() => setError("")}
          />
        </div>

        <InputPanel
          user={user}
          voiceText={voiceText}
          onChangeText={setVoiceText}
          loading={voiceLoading}
          onSubmitText={handleSubmitText}
          onSubmitAudio={handleSubmitAudio}
          onDemoLogin={handleDemoLogin}
          onOpenAuth={() => setDrawerOpen(true)}
          hasWorkspace={hasWorkspace}
        />

        {hasWorkspace && (
          <WorkspacePanel
            user={user}
            products={products}
            suggestions={suggestions}
            suggestionsLoading={suggestionsLoading}
            onRefreshSuggestions={() => user && loadUserData(user)}
            voiceResult={voiceResult}
            onApplyVoiceToDraft={handleApplyVoiceToDraft}
            draftItems={draftItems}
            onSeedAllSuggestions={handleSeedAllSuggestions}
            onToggleSuggestionInDraft={handleToggleSuggestionInDraft}
            onUpdateDraftItem={handleUpdateDraftItem}
            onRemoveDraftItem={handleRemoveDraftItem}
            onAddManualProduct={handleAddManualProduct}
            onConfirmOrder={handleConfirmOrder}
            confirmingOrder={confirmingOrder}
            confirmedOrderId={confirmedOrderId}
            orders={orders}
            ordersLoading={ordersLoading}
            onRefreshOrders={() => user && loadUserData(user)}
            onPatchOrder={handlePatchOrder}
            onUploadCsv={handleUploadCsv}
            csvResult={csvResult}
            csvUploading={csvUploading}
            onOpenAuth={() => setDrawerOpen(true)}
          />
        )}

        {!hasWorkspace && <PipelineShowcase onQuickTry={handleQuickTry} />}
        <PainPoints />
        <HowItWorks />
        <FeatureBento />
        <FooterAndFaq
          onFocusInput={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            setTimeout(() => document.getElementById("stockpal-voice-input")?.focus(), 350);
          }}
          onOpenAuth={() => setDrawerOpen(true)}
        />
      </main>

      {/* Mobile / F12 App Bottom Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#0f0f0f]/10 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
          <a
            href="#top"
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-bold text-[#0876ed]"
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </a>
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              setTimeout(() => document.getElementById("stockpal-voice-input")?.focus(), 300);
            }}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-bold text-[#6d727e] hover:text-[#0a0a0a]"
          >
            <Mic className="h-5 w-5" />
            <span>Speak</span>
          </button>
          <a
            href="#review-section"
            onClick={(e) => {
              if (!hasWorkspace) {
                e.preventDefault();
                handleDemoLogin("9876543210", "demo1234");
              }
            }}
            className="relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-bold text-[#6d727e] hover:text-[#0a0a0a]"
          >
            <ShoppingBag className="h-5 w-5" />
            <span>Review</span>
            {draftItems.length > 0 && (
              <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0876ed] px-1 text-[10px] font-extrabold text-white">
                {draftItems.length}
              </span>
            )}
          </a>
          <a
            href="#orders-section"
            onClick={(e) => {
              if (!user) {
                e.preventDefault();
                setDrawerOpen(true);
              }
            }}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-bold text-[#6d727e] hover:text-[#0a0a0a]"
          >
            <ClipboardList className="h-5 w-5" />
            <span>Orders</span>
          </a>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-bold text-[#6d727e] hover:text-[#0a0a0a]"
          >
            <User className="h-5 w-5" />
            <span>Account</span>
          </button>
        </div>
      </nav>

      <AccountDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        onAuthenticated={handleAuthenticated}
        onLoggedOut={handleLoggedOut}
        installPrompt={installPrompt}
        onClearInstallPrompt={() => setInstallPrompt(null)}
      />
    </div>
  );
}
