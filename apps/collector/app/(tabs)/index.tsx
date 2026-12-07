import { type PickupRequest } from "@borlaman/shared";
import {
  Avatar,
  Banner,
  Body,
  Button,
  Caption,
  Card,
  Divider,
  Heading,
  IconButton,
  ListRow,
  RequestCard,
  SectionHeader,
  SkeletonList,
  StatTile,
  Screen,
  colors
} from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { Bell, CalendarCheck, ClipboardList, Inbox, Star, UsersRound, Wallet } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { loadCollectorContext, type CollectorContext } from "../../lib/collector";
import { ghs, isSameDay, startOfWeek } from "../../lib/format";
import { useUnreadCount } from "../../lib/notifications";
import { supabase } from "../../lib/supabase";

const activeStatuses = ["assigned", "accepted", "on_the_way", "arrived", "picked_up", "awaiting_payment"];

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

export default function CollectorDashboardScreen() {
  const unread = useUnreadCount();
  const [context, setContext] = useState<CollectorContext | null>(null);
  const [active, setActive] = useState<PickupRequest[]>([]);
  const [earnings, setEarnings] = useState<Earnings>({ today: 0, week: 0, total: 0, completed: 0 });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    const next = await loadCollectorContext();
    setContext(next);

    if (next.collector) {
      const { data: jobs } = await supabase
        .from("requests")
        .select("*")
        .eq("collector_id", next.collector.id)
        .in("status", [...activeStatuses, "completed"])
        .order("scheduled_date", { ascending: true })
        .order("scheduled_time", { ascending: true });
      const rows = (jobs ?? []) as PickupRequest[];
      const done = rows.filter((job) => job.status === "completed");
      const now = new Date();
      const weekStart = startOfWeek(now);
      const summary = done.reduce<Earnings>(
        (acc, job) => {
          const amount = Number(job.final_price ?? 0);
          const when = new Date(job.completed_at ?? job.updated_at);
          acc.total += amount;
          if (when >= weekStart) acc.week += amount;
          if (isSameDay(when, now)) acc.today += amount;
          return acc;
        },
        { today: 0, week: 0, total: 0, completed: done.length }
      );
      setActive(rows.filter((job) => activeStatuses.includes(job.status)));
      setEarnings(summary);
    } else {
      setActive([]);
    }
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const profile = context?.profile ?? null;
  const collector = context?.collector ?? null;
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const next = active[0];

  return (
    <Screen refreshing={refreshing} onRefresh={load}>
      <View className="mb-6 flex-row items-center gap-3">
        <Avatar name={profile?.full_name ?? "Collector"} uri={profile?.avatar_url ?? null} size={48} />
        <View className="flex-1">
          <Caption>{greeting()}</Caption>
          <Text className="text-[22px] font-bold tracking-tight text-stone-900 dark:text-stone-50" numberOfLines={1}>
            {firstName}
          </Text>
        </View>
        <IconButton icon={Bell} label="Alerts" badge={unread} onPress={() => router.push("/(tabs)/notifications")} />
      </View>

      {!context ? (
        <SkeletonList count={2} />
      ) : !collector ? (
        context.isAdmin ? (
          <Card tone="tint">
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-stone-900">
              <UsersRound size={22} color={colors.brand} />
            </View>
            <Heading>Manage your team</Heading>
            <Body className="mt-1">Verify new collectors and set their per-kg rates from the Team tab.</Body>
            <Button className="mt-4" onPress={() => router.push("/(tabs)/team")}>
              Open Team
            </Button>
          </Card>
        ) : (
          <Banner tone="warning" title="No collector profile" body="This account isn't linked to a collector yet. Contact your business admin." />
        )
      ) : (
        <>
          {!collector.is_verified ? (
            <Banner
              className="mb-5"
              tone="warning"
              title="Waiting for verification"
              body="Your business is reviewing your account. Pickup requests appear once you're verified."
            />
          ) : null}

          <Card tone="brand">
            <View className="flex-row items-center gap-2">
              <Wallet size={18} color={colors.brandSoft} />
              <Text className="text-sm font-medium text-emerald-100">Earned today</Text>
            </View>
            <Text className="mt-2 text-[36px] font-bold tracking-tight text-white">{ghs(earnings.today)}</Text>
            <View className="mt-4 flex-row border-t border-emerald-700 pt-4">
              <View className="flex-1">
                <Text className="text-xs text-emerald-200">This week</Text>
                <Text className="mt-0.5 text-base font-semibold text-white">{ghs(earnings.week)}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-xs text-emerald-200">All time</Text>
                <Text className="mt-0.5 text-base font-semibold text-white">{ghs(earnings.total)}</Text>
              </View>
            </View>
          </Card>

          <View className="mt-3 flex-row gap-3">
            <StatTile icon={ClipboardList} label="Active jobs" value={active.length} />
            <StatTile icon={CalendarCheck} label="Completed" value={earnings.completed} />
            <StatTile
              icon={Star}
              label="Rating"
              value={collector.avg_rating && Number(collector.avg_rating) > 0 ? Number(collector.avg_rating).toFixed(1) : "–"}
            />
          </View>

          <SectionHeader title="Next job" {...(active.length > 1 ? { action: "See all", onAction: () => router.push("/(tabs)/jobs") } : {})} />
          {next ? (
            <View className="gap-3">
              <RequestCard request={next} onPress={() => router.push(`/(tabs)/requests/${next.id}`)} />
              <Button size="lg" onPress={() => router.push(`/(tabs)/requests/${next.id}`)}>
                Start
              </Button>
            </View>
          ) : (
            <Card>
              <Heading>No jobs lined up</Heading>
              <Body className="mt-1">{collector.is_verified ? "Pick one from the open requests." : "Jobs appear here once you're verified."}</Body>
            </Card>
          )}

          <SectionHeader title="Shortcuts" />
          <Card padded={false} className="px-4">
            <ListRow icon={Inbox} title="Open requests" subtitle="Pickups waiting for a collector" onPress={() => router.push("/(tabs)/feed")} />
            <Divider />
            <ListRow icon={ClipboardList} title="My jobs" subtitle="Pickups you've accepted" onPress={() => router.push("/(tabs)/jobs")} />
          </Card>
        </>
      )}
    </Screen>
  );
}
