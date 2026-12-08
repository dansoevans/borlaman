import type { LocationPoint } from "../types/domain";

/** Straight-line distance in metres between two points. */
export function distanceMeters(a: LocationPoint, b: LocationPoint) {
  const radius = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}

/** "850 m" or "4.2 km". */
export function formatDistance(meters: number) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}

/** "12 min" or "1 h 5 min". */
export function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export interface Stop {
  id: string;
  lat: number;
  lng: number;
}

function pathLength(start: LocationPoint | null, stops: Stop[]) {
  let total = 0;
  let previous: LocationPoint | null = start;
  for (const stop of stops) {
    if (previous) total += distanceMeters(previous, stop);
    previous = stop;
  }
  return total;
}

/**
 * Orders stops into a short driving loop without a network call: nearest
 * neighbour from the start, then 2-opt to remove crossings. Good for the
 * handful of stops a collector has in a day; the server can refine it with
 * real road distances.
 */
export function orderStops<T extends Stop>(stops: T[], start: LocationPoint | null): T[] {
  if (stops.length <= 2 && !start) return [...stops];
  const remaining = [...stops];
  const ordered: T[] = [];
  let cursor: LocationPoint | null = start;
  while (remaining.length > 0) {
    let best = 0;
    if (cursor) {
      let bestDistance = Infinity;
      remaining.forEach((stop, index) => {
        const d = distanceMeters(cursor as LocationPoint, stop);
        if (d < bestDistance) {
          bestDistance = d;
          best = index;
        }
      });
    }
    const [next] = remaining.splice(best, 1);
    ordered.push(next as T);
    cursor = next as T;
  }

  let improved = true;
  let route = ordered;
  let guard = 0;
  while (improved && guard < 50) {
    improved = false;
    guard += 1;
    for (let i = 0; i < route.length - 1; i += 1) {
      for (let j = i + 1; j < route.length; j += 1) {
        const candidate = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
        if (pathLength(start, candidate) + 1 < pathLength(start, route)) {
          route = candidate;
          improved = true;
        }
      }
    }
  }
  return route;
}

/**
 * Opens turn-by-turn directions through every stop in Google Maps (app or
 * web). Google allows up to 9 waypoints in a link, so longer routes are
 * trimmed to the next 10 stops.
 */
export function googleMapsDirectionsUrl(stops: LocationPoint[], origin?: LocationPoint | null) {
  const next = stops.slice(0, 10);
  const destination = next[next.length - 1];
  if (!destination) return null;
  const params = new URLSearchParams({ api: "1", travelmode: "driving", destination: `${destination.lat},${destination.lng}` });
  if (origin) params.set("origin", `${origin.lat},${origin.lng}`);
  const waypoints = next.slice(0, -1).map((stop) => `${stop.lat},${stop.lng}`);
  if (waypoints.length > 0) params.set("waypoints", waypoints.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Directions to a single point in Apple Maps. */
export function appleMapsDirectionsUrl(stop: LocationPoint) {
  return `http://maps.apple.com/?daddr=${stop.lat},${stop.lng}&dirflg=d`;
}
