import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Lock, Phone, Store, User } from "lucide-react";
import { getMe, signup } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { LanguageSelector, useLanguage } from "../i18n";

export default function SignupPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !shopName.trim()) {
      setError("Please enter your name and shop name.");
      return;
    }
    if (phone.length !== 10) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      await signup({
        name: name.trim(),
        shop_name: shopName.trim(),
        phone,
        password,
      });
      const me = await getMe();
      onAuthenticated(me);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err?.message || "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stockpal-mesh-hero min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-[#B91C1C] hover:underline"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>{t.auth.backToLogin}</span>
          </Link>
          <LanguageSelector />
        </div>

        <div className="stockpal-bento-card rounded-3xl p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-slate-900">{t.auth.signupTitle}</h1>
          <p className="mt-1.5 text-base text-slate-500">{t.auth.signupSub}</p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-sm font-bold text-[#0F172A]">
                {t.auth.yourName}
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Tiwari"
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-11 pr-4 text-base text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-shop" className="block text-sm font-bold text-[#0F172A]">
                {t.auth.shopName}
              </label>
              <div className="relative mt-1.5">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="signup-shop"
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Tiwari Kirana Store"
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-11 pr-4 text-base text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-sm font-bold text-[#0F172A]">
                {t.auth.mobile10}
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="9876500001"
                  className="min-h-[48px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-11 pr-4 text-base text-[#0F172A] outline-none focus:border-[#B91C1C] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-bold text-[#0F172A]">
                {t.auth.password8}
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#7A877D]" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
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
              <p className={`mt-1 text-xs font-semibold ${password.length >= 8 ? "text-[#B91C1C]" : "text-[#475569]"}`}>
                {password.length}/8 {t.auth.minChars}
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#B91C1C] px-6 text-base font-semibold text-white shadow-md shadow-[#B91C1C]/25 hover:bg-[#881313] disabled:opacity-60"
            >
              {loading ? t.auth.creatingAccount : t.auth.signupBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
