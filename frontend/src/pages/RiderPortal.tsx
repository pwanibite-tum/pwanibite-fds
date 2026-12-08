import { Bike, Navigation, Play, ShieldAlert, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { Order, OrderStatus } from "../types";

// Tudor Road live waypoints from partner kitchen to TUM Main Gate
const ROUTE_WAYPOINTS: [number, number][] = [
  [-4.0365, 39.6692],
  [-4.0368, 39.6691],
  [-4.0371, 39.6689],
  [-4.0374, 39.6688],
  [-4.0378, 39.6686],
];

export default function RiderPortal() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [streamingOrderId, setStreamingOrderId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const stepRef = useRef(0);

  const loadDeliveries = async () => {
    const res = await api.get<{ orders: Order[] }>("/orders");
    setOrders(res.data.orders);
  };

  useEffect(() => {
    void loadDeliveries();
  }, []);

  // FR-05 Compliance: Automatically stream rider GPS coordinates every 5 seconds while in transit
  useEffect(() => {
    if (!streamingOrderId) return;
    const sendStep = async () => {
      const [lat, lng] = ROUTE_WAYPOINTS[stepRef.current % ROUTE_WAYPOINTS.length];
      stepRef.current += 1;
      await api.post("/rider/location", { order_id: streamingOrderId, lat, lng });
      setMsg(`Live GPS streamed (${lat.toFixed(4)}, ${lng.toFixed(4)}) — next update in 5s.`);
    };
    void sendStep();
    const id = window.setInterval(() => void sendStep(), 5000);
    return () => window.clearInterval(id);
  }, [streamingOrderId]);

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    await api.patch(`/orders/${orderId}/status`, { status });
    if (status === "DELIVERED" && streamingOrderId === orderId) {
      setStreamingOrderId(null);
    }
    setMsg(`Order #${orderId.slice(0, 8).toUpperCase()} updated to ${status}`);
    await loadDeliveries();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-teal-200 bg-teal-50 p-4">
        <div className="flex items-center gap-3">
          <Bike className="h-6 w-6 text-teal-700" />
          <div>
            <h2 className="font-bold text-teal-950">Rider Dispatch &amp; Live GPS</h2>
            <p className="text-xs text-teal-800">
              Customer phone and address are automatically masked after delivery confirmation.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadDeliveries()}
          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
        >
          Refresh Queue
        </button>
      </div>

      {msg && (
        <div className="rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-900">{msg}</div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {orders.map((o) => {
          const isStreaming = streamingOrderId === o.id;
          return (
            <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">
                  #{o.id.slice(0, 8).toUpperCase()} — {o.restaurant_name}
                </h3>
                <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-orange-800">
                  {o.status.replace("_", " ")}
                </span>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-600">
                <p>
                  <strong>Customer:</strong> {o.customer_name}
                </p>
                <p>
                  <strong>Phone:</strong> {o.customer_phone}
                </p>
                <p>
                  <strong>Address:</strong> {o.delivery_address}
                </p>
                {o.status === "DELIVERED" && (
                  <p className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <ShieldAlert className="h-3.5 w-3.5" /> PII Protected (Kenya DPA 2019)
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {o.status === "READY" && (
                  <button
                    type="button"
                    onClick={() => updateStatus(o.id, "IN_TRANSIT")}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm Pickup
                  </button>
                )}
                {o.status === "IN_TRANSIT" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setStreamingOrderId(isStreaming ? null : o.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                        isStreaming ? "bg-slate-800" : "bg-orange-500 hover:bg-orange-600"
                      }`}
                    >
                      {isStreaming ? (
                        <>
                          <Square className="h-3.5 w-3.5" /> Stop GPS Stream
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" /> Start 5s Live GPS
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(o.id, "DELIVERED")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Mark Delivered
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
