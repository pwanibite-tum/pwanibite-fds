import { ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { useAppStore } from "../store/useAppStore";
import { User, UserRole } from "../types";

export default function AuthPanel() {
  const setAuth = useAppStore((s) => s.setAuth);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("student@tumfds.ac.ke");
  const [phone, setPhone] = useState("0712345678");
  const [password, setPassword] = useState("Password123!");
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
        "Authentication failed. Confirm the Go backend is running on port 8080.";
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
      setError("Demo login failed. Ensure seed data was loaded.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex gap-2 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`flex-1 rounded-md py-2 text-sm font-semibold ${
            mode === "login" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`flex-1 rounded-md py-2 text-sm font-semibold ${
            mode === "register" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          Create Account
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === "register" && (
          <>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              placeholder="M-Pesa Phone (e.g. 0712345678)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="customer">Customer (Student / Resident)</option>
              <option value="vendor">Restaurant Vendor</option>
              <option value="rider">Delivery Rider</option>
            </select>
          </>
        )}

        <input
          type="email"
          required
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="password"
          required
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        {mode === "register" && (
          <label className="flex items-start gap-2 rounded-lg bg-teal-50 p-3 text-xs text-teal-900">
            <input
              type="checkbox"
              checked={dpaAccepted}
              onChange={(e) => setDpaAccepted(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <ShieldCheck className="mr-1 inline h-4 w-4 text-teal-700" />
              I consent to minimal PII processing per the <strong>Kenya Data Protection Act (2019)</strong>.
              Delivery phone &amp; coordinates are automatically redacted from riders once completed.
            </span>
          </label>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Register Account"}
        </button>
      </form>

      <div className="mt-5 border-t border-slate-200 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          One-Click TUM Pilot Demo Accounts
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => quickLogin("student@tumfds.ac.ke")}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Student Customer
          </button>
          <button
            type="button"
            onClick={() => quickLogin("vendor@tumfds.ac.ke")}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Restaurant Vendor
          </button>
          <button
            type="button"
            onClick={() => quickLogin("rider@tumfds.ac.ke")}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Delivery Rider
          </button>
          <button
            type="button"
            onClick={() => quickLogin("ian@tumfds.ac.ke")}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            System Admin
          </button>
        </div>
      </div>
    </div>
  );
}
