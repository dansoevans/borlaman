import {
  logCollectorLocation,
  updateCollectorLocation,
  type LocationPoint,
  type RequestStatus
} from "@borlaman/shared";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const trackingStatuses: RequestStatus[] = ["on_the_way", "arrived"];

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
  const [permissionStatus, setPermissionStatus] = useState<Location.PermissionStatus | null>(null);

  useEffect(() => {
    if (!collectorId || !requestId || !trackingStatuses.includes(status)) return;

    const activeCollectorId = collectorId;
    const activeRequestId = requestId;
    let subscription: Location.LocationSubscription | null = null;
    const channel = supabase.channel(`tracking:${activeRequestId}`, {
      config: { presence: { key: activeCollectorId } }
    });

    async function startTracking() {
      const permission = await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(permission.status);

      if (permission.status !== Location.PermissionStatus.GRANTED) return;

      await channel.subscribe();

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 10
        },
        async (position) => {
          const nextLocation: LocationPoint = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            heading: position.coords.heading,
            speed: position.coords.speed,
            updated_at: new Date().toISOString()
          };

          setLocation(nextLocation);
          await Promise.all([
            updateCollectorLocation(supabase, activeCollectorId, nextLocation),
            logCollectorLocation(supabase, activeCollectorId, activeRequestId, nextLocation),
            channel.track({
              collector_id: activeCollectorId,
              ...nextLocation
            })
          ]);
        }
      );
    }

    void startTracking();

    return () => {
      subscription?.remove();
      void supabase.removeChannel(channel);
    };
  }, [collectorId, requestId, status]);

  return { location, permissionStatus };
}
