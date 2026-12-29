import {
  Bike,
  ChefHat,
  LogOut,
  MapPin,
  Receipt,
  ShoppingBag,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { useState } from "react";
import AuthPanel from "./pages/AuthPanel";
import CustomerPortal from "./pages/CustomerPortal";
import RiderPortal from "./pages/RiderPortal";
import VendorPortal from "./pages/VendorPortal";
import { useAppStore } from "./store/useAppStore";

export default function App() {
  const { user, cart, logout } = useAppStore();
  const [adminTab, setAdminTab] = useState<"customer" | "vendor" | "rider">("customer");
  const [customerTab, setCustomerTab] = useState<"browse" | "orders">("browse");
  const [cartOpen, setCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartSubtotal = cart.reduce((sum, c) => sum + c.item.price_kes * c.quantity, 0);

  if (!user) {
    return <AuthPanel />;
  }

  const activeView =
    user.role === "admin"
      ? adminTab
      : user.role === "vendor"
      ? "vendor"
      : user.role === "rider"
      ? "rider"
      : "customer";

  const goHome = () => {
    setCustomerTab("browse");
    setSearchQuery("");
    if (user.role === "admin") setAdminTab("customer");
  };

  const initials = user.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#141413]">
      <header className="sticky top-0 z-30 border-b border-[#E6E4DD] bg-[#F6F5F1]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand & Location Context */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={goHome}
              className="group flex items-center gap-2.5 text-left focus:outline-none"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D4A45] text-white transition group-hover:bg-[#093834]">
                <UtensilsCrossed className="h-4 w-4 stroke-[2]" />
              </div>
              <div className="leading-none">
                <span className="block text-[17px] font-extrabold tracking-tight text-[#141413]">
                  PwaniBite
                </span>
                <span className="hidden text-[10px] font-medium tracking-wide text-[#8A857E] sm:block">
                  MOMBASA DELIVERY
                </span>
              </div>
            </button>

            <div className="hidden h-5 w-px bg-[#DFDDD5] md:block" />

            <div className="hidden items-center gap-1.5 text-xs font-medium text-[#57534E] md:flex">
              <MapPin className="h-3.5 w-3.5 text-[#C84B31]" />
              <span>Tudor, Mombasa Island</span>
            </div>
          </div>

          {/* Right Navigation & Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {user.role === "admin" && (
              <nav
                aria-label="Workspace Switcher"
                className="flex items-center rounded-xl border border-[#E6E4DD] bg-white p-1"
              >
                <button
                  type="button"
                  onClick={() => setAdminTab("customer")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    adminTab === "customer"
                      ? "bg-[#0D4A45] text-white"
                      : "text-[#57534E] hover:text-[#141413]"
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab("vendor")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    adminTab === "vendor"
                      ? "bg-[#0D4A45] text-white"
                      : "text-[#57534E] hover:text-[#141413]"
                  }`}
                >
                  <ChefHat className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Kitchen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab("rider")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    adminTab === "rider"
                      ? "bg-[#0D4A45] text-white"
                      : "text-[#57534E] hover:text-[#141413]"
                  }`}
                >
                  <Bike className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dispatch</span>
                </button>
              </nav>
            )}

            {activeView === "customer" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCustomerTab(customerTab === "orders" ? "browse" : "orders")
                  }
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    customerTab === "orders"
                      ? "border-[#0D4A45] bg-[#0D4A45] text-white"
                      : "border-[#E6E4DD] bg-white text-[#141413] hover:border-[#CFCBC1]"
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Orders</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#141413] px-3.5 text-xs font-semibold text-white transition hover:bg-[#292826]"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-[#F6F5F1]" />
                  <span className="hidden sm:inline">Basket</span>
                  {cartCount > 0 && (
                    <span className="flex items-center gap-1.5 border-l border-white/20 pl-2 font-mono text-[11px] tabular-nums">
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-md bg-[#C84B31] px-1 text-[10px] font-bold text-white">
                        {cartCount}
                      </span>
                      <span className="hidden md:inline text-stone-200">
                        KES {cartSubtotal.toLocaleString()}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            )}

            <div className="hidden h-5 w-px bg-[#DFDDD5] sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D9D6CD] bg-white text-[11px] font-bold text-[#0D4A45]">
                {initials || "PB"}
              </div>
              <div className="hidden text-left leading-tight lg:block">
                <p className="text-xs font-semibold text-[#141413]">{user.full_name}</p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#8A857E]">
                  {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#57534E] transition hover:border-[#E6E4DD] hover:bg-white hover:text-[#141413]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {activeView === "customer" && (
          <CustomerPortal
            activeTab={customerTab}
            onSwitchTab={setCustomerTab}
            cartOpen={cartOpen}
            setCartOpen={setCartOpen}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
          />
        )}
        {activeView === "vendor" && <VendorPortal />}
        {activeView === "rider" && <RiderPortal />}
      </main>
    </div>
  );
}
