import {
  Activity,
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  Home,
  Lightbulb,
  Mic,
  Sliders,
  User,
  Wallet,
  WifiOff,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { USE_MOCK } from "../api";

export default function Layout({ user, draftCount = 0, isOnline = true, children }) {
  const isDistributor = user?.role === "distributor";

  const topNavItems = isDistributor
    ? [
        { to: "/distributor", label: "Intelligence", icon: BarChart3, end: true },
        { to: "/distributor/upload", label: "Invoices CSV", icon: FileSpreadsheet },
        { to: "/profile", label: "Profile", icon: User },
      ]
    : [
        { to: "/", label: "Dashboard", icon: Home, end: true },
        { to: "/predict", label: "Predict", icon: Activity },
        { to: "/smartcash", label: "SmartCash", icon: Wallet },
        { to: "/speak", label: "Speak", icon: Mic },
        { to: "/insights", label: "AI Insights", icon: Lightbulb },
        { to: "/simulate", label: "What-If", icon: Sliders },
        { to: "/orders", label: "Orders", icon: ClipboardList },
        { to: "/profile", label: "Profile", icon: User },
      ];

  const bottomNavItems = isDistributor
    ? topNavItems
    : [
        { to: "/", label: "Home", icon: Home, end: true },
        { to: "/predict", label: "Predict", icon: Activity },
        { to: "/smartcash", label: "SmartCash", icon: Wallet },
        { to: "/speak", label: "Speak", icon: Mic },
        { to: "/orders", label: "Orders", icon: ClipboardList },
      ];

  return (
    <div className="min-h-screen bg-[#FBF7EF] text-[#1C0D12] pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 border-b border-[#4C1526]/12 bg-[#FBF7EF]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="StockPal logo"
              className="h-9 w-9 rounded-xl shadow-xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[#4C1526]">
                  StockPal
                </span>
                {USE_MOCK && (
                  <span className="rounded-full bg-[#E8B25A]/25 px-2 py-0.5 text-[11px] font-bold text-[#4C1526]">
                    DEMO
                  </span>
                )}
              </div>
              {user && (
                <p className="text-xs font-medium text-[#6B4A54] line-clamp-1">
                  {user.shop_name || user.name}
                </p>
              )}
            </div>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {topNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
                      isActive
                        ? "bg-[#4C1526] text-[#FBF7EF] shadow-xs"
                        : "text-[#6B4A54] hover:bg-[#4C1526]/8 hover:text-[#4C1526]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}
            {user && !isDistributor && (
              <NavLink
                to="/speak"
                aria-label="Quick Voice Order"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#E8B25A] px-3.5 py-1.5 text-xs font-extrabold text-[#2E0915] shadow-xs transition hover:bg-[#f0be6b] lg:hidden"
              >
                <Mic className="h-4 w-4" />
                <span>Speak</span>
              </NavLink>
            )}
            {user && !isDistributor && draftCount > 0 && (
              <NavLink
                to="/review"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#4C1526] px-3.5 py-1.5 text-xs font-bold text-[#FBF7EF] shadow-xs transition hover:bg-[#3A0E1B]"
              >
                <span>Draft</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E8B25A] px-1.5 text-[11px] font-extrabold text-[#2E0915]">
                  {draftCount}
                </span>
              </NavLink>
            )}
          </div>
        </div>

        {/* Mobile/Tablet quick secondary links for Insights, What-If, Profile */}
        {!isDistributor && (
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto border-t border-[#4C1526]/8 px-4 py-1.5 lg:hidden">
            {[
              { to: "/insights", label: "AI Insights" },
              { to: "/simulate", label: "What-If" },
              { to: "/review", label: "Review Order" },
              { to: "/profile", label: "Profile" },
            ].map((pill) => (
              <NavLink
                key={pill.to}
                to={pill.to}
                className={({ isActive }) =>
                  `shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                    isActive
                      ? "bg-[#4C1526] text-[#FBF7EF]"
                      : "bg-white text-[#4C1526] border border-[#4C1526]/15"
                  }`
                }
              >
                {pill.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {!isOnline && (
        <div role="status" className="mx-auto mt-3 max-w-7xl px-4 sm:px-6">
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
            <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
            <span>You are offline. Voice and ordering need an internet connection.</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">{children}</main>

      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#4C1526]/12 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-around px-1 py-1.5">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex min-h-[50px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2.5 py-1 text-[11px] font-bold transition ${
                    isActive
                      ? "bg-[#4C1526] text-[#FBF7EF] shadow-xs"
                      : "text-[#6B4A54] hover:bg-[#4C1526]/6 hover:text-[#4C1526]"
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
