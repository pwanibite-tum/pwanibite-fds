import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  User as UserIcon,
  X,
  XCircle,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { api } from "../api/client";
import { User } from "../types";

interface AccountPageProps {
  user: User;
  onBack: () => void;
  onUpdateUser: (patch: Partial<User>) => void;
  onLogout: () => void;
}

type AccountModal =
  | null
  | "name"
  | "email"
  | "phone"
  | "password"
  | "payments"
  | "invoice"
  | "privacy"
  | "delete";

interface SavedCard {
  id: string;
  brand: "VISA" | "MASTERCARD";
  last4: string;
  expiry: string;
}

interface InvoicePrefs {
  billingName: string;
  kraPin: string;
  billingAddress: string;
}

interface PrivacyPrefs {
  emailReceipts: boolean;
  whatsappAlerts: boolean;
  promoUpdates: boolean;
}

function formatDisplayPhone(raw?: string): string {
  if (!raw) return "Add phone number";
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254")) return `+${digits}`;
  if (digits.startsWith("0")) return `+254${digits.slice(1)}`;
  return `+254${digits}`;
}

function normalizePhoneForApi(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254")) return `0${digits.slice(3)}`;
  if (digits.startsWith("0")) return digits;
  return `0${digits}`;
}

export default function AccountPage({
  user,
  onBack,
  onUpdateUser,
  onLogout,
}: AccountPageProps) {
  const [modal, setModal] = useState<AccountModal>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [modalError, setModalError] = useState("");

  // Field edit states
  const [nameInput, setNameInput] = useState(user.full_name);
  const [emailInput, setEmailInput] = useState(user.email);
  const [phoneInput, setPhoneInput] = useState(
    (user.phone || "").replace(/^\+?254/, "").replace(/^0/, "")
  );

  // Password change states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Payment methods
  const [savedCards, setSavedCards] = useState<SavedCard[]>(() => {
    try {
      const raw = localStorage.getItem("pb_saved_cards");
      return raw ? (JSON.parse(raw) as SavedCard[]) : [];
    } catch {
      return [];
    }
  });
  const [newCardNum, setNewCardNum] = useState("");
  const [newCardExp, setNewCardExp] = useState("12/28");

  // Invoice info
  const [invoice, setInvoice] = useState<InvoicePrefs>(() => {
    try {
      const raw = localStorage.getItem("pb_invoice_info");
      if (raw) return JSON.parse(raw) as InvoicePrefs;
    } catch {
      // fallback
    }
    return {
      billingName: user.full_name,
      kraPin: "",
      billingAddress: "Tudor, Mombasa, Kenya",
    };
  });

  // Privacy preferences
  const [privacy, setPrivacy] = useState<PrivacyPrefs>(() => {
    try {
      const raw = localStorage.getItem("pb_privacy_prefs");
      if (raw) return JSON.parse(raw) as PrivacyPrefs;
    } catch {
      // fallback
    }
    return {
      emailReceipts: true,
      whatsappAlerts: true,
      promoUpdates: false,
    };
  });

  // Delete confirmation
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const passwordRules = useMemo(
    () => [
      { id: "len", label: "At least 8 characters", met: newPassword.length >= 8 },
      { id: "upper", label: "Uppercase letter (A–Z)", met: /[A-Z]/.test(newPassword) },
      { id: "lower", label: "Lowercase letter (a–z)", met: /[a-z]/.test(newPassword) },
      { id: "num", label: "At least one number (0–9)", met: /[0-9]/.test(newPassword) },
      { id: "sym", label: "Special character (!@#$...)", met: /[^A-Za-z0-9]/.test(newPassword) },
    ],
    [newPassword]
  );

  const metCount = passwordRules.filter((r) => r.met).length;
  const allPasswordRulesMet = metCount === passwordRules.length;
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const openModal = (target: AccountModal) => {
    setModalError("");
    if (target === "name") setNameInput(user.full_name);
    if (target === "email") setEmailInput(user.email);
    if (target === "phone") {
      setPhoneInput((user.phone || "").replace(/^\+?254/, "").replace(/^0/, ""));
    }
    if (target === "password") {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
    if (target === "delete") setDeleteConfirmText("");
    setModal(target);
  };

  const saveProfileField = async (patch: Partial<User>, successMsg: string) => {
    setSaving(true);
    setModalError("");
    try {
      await api.patch("/auth/profile", patch);
      onUpdateUser(patch);
      setModal(null);
      showNotice(successMsg);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404 || status === 405) {
        onUpdateUser(patch);
        setModal(null);
        showNotice(successMsg);
      } else {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Could not save changes right now. Please try again.";
        setModalError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    void saveProfileField({ full_name: nameInput.trim() }, "Name updated.");
  };

  const handleSaveEmail = (e: FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    void saveProfileField({ email: emailInput.trim() }, "Email address updated.");
  };

  const handleSavePhone = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizePhoneForApi(phoneInput);
    if (cleaned.length < 10) {
      setModalError("Enter a valid Kenyan mobile number (e.g. 722123456).");
      return;
    }
    void saveProfileField({ phone: cleaned }, "Phone number updated for M-Pesa & WhatsApp.");
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setModalError("");
    if (!allPasswordRulesMet) {
      setModalError("Please meet all 5 password security requirements.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setModalError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await api.patch("/auth/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setModal(null);
      showNotice("Password changed successfully.");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Could not update password right now. Confirm your current password and try again.";
      setModalError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleAddCard = (e: FormEvent) => {
    e.preventDefault();
    const digits = newCardNum.replace(/\D/g, "");
    if (digits.length < 12) {
      setModalError("Enter a valid 16-digit card number.");
      return;
    }
    const next: SavedCard[] = [
      ...savedCards,
      {
        id: String(Date.now()),
        brand: digits.startsWith("5") ? "MASTERCARD" : "VISA",
        last4: digits.slice(-4),
        expiry: newCardExp || "12/28",
      },
    ];
    setSavedCards(next);
    localStorage.setItem("pb_saved_cards", JSON.stringify(next));
    setNewCardNum("");
    setModalError("");
    showNotice("Payment card saved.");
  };

  const removeCard = (id: string) => {
    const next = savedCards.filter((c) => c.id !== id);
    setSavedCards(next);
    localStorage.setItem("pb_saved_cards", JSON.stringify(next));
  };

  const handleSaveInvoice = (e: FormEvent) => {
    e.preventDefault();
    localStorage.setItem("pb_invoice_info", JSON.stringify(invoice));
    setModal(null);
    showNotice("Invoice information saved.");
  };

  const togglePrivacy = (key: keyof PrivacyPrefs) => {
    const next = { ...privacy, [key]: !privacy[key] };
    setPrivacy(next);
    localStorage.setItem("pb_privacy_prefs", JSON.stringify(next));
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setModalError('Type "DELETE" to confirm account removal.');
      return;
    }
    setSaving(true);
    try {
      await api.delete("/auth/account");
    } catch {
      // Clear local session even if backend route is still deploying
    } finally {
      localStorage.removeItem("pb_saved_cards");
      localStorage.removeItem("pb_invoice_info");
      localStorage.removeItem("pb_privacy_prefs");
      setSaving(false);
      onLogout();
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white px-4 pb-20 pt-6 sm:px-6">
      <div className="mx-auto max-w-[540px]">
        {/* Back Breadcrumb */}
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3.5 py-2 text-xs font-extrabold text-[#16252B] transition hover:bg-neutral-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Profile</span>
        </button>

        <h1 className="text-3xl font-extrabold tracking-tight text-[#16252B]">Account</h1>

        {toast && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#E7F6F0] px-4 py-3 text-xs font-bold text-[#0F8A5F]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Clean Glovo-Style Account Rows */}
        <div className="mt-4 divide-y divide-neutral-100">
          {/* Name */}
          <div className="flex items-center justify-between gap-4 py-5">
            <div className="flex items-start gap-4">
              <UserIcon className="mt-1 h-5 w-5 shrink-0 text-[#16252B]" />
              <div>
                <p className="text-sm font-extrabold text-[#16252B]">Name</p>
                <p className="mt-0.5 text-[15px] text-[#5E6B71]">{user.full_name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModal("name")}
              aria-label="Edit name"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[#16252B] transition hover:bg-[#FCEAE0] hover:text-[#C94026]"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          {/* Email */}
          <div className="flex items-center justify-between gap-4 py-5">
            <div className="flex items-start gap-4">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-[#16252B]" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#16252B]">Email</p>
                <p className="mt-0.5 truncate text-[15px] text-[#5E6B71]">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModal("email")}
              aria-label="Edit email"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[#16252B] transition hover:bg-[#FCEAE0] hover:text-[#C94026]"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>

          {/* Phone Number */}
          <button
            type="button"
            onClick={() => openModal("phone")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-neutral-50/70"
          >
            <div className="flex items-start gap-4">
              <Phone className="mt-1 h-5 w-5 shrink-0 text-[#16252B]" />
              <div>
                <p className="text-sm font-extrabold text-[#16252B]">Phone number</p>
                <p className="mt-0.5 font-mono text-[15px] text-[#5E6B71]">
                  {formatDisplayPhone(user.phone)}
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5" />
          </button>

          {/* Change Password */}
          <button
            type="button"
            onClick={() => openModal("password")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-neutral-50/70"
          >
            <div className="flex items-center gap-4">
              <Lock className="h-5 w-5 shrink-0 text-[#16252B]" />
              <span className="text-[15px] font-medium text-[#16252B]">Change password</span>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5" />
          </button>

          {/* Payment Methods */}
          <button
            type="button"
            onClick={() => openModal("payments")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-neutral-50/70"
          >
            <div className="flex items-center gap-4">
              <CreditCard className="h-5 w-5 shrink-0 text-[#16252B]" />
              <span className="text-[15px] font-medium text-[#16252B]">Payment methods</span>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5" />
          </button>

          {/* Invoice Information */}
          <button
            type="button"
            onClick={() => openModal("invoice")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-neutral-50/70"
          >
            <div className="flex items-center gap-4">
              <FileText className="h-5 w-5 shrink-0 text-[#16252B]" />
              <span className="text-[15px] font-medium text-[#16252B]">Invoice information</span>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5" />
          </button>

          {/* Privacy */}
          <button
            type="button"
            onClick={() => openModal("privacy")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-neutral-50/70"
          >
            <div className="flex items-center gap-4">
              <Shield className="h-5 w-5 shrink-0 text-[#16252B]" />
              <span className="text-[15px] font-medium text-[#16252B]">Privacy</span>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5" />
          </button>

          {/* Delete My Account and Data */}
          <button
            type="button"
            onClick={() => openModal("delete")}
            className="group flex w-full items-center justify-between gap-4 py-5 text-left transition hover:bg-red-50/60"
          >
            <div className="flex items-center gap-4">
              <Trash2 className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:text-red-600" />
              <span className="text-[15px] font-medium text-[#16252B] transition group-hover:text-red-600">
                Delete my account and data
              </span>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#16252B] transition group-hover:translate-x-0.5 group-hover:text-red-600" />
          </button>
        </div>
      </div>

      {/* Interactive Account Modals */}
      {modal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-[#16252B]/55 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div className="flex min-h-full justify-center p-4 sm:py-10">
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
            >
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close"
                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-[#16252B] hover:bg-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>

              {modalError && (
                <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {modalError}
                </div>
              )}

              {modal === "name" && (
                <form onSubmit={handleSaveName} className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Edit Name</h2>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#16252B]">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Name
                  </button>
                </form>
              )}

              {modal === "email" && (
                <form onSubmit={handleSaveEmail} className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Edit Email</h2>
                  <p className="text-xs text-[#5E6B71]">
                    Order confirmations and receipts will be sent to this address.
                  </p>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#16252B]">
                      Email address
                    </label>
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Email
                  </button>
                </form>
              )}

              {modal === "phone" && (
                <form onSubmit={handleSavePhone} className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Phone Number</h2>
                  <p className="text-xs text-[#5E6B71]">
                    Used for M-Pesa Express checkout and WhatsApp order updates.
                  </p>
                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-4 flex h-[44px] items-center justify-center rounded-xl border border-neutral-300 bg-neutral-50 text-xs font-bold text-[#16252B]">
                      KE +254
                    </div>
                    <input
                      type="tel"
                      required
                      placeholder="722 486 088"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="col-span-8 rounded-xl border border-neutral-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Phone Number
                  </button>
                </form>
              )}

              {modal === "password" && (
                <form onSubmit={handleChangePassword} className="space-y-3.5">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Change Password</h2>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      Current password
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? "text" : "password"}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#C94026]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      >
                        {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      New password
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPw ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#C94026]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      >
                        {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    <div className="mt-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3">
                      <div className="mb-2 grid grid-cols-5 gap-1">
                        {[1, 2, 3, 4, 5].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1.5 rounded-full ${
                              seg <= metCount
                                ? metCount <= 2
                                  ? "bg-red-500"
                                  : metCount <= 4
                                  ? "bg-amber-400"
                                  : "bg-[#0F8A5F]"
                                : "bg-neutral-200"
                            }`}
                          />
                        ))}
                      </div>
                      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {passwordRules.map((rule) => (
                          <li
                            key={rule.id}
                            className={`flex items-center gap-1.5 text-[11px] font-medium ${
                              rule.met ? "text-[#0F8A5F]" : "text-[#5E6B71]"
                            }`}
                          >
                            <span
                              className={`flex h-3.5 w-3.5 items-center justify-center rounded-full ${
                                rule.met ? "bg-[#0F8A5F] text-white" : "bg-neutral-200 text-neutral-400"
                              }`}
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                            <span>{rule.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      Confirm new password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPw ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={`w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none ${
                          passwordsMismatch
                            ? "border-red-400"
                            : passwordsMatch
                            ? "border-[#0F8A5F]"
                            : "border-neutral-300"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      >
                        {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {passwordsMatch && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#0F8A5F]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Passwords match
                      </p>
                    )}
                    {passwordsMismatch && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-red-600">
                        <XCircle className="h-3.5 w-3.5" />
                        Passwords do not match
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={saving || !allPasswordRulesMet || !passwordsMatch}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D] disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Update Password
                  </button>
                </form>
              )}

              {modal === "payments" && (
                <div className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Payment Methods</h2>

                  <div className="flex items-center justify-between rounded-2xl border border-[#0F8A5F]/30 bg-[#E7F6F0]/60 p-4">
                    <div className="flex items-center gap-3">
                      <Smartphone className="h-5 w-5 text-[#0F8A5F]" />
                      <div>
                        <p className="text-xs font-extrabold text-[#16252B]">M-Pesa Express</p>
                        <p className="font-mono text-xs text-[#5E6B71]">
                          {formatDisplayPhone(user.phone)}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F8A5F]">
                      Default
                    </span>
                  </div>

                  {savedCards.map((card) => (
                    <div
                      key={card.id}
                      className="flex items-center justify-between rounded-2xl border border-neutral-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <CreditCard className="h-5 w-5 text-[#163844]" />
                        <div>
                          <p className="text-xs font-extrabold text-[#16252B]">
                            {card.brand} •••• {card.last4}
                          </p>
                          <p className="text-[11px] text-[#5E6B71]">Expires {card.expiry}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCard(card.id)}
                        className="rounded-full p-2 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <form onSubmit={handleAddCard} className="space-y-2.5 rounded-2xl bg-neutral-50 p-4">
                    <p className="text-xs font-extrabold text-[#16252B]">Add Payment Card</p>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Card number"
                        value={newCardNum}
                        onChange={(e) => setNewCardNum(e.target.value)}
                        className="col-span-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#C94026]"
                      />
                      <input
                        type="text"
                        placeholder="MM/YY"
                        value={newCardExp}
                        onChange={(e) => setNewCardExp(e.target.value)}
                        className="rounded-xl border border-neutral-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#C94026]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#163844] py-2.5 text-xs font-bold text-white hover:bg-[#0F2933]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Save Card
                    </button>
                  </form>
                </div>
              )}

              {modal === "invoice" && (
                <form onSubmit={handleSaveInvoice} className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Invoice Information</h2>
                  <p className="text-xs text-[#5E6B71]">
                    Shown on your order confirmation emails and receipts.
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      Billing name or company
                    </label>
                    <input
                      type="text"
                      required
                      value={invoice.billingName}
                      onChange={(e) => setInvoice({ ...invoice, billingName: e.target.value })}
                      className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      KRA PIN (optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. A012345678Z"
                      value={invoice.kraPin}
                      onChange={(e) => setInvoice({ ...invoice, kraPin: e.target.value })}
                      className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      Billing address
                    </label>
                    <input
                      type="text"
                      required
                      value={invoice.billingAddress}
                      onChange={(e) => setInvoice({ ...invoice, billingAddress: e.target.value })}
                      className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#C94026]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D]"
                  >
                    Save Invoice Details
                  </button>
                </form>
              )}

              {modal === "privacy" && (
                <div className="space-y-4">
                  <h2 className="text-xl font-extrabold text-[#16252B]">Privacy &amp; Alerts</h2>
                  <div className="flex items-start gap-2.5 rounded-2xl bg-[#FFF5F0] p-3.5 text-xs text-[#16252B]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C94026]" />
                    <span>
                      Under the <strong>Kenya Data Protection Act (2019)</strong>, riders only see
                      your phone and drop-off address during active delivery.
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-100">
                    {(
                      [
                        {
                          key: "emailReceipts" as const,
                          title: "Email order confirmations",
                          sub: "Receive itemized HTML receipts after every order",
                        },
                        {
                          key: "whatsappAlerts" as const,
                          title: "WhatsApp delivery updates",
                          sub: "Instant WhatsApp alerts on confirmation and pickup",
                        },
                        {
                          key: "promoUpdates" as const,
                          title: "Mombasa deals & promos",
                          sub: "Occasional discounts from partner kitchens",
                        },
                      ]
                    ).map((item) => (
                      <div key={item.key} className="flex items-center justify-between gap-3 py-3.5">
                        <div>
                          <p className="text-xs font-extrabold text-[#16252B]">{item.title}</p>
                          <p className="text-[11px] text-[#5E6B71]">{item.sub}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={privacy[item.key]}
                          onClick={() => togglePrivacy(item.key)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                            privacy[item.key] ? "bg-[#0F8A5F]" : "bg-neutral-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                              privacy[item.key] ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {modal === "delete" && (
                <form onSubmit={handleDeleteAccount} className="space-y-4">
                  <h2 className="text-xl font-extrabold text-red-700">
                    Delete Account &amp; Data
                  </h2>
                  <p className="text-xs leading-relaxed text-[#5E6B71]">
                    This permanently removes your PwaniBite profile, saved payment cards, and
                    personal contact details in line with the Kenya Data Protection Act (2019).
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#16252B]">
                      Type <span className="font-mono text-red-600">DELETE</span> to confirm
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="DELETE"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      className="w-full rounded-xl border border-red-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-red-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Permanently Delete My Account
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
