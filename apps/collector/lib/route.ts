import {
  activeJobStatuses,
  decodePolyline,
  distanceMeters,
  getCollectorJobs,
  getOptimizedRoute,
  localDateString,
  orderStops,
  subscribeToCollectorJobs,
  type LocationPoint,
  type PickupRequest
} from "@borlaman/shared";
import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadCollectorContext, type CollectorContext } from "./collector";
import { supabase } from "./supabase";

export type RouteScope = "today" | "all";

export interface RouteStop {
  job: PickupRequest;
  /** 1-based position in the route; null for jobs without a map pin. */
  position: number | null;
  point: LocationPoint | null;
  /** Distance and time from the previous stop (or from you, for the first). */
  legMeters: number | null;
  legSeconds: number | null;
}

export interface CollectorRoute {
  context: CollectorContext | null;
  loaded: boolean;
  refreshing: boolean;
  stops: RouteStop[];
  /** Line to draw: road geometry when the router answered, else straight segments. */
  path: LocationPoint[];
  onRoads: boolean;
  totalMeters: number;
  totalSeconds: number | null;
  me: LocationPoint | null;
  locationDenied: boolean;
  /** Refetch; pass true for a pull-to-refresh so the spinner shows. */
  reload: (pull?: boolean) => Promise<void>;
}

const underway = new Set<string>(["on_the_way", "arrived", "picked_up", "awaiting_payment"]);
// A stop is "done" for routing once the waste is on the truck.
const stillToVisit = new Set<string>(["assigned", "accepted", "on_the_way", "arrived"]);

function pointOf(job: PickupRequest): LocationPoint | null {
  if (job.pickup_lat == null || job.pickup_lng == null) return null;
  const lat = Number(job.pickup_lat);
  const lng = Number(job.pickup_lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

async function currentPosition(): Promise<{ point: LocationPoint | null; denied: boolean }> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== Location.PermissionStatus.GRANTED) return { point: null, denied: true };
    const last = await Location.getLastKnownPositionAsync({ maxAge: 120000 });
    // A cold GPS fix can hang for a long time indoors; give up after 8s.
    const position =
      last ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000))
      ]));
    if (!position) return { point: null, denied: false };
    return { point: { lat: position.coords.latitude, lng: position.coords.longitude }, denied: false };
  } catch {
    return { point: null, denied: false };
  }
}

/**
 * The collector's stops for the day (or all open jobs), in the best order to
 * drive them, with per-stop distance and time. Uses the routing service for
 * real roads and falls back to a local straight-line ordering offline.
 */
export function useCollectorRoute(scope: RouteScope = "today"): CollectorRoute {
  const [context, setContext] = useState<CollectorContext | null>(null);
  const [jobs, setJobs] = useState<PickupRequest[]>([]);
  const [me, setMe] = useState<LocationPoint | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [road, setRoad] = useState<{ key: string; order: string[]; path: LocationPoint[]; legs: { distanceMeters: number; durationSeconds: number }[]; total: number; seconds: number } | null>(null);
  const routeKeyRef = useRef("");

  const reload = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    // Location arrives on its own; the job list never waits for a GPS fix.
    void currentPosition().then((position) => {
      setLocationDenied(position.denied);
      if (position.point) setMe(position.point);
    });
    const next = await loadCollectorContext();
    setContext(next);
    if (next.collector) {
      const { data } = await getCollectorJobs(supabase, next.collector.id);
      setJobs((data ?? []) as PickupRequest[]);
    } else {
      setJobs([]);
    }
    setLoaded(true);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const collectorId = context?.collector?.id ?? null;
  useEffect(() => {
    if (!collectorId) return;
    const channel = subscribeToCollectorJobs(supabase, collectorId, () => void reload());
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [collectorId, reload]);

  const today = localDateString();
  const inScope = useMemo(
    () =>
      jobs.filter(
        (job) =>
          (activeJobStatuses as readonly string[]).includes(job.status) &&
          (scope === "all" || job.scheduled_date <= today || underway.has(job.status))
      ),
    [jobs, scope, today]
  );

  const pinned = useMemo(
    () =>
      inScope
        .filter((job) => stillToVisit.has(job.status))
        .map((job) => ({ job, point: pointOf(job) }))
        .filter((entry): entry is { job: PickupRequest; point: LocationPoint } => entry.point !== null),
    [inScope]
  );

  // Round your position to ~200 m so small GPS jitter doesn't re-route.
  const origin = me ? { lat: Math.round(me.lat * 500) / 500, lng: Math.round(me.lng * 500) / 500 } : null;
  const routeKey = `${origin ? `${origin.lat},${origin.lng}` : "none"}|${pinned.map((entry) => entry.job.id).sort().join(",")}`;

  useEffect(() => {
    if (pinned.length === 0) {
      setRoad(null);
      return;
    }
    if (routeKeyRef.current === routeKey) return;
    routeKeyRef.current = routeKey;
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!url) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) =>
      getOptimizedRoute(
        `${url}/functions/v1/optimize-route`,
        me,
        pinned.map((entry) => ({ id: entry.job.id, ...entry.point })),
        data.session?.access_token
      )
        .then((result) => {
          if (cancelled) return;
          setRoad({
            key: routeKey,
            order: result.order,
            path: result.polyline ? decodePolyline(result.polyline) : [],
            legs: result.legs,
            total: result.distanceMeters,
            seconds: result.durationSeconds
          });
        })
        .catch(() => {
          if (!cancelled) setRoad(null);
          routeKeyRef.current = "";
        })
    );
    return () => {
      cancelled = true;
    };
    // routeKey captures every input that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  return useMemo<CollectorRoute>(() => {
    const byId = new Map(pinned.map((entry) => [entry.job.id, entry]));
    const roadIsCurrent = road && road.key === routeKey && road.order.every((id) => byId.has(id));

    let ordered: { job: PickupRequest; point: LocationPoint }[];
    let legs: ({ distanceMeters: number; durationSeconds: number } | null)[];
    if (roadIsCurrent) {
      ordered = road.order.map((id) => byId.get(id)!).filter(Boolean);
      legs = road.legs;
    } else {
      ordered = orderStops(
        pinned.map((entry) => ({ id: entry.job.id, lat: entry.point.lat, lng: entry.point.lng, entry })),
        me
      ).map((stop) => stop.entry);
      legs = ordered.map((entry, index) => {
        const from = index === 0 ? me : ordered[index - 1]!.point;
        return from ? { distanceMeters: distanceMeters(from, entry.point) * 1.3, durationSeconds: 0 } : null;
      });
    }

    const stops: RouteStop[] = ordered.map((entry, index) => ({
      job: entry.job,
      position: index + 1,
      point: entry.point,
      legMeters: legs[index]?.distanceMeters ?? null,
      legSeconds: roadIsCurrent ? (legs[index]?.durationSeconds ?? null) : null
    }));
    // Jobs already collected, or without a pin, follow the route.
    const routedIds = new Set(stops.map((stop) => stop.job.id));
    for (const job of inScope) {
      if (routedIds.has(job.id)) continue;
      stops.push({ job, position: null, point: pointOf(job), legMeters: null, legSeconds: null });
    }

    const straight = [...(me ? [me] : []), ...ordered.map((entry) => entry.point)];
    return {
      context,
      loaded,
      refreshing,
      stops,
      path: roadIsCurrent && road.path.length > 1 ? road.path : straight,
      onRoads: Boolean(roadIsCurrent && road.path.length > 1),
      totalMeters: roadIsCurrent ? road.total : legs.reduce((sum, leg) => sum + (leg?.distanceMeters ?? 0), 0),
      totalSeconds: roadIsCurrent ? road.seconds : null,
      me,
      locationDenied,
      reload
    };
  }, [context, loaded, refreshing, pinned, road, routeKey, me, inScope, locationDenied, reload]);
}
