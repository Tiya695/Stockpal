import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Leaf, Lock, Phone, Store, Truck } from "lucide-react";
import { getMe, login } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { LanguageSelector, useLanguage } from "../i18n";

export default function LoginPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function doLogin(loginPhone, loginPassword) {
    setError("");
    const digits = loginPhone.replace(/\D/g, "");
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!loginPassword) {
      setError("Please enter your password.");
      return;
    }
    setLoading(true);
    try {
      const auth = await login({ phone: digits, password: loginPassword });
      const me = await getMe();
      onAuthenticated(me);
      navigate(auth.role === "distributor" ? "/distributor" : "/", { replace: true });
    } catch (err) {
      setError(err?.message || "Could not log in. Please check your details.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    doLogin(phone, password);
  }

  return (
    <div className="stockpal-mesh-hero min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md space-y-5">
        {/* Top Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B91C1C] text-white shadow-sm shadow-[#B91C1C]/25">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Stock<span className="text-[#B91C1C]">Pal</span>
              </h1>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B]">
                {t.brandSub}
              </p>
            </div>
          </div>
          <LanguageSelector />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="stockpal-bento-card rounded-3xl p-6 sm:p-8"
        >
          <h2 className="text-2xl font-bold text-[#0F172A]">{t.auth.loginTitle}</h2>
          <p className="mt-1.5 text-sm text-[#64748B]">{t.auth.loginSub}</p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="login-phone" className="block text-sm font-bold text-[#0F172A]">
                {t.auth.mobileLabel}
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="login-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder={t.auth.mobilePlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-11 pr-4 text-base text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-bold text-[#0F172A]">
                  {t.auth.passwordLabel}
                </label>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-[40px] items-center text-sm font-bold text-[#B91C1C] underline decoration-[#FCA5A5] underline-offset-4"
                >
                  {t.auth.forgotLink}
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-11 pr-12 text-base text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center text-[#475569]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-md shadow-[#B91C1C]/25 transition hover:bg-[#881313] disabled:opacity-60"
            >
              <span>{loading ? t.auth.signingIn : t.auth.loginBtn}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          <div className="mt-6 border-t border-[#F1F5F9] pt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {t.auth.demoTitle}
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => doLogin("9876543210", "demo1234")}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#FEE2E2] px-3 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FECACA] disabled:opacity-50"
              >
                <Store className="h-4 w-4 shrink-0" />
                <span>{t.auth.demoShop}</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => doLogin("9876543211", "demo1234")}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm font-semibold text-[#0F172A] transition hover:bg-[#FFF5F5] disabled:opacity-50"
              >
                <Truck className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                <span>{t.auth.demoDist}</span>
              </button>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => doLogin("9876543212", "demo1234")}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#475569] transition hover:border-[#B91C1C] hover:text-[#B91C1C]"
            >
              {t.auth.demoNew}
            </button>
          </div>

          <p className="mt-5 text-center text-sm text-[#64748B]">
            {t.auth.newShopkeeper}{" "}
            <Link
              to="/signup"
              className="font-semibold text-[#B91C1C] underline decoration-[#FCA5A5] underline-offset-4"
            >
              {t.auth.createAccountLink}
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
