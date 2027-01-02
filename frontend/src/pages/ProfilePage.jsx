import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, LogOut, Smartphone, Store } from "lucide-react";
import { logout } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { LanguageSelector, useLanguage } from "../i18n";

export default function ProfilePage({ user, installPrompt, onClearInstallPrompt, onLoggedOut }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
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
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] pb-5 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">{t.profile.title}</h1>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <div className="stockpal-surface rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#B91C1C] text-xl font-bold text-white">
            {(user?.name || "SP").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">{user?.name}</h2>
            <p className="text-sm font-semibold text-[#64748B]">
              {t.profile.role}:{" "}
              {user?.role === "distributor" ? t.profile.roleDistributor : t.profile.roleShop}
            </p>
          </div>
        </div>

        <div className="grid gap-3 border-t border-[#F1F5F9] pt-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
              <Store className="h-4 w-4 text-[#B91C1C]" />
              <span>{t.profile.shopBusiness}</span>
            </div>
            <p className="mt-1 text-base font-bold text-[#0F172A]">{user?.shop_name}</p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] p-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">{t.profile.languagePref}</span>
            <LanguageSelector compact />
          </div>
        </div>
      </div>

      <div className="stockpal-sky-banner rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
          <Smartphone className="h-5 w-5 text-[#B91C1C]" />
          <span>{t.profile.installTitle}</span>
        </div>
        <p className="text-base text-[#475569]">{t.profile.installSub}</p>
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-xs"
          >
            <Download className="h-5 w-5" />
            <span>{t.profile.installBtn}</span>
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={handleLogout}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#F5C2BC] bg-[#FDF1F0] px-6 text-base font-bold text-[#B4382A] hover:bg-[#FBE2DF]"
      >
        <LogOut className="h-5 w-5" />
        <span>{busy ? t.profile.loggingOut : t.profile.logoutBtn}</span>
      </button>
    </div>
  );
}
