import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, LogOut, Server, ShieldCheck, Smartphone, Store, User } from "lucide-react";
import { API_BASE_URL, USE_MOCK, logout } from "../api";
import ErrorBanner from "../components/ErrorBanner";

export default function ProfilePage({ user, installPrompt, onClearInstallPrompt, onLoggedOut }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setBusy(true);
    setError("");
    try {
      await logout();
      onLoggedOut();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err?.message || "Logout failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    onClearInstallPrompt();
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-block rounded-full bg-[#4C1526]/10 px-3 py-0.5 text-xs font-bold text-[#4C1526]">
          Account & App Settings
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-[#4C1526]">Profile</h1>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4C1526] text-xl font-extrabold text-[#E8B25A]">
            {(user?.name || "SP").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1C0D12]">{user?.name}</h2>
            <p className="text-base font-semibold text-[#6B4A54] capitalize">
              Role: {user?.role}
            </p>
          </div>
        </div>

        <div className="grid gap-3 border-t border-[#4C1526]/10 pt-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#FBF7EF] p-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#6B4A54]">
              <Store className="h-4 w-4" />
              <span>Shop / Business</span>
            </div>
            <p className="mt-1 text-base font-extrabold text-[#4C1526]">{user?.shop_name}</p>
          </div>

          <div className="rounded-xl bg-[#FBF7EF] p-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#6B4A54]">
              <Server className="h-4 w-4" />
              <span>API Connection</span>
            </div>
            <p className="mt-1 text-base font-extrabold text-[#4C1526]">
              {USE_MOCK ? "Mock Mode" : API_BASE_URL}
            </p>
          </div>
        </div>
      </div>

      <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-lg font-extrabold text-[#4C1526]">
          <Smartphone className="h-5 w-5" />
          <span>Install as App (PWA)</span>
        </div>
        <p className="text-base text-[#6B4A54]">
          Install StockPal on your phone home screen to open full screen like a native app. On
          iPhone Safari tap Share &rarr; Add to Home Screen; on Android Chrome tap Install.
        </p>
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#E8B25A] px-6 text-base font-extrabold text-[#2E0915]"
          >
            <Download className="h-5 w-5" />
            <span>Install StockPal App</span>
          </button>
        )}
      </div>

      <div className="stockpal-shadow rounded-[22px] border border-[#4C1526]/12 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-[#4C1526]">
          <ShieldCheck className="h-5 w-5" />
          <span>Prototype Transparency</span>
        </div>
        <p className="text-sm text-[#6B4A54]">
          WhatsApp messaging is simulated inside this web app, invoices use synthetic data, and
          reorder suggestions use a 4-week rolling average rule. Nothing is ordered until you
          confirm.
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={handleLogout}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-rose-300 bg-rose-50 text-base font-extrabold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
      >
        <LogOut className="h-5 w-5" />
        <span>{busy ? "Logging out..." : "Log out"}</span>
      </button>
    </div>
  );
}
