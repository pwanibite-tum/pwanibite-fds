import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  LifeBuoy,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Star,
  Store,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, resolveImageUrl, WS_BASE_URL } from "../api/client";
import LiveTrackingMap from "../components/LiveTrackingMap";
import { useAppStore } from "../store/useAppStore";
import { MenuItem, Order, OrderStatus, Restaurant } from "../types";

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

const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "PAID", label: "Confirmed" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "IN_TRANSIT", label: "In Transit" },
  { key: "DELIVERED", label: "Delivered" },
];

const CATEGORIES = ["All", "Main Dishes", "Wraps", "Snacks", "Drinks"];

const STATUS_BADGE: Record<OrderStatus, string> = {
  PLACED: "bg-stone-100 text-stone-700 ring-stone-200",
  PAID: "bg-[#EAF3F2] text-[#0D4A45] ring-[#CFE3E1]",
  PREPARING: "bg-amber-50 text-amber-800 ring-amber-200",
  READY: "bg-sky-50 text-sky-800 ring-sky-200",
  IN_TRANSIT: "bg-[#FDF1EE] text-[#C84B31] ring-[#F5CFC6]",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
};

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
  const [loadingRestaurants, setLoadingRestaurants] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [restaurantsError, setRestaurantsError] = useState("");
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [menuError, setMenuError] = useState("");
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
    setLoadingRestaurants(true);
    setRestaurantsError("");
    setSlowLoad(false);

    const slowTimer = window.setTimeout(() => setSlowLoad(true), 3500);

    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await api.get<{ restaurants: Restaurant[] }>(
            "/restaurants?lat=-4.0369&lng=39.6695",
            { timeout: 25000 }
          );
          setRestaurants(res.data.restaurants || []);
          setRestaurantsError("");
          return;
        } catch {
          if (attempt < 2) {
            setSlowLoad(true);
            await new Promise((resolve) => window.setTimeout(resolve, 3000));
          } else {
            setRestaurantsError(
              "We couldn't load nearby kitchens right now. Please check your connection and try again."
            );
          }
        }
      }
    } finally {
      window.clearTimeout(slowTimer);
      setSlowLoad(false);
      setLoadingRestaurants(false);
    }
  };

  const loadOrders = async () => {
    if (!user) return;
    try {
      const res = await api.get<{ orders: Order[] }>("/orders", { timeout: 25000 });
      const list = res.data.orders || [];
      setOrders(list);
      if (list.length > 0 && !trackedOrderId) {
        setTrackedOrderId(list[0].id);
      }
    } catch {
      // retryable from Orders view
    }
  };

  const loadMenu = async (restaurantId: string) => {
    setLoadingMenu(true);
    setMenuError("");
    try {
      const res = await api.get<{ items: MenuItem[] }>(
        `/restaurants/${restaurantId}/menu`,
        { timeout: 25000 }
      );
      setMenu(res.data.items || []);
    } catch {
      setMenuError("Please check your connection and try again.");
    } finally {
      setLoadingMenu(false);
    }
  };

  useEffect(() => {
    void loadRestaurants();
    void loadOrders();
  }, [user]);

  useEffect(() => {
    if (!selectedRest) return;
    void loadMenu(selectedRest.id);
  }, [selectedRest]);

  // Guarantee cart is cleared the moment any payment confirms
  useEffect(() => {
    if (paymentModal?.status === "PAID") {
      useAppStore.getState().clearCart();
    }
  }, [paymentModal?.status]);

  // WebSocket listener + 4s fallback polling for pending M-Pesa payment
  useEffect(() => {
    if (!paymentModal || paymentModal.status !== "WAITING") return;
    let active = true;

    const markPaid = (receipt?: string, orderId?: string) => {
      if (!active) return;
      useAppStore.getState().clearCart();
      setPaymentModal((prev) =>
        prev
          ? {
              ...prev,
              status: "PAID",
              receipt: receipt || prev.receipt,
              message: `Payment confirmed. Your receipt has been emailed to ${user?.email}.`,
            }
          : null
      );
      setTrackedOrderId(orderId || paymentModal.orderId);
      void loadOrders();
    };

    const ws = new WebSocket(`${WS_BASE_URL}?room=order:${paymentModal.orderId}`);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          event: string;
          status?: string;
          mpesa_receipt?: string;
        };
        const st = data.status?.toUpperCase();
        if (data.event === "order:status_updated" && (st === "PAID" || st === "COMPLETED")) {
          markPaid(data.mpesa_receipt);
        } else if (data.event === "order:status_updated" && (st === "CANCELLED" || st === "FAILED")) {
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
        // ignore malformed frames
      }
    };

    const pollId = window.setInterval(async () => {
      try {
        const res = await api.get<{
          state?: string;
          status?: string;
          order_id?: string;
          mpesa_receipt?: string;
          message?: string;
        }>(`/payments/mpesa/status/${paymentModal.checkoutRequestId}`);
        const st = (res.data.state || res.data.status || "").toUpperCase();
        if (st === "PAID" || st === "COMPLETED") {
          markPaid(res.data.mpesa_receipt, res.data.order_id);
        } else if (st === "FAILED" || st === "CANCELLED") {
          if (!active) return;
          setPaymentModal((prev) =>
            prev
              ? {
                  ...prev,
                  status: "FAILED",
                  message: res.data.message || "Payment was not completed. Your basket is still saved.",
                }
              : null
          );
        }
      } catch {
        // retry on next interval
      }
    }, 4000);

    return () => {
      active = false;
      ws.close();
      window.clearInterval(pollId);
    };
  }, [paymentModal?.orderId, paymentModal?.checkoutRequestId, paymentModal?.status]);

  // Live WebSocket tracking for active order status & rider GPS
  useEffect(() => {
    if (!trackedOrderId || activeTab !== "orders") return;
    setRiderCoords(null);
    const ws = new WebSocket(`${WS_BASE_URL}?room=order:${trackedOrderId}`);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as { event: string; lat?: number; lng?: number };
        if (data.event === "order:status_updated") void loadOrders();
        if (data.event === "rider:location_update" && data.lat && data.lng) {
          setRiderCoords([data.lat, data.lng]);
        }
      } catch {
        // ignore malformed frames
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

  const cartCount = cart.reduce((acc, c) => acc + c.quantity, 0);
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
          setCartError("Please enter a valid card number.");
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
          message: `Card payment approved. Digital receipt emailed to ${user?.email}.`,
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
          ? "Check your phone for the M-Pesa prompt and enter your PIN to finish paying."
          : `We sent an M-Pesa payment prompt to ${res.data.phone}. Enter your M-Pesa PIN on your phone to confirm your order.`,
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
        state?: string;
        status?: string;
        order_id?: string;
        mpesa_receipt?: string;
        message?: string;
      }>(`/payments/mpesa/status/${checkoutRequestId}`);

      const st = (res.data.state || res.data.status || "").toUpperCase();
      if (st === "PAID" || st === "COMPLETED") {
        useAppStore.getState().clearCart();
        setPaymentModal((prev) =>
          prev
            ? {
                ...prev,
                status: "PAID",
                receipt: res.data.mpesa_receipt,
                message: `Payment confirmed. Receipt emailed to ${user?.email}.`,
              }
            : null
        );
        if (res.data.order_id) setTrackedOrderId(res.data.order_id);
        await loadOrders();
      } else if (st === "FAILED" || st === "CANCELLED") {
        setPaymentModal((prev) =>
          prev
            ? {
                ...prev,
                status: "FAILED",
                message: res.data.message || "Payment was not completed.",
              }
            : null
        );
      } else if (res.data.message) {
        setPaymentModal((prev) => (prev ? { ...prev, message: res.data.message! } : null));
      }
    } catch {
      setPaymentModal((prev) =>
        prev
          ? { ...prev, message: "Still checking payment status. Please try again in a moment." }
          : null
      );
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
      useAppStore.getState().clearCart();
      setPaymentModal((prev) =>
        prev
          ? {
              ...prev,
              status: "PAID",
              receipt: res.data.mpesa_receipt,
              message: `Payment confirmed. Receipt emailed to ${user?.email}.`,
            }
          : null
      );
      setTrackedOrderId(paymentModal.orderId);
      await loadOrders();
    } catch {
      setPaymentModal((prev) =>
        prev
          ? { ...prev, message: "Could not confirm payment right now. Please try again." }
          : null
      );
    } finally {
      setCheckingStatus(false);
    }
  };

  const submitReview = async (orderId: string) => {
    try {
      await api.post("/reviews", { order_id: orderId, rating: ratingVal, comment: ratingComment });
      setReviewMsg("Verified rating saved. Thank you for the feedback.");
      setRatingComment("");
      await loadRestaurants();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Review already submitted for this order.";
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
    setTicketMsg("Support ticket logged. Our Mombasa dispatch desk has been notified.");
  };

  const getQtyInCart = (itemId: string) => cart.find((c) => c.item.id === itemId)?.quantity || 0;
  const trackedOrder = orders.find((o) => o.id === trackedOrderId) || orders[0];

  return (
    <div className="pb-20">
      {activeTab === "orders" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E4DD] bg-white px-3 text-xs font-semibold text-[#141413] transition hover:border-[#CFCBC1]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kitchens
              </button>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#141413]">
                  Orders &amp; Live Tracking
                </h1>
                <p className="text-xs text-[#8A857E]">
                  Follow your meal from the kitchen to your door
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E4DD] bg-white px-3 text-xs font-semibold text-[#57534E] transition hover:text-[#141413]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E6E4DD] bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F6F5F1] text-[#8A857E]">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[#141413]">No confirmed orders yet</h2>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#57534E]">
                Place an order with M-Pesa or Card to follow your meal live and receive your receipt by
                email.
              </p>
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="mt-5 inline-flex items-center rounded-xl bg-[#0D4A45] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
              >
                Browse Mombasa Kitchens
              </button>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Order Ledger Column */}
              <div className="space-y-2.5 lg:col-span-4">
                {orders.map((o) => {
                  const selected = trackedOrder?.id === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        setTrackedOrderId(o.id);
                        setTicketMsg("");
                        setReviewMsg("");
                      }}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-[#0D4A45] bg-white ring-1 ring-[#0D4A45]"
                          : "border-[#E6E4DD] bg-white hover:border-[#CFCBC1]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#141413]">{o.restaurant_name}</span>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ring-1 ${
                            STATUS_BADGE[o.status]
                          }`}
                        >
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums text-[#57534E]">
                        <span>#{o.id.slice(0, 8).toUpperCase()}</span>
                        <span className="font-semibold text-[#141413]">
                          KES {o.total_kes.toLocaleString()}
                        </span>
                      </div>
                      {o.mpesa_receipt && (
                        <p className="mt-1.5 font-mono text-[10px] text-[#0D4A45]">
                          Ref {o.mpesa_receipt}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Order Workspace */}
              {trackedOrder && (
                <div className="space-y-5 rounded-2xl border border-[#E6E4DD] bg-white p-5 sm:p-6 lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE6] pb-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0D4A45]">
                          Order #{trackedOrder.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ring-1 ${
                            STATUS_BADGE[trackedOrder.status]
                          }`}
                        >
                          {trackedOrder.status.replace("_", " ")}
                        </span>
                      </div>
                      <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#141413]">
                        {trackedOrder.restaurant_name}
                      </h2>
                      <p className="mt-1 text-xs text-[#57534E]">
                        Drop-off: {trackedOrder.delivery_address}
                        {trackedOrder.rider_name ? ` · Rider: ${trackedOrder.rider_name}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setTicketOpen((v) => !v)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E4DD] px-2.5 text-xs font-semibold text-[#57534E] transition hover:border-[#CFCBC1] hover:text-[#141413]"
                      >
                        <LifeBuoy className="h-3.5 w-3.5 text-[#C84B31]" />
                        Support
                      </button>
                      <div className="text-right">
                        <p className="font-mono text-base font-bold tabular-nums text-[#141413]">
                          KES {trackedOrder.total_kes.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-[#0D4A45]">
                          {trackedOrder.mpesa_receipt ? `Ref ${trackedOrder.mpesa_receipt}` : "Paid"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Connected 5-Stage FSM Progress Bar */}
                  <div className="grid grid-cols-5 gap-2">
                    {ORDER_STEPS.map((st, idx) => {
                      const curIdx = ORDER_STEPS.findIndex((x) => x.key === trackedOrder.status);
                      const completed = idx < curIdx || trackedOrder.status === "DELIVERED";
                      const active = idx === curIdx && trackedOrder.status !== "DELIVERED";
                      return (
                        <div key={st.key} className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                completed
                                  ? "bg-[#0D4A45] text-white"
                                  : active
                                  ? "bg-[#C84B31] text-white ring-4 ring-[#FDF1EE]"
                                  : "border border-[#D9D6CD] bg-[#F6F5F1] text-[#8A857E]"
                              }`}
                            >
                              {completed ? <Check className="h-3 w-3" /> : idx + 1}
                            </span>
                            <div
                              className={`h-0.5 flex-1 rounded-full ${
                                idx < curIdx ? "bg-[#0D4A45]" : "bg-[#E6E4DD]"
                              }`}
                            />
                          </div>
                          <p
                            className={`text-[11px] font-semibold ${
                              completed || active ? "text-[#141413]" : "text-[#8A857E]"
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
                    heightClass="h-72"
                  />

                  {ticketOpen && (
                    <div className="space-y-3 rounded-xl border border-[#F5CFC6] bg-[#FDF1EE]/70 p-4">
                      <p className="text-xs font-bold text-[#141413]">
                        Report an Issue With This Order
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <select
                          value={ticketCat}
                          onChange={(e) => setTicketCat(e.target.value)}
                          className="rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-xs font-medium text-[#141413] outline-none"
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
                          placeholder="Briefly describe the issue..."
                          className="flex-1 rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-xs text-[#141413] outline-none focus:border-[#0D4A45]"
                        />
                        <button
                          type="button"
                          onClick={() => void submitSupportTicket(trackedOrder.id)}
                          className="rounded-lg bg-[#C84B31] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#AD3C25]"
                        >
                          Submit
                        </button>
                      </div>
                    </div>
                  )}

                  {ticketMsg && (
                    <p className="rounded-xl border border-[#CFE3E1] bg-[#EAF3F2] px-3.5 py-2.5 text-xs font-medium text-[#0B2F2C]">
                      {ticketMsg}
                    </p>
                  )}

                  {/* Receipt Ledger */}
                  <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A857E]">
                        Itemized Receipt
                      </h3>
                      <span className="font-mono text-[10px] text-[#8A857E]">
                        {(trackedOrder.items || []).length} line item(s)
                      </span>
                    </div>
                    <div className="divide-y divide-[#EFECE6] text-xs">
                      {(trackedOrder.items || []).map((it) => (
                        <div key={it.id} className="flex items-center justify-between py-2">
                          <span className="text-[#141413]">
                            <span className="mr-2 font-mono font-semibold text-[#0D4A45]">
                              {it.quantity}×
                            </span>
                            {it.item_name}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-[#141413]">
                            KES {(it.unit_price_kes * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Verified Post-Delivery Review */}
                  {trackedOrder.status === "DELIVERED" && (
                    <div className="rounded-xl border border-[#E6E4DD] bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#141413]">Rate Your Delivery</p>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setRatingVal(n)}
                              aria-label={`Rate ${n} stars`}
                              className="p-0.5 transition hover:scale-110"
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  n <= ratingVal
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-[#D9D6CD]"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          placeholder="Share a quick note on food temperature or delivery speed..."
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          className="flex-1 rounded-lg border border-[#D9D6CD] px-3 py-2 text-xs text-[#141413] outline-none focus:border-[#0D4A45]"
                        />
                        <button
                          type="button"
                          onClick={() => void submitReview(trackedOrder.id)}
                          className="rounded-lg bg-[#0D4A45] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#093834]"
                        >
                          Post Review
                        </button>
                      </div>
                      {reviewMsg && (
                        <p className="mt-2 text-xs font-medium text-[#0D4A45]">{reviewMsg}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : !selectedRest ? (
        /* Storefront Discovery View */
        <div className="space-y-8">
          <section className="flex flex-col justify-between gap-5 border-b border-[#E6E4DD] pb-7 md:flex-row md:items-end">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#0D4A45]">
                <MapPin className="h-3.5 w-3.5 text-[#C84B31]" />
                Tudor · Mombasa Island
              </div>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#141413] sm:text-4xl">
                Coastal kitchens, delivered hot.
              </h1>
              <p className="mt-2 text-sm text-[#57534E]">
                Fresh biryani, Swahili grills, and cold drinks from local kitchens near you, with fast
                M-Pesa or card checkout.
              </p>
            </div>

            <div className="w-full md:w-80">
              <div className="flex items-center rounded-xl border border-[#D9D6CD] bg-white px-3.5 py-2.5 transition focus-within:border-[#0D4A45] focus-within:ring-2 focus-within:ring-[#0D4A45]/15">
                <Search className="h-4 w-4 shrink-0 text-[#8A857E]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, shawarma, kitchens..."
                  className="w-full bg-transparent px-2.5 text-sm text-[#141413] outline-none placeholder:text-[#A39E95]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="rounded-md p-0.5 text-[#8A857E] hover:bg-[#F6F5F1] hover:text-[#141413]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-[#57534E]">
                Nearby Open Kitchens
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#8A857E]">
                {filteredRestaurants.length} available
              </span>
            </div>

            {loadingRestaurants ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E4DD] bg-white px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0D4A45]" />
                    <div>
                      <p className="text-xs font-bold text-[#141413]">Loading kitchens...</p>
                      {slowLoad && (
                        <p className="text-[11px] text-[#57534E]">
                          Taking a few extra seconds to connect — hang tight, menus will appear
                          shortly.
                        </p>
                      )}
                    </div>
                  </div>
                  {slowLoad && (
                    <button
                      type="button"
                      onClick={() => void loadRestaurants()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#141413] transition hover:border-[#0D4A45]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#0D4A45]" />
                      Retry
                    </button>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="overflow-hidden rounded-2xl border border-[#E6E4DD] bg-white"
                    >
                      <div className="aspect-[16/10] animate-pulse bg-[#EAE8E1]" />
                      <div className="space-y-2.5 p-4">
                        <div className="h-4 w-2/3 animate-pulse rounded bg-[#EAE8E1]" />
                        <div className="h-3 w-1/3 animate-pulse rounded bg-[#F1EFEA]" />
                        <div className="h-3 w-full animate-pulse rounded bg-[#F1EFEA]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : restaurantsError ? (
              <div className="rounded-2xl border border-[#F5CFC6] bg-[#FDF1EE]/70 px-6 py-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#C84B31] shadow-sm">
                  <XCircle className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#141413]">
                  Couldn&apos;t load kitchens right now
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#57534E]">
                  {restaurantsError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadRestaurants()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0D4A45] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#093834]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try Again
                </button>
              </div>
            ) : filteredRestaurants.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E4DD] bg-white px-6 py-12 text-center">
                <Store className="mx-auto h-8 w-8 text-[#B5B0A6]" />
                <p className="mt-3 text-sm font-semibold text-[#141413]">
                  No kitchens match "{searchQuery}"
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-3 text-xs font-semibold text-[#0D4A45] underline-offset-4 hover:underline"
                >
                  Clear search filter
                </button>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredRestaurants.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRest(r);
                      setSelectedCategory("All");
                      setSearchQuery("");
                    }}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6E4DD] bg-white text-left transition hover:border-[#B9B4A9]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE8E1]">
                      <img
                        src={
                          r.banner_url ||
                          "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80"
                        }
                        alt={r.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#141413] shadow-sm backdrop-blur">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {r.avg_rating.toFixed(1)}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-[#141413] transition group-hover:text-[#0D4A45]">
                            {r.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-[#8A857E]">{r.cuisine_type}</p>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                          {r.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#EFECE6] pt-3 font-mono text-[11px] tabular-nums text-[#57534E]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#0D4A45]" />
                          15–25 min
                        </span>
                        <span>
                          {r.distance_meters != null
                            ? `${(r.distance_meters / 1000).toFixed(1)} km`
                            : r.city}
                        </span>
                        <span className="font-semibold text-[#141413]">
                          KES {r.delivery_fee_kes}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Restaurant Menu View */
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setSelectedRest(null);
                setSearchQuery("");
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E4DD] bg-white px-3.5 text-xs font-semibold text-[#141413] transition hover:border-[#CFCBC1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Kitchens
            </button>
          </div>

          {/* Crisp Split Restaurant Header */}
          <div className="overflow-hidden rounded-2xl border border-[#E6E4DD] bg-white">
            <div className="h-40 w-full bg-[#EAE8E1] sm:h-48">
              <img
                src={
                  selectedRest.banner_url ||
                  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80"
                }
                alt={selectedRest.name}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EAF3F2] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#0D4A45]">
                    {selectedRest.cuisine_type}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#141413]">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {selectedRest.avg_rating.toFixed(1)}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#141413]">
                  {selectedRest.name}
                </h1>
                <p className="mt-1 text-xs text-[#57534E]">
                  {selectedRest.street_address} · {selectedRest.description}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-4 border-t border-[#EFECE6] pt-3 font-mono text-xs tabular-nums text-[#57534E] sm:border-t-0 sm:pt-0">
                <div>
                  <span className="block text-[10px] uppercase text-[#8A857E]">Est. Time</span>
                  <span className="font-semibold text-[#141413]">15–25 min</span>
                </div>
                <div className="h-6 w-px bg-[#E6E4DD]" />
                <div>
                  <span className="block text-[10px] uppercase text-[#8A857E]">Delivery</span>
                  <span className="font-semibold text-[#141413]">
                    KES {selectedRest.delivery_fee_kes}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Category & Dish Filter Bar */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[#141413] text-white"
                        : "border border-[#E6E4DD] bg-white text-[#57534E] hover:border-[#CFCBC1] hover:text-[#141413]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center rounded-xl border border-[#D9D6CD] bg-white px-3 py-1.5 sm:w-64">
              <Search className="h-3.5 w-3.5 text-[#8A857E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter this menu..."
                className="w-full bg-transparent px-2 text-xs text-[#141413] outline-none placeholder:text-[#A39E95]"
              />
            </div>
          </div>

          {/* Wolt-Style Horizontal Menu Rows */}
          {loadingMenu ? (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2.5 rounded-xl border border-[#E6E4DD] bg-white px-4 py-3 text-xs font-semibold text-[#141413]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0D4A45]" />
                <span>Loading menu...</span>
              </div>
              <div className="grid gap-3.5 md:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="flex h-32 animate-pulse items-center justify-between rounded-2xl border border-[#E6E4DD] bg-white p-4"
                  >
                    <div className="w-2/3 space-y-2">
                      <div className="h-3 w-20 rounded bg-[#F1EFEA]" />
                      <div className="h-4 w-40 rounded bg-[#EAE8E1]" />
                      <div className="h-3 w-full rounded bg-[#F1EFEA]" />
                    </div>
                    <div className="h-24 w-24 rounded-xl bg-[#EAE8E1]" />
                  </div>
                ))}
              </div>
            </div>
          ) : menuError ? (
            <div className="rounded-2xl border border-[#F5CFC6] bg-[#FDF1EE]/70 px-6 py-10 text-center">
              <p className="text-sm font-bold text-[#141413]">Couldn&apos;t load this menu</p>
              <p className="mt-1 text-xs text-[#57534E]">{menuError}</p>
              <button
                type="button"
                onClick={() => selectedRest && void loadMenu(selectedRest.id)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0D4A45] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#093834]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try Again
              </button>
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {filteredMenu.map((m) => {
                const qty = getQtyInCart(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-stretch justify-between gap-4 rounded-2xl border bg-white p-4 transition ${
                      !m.in_stock
                        ? "border-[#EAE8E1] opacity-60"
                        : qty > 0
                        ? "border-[#0D4A45] ring-1 ring-[#0D4A45]/20"
                        : "border-[#E6E4DD] hover:border-[#CFCBC1]"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#8A857E]">
                          {m.category}
                        </span>
                        <h3 className="mt-0.5 text-sm font-bold text-[#141413]">{m.name}</h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                          {m.description}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tabular-nums text-[#141413]">
                          KES {m.price_kes.toLocaleString()}
                        </span>
                        {!m.in_stock && (
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-stone-600">
                            Sold Out
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="relative h-24 w-24 shrink-0 self-center">
                      <img
                        src={
                          resolveImageUrl(m.image_url) ||
                          "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80"
                        }
                        alt={m.name}
                        className="h-full w-full rounded-xl border border-[#EFECE6] object-cover"
                      />

                      {m.in_stock && (
                        <div className="absolute -bottom-2 -right-2">
                          {qty > 0 ? (
                            <div className="flex items-center gap-1 rounded-xl border border-[#0D4A45] bg-[#0D4A45] p-0.5 text-white shadow-md">
                              <button
                                type="button"
                                onClick={() => updateQty(m.id, -1)}
                                aria-label="Decrease quantity"
                                className="flex h-6 w-6 items-center justify-center rounded-lg hover:bg-white/15"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="min-w-[18px] text-center font-mono text-xs font-bold tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(m.id, 1)}
                                aria-label="Increase quantity"
                                className="flex h-6 w-6 items-center justify-center rounded-lg hover:bg-white/15"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addToCart(m)}
                              aria-label={`Add ${m.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6E4DD] bg-white text-[#141413] shadow-md transition hover:border-[#0D4A45] hover:bg-[#0D4A45] hover:text-white"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Floating Bottom Basket Bar (When Items Exist & Drawer Closed) */}
      {activeTab === "browse" && cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#141413] px-5 py-3.5 text-white shadow-xl ring-1 ring-white/10 transition hover:bg-[#262523]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-[#C84B31] px-1.5 font-mono text-xs font-bold tabular-nums">
                {cartCount}
              </span>
              <span className="text-sm font-semibold">View Basket</span>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums">
              KES {total.toLocaleString()}
            </span>
          </button>
        </div>
      )}

      {/* Slide-Over Basket Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#141413]/45 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E4DD] bg-white">
            <div className="flex items-center justify-between border-b border-[#EFECE6] px-6 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#141413]">Your Basket</h2>
                {cartRest && (
                  <p className="text-xs text-[#57534E]">From {cartRest.name}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close basket"
                className="rounded-lg p-1.5 text-[#57534E] transition hover:bg-[#F6F5F1] hover:text-[#141413]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cart.length === 0 ? (
                <div className="py-20 text-center">
                  <ShoppingBag className="mx-auto h-10 w-10 text-[#CFCBC1]" />
                  <p className="mt-3 text-sm font-semibold text-[#141413]">Your basket is empty</p>
                  <p className="mt-1 text-xs text-[#8A857E]">
                    Add dishes from any Mombasa kitchen to start checkout.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="divide-y divide-[#EFECE6]">
                    {cart.map((c) => (
                      <div key={c.item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#141413]">
                            {c.item.name}
                          </p>
                          <p className="font-mono text-xs tabular-nums text-[#8A857E]">
                            KES {c.item.price_kes.toLocaleString()} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] p-1">
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[#141413] shadow-sm hover:bg-[#F6F5F1]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-bold tabular-nums">
                            {c.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[#141413] shadow-sm hover:bg-[#F6F5F1]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Address */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                      Delivery Address
                    </label>
                    <div className="flex items-center rounded-xl border border-[#D9D6CD] px-3 py-2.5 focus-within:border-[#0D4A45]">
                      <MapPin className="mr-2 h-4 w-4 shrink-0 text-[#C84B31]" />
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full text-xs text-[#141413] outline-none"
                      />
                    </div>
                  </div>

                  {/* Payment Rail Selector */}
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-[#141413]">
                      Payment Method
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPayMethod("mpesa")}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                          payMethod === "mpesa"
                            ? "border-[#0D4A45] bg-[#EAF3F2] text-[#0D4A45]"
                            : "border-[#E6E4DD] text-[#57534E] hover:border-[#CFCBC1]"
                        }`}
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        M-Pesa Express
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod("card")}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                          payMethod === "card"
                            ? "border-[#0D4A45] bg-[#EAF3F2] text-[#0D4A45]"
                            : "border-[#E6E4DD] text-[#57534E] hover:border-[#CFCBC1]"
                        }`}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Card Payment
                      </button>
                    </div>
                  </div>

                  {payMethod === "mpesa" ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                        Safaricom M-Pesa Number
                      </label>
                      <div className="flex items-center rounded-xl border border-[#D9D6CD] px-3 py-2.5 focus-within:border-[#0D4A45]">
                        <Phone className="mr-2 h-4 w-4 text-[#0D4A45]" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0722123456"
                          className="w-full font-mono text-xs text-[#141413] outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                          Card Number
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="w-full rounded-xl border border-[#D9D6CD] px-3 py-2.5 font-mono text-xs text-[#141413] outline-none focus:border-[#0D4A45]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#141413]">
                          Expiry
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          className="w-full rounded-xl border border-[#D9D6CD] px-3 py-2.5 font-mono text-xs text-[#141413] outline-none focus:border-[#0D4A45]"
                        />
                      </div>
                    </div>
                  )}

                  {cartError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      {cartError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#EFECE6] bg-[#FAF9F6] px-6 py-5">
                <div className="mb-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#57534E]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">KES {subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">
                      KES {deliveryFee.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E6E4DD] pt-2.5 text-sm font-bold text-[#141413]">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums">KES {total.toLocaleString()}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCheckout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D4A45] py-3 text-sm font-semibold text-white transition hover:bg-[#093834] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : payMethod === "card" ? (
                    <CreditCard className="h-4 w-4" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  {submitting
                    ? "Initiating Payment..."
                    : payMethod === "card"
                    ? `Pay KES ${total.toLocaleString()} by Card`
                    : `Pay KES ${total.toLocaleString()} via M-Pesa`}
                </button>

                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-[#8A857E]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0D4A45]" />
                  Your phone and address stay private after delivery
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blocking Payment Confirmation Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#E6E4DD] bg-white p-6 text-center shadow-xl">
            {paymentModal.status === "WAITING" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF3F2] text-[#0D4A45]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-[#141413]">
                  Check Your Phone for M-Pesa
                </h3>
                <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#0D4A45]">
                  KES {paymentModal.amount.toLocaleString()} · {paymentModal.phone}
                </p>
                <p className="mt-3 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#57534E]">
                  {paymentModal.message}
                </p>
                <div className="mt-5 space-y-2">
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void checkPaymentStatus(paymentModal.checkoutRequestId)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D4A45] py-2.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
                  >
                    {checkingStatus && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    I've Completed Payment
                  </button>
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void approveSimulated()}
                    className="w-full rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    Confirm Demo Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentModal(null)}
                    className="w-full rounded-xl border border-[#E6E4DD] py-2.5 text-xs font-semibold text-[#57534E] transition hover:bg-[#F6F5F1]"
                  >
                    Cancel &amp; Return to Basket
                  </button>
                </div>
              </>
            )}

            {paymentModal.status === "PAID" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-[#141413]">Order Confirmed</h3>
                {paymentModal.receipt && (
                  <p className="mt-1 font-mono text-xs font-semibold text-[#0D4A45]">
                    Receipt {paymentModal.receipt}
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  {paymentModal.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    useAppStore.getState().clearCart();
                    setPaymentModal(null);
                    onSwitchTab("orders");
                  }}
                  className="mt-6 w-full rounded-xl bg-[#0D4A45] py-2.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
                >
                  Open Live Tracking Map
                </button>
              </>
            )}

            {paymentModal.status === "FAILED" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <XCircle className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-[#141413]">
                  Payment Not Completed
                </h3>
                <p className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {paymentModal.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModal(null);
                    setCartOpen(true);
                  }}
                  className="mt-5 w-full rounded-xl bg-[#141413] py-2.5 text-xs font-semibold text-white transition hover:bg-[#292826]"
                >
                  Return to Basket
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
