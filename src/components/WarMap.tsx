"use client";

import "leaflet/dist/leaflet.css";
import type { GeoJsonObject } from "geojson";
import { GeoJSON, MapContainer, TileLayer, Tooltip } from "react-leaflet";

export type BoroughShape = { name: string; geom: GeoJsonObject };
export type BoroughControl = { color: string | null; label: string; contested: boolean };

export default function WarMap({
  shapes,
  control,
  selected,
  onSelect,
}: {
  shapes: BoroughShape[];
  control: Record<string, BoroughControl>;
  selected: string | null;
  onSelect: (name: string) => void;
}) {
  return (
    <MapContainer center={[40.7, -73.94]} zoom={10.5} zoomSnap={0.5} zoomControl={false} className="h-full w-full">
      <TileLayer
        attribution="Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        maxZoom={16}
      />
      {shapes.map((b) => {
        const c = control[b.name];
        const isSel = selected === b.name;
        return (
          <GeoJSON
            key={`${b.name}-${c?.color}-${isSel}-${c?.contested}`}
            data={b.geom}
            eventHandlers={{ click: () => onSelect(b.name) }}
            style={{
              color: isSel ? "#ece4d4" : c?.color ?? "#5a5446",
              weight: isSel ? 3 : 1.5,
              dashArray: c?.contested ? "6 5" : undefined,
              fillColor: c?.color ?? "#3b372e",
              fillOpacity: c?.color ? (isSel ? 0.55 : 0.38) : 0.12,
            }}
          >
            <Tooltip sticky direction="top" className="!rounded-lg !border-0 !bg-[#151411] !px-3 !py-2 !text-[#ece4d4] !shadow-xl">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7a7264]">{b.name}</div>
              <div className="text-[13px] font-semibold">{c?.label ?? "Unclaimed"}</div>
            </Tooltip>
          </GeoJSON>
        );
      })}
    </MapContainer>
  );
}
