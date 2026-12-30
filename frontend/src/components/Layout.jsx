import { Home, Mic, ClipboardList, User, FileSpreadsheet, WifiOff } from "lucide-react";
import { NavLink } from "react-router-dom";
import { USE_MOCK } from "../api";

export default function Layout({ user, draftCount = 0, isOnline = true, children }) {
  const isDistributor = user?.role === "distributor";

  const navItems = isDistributor
    ? [
        { to: "/distributor", label: "Orders", icon: ClipboardList, end: true },
        { to: "/distributor/upload", label: "Invoices", icon: FileSpreadsheet },
        { to: "/profile", label: "Profile", icon: User },
      ]
    : [
        { to: "/", label: "Home", icon: Home, end: true },
        { to: "/speak", label: "Speak", icon: Mic },
        { to: "/orders", label: "Orders", icon: ClipboardList, badge: draftCount },
        { to: "/profile", label: "Profile", icon: User },
      ];

  return (
    <div className="min-h-screen bg-[#FBF7EF] text-[#1C0D12] pb-24">
      <header className="sticky top-0 z-30 border-b border-[#4C1526]/10 bg-[#FBF7EF]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}
            {user && !isDistributor && draftCount > 0 && (
              <NavLink
                to="/review"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#4C1526] px-3.5 py-1.5 text-xs font-bold text-[#FBF7EF] shadow-xs transition hover:bg-[#3A0E1B]"
              >
                <span>Review Draft</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E8B25A] px-1.5 text-[11px] font-extrabold text-[#2E0915]">
                  {draftCount}
                </span>
              </NavLink>
            )}
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="mx-auto mt-3 max-w-4xl px-4 sm:px-6"
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
            <WifiOff className="h-5 w-5 shrink-0 text-amber-700" />
            <span>You are offline. Voice and ordering need an internet connection.</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">{children}</main>

      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#4C1526]/12 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-around px-2 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex min-h-[52px] min-w-[72px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-1.5 text-xs font-bold transition ${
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
