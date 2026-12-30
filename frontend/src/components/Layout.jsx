import { useState } from "react";
import {
  Activity,
  BarChart3,
  Boxes,
  ClipboardList,
  FileSpreadsheet,
  Home,
  Menu,
  Mic,
  User,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { LanguageSelector, useLanguage } from "../i18n";

export default function Layout({ user, draftCount = 0, isOnline = true, children }) {
  const { t } = useLanguage();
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

  return (
    <div className="min-h-screen bg-[#FBF7EC] text-[#1F2922] pb-10">
      {/* Top Horizontal Navigation — No Sidebar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E6DA] bg-[#FBF7EC]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          {/* Left: Logo + Shop Name */}
          <NavLink
            to={isDistributor ? "/distributor" : "/"}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 min-w-0 shrink-0"
          >
            <img
              src="/icons/icon-192.png"
              alt="StockPal logo"
              className="h-9 w-9 rounded-xl border border-[#DCE3D5]"
            />
            <div className="min-w-0">
              <span className="block text-base font-extrabold tracking-tight text-[#1E4D2B]">
                StockPal
              </span>
              {user && (
                <p className="max-w-[140px] truncate text-xs font-medium text-[#5A685D] sm:max-w-[180px]">
                  {user.shop_name || user.name}
                </p>
              )}
            </div>
          </NavLink>

          {/* Center: Horizontal Navigation Tabs (Desktop) */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {topNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
                      isActive
                        ? "bg-[#1E4D2B] text-white"
                        : "text-[#4A584E] hover:bg-[#E5EFE3] hover:text-[#1E4D2B]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Language Selector + Draft + User Profile + Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageSelector compact />
            </div>

            {user && !isDistributor && draftCount > 0 && (
              <NavLink
                to="/review"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1E4D2B] px-3 py-1 text-xs font-bold text-white hover:bg-[#163B20]"
              >
                <span className="hidden md:inline">{t.nav.reviewDraft}</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D6E7D4] px-1.5 text-[11px] font-extrabold text-[#1E4D2B]">
                  {draftCount}
                </span>
              </NavLink>
            )}

            {user && (
              <NavLink
                to="/profile"
                aria-label="Account Profile"
                className={({ isActive }) =>
                  `inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
                    isActive
                      ? "border-[#1E4D2B] bg-[#1E4D2B] text-white"
                      : "border-[#DCE3D5] bg-white text-[#1F2922] hover:bg-[#E5EFE3]"
                  }`
                }
              >
                <User className="h-4 w-4" />
                <span className="hidden md:inline">{user.name?.split(" ")[0] || t.nav.profile}</span>
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DCE3D5] bg-white text-[#1E4D2B] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Compact Horizontal Scrollable Strip on Mobile/Tablet so tabs are always 1-tap reachable */}
        <div className="border-t border-[#EAECE3] bg-[#F5EFE0]/70 px-3 py-1.5 lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto no-scrollbar">
            {topNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                      isActive
                        ? "bg-[#1E4D2B] text-white"
                        : "bg-white text-[#4A584E] border border-[#DCE3D5]"
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Optional Expanded Mobile Menu with Language Toggle & Profile */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E2E6DA] bg-white px-4 py-3 space-y-3 lg:hidden">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#5A685D]">{t.profile.languagePref}</span>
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
                      `flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-bold ${
                        isActive
                          ? "bg-[#1E4D2B] text-white"
                          : "bg-[#F5EFE0] text-[#1F2922]"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {!isOnline && (
        <div role="status" className="mx-auto mt-3 max-w-6xl px-4 sm:px-6">
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
            <span>{t.common.offline}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">{children}</main>
    </div>
  );
}
