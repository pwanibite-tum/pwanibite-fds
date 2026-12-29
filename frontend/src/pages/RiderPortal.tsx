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

// Tudor Road live waypoints from partner kitchen to TUM Main Gate
const ROUTE_WAYPOINTS: [number, number][] = [
  [-4.0365, 39.6692],
  [-4.0368, 39.6691],
  [-4.0371, 39.6689],
  [-4.0374, 39.6688],
  [-4.0378, 39.6686],
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  PLACED: "bg-stone-100 text-stone-700 ring-stone-200",
  PAID: "bg-[#EAF3F2] text-[#0D4A45] ring-[#CFE3E1]",
  PREPARING: "bg-amber-50 text-amber-800 ring-amber-200",
  READY: "bg-sky-50 text-sky-800 ring-sky-200",
  IN_TRANSIT: "bg-[#FDF1EE] text-[#C84B31] ring-[#F5CFC6]",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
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

  // FR-05 Compliance: Stream rider GPS coordinates every 5 seconds while in transit
  useEffect(() => {
    if (!streamingOrderId) return;
    const sendStep = async () => {
      const [lat, lng] = ROUTE_WAYPOINTS[stepRef.current % ROUTE_WAYPOINTS.length];
      stepRef.current += 1;
      setCurrentCoords([lat, lng]);
      await api.post("/rider/location", { order_id: streamingOrderId, lat, lng });
      setTelemetryMsg(`Transmitted (${lat.toFixed(4)}, ${lng.toFixed(4)}) · 5s interval`);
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
      {/* Rider Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E4DD] bg-white p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D4A45] text-white">
            <Bike className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[#141413]">
                Rider Dispatch Cockpit
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF3F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0D4A45]">
                {activeJobsCount} active
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#57534E]">
              PostGIS nearest-rider queue · Automatic Kenya DPA (2019) PII masking post-delivery
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11px] ${
              streamingOrderId
                ? "border-[#F5CFC6] bg-[#FDF1EE] text-[#C84B31]"
                : "border-[#E6E4DD] bg-[#FAF9F6] text-[#57534E]"
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${streamingOrderId ? "animate-pulse" : ""}`} />
            <span>{streamingOrderId ? "GPS Live (5s)" : "GPS Standby"}</span>
          </div>

          <button
            type="button"
            onClick={() => void loadDeliveries()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E4DD] bg-white px-3 text-xs font-semibold text-[#141413] transition hover:border-[#CFCBC1]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {telemetryMsg && (
        <div className="rounded-xl border border-[#CFE3E1] bg-[#EAF3F2] px-4 py-2.5 font-mono text-xs text-[#0B2F2C]">
          {telemetryMsg}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E4DD] bg-white px-6 py-16 text-center">
          <Bike className="mx-auto h-10 w-10 text-[#CFCBC1]" />
          <h2 className="mt-3 text-base font-bold text-[#141413]">No deliveries assigned yet</h2>
          <p className="mt-1 text-xs text-[#8A857E]">
            When a partner kitchen marks an order Ready, PostGIS assigns the nearest rider here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Job Cards Column */}
          <div className="space-y-3.5 lg:col-span-7">
            {orders.map((o) => {
              const isStreaming = streamingOrderId === o.id;
              const isSelected = focusedOrder?.id === o.id;
              return (
                <div
                  key={o.id}
                  onClick={() => setSelectedOrderId(o.id)}
                  className={`cursor-pointer rounded-2xl border bg-white p-5 transition ${
                    isSelected
                      ? "border-[#0D4A45] ring-1 ring-[#0D4A45]/30"
                      : "border-[#E6E4DD] hover:border-[#CFCBC1]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#141413]">
                        #{o.id.slice(0, 8).toUpperCase()}
                      </span>
                      <h3 className="mt-0.5 text-base font-extrabold text-[#141413]">
                        {o.restaurant_name}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ring-1 ${
                        STATUS_BADGE[o.status]
                      }`}
                    >
                      {o.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* Structured Pickup -> Drop-off Manifest */}
                  <div className="mt-4 space-y-2.5 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3.5 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D4A45]" />
                      <div>
                        <span className="block font-mono text-[10px] uppercase text-[#8A857E]">
                          Pickup
                        </span>
                        <span className="font-semibold text-[#141413]">{o.restaurant_name}</span>
                      </div>
                    </div>

                    <div className="ml-1.5 h-3 w-px bg-[#D9D6CD]" />

                    <div className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C84B31]" />
                      <div>
                        <span className="block font-mono text-[10px] uppercase text-[#8A857E]">
                          Drop-Off · {o.customer_name || "Customer"}
                        </span>
                        <span className="font-semibold text-[#141413]">{o.delivery_address}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#EFECE6] pt-2.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#57534E]">
                        <Phone className="h-3 w-3 text-[#8A857E]" />
                        {o.customer_phone || "Redacted"}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#141413]">
                        KES {o.total_kes.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {o.status === "DELIVERED" && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>Completed · Customer PII Redacted (Kenya DPA 2019)</span>
                    </div>
                  )}

                  {/* Ergonomic Action Controls */}
                  {(o.status === "READY" || o.status === "IN_TRANSIT") && (
                    <div
                      className="mt-4 flex flex-wrap gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {o.status === "READY" && (
                        <button
                          type="button"
                          onClick={() => void updateStatus(o.id, "IN_TRANSIT")}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0D4A45] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Confirm Pickup &amp; Start Transit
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
                            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${
                              isStreaming
                                ? "bg-[#141413] hover:bg-[#292826]"
                                : "bg-[#C84B31] hover:bg-[#AD3C25]"
                            }`}
                          >
                            {isStreaming ? (
                              <>
                                <Square className="h-3.5 w-3.5" />
                                Stop GPS Stream
                              </>
                            ) : (
                              <>
                                <Play className="h-3.5 w-3.5" />
                                Start 5s Live GPS
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void updateStatus(o.id, "DELIVERED")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0D4A45] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#093834]"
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

          {/* Sticky Live Route Preview */}
          {focusedOrder && (
            <div className="lg:col-span-5">
              <div className="sticky top-24 space-y-3 rounded-2xl border border-[#E6E4DD] bg-white p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8A857E]">
                      Active Route Monitor
                    </span>
                    <h2 className="text-sm font-bold text-[#141413]">
                      #{focusedOrder.id.slice(0, 8).toUpperCase()} · {focusedOrder.restaurant_name}
                    </h2>
                  </div>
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
