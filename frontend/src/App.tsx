import {
  Bike,
  ChefHat,
  LogOut,
  ReceiptText,
  ShoppingBag,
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

  const activeView = !user
    ? "auth"
    : user.role === "admin"
    ? adminTab
    : user.role === "vendor"
    ? "vendor"
    : user.role === "rider"
    ? "rider"
    : "customer";

  const goHome = () => {
    setCustomerTab("browse");
    setSearchQuery("");
    if (user?.role === "admin") setAdminTab("customer");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          {/* Clean Clickable PwaniBite Brand Only */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2.5 text-left transition hover:opacity-85"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              PwaniBite
            </span>
          </button>

          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Role switcher for Admin */}
              {user.role === "admin" && (
                <div className="hidden gap-1 rounded-full bg-slate-100 p-1 sm:flex">
                  <button
                    type="button"
                    onClick={() => setAdminTab("customer")}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      adminTab === "customer"
                        ? "bg-white text-teal-700 shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    Food
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab("vendor")}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      adminTab === "vendor" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    <ChefHat className="h-3.5 w-3.5" /> Kitchen
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab("rider")}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      adminTab === "rider" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    <Bike className="h-3.5 w-3.5" /> Rider
                  </button>
                </div>
              )}

              {/* Interactive Orders & Basket Icons for Customer View */}
              {activeView === "customer" && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomerTab(customerTab === "orders" ? "browse" : "orders")
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      customerTab === "orders"
                        ? "bg-teal-700 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <ReceiptText className="h-4 w-4" />
                    <span className="hidden sm:inline">Orders</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCartOpen(true)}
                    className="relative inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span className="hidden sm:inline">Basket</span>
                    {cartCount > 0 && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-orange-600">
                        {cartCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              <div className="hidden border-l border-slate-200 pl-3 text-right md:block">
                <p className="text-xs font-bold text-slate-800">{user.full_name}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                  {user.role}
                </p>
              </div>

              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeView === "auth" && <AuthPanel />}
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
