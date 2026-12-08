import { getClientRequests, type PickupRequest } from "@borlaman/shared";
import {
  Appear,
  Button,
  EmptyState,
  RequestCard,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SkeletonList,
} from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { CalendarPlus, ClipboardList, Plus } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { supabase } from "../../lib/supabase";

type Filter = "active" | "completed" | "cancelled" | "all";

const emptyCopy: Record<Filter, { title: string; body: string }> = {
  active: {
    title: "No upcoming pickups",
    body: "Book a pickup and you can follow it here.",
  },
  completed: {
    title: "No completed pickups",
    body: "Finished pickups and receipts show here.",
  },
  cancelled: {
    title: "Nothing cancelled",
    body: "Pickups you cancel show here.",
  },
  all: {
    title: "No pickups yet",
    body: "Book your first pickup to get started.",
  },
};

export default function HistoryScreen() {
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [filter, setFilter] = useState<Filter>("active");
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { data: rows } = await getClientRequests(
      supabase,
      data.user.id,
      {},
      0,
      200,
    );
    setRequests((rows ?? []) as PickupRequest[]);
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

  const groups = useMemo(() => {
    const active = requests.filter(
      (request) =>
        request.status !== "completed" && request.status !== "cancelled",
    );
    return {
      active,
      completed: requests.filter((request) => request.status === "completed"),
      cancelled: requests.filter((request) => request.status === "cancelled"),
      all: requests,
    } satisfies Record<Filter, PickupRequest[]>;
  }, [requests]);

  const visible = groups[filter];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Pickups"
        right={
          <Button
            size="sm"
            icon={Plus}
            onPress={() => router.push("/(tabs)/new-request")}
          >
            New
          </Button>
        }
      />
      <SegmentedControl<Filter>
        className="mb-5"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "active", label: "Active", count: groups.active.length },
          { value: "completed", label: "Completed" },
          { value: "cancelled", label: "Cancelled" },
          { value: "all", label: "All" },
        ]}
      />
      {!loaded ? (
        <SkeletonList count={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={filter === "active" ? CalendarPlus : ClipboardList}
          title={emptyCopy[filter].title}
          body={emptyCopy[filter].body}
          {...(filter === "active" || filter === "all"
            ? {
                action: "Book a pickup",
                onAction: () => router.push("/(tabs)/new-request"),
              }
            : {})}
        />
      ) : (
        <View className="gap-3">
          {visible.map((request, index) => (
            <Appear key={request.id} index={index}>
              <RequestCard
                request={request}
                onPress={() => router.push(`/(tabs)/requests/${request.id}`)}
              />
            </Appear>
          ))}
        </View>
      )}
    </Screen>
  );
}
