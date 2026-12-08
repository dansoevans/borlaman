import {
  formatGhs,
  getClientRequests,
  getProfile,
  requestProgress,
  requestStatusLabels,
  type PickupRequest,
  type Profile,
} from "@borlaman/shared";
import {
  Appear,
  Avatar,
  Button,
  Caption,
  Card,
  EmptyState,
  IconButton,
  ProgressBar,
  PulseDot,
  RequestCard,
  Screen,
  SectionHeader,
  SkeletonList,
  StatTile,
  Title,
  colors,
  useCountUp,
} from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  MapPinned,
  Recycle,
  Wallet,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { refreshUnreadCount, useUnreadCount } from "../../lib/notifications";
import { PLACEHOLDER_NAME } from "../../lib/profile";
import { supabase } from "../../lib/supabase";

const finishedStatuses = ["completed", "cancelled"];
// The collector is moving or at the door: worth a live card at the top.
const liveStatuses = ["on_the_way", "arrived"];

function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function LiveCard({ request }: { request: PickupRequest }) {
  const arrived = request.status === "arrived";
  return (
    <Card
      tone="brand"
      onPress={() => router.push(`/(tabs)/requests/${request.id}`)}
    >
      <View className="flex-row items-center gap-2">
        <PulseDot color="#A7F3D0" />
        <Text className="text-[13px] font-semibold uppercase tracking-wide text-emerald-100">
          Live
        </Text>
      </View>
      <Text className="mt-2 text-2xl font-bold text-white">
        {arrived ? "Your collector is here" : "Collector on the way"}
      </Text>
      <Text className="mt-1 text-sm text-emerald-50" numberOfLines={1}>
        {request.pickup_address}
      </Text>
      <ProgressBar
        className="mt-4"
        color="#FFFFFF"
        progress={requestProgress(request.status)}
      />
      <Button
        variant="inverse"
        className="mt-4"
        icon={MapPinned}
        onPress={() => router.push(`/(tabs)/requests/${request.id}`)}
      >
        Track pickup
      </Button>
    </Card>
  );
}

export default function ClientHomeScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const unread = useUnreadCount();

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const userId = data.user.id;

    const [profileResult, requestsResult] = await Promise.all([
      getProfile(supabase, userId),
      getClientRequests(supabase, userId, {}, 0, 100),
      refreshUnreadCount(userId),
    ]);
    if (profileResult.data) setProfile(profileResult.data as Profile);
    setRequests((requestsResult.data ?? []) as PickupRequest[]);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const { nextPickup, completedCount, activeCount, totalSpent, recent } =
    useMemo(() => {
      const active = requests
        .filter((request) => !finishedStatuses.includes(request.status))
        .sort((a, b) => {
          // A pickup that's underway beats one that's merely earlier on the calendar.
          const live =
            Number(liveStatuses.includes(b.status)) -
            Number(liveStatuses.includes(a.status));
          return (
            live ||
            `${a.scheduled_date} ${a.scheduled_time}`.localeCompare(
              `${b.scheduled_date} ${b.scheduled_time}`,
            )
          );
        });
      const completed = requests.filter(
        (request) => request.status === "completed",
      );
      return {
        nextPickup: active[0] ?? null,
        activeCount: active.length,
        completedCount: completed.length,
        totalSpent: completed.reduce(
          (sum, request) =>
            sum + Number(request.final_price ?? request.estimated_price ?? 0),
          0,
        ),
        recent: requests
          .filter((request) => request.id !== active[0]?.id)
          .slice(0, 3),
      };
    }, [requests]);

  const spent = useCountUp(totalSpent);
  const name =
    profile?.full_name && profile.full_name !== PLACEHOLDER_NAME
      ? profile.full_name
      : "";
  const firstName = name.split(" ")[0] || "there";
  const live =
    nextPickup && liveStatuses.includes(nextPickup.status) ? nextPickup : null;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Appear className="flex-row items-center justify-between pb-5 pt-2">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/profile")}
          className="flex-1 flex-row items-center gap-3"
        >
          <Avatar
            name={name || "B"}
            uri={profile?.avatar_url ?? null}
            size={46}
          />
          <View className="flex-1">
            <Caption>{greeting()}</Caption>
            <Title className="text-2xl" numberOfLines={1}>
              {firstName}
            </Title>
          </View>
        </Pressable>
        <IconButton
          icon={Bell}
          label="Alerts"
          badge={unread}
          onPress={() => router.push("/(tabs)/notifications")}
        />
      </Appear>

      <Appear index={1} className="mb-5">
        {live ? (
          <LiveCard request={live} />
        ) : (
          <Card tone="brand">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-xl font-bold text-white">
                  Book a pickup
                </Text>
                <Text className="mt-1 text-sm text-emerald-50">
                  A nearby collector comes to your door.
                </Text>
              </View>
              <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <Recycle size={26} color={colors.white} />
              </View>
            </View>
            <Button
              variant="inverse"
              className="mt-4"
              icon={CalendarPlus}
              onPress={() => router.push("/(tabs)/new-request")}
            >
              Book now
            </Button>
          </Card>
        )}
      </Appear>

      <Appear index={2} className="mb-6 flex-row gap-3">
        <StatTile
          label="Upcoming"
          value={activeCount}
          icon={CalendarCheck}
          className="flex-1"
        />
        <StatTile
          label="Completed"
          value={completedCount}
          icon={CheckCircle2}
          className="flex-1"
        />
        <StatTile
          label="Spent"
          value={formatGhs(spent)}
          icon={Wallet}
          className="flex-1"
        />
      </Appear>

      {live ? null : (
        <Appear index={3}>
          <SectionHeader title="Next pickup" />
          {!loaded ? (
            <SkeletonList count={1} />
          ) : nextPickup ? (
            <RequestCard
              request={nextPickup}
              onPress={() => router.push(`/(tabs)/requests/${nextPickup.id}`)}
              footer={
                <View className="mt-3 gap-2">
                  <ProgressBar progress={requestProgress(nextPickup.status)} />
                  <Text className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {requestStatusLabels[nextPickup.status]}
                  </Text>
                </View>
              }
            />
          ) : (
            <Card>
              <EmptyState
                icon={CalendarPlus}
                title="Nothing booked"
                body="Your next pickup shows here."
                action="Book a pickup"
                onAction={() => router.push("/(tabs)/new-request")}
              />
            </Card>
          )}
        </Appear>
      )}

      {recent.length > 0 ? (
        <View className="mt-6">
          <SectionHeader
            title="Recent"
            action="See all"
            onAction={() => router.push("/(tabs)/history")}
          />
          <View className="gap-3">
            {recent.map((request, index) => (
              <Appear key={request.id} index={index + 4}>
                <RequestCard
                  request={request}
                  onPress={() => router.push(`/(tabs)/requests/${request.id}`)}
                />
              </Appear>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
