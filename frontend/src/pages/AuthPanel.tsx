import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";
import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { useAppStore } from "../store/useAppStore";
import { User, UserRole } from "../types";

const DEMO_ACCOUNTS = [
  { label: "Customer", meta: "Order & Track", email: "student@tumfds.ac.ke" },
  { label: "Vendor", meta: "Manage Kitchen", email: "vendor@tumfds.ac.ke" },
  { label: "Rider", meta: "Deliver Orders", email: "rider@tumfds.ac.ke" },
  { label: "Admin", meta: "Full Access", email: "ian@tumfds.ac.ke" },
];

export default function AuthPanel() {
  const setAuth = useAppStore((s) => s.setAuth);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("student@tumfds.ac.ke");
  const [phone, setPhone] = useState("0712345678");
  const [password, setPassword] = useState("Password123!");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>("customer");
  const [dpaAccepted, setDpaAccepted] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (mode === "register" && !dpaAccepted) {
      setError("Please accept the Kenya Data Protection Act (2019) privacy notice.");
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { full_name: fullName, email, phone, password, role };
      const res = await api.post<{ user: User; access_token: string }>(endpoint, payload);
      setAuth(res.data.user, res.data.access_token);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Unable to sign in right now. Please check your connection and try again.";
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
    } catch {
      setError("Quick sign-in could not connect right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] lg:grid lg:grid-cols-12">
      {/* Left Architectural Brand & Telemetry Column */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0B2F2C] p-8 text-white lg:col-span-5 lg:flex xl:p-10">
        <div className="bg-coastal-grid pointer-events-none absolute inset-0" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <UtensilsCrossed className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white">PwaniBite</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-teal-200/75">
              Mombasa Food Delivery
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-teal-100">
            <MapPin className="h-3.5 w-3.5 text-[#E07A5F]" />
            Tudor &amp; Mombasa Island Corridor
          </div>

          <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-white">
            Independent coastal kitchens, dispatched in real time.
          </h1>

          <p className="text-sm leading-relaxed text-teal-100/80">
            Order fresh coastal meals from independent neighborhood kitchens, pay in seconds with
            M-Pesa or card, and follow your rider right to your door.
          </p>

          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/20 backdrop-blur-sm">
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="text-teal-100/70">Average Delivery</span>
              <span className="font-medium text-white">15–25 minutes</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="text-teal-100/70">Payment Options</span>
              <span className="font-medium text-white">M-Pesa & Card</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="text-teal-100/70">Privacy Protected</span>
              <span className="font-medium text-emerald-300">Details hidden after drop-off</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-teal-100/60">
          <span>Serving Tudor & Mombasa Island</span>
          <span>Open Daily</span>
        </div>
      </aside>

      {/* Right Authentication Surface */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-6 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="mx-auto w-full max-w-[420px]">
          {/* Mobile Brand Lockup */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D4A45] text-white">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-[#141413]">PwaniBite</span>
          </div>

          <div className="mb-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#141413]">
              {mode === "login" ? "Sign in to your account" : "Create your PwaniBite account"}
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              {mode === "login"
                ? "Order from nearby Mombasa kitchens or manage live dispatches."
                : "Register as a customer, partner kitchen, or delivery rider."}
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="mb-4 grid grid-cols-2 rounded-xl border border-[#E6E4DD] bg-[#EDEBE4] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-white text-[#141413] shadow-sm"
                  : "text-[#57534E] hover:text-[#141413]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-white text-[#141413] shadow-sm"
                  : "text-[#57534E] hover:text-[#141413]"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-2xl border border-[#E6E4DD] bg-white p-5"
          >
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Amina Hassan"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-[#D9D6CD] bg-white px-3.5 py-2.5 text-sm text-[#141413] outline-none transition placeholder:text-[#A39E95] focus:border-[#0D4A45] focus:ring-2 focus:ring-[#0D4A45]/15"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                      M-Pesa Phone
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="0712345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#D9D6CD] bg-white px-3.5 py-2.5 font-mono text-sm text-[#141413] outline-none transition placeholder:text-[#A39E95] focus:border-[#0D4A45] focus:ring-2 focus:ring-[#0D4A45]/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                      Account Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full rounded-xl border border-[#D9D6CD] bg-white px-3 py-2.5 text-sm text-[#141413] outline-none transition focus:border-[#0D4A45] focus:ring-2 focus:ring-[#0D4A45]/15"
                    >
                      <option value="customer">Customer</option>
                      <option value="vendor">Restaurant Vendor</option>
                      <option value="rider">Delivery Rider</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                Email Address
              </label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#D9D6CD] bg-white px-3.5 py-2.5 text-sm text-[#141413] outline-none transition placeholder:text-[#A39E95] focus:border-[#0D4A45] focus:ring-2 focus:ring-[#0D4A45]/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#141413]">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D6CD] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#141413] outline-none transition placeholder:text-[#A39E95] focus:border-[#0D4A45] focus:ring-2 focus:ring-[#0D4A45]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8A857E] hover:text-[#141413]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#CFE3E1] bg-[#EAF3F2]/60 p-3 text-xs leading-relaxed text-[#0B2F2C]">
                <input
                  type="checkbox"
                  checked={dpaAccepted}
                  onChange={(e) => setDpaAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#0D4A45]"
                />
                <span>
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#0D4A45]" />
                  I agree to PwaniBite privacy terms under the{" "}
                  <strong>Kenya Data Protection Act (2019)</strong>. Your phone number and delivery
                  address are hidden from riders once delivered.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D4A45] py-2.5 text-sm font-semibold text-white transition hover:bg-[#093834] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === "login" ? "Sign In" : "Create Account"}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Pilot Demo Switcher */}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A857E]">
                Quick Demo Sign-In
              </span>
              <span className="text-[11px] text-[#8A857E]">Instant access</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={loading}
                  onClick={() => void quickLogin(acct.email)}
                  className="group flex items-center justify-between rounded-xl border border-[#E6E4DD] bg-white px-3.5 py-2.5 text-left transition hover:border-[#0D4A45] disabled:opacity-50"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#141413] group-hover:text-[#0D4A45]">
                      {acct.label}
                    </p>
                    <p className="text-[11px] text-[#8A857E]">{acct.meta}</p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#B5B0A6] transition group-hover:translate-x-0.5 group-hover:text-[#0D4A45]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
