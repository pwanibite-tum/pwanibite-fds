import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair } from "lucide-react";
import { useEffect } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";

interface LiveTrackingMapProps {
  restaurantName?: string;
  restaurantPos?: [number, number];
  customerPos: [number, number];
  deliveryAddress?: string;
  riderPos?: [number, number] | null;
  heightClass?: string;
}

const makePin = (label: string, bg: string, pulsing = false) =>
  L.divIcon({
    className: "cursor-pointer",
    html: `<div style="position:relative;display:inline-flex;align-items:center;gap:6px;background:${bg};color:#FFFFFF;padding:5px 10px;border-radius:8px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.01em;white-space:nowrap;box-shadow:0 6px 16px rgba(20,20,19,0.22);border:1.5px solid rgba(255,255,255,0.92);">
      ${
        pulsing
          ? `<span style="position:relative;display:inline-flex;width:8px;height:8px;"><span class="rider-pulse-ring" style="position:absolute;inset:0;border-radius:999px;background:#FFFFFF;"></span><span style="position:relative;display:inline-flex;width:8px;height:8px;border-radius:999px;background:#FFFFFF;"></span></span>`
          : `<span style="width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,0.85);"></span>`
      }
      <span>${label}</span>
    </div>`,
    iconSize: [108, 30],
    iconAnchor: [54, 15],
  });

const restaurantIcon = makePin("Kitchen", "#0D4A45");
const customerIcon = makePin("Drop-off", "#141413");
const riderIcon = makePin("Rider Live", "#C84B31", true);

function MapViewportSync({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.panTo(center, { animate: true, duration: 0.7 });
  }, [center[0], center[1], map]);
  return null;
}

function RecenterControl({ center }: { center: [number, number] }) {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={() => map.flyTo(center, 16, { duration: 0.75 })}
      className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4DD] bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#141413] shadow-sm backdrop-blur transition hover:bg-[#F6F5F1]"
    >
      <Crosshair className="h-3.5 w-3.5 text-[#0D4A45]" />
      Recenter
    </button>
  );
}

export default function LiveTrackingMap({
  restaurantName = "Partner Kitchen",
  restaurantPos = [-4.0365, 39.6692],
  customerPos,
  deliveryAddress = "Delivery Drop-off",
  riderPos,
  heightClass = "h-72",
}: LiveTrackingMapProps) {
  const center: [number, number] = riderPos || [
    (restaurantPos[0] + customerPos[0]) / 2,
    (restaurantPos[1] + customerPos[1]) / 2,
  ];

  const pathPoints: [number, number][] = riderPos
    ? [restaurantPos, riderPos, customerPos]
    : [restaurantPos, customerPos];

  return (
    <div
      className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-[#E6E4DD] bg-[#ECEAE3]`}
    >
      <MapContainer center={center} zoom={16} zoomControl={false} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap &copy; CARTO"
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        <MapViewportSync center={center} />
        <RecenterControl center={center} />

        <Marker position={restaurantPos} icon={restaurantIcon} zIndexOffset={100}>
          <Popup>
            <div className="font-semibold text-[#0D4A45]">{restaurantName}</div>
            <div className="text-[11px] text-[#57534E]">Pickup kitchen</div>
          </Popup>
        </Marker>

        <Marker position={customerPos} icon={customerIcon} zIndexOffset={200}>
          <Popup>
            <div className="font-semibold text-[#141413]">Delivery Destination</div>
            <div className="text-[11px] text-[#57534E]">{deliveryAddress}</div>
          </Popup>
        </Marker>

        {riderPos && (
          <Marker position={riderPos} icon={riderIcon} zIndexOffset={300}>
            <Popup>
              <div className="font-semibold text-[#C84B31]">Rider In Transit</div>
              <div className="font-mono text-[11px] text-[#57534E]">
                {riderPos[0].toFixed(5)}, {riderPos[1].toFixed(5)}
              </div>
            </Popup>
          </Marker>
        )}

        <Polyline
          positions={pathPoints}
          pathOptions={{
            color: riderPos ? "#C84B31" : "#0D4A45",
            weight: 3,
            opacity: 0.85,
            dashArray: "6 6",
          }}
        />
      </MapContainer>

      {/* Monospace Telemetry HUD */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex items-center gap-2 rounded-lg border border-[#E6E4DD] bg-white/95 px-2.5 py-1.5 text-[11px] shadow-sm backdrop-blur">
        <span
          className={`h-2 w-2 rounded-full ${
            riderPos ? "bg-[#C84B31] animate-pulse" : "bg-[#0D4A45]"
          }`}
        />
        <span className="font-medium text-[#57534E]">
          {riderPos ? "Live GPS" : "Route Corridor"}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-[#141413]">
          {(riderPos ? riderPos[0] : customerPos[0]).toFixed(4)},{" "}
          {(riderPos ? riderPos[1] : customerPos[1]).toFixed(4)}
        </span>
      </div>
    </div>
  );
}
