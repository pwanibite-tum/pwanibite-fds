import {
  Bike,
  ChefHat,
  Receipt,
  ShoppingBag,
  Store,
  User as UserIcon,
} from "lucide-react";
import { useState } from "react";
import { PwaniBiteLogo } from "./components/GlovoIllustrations";
import AccountPage from "./pages/AccountPage";
import AuthPanel from "./pages/AuthPanel";
import CustomerPortal from "./pages/CustomerPortal";
import ProfilePage from "./pages/ProfilePage";
import RiderPortal from "./pages/RiderPortal";
import VendorPortal from "./pages/VendorPortal";
import { useAppStore } from "./store/useAppStore";
import { UserRole } from "./types";

export default function App() {
  const { user, cart, updateUser, logout } = useAppStore();
  const [adminTab, setAdminTab] = useState<"customer" | "vendor" | "rider">("customer");
  const [customerTab, setCustomerTab] = useState<"browse" | "orders">("browse");
  const [profileView, setProfileView] = useState<null | "profile" | "account">(null);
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
    setProfileView(null);
    setCustomerTab("browse");
    setSearchQuery("");
    if (user?.role === "admin") setAdminTab("customer");
  };

  const handleLogout = () => {
    setProfileView(null);
    logout();
  };

  const firstName = user?.full_name.split(" ")[0] || "Account";
  const showProfile = Boolean(user && profileView === "profile");
  const showAccount = Boolean(user && profileView === "account");
  const isSandHeader =
    showProfile || (!showAccount && activeView === "customer" && customerTab === "browse");

  return (
    <div className="min-h-screen bg-white text-[#16252B]">
      <header
        className={`sticky top-0 z-30 transition-colors ${
          isSandHeader
            ? "bg-[#FCE5D4]"
            : "border-b border-neutral-100 bg-white/95 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goHome}
            className="transition hover:opacity-90 focus:outline-none"
          >
            <PwaniBiteLogo size="md" />
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {user?.role === "admin" && !showProfile && !showAccount && (
              <nav
                aria-label="Workspace"
                className="flex items-center rounded-full bg-white/90 p-1 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setProfileView(null);
                    setAdminTab("customer");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "customer"
                      ? "bg-[#163844] text-white"
                      : "text-[#16252B] hover:text-[#C94026]"
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileView(null);
                    setAdminTab("vendor");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "vendor"
                      ? "bg-[#163844] text-white"
                      : "text-[#16252B] hover:text-[#C94026]"
                  }`}
                >
                  <ChefHat className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Kitchen</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileView(null);
                    setAdminTab("rider");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    adminTab === "rider"
                      ? "bg-[#163844] text-white"
                      : "text-[#16252B] hover:text-[#C94026]"
                  }`}
                >
                  <Bike className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Courier</span>
                </button>
              </nav>
            )}

            {activeView === "customer" && !showProfile && !showAccount && (
              <>
                {user && (
                  <button
                    type="button"
                    onClick={() =>
                      setCustomerTab(customerTab === "orders" ? "browse" : "orders")
                    }
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                      customerTab === "orders"
                        ? "bg-[#16252B] text-white"
                        : "bg-white text-[#16252B] shadow-xs hover:bg-neutral-50"
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5 text-[#C94026]" />
                    <span className="hidden sm:inline">Orders</span>
                  </button>
                )}

                {cartCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#163844] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#0F2933]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Basket</span>
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C94026] px-1.5 font-mono text-[11px] font-extrabold text-white">
                      {cartCount}
                    </span>
                  </button>
                )}
              </>
            )}

            {!user ? (
              <button
                type="button"
                onClick={() => openAuth("login", "customer")}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C94026] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#AD341D]"
              >
                <UserIcon className="h-4 w-4" />
                <span>Login</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setProfileView((v) => (v ? null : "profile"))}
                aria-label="Open profile"
                className={`inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-[#16252B] shadow-sm transition hover:bg-neutral-50 ${
                  showProfile || showAccount ? "ring-2 ring-[#16252B]/20" : "ring-1 ring-black/5"
                }`}
              >
                <UserIcon className="h-4 w-4 text-[#16252B]" />
                <span>{firstName}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {showAccount && user ? (
        <AccountPage
          user={user}
          onBack={() => setProfileView("profile")}
          onUpdateUser={updateUser}
          onLogout={handleLogout}
        />
      ) : showProfile && user ? (
        <ProfilePage
          user={user}
          onBack={() => setProfileView(null)}
          onOpenAccount={() => setProfileView("account")}
          onOpenOrders={() => {
            setProfileView(null);
            if (activeView === "customer") setCustomerTab("orders");
          }}
          onLogout={handleLogout}
        />
      ) : activeView === "customer" ? (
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
