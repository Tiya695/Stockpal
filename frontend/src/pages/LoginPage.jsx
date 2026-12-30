import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, Phone, Sparkles, Store, Truck } from "lucide-react";
import { getMe, login } from "../api";
import ErrorBanner from "../components/ErrorBanner";

export default function LoginPage({ onAuthenticated }) {
  const navigate = useNavigate();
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
    <div className="min-h-screen bg-[#FBF7EF] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="stockpal-hero-gradient rounded-[24px] p-6 text-[#FBF7EF] shadow-[0_20px_50px_rgba(76,21,38,0.22)] sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E8B25A]/40 bg-white/10 px-3.5 py-1 text-xs font-bold text-[#E8B25A]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voice-first Kirana Reordering</span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="StockPal"
              className="h-12 w-12 rounded-2xl border border-[#E8B25A]/40"
            />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                StockPal
              </h1>
              <p className="text-base text-[#FBF7EF]/85">Reorder at the right time.</p>
            </div>
          </div>
        </div>

        <div className="stockpal-shadow animate-fade-slide-up rounded-[22px] border border-[#4C1526]/12 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-[#4C1526]">Log in to your account</h2>
          <p className="mt-1 text-base text-[#6B4A54]">
            Shopkeepers and distributors sign in with their 10-digit mobile number.
          </p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="login-phone" className="block text-base font-bold text-[#1C0D12]">
                Mobile Number
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="login-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="10-digit phone number"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base text-[#1C0D12] outline-none transition focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-base font-bold text-[#1C0D12]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-[48px] items-center text-sm font-bold text-[#4C1526] underline decoration-[#E8B25A] underline-offset-4 hover:text-[#6D1F37]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-12 text-base text-[#1C0D12] outline-none transition focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex min-h-[48px] min-w-[48px] -translate-y-1/2 items-center justify-center text-[#6B4A54] hover:text-[#4C1526]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="stockpal-liquid-btn flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-6 text-base font-bold shadow-md disabled:opacity-60"
            >
              <span className="button-fill" aria-hidden="true" />
              <span>{loading ? "Signing in..." : "Log in"}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          <div className="mt-6 border-t border-[#4C1526]/10 pt-5">
            <p className="text-sm font-bold uppercase tracking-wider text-[#6B4A54]">
              One-Tap Jury Demo Logins
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => doLogin("9876543210", "demo1234")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[#4C1526]/20 bg-[#FBF7EF] px-4 py-2 text-base font-bold text-[#4C1526] transition hover:border-[#4C1526] hover:bg-[#E8B25A]/20 disabled:opacity-50"
              >
                <Store className="h-5 w-5 shrink-0" />
                <span>Demo Shop</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => doLogin("9876543211", "demo1234")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[#E8B25A] bg-[#E8B25A]/20 px-4 py-2 text-base font-bold text-[#2E0915] transition hover:bg-[#E8B25A]/35 disabled:opacity-50"
              >
                <Truck className="h-5 w-5 shrink-0" />
                <span>Demo Distributor</span>
              </button>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => doLogin("9876543212", "demo1234")}
              className="mt-2.5 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#4C1526]/15 bg-white px-4 text-sm font-bold text-[#6B4A54] transition hover:border-[#4C1526]/40 hover:text-[#4C1526]"
            >
              Try New Shop (Empty History State)
            </button>
          </div>

          <p className="mt-6 text-center text-base text-[#6B4A54]">
            New shopkeeper?{" "}
            <Link
              to="/signup"
              className="font-bold text-[#4C1526] underline decoration-[#E8B25A] underline-offset-4"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
