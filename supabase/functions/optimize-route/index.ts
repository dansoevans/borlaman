// Directions and multi-stop route optimisation for the apps.
//
// Two request shapes:
//   { origin, destination }                 -> one route (live tracking ETA)
//   { mode: "trip", origin?, stops: [...] } -> best order to visit stops
//
// Provider: Google Directions when GOOGLE_DIRECTIONS_API_KEY is set,
// otherwise OSRM (OSRM_URL, default: the free public demo server, which is
// fine for an MVP but should be self-hosted or replaced before scale).
import { createClient } from "jsr:@supabase/supabase-js@2";

interface Point {
  lat: number;
  lng: number;
}
interface StopPoint extends Point {
  id: string;
}
interface Leg {
  distanceMeters: number;
  durationSeconds: number;
}

const MAX_STOPS = 25;
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function isPoint(value: unknown): value is Point {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<Point>;
  return (
    typeof p.lat === "number" &&
    typeof p.lng === "number" &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180
  );
}

const osrmBase = (Deno.env.get("OSRM_URL") ?? "https://router.project-osrm.org").replace(/\/$/, "");
const googleKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY") ?? "";

const coord = (p: Point) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`;

async function osrmRoute(origin: Point, destination: Point) {
  const url = `${osrmBase}/route/v1/driving/${coord(origin)};${coord(destination)}?overview=full&geometries=polyline`;
  const response = await fetch(url, { headers: { "User-Agent": "borlaman-route/1.0" } });
  const data = await response.json();
  if (!response.ok || data.code !== "Ok") throw new Error(`OSRM route failed: ${data.code ?? response.status}`);
  const route = data.routes[0];
  return { polyline: route.geometry as string, distanceMeters: route.distance as number, durationSeconds: route.duration as number };
}

async function osrmTrip(origin: Point | null, stops: StopPoint[]) {
  const points: Point[] = origin ? [origin, ...stops] : stops;
  const url =
    `${osrmBase}/trip/v1/driving/${points.map(coord).join(";")}` +
    `?source=first&destination=any&roundtrip=false&overview=full&geometries=polyline`;
  const response = await fetch(url, { headers: { "User-Agent": "borlaman-route/1.0" } });
  const data = await response.json();
  if (!response.ok || data.code !== "Ok") throw new Error(`OSRM trip failed: ${data.code ?? response.status}`);

  const offset = origin ? 1 : 0;
  // waypoints are in input order; waypoint_index is each one's place in the trip.
  const placed = (data.waypoints as { waypoint_index: number }[])
    .map((waypoint, inputIndex) => ({ inputIndex, position: waypoint.waypoint_index }))
    .filter((entry) => entry.inputIndex >= offset)
    .sort((a, b) => a.position - b.position);
  const trip = data.trips[0];
  const tripLegs = (trip.legs as { distance: number; duration: number }[]).map((leg) => ({
    distanceMeters: leg.distance,
    durationSeconds: leg.duration
  }));
  // Leg k runs from trip position k to k+1, so each stop's leg is the one ending at it.
  const legs: Leg[] = placed.map((entry) => tripLegs[entry.position - 1] ?? { distanceMeters: 0, durationSeconds: 0 });
  return {
    order: placed.map((entry) => stops[entry.inputIndex - offset].id),
    polyline: trip.geometry as string,
    distanceMeters: trip.distance as number,
    durationSeconds: trip.duration as number,
    legs,
    provider: "osrm"
  };
}

async function googleDirections(params: Record<string, string>) {
  const query = new URLSearchParams({ ...params, mode: "driving", key: googleKey });
  const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${query}`);
  const data = await response.json();
  if (!response.ok || data.status !== "OK") throw new Error(`Google directions failed: ${data.status}`);
  return data.routes[0];
}

async function googleRoute(origin: Point, destination: Point) {
  const route = await googleDirections({ origin: `${origin.lat},${origin.lng}`, destination: `${destination.lat},${destination.lng}` });
  const leg = route.legs[0];
  return { polyline: route.overview_polyline.points as string, distanceMeters: leg.distance.value as number, durationSeconds: leg.duration.value as number };
}

async function googleTrip(origin: Point | null, stops: StopPoint[]) {
  const start = origin ?? stops[0];
  // Google needs a fixed destination: use the stop farthest from the start.
  const far = (p: Point) => (p.lat - start.lat) ** 2 + (p.lng - start.lng) ** 2;
  const candidates = origin ? stops : stops.slice(1);
  const destination = candidates.reduce((best, stop) => (far(stop) > far(best) ? stop : best), candidates[0]);
  const middle = candidates.filter((stop) => stop !== destination);
  const route = await googleDirections({
    origin: `${start.lat},${start.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    ...(middle.length ? { waypoints: `optimize:true|${middle.map((s) => `${s.lat},${s.lng}`).join("|")}` } : {})
  });
  const ordered = [...(origin ? [] : [stops[0]]), ...(route.waypoint_order as number[]).map((i) => middle[i]), destination];
  const legs: Leg[] = (route.legs as { distance: { value: number }; duration: { value: number } }[]).map((leg) => ({
    distanceMeters: leg.distance.value,
    durationSeconds: leg.duration.value
  }));
  return {
    order: ordered.map((stop) => stop.id),
    polyline: route.overview_polyline.points as string,
    distanceMeters: legs.reduce((sum, leg) => sum + leg.distanceMeters, 0),
    durationSeconds: legs.reduce((sum, leg) => sum + leg.durationSeconds, 0),
    legs: origin ? legs : [{ distanceMeters: 0, durationSeconds: 0 }, ...legs],
    provider: "google"
  };
}

function etaText(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Only signed-in users may use the router.
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "");
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth.user) return json({ error: "Sign in required" }, 401);

  const body = await request.json().catch(() => null);

  try {
    if (body?.mode === "trip") {
      const origin = isPoint(body.origin) ? body.origin : null;
      const stops: StopPoint[] = Array.isArray(body.stops)
        ? body.stops
            .filter((stop: unknown): stop is StopPoint => isPoint(stop) && typeof (stop as StopPoint).id === "string")
            .slice(0, MAX_STOPS)
        : [];
      if (stops.length === 0) return json({ order: [], polyline: "", distanceMeters: 0, durationSeconds: 0, legs: [], provider: "none" });
      if (stops.length === 1 && !origin) {
        return json({ order: [stops[0].id], polyline: "", distanceMeters: 0, durationSeconds: 0, legs: [{ distanceMeters: 0, durationSeconds: 0 }], provider: "none" });
      }
      const trip = googleKey ? await googleTrip(origin, stops) : await osrmTrip(origin, stops);
      return json(trip);
    }

    if (!isPoint(body?.origin) || !isPoint(body?.destination)) {
      return json({ error: "origin and destination must include lat and lng" }, 400);
    }
    const route = googleKey ? await googleRoute(body.origin, body.destination) : await osrmRoute(body.origin, body.destination);
    return json({ ...route, etaText: etaText(route.durationSeconds) });
  } catch (error) {
    return json({ error: "Routing failed", message: error instanceof Error ? error.message : String(error) }, 502);
  }
});
