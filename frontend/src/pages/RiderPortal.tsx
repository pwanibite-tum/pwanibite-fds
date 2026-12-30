import {
  Bike,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Square,
  Store,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import LiveTrackingMap from "../components/LiveTrackingMap";
import { Order, OrderStatus } from "../types";

const ROUTE_WAYPOINTS: [number, number][] = [
  [-4.0365, 39.6692],
  [-4.0368, 39.6691],
  [-4.0371, 39.6689],
  [-4.0374, 39.6688],
  [-4.0378, 39.6686],
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  PLACED: "bg-neutral-100 text-neutral-700",
  PAID: "bg-[#E6F5F2] text-[#00A082]",
  PREPARING: "bg-[#FFF3D6] text-[#9A6700]",
  READY: "bg-sky-50 text-sky-700",
  IN_TRANSIT: "bg-[#FFC244] text-[#1D1D1D]",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-700",
};

export default function RiderPortal() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [streamingOrderId, setStreamingOrderId] = useState<string | null>(null);
  const [currentCoords, setCurrentCoords] = useState<[number, number] | null>(null);
  const [telemetryMsg, setTelemetryMsg] = useState("");
  const stepRef = useRef(0);

  const loadDeliveries = async () => {
    const res = await api.get<{ orders: Order[] }>("/orders");
    const list = res.data.orders || [];
    setOrders(list);
    if (list.length > 0 && !selectedOrderId) {
      const active =
        list.find((o) => o.status === "IN_TRANSIT" || o.status === "READY") || list[0];
      setSelectedOrderId(active.id);
    }
  };

  useEffect(() => {
    void loadDeliveries();
  }, []);

  useEffect(() => {
    if (!streamingOrderId) return;
    const sendStep = async () => {
      const [lat, lng] = ROUTE_WAYPOINTS[stepRef.current % ROUTE_WAYPOINTS.length];
      stepRef.current += 1;
      setCurrentCoords([lat, lng]);
      await api.post("/rider/location", { order_id: streamingOrderId, lat, lng });
      setTelemetryMsg("Sharing your live location with the customer.");
    };
    void sendStep();
    const id = window.setInterval(() => void sendStep(), 5000);
    return () => window.clearInterval(id);
  }, [streamingOrderId]);

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    await api.patch(`/orders/${orderId}/status`, { status });
    if (status === "DELIVERED" && streamingOrderId === orderId) {
      setStreamingOrderId(null);
      setCurrentCoords(null);
    }
    setTelemetryMsg(`Order #${orderId.slice(0, 8).toUpperCase()} updated to ${status}`);
    await loadDeliveries();
  };

  const activeJobsCount = orders.filter(
    (o) => o.status === "READY" || o.status === "IN_TRANSIT"
  ).length;
  const focusedOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#FFC244] p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#00A082] shadow-sm">
            <Bike className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-[#1D1D1D] sm:text-2xl">
                Courier Dispatch
              </h1>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[#00A082]">
                {activeJobsCount} active
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#1D1D1D]/80">
              Nearby delivery assignments · Customer contact details are hidden after drop-off
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold ${
              streamingOrderId ? "bg-[#1D1D1D] text-[#FFC244]" : "bg-white text-[#1D1D1D]"
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${streamingOrderId ? "animate-pulse" : ""}`} />
            <span>{streamingOrderId ? "Sharing Location" : "Location Off"}</span>
          </div>

          <button
            type="button"
            onClick={() => void loadDeliveries()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#00A082] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#00846B]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {telemetryMsg && (
        <div className="rounded-2xl bg-[#E6F5F2] px-4 py-3 text-xs font-bold text-[#00A082]">
          {telemetryMsg}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <Bike className="mx-auto h-10 w-10 text-neutral-300" />
          <h2 className="mt-3 text-base font-extrabold text-[#1D1D1D]">
            No deliveries assigned yet
          </h2>
          <p className="mt-1 text-xs text-[#6E6E6E]">
            New nearby deliveries will appear here as soon as a kitchen marks an order ready.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {orders.map((o) => {
              const isStreaming = streamingOrderId === o.id;
              const isSelected = focusedOrder?.id === o.id;
              return (
                <div
                  key={o.id}
                  onClick={() => setSelectedOrderId(o.id)}
                  className={`cursor-pointer rounded-3xl border bg-white p-5 transition ${
                    isSelected
                      ? "border-[#00A082] shadow-md ring-1 ring-[#00A082]"
                      : "border-neutral-200 hover:border-neutral-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#00A082]">
                        #{o.id.slice(0, 8).toUpperCase()}
                      </span>
                      <h3 className="mt-0.5 text-lg font-extrabold text-[#1D1D1D]">
                        {o.restaurant_name}
                      </h3>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase ${
                        STATUS_BADGE[o.status]
                      }`}
                    >
                      {o.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 rounded-2xl bg-neutral-50 p-4 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#00A082]" />
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-[#6E6E6E]">
                          Pickup
                        </span>
                        <span className="font-bold text-[#1D1D1D]">{o.restaurant_name}</span>
                      </div>
                    </div>

                    <div className="ml-2 h-3 w-px bg-neutral-300" />

                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1D1D1D]" />
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-[#6E6E6E]">
                          Drop-off · {o.customer_name || "Customer"}
                        </span>
                        <span className="font-bold text-[#1D1D1D]">{o.delivery_address}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-neutral-200 pt-2.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#6E6E6E]">
                        <Phone className="h-3.5 w-3.5 text-[#00A082]" />
                        {o.customer_phone || "Hidden"}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-[#1D1D1D]">
                        KES {o.total_kes.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {o.status === "DELIVERED" && (
                    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E6F5F2] px-3.5 py-2.5 text-xs font-bold text-[#00A082]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>Delivered · Customer contact details hidden for privacy</span>
                    </div>
                  )}

                  {(o.status === "READY" || o.status === "IN_TRANSIT") && (
                    <div
                      className="mt-4 flex flex-wrap gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {o.status === "READY" && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(o.id, "IN_TRANSIT")}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#00A082] px-5 py-3 text-xs font-extrabold text-white hover:bg-[#00846B]"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Confirm Pickup &amp; Start Delivery
                        </button>
                      )}

                      {o.status === "IN_TRANSIT" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(o.id);
                              setStreamingOrderId(isStreaming ? null : o.id);
                            }}
                            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-xs font-extrabold transition ${
                              isStreaming
                                ? "bg-[#1D1D1D] text-white"
                                : "bg-[#FFC244] text-[#1D1D1D] hover:bg-[#F5B324]"
                            }`}
                          >
                            {isStreaming ? (
                              <>
                                <Square className="h-3.5 w-3.5" />
                                Pause Location
                              </>
                            ) : (
                              <>
                                <Play className="h-3.5 w-3.5" />
                                Share Live Location
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void updateStatus(o.id, "DELIVERED")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00A082] px-5 py-3 text-xs font-extrabold text-white hover:bg-[#00846B]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Delivered
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {focusedOrder && (
            <div className="lg:col-span-5">
              <div className="sticky top-24 space-y-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E6E]">
                    Delivery Route
                  </span>
                  <h2 className="text-base font-extrabold text-[#1D1D1D]">
                    #{focusedOrder.id.slice(0, 8).toUpperCase()} · {focusedOrder.restaurant_name}
                  </h2>
                </div>

                <LiveTrackingMap
                  restaurantName={focusedOrder.restaurant_name}
                  customerPos={[
                    focusedOrder.delivery_lat || -4.0378,
                    focusedOrder.delivery_lng || 39.6686,
                  ]}
                  deliveryAddress={focusedOrder.delivery_address}
                  riderPos={streamingOrderId === focusedOrder.id ? currentCoords : null}
                  heightClass="h-96"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
