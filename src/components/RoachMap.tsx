"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from "react-leaflet";
import type { Contract, Hotspot } from "@/lib/types";
import { SOURCE_COLOR, SOURCE_LABEL } from "@/lib/types";

type Props = {
  hotspots: Hotspot[];
  contracts: Contract[];
  reportMode: boolean;
  onPickLocation: (lat: number, lng: number) => void;
  onPostContract: (h: Hotspot) => void;
  onOpenContract: (c: Contract) => void;
};

function ClickCatcher({ enabled, onPick }: { enabled: boolean; onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (enabled) onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function RoachMap({ hotspots, contracts, reportMode, onPickLocation, onPostContract, onOpenContract }: Props) {
  const contractsByHotspot = new Map<string, Contract[]>();
  for (const c of contracts) {
    if (!c.hotspot_id || c.status !== "open") continue;
    const list = contractsByHotspot.get(c.hotspot_id) ?? [];
    list.push(c);
    contractsByHotspot.set(c.hotspot_id, list);
  }

  return (
    <MapContainer
      center={[40.73, -73.95]}
      zoom={12}
      preferCanvas
      className={`h-full w-full ${reportMode ? "cursor-crosshair" : ""}`}
    >
      <TileLayer
        attribution="Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        maxZoom={16}
      />
      <ClickCatcher enabled={reportMode} onPick={onPickLocation} />
      {hotspots.map((h) => {
        const jobs = contractsByHotspot.get(h.id) ?? [];
        const hasJob = jobs.length > 0;
        return (
          <CircleMarker
            key={h.id}
            center={[h.lat, h.lng]}
            radius={hasJob ? 11 : 3 + h.severity}
            pathOptions={{
              color: hasJob ? "#fde047" : SOURCE_COLOR[h.source],
              weight: hasJob ? 3 : 1,
              fillColor: SOURCE_COLOR[h.source],
              fillOpacity: hasJob ? 0.9 : 0.55,
            }}
          >
            <Popup>
              <div className="space-y-1 text-sm">
                <div className="font-bold">{h.name ?? "Roach hotspot"}</div>
                {h.address && <div>{h.address}{h.borough ? `, ${h.borough}` : ""}</div>}
                <div className="text-xs opacity-70">
                  {SOURCE_LABEL[h.source]} · severity {"🪳".repeat(h.severity)}
                  {h.last_seen ? ` · ${h.last_seen}` : ""}
                </div>
                {h.note && <div className="text-xs">{h.note}</div>}
                {jobs.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onOpenContract(c)}
                    className="mt-1 block w-full rounded bg-yellow-300 px-2 py-1 text-left text-xs font-semibold text-black"
                  >
                    {c.tier === "main" ? "👑 " : ""}
                    {c.title} · {c.reward} 🪙
                  </button>
                ))}
                <button
                  onClick={() => onPostContract(h)}
                  className="mt-1 w-full rounded bg-black px-2 py-1 text-xs font-semibold text-white"
                >
                  + Post a contract here
                </button>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
