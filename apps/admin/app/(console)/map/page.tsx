"use client";

import { activeJobStatuses, formatPickupDate, requestStatusLabels, slotStartsAt, type LocationPoint, type RequestStatus } from "@borlaman/shared";
import { MapPinOff, Truck } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LatLng, MapCollector, MapFocus, MapPickup, MapRoute } from "../../../components/LiveMap";
import { PickupDrawer } from "../../../components/PickupDrawer";
import { Avatar, Card, EmptyState, Notice, Pill, Segmented, Skeleton, StatusBadge } from "../../../components/ui";
import { useReadyAdmin } from "../../../lib/admin";
import { fetchLiveCollectors, fetchOpenRequests, fetchPeople, type LiveCollector, type MapRequest, type Person } from "../../../lib/data";
import { cx, initials, localDate, timeAgo } from "../../../lib/format";
import { supabase } from "../../../lib/supabase";

// Leaflet needs `window`, so the map only renders in the browser.
const LiveMap = dynamic(() => import("../../../components/LiveMap").then((mod) => mod.LiveMap), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />
});

type Filter = "active" | "today" | "open";
type CollectorState = MapCollector["status"];

const activeStatuses = new Set<RequestStatus>(activeJobStatuses);
/** Stops a collector still has to visit, in route order. */
const routeStatuses = new Set<RequestStatus>(["assigned", "accepted", "on_the_way", "arrived"]);

const pinColors: Record<RequestStatus, string> = {
  pending: "#f59e0b",
  assigned: "#0ea5e9",
  accepted: "#0ea5e9",
  on_the_way: "#10b981",
  arrived: "#10b981",
  picked_up: "#8b5cf6",
  awaiting_payment: "#8b5cf6",
  completed: "#78716c",
  cancelled: "#a8a29e"
};

const legend = [
  { label: "Waiting", color: pinColors.pending },
  { label: "Assigned", color: pinColors.assigned },
  { label: "En route", color: pinColors.on_the_way },
  { label: "Picked up", color: pinColors.picked_up }
];

const collectorStates: Record<CollectorState, { label: string; dot: string; rank: number }> = {
  on_job: { label: "On a job", dot: "bg-amber-500", rank: 0 },
  online: { label: "Online", dot: "bg-emerald-500", rank: 1 },
  offline: { label: "Offline", dot: "bg-stone-300", rank: 2 }
};

function collectorState(status: string | null): CollectorState {
  return status === "online" || status === "on_job" ? status : "offline";
}

function locationOf(collector: LiveCollector): LatLng | null {
  const location = collector.current_location;
  if (!location) return null;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}

function pinOf(row: MapRequest): LatLng | null {
  return row.pickup_lat !== null && row.pickup_lng !== null && Number.isFinite(row.pickup_lat) && Number.isFinite(row.pickup_lng)
    ? [row.pickup_lat, row.pickup_lng]
    : null;
}

/** When a pickup is due, for ordering. Slots look like "9:00 AM", so they can't be sorted as text. */
function dueAt(row: MapRequest) {
  return slotStartsAt(row.scheduled_date, row.scheduled_time)?.getTime() ?? new Date(`${row.scheduled_date}T23:59`).getTime();
}

function slotLabel(row: MapRequest) {
  return `${formatPickupDate(row.scheduled_date)}, ${row.scheduled_time}`;
}

function lastSeen(collector: LiveCollector) {
  const at = collector.current_location?.updated_at;
  return at ? `Seen ${timeAgo(at)}` : "No location yet";
}

/** Keeps the same object while the row's contents are unchanged, so live refreshes don't reset the open drawer. */
function useStableRow<T>(row: T | null) {
  const ref = useRef<T | null>(null);
  if (row === null || ref.current === null || JSON.stringify(ref.current) !== JSON.stringify(row)) ref.current = row;
  return ref.current;
}

/** PickupDrawer is max-w-lg (512px) and covers the right of the window. */
const drawerWidth = 512;

let channelCount = 0;

export default function LiveMapPage() {
  const { business } = useReadyAdmin();
  const [requests, setRequests] = useState<MapRequest[] | null>(null);
  const [collectors, setCollectors] = useState<LiveCollector[]>([]);
  const [people, setPeople] = useState<Map<string, Person>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [live, setLive] = useState(false);
  const loadCount = useRef(0);
  const knownCollectors = useRef(new Set<string>());

  const load = useCallback(async () => {
    const run = ++loadCount.current;
    try {
      const [rows, team] = await Promise.all([fetchOpenRequests(business.id), fetchLiveCollectors(business.id)]);
      const residents = await fetchPeople(rows.map((row) => row.client_id));
      if (run !== loadCount.current) return; // A newer load finished first.
      knownCollectors.current = new Set(team.map((collector) => collector.id));
      setPeople(residents);
      setCollectors(team);
      setRequests(rows);
      setError(null);
    } catch (caught) {
      if (run !== loadCount.current) return;
      setError(caught instanceof Error ? caught.message : "We couldn't load the map data.");
      setRequests((current) => current ?? []);
    }
  }, [business.id]);

  // Live updates: positions are patched in place; anything else reloads, batched over half a second.
  useEffect(() => {
    void load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 500);
    };
    const scope = `business_id=eq.${business.id}`;
    let subscribedBefore = false;
    const channel = supabase
      .channel(`live-map:${business.id}:${++channelCount}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "collectors", filter: scope }, (payload) => {
        const next = payload.new as { id?: string; status?: string | null; is_verified?: boolean | null; current_location?: LocationPoint | null };
        if (payload.eventType !== "UPDATE" || !next.id || !knownCollectors.current.has(next.id)) return reload();
        setCollectors((current) =>
          current.map((collector) =>
            collector.id === next.id
              ? {
                  ...collector,
                  status: next.status ?? collector.status,
                  is_verified: next.is_verified ?? collector.is_verified,
                  current_location: "current_location" in next ? next.current_location ?? null : collector.current_location
                }
              : collector
          )
        );
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "requests", filter: scope }, reload)
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
        // After a reconnect, catch up on anything missed while the connection was down.
        if (status === "SUBSCRIBED" && subscribedBefore) reload();
        if (status === "SUBSCRIBED") subscribedBefore = true;
      });
    // Catches anything realtime missed and keeps "last seen" times current.
    const interval = setInterval(() => void load(), 60_000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      setLive(false);
      void supabase.removeChannel(channel);
    };
  }, [business.id, load]);

  const today = localDate();
  const loaded = requests !== null;

  const visible = useMemo(() => {
    return (requests ?? [])
      .filter((row) => (filter === "open" ? true : filter === "today" ? row.scheduled_date === today : activeStatuses.has(row.status)))
      .sort((a, b) => dueAt(a) - dueAt(b));
  }, [requests, filter, today]);

  const counts = useMemo(() => {
    const rows = requests ?? [];
    return {
      online: collectors.filter((collector) => collectorState(collector.status) !== "offline").length,
      waitingToday: rows.filter((row) => row.status === "pending" && row.scheduled_date === today).length,
      enRoute: rows.filter((row) => row.status === "on_the_way").length,
      active: rows.filter((row) => activeStatuses.has(row.status)).length,
      today: rows.filter((row) => row.scheduled_date === today).length,
      open: rows.length
    };
  }, [requests, collectors, today]);

  const jobCounts = useMemo(() => {
    const result = new Map<string, number>();
    for (const row of requests ?? []) {
      if (row.collector_id && activeStatuses.has(row.status)) result.set(row.collector_id, (result.get(row.collector_id) ?? 0) + 1);
    }
    return result;
  }, [requests]);

  const sortedCollectors = useMemo(
    () =>
      [...collectors].sort(
        (a, b) =>
          collectorStates[collectorState(a.status)].rank - collectorStates[collectorState(b.status)].rank ||
          (a.person?.full_name ?? "").localeCompare(b.person?.full_name ?? "")
      ),
    [collectors]
  );

  const collectorName = useCallback(
    (id: string | null) => (id ? collectors.find((collector) => collector.id === id)?.person?.full_name ?? "Collector" : null),
    [collectors]
  );

  const mapPickups = useMemo<MapPickup[]>(
    () =>
      visible.flatMap((row) => {
        const position = pinOf(row);
        if (!position) return [];
        const collector = collectorName(row.collector_id);
        return [
          {
            id: row.id,
            position,
            color: pinColors[row.status],
            title: row.pickup_address,
            detail: `${requestStatusLabels[row.status]} · ${row.scheduled_time}${collector ? ` · ${collector}` : ""}`
          }
        ];
      }),
    [visible, collectorName]
  );

  const mapCollectors = useMemo<MapCollector[]>(
    () =>
      collectors.flatMap((collector) => {
        const position = locationOf(collector);
        if (!position) return [];
        const state = collectorState(collector.status);
        return [
          {
            id: collector.id,
            position,
            initials: initials(collector.person?.full_name),
            status: state,
            title: collector.person?.full_name ?? "Collector",
            detail: `${collectorStates[state].label} · ${lastSeen(collector).toLowerCase()}`
          }
        ];
      }),
    [collectors]
  );

  const routes = useMemo<MapRoute[]>(
    () =>
      collectors.flatMap((collector) => {
        const start = locationOf(collector);
        if (!start) return [];
        const stops = visible
          .filter((row) => row.collector_id === collector.id && routeStatuses.has(row.status))
          .flatMap((row) => {
            const pin = pinOf(row);
            return pin ? [pin] : [];
          });
        // visible is already ordered by date then time slot.
        return stops.length ? [{ id: collector.id, points: [start, ...stops] }] : [];
      }),
    [collectors, visible]
  );

  const selected = useStableRow(requests?.find((row) => row.id === selectedId) ?? null);
  const flyTo = (position: LatLng | null, coveredRight?: number) => {
    if (position) setFocus(coveredRight ? { position, nonce: Date.now(), coveredRight } : { position, nonce: Date.now() });
  };
  const openPickup = (id: string) => {
    setSelectedId(id);
    const row = requests?.find((request) => request.id === id);
    flyTo(row ? pinOf(row) : null, drawerWidth);
  };
  const unpinned = visible.length - mapPickups.length;

  return (
    <>
      <div className="grid gap-4 lg:h-[calc(100dvh-4.5rem)] lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        {/* Map first in the markup so it sits on top on phones; the panel moves left on large screens. */}
        <div className="relative isolate h-[55vh] overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100 lg:h-full">
          <LiveMap
            pickups={mapPickups}
            collectors={mapCollectors}
            routes={routes}
            fitKey={filter}
            focus={focus}
            selectedId={selectedId}
            onSelectPickup={openPickup}
          />
          <div className="pointer-events-none absolute right-3 top-3 z-[1000] flex max-w-[calc(100%-5rem)] flex-wrap justify-end gap-x-3 gap-y-1 rounded-xl bg-white/95 px-3 py-2 text-xs font-medium text-stone-600 shadow-sm">
            {legend.map((item) => (
              <span key={item.label} className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                {item.label}
              </span>
            ))}
          </div>
          {loaded && !mapPickups.length && !mapCollectors.length ? (
            <div className="pointer-events-none absolute inset-0 z-[1000] flex items-center justify-center">
              <span className="rounded-full bg-white/95 px-3 py-1.5 text-sm font-medium text-stone-600 shadow-sm">Nothing to show on the map</span>
            </div>
          ) : null}
        </div>

        <Card className="flex min-h-0 flex-col lg:order-first">
          <div className="space-y-4 border-b border-stone-100 p-4">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold tracking-tight text-stone-900">Live map</h1>
              <span
                className={cx("flex items-center gap-1.5 text-xs font-semibold", live ? "text-emerald-700" : "text-stone-400")}
                title={live ? "Updates as collectors move and pickups change" : "Refreshing every minute until live updates reconnect"}
              >
                <span className="relative flex h-2 w-2">
                  {live ? <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" /> : null}
                  <span className={cx("relative inline-flex h-2 w-2 rounded-full", live ? "bg-emerald-500" : "bg-stone-300")} />
                </span>
                {live ? "Live" : "Connecting"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Counter label="Collectors online" value={counts.online} loaded={loaded} />
              <Counter label="Waiting today" value={counts.waitingToday} loaded={loaded} warn={counts.waitingToday > 0} />
              <Counter label="En route" value={counts.enRoute} loaded={loaded} />
            </div>
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: "active", label: "Active", count: counts.active },
                { value: "today", label: "Today", count: counts.today },
                { value: "open", label: "All open", count: counts.open }
              ]}
            />
            {error ? <Notice>{error}</Notice> : null}
          </div>

          <div className="min-h-0 flex-1 lg:overflow-y-auto">
            <SectionTitle title="Collectors" count={loaded ? collectors.length : null} />
            {!loaded ? (
              <RowSkeletons count={3} />
            ) : sortedCollectors.length ? (
              <ul className="pb-2">
                {sortedCollectors.map((collector) => {
                  const state = collectorStates[collectorState(collector.status)];
                  const position = locationOf(collector);
                  const jobs = jobCounts.get(collector.id) ?? 0;
                  return (
                    <li key={collector.id}>
                      <button
                        type="button"
                        onClick={() => flyTo(position)}
                        className={cx("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", position ? "hover:bg-stone-50" : "cursor-default")}
                        title={position ? "Show on map" : "No location shared yet"}
                      >
                        <span className="relative">
                          <Avatar label={initials(collector.person?.full_name)} className="bg-stone-900 text-white" />
                          <i className={cx("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white", state.dot)} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-stone-900">{collector.person?.full_name ?? "Collector"}</span>
                          <span className="block truncate text-xs text-stone-500">
                            {state.label} · {lastSeen(collector)}
                          </span>
                        </span>
                        {jobs ? <Pill tone="info">{jobs === 1 ? "1 job" : `${jobs} jobs`}</Pill> : <span className="text-xs text-stone-400">No jobs</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 pb-4 text-sm text-stone-500">
                No collectors yet.{" "}
                <Link href="/collectors" className="font-semibold text-emerald-700 hover:underline">
                  Invite one
                </Link>
              </p>
            )}

            <SectionTitle title="Pickups" count={loaded ? visible.length : null} hint={unpinned > 0 ? `${unpinned} without a pin` : undefined} />
            {!loaded ? (
              <RowSkeletons count={5} />
            ) : visible.length ? (
              <ul className="divide-y divide-stone-100 border-t border-stone-100">
                {visible.map((row) => {
                  const position = pinOf(row);
                  const collector = collectorName(row.collector_id);
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => openPickup(row.id)}
                        className={cx(
                          "flex w-full gap-3 px-4 py-3 text-left transition-colors",
                          row.id === selectedId ? "bg-emerald-50/60" : "hover:bg-stone-50"
                        )}
                      >
                        <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: position ? pinColors[row.status] : "transparent", boxShadow: position ? undefined : "inset 0 0 0 1.5px #d6d3d1" }} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-stone-500">{slotLabel(row)}</span>
                            <StatusBadge status={row.status} />
                          </span>
                          <span className="mt-1 block truncate text-sm font-medium text-stone-900">{row.pickup_address}</span>
                          <span className="mt-0.5 flex items-center gap-2 text-xs">
                            {collector ? <span className="truncate text-stone-600">{collector}</span> : <span className="text-amber-700">Unassigned</span>}
                            {position ? null : (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-500">
                                <MapPinOff size={11} />
                                No pin
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={Truck}
                title={filter === "active" ? "No active pickups" : filter === "today" ? "No pickups today" : "No open pickups"}
                body={counts.open ? "Try another filter." : "New bookings appear here as residents make them."}
              />
            )}
          </div>
        </Card>
      </div>

      <PickupDrawer
        request={selected}
        resident={selected ? people.get(selected.client_id) ?? null : null}
        collectors={collectors}
        onClose={() => setSelectedId(null)}
        onChanged={() => void load()}
      />
    </>
  );
}

function Counter({ label, value, loaded, warn = false }: { label: string; value: number; loaded: boolean; warn?: boolean }) {
  return (
    <div className={cx("rounded-xl px-3 py-2.5", warn ? "bg-amber-50" : "bg-stone-50")}>
      {loaded ? (
        <div className={cx("text-xl font-bold tabular-nums", warn ? "text-amber-800" : "text-stone-900")}>{value}</div>
      ) : (
        <Skeleton className="my-1 h-5 w-8" />
      )}
      <div className="mt-0.5 text-[11px] font-medium leading-tight text-stone-500">{label}</div>
    </div>
  );
}

function SectionTitle({ title, count, hint }: { title: string; count: number | null; hint?: string | undefined }) {
  return (
    <div className="flex items-baseline justify-between px-4 pb-2 pt-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
        {title}
        {count !== null ? <span className="ml-1.5 tabular-nums text-stone-400">{count}</span> : null}
      </h2>
      {hint ? <span className="text-xs text-stone-400">{hint}</span> : null}
    </div>
  );
}

function RowSkeletons({ count }: { count: number }) {
  return (
    <div className="space-y-2 px-4 pb-4">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-11" />
      ))}
    </div>
  );
}
