import { distanceMeters, formatDistance, getPendingRequests, type LocationPoint, type PickupRequest, channelName } from "@borlaman/shared";
import { Appear, Badge, Banner, EmptyState, RequestCard, Screen, ScreenHeader, SegmentedControl, SkeletonList } from "@borlaman/ui";
import * as Location from "expo-location";
import { router, useFocusEffect } from "expo-router";
import { Inbox, ShieldCheck, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { loadCollectorContext, type CollectorContext } from "../../lib/collector";
import { supabase } from "../../lib/supabase";

export default function CollectorFeedScreen() {
  const [context, setContext] = useState<CollectorContext | null>(null);
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<LocationPoint | null>(null);
  const [sort, setSort] = useState<"nearest" | "soonest">("nearest");

  const loadRequests = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    const next = await loadCollectorContext();
    setContext(next);
    void Location.getForegroundPermissionsAsync()
      .then((permission) => (permission.granted ? Location.getLastKnownPositionAsync({ maxAge: 300000 }) : null))
      .then((position) => {
        if (position) setMe({ lat: position.coords.latitude, lng: position.coords.longitude });
      })
      .catch(() => undefined);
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
      .channel(channelName(`feed:${businessId}`))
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

  const sorted = useMemo(() => {
    const withDistance = requests.map((request) => ({
      request,
      meters:
        me && request.pickup_lat != null && request.pickup_lng != null
          ? distanceMeters(me, { lat: Number(request.pickup_lat), lng: Number(request.pickup_lng) })
          : null
    }));
    if (sort === "nearest" && me) {
      return withDistance.sort((a, b) => (a.meters ?? Infinity) - (b.meters ?? Infinity));
    }
    return withDistance;
  }, [requests, me, sort]);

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
          body="Requests appear once your business verifies you."
        />
      );
    }
    if (requests.length === 0) {
      return (
        <EmptyState
          icon={Inbox}
          title="All clear"
          body="New requests appear here instantly."
          action="Refresh"
          onAction={loadRequests}
        />
      );
    }
    return (
      <View className="gap-3">
        {me ? (
          <SegmentedControl
            className="mb-1"
            value={sort}
            onChange={setSort}
            options={[
              { value: "nearest", label: "Nearest" },
              { value: "soonest", label: "Soonest" }
            ]}
          />
        ) : null}
        {sorted.map(({ request, meters }, index) => (
          <Appear key={request.id} index={index}>
            <RequestCard
              request={request}
              distance={meters != null ? formatDistance(meters) : null}
              onPress={() => router.push(`/(tabs)/requests/${request.id}`)}
            />
          </Appear>
        ))}
      </View>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={loadRequests}>
      <ScreenHeader
        title="Requests"
        right={verified && requests.length > 0 ? <Badge>{`${requests.length} open`}</Badge> : null}
      />
      {error ? <Banner className="mb-4" tone="danger" body={error} /> : null}
      {body()}
    </Screen>
  );
}
