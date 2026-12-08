import { getCollectorJobs, localDateString, subscribeToCollectorJobs, type PickupRequest } from "@borlaman/shared";
import { Appear, Button, EmptyState, RequestCard, Screen, ScreenHeader, SegmentedControl, SkeletonList } from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { ClipboardList, Navigation, Phone, UsersRound } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { loadCollectorContext, type CollectorContext } from "../../lib/collector";
import { supabase } from "../../lib/supabase";

type Filter = "today" | "upcoming" | "all";
const underway: string[] = ["on_the_way", "arrived", "picked_up", "awaiting_payment"];

export default function CollectorJobsScreen() {
  const [context, setContext] = useState<CollectorContext | null>(null);
  const [jobs, setJobs] = useState<PickupRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("today");

  const collectorId = context?.collector?.id ?? null;

  const loadJobs = useCallback(async () => {
    setRefreshing(true);
    const next = await loadCollectorContext();
    setContext(next);
    if (next.collector) {
      const { data } = await getCollectorJobs(supabase, next.collector.id);
      setJobs((data ?? []) as PickupRequest[]);
    } else {
      setJobs([]);
    }
    setLoaded(true);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadJobs();
    }, [loadJobs])
  );

  useEffect(() => {
    if (!collectorId) return;
    const channel = subscribeToCollectorJobs(supabase, collectorId, () => {
      void loadJobs();
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [collectorId, loadJobs]);

  const today = localDateString();
  // A job already underway belongs in Today, whatever day it was booked for.
  const isNow = useCallback(
    (job: (typeof jobs)[number]) => job.scheduled_date <= today || underway.includes(job.status),
    [today]
  );
  const todayJobs = useMemo(() => jobs.filter(isNow), [jobs, isNow]);
  const upcomingJobs = useMemo(() => jobs.filter((job) => !isNow(job)), [jobs, isNow]);
  const visible = filter === "today" ? todayJobs : filter === "upcoming" ? upcomingJobs : jobs;

  function body() {
    if (!loaded) return <SkeletonList />;
    if (!context?.collector) {
      return (
        <EmptyState
          icon={UsersRound}
          title="No jobs for admins"
          body="Collectors' accepted pickups appear in their own apps. Manage your team from the Team tab."
          {...(context?.isAdmin ? { action: "Open Team", onAction: () => router.push("/(tabs)/team") } : {})}
        />
      );
    }
    if (visible.length === 0) {
      return (
        <EmptyState
          icon={ClipboardList}
          title={filter === "today" ? "Nothing due today" : filter === "upcoming" ? "No upcoming jobs" : "No active jobs"}
          body="Accepted pickups land here."
          action="Browse requests"
          onAction={() => router.push("/(tabs)/feed")}
        />
      );
    }
    return (
      <View className="gap-3">
        {visible.map((job, index) => (
          <Appear key={job.id} index={index}>
            <RequestCard
              request={job}
              onPress={() => router.push(`/(tabs)/requests/${job.id}`)}
              footer={
                job.contact_phone || job.pickup_lat != null ? (
                  <View className="mt-3 flex-row gap-2">
                    {job.contact_phone ? (
                      <Button className="flex-1" size="sm" variant="outline" icon={Phone} onPress={() => void Linking.openURL(`tel:${job.contact_phone}`)}>
                        Call
                      </Button>
                    ) : null}
                    {job.pickup_lat != null && job.pickup_lng != null ? (
                      <Button
                        className="flex-1"
                        size="sm"
                        variant="secondary"
                        icon={Navigation}
                        onPress={() =>
                          void Linking.openURL(
                            `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${job.pickup_lat},${job.pickup_lng}`
                          )
                        }
                      >
                        Directions
                      </Button>
                    ) : null}
                  </View>
                ) : null
              }
            />
          </Appear>
        ))}
      </View>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={loadJobs}>
      <ScreenHeader title="Jobs" />
      {context?.collector ? (
        <SegmentedControl<Filter>
          className="mb-5"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "today", label: "Today", count: todayJobs.length },
            { value: "upcoming", label: "Upcoming", count: upcomingJobs.length },
            { value: "all", label: "All" }
          ]}
        />
      ) : null}
      {body()}
    </Screen>
  );
}
