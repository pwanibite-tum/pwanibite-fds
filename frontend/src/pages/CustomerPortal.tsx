import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  LifeBuoy,
  Loader2,
  LocateFixed,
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
import {
  FastDeliveryIllustration,
  FreshCheckoutIllustration,
  HeroWaveBottom,
  PwaniBiteLogo,
  RestaurantsIllustration,
} from "../components/GlovoIllustrations";
import LiveTrackingMap from "../components/LiveTrackingMap";
import { useAppStore } from "../store/useAppStore";
import { MenuItem, Order, OrderStatus, Restaurant, UserRole } from "../types";

interface CustomerPortalProps {
  activeTab: "browse" | "orders";
  onSwitchTab: (tab: "browse" | "orders") => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onOpenAuth: (mode?: "login" | "register", role?: UserRole) => void;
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
  { key: "IN_TRANSIT", label: "On the Way" },
  { key: "DELIVERED", label: "Delivered" },
];

const CATEGORIES = ["All", "Main Dishes", "Wraps", "Snacks", "Drinks"];

const COASTAL_BUBBLES = [
  {
    name: "Swahili Biryani",
    query: "biryani",
    image:
      "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=420&q=80",
  },
  {
    name: "Nyama Grill",
    query: "grill",
    image:
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=420&q=80",
  },
  {
    name: "Shawarma & Wraps",
    query: "shawarma",
    image:
      "https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=420&q=80",
  },
  {
    name: "Fresh Juices",
    query: "drink",
    image:
      "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?auto=format&fit=crop&w=420&q=80",
  },
  {
    name: "Coastal Snacks",
    query: "snack",
    image:
      "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=420&q=80",
  },
  {
    name: "Seafood & Pilau",
    query: "pilau",
    image:
      "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=420&q=80",
  },
];

const MOMBASA_ZONES = [
  "Tudor",
  "TUM Main Campus",
  "Nyali",
  "Mombasa Island",
  "Kizingo",
  "Bamburi",
  "Kongowea",
  "Mtwapa",
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  PLACED: "bg-neutral-100 text-neutral-700",
  PAID: "bg-[#E7F6F0] text-[#0F8A5F]",
  PREPARING: "bg-[#FFF3EC] text-[#9A6700]",
  READY: "bg-sky-50 text-sky-700",
  IN_TRANSIT: "bg-[#FCEAE0] text-[#B5371F]",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-700",
};

export default function CustomerPortal({
  activeTab,
  onSwitchTab,
  cartOpen,
  setCartOpen,
  searchQuery,
  setSearchQuery,
  onOpenAuth,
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

  const [showStickyAddressBar, setShowStickyAddressBar] = useState(false);
  const [locating, setLocating] = useState(false);
  const [userCoords, setUserCoords] = useState<[number, number]>([-4.0369, 39.6695]);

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

  useEffect(() => {
    if (user?.phone && !phone) setPhone(user.phone);
  }, [user?.phone]);

  // Show Glovo compact yellow address bar once user scrolls past hero
  useEffect(() => {
    const onScroll = () => {
      setShowStickyAddressBar(window.scrollY > 380);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const loadRestaurants = async (lat = userCoords[0], lng = userCoords[1]) => {
    setLoadingRestaurants(true);
    setRestaurantsError("");
    setSlowLoad(false);

    const slowTimer = window.setTimeout(() => setSlowLoad(true), 3500);

    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await api.get<{ restaurants: Restaurant[] }>(
            `/restaurants?lat=${lat}&lng=${lng}`,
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
              "We couldn't load nearby kitchens right now. Tap below to try again."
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [selectedRest]);

  // Guarantee cart clears whenever payment settles
  useEffect(() => {
    if (paymentModal?.status === "PAID") {
      useAppStore.getState().clearCart();
    }
  }, [paymentModal?.status]);

  // WebSocket + 4s fallback polling for pending M-Pesa payment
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
        } else if (
          data.event === "order:status_updated" &&
          (st === "CANCELLED" || st === "FAILED")
        ) {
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
                  message:
                    res.data.message || "Payment was not completed. Your basket is still saved.",
                }
              : null
          );
        }
      } catch {
        // retry next tick
      }
    }, 4000);

    return () => {
      active = false;
      ws.close();
      window.clearInterval(pollId);
    };
  }, [paymentModal?.orderId, paymentModal?.checkoutRequestId, paymentModal?.status]);

  // Live WebSocket tracking for active order & rider location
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
        // ignore
      }
    };
    return () => ws.close();
  }, [trackedOrderId, activeTab]);

  const handleUseCurrentLocation = () => {
    setLocating(true);
    if (!navigator.geolocation) {
      setAddress("TUM Main Gate, Tudor, Mombasa");
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserCoords(next);
        setAddress("Current Location · Mombasa");
        setLocating(false);
        void loadRestaurants(next[0], next[1]);
        document.getElementById("nearby-kitchens")?.scrollIntoView({ behavior: "smooth" });
      },
      () => {
        setAddress("TUM Main Gate, Tudor, Mombasa");
        setLocating(false);
        document.getElementById("nearby-kitchens")?.scrollIntoView({ behavior: "smooth" });
      },
      { timeout: 6000 }
    );
  };

  const scrollToKitchens = () => {
    document.getElementById("nearby-kitchens")?.scrollIntoView({ behavior: "smooth" });
  };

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
    if (!user) {
      setCartOpen(false);
      onOpenAuth("login", "customer");
      return;
    }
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
            delivery_lat: userCoords[0],
            delivery_lng: userCoords[1],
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
          message: `Card payment approved. Your receipt has been emailed to ${user.email}.`,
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
        delivery_lat: userCoords[0],
        delivery_lng: userCoords[1],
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
        message: `We sent an M-Pesa payment prompt to ${res.data.phone}. Enter your M-Pesa PIN on your phone to confirm your order.`,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Payment could not be started. Please try again.";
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
      setReviewMsg("Thank you for rating your meal!");
      setRatingComment("");
      await loadRestaurants();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "You already rated this order.";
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
    setTicketMsg("Support request received. Our Mombasa team will follow up shortly.");
  };

  const getQtyInCart = (itemId: string) => cart.find((c) => c.item.id === itemId)?.quantity || 0;
  const trackedOrder = orders.find((o) => o.id === trackedOrderId) || orders[0];

  return (
    <div className="bg-white">
      {activeTab === "orders" ? (
        /* ==================== ORDERS & LIVE TRACKING VIEW ==================== */
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-xs font-bold text-[#16252B] transition hover:bg-neutral-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Kitchens
              </button>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#16252B]">
                  Your Orders
                </h1>
                <p className="text-xs text-[#5E6B71]">
                  Follow your meal from the kitchen right to your door
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FCEAE0] px-4 text-xs font-bold text-[#C94026] transition hover:bg-[#F8D8C6]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-3xl border border-neutral-200 bg-[#FAFAFA] px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3EC] text-[#16252B]">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-[#16252B]">No orders yet</h2>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[#5E6B71]">
                Order from your favourite Mombasa kitchen with M-Pesa or card to track delivery live.
              </p>
              <button
                type="button"
                onClick={() => onSwitchTab("browse")}
                className="mt-6 rounded-full bg-[#C94026] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#AD341D]"
              >
                Explore Restaurants
              </button>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-4">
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
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        selected
                          ? "border-[#C94026] bg-[#FFF5F0] ring-1 ring-[#C94026]"
                          : "border-neutral-200 bg-white hover:border-neutral-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#16252B]">
                          {o.restaurant_name}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            STATUS_BADGE[o.status]
                          }`}
                        >
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums text-[#5E6B71]">
                        <span>#{o.id.slice(0, 8).toUpperCase()}</span>
                        <span className="font-bold text-[#16252B]">
                          KES {o.total_kes.toLocaleString()}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {trackedOrder && (
                <div className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-100 pb-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#C94026]">
                          #{trackedOrder.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            STATUS_BADGE[trackedOrder.status]
                          }`}
                        >
                          {trackedOrder.status.replace("_", " ")}
                        </span>
                      </div>
                      <h2 className="mt-1 text-2xl font-extrabold text-[#16252B]">
                        {trackedOrder.restaurant_name}
                      </h2>
                      <p className="mt-1 text-xs text-[#5E6B71]">
                        Delivering to {trackedOrder.delivery_address}
                        {trackedOrder.rider_name ? ` · Rider: ${trackedOrder.rider_name}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setTicketOpen((v) => !v)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 text-xs font-bold text-[#16252B] hover:bg-neutral-50"
                      >
                        <LifeBuoy className="h-3.5 w-3.5 text-[#C94026]" />
                        Help
                      </button>
                      <div className="text-right">
                        <p className="font-mono text-lg font-extrabold tabular-nums text-[#16252B]">
                          KES {trackedOrder.total_kes.toLocaleString()}
                        </p>
                        <p className="text-[11px] font-semibold text-[#C94026]">
                          {trackedOrder.mpesa_receipt ? `Ref ${trackedOrder.mpesa_receipt}` : "Paid"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 5-Stage Progress */}
                  <div className="grid grid-cols-5 gap-2">
                    {ORDER_STEPS.map((st, idx) => {
                      const curIdx = ORDER_STEPS.findIndex((x) => x.key === trackedOrder.status);
                      const done = idx <= curIdx || trackedOrder.status === "DELIVERED";
                      return (
                        <div key={st.key} className="text-center">
                          <div className="flex items-center gap-1">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                                done
                                  ? "bg-[#C94026] text-white"
                                  : "bg-neutral-100 text-neutral-400"
                              }`}
                            >
                              {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                            </span>
                            <div
                              className={`h-1 flex-1 rounded-full ${
                                idx < curIdx ? "bg-[#C94026]" : "bg-neutral-200"
                              }`}
                            />
                          </div>
                          <p
                            className={`mt-1.5 text-left text-[11px] font-bold ${
                              done ? "text-[#16252B]" : "text-neutral-400"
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
                    <div className="space-y-3 rounded-2xl bg-[#FFF3EC] p-4">
                      <p className="text-xs font-extrabold text-[#16252B]">
                        Report an Issue With This Order
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <select
                          value={ticketCat}
                          onChange={(e) => setTicketCat(e.target.value)}
                          className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold"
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
                          placeholder="Tell us what happened..."
                          className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void submitSupportTicket(trackedOrder.id)}
                          className="rounded-full bg-[#C94026] px-5 py-2 text-xs font-bold text-white hover:bg-[#AD341D]"
                        >
                          Submit
                        </button>
                      </div>
                    </div>
                  )}

                  {ticketMsg && (
                    <p className="rounded-2xl bg-[#FCEAE0] px-4 py-3 text-xs font-bold text-[#C94026]">
                      {ticketMsg}
                    </p>
                  )}

                  <div className="rounded-2xl bg-neutral-50 p-4">
                    <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#5E6B71]">
                      Order Summary
                    </h3>
                    <div className="divide-y divide-neutral-200/70 text-sm">
                      {(trackedOrder.items || []).map((it) => (
                        <div key={it.id} className="flex justify-between py-2">
                          <span className="text-[#16252B]">
                            <strong className="mr-1.5 text-[#C94026]">{it.quantity}×</strong>
                            {it.item_name}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#16252B]">
                            KES {(it.unit_price_kes * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {trackedOrder.status === "DELIVERED" && (
                    <div className="rounded-2xl border border-[#FCE5D4] bg-[#FFF7F2] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-extrabold text-[#16252B]">Rate Your Delivery</p>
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
                                className={`h-5 w-5 ${
                                  n <= ratingVal
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-neutral-300"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          placeholder="How was your meal?"
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          className="flex-1 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs outline-none focus:border-[#C94026]"
                        />
                        <button
                          type="button"
                          onClick={() => void submitReview(trackedOrder.id)}
                          className="rounded-full bg-[#C94026] px-5 py-2 text-xs font-bold text-white hover:bg-[#AD341D]"
                        >
                          Send Rating
                        </button>
                      </div>
                      {reviewMsg && (
                        <p className="mt-2 text-xs font-bold text-[#C94026]">{reviewMsg}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : !selectedRest ? (
        /* ==================== GLOVO-STYLE LANDING & STOREFRONT ==================== */
        <div>
          {/* Compact Sticky Yellow Address Bar (Appears on Scroll Like Glovo) */}
          {showStickyAddressBar && (
            <div className="fixed left-0 right-0 top-16 z-20 bg-[#FCE5D4] px-4 pb-4 pt-2 shadow-md">
              <div className="mx-auto max-w-2xl text-center">
                <p className="mb-2 text-sm font-extrabold text-[#16252B]">
                  Enter your address to know{" "}
                  <span className="glovo-white-highlight">what&apos;s near you</span>
                </p>
                <div className="flex items-center rounded-2xl bg-white px-4 py-2.5 shadow-sm">
                  <MapPin className="mr-2.5 h-4 w-4 shrink-0 text-[#5E6B71]" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="What's your address?"
                    className="w-full bg-transparent text-sm text-[#16252B] outline-none placeholder:text-neutral-400"
                  />
                  <button
                    type="button"
                    onClick={scrollToKitchens}
                    aria-label="Search nearby"
                    className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#16252B] transition hover:bg-neutral-100"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 1. SIGNATURE GLOVO YELLOW HERO */}
          <section className="relative overflow-hidden bg-[#FCE5D4]">
            <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-6 sm:px-6 lg:grid-cols-12 lg:pb-16 lg:pt-10">
              {/* Left Floating Food Composition */}
              <div className="relative mx-auto flex max-w-md items-center justify-center lg:col-span-5">
                <div className="relative">
                  {/* Soft glow circle behind dish */}
                  <div className="absolute -inset-4 rounded-full bg-white/30 blur-2xl" />
                  <div className="animate-hero-float relative overflow-hidden rounded-full border-8 border-white/80 shadow-2xl">
                    <img
                      src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=760&q=85"
                      alt="Fresh burger and coastal meals delivered fast"
                      className="h-64 w-64 object-cover sm:h-80 sm:w-80"
                    />
                  </div>
                  {/* Floating Delivery ETA Chip */}
                  <div className="absolute -bottom-3 -left-4 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#16252B] shadow-lg">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FCEAE0] text-[#C94026]">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    <span>15–25 min delivery</span>
                  </div>
                  {/* Floating Coastal Favorite Chip */}
                  <div className="absolute -right-3 top-6 flex items-center gap-1.5 rounded-full bg-[#163844] px-3.5 py-1.5 text-xs font-bold text-white shadow-lg">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>4.9 Mombasa Top</span>
                  </div>
                </div>
              </div>

              {/* Right Headline & Glovo Address Input */}
              <div className="text-center lg:col-span-7 lg:text-left">
                <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-[#16252B] sm:text-5xl lg:text-6xl">
                  Food delivery and more
                </h1>
                <p className="mt-4 text-base font-bold text-[#16252B]/90 sm:text-lg">
                  Biryanis, grills, snacks, cold drinks, anything!
                </p>

                {/* Glovo White Address Pill */}
                <div className="mx-auto mt-7 flex max-w-xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-lg sm:flex-row sm:items-center lg:mx-0">
                  <div className="flex flex-1 items-center px-3 py-2">
                    <MapPin className="mr-2.5 h-5 w-5 shrink-0 text-[#5E6B71]" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="What's your address?"
                      className="w-full bg-transparent text-sm font-medium text-[#16252B] outline-none placeholder:text-neutral-400"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseCurrentLocation}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FCEAE0] px-5 py-3 text-xs font-extrabold text-[#C94026] transition hover:bg-[#F8D8C6] disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LocateFixed className="h-4 w-4" />
                    )}
                    <span>Use current location</span>
                  </button>
                </div>

                {/* Quick Zone Chips */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  {["TUM Main Gate", "Tudor", "Nyali", "Mombasa Island"].map((zone) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => {
                        setAddress(`${zone}, Mombasa`);
                        scrollToKitchens();
                      }}
                      className="rounded-full bg-black/10 px-3 py-1 text-xs font-bold text-[#16252B] transition hover:bg-black/15"
                    >
                      {zone}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <HeroWaveBottom fill="#FFFFFF" />
          </section>

          {/* 2. TOP RESTAURANTS & CATEGORIES (GLOVO CIRCULAR BUBBLE GRID) */}
          <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
            <h2 className="text-center text-2xl font-extrabold tracking-tight text-[#16252B] sm:text-3xl">
              Top restaurants and more in Mombasa
            </h2>

            <div className="mt-9 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 md:grid-cols-4">
              {/* Live Restaurants First as Glovo Circles */}
              {restaurants.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRest(r);
                    setSelectedCategory("All");
                    setSearchQuery("");
                  }}
                  className="group flex flex-col items-center focus:outline-none"
                >
                  <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                    <img
                      src={
                        r.banner_url ||
                        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=420&q=80"
                      }
                      alt={r.name}
                      className="h-full w-full rounded-full object-cover shadow-md ring-4 ring-white transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute -bottom-2 left-1/2 max-w-[150px] -translate-x-1/2 truncate rounded-full bg-[#FFF3EC] px-3.5 py-1 text-xs font-extrabold text-[#16252B] shadow-sm transition group-hover:bg-[#C94026] group-hover:text-white">
                      {r.name}
                    </span>
                  </div>
                </button>
              ))}

              {/* Curated Coastal Craving Circles */}
              {COASTAL_BUBBLES.slice(0, Math.max(2, 8 - restaurants.length)).map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => {
                    setSearchQuery(b.query);
                    scrollToKitchens();
                  }}
                  className="group flex flex-col items-center focus:outline-none"
                >
                  <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                    <img
                      src={b.image}
                      alt={b.name}
                      className="h-full w-full rounded-full object-cover shadow-md ring-4 ring-white transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FFF3EC] px-3.5 py-1 text-xs font-extrabold text-[#16252B] shadow-sm transition group-hover:bg-[#C94026] group-hover:text-white">
                      {b.name}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 3. LIVE NEARBY KITCHENS SECTION */}
          <section
            id="nearby-kitchens"
            className="mx-auto max-w-6xl scroll-mt-36 px-4 py-10 sm:px-6"
          >
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#16252B]">
                  Open kitchens near you
                </h2>
                <p className="mt-1 text-sm text-[#5E6B71]">
                  Tap any kitchen to browse the full menu and order with M-Pesa or card
                </p>
              </div>

              <div className="flex w-full items-center rounded-full border border-neutral-300 bg-neutral-50 px-4 py-2.5 transition focus-within:border-[#C94026] focus-within:bg-white sm:w-80">
                <Search className="h-4 w-4 shrink-0 text-[#5E6B71]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, shawarma, kitchens..."
                  className="w-full bg-transparent px-2.5 text-sm text-[#16252B] outline-none placeholder:text-neutral-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="rounded-full p-0.5 text-neutral-400 hover:text-[#16252B]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {loadingRestaurants ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FCE5D4]/50 bg-[#FFF7F2] px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#C94026]" />
                    <div>
                      <p className="text-xs font-extrabold text-[#16252B]">Loading kitchens...</p>
                      {slowLoad && (
                        <p className="text-[11px] text-[#5E6B71]">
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#C94026] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#AD341D]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  )}
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="overflow-hidden rounded-3xl border border-neutral-200 bg-white"
                    >
                      <div className="aspect-[16/10] animate-pulse bg-neutral-100" />
                      <div className="space-y-2.5 p-5">
                        <div className="h-4 w-2/3 animate-pulse rounded-full bg-neutral-200" />
                        <div className="h-3 w-1/3 animate-pulse rounded-full bg-neutral-100" />
                        <div className="h-3 w-full animate-pulse rounded-full bg-neutral-100" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : restaurantsError ? (
              <div className="rounded-3xl border border-red-200 bg-red-50/70 px-6 py-10 text-center">
                <XCircle className="mx-auto h-9 w-9 text-red-500" />
                <h3 className="mt-3 text-base font-extrabold text-[#16252B]">
                  Couldn&apos;t load kitchens right now
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#5E6B71]">{restaurantsError}</p>
                <button
                  type="button"
                  onClick={() => void loadRestaurants()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#C94026] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#AD341D]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try Again
                </button>
              </div>
            ) : filteredRestaurants.length === 0 ? (
              <div className="rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-12 text-center">
                <Store className="mx-auto h-9 w-9 text-neutral-400" />
                <p className="mt-3 text-sm font-bold text-[#16252B]">
                  No kitchens matched &ldquo;{searchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-3 rounded-full bg-[#C94026] px-5 py-2 text-xs font-bold text-white hover:bg-[#AD341D]"
                >
                  Show all open kitchens
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredRestaurants.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRest(r);
                      setSelectedCategory("All");
                      setSearchQuery("");
                    }}
                    className="group flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-100">
                      <img
                        src={
                          r.banner_url ||
                          "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80"
                        }
                        alt={r.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute left-3 top-3 rounded-full bg-[#163844] px-3 py-1 text-[11px] font-extrabold text-white shadow-sm">
                        KES {r.delivery_fee_kes} delivery
                      </div>
                      <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[#16252B] shadow-sm">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {r.avg_rating.toFixed(1)}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <h3 className="text-lg font-extrabold text-[#16252B] transition group-hover:text-[#C94026]">
                          {r.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-bold text-[#C94026]">{r.cuisine_type}</p>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5E6B71]">
                          {r.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs font-bold text-[#5E6B71]">
                        <span className="inline-flex items-center gap-1 text-[#16252B]">
                          <Clock className="h-3.5 w-3.5 text-[#C94026]" />
                          15–25 min
                        </span>
                        <span className="font-mono tabular-nums">
                          {r.distance_meters != null
                            ? `${(r.distance_meters / 1000).toFixed(1)} km away`
                            : r.city}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 4. "ANYTHING DELIVERED" 3-COLUMN CUSTOM ILLUSTRATED SECTION (LIKE GLOVO) */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#16252B]">
              Anything delivered
            </h2>

            <div className="mt-12 grid gap-10 md:grid-cols-3">
              <div className="text-center">
                <RestaurantsIllustration />
                <h3 className="mt-5 text-xl font-extrabold text-[#16252B]">
                  Your city&apos;s top restaurants
                </h3>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/85">
                  With a great variety of local kitchens you can order your favourite coastal meals
                  or <span className="glovo-highlight">explore new restaurants nearby!</span>
                </p>
              </div>

              <div className="text-center">
                <FastDeliveryIllustration />
                <h3 className="mt-5 text-xl font-extrabold text-[#16252B]">Fast delivery</h3>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/85">
                  Like a flash! Order fresh meals from Tudor to Mombasa Island and{" "}
                  <span className="glovo-highlight">receive it in minutes</span> right at your gate.
                </p>
              </div>

              <div className="text-center">
                <FreshCheckoutIllustration />
                <h3 className="mt-5 text-xl font-extrabold text-[#16252B]">
                  Easy M-Pesa &amp; live tracking
                </h3>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/85">
                  Pay smoothly with <span className="glovo-highlight">M-Pesa or card checkout</span>{" "}
                  and follow your rider on a live map all the way to your door.
                </p>
              </div>
            </div>

            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={scrollToKitchens}
                className="rounded-full bg-[#C94026] px-8 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#AD341D]"
              >
                Explore kitchens around you
              </button>
            </div>
          </section>

          {/* 5. "LET'S DO IT TOGETHER" 3-COLUMN PARTNER SECTION (LIKE GLOVO) */}
          <section className="relative bg-[#F3F7F8] pt-4">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
              <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#16252B]">
                Let&apos;s do it together
              </h2>

              <div className="mt-12 grid gap-10 md:grid-cols-3">
                {/* Become a Rider */}
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-48 w-48">
                    <div className="absolute -bottom-2 -left-2 h-44 w-44 rounded-full bg-[#163844]" />
                    <img
                      src="https://images.unsplash.com/photo-1617347454431-f49d7ff5c3b1?auto=format&fit=crop&w=500&q=80"
                      alt="Become a delivery rider"
                      className="relative h-48 w-48 rounded-full border-4 border-white object-cover shadow-md"
                    />
                  </div>
                  <h3 className="mt-6 text-2xl font-extrabold text-[#16252B]">Become a rider</h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/80">
                    Enjoy flexibility, freedom and competitive earnings by delivering across Mombasa
                    with PwaniBite.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register", "rider")}
                    className="mt-6 rounded-full bg-[#C94026] px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#AD341D]"
                  >
                    Register here
                  </button>
                </div>

                {/* Register Your Business */}
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-48 w-48">
                    <div className="absolute -bottom-2 -right-2 h-44 w-44 rounded-full bg-[#163844]" />
                    <img
                      src="https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=500&q=80"
                      alt="Register your restaurant business"
                      className="relative h-48 w-48 rounded-full border-4 border-white object-cover shadow-md"
                    />
                  </div>
                  <h3 className="mt-6 text-2xl font-extrabold text-[#16252B]">
                    Register your business
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/80">
                    Grow with PwaniBite! Keep your menu updated in seconds, manage orders smoothly,
                    and reach hungry customers nearby.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register", "vendor")}
                    className="mt-6 rounded-full bg-[#C94026] px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#AD341D]"
                  >
                    Register here
                  </button>
                </div>

                {/* Campus & Community */}
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-48 w-48">
                    <div className="absolute -left-2 -top-2 h-44 w-44 rounded-full bg-[#163844]" />
                    <img
                      src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=500&q=80"
                      alt="Join PwaniBite community"
                      className="relative h-48 w-48 rounded-full border-4 border-white object-cover shadow-md"
                    />
                  </div>
                  <h3 className="mt-6 text-2xl font-extrabold text-[#16252B]">
                    Join our community
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#16252B]/80">
                    Hungry on campus or at home in Mombasa? Create a free account in seconds and
                    enjoy piping hot local favourites.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register", "customer")}
                    className="mt-6 rounded-full bg-[#C94026] px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#AD341D]"
                  >
                    Register here
                  </button>
                </div>
              </div>
            </div>

            <HeroWaveBottom fill="#13262F" />
          </section>

          {/* 6. DARK GLOVO FOOTER */}
          <footer className="bg-[#13262F] text-white">
            <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6">
              <div className="mb-8">
                <PwaniBiteLogo light size="lg" />
              </div>

              <div className="grid gap-8 border-b border-white/10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <h4 className="text-sm font-extrabold text-white">Let&apos;s do it together</h4>
                  <ul className="mt-3 space-y-2 text-xs text-neutral-300">
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("register", "vendor")}
                        className="hover:text-[#F9C6A8]"
                      >
                        PwaniBite for Partners
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("register", "rider")}
                        className="hover:text-[#F9C6A8]"
                      >
                        Couriers &amp; Riders
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("register", "customer")}
                        className="hover:text-[#F9C6A8]"
                      >
                        Campus Ordering
                      </button>
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-extrabold text-white">Mombasa Areas We Deliver</h4>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {MOMBASA_ZONES.map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => {
                          setAddress(`${z}, Mombasa`);
                          scrollToKitchens();
                        }}
                        className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-neutral-200 transition hover:bg-[#C94026] hover:text-white"
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-extrabold text-white">Customer Support</h4>
                  <ul className="mt-3 space-y-2 text-xs text-neutral-300">
                    <li>Live M-Pesa &amp; Card Receipts</li>
                    <li>Real-Time Delivery Tracking</li>
                    <li>Kenya Data Protection Act (2019) Compliant</li>
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-extrabold text-white">Ready to order?</h4>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                    Fresh coastal dishes from independent Mombasa kitchens straight to your door.
                  </p>
                  <button
                    type="button"
                    onClick={scrollToKitchens}
                    className="mt-4 rounded-full bg-[#C94026] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#AD341D]"
                  >
                    Order Now
                  </button>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                <span>&copy; {new Date().getFullYear()} PwaniBite Mombasa. All rights reserved.</span>
                <span>Made for independent coastal kitchens</span>
              </div>
            </div>
          </footer>
        </div>
      ) : (
        /* ==================== RESTAURANT MENU STOREFRONT ==================== */
        <div className="min-h-screen bg-[#FAFAFA] pb-24">
          {/* Restaurant Hero Banner */}
          <div className="relative h-52 w-full overflow-hidden bg-neutral-200 sm:h-64">
            <img
              src={
                selectedRest.banner_url ||
                "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80"
              }
              alt={selectedRest.name}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/15" />
            <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-between px-4 py-5 sm:px-6">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRest(null);
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#16252B] shadow-md transition hover:bg-[#FCE5D4]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  All Kitchens
                </button>
              </div>
              <div className="text-white">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#C94026] px-3 py-0.5 text-[11px] font-extrabold text-white">
                    {selectedRest.cuisine_type}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold backdrop-blur">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {selectedRest.avg_rating.toFixed(1)}
                  </span>
                </div>
                <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  {selectedRest.name}
                </h1>
                <p className="mt-1 text-xs text-white/85 sm:text-sm">
                  {selectedRest.street_address} · Delivery KES {selectedRest.delivery_fee_kes} ·
                  15–25 min
                </p>
              </div>
            </div>
          </div>

          {/* Menu + Sticky Glovo Desktop Order Column */}
          <div className="mx-auto mt-6 grid max-w-6xl gap-7 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              {/* Category Pills & Dish Search */}
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                          active
                            ? "bg-[#163844] text-white shadow-xs"
                            : "bg-white text-[#5E6B71] ring-1 ring-neutral-200 hover:text-[#16252B]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center rounded-full border border-neutral-200 bg-white px-3.5 py-2 sm:w-56">
                  <Search className="h-3.5 w-3.5 text-[#5E6B71]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search menu..."
                    className="w-full bg-transparent px-2 text-xs outline-none"
                  />
                </div>
              </div>

              {loadingMenu ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-xs font-bold text-[#16252B] shadow-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-[#C94026]" />
                    <span>Loading menu...</span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="flex h-32 animate-pulse items-center justify-between rounded-2xl bg-white p-4"
                      >
                        <div className="w-2/3 space-y-2">
                          <div className="h-4 w-36 rounded bg-neutral-200" />
                          <div className="h-3 w-full rounded bg-neutral-100" />
                        </div>
                        <div className="h-24 w-24 rounded-2xl bg-neutral-200" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : menuError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
                  <p className="text-sm font-extrabold text-[#16252B]">Couldn&apos;t load menu</p>
                  <p className="mt-1 text-xs text-[#5E6B71]">{menuError}</p>
                  <button
                    type="button"
                    onClick={() => void loadMenu(selectedRest.id)}
                    className="mt-4 rounded-full bg-[#C94026] px-5 py-2 text-xs font-bold text-white"
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {filteredMenu.map((m) => {
                    const qty = getQtyInCart(m.id);
                    return (
                      <div
                        key={m.id}
                        className={`flex items-stretch justify-between gap-3 rounded-2xl border bg-white p-4 transition ${
                          !m.in_stock
                            ? "border-neutral-200 opacity-55"
                            : qty > 0
                            ? "border-[#C94026] shadow-md"
                            : "border-neutral-200/80 hover:border-neutral-300 hover:shadow-sm"
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <h3 className="text-sm font-extrabold text-[#16252B]">{m.name}</h3>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5E6B71]">
                              {m.description}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            <span className="font-mono text-sm font-extrabold tabular-nums text-[#16252B]">
                              KES {m.price_kes.toLocaleString()}
                            </span>
                            {!m.in_stock && (
                              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-500">
                                Sold out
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
                            className="h-full w-full rounded-2xl object-cover"
                          />
                          {m.in_stock && (
                            <div className="absolute -bottom-2 -right-2">
                              {qty > 0 ? (
                                <div className="flex items-center gap-1 rounded-full bg-[#C94026] p-0.5 text-white shadow-md">
                                  <button
                                    type="button"
                                    onClick={() => updateQty(m.id, -1)}
                                    aria-label="Decrease quantity"
                                    className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/15"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="min-w-[18px] text-center font-mono text-xs font-extrabold">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateQty(m.id, 1)}
                                    aria-label="Increase quantity"
                                    className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/15"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addToCart(m)}
                                  aria-label={`Add ${m.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FCEAE0] text-[#C94026] shadow-md ring-2 ring-white transition hover:bg-[#C94026] hover:text-white"
                                >
                                  <Plus className="h-4 w-4 stroke-[2.5]" />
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

            {/* Sticky Desktop "Your Order" Glovo Card */}
            <aside className="hidden lg:col-span-4 lg:block">
              <div className="sticky top-24 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
                <h2 className="text-center text-xl font-extrabold text-[#16252B]">Your order</h2>

                {cart.length === 0 ? (
                  <div className="py-10 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF3EC] text-[#16252B]">
                      <ShoppingBag className="h-7 w-7" />
                    </div>
                    <p className="mt-4 text-xs leading-relaxed text-[#5E6B71]">
                      You haven&apos;t added any dishes yet. Tap the{" "}
                      <strong className="text-[#C94026]">+</strong> button on any meal to start your
                      order.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                      {cart.map((c) => (
                        <div
                          key={c.item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#16252B]">{c.item.name}</p>
                            <p className="font-mono text-[11px] text-[#5E6B71]">
                              KES {(c.item.price_kes * c.quantity).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 rounded-full bg-neutral-100 p-0.5">
                            <button
                              type="button"
                              onClick={() => updateQty(c.item.id, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#16252B] shadow-xs"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-4 text-center font-mono font-bold">
                              {c.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(c.item.id, 1)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#16252B] shadow-xs"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5 border-t border-neutral-100 pt-3 text-xs">
                      <div className="flex justify-between text-[#5E6B71]">
                        <span>Subtotal</span>
                        <span className="font-mono">KES {subtotal.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-[#5E6B71]">
                        <span>Delivery</span>
                        <span className="font-mono">KES {deliveryFee.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between pt-2 text-sm font-extrabold text-[#16252B]">
                        <span>Total</span>
                        <span className="font-mono">KES {total.toLocaleString()}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCartOpen(true)}
                      className="w-full rounded-full bg-[#C94026] py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#AD341D]"
                    >
                      Order {cartCount} for KES {total.toLocaleString()}
                    </button>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* Mobile Floating Green Order Bar */}
      {activeTab === "browse" && cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 lg:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-full bg-[#C94026] px-6 py-4 text-white shadow-2xl transition hover:bg-[#AD341D]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#163844] px-1.5 font-mono text-xs font-extrabold text-white">
                {cartCount}
              </span>
              <span className="text-sm font-extrabold">View Your Order</span>
            </div>
            <span className="font-mono text-sm font-extrabold tabular-nums">
              KES {total.toLocaleString()}
            </span>
          </button>
        </div>
      )}

      {/* Slide-Over Checkout Basket Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#16252B]/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#16252B]">Checkout</h2>
                {cartRest && <p className="text-xs text-[#5E6B71]">{cartRest.name}</p>}
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close basket"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-[#16252B] hover:bg-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cart.length === 0 ? (
                <div className="py-20 text-center">
                  <ShoppingBag className="mx-auto h-10 w-10 text-neutral-300" />
                  <p className="mt-3 text-sm font-bold text-[#16252B]">Your basket is empty</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="divide-y divide-neutral-100">
                    {cart.map((c) => (
                      <div key={c.item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#16252B]">{c.item.name}</p>
                          <p className="font-mono text-xs text-[#5E6B71]">
                            KES {c.item.price_kes.toLocaleString()} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-full bg-neutral-100 p-1">
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#16252B] shadow-xs"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-extrabold">
                            {c.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(c.item.id, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#16252B] shadow-xs"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#16252B]">
                      Delivery address
                    </label>
                    <div className="flex items-center rounded-2xl border border-neutral-300 px-3.5 py-2.5 focus-within:border-[#C94026]">
                      <MapPin className="mr-2 h-4 w-4 shrink-0 text-[#C94026]" />
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full text-xs font-medium text-[#16252B] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-extrabold text-[#16252B]">
                      Payment method
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPayMethod("mpesa")}
                        className={`flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-bold transition ${
                          payMethod === "mpesa"
                            ? "border-[#C94026] bg-[#FCEAE0] text-[#C94026]"
                            : "border-neutral-200 text-[#5E6B71]"
                        }`}
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        M-Pesa Express
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayMethod("card")}
                        className={`flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-bold transition ${
                          payMethod === "card"
                            ? "border-[#C94026] bg-[#FCEAE0] text-[#C94026]"
                            : "border-neutral-200 text-[#5E6B71]"
                        }`}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Card Payment
                      </button>
                    </div>
                  </div>

                  {payMethod === "mpesa" ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-extrabold text-[#16252B]">
                        Safaricom M-Pesa number
                      </label>
                      <div className="flex items-center rounded-2xl border border-neutral-300 px-3.5 py-2.5 focus-within:border-[#C94026]">
                        <Phone className="mr-2 h-4 w-4 text-[#C94026]" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0722123456"
                          className="w-full font-mono text-xs text-[#16252B] outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="mb-1.5 block text-xs font-extrabold text-[#16252B]">
                          Card number
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="w-full rounded-2xl border border-neutral-300 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-[#C94026]"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-extrabold text-[#16252B]">
                          Expiry
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          className="w-full rounded-2xl border border-neutral-300 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-[#C94026]"
                        />
                      </div>
                    </div>
                  )}

                  {cartError && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                      {cartError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-neutral-100 bg-neutral-50 px-6 py-5">
                <div className="mb-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#5E6B71]">
                    <span>Subtotal</span>
                    <span className="font-mono">KES {subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[#5E6B71]">
                    <span>Delivery fee</span>
                    <span className="font-mono">KES {deliveryFee.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-base font-extrabold text-[#16252B]">
                    <span>Total</span>
                    <span className="font-mono">KES {total.toLocaleString()}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCheckout()}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#AD341D] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : !user ? (
                    <span>Sign in to Complete Order</span>
                  ) : payMethod === "card" ? (
                    <span>Pay KES {total.toLocaleString()} by Card</span>
                  ) : (
                    <span>Pay KES {total.toLocaleString()} via M-Pesa</span>
                  )}
                </button>

                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-[#5E6B71]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C94026]" />
                  Your phone and address stay private after delivery
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment Confirmation Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#16252B]/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 text-center shadow-2xl">
            {paymentModal.status === "WAITING" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FCEAE0] text-[#C94026]">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-[#16252B]">
                  Check Your Phone for M-Pesa
                </h3>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#C94026]">
                  KES {paymentModal.amount.toLocaleString()} · {paymentModal.phone}
                </p>
                <p className="mt-3 rounded-2xl bg-neutral-50 p-4 text-xs leading-relaxed text-[#5E6B71]">
                  {paymentModal.message}
                </p>
                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void checkPaymentStatus(paymentModal.checkoutRequestId)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C94026] py-3 text-sm font-bold text-white hover:bg-[#AD341D]"
                  >
                    {checkingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                    I&apos;ve Completed Payment
                  </button>
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void approveSimulated()}
                    className="w-full rounded-full bg-[#FFF3EC] py-2.5 text-xs font-extrabold text-[#16252B] transition hover:bg-[#FCE5D4]"
                  >
                    Confirm Demo Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentModal(null)}
                    className="w-full rounded-full border border-neutral-200 py-2.5 text-xs font-bold text-[#5E6B71] hover:bg-neutral-50"
                  >
                    Cancel &amp; Return to Basket
                  </button>
                </div>
              </>
            )}

            {paymentModal.status === "PAID" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-[#0F8A5F]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-[#16252B]">Order Confirmed!</h3>
                {paymentModal.receipt && (
                  <p className="mt-1 font-mono text-xs font-bold text-[#C94026]">
                    Receipt {paymentModal.receipt}
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-[#5E6B71]">
                  {paymentModal.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    useAppStore.getState().clearCart();
                    setPaymentModal(null);
                    onSwitchTab("orders");
                  }}
                  className="mt-6 w-full rounded-full bg-[#C94026] py-3.5 text-sm font-extrabold text-white hover:bg-[#AD341D]"
                >
                  Track Live Delivery
                </button>
              </>
            )}

            {paymentModal.status === "FAILED" && (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <XCircle className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-[#16252B]">
                  Payment Not Completed
                </h3>
                <p className="mt-2 rounded-2xl bg-red-50 p-3.5 text-xs text-red-700">
                  {paymentModal.message}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentModal(null);
                    setCartOpen(true);
                  }}
                  className="mt-5 w-full rounded-full bg-[#16252B] py-3 text-sm font-bold text-white"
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
