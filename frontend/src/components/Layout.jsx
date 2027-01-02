import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUp,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  Home,
  Leaf,
  Menu,
  Mic,
  ShoppingBasket,
  User,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { formatNum, LanguageSelector, useLanguage } from "../i18n";

export default function Layout({ user, draftCount = 0, isOnline = true, children }) {
  const { t, lang } = useLanguage();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isDistributor = user?.role === "distributor";

  const shopNavItems = [
    { to: "/", label: t.nav.dashboard, icon: Home, end: true },
    { to: "/inventory", label: t.nav.inventory, icon: Boxes },
    { to: "/speak", label: t.nav.speak, icon: Mic },
    { to: "/predict", label: t.nav.predict, icon: Activity },
    { to: "/smartcash", label: t.nav.smartcash, icon: Wallet },
    { to: "/orders", label: t.nav.orders, icon: ClipboardList },
  ];

  const distributorNavItems = [
    { to: "/distributor", label: t.nav.distributorOrders, icon: BarChart3, end: true },
    { to: "/distributor/upload", label: t.nav.distributorUpload, icon: FileSpreadsheet },
  ];

  const topNavItems = isDistributor ? distributorNavItems : shopNavItems;
  const activeNavItem =
    topNavItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) ||
    (location.pathname.startsWith("/review")
      ? { label: t.nav.reviewDraft, icon: ShoppingBasket }
      : location.pathname.startsWith("/profile")
      ? { label: t.nav.profile, icon: User }
      : topNavItems[0]);
  const ActiveNavIcon = activeNavItem?.icon || Leaf;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip text-[#1C1010]">
      {/* Floating Pill Header Matching Minimalist Reference */}
      <header className="pointer-events-none sticky top-2.5 z-40 px-3 pt-1 pb-2 sm:top-3 sm:px-8">
        <div className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full border border-[#FECACA]/45 bg-white/95 py-1.5 pl-3.5 pr-1.5 shadow-[0_8px_28px_rgba(36,16,35,0.08)] backdrop-blur-xl sm:gap-3 sm:py-2 sm:pl-6 sm:pr-2">
          {/* Left: Sleek Brand Lockup */}
          <NavLink
            to={isDistributor ? "/distributor" : "/"}
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-w-0 shrink-0 items-center gap-2.5"
          >
            <motion.div
              whileHover={{ rotate: -6, scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B91C1C] text-white shadow-xs shadow-[#B91C1C]/25"
            >
              <Leaf className="h-4 w-4" />
            </motion.div>
            <span className="text-base font-bold tracking-tight text-[#0F172A]">
              Stock<span className="text-[#B91C1C]">Pal</span>
            </span>
          </NavLink>

          {/* Center: Clean Minimalist Nav Links */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {topNavItems.map((item) => {
              const isActive = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={`relative inline-flex min-h-[36px] items-center rounded-full px-3.5 text-[13px] transition-colors ${
                    isActive
                      ? "font-semibold text-[#B91C1C]"
                      : "font-medium text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="stockpal-active-nav"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#FFF5F5] ring-1 ring-[#FECACA]/60"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Language + Basket Badge + Dark CTA Pill */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSelector compact />
            </div>

            {user && !isDistributor && (
              <NavLink
                to="/review"
                aria-label={t.nav.reviewDraft}
                className={({ isActive }) =>
                  `relative inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                    draftCount > 0
                      ? "bg-[#FFF5F5] text-[#B91C1C] ring-1 ring-[#B91C1C]/30 hover:ring-[#B91C1C]"
                      : isActive
                      ? "bg-[#F8FAFC] text-[#0F172A]"
                      : "text-[#334155] hover:bg-[#F8FAFC]"
                  }`
                }
              >
                <ShoppingBasket className="h-4 w-4 text-[#0F172A]" />
                <span className="hidden xl:inline">{t.nav.reviewDraft}</span>
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                    draftCount > 0
                      ? "bg-[#B91C1C] text-white"
                      : "bg-[#F1F5F9] text-[#0F172A]"
                  }`}
                >
                  {formatNum(draftCount, lang)}
                </span>
              </NavLink>
            )}

            {user && (
              <NavLink
                to="/profile"
                aria-label="Account Profile"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1E0808] px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#B91C1C]"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden md:inline max-w-[96px] truncate">
                  {user.name?.split(" ")[0] || t.nav.profile}
                </span>
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-[#E5E3DC] bg-white text-[#18181B] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Current-Page Pill Button (Clicking Current Page or Menu Opens Page Dropdown) */}
        <div className="pointer-events-auto mx-auto mt-2 flex justify-center lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label="Switch page"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#B91C1C] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#881313]"
          >
            <ActiveNavIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{activeNavItem?.label}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                mobileMenuOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="pointer-events-auto mx-auto mt-2 max-w-6xl overflow-hidden rounded-3xl border border-[#FECACA]/50 bg-white px-4 py-3 shadow-lg space-y-3 lg:hidden"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#71717A]">{t.profile.languagePref}</span>
                <LanguageSelector compact />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {topNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold ${
                          isActive
                            ? "bg-[#B91C1C] text-white"
                            : "bg-[#F5F4F0] text-[#0F172A]"
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {!isOnline && (
        <div role="status" className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-8">
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
            <span>{t.common.offline}</span>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-2 pb-16 sm:px-8">{children}</main>

      {/* Deep Plum Storefront Footer */}
      <footer className="relative mt-auto overflow-hidden bg-gradient-to-br from-[#280B0B] via-[#1B0606] to-[#381010] pt-14 pb-8 text-[#E2CACA]">
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="absolute top-5 right-6 flex h-10 w-10 items-center justify-center rounded-full border border-[#5E1D1D] bg-[#3F1313]/80 text-white transition hover:border-[#FCA5A5] hover:bg-[#B91C1C]"
        >
          <ArrowUp className="h-4 w-4" />
        </button>

        <div className="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B91C1C] text-white ring-1 ring-[#FCA5A5]/40">
                <Leaf className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight text-white">
                Stock<span className="text-[#FCA5A5]">Pal</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#D8B8B8]">{t.auth.tagline}</p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#5E1D1D] bg-[#3F1313]/70 px-3 py-1 text-xs font-medium text-[#FECACA]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FCA5A5] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FCA5A5]" />
              </span>
              <span>{isOnline ? t.profile.liveSynced : t.profile.offline}</span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {isDistributor ? "Portal" : t.nav.dashboard}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#D8B8B8]">
              {topNavItems.slice(0, 4).map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className="transition hover:text-[#FECACA]">
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t.nav.orders}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#D8B8B8]">
              {topNavItems.slice(4).map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className="transition hover:text-[#FECACA]">
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink to="/profile" className="transition hover:text-[#FECACA]">
                  {t.nav.profile}
                </NavLink>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              {t.profile.shopBusiness}
            </h3>
            <div className="mt-3 space-y-1.5 text-sm text-[#D8B8B8]">
              <p className="font-semibold text-white">{user?.shop_name || user?.name}</p>
              <p>
                {t.profile.role}:{" "}
                {user?.role === "distributor" ? t.profile.roleDistributor : t.profile.roleShop}
              </p>
              {user?.phone && <p>{formatNum(user.phone, lang, { useGrouping: false })}</p>}
            </div>
          </div>
        </div>

        <div className="relative z-10 mx-auto mt-10 flex max-w-7xl flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 pt-5 text-xs text-slate-500 sm:px-8">
          <span>StockPal — {t.brandSub}</span>
          <span>{user?.shop_name || "Kirana Store"}</span>
        </div>

        <div
          className="pointer-events-none select-none text-center text-[4rem] font-extrabold leading-none tracking-tighter text-white/[0.03] sm:text-[7.5rem]"
          aria-hidden="true"
        >
          StockPal
        </div>
      </footer>
    </div>
  );
}
