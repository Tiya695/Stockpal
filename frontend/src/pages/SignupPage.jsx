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
    <div className="min-h-screen bg-[#FBF7EC] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center gap-2 text-base font-bold text-[#1E4D2B] hover:underline"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>{t.auth.backToLogin}</span>
          </Link>
          <LanguageSelector />
        </div>

        <div className="stockpal-surface rounded-2xl p-6 sm:p-7">
          <h1 className="text-2xl font-extrabold text-[#1E4D2B]">{t.auth.signupTitle}</h1>
          <p className="mt-1 text-base text-[#5A685D]">{t.auth.signupSub}</p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-sm font-bold text-[#1F2922]">
                {t.auth.yourName}
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Tiwari"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-4 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-shop" className="block text-sm font-bold text-[#1F2922]">
                {t.auth.shopName}
              </label>
              <div className="relative mt-1.5">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                <input
                  id="signup-shop"
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Tiwari Kirana Store"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-4 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-sm font-bold text-[#1F2922]">
                {t.auth.mobile10}
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                <input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="9876500001"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-4 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-bold text-[#1F2922]">
                {t.auth.password8}
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-12 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center text-[#5A685D]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <p className={`mt-1 text-xs font-semibold ${password.length >= 8 ? "text-[#1E4D2B]" : "text-[#5A685D]"}`}>
                {password.length}/8 {t.auth.minChars}
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20] disabled:opacity-60"
            >
              {loading ? t.auth.creatingAccount : t.auth.signupBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
