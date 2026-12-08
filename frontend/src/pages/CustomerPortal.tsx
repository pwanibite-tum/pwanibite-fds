import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Flame,
  LifeBuoy,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Smartphone,
  Star,
  Utensils,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, resolveImageUrl, WS_BASE_URL } from "../api/client";
import LiveTrackingMap from "../components/LiveTrackingMap";
import { useAppStore } from "../store/useAppStore";
import { MenuItem, Order, Restaurant } from "../types";

interface CustomerPortalProps {
  activeTab: "browse" | "orders";
  onSwitchTab: (tab: "browse" | "orders") => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

interface PendingPaymentSession {
  orderId: string;
  checkoutRequestId: string;
  phone: string;
  amount: number;
  simulated: boolean;
  status: "WAITING" | "PAID" | "FAILED";
  message: string;
  receipt?: string;
}

const ORDER_STEPS = [
  { key: "PAID", label: "Confirmed" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "IN_TRANSIT", label: "On the Way" },
  { key: "DELIVERED", label: "Delivered" },
];

const CATEGORIES = [
  { id: "All", label: "All Food", icon: Utensils },
  { id: "Main Dishes", label: "Main Dishes", icon: Flame },
  { id: "Wraps", label: "Wraps & Grill", icon: Utensils },
  { id: "Snacks", label: "Coastal Snacks", icon: Star },
  { id: "Drinks", label: "Fresh Drinks", icon: Coffee },
];

export default function CustomerPortal({
  activeTab,
  onSwitchTab,
  cartOpen,
  setCartOpen,
  searchQuery,
  setSearchQuery,
}: CustomerPortalProps) {
  const { user, cart, cartRestaurantId, addToCart, updateQty, clearCart } = useAppStore();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [orders, setOrders] = useState<Order[]>([]);
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);
  const [riderCoords, setRiderCoords] = useState<[number, number] | null>(null);

  const [payMethod, setPayMethod] = useState<"mpesa" | "card">("mpesa");
  const [phone, setPhone] = useState(user?.phone || "");
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [address, setAddress] = useState("TUM Main Gate, Tudor, Mombasa");
  const [submitting, setSubmitting] = useState(false);
  const [cartError, setCartError] = useState("");
  const [paymentModal, setPaymentModal] = useState<PendingPaymentSession | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [ratingVal, setRatingVal] = useState(5);
  const [ratingComment, setRatingComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketCat, setTicketCat] = useState("Late Delivery");
  const [ticketText, setTicketText] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");

  const loadRestaurants = async () => {
    const res = await api.get<{ restaurants: Restaurant[] }>(
      "/restaurants?lat=-4.0369&lng=39.6695"
    );
    setRestaurants(res.data.restaurants);
  };

  const loadOrders = async () => {
    if (!user) return;
    const res = await api.get<{ orders: Order[] }>("/orders");
    setOrders(res.data.orders);
    if (res.data.orders.length > 0 && !trackedOrderId) {
      setTrackedOrderId(res.data.orders[0].id);
    }
  };

  useEffect(() => {
    void loadRestaurants();
    void loadOrders();
  }, [user]);

  useEffect(() => {
    if (!selectedRest) return;
    api
      .get<{ items: MenuItem[] }>(`/restaurants/${selectedRest.id}/menu`)
      .then((res) => setMenu(res.data.items));
  }, [selectedRest]);

  // WebSocket listener for pending M-Pesa confirmation
  useEffect(() => {
    if (!paymentModal || paymentModal.status !== "WAITING") return;
    const ws = new WebSocket(`${WS_BASE_URL}?room=order:${paymentModal.orderId}`);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          event: string;
          status?: string;
          mpesa_receipt?: string;
        };
        if (data.event === "order:status_updated" && data.status === "PAID") {
          setPaymentModal((prev) =>
            prev
              ? {
                  ...prev,
                  status: "PAID",
                  receipt: data.mpesa_receipt,
                  message: `Payment received! Receipt emailed to ${user?.email}.`,
                }
              : null
          );
          clearCart();
          setTrackedOrderId(paymentModal.orderId);
          void loadOrders();
        } else if (data.event === "order:status_updated" && data.status === "CANCELLED") {
          setPaymentModal((prev) =>
            prev
              ? {
                  ...prev,
                  status: "FAILED",
                  message: "Payment was cancelled or timed out. Your basket is still saved.",
                }
              : null
          );
        }
      } catch {
        // ignore
      }
    };
    return () => ws.close();
  }, [paymentModal?.orderId, paymentModal?.status]);

  // Live WebSocket tracking for active order & rider GPS
  useEffect(() => {
    if (!trackedOrderId || activeTab !== "orders") return;
    const ws = new WebSocket(`${WS_BASE_URL}?room=order:${trackedOrderId}`);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as { event: string; lat?: number; lng?: number };
        if (data.event === "order:status_updated") void loadOrders();
        if (data.event === "rider:location_update" && data.lat && data.lng) {
          setRiderCoords([data.lat, data.lng]);
        }
      } catch {
        // ignore
      }
    };
    return () => ws.close();
  }, [trackedOrderId, activeTab]);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.cuisine_type.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
    );
  }, [restaurants, searchQuery]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((m) => {
      const catMatch =
        selectedCategory === "All" ||
        m.category.toLowerCase() === selectedCategory.toLowerCase();
      const qMatch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [menu, selectedCategory, searchQuery]);

  const subtotal = cart.reduce((acc, c) => acc + c.item.price_kes * c.quantity, 0);
  const cartRest = restaurants.find((r) => r.id === cartRestaurantId);
  const deliveryFee = cart.length ? cartRest?.delivery_fee_kes || 80 : 0;
  const total = subtotal + deliveryFee;

  const handleCheckout = async () => {
    if (!cartRestaurantId || cart.length === 0) return;
    setCartError("");
    setSubmitting(true);

    try {
      if (payMethod === "card") {
        const digits = cardNumber.replace(/\D/g, "");
        if (digits.length < 12) {
          setCartError("Enter a valid test card number (e.g. 4242 4242 4242 4242).");
          setSubmitting(false);
          return;
        }
        const res = await api.post<{ order_id: string; receipt: string; total_kes: number }>(
          "/orders/card",
          {
            restaurant_id: cartRestaurantId,
            delivery_address: address,
            delivery_lat: -4.0378,
            delivery_lng: 39.6686,
            card_last4: digits.slice(-4),
            card_brand: digits.startsWith("5") ? "MASTERCARD" : "VISA",
            items: cart.map((c) => ({ menu_item_id: c.item.id, quantity: c.quantity })),
          }
        );
        clearCart();
        setCartOpen(false);
        setTrackedOrderId(res.data.order_id);
        await loadOrders();
        setPaymentModal({
          orderId: res.data.order_id,
          checkoutRequestId: res.data.receipt,
          phone: `Card ****${digits.slice(-4)}`,
          amount: res.data.total_kes,
          simulated: false,
          status: "PAID",
          receipt: res.data.receipt,
          message: `Card payment approved! Your digital receipt has been emailed to ${user?.email}.`,
        });
        return;
      }

      if (!phone.trim()) {
        setCartError("Enter your Safaricom M-Pesa phone number (e.g. 0722123456).");
        setSubmitting(false);
        return;
      }

      const res = await api.post<{
        order_id: string;
        checkout_request_id: string;
        phone: string;
        total_kes: number;
        simulated: boolean;
      }>("/orders", {
        restaurant_id: cartRestaurantId,
        delivery_address: address,
        delivery_lat: -4.0378,
        delivery_lng: 39.6686,
        phone,
        items: cart.map((c) => ({ menu_item_id: c.item.id, quantity: c.quantity })),
      });

      setCartOpen(false);
      setPaymentModal({
        orderId: res.data.order_id,
        checkoutRequestId: res.data.checkout_request_id,
        phone: res.data.phone,
        amount: res.data.total_kes,
        simulated: res.data.simulated,
        status: "WAITING",
        message: res.data.simulated
          ? "Sandbox demo mode active. Tap Approve below to complete payment."
          : `M-Pesa STK Push sent to ${res.data.phone}. Enter your M-Pesa PIN on your phone, or use the Sandbox Test Callback if Safaricom's sandbox is delayed.`,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Payment initiation failed. Please try again.";
      setCartError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const checkPaymentStatus = async (checkoutRequestId: string) => {
    setCheckingStatus(true);
    try {
      const res = await api.get<{
        state: "PAID" | "PENDING" | "FAILED";
        order_id?: string;
        mpesa_receipt?: string;
        message: string;
      }>(`/payments/mpesa/status/${checkoutRequestId}`);

      if (res.data.state === "PAID") {
        setPaymentModal((prev) =>
          prev
            ? {
                ...prev,
                status: "PAID",
                receipt: res.data.mpesa_receipt,
                message: `Payment confirmed! Receipt emailed to ${user?.email}.`,
              }
            : null
        );
        clearCart();
        if (res.data.order_id) setTrackedOrderId(res.data.order_id);
        await loadOrders();
      } else if (res.data.state === "FAILED") {
        setPaymentModal((prev) =>
          prev ? { ...prev, status: "FAILED", message: res.data.message } : null
        );
      } else {
        setPaymentModal((prev) => (prev ? { ...prev, message: res.data.message } : null));
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const approveSimulated = async () => {
    if (!paymentModal) return;
    setCheckingStatus(true);
    try {
      const res = await api.post<{ mpesa_receipt?: string }>("/dev/mpesa/simulate-callback", {
        checkout_request_id: paymentModal.checkoutRequestId,
        success: true,
      });
      setPaymentModal((prev) =>
        prev
          ? {
              ...prev,
              status: "PAID",
              receipt: res.data.mpesa_receipt,
              message: `Payment confirmed! Receipt emailed to ${user?.email}.`,
            }
          : null
      );
      clearCart();
      setTrackedOrderId(paymentModal.orderId);
      await loadOrders();
    } finally {
      setCheckingStatus(false);
    }
  };

  const submitReview = async (orderId: string) => {
    try {
      await api.post("/reviews", { order_id: orderId, rating: ratingVal, comment: ratingComment });
      setReviewMsg("Thanks for rating your meal!");
      setRatingComment("");
      await loadRestaurants();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Review already submitted.";
      setReviewMsg(msg);
    }
  };

  const submitSupportTicket = async (orderId: string) => {
    if (ticketText.trim().length < 5) return;
    await api.post("/support-tickets", {
      order_id: orderId,
      category: ticketCat,
      message: ticketText.trim(),
    });
    setTicketText("");
    setTicketOpen(false);
    setTicketMsg("Support ticket logged. Our Mombasa support desk will follow up.");
  };

  const getQtyInCart = (itemId: string) => cart.find((c) => c.item.id === itemId)?.quantity || 0;
  const trackedOrder = orders.find((o) => o.id === trackedOrderId) || orders[0];

  return (
    <div className="pb-16">
      {activeTab === "orders" ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" /> Back to Food
              </button>
              <h2 className="text-xl font-extrabold text-slate-900">Your Orders</h2>
            </div>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
              <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-4 text-lg font-bold text-slate-900">No paid orders yet</h3>
              <p className="mt-1 text-sm text-slate-500">
                Complete checkout with M-Pesa or Card to track your meal live and receive your email receipt.
              </p>
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="mt-5 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Explore Restaurants
              </button>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-3">
                {orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setTrackedOrderId(o.id);
                      setTicketMsg("");
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      trackedOrder?.id === o.id
                        ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{o.restaurant_name}</span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        {o.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Order #{o.id.slice(0, 8).toUpperCase()} &bull; KES {o.total_kes.toLocaleString()}
                    </p>
                    {o.mpesa_receipt && (
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                        Ref: {o.mpesa_receipt}
                      </p>
                    )}
                  </button>
                ))}
              </div>

              {trackedOrder && (
                <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                        Live Delivery Status
                      </span>
                      <h3 className="text-2xl font-extrabold text-slate-900">
                        {trackedOrder.restaurant_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Order #{trackedOrder.id.slice(0, 8).toUpperCase()}
                        {trackedOrder.mpesa_receipt && ` • Ref: ${trackedOrder.mpesa_receipt}`}
                        {trackedOrder.rider_name && ` • Rider: ${trackedOrder.rider_name}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setTicketOpen((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <LifeBuoy className="h-3.5 w-3.5 text-orange-500" /> Help
                      </button>
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-slate-900">
                          KES {trackedOrder.total_kes.toLocaleString()}
                        </p>
                        <p className="text-xs text-emerald-600">Paid &amp; Emailed</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {ORDER_STEPS.map((st, i) => {
                      const curIdx = ORDER_STEPS.findIndex((x) => x.key === trackedOrder.status);
                      const done = i <= curIdx;
                      return (
                        <div key={st.key} className="text-center">
                          <div
                            className={`h-2 rounded-full transition ${
                              done ? "bg-emerald-600" : "bg-slate-200"
                            }`}
                          />
                          <p
                            className={`mt-1.5 text-[11px] font-bold ${
                              done ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {st.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <LiveTrackingMap
                    restaurantName={trackedOrder.restaurant_name}
                    customerPos={[
                      trackedOrder.delivery_lat || -4.0378,
                      trackedOrder.delivery_lng || 39.6686,
                    ]}
                    deliveryAddress={trackedOrder.delivery_address}
                    riderPos={riderCoords}
                  />

                  {ticketOpen && (
                    <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 space-y-2">
                      <p className="text-xs font-bold text-orange-950">Report an Issue With This Order</p>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={ticketCat}
                          onChange={(e) => setTicketCat(e.target.value)}
                          className="rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option>Late Delivery</option>
                          <option>Missing Item</option>
                          <option>Payment Receipt Issue</option>
                          <option>Food Quality</option>
                        </select>
                        <input
                          type="text"
                          value={ticketText}
                          onChange={(e) => setTicketText(e.target.value)}
                          placeholder="Describe your issue..."
                          className="flex-1 rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void submitSupportTicket(trackedOrder.id)}
                          className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white"
                        >
                          Submit Ticket
                        </button>
                      </div>
                    </div>
                  )}
                  {ticketMsg && (
                    <p className="rounded-xl bg-teal-50 p-3 text-xs font-semibold text-teal-800">
                      {ticketMsg}
                    </p>
                  )}

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Order Items
                    </h4>
                    <div className="space-y-1.5 text-sm">
                      {(trackedOrder.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span className="text-slate-700">
                            <strong>{it.quantity}x</strong> {it.item_name}
                          </span>
                          <span className="font-semibold text-slate-900">
                            KES {(it.unit_price_kes * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {trackedOrder.status === "DELIVERED" && (
                    <div className="rounded-2xl bg-amber-50 p-4">
                      <p className="text-xs font-bold text-amber-900">Rate your delivery</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <select
                          value={ratingVal}
                          onChange={(e) => setRatingVal(Number(e.target.value))}
                          className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} Stars
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="How was the food?"
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void submitReview(trackedOrder.id)}
                          className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                        >
                          Submit
                        </button>
                      </div>
                      {reviewMsg && (
                        <p className="mt-2 text-xs font-semibold text-amber-800">{reviewMsg}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {!selectedRest && (
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-teal-900 via-teal-800 to-emerald-700 px-6 py-10 text-white shadow-lg sm:px-10">
              <div className="relative z-10 max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" /> Delivering across Tudor &amp; Mombasa
                </span>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Coastal meals delivered hot to your door.
                </h2>
                <p className="mt-2 text-sm text-teal-100">
                  Order fresh biryani, pilau, shawarma, and cold drinks from your favorite local kitchens with instant M-Pesa or Card checkout.
                </p>
                <div className="mt-5 flex items-center rounded-full bg-white p-1.5 shadow-md">
                  <Search className="ml-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search biryani, shawarma, restaurants..."
                    className="w-full bg-transparent px-3 py-1.5 text-sm text-slate-900 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="mr-2 rounded-full p-1 text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {!selectedRest ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-slate-900">Popular Kitchens Near You</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {filteredRestaurants.length} open now
                </span>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredRestaurants.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRest(r);
                      setSelectedCategory("All");
                    }}
                    className="group overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative h-44 w-full overflow-hidden bg-slate-200">
                      <img
                        src={
                          r.banner_url ||
                          "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80"
                        }
                        alt={r.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-900 shadow">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {r.avg_rating.toFixed(1)}
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-teal-700">
                        {r.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">{r.cuisine_type}</p>
                      <p className="mt-2 line-clamp-2 text-xs text-slate-600">{r.description}</p>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-teal-600" /> 15–25 min
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-orange-500" />
                          {r.distance_meters != null
                            ? `${(r.distance_meters / 1000).toFixed(1)} km`
                            : r.city}
                        </span>
                        <span className="text-teal-700">KES {r.delivery_fee_kes} delivery</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section className="space-y-6">
              <button
                type="button"
                onClick={() => setSelectedRest(null)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" /> All Restaurants
              </button>

              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="relative h-48 w-full bg-slate-200 sm:h-56">
                  <img
                    src={
                      selectedRest.banner_url ||
                      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=80"
                    }
                    alt={selectedRest.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-3 text-white">
                    <div>
                      <h2 className="text-2xl font-extrabold sm:text-3xl">{selectedRest.name}</h2>
                      <p className="mt-1 text-xs text-slate-200 sm:text-sm">
                        {selectedRest.street_address} &bull; {selectedRest.cuisine_type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 backdrop-blur">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {selectedRest.avg_rating.toFixed(1)}
                      </span>
                      <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur">
                        Delivery KES {selectedRest.delivery_fee_kes}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                        active
                          ? "bg-teal-700 text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMenu.map((m) => {
                  const qty = getQtyInCart(m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                    >
                      <div>
                        <div className="relative h-40 w-full bg-slate-100">
                          <img
                            src={
                              resolveImageUrl(m.image_url) ||
                              "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80"
                            }
                            alt={m.name}
                            className="h-full w-full object-cover"
                          />
                          {!m.in_stock && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-extrabold uppercase tracking-wider text-white">
                              Sold Out
                            </span>
                          )}
                        </div>
                        <div className="p-4">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                            {m.category}
                          </p>
                          <h3 className="mt-0.5 text-base font-bold text-slate-900">{m.name}</h3>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                            {m.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                        <span className="text-base font-extrabold text-slate-900">
                          KES {m.price_kes.toLocaleString()}
                        </span>

                        {qty > 0 ? (
                          <div className="flex items-center gap-2 rounded-full bg-teal-50 p-1 ring-1 ring-teal-200">
                            <button
                              type="button"
                              onClick={() => updateQty(m.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-teal-800 shadow-sm hover:bg-teal-100"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[20px] text-center text-xs font-extrabold text-teal-900">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(m.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-white shadow-sm hover:bg-teal-800"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!m.in_stock}
                            onClick={() => addToCart(m)}
                            className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-600 disabled:bg-slate-300"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Slide-Over Basket Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-orange-500" />
                <h2 className="text-lg font-extrabold text-slate-900">Your Basket</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">Your basket is empty</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {cartRest && (
                    <div className="rounded-2xl bg-slate-50 p-3 text-xs font-semibold text-slate-700">
                      Ordering from <strong className="text-teal-800">{cartRest.name}</strong>
                    </div>
                  )}

                  <div className="space-y-3">
                    {cart.map((c) => (
                      <div
                        key={c.item.id}
                        className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">{c.item.name}</p>
                          <p className="text-xs text-slate-500">
                            KES {c.item.price_kes.toLocaleString()} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, -1)}
                            className="rounded-full bg-slate-100 p-1.5 hover:bg-slate-200"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-sm font-bold">{c.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, 1)}
                            className="rounded-full bg-slate-100 p-1.5 hover:bg-slate-200"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Address */}
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Delivery Address</span>
                    <div className="mt-1 flex items-center rounded-xl border border-slate-300 px-3 py-2">
                      <MapPin className="mr-2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full text-sm outline-none"
                      />
                    </div>
                  </label>

                  {/* Payment Method Selector (M-Pesa Daraja + Tokenized Card per Proposal) */}
                  <div>
                    <span className="text-xs font-bold text-slate-700">Payment Method</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPayMethod("mpesa")}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                          payMethod === "mpesa"
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        <Smartphone className="h-4 w-4" /> M-Pesa Express
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod("card")}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                          payMethod === "card"
                            ? "border-teal-600 bg-teal-50 text-teal-800"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        <CreditCard className="h-4 w-4" /> Card (Test Mode)
                      </button>
                    </div>
                  </div>

                  {payMethod === "mpesa" ? (
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">Safaricom M-Pesa Number</span>
                      <div className="mt-1 flex items-center rounded-xl border border-slate-300 px-3 py-2">
                        <Phone className="mr-2 h-4 w-4 text-emerald-600" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0722123456"
                          className="w-full text-sm outline-none"
                        />
                      </div>
                    </label>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <label className="col-span-2 block">
                        <span className="text-xs font-bold text-slate-700">Test Card Number</span>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Expiry</span>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                      </label>
                    </div>
                  )}

                  {cartError && (
                    <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                      {cartError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50 p-6">
                <div className="mb-4 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>KES {subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span>KES {deliveryFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between pt-2 text-base font-extrabold text-slate-900">
                    <span>Total to Pay</span>
                    <span>KES {total.toLocaleString()}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCheckout()}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : payMethod === "card" ? (
                    <CreditCard className="h-4 w-4" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  {submitting
                    ? "Processing..."
                    : payMethod === "card"
                    ? `Pay KES ${total.toLocaleString()} with Card`
                    : `Pay KES ${total.toLocaleString()} with M-Pesa`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blocking Payment Confirmation Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
            {paymentModal.status === "WAITING" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                  Complete M-Pesa Payment
                </h3>
                <p className="mt-1 text-sm font-bold text-emerald-700">
                  KES {paymentModal.amount.toLocaleString()} &bull; {paymentModal.phone}
                </p>
                <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  {paymentModal.message}
                </p>
                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void checkPaymentStatus(paymentModal.checkoutRequestId)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    {checkingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                    Verify M-Pesa Payment
                  </button>
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void approveSimulated()}
                    className="w-full rounded-xl bg-amber-50 py-2.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    Sandbox Delayed? Complete via Sandbox Test Callback
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentModal(null)}
                    className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel &amp; Return to Basket
                  </button>
                </div>
              </>
            )}

            {paymentModal.status === "PAID" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">Order Confirmed!</h3>
                {paymentModal.receipt && (
                  <p className="mt-1 text-sm font-bold text-emerald-700">
                    Receipt: {paymentModal.receipt}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-600">{paymentModal.message}</p>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModal(null);
                    onSwitchTab("orders");
                  }}
                  className="mt-6 w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800"
                >
                  Track Live Delivery
                </button>
              </>
            )}

            {paymentModal.status === "FAILED" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <XCircle className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-slate-900">Payment Not Completed</h3>
                <p className="mt-2 rounded-2xl bg-red-50 p-3 text-xs text-red-700">
                  {paymentModal.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModal(null);
                    setCartOpen(true);
                  }}
                  className="mt-5 w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800"
                >
                  Try Again
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
