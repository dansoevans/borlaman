import type { LocationPoint, RequestStatus } from "@borlaman/shared";
import { useEffect, useState } from "react";
import { onTrackedLocation, startTracking, stopTrackingFor, type TrackingMode } from "../lib/backgroundTracking";

const trackingStatuses: RequestStatus[] = ["on_the_way", "arrived"];

/**
 * Shares the collector's location while a pickup is on the way or arrived.
 * Sharing keeps going after this screen closes (and in the background when
 * allowed), and stops once the pickup leaves those statuses.
 */
export function useCollectorTracking({
  collectorId,
  requestId,
  status
}: {
  collectorId: string | null;
  requestId: string | null;
  status: RequestStatus;
}) {
  const [location, setLocation] = useState<LocationPoint | null>(null);
  const [mode, setMode] = useState<TrackingMode | null>(null);

  useEffect(() => onTrackedLocation(setLocation), []);

  const shouldTrack = trackingStatuses.includes(status);

  useEffect(() => {
    if (!collectorId || !requestId) return;
    if (!shouldTrack) {
      setMode(null);
      void stopTrackingFor(requestId);
      return;
    }
    let cancelled = false;
    void startTracking(collectorId, requestId)
      .then((next) => {
        if (!cancelled) setMode(next);
      })
      .catch(() => {
        if (!cancelled) setMode("denied");
      });
    return () => {
      cancelled = true;
    };
  }, [collectorId, requestId, shouldTrack]);

  return {
    location,
    mode,
    permissionStatus: mode === null ? null : mode === "denied" ? ("denied" as const) : ("granted" as const)
  };
}
