import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Lock, Phone, Store, User } from "lucide-react";
import { getMe, signup } from "../api";
import ErrorBanner from "../components/ErrorBanner";

export default function SignupPage({ onAuthenticated }) {
  const navigate = useNavigate();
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
    <div className="min-h-screen bg-[#FBF7EF] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-lg">
        <Link
          to="/login"
          className="mb-4 inline-flex min-h-[48px] items-center gap-2 text-base font-bold text-[#4C1526] hover:underline"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Log in
        </Link>

        <div className="stockpal-shadow animate-fade-slide-up rounded-[22px] border border-[#4C1526]/12 bg-white p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-[#4C1526]">Create shop account</h1>
          <p className="mt-1 text-base text-[#6B4A54]">
            Start reordering stock by voice in Hindi, Hinglish, or English.
          </p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-base font-bold text-[#1C0D12]">
                Your Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Tiwari"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base text-[#1C0D12] outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-shop" className="block text-base font-bold text-[#1C0D12]">
                Shop Name
              </label>
              <div className="relative mt-1.5">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="signup-shop"
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Tiwari Kirana Store"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base text-[#1C0D12] outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-base font-bold text-[#1C0D12]">
                10-Digit Mobile Number
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="9876500001"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base text-[#1C0D12] outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-base font-bold text-[#1C0D12]">
                Password (8+ characters)
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-12 text-base text-[#1C0D12] outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex min-h-[48px] min-w-[48px] -translate-y-1/2 items-center justify-center text-[#6B4A54]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <p className={`mt-1 text-sm font-medium ${password.length >= 8 ? "text-emerald-700" : "text-[#6B4A54]"}`}>
                {password.length}/8 minimum characters
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="stockpal-liquid-btn flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-base font-bold shadow-md disabled:opacity-60"
            >
              <span className="button-fill" aria-hidden="true" />
              <span>{loading ? "Creating account..." : "Sign up"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
