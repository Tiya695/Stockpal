import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Phone } from "lucide-react";
import { forgotPassword, resetPassword } from "../api";
import ErrorBanner from "../components/ErrorBanner";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleRequestCode(e) {
    e.preventDefault();
    setError("");
    if (phone.length !== 10) {
      setError("Please enter your 10-digit mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPassword({ phone });
      setDemoCode(res.demo_code || "");
      setStep(2);
    } catch (err) {
      setError(err?.message || "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    setError("");
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit reset code.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      await resetPassword({ phone, code: code.trim(), new_password: newPassword });
      setDone(true);
      setTimeout(() => navigate("/login", { replace: true }), 1400);
    } catch (err) {
      setError(err?.message || "Invalid or expired reset code.");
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
          <h1 className="text-2xl font-extrabold text-[#4C1526]">Reset password</h1>
          <p className="mt-1 text-base text-[#6B4A54]">
            {step === 1
              ? "Step 1: Enter your registered mobile number."
              : "Step 2: Enter the 6-digit code and choose a new password."}
          </p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          {done ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-base font-bold text-emerald-900">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
              <span>Password updated! Redirecting to log in...</span>
            </div>
          ) : step === 1 ? (
            <form onSubmit={handleRequestCode} className="mt-4 space-y-4">
              <div>
                <label htmlFor="forgot-phone" className="block text-base font-bold text-[#1C0D12]">
                  10-Digit Mobile Number
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                  <input
                    id="forgot-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                    placeholder="9876500001"
                    className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="stockpal-liquid-btn flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-base font-bold shadow-md disabled:opacity-60"
              >
                <span className="button-fill" aria-hidden="true" />
                <span>{loading ? "Requesting code..." : "Send reset code"}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-4 space-y-4">
              {demoCode && (
                <div className="rounded-2xl border border-[#E8B25A] bg-[#E8B25A]/20 p-4 text-base font-bold text-[#4C1526]">
                  Demo mode code: <span className="font-mono text-lg tracking-widest">{demoCode}</span>
                </div>
              )}

              <div>
                <label htmlFor="reset-code" className="block text-base font-bold text-[#1C0D12]">
                  6-Digit Code
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 font-mono text-lg tracking-widest outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reset-new-pw" className="block text-base font-bold text-[#1C0D12]">
                  New Password (8+ characters)
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B4A54]" />
                  <input
                    id="reset-new-pw"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="min-h-[48px] w-full rounded-xl border border-[#4C1526]/20 bg-[#FBF7EF]/60 pl-11 pr-4 text-base outline-none focus:border-[#4C1526] focus:bg-white focus:ring-2 focus:ring-[#E8B25A]/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="stockpal-liquid-btn flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-base font-bold shadow-md disabled:opacity-60"
              >
                <span className="button-fill" aria-hidden="true" />
                <span>{loading ? "Updating password..." : "Update password"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
