import { formatEta } from "../utils/polyline";
import { distanceMeters } from "../utils/geo";
import type { LocationPoint, RouteSummary } from "../types/domain";

export async function getDirections(
  origin: LocationPoint,
  destination: LocationPoint,
  edgeFunctionUrl: string,
  accessToken?: string
): Promise<RouteSummary> {
  const response = await fetch(edgeFunctionUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    body: JSON.stringify({ origin, destination })
  });

  if (!response.ok) {
    throw new Error(`Directions request failed with ${response.status}`);
  }

  const data = (await response.json()) as Partial<RouteSummary>;
  const durationSeconds = Number(data.durationSeconds ?? 0);

  return {
    polyline: String(data.polyline ?? ""),
    distanceMeters: Number(data.distanceMeters ?? 0),
    durationSeconds,
    etaText: data.etaText ?? formatEta(durationSeconds)
  };
}

/** Ask for a new road route only after this much movement or time. */
export const ROUTE_REFRESH_METERS = 200;
export const ROUTE_REFRESH_MS = 60_000;

export interface RouteFetchMark {
  origin: LocationPoint;
  destination: LocationPoint;
  at: number;
}

/**
 * Whether a live ETA needs a fresh route. Collectors report a position every
 * few seconds; asking the router each time would cost ~180 calls a trip.
 */
export function shouldRefreshRoute(
  last: RouteFetchMark | null,
  origin: LocationPoint,
  destination: LocationPoint,
  now = Date.now()
) {
  if (!last) return true;
  if (distanceMeters(last.destination, destination) > 25) return true;
  return now - last.at >= ROUTE_REFRESH_MS || distanceMeters(last.origin, origin) >= ROUTE_REFRESH_METERS;
}
