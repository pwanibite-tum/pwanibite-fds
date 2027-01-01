import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Gift,
  Headphones,
  HelpCircle,
  Languages,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Tag,
  User as UserIcon,
  X,
} from "lucide-react";
import { FormEvent, useState } from "react";
import { User } from "../types";

interface ProfilePageProps {
  user: User;
  onOpenOrders: () => void;
  onOpenAccount: () => void;
  onBack: () => void;
  onLogout: () => void;
}

type ActiveModal =
  | null
  | "account"
  | "help"
  | "share"
  | "prime"
  | "promo"
  | "language"
  | "faq";

const FAQS = [
  {
    q: "How do M-Pesa payments work on PwaniBite?",
    a: "Enter your Safaricom number at checkout and tap Pay. A payment prompt appears directly on your phone — once you enter your PIN, your order goes straight to the kitchen and a receipt is emailed to you.",
  },
  {
    q: "How long does delivery take in Mombasa?",
    a: "Most orders around Tudor, TUM Main Campus, and Mombasa Island arrive in 15 to 25 minutes once the kitchen confirms your meal.",
  },
  {
    q: "How can I track my rider?",
    a: "Open Orders from your profile or top bar to view each stage of preparation and follow your rider moving live on the map.",
  },
  {
    q: "Is my phone number and address kept private?",
    a: "Yes. Under the Kenya Data Protection Act (2019), your phone number and delivery details are automatically hidden from riders as soon as your meal is delivered.",
  },
];

function OrdersBagIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" aria-hidden="true">
      <path
        d="M22 20v-4a10 10 0 0 1 20 0v4"
        stroke="#16252B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M15 20h34l4 33a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3l4-33Z"
        fill="#F9C6A8"
        stroke="#16252B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M44 20l4 36" stroke="#DF9E7B" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M32 30c-3.8 0-6.8 3-6.8 6.8 0 4.8 6.8 10.7 6.8 10.7s6.8-5.9 6.8-10.7C38.8 33 35.8 30 32 30Z"
        fill="#C94026"
        stroke="#16252B"
        strokeWidth="1.8"
      />
      <circle cx="32" cy="36.5" r="2.4" fill="#F9C6A8" />
    </svg>
  );
}

function AccountCardIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" aria-hidden="true">
      <g transform="rotate(-8 32 34)">
        <rect
          x="10"
          y="18"
          width="44"
          height="30"
          rx="6"
          fill="#163844"
          stroke="#16252B"
          strokeWidth="2.4"
        />
        <rect x="10" y="25" width="44" height="6" fill="#0F2933" />
        <rect
          x="16"
          y="36"
          width="22"
          height="4.5"
          rx="2.25"
          fill="#FFFFFF"
        />
        <circle cx="45" cy="38.5" r="3.2" fill="#F9C6A8" />
      </g>
    </svg>
  );
}

export default function ProfilePage({
  user,
  onOpenOrders,
  onOpenAccount,
  onBack,
  onLogout,
}: ProfilePageProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [copied, setCopied] = useState(false);
  const [primeActive, setPrimeActive] = useState(
    () => localStorage.getItem("pb_prime") === "1"
  );
  const [language, setLanguage] = useState<"English" | "Kiswahili">(
    () => (localStorage.getItem("pb_lang") as "English" | "Kiswahili") || "English"
  );
  const [promoInput, setPromoInput] = useState("");
  const [promoFeedback, setPromoFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const firstName = user.full_name.trim().split(" ")[0] || "Account";
  const initial = firstName[0]?.toUpperCase() || "P";
  const referralCode = `PWANI-${firstName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}25`;

  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-KE", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Active Member";

  const handleCopyReferral = () => {
    void navigator.clipboard?.writeText(referralCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyPromo = (e: FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    if (["PWANI50", "MOMBASA100", "TUMFREE"].includes(code)) {
      setPromoFeedback({
        type: "ok",
        text: `Promo code ${code} saved! Your discount will apply on your next eligible order.`,
      });
      setPromoInput("");
    } else {
      setPromoFeedback({
        type: "err",
        text: "That promo code is not valid or has expired. Try MOMBASA100 or TUMFREE.",
      });
    }
  };

  const handleSelectLanguage = (lang: "English" | "Kiswahili") => {
    setLanguage(lang);
    localStorage.setItem("pb_lang", lang);
  };

  const handleTogglePrime = () => {
    const next = !primeActive;
    setPrimeActive(next);
    localStorage.setItem("pb_prime", next ? "1" : "0");
  };

  const menuRows = [
    {
      id: "share" as const,
      label: "Share and earn",
      icon: Gift,
      badge: "KES 150",
    },
    {
      id: "prime" as const,
      label: "PwaniBite Prime",
      icon: Award,
      badge: primeActive ? "Active" : undefined,
    },
    {
      id: "promo" as const,
      label: "Promo codes",
      icon: Tag,
    },
    {
      id: "language" as const,
      label: "Language",
      icon: Languages,
      meta: language,
    },
    {
      id: "faq" as const,
      label: "FAQ",
      icon: HelpCircle,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FCE5D4] px-4 pb-16 pt-4 sm:px-6">
      <div className="mx-auto max-w-[540px]">
        {/* Top Row: Back & Floating Green Help Pill */}
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3.5 py-2 text-xs font-extrabold text-[#16252B] transition hover:bg-black/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal("help")}
            className="inline-flex items-center gap-2 rounded-full bg-[#163844] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0F2933]"
          >
            <Headphones className="h-4 w-4" />
            <span>Help</span>
          </button>
        </div>

        {/* User Avatar + Name */}
        <div className="mt-4 flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#CBE3E8] text-xl font-extrabold text-[#16252B] shadow-sm">
            {initial}
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#16252B] sm:text-4xl">
              {firstName}
            </h1>
            <p className="text-xs font-bold capitalize text-[#16252B]/70">{user.role} account</p>
          </div>
        </div>

        {/* Section Heading */}
        <h2 className="mt-7 text-xl font-extrabold tracking-tight text-[#16252B]">Profile</h2>

        {/* Primary Two-Card Row: Orders & Account */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={onOpenOrders}
            className="group flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-7 shadow-md transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none"
          >
            <div className="transition duration-200 group-hover:scale-105">
              <OrdersBagIcon />
            </div>
            <span className="mt-3 text-base font-extrabold text-[#16252B]">Orders</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="group flex flex-col items-center justify-center rounded-2xl bg-white px-4 py-7 shadow-md transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none"
          >
            <div className="transition duration-200 group-hover:scale-105">
              <AccountCardIcon />
            </div>
            <span className="mt-3 text-base font-extrabold text-[#16252B]">Account</span>
          </button>
        </div>

        {/* Stacked Settings & Actions Card */}
        <div className="mt-5 overflow-hidden rounded-2xl bg-white shadow-md">
          <div className="divide-y divide-neutral-100">
            {menuRows.map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => {
                    setPromoFeedback(null);
                    setActiveModal(row.id);
                  }}
                  className="group flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-neutral-50"
                >
                  <div className="flex items-center gap-3.5">
                    <Icon className="h-5 w-5 text-[#16252B]" />
                    <span className="text-[15px] font-medium text-[#16252B] group-hover:underline group-hover:underline-offset-4">
                      {row.label}
                    </span>
                    {row.badge && (
                      <span className="rounded-full bg-[#FCEAE0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#C94026]">
                        {row.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {row.meta && (
                      <span className="text-xs font-semibold text-[#5E6B71]">{row.meta}</span>
                    )}
                    <ChevronRight className="h-5 w-5 text-[#16252B]" />
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="group flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-red-50/70"
            >
              <div className="flex items-center gap-3.5">
                <LogOut className="h-5 w-5 text-[#16252B] transition group-hover:text-red-600" />
                <span className="text-[15px] font-medium text-[#16252B] transition group-hover:text-red-600">
                  Log out
                </span>
              </div>
              <ChevronRight className="h-5 w-5 text-[#16252B] transition group-hover:text-red-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Profile Detail Modals */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-[#16252B]/55 backdrop-blur-sm"
          onClick={() => setActiveModal(null)}
        >
          <div className="flex min-h-full justify-center p-4 sm:py-10">
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-7"
            >
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-[#16252B] hover:bg-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>

              {activeModal === "account" && (
                <div>
                  <h3 className="text-xl font-extrabold text-[#16252B]">Account Details</h3>
                  <p className="mt-1 text-xs text-[#5E6B71]">
                    Your personal details stored on PwaniBite
                  </p>
                  <div className="mt-5 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
                    <div className="flex items-center gap-3 px-4 py-3.5">
                      <UserIcon className="h-4 w-4 text-[#C94026]" />
                      <div>
                        <p className="text-[11px] font-bold text-[#5E6B71]">Full name</p>
                        <p className="text-sm font-bold text-[#16252B]">{user.full_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 px-4 py-3.5">
                      <Mail className="h-4 w-4 text-[#C94026]" />
                      <div>
                        <p className="text-[11px] font-bold text-[#5E6B71]">Email address</p>
                        <p className="text-sm font-bold text-[#16252B]">{user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 px-4 py-3.5">
                      <Phone className="h-4 w-4 text-[#C94026]" />
                      <div>
                        <p className="text-[11px] font-bold text-[#5E6B71]">M-Pesa phone</p>
                        <p className="font-mono text-sm font-bold text-[#16252B]">
                          {user.phone || "Not provided"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 px-4 py-3.5">
                      <Calendar className="h-4 w-4 text-[#C94026]" />
                      <div>
                        <p className="text-[11px] font-bold text-[#5E6B71]">Member since</p>
                        <p className="text-sm font-bold text-[#16252B]">{memberSince}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-start gap-2 rounded-2xl bg-[#FFF5F0] p-3.5 text-xs text-[#16252B]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C94026]" />
                    <span>
                      Protected under the <strong>Kenya Data Protection Act (2019)</strong>. Delivery
                      details are hidden from couriers once completed.
                    </span>
                  </div>
                </div>
              )}

              {activeModal === "help" && (
                <div>
                  <h3 className="text-xl font-extrabold text-[#16252B]">Mombasa Support Desk</h3>
                  <p className="mt-1 text-xs text-[#5E6B71]">
                    Need help with an order, M-Pesa receipt, or delivery?
                  </p>
                  <div className="mt-5 space-y-3">
                    <div className="rounded-2xl bg-[#FFF5F0] p-4">
                      <p className="text-xs font-extrabold text-[#16252B]">Order issue?</p>
                      <p className="mt-1 text-xs text-[#5E6B71]">
                        Open any order in your Orders screen and tap <strong>Help</strong> to log a
                        direct ticket with our dispatch desk.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal(null);
                          onOpenOrders();
                        }}
                        className="mt-3 rounded-full bg-[#C94026] px-4 py-2 text-xs font-bold text-white hover:bg-[#AD341D]"
                      >
                        Go to My Orders
                      </button>
                    </div>
                    <div className="rounded-2xl border border-neutral-200 p-4 text-xs text-[#16252B]">
                      <p className="font-extrabold">Support Hours</p>
                      <p className="mt-1 text-[#5E6B71]">Daily, 7:00 AM – 11:00 PM EAT (Mombasa)</p>
                      <p className="mt-2 font-mono font-bold text-[#C94026]">
                        support@pwanibite.co.ke
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeModal === "share" && (
                <div className="text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FCEAE0] text-[#16252B]">
                    <Gift className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 text-xl font-extrabold text-[#16252B]">Share and earn</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5E6B71]">
                    Invite friends around Tudor and Mombasa Island. They get{" "}
                    <strong className="text-[#16252B]">KES 150 off</strong> their first meal, and
                    you earn KES 150 credit once they order.
                  </p>
                  <div className="mt-5 flex items-center justify-between rounded-2xl border border-dashed border-[#C94026] bg-[#FFF5F0] px-4 py-3">
                    <span className="font-mono text-sm font-extrabold tracking-wider text-[#16252B]">
                      {referralCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyReferral}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#C94026] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#AD341D]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              )}

              {activeModal === "prime" && (
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEAE0] px-3 py-1 text-xs font-extrabold text-[#16252B]">
                    <Award className="h-3.5 w-3.5 text-[#C94026]" />
                    PwaniBite Prime
                  </span>
                  <h3 className="mt-3 text-2xl font-extrabold text-[#16252B]">
                    Unlimited free deliveries in Mombasa
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-xs text-[#16252B]">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#C94026]" />
                      <span>Zero delivery fees on orders above KES 400</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#C94026]" />
                      <span>Priority rider matching during lunch & dinner rush</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#C94026]" />
                      <span>Exclusive student deals around TUM & Tudor</span>
                    </li>
                  </ul>
                  <button
                    type="button"
                    onClick={handleTogglePrime}
                    className={`mt-6 w-full rounded-full py-3 text-sm font-extrabold transition ${
                      primeActive
                        ? "border border-neutral-300 bg-white text-[#16252B] hover:bg-neutral-50"
                        : "bg-[#C94026] text-white hover:bg-[#AD341D]"
                    }`}
                  >
                    {primeActive ? "Prime Active · Cancel Preview" : "Try Free for 30 Days"}
                  </button>
                </div>
              )}

              {activeModal === "promo" && (
                <div>
                  <h3 className="text-xl font-extrabold text-[#16252B]">Promo codes</h3>
                  <p className="mt-1 text-xs text-[#5E6B71]">
                    Enter a PwaniBite voucher code (try <strong className="text-[#16252B]">MOMBASA100</strong> or{" "}
                    <strong className="text-[#16252B]">TUMFREE</strong>).
                  </p>
                  <form onSubmit={handleApplyPromo} className="mt-4 flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Enter promo code"
                      className="flex-1 rounded-full border border-neutral-300 px-4 py-2.5 text-xs font-bold uppercase outline-none focus:border-[#C94026]"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#C94026] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#AD341D]"
                    >
                      Apply
                    </button>
                  </form>
                  {promoFeedback && (
                    <p
                      className={`mt-3 rounded-2xl px-4 py-3 text-xs font-bold ${
                        promoFeedback.type === "ok"
                          ? "bg-[#FCEAE0] text-[#C94026]"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {promoFeedback.text}
                    </p>
                  )}
                </div>
              )}

              {activeModal === "language" && (
                <div>
                  <h3 className="text-xl font-extrabold text-[#16252B]">Language</h3>
                  <p className="mt-1 text-xs text-[#5E6B71]">Choose your preferred display language</p>
                  <div className="mt-4 space-y-2">
                    {(["English", "Kiswahili"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => handleSelectLanguage(lang)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-bold transition ${
                          language === lang
                            ? "border-[#C94026] bg-[#FFF5F0] text-[#C94026]"
                            : "border-neutral-200 text-[#16252B] hover:bg-neutral-50"
                        }`}
                      >
                        <span>{lang === "English" ? "English (Kenya)" : "Kiswahili"}</span>
                        {language === lang && <Check className="h-4 w-4" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeModal === "faq" && (
                <div>
                  <h3 className="text-xl font-extrabold text-[#16252B]">
                    Frequently Asked Questions
                  </h3>
                  <div className="mt-4 divide-y divide-neutral-100">
                    {FAQS.map((item, idx) => {
                      const open = openFaq === idx;
                      return (
                        <div key={item.q} className="py-3">
                          <button
                            type="button"
                            onClick={() => setOpenFaq(open ? null : idx)}
                            className="flex w-full items-center justify-between gap-3 text-left text-xs font-extrabold text-[#16252B]"
                          >
                            <span>{item.q}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 transition ${open ? "rotate-180" : ""}`}
                            />
                          </button>
                          {open && (
                            <p className="mt-2 text-xs leading-relaxed text-[#5E6B71]">{item.a}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
