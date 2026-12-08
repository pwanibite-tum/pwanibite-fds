import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";

interface LiveTrackingMapProps {
  restaurantName?: string;
  restaurantPos?: [number, number];
  customerPos: [number, number];
  deliveryAddress?: string;
  riderPos?: [number, number] | null;
}

const makePin = (label: string, bg: string) =>
  L.divIcon({
    className: "cursor-pointer",
    html: `<div style="background:${bg};color:#fff;padding:5px 11px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.28);border:2px solid #fff;display:inline-flex;align-items:center;gap:4px;">${label}</div>`,
    iconSize: [96, 30],
    iconAnchor: [48, 15],
  });

const restaurantIcon = makePin("Kitchen", "#0f766e");
const customerIcon = makePin("Drop-off", "#1d4ed8");
const riderIcon = makePin("Rider Live", "#f97316");

function RecenterButton({ center }: { center: [number, number] }) {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={() => map.flyTo(center, 16, { duration: 0.8 })}
      className="absolute right-3 top-3 z-[400] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md ring-1 ring-slate-200 hover:bg-slate-50"
    >
      Center Map
    </button>
  );
}

export default function LiveTrackingMap({
  restaurantName = "Restaurant Kitchen",
  restaurantPos = [-4.0365, 39.6692],
  customerPos,
  deliveryAddress = "Delivery Drop-off",
  riderPos,
}: LiveTrackingMapProps) {
  const center: [number, number] = riderPos || [
    (restaurantPos[0] + customerPos[0]) / 2,
    (restaurantPos[1] + customerPos[1]) / 2,
  ];
  const pathPoints: [number, number][] = riderPos
    ? [restaurantPos, riderPos, customerPos]
    : [restaurantPos, customerPos];

  return (
    <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-slate-200 shadow-inner">
      <MapContainer center={center} zoom={16} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterButton center={center} />
        <Marker position={restaurantPos} icon={restaurantIcon} zIndexOffset={100}>
          <Popup>
            <strong>{restaurantName}</strong>
            <br />
            Preparing your meal
          </Popup>
        </Marker>
        <Marker position={customerPos} icon={customerIcon} zIndexOffset={200}>
          <Popup>
            <strong>Your Drop-off</strong>
            <br />
            {deliveryAddress}
          </Popup>
        </Marker>
        {riderPos && (
          <Marker position={riderPos} icon={riderIcon} zIndexOffset={300}>
            <Popup>
              <strong>Delivery Rider</strong>
              <br />
              Live GPS location
            </Popup>
          </Marker>
        )}
        <Polyline
          positions={pathPoints}
          pathOptions={{ color: "#f97316", weight: 4, dashArray: "8 8" }}
        />
      </MapContainer>
    </div>
  );
}
