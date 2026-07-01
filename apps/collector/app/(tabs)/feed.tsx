import { getPendingRequests, type PickupRequest } from "@borlaman/shared";
import { Button, StatusChip } from "@borlaman/ui";
import { Link } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorFeedScreen() {
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadRequests = useCallback(async () => {
    setRefreshing(true);
    const { data: profile } = await supabase.from("profiles").select("business_id").single();

    if (profile?.business_id) {
      const { data } = await getPendingRequests(supabase, profile.business_id);
      setRequests((data ?? []) as PickupRequest[]);
    }

    setRefreshing(false);
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <ScrollView
      className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRequests} />}
      contentContainerClassName="pb-10"
    >
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Available requests</Text>
      <Text className="mt-2 text-stone-600 dark:text-slate-400">Pending pickups in your service area will appear here.</Text>

      <View className="mt-6 gap-3">
        {requests.length === 0 ? (
          <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
            <StatusChip status="pending" />
            <Text className="mt-3 font-semibold text-stone-950 dark:text-slate-50">No requests in your area</Text>
            <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">Go online to receive realtime pickup opportunities.</Text>
            <Button className="mt-4" onPress={loadRequests}>Refresh</Button>
          </View>
        ) : (
          requests.map((request) => (
            <Link key={request.id} href={`/(tabs)/requests/${request.id}`} asChild>
              <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
                <StatusChip status={request.status} />
                <Text className="mt-3 font-bold text-stone-950 dark:text-slate-50">{request.scheduled_date} at {request.scheduled_time}</Text>
                <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400" numberOfLines={1}>{request.pickup_address}</Text>
                <Text className="mt-2 font-semibold text-emerald-700">GHS {Number(request.estimated_price ?? 0).toFixed(2)}</Text>
              </View>
            </Link>
          ))
        )}
      </View>
    </ScrollView>
  );
}
