import { useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { clearAuthSession, getMe, getProducts, getStoredToken } from "./api";
import Layout from "./components/Layout";
import CsvUploadPage from "./pages/CsvUploadPage";
import DistributorPage from "./pages/DistributorPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import InventoryPage from "./pages/InventoryPage";
import LoginPage from "./pages/LoginPage";
import OrdersPage from "./pages/OrdersPage";
import PredictPage from "./pages/PredictPage";
import ProfilePage from "./pages/ProfilePage";
import ReviewPage from "./pages/ReviewPage";
import SignupPage from "./pages/SignupPage";
import SmartCashPage from "./pages/SmartCashPage";
import SpeakPage from "./pages/SpeakPage";

function newRequestId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function ScrollToTopOnNavigate() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(() => Boolean(getStoredToken()));
  const [products, setProducts] = useState([]);
  const [draftItems, setDraftItems] = useState([]);
  const [requestId, setRequestId] = useState(() => newRequestId());
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onUnauthorized = () => {
      setUser(null);
      setDraftItems([]);
      setProducts([]);
      setRequestId(newRequestId());
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("stockpal:unauthorized", onUnauthorized);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("stockpal:unauthorized", onUnauthorized);
    };
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      setBooting(false);
      return;
    }
    let active = true;
    Promise.all([getMe(), getProducts()])
      .then(([me, prods]) => {
        if (!active) return;
        setUser(me);
        setProducts(Array.isArray(prods) ? prods : []);
      })
      .catch(() => {
        clearAuthSession();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleAuthenticated(me) {
    setUser(me);
    setDraftItems([]);
    setRequestId(newRequestId());
    getProducts()
      .then((prods) => setProducts(Array.isArray(prods) ? prods : []))
      .catch(() => {});
  }

  function handleLoggedOut() {
    setUser(null);
    setDraftItems([]);
    setProducts([]);
    setRequestId(newRequestId());
  }

  function handleSeedDraftFromSuggestions(suggestions) {
    setDraftItems((prev) => {
      const next = [...prev];
      for (const s of suggestions) {
        const existingIdx = next.findIndex((i) => i.product_id === s.product_id);
        if (existingIdx === -1) {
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
  }

  function handleToggleSuggestionInDraft(s) {
    setDraftItems((prev) => {
      const exists = prev.some((i) => i.product_id === s.product_id);
      if (exists) return prev.filter((i) => i.product_id !== s.product_id);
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

  function handleReplaceDraftFromSmartCash(items) {
    setDraftItems(
      items.map((item) => ({
        key: `p-${item.product_id}`,
        product_id: item.product_id,
        name: item.name,
        qty: item.qty,
        unit: item.unit,
        needs_check: false,
        why: null,
      }))
    );
    setRequestId(newRequestId());
  }

  function handleApplyVoiceItems(voiceItems) {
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
            why: vi.why || "This product is not in your inventory yet",
          });
        }
      }
      return next;
    });
  }

  function handleUpdateDraftItem(key, patch) {
    setDraftItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  }

  function handleRemoveDraftItem(key) {
    setDraftItems((prev) => prev.filter((item) => item.key !== key));
  }

  function handleAddProductToDraft(prod, qty) {
    const maxSensible = Number(prod.max_sensible_qty || 100);
    setDraftItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id);
      const isUnusual = Number(qty) > maxSensible;
      const entry = {
        key: `p-${prod.id}`,
        product_id: prod.id,
        name: prod.name,
        qty: Number(qty),
        unit: prod.unit,
        needs_check: isUnusual,
        why: isUnusual ? "Unusual quantity: please check" : null,
      };
      if (idx >= 0) {
        return prev.map((i, k) => (k === idx ? entry : i));
      }
      return [...prev, entry];
    });
  }

  function handleClearDraft() {
    setDraftItems([]);
    setRequestId(newRequestId());
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0] text-lg font-semibold text-[#B91C1C]">
        Loading StockPal...
      </div>
    );
  }

  if (!user) {
    return (
      <MotionConfig reducedMotion="user">
        <Routes>
          <Route path="/login" element={<LoginPage onAuthenticated={handleAuthenticated} />} />
          <Route path="/signup" element={<SignupPage onAuthenticated={handleAuthenticated} />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </MotionConfig>
    );
  }

  const isDistributor = user.role === "distributor";

  return (
    <MotionConfig reducedMotion="user">
      <ScrollToTopOnNavigate />
      <Layout user={user} draftCount={draftItems.length} isOnline={isOnline}>
      <Routes>
        {isDistributor ? (
          <>
            <Route path="/distributor" element={<DistributorPage />} />
            <Route path="/distributor/upload" element={<CsvUploadPage />} />
            <Route
              path="/profile"
              element={
                <ProfilePage
                  user={user}
                  installPrompt={installPrompt}
                  onClearInstallPrompt={() => setInstallPrompt(null)}
                  onLoggedOut={handleLoggedOut}
                />
              }
            />
            <Route path="*" element={<Navigate to="/distributor" replace />} />
          </>
        ) : (
          <>
            <Route
              path="/"
              element={
                <HomePage
                  user={user}
                  draftItems={draftItems}
                  onSeedDraftFromSuggestions={handleSeedDraftFromSuggestions}
                  onToggleSuggestionInDraft={handleToggleSuggestionInDraft}
                  onUpdateDraftItem={handleUpdateDraftItem}
                  onRemoveDraftItem={handleRemoveDraftItem}
                />
              }
            />
            <Route
              path="/inventory"
              element={<InventoryPage onProductsChanged={setProducts} />}
            />
            <Route
              path="/speak"
              element={
                <SpeakPage
                  products={products}
                  onApplyVoiceItems={handleApplyVoiceItems}
                  onProductsChanged={setProducts}
                />
              }
            />
            <Route path="/predict" element={<PredictPage />} />
            <Route
              path="/smartcash"
              element={
                <SmartCashPage
                  onReplaceDraftFromSmartCash={handleReplaceDraftFromSmartCash}
                />
              }
            />
            <Route
              path="/review"
              element={
                <ReviewPage
                  products={products}
                  draftItems={draftItems}
                  requestId={requestId}
                  onUpdateDraftItem={handleUpdateDraftItem}
                  onRemoveDraftItem={handleRemoveDraftItem}
                  onAddProductToDraft={handleAddProductToDraft}
                  onClearDraft={handleClearDraft}
                />
              }
            />
            <Route path="/orders" element={<OrdersPage />} />
            <Route
              path="/profile"
              element={
                <ProfilePage
                  user={user}
                  installPrompt={installPrompt}
                  onClearInstallPrompt={() => setInstallPrompt(null)}
                  onLoggedOut={handleLoggedOut}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </Layout>
    </MotionConfig>
  );
}
