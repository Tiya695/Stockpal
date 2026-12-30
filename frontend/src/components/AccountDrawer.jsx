import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Server,
  Smartphone,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  API_BASE_URL,
  USE_MOCK,
  forgotPassword,
  getMe,
  login,
  logout,
  resetPassword,
  signup,
} from "../api";

export default function AccountDrawer({
  open,
  onClose,
  user,
  onAuthenticated,
  onLoggedOut,
  installPrompt,
  onClearInstallPrompt,
}) {
  const [authMode, setAuthMode] = useState("login"); // login | signup | forgot
  const [forgotStep, setForgotStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [resetCode, setResetCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  if (!open) return null;

  async function doLogin(targetPhone, targetPassword) {
    setError("");
    setNotice("");
    const digits = targetPhone.replace(/\D/g, "");
    if (digits.length !== 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!targetPassword) {
      setError("Please enter your password.");
      return;
    }
    setBusy(true);
    try {
      await login({ phone: digits, password: targetPassword });
      const me = await getMe();
      setPassword("");
      onAuthenticated(me);
      onClose();
    } catch (err) {
      setError(err?.message || "Invalid phone or password.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!name.trim() || !shopName.trim()) {
      setError("Please enter your name and shop name.");
      return;
    }
    if (phone.length !== 10) {
      setError("Phone number must be 10 digits.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await signup({
        name: name.trim(),
        shop_name: shopName.trim(),
        phone,
        password,
      });
      const me = await getMe();
      setPassword("");
      onAuthenticated(me);
      onClose();
    } catch (err) {
      setError(err?.message || "Signup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotStep1(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (phone.length !== 10) {
      setError("Enter a 10-digit phone number.");
      return;
    }
    setBusy(true);
    try {
      const res = await forgotPassword({ phone });
      setDemoCode(res.demo_code || "");
      setForgotStep(2);
      setNotice("Reset code sent. Enter the 6-digit code below.");
    } catch (err) {
      setError(err?.message || "Could not request reset code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotStep2(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (resetCode.trim().length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword({
        phone,
        code: resetCode.trim(),
        new_password: newPassword,
      });
      setResetCode("");
      setNewPassword("");
      setDemoCode("");
      setForgotStep(1);
      setAuthMode("login");
      setNotice("Password updated! You can now log in.");
    } catch (err) {
      setError(err?.message || "Invalid or expired reset code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setError("");
    try {
      await logout();
      onLoggedOut();
      onClose();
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
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="StockPal Account and Settings"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-fade-slide-up">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-950 text-xs font-extrabold text-white">
              {user ? user.name.slice(0, 2).toUpperCase() : <User className="h-4 w-4" />}
            </span>
            <div>
              <div className="text-sm font-extrabold text-slate-950">
                {user ? user.name : "Account & Demo Logins"}
              </div>
              <div className="text-xs text-slate-500">
                {user
                  ? `${user.role === "distributor" ? "Distributor" : "Shop"} · ${user.shop_name}`
                  : "Sign in or launch a 1-tap demo"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account panel"
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-800">
              {notice}
            </div>
          )}

          {!user ? (
            <div>
              <div className="grid grid-cols-3 rounded-full border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
                {[
                  { id: "login", label: "Log in" },
                  { id: "signup", label: "Sign up" },
                  { id: "forgot", label: "Reset" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAuthMode(tab.id);
                      setError("");
                      setNotice("");
                    }}
                    className={`rounded-full py-2 transition ${
                      authMode === tab.id ? "bg-slate-950 text-white shadow-xs" : "text-slate-600"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {authMode === "login" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    doLogin(phone, password);
                  }}
                  className="mt-5 space-y-3.5"
                >
                  <div>
                    <label htmlFor="drawer-phone" className="block text-xs font-bold text-slate-700">
                      10-digit Mobile Number
                    </label>
                    <input
                      id="drawer-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="9876543210"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="drawer-password" className="block text-xs font-bold text-slate-700">
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="drawer-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pr-10 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {busy ? "Signing in..." : "Log in"}
                  </button>
                </form>
              )}

              {authMode === "signup" && (
                <form onSubmit={handleSignup} className="mt-5 space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Your Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ramesh Tiwari"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Shop Name</label>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Tiwari Kirana Store"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">10-Digit Phone</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="9876500001"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Password (8+ characters)
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {busy ? "Creating account..." : "Create shop account"}
                  </button>
                </form>
              )}

              {authMode === "forgot" && (
                <div className="mt-5">
                  {forgotStep === 1 ? (
                    <form onSubmit={handleForgotStep1} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700">
                          Registered 10-Digit Phone
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                          placeholder="9876500001"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                      >
                        {busy ? "Sending..." : "Send 6-digit reset code"}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleForgotStep2} className="space-y-3.5">
                      {demoCode && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-bold text-blue-900">
                          Demo code: <span className="font-mono text-sm">{demoCode}</span>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-bold text-slate-700">6-Digit Code</label>
                        <div className="relative mt-1">
                          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            maxLength={6}
                            value={resetCode}
                            onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                            placeholder="123456"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 font-mono text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700">
                          New Password (8+ chars)
                        </label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full rounded-full bg-slate-950 py-2.5 text-sm font-semibold text-white"
                      >
                        {busy ? "Updating..." : "Reset password"}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* One-tap Demo Accounts */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  One-Tap Jury Demo Accounts
                </p>
                <div className="mt-2.5 space-y-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => doLogin("9876543210", "demo1234")}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-bold text-slate-900 transition hover:border-[#4580f7] hover:bg-blue-50/50"
                  >
                    <span className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-[#0876ed]" />
                      Demo Shop (Tiwari Kirana)
                    </span>
                    <span className="text-slate-500">9876543210</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => doLogin("9876543211", "demo1234")}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-bold text-slate-900 transition hover:border-[#4580f7] hover:bg-blue-50/50"
                  >
                    <span className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[#0876ed]" />
                      Demo Distributor (Sharma Wholesale)
                    </span>
                    <span className="text-slate-500">9876543211</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => doLogin("9876543212", "demo1234")}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-left text-xs font-semibold text-slate-600 transition hover:border-slate-300"
                  >
                    <span>New Shop (Empty History State)</span>
                    <span className="text-slate-400">9876543212</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">Signed in as</span>
                  <span className="rounded-full bg-[#e6f3ff] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0876ed]">
                    {user.role}
                  </span>
                </div>
                <div className="text-base font-extrabold text-slate-950">{user.name}</div>
                <div className="text-xs font-semibold text-slate-600">{user.shop_name}</div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Server className="h-4 w-4 text-[#0876ed]" />
                  <span>API Connection</span>
                </div>
                <p className="font-mono text-xs text-slate-600">
                  {USE_MOCK ? "Mock mode enabled" : API_BASE_URL}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Smartphone className="h-4 w-4 text-[#0876ed]" />
                  <span>Installable Web App (PWA)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Install StockPal on Android Chrome or iPhone Safari (Share &rarr; Add to Home
                  Screen). Press F12 in your browser to preview the mobile app view.
                </p>
                {installPrompt && (
                  <button
                    type="button"
                    onClick={handleInstall}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0876ed] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Install App
                  </button>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  <span>Honest Prototype Notes</span>
                </div>
                <p className="mt-1">
                  WhatsApp is simulated, invoice data is synthetic, and suggestions use a 4-week
                  rolling average rule.
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" />
                <span>{busy ? "Logging out..." : "Log out"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
