import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Phone } from "lucide-react";
import { forgotPassword, resetPassword } from "../api";
import ErrorBanner from "../components/ErrorBanner";
import { LanguageSelector, useLanguage } from "../i18n";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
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
          <h1 className="text-2xl font-extrabold text-[#1E4D2B]">{t.auth.forgotTitle}</h1>
          <p className="mt-1 text-base text-[#5A685D]">
            {step === 1 ? t.auth.forgotStep1 : t.auth.forgotStep2}
          </p>

          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError("")} />
          </div>

          {done ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-[#E5EFE3] p-4 text-base font-bold text-[#1E4D2B]">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              <span>{t.auth.passwordUpdated}</span>
            </div>
          ) : step === 1 ? (
            <form onSubmit={handleRequestCode} className="mt-4 space-y-4">
              <div>
                <label htmlFor="forgot-phone" className="block text-sm font-bold text-[#1F2922]">
                  {t.auth.mobile10}
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                  <input
                    id="forgot-phone"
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
              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20] disabled:opacity-60"
              >
                {loading ? t.common.pleaseWait : t.auth.sendCode}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-4 space-y-4">
              {demoCode && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
                  Demo reset code: <span className="font-mono text-base">{demoCode}</span>
                </div>
              )}

              <div>
                <label htmlFor="forgot-code" className="block text-sm font-bold text-[#1F2922]">
                  {t.auth.resetCode}
                </label>
                <div className="relative mt-1.5">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                  <input
                    id="forgot-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-4 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="forgot-password" className="block text-sm font-bold text-[#1F2922]">
                  {t.auth.newPassword}
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5A685D]" />
                  <input
                    id="forgot-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="min-h-[48px] w-full rounded-xl border border-[#DCE3D5] bg-[#FBF7EC]/70 pl-11 pr-4 text-base text-[#1F2922] outline-none focus:border-[#1E4D2B] focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#1E4D2B] px-6 text-base font-bold text-white hover:bg-[#163B20] disabled:opacity-60"
              >
                {loading ? t.common.pleaseWait : t.auth.updatePassword}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
