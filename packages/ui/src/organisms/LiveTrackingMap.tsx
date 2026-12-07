import { decodePolyline, type LocationPoint, type RequestStatus } from "@borlaman/shared";
import { useMemo } from "react";
import { Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";

export interface LiveTrackingMapProps {
  pickupLocation: LocationPoint & { address?: string };
  collectorLocation?: LocationPoint | null;
  routePolyline?: string | null;
  eta?: string | null;
  status: RequestStatus;
  height?: number;
}

export function LiveTrackingMap({
  pickupLocation,
  collectorLocation,
  routePolyline,
  eta,
  status,
  height = 260
}: LiveTrackingMapProps) {
  const routeCoordinates = useMemo(() => (routePolyline ? decodePolyline(routePolyline) : []), [routePolyline]);
  const showCollector = Boolean(collectorLocation && ["accepted", "on_the_way", "arrived"].includes(status));
  const latitudeDelta = collectorLocation ? Math.abs(pickupLocation.lat - collectorLocation.lat) + 0.04 : 0.04;
  const longitudeDelta = collectorLocation ? Math.abs(pickupLocation.lng - collectorLocation.lng) + 0.04 : 0.04;

  return (
    <View className="overflow-hidden rounded-3xl border border-stone-200/70 bg-white dark:border-stone-800 dark:bg-stone-900" style={{ height }}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        initialRegion={{
          latitude: pickupLocation.lat,
          longitude: pickupLocation.lng,
          latitudeDelta,
          longitudeDelta
        }}
        region={{
          latitude: collectorLocation ? (pickupLocation.lat + collectorLocation.lat) / 2 : pickupLocation.lat,
          longitude: collectorLocation ? (pickupLocation.lng + collectorLocation.lng) / 2 : pickupLocation.lng,
          latitudeDelta,
          longitudeDelta
        }}
      >
        <Marker
          coordinate={{ latitude: pickupLocation.lat, longitude: pickupLocation.lng }}
          title="Pickup"
          description={pickupLocation.address ?? "Pickup location"}
          pinColor="#10B981"
        />
        {showCollector && collectorLocation ? (
          <Marker
            coordinate={{ latitude: collectorLocation.lat, longitude: collectorLocation.lng }}
            title="Collector"
            description="Live collector location"
            pinColor="#0EA5E9"
          />
        ) : null}
        {routeCoordinates.length > 0 ? (
          <Polyline
            coordinates={routeCoordinates.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
            strokeColor={status === "completed" ? "#94A3B8" : "#047857"}
            strokeWidth={5}
          />
        ) : null}
      </MapView>

      {eta ? (
        <View className="absolute right-3 top-3 rounded-full bg-white px-3 py-2 shadow dark:bg-slate-900">
          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">ETA {eta}</Text>
        </View>
      ) : null}

      {status === "arrived" ? (
        <View className="absolute bottom-3 left-3 right-3 rounded-lg bg-sky-600 px-3 py-2">
          <Text className="text-center text-sm font-bold text-white">Collector has arrived</Text>
        </View>
      ) : null}
    </View>
  );
}
