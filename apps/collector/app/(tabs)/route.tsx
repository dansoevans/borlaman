import {
  appleMapsDirectionsUrl,
  formatDistance,
  formatDuration,
  googleMapsDirectionsUrl,
  wasteTypeLabels,
  type LocationPoint
} from "@borlaman/shared";
import {
  Appear,
  Button,
  EmptyState,
  FadeView,
  IconButton,
  PressableScale,
  Screen,
  SegmentedControl,
  StatusChip,
  colors,
  haptic,
  shadow
} from "@borlaman/ui";
import { router } from "expo-router";
import { ChevronRight, LocateFixed, MapPinOff, Navigation, Phone, Route as RouteIcon, UsersRound } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, FlatList, Linking, Platform, Text, useWindowDimensions, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE, type Region } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCollectorRoute, type RouteScope, type RouteStop } from "../../lib/route";

const ACCRA: Region = { latitude: 5.6037, longitude: -0.187, latitudeDelta: 0.12, longitudeDelta: 0.12 };
const CARD_GAP = 12;

function openDirections(point: LocationPoint | null, address: string) {
  const google = point
    ? googleMapsDirectionsUrl([point])
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const apple = point ? appleMapsDirectionsUrl(point) : `http://maps.apple.com/?q=${encodeURIComponent(address)}`;
  if (Platform.OS !== "ios") {
    if (google) void Linking.openURL(google);
    return;
  }
  ActionSheetIOS.showActionSheetWithOptions(
    { options: ["Apple Maps", "Google Maps", "Cancel"], cancelButtonIndex: 2, title: "Directions" },
    (choice) => {
      if (choice === 0) void Linking.openURL(apple);
      if (choice === 1 && google) void Linking.openURL(google);
    }
  );
}

function legText(stop: RouteStop) {
  if (stop.legMeters == null) return null;
  const distance = formatDistance(stop.legMeters);
  return stop.legSeconds ? `${distance} · ${formatDuration(stop.legSeconds)}` : `~${distance}`;
}

function StopMarker({ stop, selected }: { stop: RouteStop; selected: boolean }) {
  const live = stop.job.status === "on_the_way" || stop.job.status === "arrived";
  const size = selected ? 38 : 30;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 3,
          borderColor: colors.white,
          backgroundColor: selected ? colors.brandStrong : live ? "#7C3AED" : colors.brand
        },
        shadow.raised
      ]}
    >
      <Text style={{ color: colors.white, fontWeight: "800", fontSize: selected ? 15 : 13 }}>{stop.position}</Text>
    </View>
  );
}

function StopCard({ stop, width, onOpen }: { stop: RouteStop; width: number; onOpen: () => void }) {
  const { job } = stop;
  const types = (job.waste_types ?? []).map((type) => wasteTypeLabels[type] ?? type).join(", ");
  const leg = legText(stop);
  return (
    <View
      className="rounded-3xl border border-stone-200/70 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
      style={[{ width }, shadow.raised]}
    >
      <PressableScale onPress={onOpen} scaleTo={0.985} haptics="selection" accessibilityRole="button" accessibilityLabel="Open job">
        <View className="flex-row items-center gap-3">
          <View
            className={
              stop.position
                ? "h-9 w-9 items-center justify-center rounded-full bg-emerald-700"
                : "h-9 w-9 items-center justify-center rounded-full bg-stone-200 dark:bg-stone-700"
            }
          >
            {stop.position ? (
              <Text className="text-[15px] font-extrabold text-white">{stop.position}</Text>
            ) : (
              <MapPinOff size={16} color={colors.textMuted} />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold text-stone-900 dark:text-stone-50" numberOfLines={1}>
              {job.scheduled_time}
            </Text>
            {leg ? <Text className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">{leg}</Text> : null}
          </View>
          <StatusChip status={job.status} />
        </View>
        <Text className="mt-3 text-[15px] leading-5 text-stone-800 dark:text-stone-100" numberOfLines={2}>
          {job.pickup_address}
        </Text>
        <View className="mt-1 flex-row items-center">
          <Text className="flex-1 text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={1}>
            {[types, job.bin_size ? `${job.bin_size} bin` : null, stop.point ? null : "No map pin"].filter(Boolean).join(" · ")}
          </Text>
          <ChevronRight size={16} color={colors.textSubtle} />
        </View>
      </PressableScale>
      <View className="mt-3 flex-row gap-2">
        <Button className="flex-1" size="sm" icon={Navigation} onPress={() => openDirections(stop.point, job.pickup_address)}>
          Directions
        </Button>
        {job.contact_phone ? (
          <Button size="sm" variant="outline" icon={Phone} onPress={() => void Linking.openURL(`tel:${job.contact_phone}`)}>
            Call
          </Button>
        ) : null}
      </View>
    </View>
  );
}

export default function CollectorRouteScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const [scope, setScope] = useState<RouteScope>("today");
  const route = useCollectorRoute(scope);
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlatList<RouteStop>>(null);
  const [selected, setSelected] = useState(0);
  const cardWidth = screenWidth - 48;

  const pinned = useMemo(() => route.stops.filter((stop) => stop.point), [route.stops]);
  const routedPoints = useMemo(
    () => route.stops.filter((stop) => stop.position && stop.point).map((stop) => stop.point as LocationPoint),
    [route.stops]
  );
  const fitKey = `${scope}|${pinned.map((stop) => stop.job.id).join(",")}|${route.me ? "me" : ""}`;

  const mapPadding = { top: insets.top + 132, right: 24, bottom: 250, left: 24 };

  function fitAll() {
    const coords = [...pinned.map((stop) => stop.point as LocationPoint), ...(route.me ? [route.me] : [])].map((point) => ({
      latitude: point.lat,
      longitude: point.lng
    }));
    if (coords.length === 0) return;
    if (coords.length === 1) {
      mapRef.current?.animateToRegion({ ...coords[0]!, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 450);
      return;
    }
    mapRef.current?.fitToCoordinates(coords, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true });
  }

  useEffect(() => {
    if (!route.loaded) return;
    setSelected(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    const timer = setTimeout(fitAll, 250);
    return () => clearTimeout(timer);
    // fitKey covers the inputs that should re-frame the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, route.loaded]);

  function focusStop(index: number, fromMap = false) {
    const stop = route.stops[index];
    if (!stop) return;
    setSelected(index);
    if (fromMap) listRef.current?.scrollToIndex({ index, animated: true });
    if (stop.point) {
      mapRef.current?.animateCamera({ center: { latitude: stop.point.lat, longitude: stop.point.lng }, zoom: 15 }, { duration: 450 });
    }
  }

  if (route.loaded && !route.context?.collector) {
    return (
      <Screen>
        <EmptyState
          icon={UsersRound}
          title="Routes are for collectors"
          body="Collectors see their stops on a map here."
          {...(route.context?.isAdmin ? { action: "Open Team", onAction: () => router.push("/(tabs)/team") } : {})}
        />
      </Screen>
    );
  }

  const stopCount = route.stops.filter((stop) => stop.position).length;
  const summary =
    stopCount === 0
      ? "No stops"
      : [
          `${stopCount} stop${stopCount === 1 ? "" : "s"}`,
          route.totalMeters ? `${route.onRoads ? "" : "~"}${formatDistance(route.totalMeters)}` : null,
          route.totalSeconds ? formatDuration(route.totalSeconds) : null
        ]
          .filter(Boolean)
          .join(" · ");
  const navigateAll = googleMapsDirectionsUrl(routedPoints, route.me);

  return (
    <View className="flex-1 bg-stone-100 dark:bg-stone-950">
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        initialRegion={route.me ? { latitude: route.me.lat, longitude: route.me.lng, latitudeDelta: 0.08, longitudeDelta: 0.08 } : ACCRA}
        mapPadding={mapPadding}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        pitchEnabled={false}
      >
        {route.path.length > 1 ? (
          <Polyline
            coordinates={route.path.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
            strokeColor={colors.brand}
            strokeWidth={route.onRoads ? 5 : 3}
            {...(route.onRoads ? {} : { lineDashPattern: [8, 8] })}
          />
        ) : null}
        {route.stops.map((stop, index) =>
          stop.point && stop.position ? (
            <Marker
              key={`${stop.job.id}-${selected === index ? "on" : "off"}`}
              coordinate={{ latitude: stop.point.lat, longitude: stop.point.lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              zIndex={selected === index ? 10 : 1}
              onPress={() => {
                haptic("selection");
                focusStop(index, true);
              }}
            >
              <StopMarker stop={stop} selected={selected === index} />
            </Marker>
          ) : null
        )}
      </MapView>

      {/* Top: summary and scope */}
      <View className="absolute left-0 right-0 px-4" style={{ top: insets.top + 8 }} pointerEvents="box-none">
        <Appear>
          <View
            className="flex-row items-center gap-3 rounded-3xl border border-stone-200/70 bg-white/95 p-3 pl-4 dark:border-stone-800 dark:bg-stone-900/95"
            style={shadow.raised}
          >
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950">
              <RouteIcon size={20} color={colors.brand} />
            </View>
            <View className="flex-1">
              <Text className="text-[17px] font-bold tracking-tight text-stone-900 dark:text-stone-50">
                {scope === "today" ? "Today's route" : "All open jobs"}
              </Text>
              <Text className="text-[13px] font-medium text-stone-500 dark:text-stone-400" numberOfLines={1}>
                {route.loaded ? summary : "Planning…"}
              </Text>
            </View>
            {navigateAll && routedPoints.length > 0 ? (
              <Button size="sm" icon={Navigation} onPress={() => void Linking.openURL(navigateAll)}>
                Go
              </Button>
            ) : null}
          </View>
        </Appear>
        <View className="mt-2 flex-row items-center gap-2" pointerEvents="box-none">
          <SegmentedControl<RouteScope>
            className="flex-1 bg-white/90 dark:bg-stone-900/90"
            value={scope}
            onChange={setScope}
            options={[
              { value: "today", label: "Today" },
              { value: "all", label: "All jobs" }
            ]}
          />
          <IconButton icon={LocateFixed} label="Show whole route" onPress={fitAll} />
        </View>
        {route.locationDenied ? (
          <FadeView className="mt-2 self-start rounded-full bg-amber-100 px-3 py-1.5 dark:bg-amber-900">
            <Text className="text-xs font-semibold text-amber-900 dark:text-amber-100">Location off — distances start at stop 1</Text>
          </FadeView>
        ) : null}
      </View>

      {/* Bottom: stop cards */}
      <View className="absolute bottom-0 left-0 right-0" style={{ paddingBottom: 12 }} pointerEvents="box-none">
        {route.loaded && route.stops.length === 0 ? (
          <Appear className="mx-4 rounded-3xl bg-white p-5 dark:bg-stone-900" style={shadow.raised}>
            <Text className="text-[17px] font-bold text-stone-900 dark:text-stone-50">No stops {scope === "today" ? "today" : "yet"}</Text>
            <Text className="mt-1 text-[15px] text-stone-500 dark:text-stone-400">Accepted pickups appear here as a route.</Text>
            <Button className="mt-4" size="sm" variant="secondary" onPress={() => router.push("/(tabs)/feed")}>
              Find requests
            </Button>
          </Appear>
        ) : (
          <FlatList
            ref={listRef}
            data={route.stops}
            keyExtractor={(stop) => stop.job.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardWidth + CARD_GAP}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: 24, gap: CARD_GAP, paddingBottom: 4, paddingTop: 12 }}
            getItemLayout={(_, index) => ({ length: cardWidth + CARD_GAP, offset: (cardWidth + CARD_GAP) * index, index })}
            onMomentumScrollEnd={(event) => {
              const index = Math.round(event.nativeEvent.contentOffset.x / (cardWidth + CARD_GAP));
              if (index !== selected) {
                haptic("selection");
                focusStop(index);
              }
            }}
            renderItem={({ item, index }) => (
              <Appear index={index}>
                <StopCard stop={item} width={cardWidth} onOpen={() => router.push(`/(tabs)/requests/${item.job.id}`)} />
              </Appear>
            )}
          />
        )}
      </View>
    </View>
  );
}
