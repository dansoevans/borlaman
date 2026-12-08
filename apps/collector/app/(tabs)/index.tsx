import { formatDistance, formatDuration, type PickupRequest } from "@borlaman/shared";
import {
  Appear,
  Avatar,
  Banner,
  Body,
  Button,
  Caption,
  Card,
  Heading,
  IconButton,
  PulseDot,
  RequestCard,
  SectionHeader,
  SkeletonList,
  StatTile,
  Screen,
  colors,
  haptic,
  showToast,
  useCountUp
} from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { Bell, CalendarCheck, ChevronRight, ClipboardList, Navigation, Star, UsersRound, Wallet } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Linking, Platform, Switch, Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { setCollectorOnline } from "../../lib/collector";
import { ghs, isSameDay, startOfWeek } from "../../lib/format";
import { useUnreadCount } from "../../lib/notifications";
import { useCollectorRoute, type CollectorRoute } from "../../lib/route";
import { supabase } from "../../lib/supabase";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

interface Earnings {
  today: number;
  week: number;
  total: number;
  completed: number;
}

function EarningsCard({ earnings }: { earnings: Earnings }) {
  const today = useCountUp(earnings.today);
  return (
    <Card tone="brand">
      <View className="flex-row items-center gap-2">
        <Wallet size={16} color={colors.brandSoft} />
        <Text className="text-sm font-medium text-emerald-100">Today</Text>
      </View>
      <Text className="mt-1 text-[38px] font-bold tracking-tight text-white">{ghs(today)}</Text>
      <View className="mt-3 flex-row border-t border-emerald-700/70 pt-3">
        <View className="flex-1">
          <Text className="text-xs text-emerald-200">This week</Text>
          <Text className="mt-0.5 text-base font-semibold text-white">{ghs(earnings.week)}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs text-emerald-200">All time</Text>
          <Text className="mt-0.5 text-base font-semibold text-white">{ghs(earnings.total)}</Text>
        </View>
        <View>
          <Text className="text-xs text-emerald-200">Jobs done</Text>
          <Text className="mt-0.5 text-base font-semibold text-white">{earnings.completed}</Text>
        </View>
      </View>
    </Card>
  );
}

function RoutePreview({ route }: { route: CollectorRoute }) {
  const routed = route.stops.filter((stop) => stop.position && stop.point);
  const points = [...routed.map((stop) => stop.point!), ...(route.me ? [route.me] : [])];
  if (points.length === 0) return null;
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const region = {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
    longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    latitudeDelta: Math.max(0.02, (Math.max(...lats) - Math.min(...lats)) * 1.6),
    longitudeDelta: Math.max(0.02, (Math.max(...lngs) - Math.min(...lngs)) * 1.6)
  };
  return (
    <View className="h-40 overflow-hidden rounded-2xl" pointerEvents="none">
      <MapView
        style={{ flex: 1 }}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
        region={region}
        liteMode
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        showsUserLocation
      >
        {route.path.length > 1 ? (
          <Polyline
            coordinates={route.path.map((point) => ({ latitude: point.lat, longitude: point.lng }))}
            strokeColor={colors.brand}
            strokeWidth={4}
          />
        ) : null}
        {routed.map((stop) => (
          <Marker key={stop.job.id} coordinate={{ latitude: stop.point!.lat, longitude: stop.point!.lng }} tracksViewChanges={false} anchor={{ x: 0.5, y: 0.5 }}>
            <View
              style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.brand, borderWidth: 2, borderColor: colors.white, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: colors.white, fontSize: 11, fontWeight: "800" }}>{stop.position}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

export default function CollectorDashboardScreen() {
  const unread = useUnreadCount();
  const route = useCollectorRoute("today");
  const context = route.context;
  const collector = context?.collector ?? null;
  const [earnings, setEarnings] = useState<Earnings>({ today: 0, week: 0, total: 0, completed: 0 });
  const [online, setOnline] = useState(false);

  useEffect(() => {
    setOnline(collector?.status === "online" || collector?.status === "on_job");
  }, [collector?.status]);

  const collectorId = collector?.id ?? null;
  const loadEarnings = useCallback(async () => {
    if (!collectorId) return;
    const { data } = await supabase
      .from("requests")
      .select("final_price, completed_at, updated_at")
      .eq("collector_id", collectorId)
      .eq("status", "completed");
    const done = (data ?? []) as Pick<PickupRequest, "final_price" | "completed_at" | "updated_at">[];
    const now = new Date();
    const weekStart = startOfWeek(now);
    setEarnings(
      done.reduce<Earnings>(
        (acc, job) => {
          const amount = Number(job.final_price ?? 0);
          const when = new Date(job.completed_at ?? job.updated_at);
          acc.total += amount;
          if (when >= weekStart) acc.week += amount;
          if (isSameDay(when, now)) acc.today += amount;
          return acc;
        },
        { today: 0, week: 0, total: 0, completed: done.length }
      )
    );
  }, [collectorId]);

  useFocusEffect(
    useCallback(() => {
      void loadEarnings();
    }, [loadEarnings])
  );

  async function toggleOnline(next: boolean) {
    if (!collectorId) return;
    haptic(next ? "success" : "light");
    setOnline(next);
    const { error } = await setCollectorOnline(collectorId, next);
    if (error) {
      setOnline(!next);
      showToast("Couldn't update status", "error");
    } else {
      showToast(next ? "You're online" : "You're offline", next ? "success" : "info");
    }
  }

  const profile = context?.profile ?? null;
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const activeJobs = route.stops.length;
  const nextStop = route.stops.find((stop) => stop.position) ?? route.stops[0] ?? null;
  const routedCount = route.stops.filter((stop) => stop.position).length;

  return (
    <Screen
      refreshing={route.refreshing}
      onRefresh={() => {
        void route.reload(true);
        void loadEarnings();
      }}
    >
      <Appear className="mb-5 flex-row items-center gap-3">
        <Avatar name={profile?.full_name ?? "Collector"} uri={profile?.avatar_url ?? null} size={48} />
        <View className="flex-1">
          <Caption>{greeting()}</Caption>
          <Text className="text-[22px] font-bold tracking-tight text-stone-900 dark:text-stone-50" numberOfLines={1}>
            {firstName}
          </Text>
        </View>
        <IconButton icon={Bell} label="Alerts" badge={unread} onPress={() => router.push("/(tabs)/notifications")} />
      </Appear>

      {!route.loaded ? (
        <SkeletonList count={2} />
      ) : !collector ? (
        context?.isAdmin ? (
          <Card tone="tint">
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-stone-900">
              <UsersRound size={22} color={colors.brand} />
            </View>
            <Heading>Manage your team</Heading>
            <Body className="mt-1">Verify collectors and set their rates.</Body>
            <Button className="mt-4" onPress={() => router.push("/(tabs)/team")}>
              Open Team
            </Button>
          </Card>
        ) : (
          <Banner tone="warning" title="No collector profile" body="Ask your business admin to add you." />
        )
      ) : (
        <>
          {!collector.is_verified ? (
            <Banner className="mb-4" tone="warning" title="Waiting for verification" body="Requests appear once your business verifies you." />
          ) : (
            <Appear index={1}>
              <View className="mb-4 flex-row items-center gap-3 rounded-3xl border border-stone-200/70 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900">
                <PulseDot color={online ? "#10B981" : "#A8A29E"} active={online} />
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-stone-900 dark:text-stone-50">{online ? "Online" : "Offline"}</Text>
                  <Text className="text-[13px] text-stone-500 dark:text-stone-400">{online ? "Getting new requests" : "Go online to get requests"}</Text>
                </View>
                <Switch
                  value={online}
                  onValueChange={(value) => void toggleOnline(value)}
                  trackColor={{ true: colors.brand, false: "#D6D3D1" }}
                  accessibilityLabel="Online"
                />
              </View>
            </Appear>
          )}

          <Appear index={2}>
            <EarningsCard earnings={earnings} />
          </Appear>

          <Appear index={3}>
            <SectionHeader title="Today's route" {...(routedCount > 0 ? { action: "Open map", onAction: () => router.push("/(tabs)/route") } : {})} />
            {routedCount > 0 ? (
              <Card padded={false} className="overflow-hidden p-2" onPress={() => router.push("/(tabs)/route")} accessibilityLabel="Open route map">
                <RoutePreview route={route} />
                <View className="flex-row items-center gap-3 px-3 pb-2 pt-3">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-stone-900 dark:text-stone-50">
                      {routedCount} stop{routedCount === 1 ? "" : "s"}
                    </Text>
                    <Text className="text-[13px] text-stone-500 dark:text-stone-400">
                      {[
                        route.totalMeters ? `${route.onRoads ? "" : "~"}${formatDistance(route.totalMeters)}` : null,
                        route.totalSeconds ? `${formatDuration(route.totalSeconds)} driving` : null
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Ordered for the shortest drive"}
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.textSubtle} />
                </View>
              </Card>
            ) : (
              <Card>
                <Heading>No stops today</Heading>
                <Body className="mt-1">{collector.is_verified ? "Accept a request to plan your route." : "Jobs appear once you're verified."}</Body>
                {collector.is_verified ? (
                  <Button className="mt-4" size="sm" variant="secondary" onPress={() => router.push("/(tabs)/feed")}>
                    Find requests
                  </Button>
                ) : null}
              </Card>
            )}
          </Appear>

          {nextStop ? (
            <Appear index={4}>
              <SectionHeader title="Next stop" {...(activeJobs > 1 ? { action: "All jobs", onAction: () => router.push("/(tabs)/jobs") } : {})} />
              <RequestCard
                request={nextStop.job}
                distance={nextStop.legMeters != null ? formatDistance(nextStop.legMeters) : null}
                onPress={() => router.push(`/(tabs)/requests/${nextStop.job.id}`)}
                footer={
                  <View className="mt-4 flex-row gap-2">
                    <Button className="flex-1" size="sm" onPress={() => router.push(`/(tabs)/requests/${nextStop.job.id}`)}>
                      Open job
                    </Button>
                    {nextStop.point ? (
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Navigation}
                        onPress={() =>
                          void Linking.openURL(
                            `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${nextStop.point!.lat},${nextStop.point!.lng}`
                          )
                        }
                      >
                        Directions
                      </Button>
                    ) : null}
                  </View>
                }
              />
            </Appear>
          ) : null}

          <Appear index={5} className="mt-3 flex-row gap-3">
            <StatTile icon={ClipboardList} label="Active" value={activeJobs} />
            <StatTile icon={CalendarCheck} label="Completed" value={earnings.completed} />
            <StatTile
              icon={Star}
              label="Rating"
              value={collector.avg_rating && Number(collector.avg_rating) > 0 ? Number(collector.avg_rating).toFixed(1) : "–"}
            />
          </Appear>
        </>
      )}
    </Screen>
  );
}
