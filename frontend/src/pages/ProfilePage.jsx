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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1F2922] sm:text-3xl">{t.profile.title}</h1>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <div className="stockpal-surface rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E4D2B] text-xl font-extrabold text-white">
            {(user?.name || "SP").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1F2922]">{user?.name}</h2>
            <p className="text-sm font-semibold text-[#5A685D] capitalize">
              {t.profile.role}: {user?.role}
            </p>
          </div>
        </div>

        <div className="grid gap-3 border-t border-[#ECEEE6] pt-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#F5EFE0] p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#5A685D]">
              <Store className="h-4 w-4 text-[#1E4D2B]" />
              <span>{t.profile.shopBusiness}</span>
            </div>
            <p className="mt-1 text-base font-extrabold text-[#1F2922]">{user?.shop_name}</p>
          </div>

          <div className="rounded-xl bg-[#F5EFE0] p-3.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#5A685D]">{t.profile.languagePref}</span>
            <LanguageSelector compact />
          </div>
        </div>
      </div>

      <div className="stockpal-surface rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-lg font-extrabold text-[#1E4D2B]">
          <Smartphone className="h-5 w-5" />
          <span>{t.profile.installTitle}</span>
        </div>
        <p className="text-base text-[#5A685D]">{t.profile.installSub}</p>
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#E5EFE3] px-6 text-base font-bold text-[#1E4D2B]"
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
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 px-6 text-base font-bold text-red-700 hover:bg-red-100"
      >
        <LogOut className="h-5 w-5" />
        <span>{busy ? t.profile.loggingOut : t.profile.logoutBtn}</span>
      </button>
    </div>
  );
}
