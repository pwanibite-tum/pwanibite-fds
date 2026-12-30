import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { PwaniBiteLogo } from "../components/GlovoIllustrations";
import { useAppStore } from "../store/useAppStore";
import { User, UserRole } from "../types";

interface AuthPanelProps {
  isModal?: boolean;
  initialMode?: "login" | "register";
  initialRole?: UserRole;
  onClose?: () => void;
  onSuccess?: () => void;
}

const QUICK_ROLES = [
  { label: "Customer", email: "student@tumfds.ac.ke" },
  { label: "Kitchen Partner", email: "vendor@tumfds.ac.ke" },
  { label: "Delivery Rider", email: "rider@tumfds.ac.ke" },
  { label: "Admin", email: "ian@tumfds.ac.ke" },
];

export default function AuthPanel({
  isModal = false,
  initialMode = "login",
  initialRole = "customer",
  onClose,
  onSuccess,
}: AuthPanelProps) {
  const setAuth = useAppStore((s) => s.setAuth);
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(initialMode === "login" ? "student@tumfds.ac.ke" : "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(initialMode === "login" ? "Password123!" : "");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [dpaAccepted, setDpaAccepted] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isModal]);

  const switchMode = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setError("");
    setConfirmPassword("");
    if (nextMode === "register") {
      if (email === "student@tumfds.ac.ke") setEmail("");
      if (password === "Password123!") setPassword("");
    } else {
      if (!email) setEmail("student@tumfds.ac.ke");
      if (!password) setPassword("Password123!");
    }
  };

  const passwordRules = useMemo(
    () => [
      { id: "len", label: "At least 8 characters", met: password.length >= 8 },
      { id: "upper", label: "Uppercase letter (A–Z)", met: /[A-Z]/.test(password) },
      { id: "lower", label: "Lowercase letter (a–z)", met: /[a-z]/.test(password) },
      { id: "num", label: "At least one number (0–9)", met: /[0-9]/.test(password) },
      { id: "sym", label: "Special character (!@#$...)", met: /[^A-Za-z0-9]/.test(password) },
    ],
    [password]
  );

  const metCount = passwordRules.filter((r) => r.met).length;
  const allPasswordRulesMet = metCount === passwordRules.length;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const strengthLabel =
    metCount === 0
      ? ""
      : metCount <= 2
      ? "Weak"
      : metCount <= 4
      ? "Medium"
      : "Strong";

  const strengthBarColor =
    metCount <= 2 ? "bg-red-500" : metCount <= 4 ? "bg-[#FFC244]" : "bg-[#00A082]";

  const strengthTextColor =
    metCount <= 2 ? "text-red-600" : metCount <= 4 ? "text-amber-600" : "text-[#00A082]";

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("254")) return `0${digits.slice(3)}`;
    if (digits.startsWith("0")) return digits;
    return `0${digits}`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (mode === "register") {
      if (!allPasswordRulesMet) {
        setError(
          "Your password must be at least 8 characters and include uppercase, lowercase, a number, and a special character."
        );
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter your confirmation password.");
        return;
      }
      if (!dpaAccepted) {
        setError("Please accept the privacy notice to continue.");
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              full_name: fullName,
              email,
              phone: normalizePhone(phone),
              password,
              role,
            };
      const res = await api.post<{ user: User; access_token: string }>(endpoint, payload);
      setAuth(res.data.user, res.data.access_token);
      onSuccess?.();
      onClose?.();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Could not sign in right now. Please check your details and try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError("");
    setLoading(true);
    try {
      const res = await api.post<{ user: User; access_token: string }>("/auth/login", {
        email: demoEmail,
        password: "Password123!",
      });
      setAuth(res.data.user, res.data.access_token);
      onSuccess?.();
      onClose?.();
    } catch {
      setError("Could not connect right now. Please wait a few seconds and try again.");
    } finally {
      setLoading(false);
    }
  };

  const registerBlocked =
    mode === "register" && (!allPasswordRulesMet || !passwordsMatch || !dpaAccepted);

  const innerCard = (
    <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
      {isModal && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-[#1D1D1D] transition hover:bg-neutral-200"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <div className="mb-5 text-center">
        <div className="mb-3 flex justify-center">
          <PwaniBiteLogo size="md" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-[#1D1D1D]">
          {mode === "login" ? "Welcome" : "Create account"}
        </h2>
        <p className="mt-1.5 text-sm text-[#6E6E6E]">
          {mode === "login"
            ? "Continue with your email or pick a quick account below"
            : role === "rider"
            ? "Sign up as a PwaniBite delivery rider in Mombasa"
            : role === "vendor"
            ? "Register your kitchen and start receiving orders"
            : "Join PwaniBite for fast coastal food delivery"}
        </p>
      </div>

      {/* Login / Register Toggle */}
      <div className="mb-5 grid grid-cols-2 rounded-full bg-neutral-100 p-1">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`rounded-full py-2 text-xs font-bold transition ${
            mode === "login" ? "bg-white text-[#1D1D1D] shadow-sm" : "text-[#6E6E6E]"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`rounded-full py-2 text-xs font-bold transition ${
            mode === "register" ? "bg-white text-[#1D1D1D] shadow-sm" : "text-[#6E6E6E]"
          }`}
        >
          Register
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === "register" && (
          <>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Full name</label>
              <input
                type="text"
                required
                placeholder="e.g. Amina Hassan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-[#1D1D1D] outline-none transition focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
              />
            </div>

            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-4">
                <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Prefix</label>
                <div className="flex h-[42px] items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-bold text-[#1D1D1D]">
                  KE +254
                </div>
              </div>
              <div className="col-span-8">
                <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Phone number</label>
                <input
                  type="tel"
                  required
                  placeholder="712 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-[#1D1D1D] outline-none transition focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Account type</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#1D1D1D] outline-none transition focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
              >
                <option value="customer">Customer (Order food)</option>
                <option value="vendor">Restaurant Partner (Sell food)</option>
                <option value="rider">Delivery Rider (Deliver orders)</option>
              </select>
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 py-2.5 pl-10 pr-3.5 text-sm text-[#1D1D1D] outline-none transition focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">Password</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              placeholder={
                mode === "register" ? "Create a strong password" : "Enter your password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 py-2.5 pl-3.5 pr-10 text-sm text-[#1D1D1D] outline-none transition focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#1D1D1D]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {/* Live Password Strength Meter & Requirements Checklist on Sign Up */}
          {mode === "register" && (
            <div className="mt-2.5 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-3">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#6E6E6E]">Password strength</span>
                {strengthLabel && (
                  <span className={`font-extrabold ${strengthTextColor}`}>{strengthLabel}</span>
                )}
              </div>

              <div className="mb-2.5 grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((segment) => (
                  <div
                    key={segment}
                    className={`h-1.5 rounded-full transition-colors ${
                      segment <= metCount ? strengthBarColor : "bg-neutral-200"
                    }`}
                  />
                ))}
              </div>

              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {passwordRules.map((rule) => (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-1.5 text-[11px] font-medium transition-colors ${
                      rule.met ? "text-[#00A082]" : "text-[#6E6E6E]"
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${
                        rule.met ? "bg-[#00A082] text-white" : "bg-neutral-200 text-neutral-400"
                      }`}
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Confirm Password Input + Automatic Live Match Check */}
        {mode === "register" && (
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1D1D1D]">
              Confirm password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm text-[#1D1D1D] outline-none transition ${
                  passwordsMismatch
                    ? "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                    : passwordsMatch
                    ? "border-[#00A082] bg-[#F2FAF8]/40 focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
                    : "border-neutral-300 focus:border-[#00A082] focus:ring-2 focus:ring-[#00A082]/20"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#1D1D1D]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {passwordsMatch && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#00A082]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Passwords match
              </p>
            )}
            {passwordsMismatch && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-red-600">
                <XCircle className="h-3.5 w-3.5" />
                Passwords do not match
              </p>
            )}
          </div>
        )}

        {mode === "register" && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-[#F2FAF8] p-3 text-[11px] leading-relaxed text-[#1D1D1D]">
            <input
              type="checkbox"
              checked={dpaAccepted}
              onChange={(e) => setDpaAccepted(e.target.checked)}
              className="mt-0.5 accent-[#00A082]"
            />
            <span>
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#00A082]" />
              I agree to PwaniBite's privacy notice under the{" "}
              <strong>Kenya Data Protection Act (2019)</strong>. Your phone and address are hidden
              from riders once delivered.
            </span>
          </label>
        )}

        <button
          type="submit"
          disabled={loading || registerBlocked}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#00A082] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#00846B] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>{mode === "login" ? "Continue with Email" : "Create Account"}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3 text-xs font-medium text-[#6E6E6E]">
        <div className="h-px flex-1 bg-neutral-200" />
        <span>or try instantly as</span>
        <div className="h-px flex-1 bg-neutral-200" />
      </div>

      {/* Glovo-Style Rounded Pill Secondary Buttons */}
      <div className="grid grid-cols-2 gap-2">
        {QUICK_ROLES.map((item) => (
          <button
            key={item.email}
            type="button"
            disabled={loading}
            onClick={() => void quickLogin(item.email)}
            className="flex items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-2.5 text-xs font-bold text-[#1D1D1D] transition hover:border-[#00A082] hover:bg-[#F2FAF8] hover:text-[#00A082] disabled:opacity-50"
          >
            <Smartphone className="h-3.5 w-3.5 text-[#00A082]" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 overflow-y-auto bg-[#1D1D1D]/55 backdrop-blur-sm"
        onClick={onClose}
      >
        <div className="flex min-h-full justify-center p-4 sm:py-8">
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto w-full max-w-[440px]"
          >
            {innerCard}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFC244]/20 px-4 py-10">
      {innerCard}
    </div>
  );
}
