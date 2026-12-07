import { getPendingRequests, type PickupRequest } from "@borlaman/shared";
import { Badge, Banner, EmptyState, RequestCard, Screen, ScreenHeader, SkeletonList } from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { Inbox, ShieldCheck, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { loadCollectorContext, type CollectorContext } from "../../lib/collector";
import { supabase } from "../../lib/supabase";

export default function CollectorFeedScreen() {
  const [context, setContext] = useState<CollectorContext | null>(null);
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    const next = await loadCollectorContext();
    setContext(next);
    const collector = next.collector;

    // Unverified collectors cannot see residents' requests (enforced by the database).
    if (collector?.is_verified && collector.business_id) {
      const { data, error: loadError } = await getPendingRequests(supabase, collector.business_id);
      if (loadError) setError("Requests couldn't be loaded. Pull down to try again.");
      setRequests((data ?? []) as PickupRequest[]);
    } else {
      setRequests([]);
    }
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRequests();
    }, [loadRequests])
  );

  const businessId = context?.collector?.business_id ?? null;
  const verified = Boolean(context?.collector?.is_verified);

  // New or taken requests update the list live.
  useEffect(() => {
    if (!businessId || !verified) return;
    const channel = supabase
      .channel(`feed:${businessId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "requests", filter: `business_id=eq.${businessId}` },
        () => void loadRequests()
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [businessId, verified, loadRequests]);

  function body() {
    if (!context) return <SkeletonList />;
    if (!context.collector) {
      return context.isAdmin ? (
        <EmptyState
          icon={UsersRound}
          title="Requests are for collectors"
          body="As an admin you manage the team. Collectors you verify will see requests here."
          action="Open Team"
          onAction={() => router.push("/(tabs)/team")}
        />
      ) : (
        <EmptyState icon={Inbox} title="No collector profile" body="This account isn't linked to a collector yet." />
      );
    }
    if (!verified) {
      return (
        <EmptyState
          icon={ShieldCheck}
          title="Waiting for verification"
          body="Your business needs to verify your account before requests appear. Pull down to check again."
        />
      );
    }
    if (requests.length === 0) {
      return (
        <EmptyState
          icon={Inbox}
          title="No open requests right now"
          body="New requests show up here as residents book them. We'll alert you too."
          action="Refresh"
          onAction={loadRequests}
        />
      );
    }
    return (
      <View className="gap-3">
        {requests.map((request) => (
          <RequestCard key={request.id} request={request} onPress={() => router.push(`/(tabs)/requests/${request.id}`)} />
        ))}
      </View>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={loadRequests}>
      <ScreenHeader
        title="Requests"
        subtitle="Pickups waiting for a collector"
        right={verified && requests.length > 0 ? <Badge>{`${requests.length} open`}</Badge> : null}
      />
      {error ? <Banner className="mb-4" tone="danger" body={error} /> : null}
      {body()}
    </Screen>
  );
}
