import { decodePolyline, type LocationPoint, type RequestStatus } from "@borlaman/shared";
import { Truck } from "lucide-react-native";
import { useEffect, useMemo, useRef } from "react";
import { Platform, Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { FadeView, PulseDot } from "../motion";
import { colors, shadow } from "../tokens";

export interface LiveTrackingMapProps {
  pickupLocation: LocationPoint & { address?: string };
  collectorLocation?: LocationPoint | null;
  routePolyline?: string | null;
  eta?: string | null;
  status: RequestStatus;
  height?: number;
}

const liveStatuses: RequestStatus[] = ["accepted", "on_the_way", "arrived"];

/** Pickup pin, the collector's live position and the road between them. */
export function LiveTrackingMap({
  pickupLocation,
  collectorLocation,
  routePolyline,
  eta,
  status,
  height = 260
}: LiveTrackingMapProps) {
  const mapRef = useRef<MapView>(null);
  const routeCoordinates = useMemo(() => (routePolyline ? decodePolyline(routePolyline) : []), [routePolyline]);
  const showCollector = Boolean(collectorLocation && liveStatuses.includes(status));

  // Keep both points in view as the collector moves.
  useEffect(() => {
    const points = [pickupLocation, ...(showCollector && collectorLocation ? [collectorLocation] : [])];
    if (points.length < 2) {
      mapRef.current?.animateToRegion(
        { latitude: pickupLocation.lat, longitude: pickupLocation.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 },
        400
      );
      return;
    }
    mapRef.current?.fitToCoordinates(
      points.map((point) => ({ latitude: point.lat, longitude: point.lng })),
      { edgePadding: { top: 60, right: 50, bottom: 60, left: 50 }, animated: true }
    );
  }, [pickupLocation.lat, pickupLocation.lng, collectorLocation?.lat, collectorLocation?.lng, showCollector]);

  return (
    <View className="overflow-hidden rounded-3xl border border-stone-200/70 bg-stone-100 dark:border-stone-800 dark:bg-stone-900" style={{ height }}>
      <MapView
        ref={mapRef}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        style={{ flex: 1 }}
        initialRegion={{ latitude: pickupLocation.lat, longitude: pickupLocation.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        pitchEnabled={false}
        toolbarEnabled={false}
      >
        {routeCoordinates.length > 0 ? (
          <Polyline
            coordinates={routeCoordinates.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
            strokeColor={status === "completed" ? "#A8A29E" : colors.brand}
            strokeWidth={5}
          />
        ) : null}
        <Marker
          coordinate={{ latitude: pickupLocation.lat, longitude: pickupLocation.lng }}
          title="Pickup"
          description={pickupLocation.address ?? "Pickup location"}
          pinColor={colors.brand}
        />
        {showCollector && collectorLocation ? (
          <Marker
            coordinate={{ latitude: collectorLocation.lat, longitude: collectorLocation.lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            title="Collector"
            tracksViewChanges={false}
          >
            <View
              style={[
                { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandStrong, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
                shadow.raised
              ]}
            >
              <Truck size={16} color={colors.white} />
            </View>
          </Marker>
        ) : null}
      </MapView>

      {eta && status !== "arrived" ? (
        <FadeView className="absolute right-3 top-3 flex-row items-center gap-2 rounded-full bg-white px-3 py-2 dark:bg-stone-900" style={shadow.card}>
          <PulseDot size={8} />
          <Text className="text-[13px] font-bold text-emerald-800 dark:text-emerald-200">{eta} away</Text>
        </FadeView>
      ) : null}

      {status === "arrived" ? (
        <FadeView className="absolute bottom-3 left-3 right-3 flex-row items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-3 py-2.5">
          <PulseDot color="#A7F3D0" size={8} />
          <Text className="text-center text-sm font-bold text-white">Collector has arrived</Text>
        </FadeView>
      ) : null}
    </View>
  );
}
