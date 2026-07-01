import { getClientRequests, requestStatusLabels, type PickupRequest, type RequestStatus } from "@borlaman/shared";
import { Button, StatusChip } from "@borlaman/ui";
import { Link } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

const filters: Array<"all" | RequestStatus> = ["all", "pending", "assigned", "completed", "cancelled"];

export default function HistoryScreen() {
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [filter, setFilter] = useState<"all" | RequestStatus>("all");
  const [refreshing, setRefreshing] = useState(false);

  const loadRequests = useCallback(async () => {
    setRefreshing(true);
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data } = await getClientRequests(
        supabase,
        userData.user.id,
        filter === "all" ? {} : { status: filter }
      );
      setRequests((data ?? []) as PickupRequest[]);
    }
    setRefreshing(false);
  }, [filter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <ScrollView
      className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRequests} />}
      contentContainerClassName="pb-10"
    >
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Pickup history</Text>
      <ScrollView horizontal className="my-5" showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {filters.map((item) => (
            <Button key={item} variant={filter === item ? "primary" : "secondary"} onPress={() => setFilter(item)}>
              {item === "all" ? "All" : requestStatusLabels[item]}
            </Button>
          ))}
        </View>
      </ScrollView>
      <View className="gap-3">
        {requests.length === 0 ? (
          <View className="rounded-xl bg-white p-5 dark:bg-slate-900">
            <Text className="font-semibold text-stone-950 dark:text-slate-50">No pickups yet</Text>
            <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">Scheduled requests will appear here.</Text>
          </View>
        ) : (
          requests.map((request) => (
            <Link key={request.id} href={`/(tabs)/requests/${request.id}`} asChild>
              <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
                <StatusChip status={request.status} />
                <Text className="mt-3 font-bold text-stone-950 dark:text-slate-50">{request.scheduled_date} at {request.scheduled_time}</Text>
                <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400" numberOfLines={1}>{request.pickup_address}</Text>
              </View>
            </Link>
          ))
        )}
      </View>
    </ScrollView>
  );
}
