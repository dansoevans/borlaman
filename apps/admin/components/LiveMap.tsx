"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";

/** Accra, where Borlaman starts. Used until there is data to fit the map to. */
const defaultCenter: L.LatLngTuple = [5.6037, -0.187];

export type LatLng = [number, number];

export interface MapPickup {
  id: string;
  position: LatLng;
  color: string;
  title: string;
  detail: string;
}

export interface MapCollector {
  id: string;
  position: LatLng;
  initials: string;
  status: "online" | "on_job" | "offline";
  title: string;
  detail: string;
}

export interface MapRoute {
  id: string;
  points: LatLng[];
}

export interface MapFocus {
  position: LatLng;
  /** Changes on every request, so flying to the same place twice works. */
  nonce: number;
  /** Width in px of a panel that will cover the right edge of the window; the point is centred in what stays visible. */
  coveredRight?: number;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

// divIcons are plain HTML, so they survive bundling (Leaflet's default image icons do not).
const iconCache = new Map<string, L.DivIcon>();

function pickupIcon(color: string, selected: boolean) {
  const key = `pickup:${color}:${selected}`;
  let icon = iconCache.get(key);
  if (!icon) {
    const size = 18;
    icon = L.divIcon({
      className: "bm-marker",
      html: `<span class="bm-pin" style="--pin:${escapeHtml(color)}" data-selected="${selected}"></span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      tooltipAnchor: [0, -size / 2]
    });
    iconCache.set(key, icon);
  }
  return icon;
}

function collectorIcon(initials: string, status: MapCollector["status"]) {
  const key = `collector:${initials}:${status}`;
  let icon = iconCache.get(key);
  if (!icon) {
    const size = 34;
    icon = L.divIcon({
      className: "bm-marker",
      html: `<span class="bm-collector" data-status="${status}">${escapeHtml(initials)}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      tooltipAnchor: [0, -size / 2]
    });
    iconCache.set(key, icon);
  }
  return icon;
}

/** Fits the map to the markers once per fitKey: on first load and when the filter changes, not on live updates. */
function FitToMarkers({ fitKey, points }: { fitKey: string; points: LatLng[] }) {
  const map = useMap();
  const fitted = useRef<string | null>(null);
  useEffect(() => {
    if (fitted.current === fitKey || !points.length) return;
    fitted.current = fitKey;
    map.fitBounds(L.latLngBounds(points), { padding: [56, 56], maxZoom: 15 });
  }, [map, fitKey, points]);
  return null;
}

function FlyTo({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    const zoom = Math.max(map.getZoom(), 15);
    let target = L.latLng(focus.position);
    if (focus.coveredRight) {
      const box = map.getContainer().getBoundingClientRect();
      const overlap = Math.max(0, box.right - (window.innerWidth - focus.coveredRight));
      // Only shift when a useful part of the map stays uncovered (not on phones, where the panel is full width).
      if (overlap > 0 && box.width - overlap > 160) target = map.unproject(map.project(target, zoom).add([overlap / 2, 0]), zoom);
    }
    map.flyTo(target, zoom, { duration: 0.8 });
  }, [map, focus]);
  return null;
}

/** Leaflet measures its container once; tell it when the layout resizes it. */
function KeepSized() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export function LiveMap({
  pickups,
  collectors,
  routes,
  fitKey,
  focus,
  selectedId,
  onSelectPickup
}: {
  pickups: MapPickup[];
  collectors: MapCollector[];
  routes: MapRoute[];
  fitKey: string;
  focus: MapFocus | null;
  selectedId: string | null;
  onSelectPickup: (id: string) => void;
}) {
  const points = [...pickups.map((pickup) => pickup.position), ...collectors.map((collector) => collector.position)];

  return (
    <MapContainer center={defaultCenter} zoom={12} className="h-full w-full" scrollWheelZoom>
      {/*
        OpenStreetMap's own tile servers are for light use only (see their tile usage policy).
        Production should switch to a dedicated tile provider (e.g. MapTiler, Stadia, Mapbox) with its own key.
      */}
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <KeepSized />
      <FitToMarkers fitKey={fitKey} points={points} />
      <FlyTo focus={focus} />

      {routes.map((route) => (
        <Polyline
          key={route.id}
          positions={route.points}
          pathOptions={{ color: "#047857", weight: 3, opacity: 0.7, dashArray: "6 8", lineCap: "round" }}
        />
      ))}

      {pickups.map((pickup) => {
        const selected = pickup.id === selectedId;
        return (
          <Marker
            key={pickup.id}
            position={pickup.position}
            icon={pickupIcon(pickup.color, selected)}
            zIndexOffset={selected ? 500 : 0}
            eventHandlers={{ click: () => onSelectPickup(pickup.id) }}
          >
            <Tooltip direction="top" className="bm-tooltip">
              <div className="font-semibold">{pickup.title}</div>
              <div className="text-stone-500">{pickup.detail}</div>
            </Tooltip>
          </Marker>
        );
      })}

      {collectors.map((collector) => (
        <Marker key={collector.id} position={collector.position} icon={collectorIcon(collector.initials, collector.status)} zIndexOffset={1000}>
          <Tooltip direction="top" className="bm-tooltip">
            <div className="font-semibold">{collector.title}</div>
            <div className="text-stone-500">{collector.detail}</div>
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
