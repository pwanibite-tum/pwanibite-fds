import {
  BarChart3,
  ChefHat,
  Clock,
  Package,
  Plus,
  RefreshCw,
  Store,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { api, resolveImageUrl, WS_BASE_URL } from "../api/client";
import { MenuItem, Order, OrderStatus, Restaurant, VendorAnalytics } from "../types";

const STATUS_BADGE: Record<OrderStatus, string> = {
  PLACED: "bg-stone-100 text-stone-700 ring-stone-200",
  PAID: "bg-[#EAF3F2] text-[#0D4A45] ring-[#CFE3E1]",
  PREPARING: "bg-amber-50 text-amber-800 ring-amber-200",
  READY: "bg-sky-50 text-sky-800 ring-sky-200",
  IN_TRANSIT: "bg-[#FDF1EE] text-[#C84B31] ring-[#F5CFC6]",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
};

export default function VendorPortal() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [analytics, setAnalytics] = useState<VendorAnalytics | null>(null);
  const [queueFilter, setQueueFilter] = useState<"active" | "all">("active");
  const [showAddForm, setShowAddForm] = useState(false);

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("Main Dishes");
  const [price, setPrice] = useState("300");
  const [desc, setDesc] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const loadVendorData = async () => {
    try {
      const restRes = await api.get<{ restaurant: Restaurant }>("/vendor/restaurant");
      setRestaurant(restRes.data.restaurant);
      const [menuRes, ordersRes, statsRes] = await Promise.all([
        api.get<{ items: MenuItem[] }>(`/restaurants/${restRes.data.restaurant.id}/menu`),
        api.get<{ orders: Order[] }>("/orders"),
        api.get<VendorAnalytics>("/vendor/analytics"),
      ]);
      setMenu(menuRes.data.items || []);
      setOrders(ordersRes.data.orders || []);
      setAnalytics(statsRes.data);
    } catch {
      setStatusMsg("No vendor eatery profile found for this account yet.");
    }
  };

  useEffect(() => {
    void loadVendorData();
  }, []);

  // Real-time kitchen queue synchronization
  useEffect(() => {
    if (!restaurant?.id) return;
    const ws = new WebSocket(`${WS_BASE_URL}?room=vendor:${restaurant.id}`);
    ws.onmessage = () => {
      void loadVendorData();
    };
    return () => ws.close();
  }, [restaurant?.id]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const res = await api.post<{ url: string }>("/uploads", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setImageUrl(res.data.url);
    setStatusMsg("Dish photo uploaded cleanly.");
  };

  const addMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/vendor/menu", {
      name: itemName,
      category,
      price_kes: Number(price),
      description: desc,
      image_url: imageUrl,
      in_stock: true,
    });
    setItemName("");
    setDesc("");
    setImageUrl("");
    setShowAddForm(false);
    setStatusMsg("Menu item published and Redis catalog cache invalidated.");
    await loadVendorData();
  };

  const toggleStock = async (item: MenuItem) => {
    await api.patch(`/vendor/menu/${item.id}/stock`, { in_stock: !item.in_stock });
    setStatusMsg(
      `${item.name} marked ${!item.in_stock ? "in stock" : "sold out"} (synced to customers).`
    );
    await loadVendorData();
  };

  const advanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    const res = await api.patch<{ assigned_rider_id?: string }>(
      `/orders/${orderId}/status`,
      { status: nextStatus }
    );
    setStatusMsg(
      res.data.assigned_rider_id
        ? `Order #${orderId.slice(0, 8).toUpperCase()} marked ${nextStatus} — PostGIS auto-dispatched nearest rider.`
        : `Order #${orderId.slice(0, 8).toUpperCase()} transitioned to ${nextStatus}.`
    );
    await loadVendorData();
  };

  const visibleOrders =
    queueFilter === "active"
      ? orders.filter((o) => ["PAID", "PREPARING", "READY", "IN_TRANSIT"].includes(o.status))
      : orders;

  const inStockCount = menu.filter((m) => m.in_stock).length;
  const topItems = analytics?.top_items || [];
  const maxRevenue = Math.max(...topItems.map((t) => t.revenue_kes), 1);

  return (
    <div className="space-y-6 pb-16">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0D4A45]">
            <ChefHat className="h-3.5 w-3.5" />
            Kitchen Display &amp; Inventory
          </div>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#141413]">
            {restaurant?.name || "Vendor Operations"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadVendorData()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E4DD] bg-white px-3 text-xs font-semibold text-[#57534E] transition hover:text-[#141413]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0D4A45] px-3.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? "Close Form" : "Add Dish"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-xl border border-[#CFE3E1] bg-[#EAF3F2] px-4 py-3 text-xs font-medium text-[#0B2F2C]">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg("")}
            className="text-[#0D4A45] hover:opacity-70"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top KPI Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A857E]">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
              Kitchen Status
            </span>
            <Store className="h-4 w-4 text-[#0D4A45]" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-lg font-extrabold text-[#141413]">Accepting Orders</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A857E]">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
              Valid Orders
            </span>
            <Clock className="h-4 w-4 text-[#0D4A45]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {analytics ? analytics.total_orders : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A857E]">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
              Gross Revenue
            </span>
            <TrendingUp className="h-4 w-4 text-[#C84B31]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {analytics ? `KES ${analytics.total_revenue_kes.toLocaleString()}` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E4DD] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A857E]">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
              Menu Availability
            </span>
            <Package className="h-4 w-4 text-[#0D4A45]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {inStockCount}
            <span className="text-sm font-normal text-[#8A857E]"> / {menu.length}</span>
          </p>
        </div>
      </div>

      {/* Collapsible Add Dish Panel */}
      {showAddForm && (
        <form
          onSubmit={addMenuItem}
          className="rounded-2xl border border-[#0D4A45]/30 bg-white p-5"
        >
          <h2 className="text-sm font-bold text-[#141413]">Publish New Menu Dish</h2>
          <p className="mt-0.5 text-xs text-[#8A857E]">
            Saves directly to PostgreSQL and evicts the Redis menu cache immediately.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-6">
            <input
              required
              placeholder="Dish Name (e.g. Coconut Fish Curry)"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="rounded-xl border border-[#D9D6CD] px-3 py-2 text-xs text-[#141413] outline-none focus:border-[#0D4A45] sm:col-span-3"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-[#D9D6CD] bg-white px-3 py-2 text-xs text-[#141413] outline-none focus:border-[#0D4A45] sm:col-span-2"
            >
              <option>Main Dishes</option>
              <option>Wraps</option>
              <option>Snacks</option>
              <option>Drinks</option>
            </select>
            <input
              required
              type="number"
              min="1"
              placeholder="KES"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="rounded-xl border border-[#D9D6CD] px-3 py-2 font-mono text-xs text-[#141413] outline-none focus:border-[#0D4A45] sm:col-span-1"
            />
            <input
              placeholder="Short description of ingredients & portion"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="rounded-xl border border-[#D9D6CD] px-3 py-2 text-xs text-[#141413] outline-none focus:border-[#0D4A45] sm:col-span-4"
            />
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CFCBC1] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#57534E] hover:border-[#0D4A45] sm:col-span-2">
              <Upload className="h-3.5 w-3.5 text-[#0D4A45]" />
              <span>{imageUrl ? "Photo Ready" : "Upload Photo"}</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[#E6E4DD] px-4 py-2 text-xs font-semibold text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0D4A45] px-5 py-2 text-xs font-semibold text-white hover:bg-[#093834]"
            >
              Publish Dish
            </button>
          </div>
        </form>
      )}

      {/* Main Split Operations Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Kitchen Display Queue */}
        <section className="rounded-2xl border border-[#E6E4DD] bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3.5">
            <div>
              <h2 className="text-base font-bold text-[#141413]">Live Kitchen Queue</h2>
              <p className="text-xs text-[#8A857E]">
                Strict FSM transitions with PostGIS auto-dispatch on Ready
              </p>
            </div>
            <div className="flex rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setQueueFilter("active")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  queueFilter === "active"
                    ? "bg-white text-[#141413] shadow-sm"
                    : "text-[#8A857E]"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter("all")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  queueFilter === "all"
                    ? "bg-white text-[#141413] shadow-sm"
                    : "text-[#8A857E]"
                }`}
              >
                All ({orders.length})
              </button>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="py-12 text-center">
              <ChefHat className="mx-auto h-8 w-8 text-[#CFCBC1]" />
              <p className="mt-2.5 text-sm font-semibold text-[#141413]">Kitchen queue is clear</p>
              <p className="mt-0.5 text-xs text-[#8A857E]">
                Confirmed M-Pesa and Card orders will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F6]/60 p-4 transition hover:border-[#CFCBC1]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#141413]">
                        #{o.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-xs font-semibold text-[#57534E]">
                        {o.customer_name || "Customer"}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ring-1 ${
                        STATUS_BADGE[o.status]
                      }`}
                    >
                      {o.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* Ticket Line Items */}
                  {(o.items || []).length > 0 && (
                    <div className="mt-3 space-y-1 border-y border-[#EFECE6] py-2.5 text-xs">
                      {o.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span className="text-[#141413]">
                            <span className="mr-1.5 font-mono font-bold text-[#0D4A45]">
                              {it.quantity}×
                            </span>
                            {it.item_name}
                          </span>
                          <span className="font-mono tabular-nums text-[#57534E]">
                            KES {(it.unit_price_kes * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#57534E]">
                      <span className="font-mono font-bold tabular-nums text-[#141413]">
                        KES {o.total_kes.toLocaleString()}
                      </span>
                      {" · "}
                      <span>{o.delivery_address}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {o.status === "PAID" && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(o.id, "PREPARING")}
                          className="rounded-lg bg-[#0D4A45] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
                        >
                          Accept &amp; Prepare
                        </button>
                      )}
                      {o.status === "PREPARING" && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(o.id, "READY")}
                          className="rounded-lg bg-[#C84B31] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#AD3C25]"
                        >
                          Mark Ready &amp; Dispatch Rider
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Top Sellers & Instant Stock Control */}
        <div className="space-y-6 lg:col-span-5">
          {topItems.length > 0 && (
            <section className="rounded-2xl border border-[#E6E4DD] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#141413]">
                  <BarChart3 className="h-4 w-4 text-[#0D4A45]" />
                  Top Performing Dishes
                </h2>
                <span className="font-mono text-[10px] uppercase text-[#8A857E]">SQL Ledger</span>
              </div>
              <div className="space-y-3">
                {topItems.slice(0, 4).map((t) => {
                  const pct = Math.max(8, Math.round((t.revenue_kes / maxRevenue) * 100));
                  return (
                    <div key={t.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#141413]">{t.name}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                          {t.sold} sold · KES {t.revenue_kes.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                        <div
                          className="h-full rounded-full bg-[#0D4A45]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#E6E4DD] bg-white p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFECE6] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#141413]">Live Menu Inventory</h2>
                <p className="text-[11px] text-[#8A857E]">Sub-2s Redis cache invalidation</p>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                {menu.length} items
              </span>
            </div>

            <div className="divide-y divide-[#EFECE6]">
              {menu.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={
                        resolveImageUrl(m.image_url) ||
                        "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=160&q=80"
                      }
                      alt={m.name}
                      className="h-10 w-10 shrink-0 rounded-lg border border-[#EFECE6] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#141413]">{m.name}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#8A857E]">
                        KES {m.price_kes.toLocaleString()} · {m.category}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={m.in_stock}
                    onClick={() => void toggleStock(m)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      m.in_stock ? "bg-[#0D4A45]" : "bg-[#D9D6CD]"
                    }`}
                    title={m.in_stock ? "Mark out of stock" : "Mark in stock"}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                        m.in_stock ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
