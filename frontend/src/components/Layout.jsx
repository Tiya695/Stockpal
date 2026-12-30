import {
  Activity,
  BarChart3,
  Boxes,
  ClipboardList,
  FileSpreadsheet,
  Home,
  Mic,
  User,
  Wallet,
  WifiOff,
} from "lucide-react";
import { NavLink } from "react-router-dom";

export default function Layout({ user, draftCount = 0, isOnline = true, children }) {
  const isDistributor = user?.role === "distributor";

  // Strictly 6 primary sections for shopkeeper: Dashboard, Inventory, Speak, Predict, SmartCash, Orders
  const shopNavItems = [
    { to: "/", label: "Dashboard", icon: Home, end: true },
    { to: "/inventory", label: "Inventory", icon: Boxes },
    { to: "/speak", label: "Speak", icon: Mic },
    { to: "/predict", label: "Predict", icon: Activity },
    { to: "/smartcash", label: "SmartCash", icon: Wallet },
    { to: "/orders", label: "Orders", icon: ClipboardList },
  ];

  const distributorNavItems = [
    { to: "/distributor", label: "Orders & Demand", icon: BarChart3, end: true },
    { to: "/distributor/upload", label: "Invoices CSV", icon: FileSpreadsheet },
    { to: "/profile", label: "Profile", icon: User },
  ];

  const topNavItems = isDistributor ? distributorNavItems : shopNavItems;

  return (
    <div className="min-h-screen bg-[#FBF7EF] text-[#1C0D12] pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 border-b border-[#4C1526]/12 bg-[#FBF7EF]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <NavLink to={isDistributor ? "/distributor" : "/"} className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="StockPal logo"
              className="h-9 w-9 rounded-xl shadow-xs"
            />
            <div>
              <span className="block text-base font-extrabold tracking-tight text-[#4C1526]">
                StockPal
              </span>
              {user && (
                <p className="text-xs font-medium text-[#6B4A54] line-clamp-1">
                  {user.shop_name || user.name}
                </p>
              )}
            </div>
          </NavLink>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {topNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition ${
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
            {user && !isDistributor && draftCount > 0 && (
              <NavLink
                to="/review"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#4C1526] px-3.5 py-1.5 text-xs font-bold text-[#FBF7EF] shadow-xs transition hover:bg-[#3A0E1B]"
              >
                <span>Review Draft</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E8B25A] px-1.5 text-[11px] font-extrabold text-[#2E0915]">
                  {draftCount}
                </span>
              </NavLink>
            )}
            {user && !isDistributor && (
              <NavLink
                to="/profile"
                aria-label="Account Profile"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#4C1526]/18 bg-white px-3 text-xs font-extrabold text-[#4C1526] hover:bg-[#FBF7EF]"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{user.name?.split(" ")[0] || "Profile"}</span>
              </NavLink>
            )}
          </div>
        </div>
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
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#4C1526]/12 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-6 gap-0.5 px-1 py-1">
          {topNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition ${
                    isActive
                      ? "bg-[#4C1526] text-[#FBF7EF]"
                      : "text-[#6B4A54] hover:bg-[#4C1526]/6 hover:text-[#4C1526]"
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
