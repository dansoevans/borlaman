import type { LocationPoint } from "../types/domain";
import type { Stop } from "../utils/geo";

export interface RouteLeg {
  distanceMeters: number;
  durationSeconds: number;
}

export interface OptimizedRoute {
  /** Stop ids in driving order. */
  order: string[];
  /** Encoded polyline (precision 5) for the whole route. */
  polyline: string;
  distanceMeters: number;
  durationSeconds: number;
  /** One leg per stop: from the previous point to that stop. */
  legs: RouteLeg[];
  provider: string;
}

/**
 * Asks the optimize-route Edge Function for the best order to visit the stops
 * along real roads, plus the line to draw. Throws when the routing service is
 * unreachable so callers can fall back to straight lines.
 */
export async function getOptimizedRoute(
  edgeFunctionUrl: string,
  origin: LocationPoint | null,
  stops: Stop[],
  accessToken?: string
): Promise<OptimizedRoute> {
  const response = await fetch(edgeFunctionUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    body: JSON.stringify({ mode: "trip", origin, stops: stops.map(({ id, lat, lng }) => ({ id, lat, lng })) })
  });
  if (!response.ok) throw new Error(`Route request failed with ${response.status}`);
  const data = (await response.json()) as Partial<OptimizedRoute>;
  if (!Array.isArray(data.order)) throw new Error("Route response had no order");
  return {
    order: data.order.map(String),
    polyline: String(data.polyline ?? ""),
    distanceMeters: Number(data.distanceMeters ?? 0),
    durationSeconds: Number(data.durationSeconds ?? 0),
    legs: Array.isArray(data.legs) ? data.legs.map((leg) => ({ distanceMeters: Number(leg.distanceMeters ?? 0), durationSeconds: Number(leg.durationSeconds ?? 0) })) : [],
    provider: String(data.provider ?? "unknown")
  };
}
