import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  IndianRupee,
  Mic,
  Minus,
  Package,
  Plus,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import { getOrders, getStockHealth, getSuggestions } from "../api";
import EmoteBuddy from "../components/EmoteBuddy";
import ErrorBanner from "../components/ErrorBanner";
import {
  AnimatedNumber,
  CapabilityMarquee,
  FadeUp,
  ScrollItem,
} from "../components/MotionPrimitives";
import ProductVisual, {
  inferProductCategory,
} from "../components/ProductVisual";
import StatusBadge from "../components/StatusBadge";
import {
  formatCurrency,
  formatNum,
  matchesProductSearch,
  translateCategory,
  translateProductName,
  translateUnit,
  useLanguage,
} from "../i18n";

const EASE = [0.22, 1, 0.36, 1];

export default function HomePage({
  user,
  draftItems,
  onSeedDraftFromSuggestions,
  onToggleSuggestionInDraft,
  onUpdateDraftItem,
  onRemoveDraftItem,
}) {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroTextY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const heroTextOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);
  const heroImgY = useTransform(scrollYProgress, [0, 1], [0, 44]);
  const heroImgScale = useTransform(scrollYProgress, [0, 1], [1, 0.93]);

  const workflowRef = useRef(null);
  const { scrollYProgress: workflowProgress } = useScroll({
    target: workflowRef,
    offset: ["start 0.78", "end 0.25"],
  });

  const [health, setHealth] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [stepDir, setStepDir] = useState(1);

  function selectStep(next) {
    setActiveStep((prev) => {
      if (prev === next) return prev;
      setStepDir(next > prev ? 1 : -1);
      return next;
    });
  }

  useMotionValueEvent(workflowProgress, "change", (v) => {
    const next = v < 0.34 ? 0 : v < 0.68 ? 1 : 2;
    selectStep(next);
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [hRes, sRes, oRes] = await Promise.all([
        getStockHealth(),
        getSuggestions(),
        getOrders().catch(() => []),
      ]);
      setHealth(hRes);
      setSuggestions(Array.isArray(sRes) ? sRes : []);
      setOrders(Array.isArray(oRes) ? oRes : []);
    } catch (err) {
      setError(err?.message || "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  function getDraftEntry(productId) {
    return draftItems.find((item) => item.product_id === productId);
  }

  function handleStepperDelta(item, entry, delta) {
    const nextQty = Number(entry.qty || 1) + delta;
    if (nextQty <= 0) {
      if (onRemoveDraftItem) {
        onRemoveDraftItem(entry.key);
      } else {
        onToggleSuggestionInDraft({
          product_id: item.product_id,
          name: item.name,
          qty: item.recommended_qty || 1,
          unit: item.unit,
        });
      }
      return;
    }
    if (onUpdateDraftItem) {
      onUpdateDraftItem(entry.key, { qty: nextQty, needs_check: false, why: null });
    }
  }

  const summary = health?.summary;
  const items = health?.items || [];

  const availableCategories = Array.from(
    new Set(items.map((i) => inferProductCategory(i.name, i.category)))
  );

  const filteredItems = items.filter((i) => {
    if (statusFilter !== "all" && i.status !== statusFilter) return false;
    if (categoryFilter !== "all" && inferProductCategory(i.name, i.category) !== categoryFilter) {
      return false;
    }
    if (searchQuery.trim() && !matchesProductSearch(i, searchQuery)) {
      return false;
    }
    return true;
  });

  const lowAndCritical = items.filter(
    (i) => i.status === "critical" || i.status === "low_stock"
  );
  const activeOrders = orders.filter((o) => o.status !== "delivered");
  const lowCount = (summary?.critical_count ?? 0) + (summary?.low_stock_count ?? 0);

  const workflowSteps = [
    {
      num: "01",
      title: t.dashboard.step1Title,
      desc: t.dashboard.step1Desc,
      route: "/inventory",
      cta: t.dashboard.goInventory,
      icon: Boxes,
    },
    {
      num: "02",
      title: t.dashboard.step2Title,
      desc: t.dashboard.step2Desc,
      route: "/predict",
      cta: t.dashboard.viewPredict,
      icon: Activity,
    },
    {
      num: "03",
      title: t.dashboard.step3Title,
      desc: t.dashboard.step3Desc,
      route: "/speak",
      cta: t.dashboard.goSpeak,
      icon: Mic,
    },
  ];

  const marqueeBadges = [
    { label: t.nav.dashboard, icon: Package },
    { label: t.nav.inventory, icon: Boxes },
    { label: t.nav.speak, icon: Mic },
    { label: t.nav.predict, icon: Activity },
    { label: t.nav.smartcash, icon: Wallet },
    { label: t.nav.orders, icon: ClipboardList },
    { label: t.brandSub, icon: Sparkles },
  ];

  return (
    <div className="space-y-12">
      {/* 1. Seamless Above-the-Fold Landing Hero (Plum Purple Theme + Ambient Random Purple Gradients) */}
      <section
        ref={heroRef}
        className="relative overflow-visible bg-transparent lg:min-h-[calc(100vh-86px)] lg:flex lg:items-center"
      >
        {/* Subtle random purple-shade ambient gradient orbs */}
        <div
          className="pointer-events-none absolute -top-12 left-10 h-64 w-64 rounded-full bg-[#E11D48]/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-16 right-16 h-80 w-80 rounded-full bg-[#B91C1C]/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-6 left-1/3 h-56 w-56 rounded-full bg-[#FB7185]/12 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative w-full lg:min-h-[calc(100vh-86px)] lg:flex lg:items-center">
          <motion.div
            style={{ y: heroTextY, opacity: heroTextOpacity }}
            className="relative z-20 mx-auto flex max-w-xl flex-col items-center justify-center space-y-5 py-6 text-center before:pointer-events-none lg:before:absolute lg:before:-inset-x-8 lg:before:inset-y-2 lg:before:-z-10 lg:before:rounded-3xl lg:before:bg-[#FBF5F5]/65 lg:before:blur-2xl sm:space-y-7 sm:py-8 lg:mx-0 lg:w-[46%] lg:items-start lg:py-8 lg:text-left"
          >
            {/* Soft Plum Pill Tag */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[#FEE2E2]/95 px-4 py-1.5 text-xs font-semibold text-[#B91C1C] ring-1 ring-[#FECACA]/60 backdrop-blur-xs"
            >
              <Package className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" />
              <span>{t.brandSub}</span>
            </motion.div>

            {/* Clean, Well-Spaced 3-Line Poppins Light + Bold Headline */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06, ease: EASE }}
            >
              <h1 className="text-[2.45rem] leading-[1.1] tracking-tight text-[#0F172A] sm:text-[3.4rem] lg:text-[3.85rem] xl:text-[4.25rem]">
                <span className="block font-light">
                  {lang === "hi" ? "स्मार्ट किराना" : "Smartest"}
                </span>
                <span className="block">
                  <span className="font-bold text-[#B91C1C]">StockPal</span>{" "}
                  <span className="font-light">&amp;</span>
                </span>
                <span className="block">
                  <span className="font-light">
                    {lang === "hi" ? "वॉइस" : "Voice"}
                  </span>{" "}
                  <span className="font-bold">
                    {lang === "hi" ? "ऑर्डर." : "Orders."}
                  </span>
                </span>
              </h1>
            </motion.div>

            {/* Streamlined CTA Row with Emote Buddy + Speak Order & Plan Budget */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: EASE }}
              className="flex flex-wrap items-center justify-center gap-3.5 pt-1 lg:justify-start"
            >
              <div className="flex items-center gap-2.5">
                <EmoteBuddy
                  size="sm"
                  onClick={() => navigate("/speak")}
                  ariaLabel={t.dashboard.speakBtn}
                />
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate("/speak")}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#B91C1C] px-7 text-sm font-semibold text-white shadow-md shadow-[#B91C1C]/25 transition hover:bg-[#881313]"
                >
                  <span>{t.dashboard.speakBtn}</span>
                </motion.button>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate("/smartcash")}
                className="inline-flex min-h-[46px] items-center gap-2.5 rounded-full bg-white/95 pl-2 pr-5 text-sm font-semibold text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0] transition hover:ring-[#B91C1C]/40"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DC2626] text-white">
                  <Wallet className="h-4 w-4" />
                </span>
                <span>{t.dashboard.smartcashBtn}</span>
              </motion.button>
            </motion.div>

            {/* Overlapping Icon Stack + Live Shop Summary */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: EASE }}
              className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-center lg:justify-start"
            >
              <div className="flex -space-x-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#FEE2E2] text-[#B91C1C] shadow-2xs">
                  <Package className="h-4 w-4" />
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#FFEDD5] text-[#C2410C] shadow-2xs">
                  <IndianRupee className="h-4 w-4" />
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#FEF3C7] text-[#B45309] shadow-2xs">
                  <AlertTriangle className="h-4 w-4" />
                </span>
              </div>

              {loading ? (
                <div className="h-9 w-52 animate-pulse rounded-xl bg-[#E2E8F0]" />
              ) : (
                <div className="text-center text-xs sm:text-left sm:text-sm">
                  <p className="font-semibold text-[#0F172A]">
                    {user?.shop_name || "StockPal"} ·{" "}
                    <AnimatedNumber value={summary?.tracked_products ?? 0} />{" "}
                    {t.dashboard.totalProducts}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#B91C1C]">
                      ★ <AnimatedNumber value={lowCount} /> {t.dashboard.lowStockItems}
                    </span>
                    {" · "}
                    {summary?.estimated_inventory_value !== null &&
                    summary?.estimated_inventory_value !== undefined
                      ? formatCurrency(Math.round(summary.estimated_inventory_value), lang)
                      : t.dashboard.notPriced}
                    {" · "}
                    {formatNum(summary?.pending_orders_count ?? 0, lang)} {t.dashboard.pendingOrders}
                  </p>
                </div>
              )}
            </motion.div>

            {/* Light, Uncluttered Bottom Quick Links */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24, ease: EASE }}
              className="flex flex-wrap items-center justify-center gap-3 pt-1 lg:justify-start"
            >
              <button
                type="button"
                onClick={() => navigate("/inventory")}
                className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl bg-[#280B0B] px-4 py-2 text-left text-white shadow-sm transition hover:bg-[#B91C1C]"
              >
                <Boxes className="h-4 w-4 text-[#FCA5A5]" />
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-[#D8B8B8]">
                    {t.dashboard.totalProducts}
                  </span>
                  <span className="block text-xs font-semibold">{t.nav.inventory}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  suggestions.length > 0
                    ? (() => {
                        if (draftItems.length === 0) onSeedDraftFromSuggestions(suggestions);
                        navigate("/review");
                      })()
                    : navigate("/predict")
                }
                className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border border-[#FECACA] bg-white/95 px-4 py-2 text-left text-[#0F172A] shadow-2xs transition hover:border-[#B91C1C] hover:bg-[#FFF5F5]"
              >
                <Activity className="h-4 w-4 text-[#B91C1C]" />
                <div>
                  <span className="block text-[9px] uppercase tracking-wider text-[#64748B]">
                    {t.dashboard.lowStockItems}
                  </span>
                  <span className="block text-xs font-semibold">
                    {suggestions.length > 0 ? t.dashboard.reviewBtn : t.nav.predict}
                  </span>
                </div>
              </button>
            </motion.div>
          </motion.div>

          {/* Produce & Kirana Grains Image: Larger Responsive Crop (~5% Left Grain Bleed, Half of Right 2 Bowls) + Full Right-Bottom Desktop */}
          <motion.div
            style={{ y: heroImgY, scale: heroImgScale }}
            className="pointer-events-none absolute -inset-x-4 top-0 bottom-[192px] z-10 flex items-end justify-start opacity-24 will-change-transform sm:-inset-x-8 sm:bottom-[220px] sm:opacity-26 lg:inset-x-auto lg:right-[min(-2rem,calc(50%-50vw))] lg:top-0 lg:bottom-0 lg:w-[78vw] lg:justify-end lg:opacity-100"
          >
            <motion.img
              src="/images/hero-groceries.png"
              alt="Fresh kirana grains, rice, pulses, spices and bowls"
              initial={{ opacity: 0, y: 44, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 1.15, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="stockpal-hero-mobile-blend -ml-[8vw] w-[121vw] max-w-none object-contain object-bottom will-change-transform select-none sm:-ml-[6vw] sm:w-[116vw] lg:ml-0 lg:h-full lg:w-auto lg:max-w-full lg:object-right-bottom lg:drop-shadow-[0_14px_24px_rgba(40,11,11,0.14)]"
            />
          </motion.div>
        </div>
      </section>

      {/* 2. Continuous Horizontal Capability Marquee */}
      <FadeUp>
        <CapabilityMarquee items={marqueeBadges} />
      </FadeUp>

      <ErrorBanner message={error} onRetry={loadDashboard} onDismiss={() => setError("")} />

      {!loading && items.length === 0 ? (
        <FadeUp>
          <section className="stockpal-emerald-glow rounded-3xl border border-[#E2E8F0] p-6 sm:p-10 space-y-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">
                {t.dashboard.emptyTitle}
              </h2>
              <p className="mt-2 text-base text-[#475569]">{t.dashboard.emptySub}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {workflowSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <ScrollItem key={step.num}>
                    <div className="stockpal-surface rounded-2xl p-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF5F5] text-[#B91C1C]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-bold text-[#0F172A]">{step.title}</p>
                      <p className="mt-1 text-sm text-[#475569]">{step.desc}</p>
                    </div>
                  </ScrollItem>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate("/inventory")}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#B91C1C] px-6 text-sm font-semibold text-white shadow-sm hover:bg-[#881313]"
              >
                <Boxes className="h-4 w-4" />
                <span>{t.dashboard.goInventory}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/speak")}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-6 text-sm font-semibold text-[#0F172A] hover:border-[#B91C1C]"
              >
                <Mic className="h-4 w-4 text-[#B91C1C]" />
                <span>{t.dashboard.goSpeak}</span>
              </button>
            </div>
          </section>
        </FadeUp>
      ) : (
        <>
          {/* 3. "How StockPal Works" — Toggle Button on Mobile/Tablet, Always-Open Scroll Deck on Desktop */}
          <section ref={workflowRef} className="relative py-4 lg:py-8">
            <div className="space-y-6 lg:space-y-8">
              {/* Mobile/Tablet: Collapsible Toggle Button */}
              <div className="space-y-5 lg:hidden">
                <FadeUp>
                  <div className="flex justify-center">
                    <motion.button
                      type="button"
                      onClick={() => setShowHowItWorks((v) => !v)}
                      aria-expanded={showHowItWorks}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="group flex w-full max-w-xl flex-col items-center gap-2 rounded-3xl border border-[#FECACA]/80 bg-white/90 px-5 py-4 text-center shadow-sm shadow-[#B91C1C]/10 transition hover:border-[#B91C1C]/50 hover:bg-white"
                    >
                      <div className="flex items-center justify-center gap-2.5">
                        <h2 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                          {lang === "hi" ? "StockPal कैसे काम करता है" : "How StockPal Works"}
                        </h2>
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FEE2E2] text-[#B91C1C] transition group-hover:bg-[#B91C1C] group-hover:text-white">
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-300 ${
                              showHowItWorks ? "rotate-180" : ""
                            }`}
                          />
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] sm:text-sm">
                        {lang === "hi"
                          ? "दुकान के स्टॉक से लेकर आवाज़ से ऑर्डर तक 3 आसान कदम।"
                          : "From opening stock tracking to effortless voice ordering in 3 steps."}
                      </p>
                    </motion.button>
                  </div>
                </FadeUp>

                <AnimatePresence initial={false}>
                  {showHowItWorks && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -8 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -8 }}
                      transition={{ duration: 0.36, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-6 pt-1">
                        {workflowSteps.map((step, idx) => {
                          const Icon = step.icon;
                          return (
                            <div key={step.num} className="space-y-3">
                              <div className="flex items-start gap-3 rounded-2xl border border-[#B91C1C]/25 bg-white/85 p-4 shadow-xs">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B91C1C] text-xs font-bold text-white">
                                  {formatNum(step.num, lang, { minimumIntegerDigits: 2, useGrouping: false })}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-bold text-[#0F172A]">{step.title}</h3>
                                    <Icon className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                                  </div>
                                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">{step.desc}</p>
                                </div>
                              </div>

                              <div className="stockpal-bento-card rounded-3xl p-4 sm:p-5 space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                                  <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
                                      {formatNum(step.num, lang, { minimumIntegerDigits: 2, useGrouping: false })}
                                    </span>
                                    <h4 className="text-base font-bold text-[#0F172A]">
                                      {idx === 0
                                        ? t.dashboard.shopListTitle
                                        : idx === 1
                                        ? t.dashboard.criticalTitle
                                        : t.dashboard.pendingTitle}
                                    </h4>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => navigate(step.route)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#B91C1C] px-4 text-xs font-semibold text-white transition hover:bg-[#881313]"
                                  >
                                    <span>{step.cta}</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                {idx === 1 && lowAndCritical.length > 0 ? (
                                  <div className="space-y-2">
                                    {lowAndCritical.slice(0, 3).map((item) => (
                                      <div
                                        key={item.product_id}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2"
                                      >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <ProductVisual name={item.name} category={item.category} size="sm" />
                                          <div className="min-w-0">
                                            <p className="truncate text-sm font-bold text-[#0F172A]">
                                              {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                                            </p>
                                            <p className="text-xs text-[#64748B]">
                                              {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)} {t.dashboard.leftInStock}
                                            </p>
                                          </div>
                                        </div>
                                        <StatusBadge status={item.status} />
                                      </div>
                                    ))}
                                  </div>
                                ) : idx === 2 ? (
                                  <div className="space-y-2.5">
                                    <div className="rounded-xl border border-[#FEE2E2] bg-[#FFF5F5] p-3.5 text-xs font-semibold text-[#B91C1C]">
                                      {t.dashboard.step3Desc}
                                    </div>
                                    {activeOrders.length > 0 ? (
                                      activeOrders.slice(0, 2).map((o) => (
                                        <div
                                          key={o.id}
                                          className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2 text-xs"
                                        >
                                          <span className="truncate font-bold text-[#0F172A]">
                                            {t.orders.orderPrefix}
                                            {formatNum(o.id, lang, { useGrouping: false })} —{" "}
                                            {o.items
                                              .map(
                                                (it) =>
                                                  `${translateProductName(it.name, lang, [], it.name_hi)} (${formatNum(it.qty, lang)} ${translateUnit(it.unit, lang)})`
                                              )
                                              .join(", ")}
                                          </span>
                                          <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 font-bold text-[#B91C1C]">
                                            {t.orders.statusLabels?.[o.status] || o.status}
                                          </span>
                                        </div>
                                      ))
                                    ) : (
                                      <p className="text-xs text-[#64748B]">{t.dashboard.noPendingOrders}</p>
                                    )}
                                  </div>
                                ) : (
                                  <div className="grid gap-2 sm:grid-cols-2">
                                    {items.slice(0, 4).map((item) => (
                                      <div
                                        key={item.product_id}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5"
                                      >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <ProductVisual name={item.name} category={item.category} size="sm" />
                                          <div className="min-w-0">
                                            <p className="truncate text-sm font-bold text-[#0F172A]">
                                              {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                                            </p>
                                            <p className="text-xs text-[#64748B]">
                                              {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}
                                            </p>
                                          </div>
                                        </div>
                                        <StatusBadge status={item.status} />
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Desktop: Centered Plain Heading + Always-Visible Interactive Scroll Deck */}
              <div className="hidden space-y-8 lg:block">
                <FadeUp>
                  <div className="mx-auto max-w-2xl text-center space-y-2">
                    <h2 className="text-3xl font-bold tracking-tight text-[#0F172A]">
                      {lang === "hi" ? "StockPal कैसे काम करता है" : "How StockPal Works"}
                    </h2>
                    <p className="text-sm text-[#475569]">
                      {lang === "hi"
                        ? "दुकान के स्टॉक से लेकर आवाज़ से ऑर्डर तक 3 आसान कदम।"
                        : "From opening stock tracking to effortless voice ordering in 3 steps."}
                    </p>
                  </div>
                </FadeUp>

                <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  {workflowSteps.map((step, idx) => {
                    const isCurrent = activeStep === idx;
                    const Icon = step.icon;
                    return (
                      <motion.button
                        key={step.num}
                        type="button"
                        onClick={() => selectStep(idx)}
                        animate={{
                          scale: isCurrent ? 1.02 : 1,
                          x: isCurrent ? 6 : 0,
                        }}
                        transition={{ type: "spring", stiffness: 280, damping: 24 }}
                        className={`relative w-full overflow-hidden rounded-2xl p-4 text-left transition-colors duration-300 ${
                          isCurrent
                            ? "text-[#0F172A]"
                            : "bg-white/35 text-[#475569] hover:bg-white/65"
                        }`}
                      >
                        {isCurrent && (
                          <motion.span
                            layoutId="workflow-active-pill"
                            transition={{ type: "spring", stiffness: 300, damping: 28 }}
                            className="absolute inset-0 rounded-2xl border border-[#B91C1C]/35 bg-white/95 shadow-lg shadow-[#B91C1C]/10"
                            aria-hidden="true"
                          />
                        )}
                        <div className="relative z-10 flex items-start gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors duration-300 ${
                              isCurrent
                                ? "bg-[#B91C1C] text-white shadow-xs"
                                : "bg-[#FEE2E2] text-[#B91C1C]"
                            }`}
                          >
                            {formatNum(step.num, lang, { minimumIntegerDigits: 2, useGrouping: false })}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-[#0F172A]">
                                {step.title}
                              </h3>
                              <Icon
                                className={`h-4 w-4 shrink-0 transition-colors duration-300 ${
                                  isCurrent ? "text-[#B91C1C]" : "text-[#94A3B8]"
                                }`}
                              />
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                              {step.desc}
                            </p>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7">
                  {/* Persistent Card Frame so switches never blink; smooth height morph + directional glide inside */}
                  <motion.div
                    layout
                    transition={{ layout: { type: "spring", stiffness: 260, damping: 28 } }}
                    className="stockpal-bento-card relative overflow-hidden rounded-3xl p-5 sm:p-6"
                  >
                    <AnimatePresence mode="popLayout" custom={stepDir} initial={false}>
                      <motion.div
                        key={activeStep}
                        custom={stepDir}
                        initial={{ opacity: 0, y: stepDir * 24, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: stepDir * -18, scale: 0.985 }}
                        transition={{ duration: 0.42, ease: EASE }}
                        className="space-y-4"
                      >
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.34, ease: EASE }}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3"
                        >
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
                              {formatNum(workflowSteps[activeStep].num, lang, { minimumIntegerDigits: 2, useGrouping: false })}
                            </span>
                            <h3 className="text-lg font-bold text-[#0F172A]">
                              {activeStep === 0
                                ? t.dashboard.shopListTitle
                                : activeStep === 1
                                ? t.dashboard.criticalTitle
                                : t.dashboard.pendingTitle}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(workflowSteps[activeStep].route)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#B91C1C] px-4 text-xs font-semibold text-white transition hover:bg-[#881313]"
                          >
                            <span>{workflowSteps[activeStep].cta}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </motion.div>

                        {activeStep === 1 && lowAndCritical.length > 0 ? (
                          <div className="space-y-2.5">
                            {lowAndCritical.slice(0, 3).map((item, idx) => (
                              <motion.div
                                key={item.product_id}
                                initial={{ opacity: 0, x: 14, y: 8 }}
                                animate={{ opacity: 1, x: 0, y: 0 }}
                                transition={{
                                  type: "spring",
                                  stiffness: 260,
                                  damping: 24,
                                  delay: 0.06 + idx * 0.07,
                                }}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5"
                              >
                                <div className="flex items-center gap-2.5">
                                  <ProductVisual
                                    name={item.name}
                                    category={item.category}
                                    size="sm"
                                  />
                                  <div>
                                    <p className="text-sm font-bold text-[#0F172A]">
                                      {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                                    </p>
                                    <p className="text-xs text-[#64748B]">
                                      {t.dashboard.onlyLeft} {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}{" "}
                                      {t.dashboard.leftInStock}
                                    </p>
                                  </div>
                                </div>
                                <StatusBadge status={item.status} />
                              </motion.div>
                            ))}
                          </div>
                        ) : activeStep === 2 ? (
                          <div className="space-y-3">
                            <motion.div
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                type: "spring",
                                stiffness: 260,
                                damping: 24,
                                delay: 0.05,
                              }}
                              className="rounded-xl border border-[#FEE2E2] bg-[#FFF5F5] p-4 text-sm font-semibold text-[#B91C1C]"
                            >
                              {t.dashboard.step3Desc}
                            </motion.div>
                            {activeOrders.length > 0 ? (
                              <div className="space-y-2">
                                {activeOrders.slice(0, 2).map((o, idx) => (
                                  <motion.div
                                    key={o.id}
                                    initial={{ opacity: 0, x: 14, y: 8 }}
                                    animate={{ opacity: 1, x: 0, y: 0 }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 260,
                                      damping: 24,
                                      delay: 0.1 + idx * 0.08,
                                    }}
                                    className="flex items-center justify-between rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                                  >
                                    <span className="font-bold text-[#0F172A]">
                                      {t.orders.orderPrefix}
                                      {formatNum(o.id, lang, { useGrouping: false })} —{" "}
                                      {o.items
                                        .map(
                                          (it) =>
                                            `${translateProductName(it.name, lang, [], it.name_hi)} (${formatNum(it.qty, lang)} ${translateUnit(it.unit, lang)})`
                                        )
                                        .join(", ")}
                                    </span>
                                    <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 font-bold text-[#B91C1C]">
                                      {t.orders.statusLabels?.[o.status] || o.status}
                                    </span>
                                  </motion.div>
                                ))}
                              </div>
                            ) : (
                              <motion.p
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.35, delay: 0.1 }}
                                className="text-xs text-[#64748B]"
                              >
                                {t.dashboard.noPendingOrders}
                              </motion.p>
                            )}
                          </div>
                        ) : (
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {items.slice(0, 4).map((item, idx) => (
                              <motion.div
                                key={item.product_id}
                                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{
                                  type: "spring",
                                  stiffness: 260,
                                  damping: 24,
                                  delay: 0.05 + idx * 0.06,
                                }}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ProductVisual
                                    name={item.name}
                                    category={item.category}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-[#0F172A]">
                                      {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                                    </p>
                                    <p className="text-xs text-[#64748B]">
                                      {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}
                                    </p>
                                  </div>
                                </div>
                                <StatusBadge status={item.status} />
                              </motion.div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Urgent Low-Stock Band (Directly on Page Background, Centered Heading) */}
          {lowAndCritical.length > 0 && (
            <FadeUp>
              <section className="space-y-6">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="inline-flex max-w-full flex-nowrap items-center justify-center gap-2 sm:gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 sm:h-9 sm:w-9">
                      <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <h2 className="whitespace-nowrap text-[1.12rem] font-bold tracking-tight text-[#0F172A] sm:text-2xl lg:text-3xl">
                      {t.dashboard.criticalTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/predict")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#280B0B] px-4 text-xs font-semibold text-white transition hover:bg-[#B91C1C]"
                  >
                    <span>{t.dashboard.viewPredict}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {lowAndCritical.slice(0, 4).map((item) => {
                    const entry = getDraftEntry(item.product_id);
                    return (
                      <ScrollItem key={item.product_id}>
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white bg-white/95 p-4 shadow-xs">
                          <div className="flex items-center gap-3 min-w-0">
                            <ProductVisual name={item.name} category={item.category} size="sm" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-[#0F172A]">
                                  {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                                </p>
                                <StatusBadge status={item.status} />
                              </div>
                              <p className="mt-0.5 text-xs text-[#475569]">
                                {t.dashboard.onlyLeft}{" "}
                                <strong className="text-[#0F172A]">
                                  {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}
                                </strong>{" "}
                                {t.dashboard.leftInStock}
                                {item.days_until_stockout !== null
                                  ? ` (~${formatNum(item.days_until_stockout, lang)} ${t.dashboard.daysLeft})`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          {item.recommended_qty > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleSuggestionInDraft({
                                  product_id: item.product_id,
                                  name: item.name,
                                  qty: item.recommended_qty,
                                  unit: item.unit,
                                })
                              }
                              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                                entry
                                  ? "bg-[#FFF5F5] text-[#B91C1C] ring-1 ring-[#B91C1C]/30"
                                  : "bg-[#B91C1C] text-white hover:bg-[#881313]"
                              }`}
                            >
                              {entry ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {entry
                                  ? t.dashboard.inOrder
                                  : `${t.dashboard.addToOrder} ${formatNum(item.recommended_qty, lang)} ${translateUnit(item.unit, lang)}`}
                              </span>
                            </button>
                          )}
                        </div>
                      </ScrollItem>
                    );
                  })}
                </div>
              </section>
            </FadeUp>
          )}

          {/* 5. Your Shop Stock — Clean Horizontal Row List (Centered Heading) */}
          <section className="space-y-5">
            <FadeUp>
              <div className="flex flex-col items-center gap-4 text-center">
                <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                  {t.dashboard.shopListTitle}{" "}
                  <span className="font-normal text-[#64748B]">({formatNum(filteredItems.length, lang)})</span>
                </h2>

                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.common.search}
                    className="min-h-[42px] w-full rounded-full border border-[#E2E8F0] bg-white pl-9 pr-4 text-xs font-medium outline-none transition focus:border-[#B91C1C]"
                  />
                </div>
              </div>

              {/* Filter Pill Bar */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 border-b border-[#E2E8F0] pb-3.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {[
                    { id: "all", label: `${t.dashboard.filterAll} (${formatNum(items.length, lang)})` },
                    { id: "critical", label: `${t.status.critical} (${formatNum(summary?.critical_count ?? 0, lang)})` },
                    { id: "low_stock", label: `${t.status.low_stock} (${formatNum(summary?.low_stock_count ?? 0, lang)})` },
                    { id: "healthy", label: `${t.status.healthy} (${formatNum(summary?.healthy_count ?? 0, lang)})` },
                  ].map((tab) => {
                    const active = statusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`relative min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition-colors ${
                          active
                            ? "text-white"
                            : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#280B0B]/40 hover:text-[#0F172A]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="home-status-pill"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full bg-[#280B0B]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {availableCategories.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("all")}
                      className={`min-h-[32px] rounded-full px-3 text-xs font-semibold transition ${
                        categoryFilter === "all"
                          ? "bg-[#B91C1C] text-white"
                          : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#B91C1C]/50"
                      }`}
                    >
                      {t.dashboard.filterAll}
                    </button>
                    {availableCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter((p) => (p === cat ? "all" : cat))}
                        className={`min-h-[32px] rounded-full px-3 text-xs font-semibold capitalize transition ${
                          categoryFilter === cat
                            ? "bg-[#B91C1C] text-white"
                            : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#B91C1C]/50"
                        }`}
                      >
                        {translateCategory(cat, lang)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </FadeUp>

            {filteredItems.length === 0 ? (
                <div className="stockpal-surface rounded-2xl p-10 text-center text-sm font-semibold text-[#64748B]">
                  {t.common.search} — 0
                </div>
              ) : (
                <div className="stockpal-surface divide-y divide-[#F1F5F9] overflow-hidden rounded-3xl">
                  {filteredItems.map((item) => {
                    const entry = getDraftEntry(item.product_id);
                    const defaultQty = item.recommended_qty > 0 ? item.recommended_qty : 1;
                    return (
                      <ScrollItem key={item.product_id}>
                        <div
                          className={`flex flex-col gap-3 px-4 py-3.5 transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                            entry ? "bg-[#FFF5F5]/60" : "hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <ProductVisual name={item.name} category={item.category} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-base font-bold text-[#0F172A]">
                                {translateProductName(item.name, lang, item.aliases, item.name_hi)}
                              </p>
                              <p className="text-sm text-[#64748B]">
                                {t.dashboard.available}:{" "}
                                <strong className="text-[#0F172A]">
                                  {formatNum(item.current_stock, lang)} {translateUnit(item.unit, lang)}
                                </strong>
                                {item.cost_price !== null
                                  ? ` · ${formatCurrency(item.cost_price, lang)}/${translateUnit(item.unit, lang)}`
                                  : ` · ${t.common.unitCostMissing}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
                            <StatusBadge status={item.status} />

                            {entry ? (
                              <motion.div
                                layout
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#B91C1C] px-1.5 text-white shadow-xs"
                              >
                                <button
                                  type="button"
                                  aria-label={`Decrease ${item.name}`}
                                  onClick={() => handleStepperDelta(item, entry, -1)}
                                  className="flex h-7 w-7 min-h-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="px-1.5 text-xs font-bold">
                                  {formatNum(entry.qty, lang)} {translateUnit(entry.unit || item.unit, lang)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${item.name}`}
                                  onClick={() => handleStepperDelta(item, entry, 1)}
                                  className="flex h-7 w-7 min-h-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </motion.div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleSuggestionInDraft({
                                    product_id: item.product_id,
                                    name: item.name,
                                    qty: defaultQty,
                                    unit: item.unit,
                                  })
                                }
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0F172A] transition hover:border-[#B91C1C] hover:bg-[#FFF5F5] hover:text-[#B91C1C]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>
                                  {item.recommended_qty > 0
                                    ? `${formatNum(item.recommended_qty, lang)} ${translateUnit(item.unit, lang)}`
                                    : t.dashboard.addToOrder}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </ScrollItem>
                    );
                  })}
                </div>
              )}
          </section>

          {/* 6. Recent Shop Orders Card */}
          <FadeUp>
            <section className="stockpal-bento-card rounded-3xl p-6 space-y-4">
              <div className="flex flex-col items-center gap-3 text-center">
                <h2 className="text-xl font-bold text-[#0F172A] sm:text-2xl">
                  {t.dashboard.pendingTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/orders")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#F1F5F9] px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF5F5] hover:text-[#B91C1C]"
                >
                  <span>{t.dashboard.viewAllOrders}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {activeOrders.length === 0 ? (
                <p className="rounded-2xl bg-[#F8FAFC] p-4 text-sm text-[#64748B]">
                  {t.dashboard.noPendingOrders}
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-3">
                  {activeOrders.slice(0, 3).map((o) => (
                    <ScrollItem key={o.id}>
                      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[#0F172A]">
                            {t.orders.orderPrefix}
                            {formatNum(o.id, lang, { useGrouping: false })}
                          </span>
                          <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                            {t.orders.statusLabels?.[o.status] || o.status}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs text-[#475569]">
                          {o.items
                            .map(
                              (it) =>
                                `${translateProductName(it.name, lang, [], it.name_hi)} (${formatNum(it.qty, lang)} ${translateUnit(it.unit, lang)})`
                            )
                            .join(", ")}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          {new Date(o.created_at).toLocaleDateString(
                            lang === "hi" ? "hi-IN" : "en-IN"
                          )}
                        </p>
                      </div>
                    </ScrollItem>
                  ))}
                </div>
              )}
            </section>
          </FadeUp>
        </>
      )}
    </div>
  );
}
