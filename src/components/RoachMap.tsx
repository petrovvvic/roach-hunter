"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from "react-leaflet";
import type { Contract, Hotspot } from "@/lib/types";
import { KIND_LABEL, SOURCE_COLOR, SOURCE_LABEL } from "@/lib/types";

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
      center={[40.72, -73.94]}
      zoom={12}
      preferCanvas
      zoomControl={false}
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
            radius={hasJob ? 9 : 2.5 + h.severity * 0.7}
            pathOptions={{
              color: hasJob ? "#ece4d4" : "#0d0c0a",
              weight: hasJob ? 2.5 : 0.8,
              fillColor: SOURCE_COLOR[h.source],
              fillOpacity: hasJob ? 1 : 0.8,
            }}
          >
            <Popup>
              <div className="w-60 space-y-2 text-[13px] leading-snug">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: SOURCE_COLOR[h.source] }} />
                  {SOURCE_LABEL[h.source]}
                </div>
                <div>
                  <div className="text-[15px] font-semibold text-ink">{h.name ?? "Roach hotspot"}</div>
                  {h.address && (
                    <div className="text-muted">
                      {h.address}
                      {h.borough ? `, ${h.borough}` : ""}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[12px] text-ink-2">
                  <span>
                    Severity <b>{h.severity}/5</b>
                  </span>
                  {h.last_seen && <span>Last seen {h.last_seen}</span>}
                </div>
                {h.note && <div className="text-[12px] text-muted">{h.note}</div>}
                {jobs.length > 0 && (
                  <div className="space-y-1 border-t border-line pt-2">
                    {jobs.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => onOpenContract(c)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg bg-accent-soft px-2.5 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-[#3a1d10]"
                      >
                        <span className="truncate">
                          {KIND_LABEL[c.kind]} · {c.title}
                        </span>
                        <span className="shrink-0 font-semibold text-accent">{c.reward}</span>
                      </button>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => onPostContract(h)}
                  className="w-full rounded-lg bg-accent px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-accent-hover"
                >
                  Put a bounty on it
                </button>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
