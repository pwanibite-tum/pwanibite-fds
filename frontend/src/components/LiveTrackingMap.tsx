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

const makePin = (label: string, bg: string, textColor = "#FFFFFF", pulsing = false) =>
  L.divIcon({
    className: "cursor-pointer",
    html: `<div style="position:relative;display:inline-flex;align-items:center;gap:6px;background:${bg};color:${textColor};padding:6px 12px;border-radius:9999px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 6px 18px rgba(29,29,29,0.22);border:2px solid #FFFFFF;">
      ${
        pulsing
          ? `<span style="position:relative;display:inline-flex;width:8px;height:8px;"><span class="rider-pulse-ring" style="position:absolute;inset:0;border-radius:999px;background:#FFFFFF;"></span><span style="position:relative;display:inline-flex;width:8px;height:8px;border-radius:999px;background:#FFFFFF;"></span></span>`
          : `<span style="width:6px;height:6px;border-radius:999px;background:currentColor;opacity:0.85;"></span>`
      }
      <span>${label}</span>
    </div>`,
    iconSize: [112, 32],
    iconAnchor: [56, 16],
  });

const restaurantIcon = makePin("Kitchen", "#163844", "#FFFFFF");
const customerIcon = makePin("Drop-off", "#16252B", "#FFFFFF");
const riderIcon = makePin("Rider Live", "#C94026", "#FFFFFF", true);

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
      className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#16252B] shadow-md transition hover:bg-neutral-50"
    >
      <Crosshair className="h-3.5 w-3.5 text-[#C94026]" />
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
      className={`relative ${heightClass} w-full overflow-hidden rounded-2xl border border-neutral-200 bg-[#F4F4F0]`}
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
            <div className="font-bold text-[#C94026]">{restaurantName}</div>
            <div className="text-[11px] text-[#5E6B71]">Preparing your order</div>
          </Popup>
        </Marker>

        <Marker position={customerPos} icon={customerIcon} zIndexOffset={200}>
          <Popup>
            <div className="font-bold text-[#16252B]">Your Drop-off</div>
            <div className="text-[11px] text-[#5E6B71]">{deliveryAddress}</div>
          </Popup>
        </Marker>

        {riderPos && (
          <Marker position={riderPos} icon={riderIcon} zIndexOffset={300}>
            <Popup>
              <div className="font-bold text-[#16252B]">Delivery Rider</div>
              <div className="text-[11px] text-[#5E6B71]">Heading to your door</div>
            </Popup>
          </Marker>
        )}

        <Polyline
          positions={pathPoints}
          pathOptions={{
            color: "#C94026",
            weight: 4,
            opacity: 0.9,
            dashArray: "8 8",
          }}
        />
      </MapContainer>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#16252B] shadow-md backdrop-blur">
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            riderPos ? "bg-[#C94026] animate-pulse" : "bg-[#163844]"
          }`}
        />
        <span>{riderPos ? "Rider on the way" : "Mombasa delivery zone"}</span>
      </div>
    </div>
  );
}
