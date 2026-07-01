import { formatEta } from "../utils/polyline";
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
