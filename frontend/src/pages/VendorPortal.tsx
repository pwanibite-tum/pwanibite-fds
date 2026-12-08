import { BarChart3, ChefHat, PlusCircle, Upload } from "lucide-react";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { MenuItem, Order, OrderStatus, Restaurant, VendorAnalytics } from "../types";

export default function VendorPortal() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [analytics, setAnalytics] = useState<VendorAnalytics | null>(null);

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
      setMenu(menuRes.data.items);
      setOrders(ordersRes.data.orders);
      setAnalytics(statsRes.data);
    } catch {
      setStatusMsg("No vendor eatery profile found for this account yet.");
    }
  };

  useEffect(() => {
    void loadVendorData();
  }, []);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const res = await api.post<{ url: string }>("/uploads", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setImageUrl(res.data.url);
    setStatusMsg("Meal photo uploaded to Go backend.");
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
    setStatusMsg("Menu item added & Redis cache invalidated.");
    await loadVendorData();
  };

  const toggleStock = async (item: MenuItem) => {
    await api.patch(`/vendor/menu/${item.id}/stock`, { in_stock: !item.in_stock });
    await loadVendorData();
  };

  const advanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    const res = await api.patch<{ assigned_rider_id?: string }>(
      `/orders/${orderId}/status`,
      { status: nextStatus }
    );
    setStatusMsg(
      res.data.assigned_rider_id
        ? `Order marked ${nextStatus} — PostGIS auto-dispatched nearest rider!`
        : `Order updated to ${nextStatus}`
    );
    await loadVendorData();
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          {statusMsg}
        </div>
      )}

      {/* Analytics Row */}
      {analytics && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-500">Eatery</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{restaurant?.name}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-500">Total Valid Orders</p>
            <p className="mt-1 text-2xl font-bold text-teal-700">{analytics.total_orders}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-500">Gross Revenue</p>
            <p className="mt-1 text-2xl font-bold text-orange-600">
              KES {analytics.total_revenue_kes.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live Kitchen Order Queue */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
            <ChefHat className="h-5 w-5 text-teal-700" /> Kitchen Order Queue (FSM Enforced)
          </h2>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No incoming orders yet.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div key={o.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      #{o.id.slice(0, 8)} — {o.customer_name}
                    </span>
                    <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                      {o.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Total: KES {o.total_kes} &bull; {o.delivery_address}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.status === "PAID" && (
                      <button
                        type="button"
                        onClick={() => advanceOrder(o.id, "PREPARING")}
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Accept &amp; Start Preparing
                      </button>
                    )}
                    {o.status === "PREPARING" && (
                      <button
                        type="button"
                        onClick={() => advanceOrder(o.id, "READY")}
                        className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Mark Ready (Auto-Dispatch Nearest Rider)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Menu CRUD + Instant Stock Toggle */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900">
              <PlusCircle className="h-5 w-5 text-orange-500" /> Add Menu Item
            </h2>
            <form onSubmit={addMenuItem} className="grid gap-2 sm:grid-cols-2">
              <input
                required
                placeholder="Meal Name (e.g. Coconut Fish Curry)"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <input
                required
                placeholder="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                placeholder="Price (KES)"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Short Description"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 sm:col-span-2">
                <Upload className="h-4 w-4" />
                <span>{imageUrl ? "Photo uploaded!" : "Upload meal image (optional)"}</span>
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:col-span-2"
              >
                Save Menu Item
              </button>
            </form>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <BarChart3 className="h-4 w-4 text-teal-700" /> Live Stock Control (&lt; 2s Redis Sync)
            </h3>
            <div className="space-y-2">
              {menu.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{m.name}</p>
                    <p className="text-slate-500">KES {m.price_kes}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStock(m)}
                    className={`rounded-full px-3 py-1 font-bold ${
                      m.in_stock
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {m.in_stock ? "In Stock" : "Out of Stock"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
