import {
  Bike,
  ChefHat,
  LogOut,
  Receipt,
  ShoppingBag,
  Store,
  User as UserIcon,
} from "lucide-react";
import { useState } from "react";
import { PwaniBiteLogo } from "./components/GlovoIllustrations";
import AuthPanel from "./pages/AuthPanel";
import CustomerPortal from "./pages/CustomerPortal";
import RiderPortal from "./pages/RiderPortal";
import VendorPortal from "./pages/VendorPortal";
import { useAppStore } from "./store/useAppStore";
import { UserRole } from "./types";

export default function App() {
  const { user, cart, logout } = useAppStore();
  const [adminTab, setAdminTab] = useState<"customer" | "vendor" | "rider">("customer");
  const [customerTab, setCustomerTab] = useState<"browse" | "orders">("browse");
  const [cartOpen, setCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: "login" | "register";
    role: UserRole;
  }>({ open: false, mode: "login", role: "customer" });

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  const activeView = !user
    ? "customer"
    : user.role === "admin"
    ? adminTab
    : user.role === "vendor"
    ? "vendor"
    : user.role === "rider"
    ? "rider"
    : "customer";

  const openAuth = (mode: "login" | "register" = "login", role: UserRole = "customer") => {
    setAuthModal({ open: true, mode, role });
  };

  const goHome = () => {
    setCustomerTab("browse");
    setSearchQuery("");
    if (user?.role === "admin") setAdminTab("customer");
  };

  const firstName = user?.full_name.split(" ")[0] || "Account";
  const isStorefrontHome = activeView === "customer" && customerTab === "browse";

  return (
    <div className="min-h-screen bg-white text-[#1D1D1D]">
      {/* Glovo Signature Header */}
      <header
        className={`sticky top-0 z-30 transition-colors ${
          isStorefrontHome
            ? "bg-[#FFC244]"
            : "border-b border-neutral-200 bg-white/95 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goHome}
            className="focus:outline-none transition hover:opacity-90"
          >
            <PwaniBiteLogo size="md" />
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Admin Workspace Switcher */}
            {user?.role === "admin" && (
              <nav
                aria-label="Workspace"
                className="flex items-center rounded-full bg-white/90 p-1 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setAdminTab("customer")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "customer"
                      ? "bg-[#00A082] text-white"
                      : "text-[#1D1D1D] hover:text-[#00A082]"
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab("vendor")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "vendor"
                      ? "bg-[#00A082] text-white"
                      : "text-[#1D1D1D] hover:text-[#00A082]"
                  }`}
                >
                  <ChefHat className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Kitchen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab("rider")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "rider"
                      ? "bg-[#00A082] text-white"
                      : "text-[#1D1D1D] hover:text-[#00A082]"
                  }`}
                >
                  <Bike className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Courier</span>
                </button>
              </nav>
            )}

            {/* Customer Controls */}
            {activeView === "customer" && (
              <>
                {user && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomerTab(customerTab === "orders" ? "browse" : "orders")
                    }
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                      customerTab === "orders"
                        ? "bg-[#1D1D1D] text-white"
                        : "bg-white text-[#1D1D1D] shadow-xs hover:bg-neutral-50"
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5 text-[#00A082]" />
                    <span className="hidden sm:inline">Orders</span>
                  </button>
                )}

                {cartCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#00A082] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#00846B]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Basket</span>
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFC244] px-1.5 font-mono text-[11px] font-extrabold text-[#1D1D1D]">
                      {cartCount}
                    </span>
                  </button>
                )}
              </>
            )}

            {/* Glovo Login / Account Pill */}
            {!user ? (
              <button
                type="button"
                onClick={() => openAuth("login", "customer")}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#00A082] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#00846B]"
              >
                <UserIcon className="h-4 w-4" />
                <span>Login</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <div className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-[#1D1D1D] shadow-xs ring-1 ring-black/5">
                  <UserIcon className="h-4 w-4 text-[#00A082]" />
                  <span>{firstName}</span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-[#1D1D1D] shadow-xs ring-1 ring-black/5 transition hover:bg-white hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {activeView === "customer" ? (
        <CustomerPortal
          activeTab={customerTab}
          onSwitchTab={setCustomerTab}
          cartOpen={cartOpen}
          setCartOpen={setCartOpen}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAuth={openAuth}
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
          {activeView === "vendor" && <VendorPortal />}
          {activeView === "rider" && <RiderPortal />}
        </main>
      )}

      {/* Glovo Welcome Auth Modal */}
      {authModal.open && (
        <AuthPanel
          isModal
          initialMode={authModal.mode}
          initialRole={authModal.role}
          onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        />
      )}
    </div>
  );
}
