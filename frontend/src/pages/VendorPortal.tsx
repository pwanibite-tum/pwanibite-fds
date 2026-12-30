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
  PLACED: "bg-neutral-100 text-neutral-700",
  PAID: "bg-[#E6F5F2] text-[#00A082]",
  PREPARING: "bg-[#FFF3D6] text-[#9A6700]",
  READY: "bg-sky-50 text-sky-700",
  IN_TRANSIT: "bg-[#FFC244] text-[#1D1D1D]",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-700",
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
      setStatusMsg("No partner kitchen profile found for this account yet.");
    }
  };

  useEffect(() => {
    void loadVendorData();
  }, []);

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
    setStatusMsg("Dish photo uploaded.");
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
    setStatusMsg("Dish added to your live menu.");
    await loadVendorData();
  };

  const toggleStock = async (item: MenuItem) => {
    await api.patch(`/vendor/menu/${item.id}/stock`, { in_stock: !item.in_stock });
    setStatusMsg(
      `${item.name} marked ${!item.in_stock ? "in stock" : "sold out"} on your menu.`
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
        ? `Order #${orderId.slice(0, 8).toUpperCase()} marked ${nextStatus} — a nearby rider has been assigned.`
        : `Order #${orderId.slice(0, 8).toUpperCase()} updated to ${nextStatus}.`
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#FFC244] p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#1D1D1D]">
            <ChefHat className="h-3.5 w-3.5 text-[#00A082]" />
            Partner Kitchen Portal
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1D1D1D] sm:text-3xl">
            {restaurant?.name || "Kitchen Operations"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadVendorData()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-[#1D1D1D] shadow-xs hover:bg-neutral-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#00A082]" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#00A082] px-5 text-xs font-extrabold text-white shadow-sm hover:bg-[#00846B]"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? "Close" : "Add Dish"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl bg-[#E6F5F2] px-4 py-3 text-xs font-bold text-[#00A082]">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between text-[#6E6E6E]">
            <span className="text-xs font-bold">Kitchen Status</span>
            <Store className="h-4 w-4 text-[#00A082]" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#00A082]" />
            <span className="text-lg font-extrabold text-[#1D1D1D]">Open &amp; Live</span>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between text-[#6E6E6E]">
            <span className="text-xs font-bold">Completed Orders</span>
            <Clock className="h-4 w-4 text-[#00A082]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#1D1D1D]">
            {analytics ? analytics.total_orders : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between text-[#6E6E6E]">
            <span className="text-xs font-bold">Gross Sales</span>
            <TrendingUp className="h-4 w-4 text-[#00A082]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#1D1D1D]">
            {analytics ? `KES ${analytics.total_revenue_kes.toLocaleString()}` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between text-[#6E6E6E]">
            <span className="text-xs font-bold">Dishes Available</span>
            <Package className="h-4 w-4 text-[#00A082]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#1D1D1D]">
            {inStockCount}
            <span className="text-sm font-normal text-[#6E6E6E]"> / {menu.length}</span>
          </p>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={addMenuItem}
          className="rounded-3xl border-2 border-[#00A082]/25 bg-[#F2FAF8] p-6"
        >
          <h2 className="text-base font-extrabold text-[#1D1D1D]">Add a New Dish</h2>
          <p className="mt-0.5 text-xs text-[#6E6E6E]">
            New dishes appear on your live customer menu right away.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-6">
            <input
              required
              placeholder="Dish Name (e.g. Coconut Fish Curry)"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#00A082] sm:col-span-3"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#00A082] sm:col-span-2"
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
              className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 font-mono text-xs outline-none focus:border-[#00A082] sm:col-span-1"
            />
            <input
              placeholder="Short description of ingredients and portion"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#00A082] sm:col-span-4"
            />
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#00A082] bg-white px-3 py-2.5 text-xs font-bold text-[#00A082] sm:col-span-2">
              <Upload className="h-3.5 w-3.5" />
              <span>{imageUrl ? "Photo Ready" : "Upload Photo"}</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-full border border-neutral-300 bg-white px-5 py-2 text-xs font-bold text-[#6E6E6E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#00A082] px-6 py-2 text-xs font-extrabold text-white hover:bg-[#00846B]"
            >
              Publish Dish
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Kitchen Orders */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#1D1D1D]">Incoming Orders</h2>
              <p className="text-xs text-[#6E6E6E]">
                Accept orders and mark them ready to call the nearest rider
              </p>
            </div>
            <div className="flex rounded-full bg-neutral-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => setQueueFilter("active")}
                className={`rounded-full px-3.5 py-1 font-bold ${
                  queueFilter === "active" ? "bg-white text-[#1D1D1D] shadow-xs" : "text-[#6E6E6E]"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter("all")}
                className={`rounded-full px-3.5 py-1 font-bold ${
                  queueFilter === "all" ? "bg-white text-[#1D1D1D] shadow-xs" : "text-[#6E6E6E]"
                }`}
              >
                All ({orders.length})
              </button>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="py-12 text-center">
              <ChefHat className="mx-auto h-9 w-9 text-neutral-300" />
              <p className="mt-3 text-sm font-bold text-[#1D1D1D]">No active orders right now</p>
              <p className="mt-1 text-xs text-[#6E6E6E]">
                Paid customer orders will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#1D1D1D]">
                        #{o.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="text-xs font-bold text-[#6E6E6E]">
                        {o.customer_name || "Customer"}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        STATUS_BADGE[o.status]
                      }`}
                    >
                      {o.status.replace("_", " ")}
                    </span>
                  </div>

                  {(o.items || []).length > 0 && (
                    <div className="mt-3 space-y-1 border-y border-neutral-200/70 py-2.5 text-xs">
                      {o.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span className="text-[#1D1D1D]">
                            <strong className="mr-1.5 text-[#00A082]">{it.quantity}×</strong>
                            {it.item_name}
                          </span>
                          <span className="font-mono text-[#6E6E6E]">
                            KES {(it.unit_price_kes * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#6E6E6E]">
                      <span className="font-mono font-extrabold text-[#1D1D1D]">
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
                          className="rounded-full bg-[#00A082] px-4 py-2 text-xs font-bold text-white hover:bg-[#00846B]"
                        >
                          Accept &amp; Prepare
                        </button>
                      )}
                      {o.status === "PREPARING" && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(o.id, "READY")}
                          className="rounded-full bg-[#FFC244] px-4 py-2 text-xs font-extrabold text-[#1D1D1D] hover:bg-[#F5B324]"
                        >
                          Mark Ready &amp; Call Rider
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Best Sellers & Live Stock Switches */}
        <div className="space-y-6 lg:col-span-5">
          {topItems.length > 0 && (
            <section className="rounded-3xl border border-neutral-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1D1D1D]">
                  <BarChart3 className="h-4 w-4 text-[#00A082]" />
                  Top Selling Dishes
                </h2>
                <span className="text-[11px] font-bold text-[#6E6E6E]">By Sales</span>
              </div>
              <div className="space-y-3">
                {topItems.slice(0, 4).map((t) => {
                  const pct = Math.max(8, Math.round((t.revenue_kes / maxRevenue) * 100));
                  return (
                    <div key={t.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1D1D1D]">{t.name}</span>
                        <span className="font-mono text-[11px] text-[#6E6E6E]">
                          {t.sold} sold · KES {t.revenue_kes.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className="h-full rounded-full bg-[#00A082]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-3xl border border-neutral-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-[#1D1D1D]">Live Menu Availability</h2>
                <p className="text-[11px] text-[#6E6E6E]">Changes appear to customers instantly</p>
              </div>
              <span className="font-mono text-xs font-bold text-[#6E6E6E]">{menu.length}</span>
            </div>

            <div className="divide-y divide-neutral-100">
              {menu.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={
                        resolveImageUrl(m.image_url) ||
                        "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=160&q=80"
                      }
                      alt={m.name}
                      className="h-11 w-11 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#1D1D1D]">{m.name}</p>
                      <p className="font-mono text-[11px] text-[#6E6E6E]">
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
                      m.in_stock ? "bg-[#00A082]" : "bg-neutral-300"
                    }`}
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
