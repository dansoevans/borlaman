import {
  binSizeDetails,
  cancelRequest,
  formatGhs,
  formatPickupDate,
  getDirections,
  shouldRefreshRoute,
  type RouteFetchMark,
  getPickupPhotoUrls,
  getRequestById,
  getRequestCollector,
  getRequestEvents,
  requestProgress,
  isMissedPickup,
  requestStatusLabels,
  subscribeToCollectorLocation,
  subscribeToRequest,
  wasteTypeLabels,
  type AssignedCollector,
  type LocationPoint,
  type PickupRequest,
  type RequestEvent,
  type RequestStatus,
} from "@borlaman/shared";
import {
  Appear,
  Avatar,
  Banner,
  Button,
  Caption,
  Card,
  Divider,
  EmptyState,
  Heading,
  ListRow,
  LiveTrackingMap,
  ProgressBar,
  RatingStars,
  Screen,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  StatusChip,
  Timeline,
  Title,
  colors,
  haptic,
  showToast,
  type TimelineItem,
} from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import {
  CalendarClock,
  CalendarDays,
  Hash,
  MapPin,
  MessageCircle,
  Phone,
  Recycle,
  RotateCcw,
  Scale,
  StickyNote,
  Trash2,
  TriangleAlert,
  Wallet,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Linking, ScrollView, Text, View } from "react-native";
import { supabase } from "../../../lib/supabase";

const headlines: Record<RequestStatus, string> = {
  pending: "Finding you a collector",
  assigned: "Collector assigned",
  accepted: "Collector confirmed",
  on_the_way: "Collector on the way",
  arrived: "Collector has arrived",
  picked_up: "Waste picked up",
  awaiting_payment: "Ready for payment",
  completed: "Pickup complete",
  cancelled: "Pickup cancelled",
};

const progressSteps: RequestStatus[] = [
  "pending",
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment",
  "completed",
];

const withCollector: RequestStatus[] = [
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment",
  "completed",
];
const canMessage: RequestStatus[] = [
  "assigned",
  "accepted",
  "on_the_way",
  "arrived",
  "picked_up",
  "awaiting_payment",
];
const changeable: RequestStatus[] = ["pending", "assigned", "accepted"];

function formatEventTime(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  return `${time}, ${day}`;
}

function getPickupLocation(
  request: PickupRequest | null,
): LocationPoint | null {
  if (!request?.pickup_lat || !request.pickup_lng) return null;
  return { lat: Number(request.pickup_lat), lng: Number(request.pickup_lng) };
}

/** The collector handed this pickup back at some point. */
function wasReleased(events: RequestEvent[]) {
  return events.some((event) => event.event === "released");
}

function buildTimeline(
  request: PickupRequest,
  events: RequestEvent[],
): TimelineItem[] {
  const reached = progressSteps.indexOf(request.status);
  const released = wasReleased(events);
  const rescheduled = [...events]
    .reverse()
    .find((event) => event.event === "rescheduled");

  return progressSteps.map((status, index) => {
    const event = [...events].reverse().find((item) => item.event === status);
    const time =
      event?.created_at ?? (status === "pending" ? request.created_at : null);
    const done = index < reached || request.status === "completed";
    const current = index === reached && request.status !== "completed";
    let detail: string | null = null;
    if (status === "pending" && rescheduled) {
      const toDate =
        typeof rescheduled.details?.to_date === "string"
          ? rescheduled.details.to_date
          : request.scheduled_date;
      const toTime =
        typeof rescheduled.details?.to_time === "string"
          ? rescheduled.details.to_time
          : request.scheduled_time;
      detail = `Rescheduled to ${formatPickupDate(toDate)} at ${toTime}`;
    }
    if (status === "pending" && released && request.status === "pending") {
      detail = [detail, "Your collector couldn't make it"].filter(Boolean).join(" · ");
    }
    if (status === "assigned" && released && request.status !== "pending") {
      detail = "New collector";
    }
    return {
      key: status,
      title: requestStatusLabels[status],
      detail,
      time: time && (done || current) ? formatEventTime(time) : null,
      state: done ? "done" : current ? "current" : "upcoming",
    };
  });
}

export default function ClientRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [events, setEvents] = useState<RequestEvent[]>([]);
  const [collector, setCollector] = useState<AssignedCollector | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [rated, setRated] = useState(false);
  const [collectorLocation, setCollectorLocation] =
    useState<LocationPoint | null>(null);
  const [routePolyline, setRoutePolyline] = useState<string | null>(null);
  const [eta, setEta] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadRequest = useCallback(async () => {
    if (!id) return;
    const { data, error } = await getRequestById(supabase, id);
    if (error || !data) setLoadError("This pickup couldn't be loaded.");
    else setRequest(data as PickupRequest);
  }, [id]);

  const loadEvents = useCallback(async () => {
    if (!id) return;
    const { data } = await getRequestEvents(supabase, id);
    setEvents((data ?? []) as RequestEvent[]);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    setRequest(null);
    setLoadError(null);
    void loadRequest();
    const channel = subscribeToRequest(supabase, id, (payload) => {
      const next = payload as { new?: PickupRequest };
      if (next.new)
        setRequest((current) =>
          current ? { ...current, ...next.new } : (next.new as PickupRequest),
        );
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, loadRequest]);

  // The history changes with every status change or reschedule.
  const status = request?.status;

  // Tell the resident when the collector moves the pickup along while they watch.
  const seenStatus = useRef<RequestStatus | null>(null);
  const missed = request ? isMissedPickup(request) : false;
  useEffect(() => {
    if (!status) return;
    if (seenStatus.current && seenStatus.current !== status) {
      if (missed) {
        haptic("warning");
        showToast("Missed pickup: your collector couldn't find you.", "error");
      } else if (status === "pending") {
        // Only a hand-back moves a pickup back to pending.
        haptic("warning");
        showToast("Your collector can't make it. Finding you another one.", "info");
      } else {
        haptic("success");
        showToast(headlines[status], status === "cancelled" ? "error" : "info");
      }
    }
    seenStatus.current = status;
  }, [status, missed]);
  const scheduleKey = request
    ? `${request.scheduled_date} ${request.scheduled_time}`
    : "";
  useEffect(() => {
    if (status) void loadEvents();
  }, [status, scheduleKey, loadEvents]);

  useEffect(() => {
    if (!id || !request?.collector_id) {
      setCollector(null);
      return;
    }
    void getRequestCollector(supabase, id).then(({ data }) =>
      setCollector(data),
    );
  }, [id, request?.collector_id]);

  const photoKey = (request?.pickup_photos ?? []).join(",");
  useEffect(() => {
    const paths = request?.pickup_photos ?? [];
    if (paths.length === 0) {
      setPhotos([]);
      return;
    }
    void getPickupPhotoUrls(supabase, paths).then(setPhotos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoKey]);

  useEffect(() => {
    if (!id || status !== "completed") return;
    void supabase
      .from("ratings")
      .select("id")
      .eq("request_id", id)
      .limit(1)
      .then(({ data }) => setRated((data ?? []).length > 0));
  }, [id, status]);

  useEffect(() => {
    if (!request?.collector_id) return;
    void supabase
      .from("collectors")
      .select("current_location")
      .eq("id", request.collector_id)
      .single()
      .then(({ data }) => {
        const current = data?.current_location as
          LocationPoint | null | undefined;
        if (current?.lat && current.lng) setCollectorLocation(current);
      });
    const channel = subscribeToCollectorLocation(
      supabase,
      request.collector_id,
      setCollectorLocation,
    );
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [request?.collector_id]);

  // Live ETA: re-route only after the collector moves ~200 m or a minute
  // passes, not on every position update.
  const lastRoute = useRef<RouteFetchMark | null>(null);
  useEffect(() => {
    const pickupLocation = getPickupLocation(request);
    if (!pickupLocation || !collectorLocation) return;
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return;
    if (!shouldRefreshRoute(lastRoute.current, collectorLocation, pickupLocation)) return;
    lastRoute.current = { origin: collectorLocation, destination: pickupLocation, at: Date.now() };

    void supabase.auth.getSession().then(({ data }) =>
      getDirections(
        collectorLocation,
        pickupLocation,
        `${supabaseUrl}/functions/v1/optimize-route`,
        data.session?.access_token,
      )
        .then((route) => {
          setRoutePolyline(route.polyline);
          setEta(route.etaText);
        })
        .catch(() => {
          // Try again on the next position instead of waiting a minute.
          lastRoute.current = null;
          setRoutePolyline(null);
          setEta(null);
        }),
    );
  }, [collectorLocation, request]);

  async function refresh() {
    setRefreshing(true);
    await Promise.all([loadRequest(), loadEvents()]);
    setRefreshing(false);
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/history");
  }

  function handleCancel() {
    if (!request) return;
    Alert.alert(
      "Cancel this pickup?",
      "Your collector will be told it's no longer needed.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Cancel pickup",
          style: "destructive",
          onPress: async () => {
            const { data: userData } = await supabase.auth.getUser();
            if (!userData.user) return;
            try {
              const { data, error } = await cancelRequest(
                supabase,
                request.id,
                "Cancelled by resident",
                userData.user.id,
                request.status,
              );
              if (error) Alert.alert("Couldn't cancel", error.message);
              else if (data) {
                seenStatus.current = "cancelled";
                setRequest(data as PickupRequest);
                showToast("Pickup cancelled", "info");
              }
            } catch (error) {
              Alert.alert(
                "Couldn't cancel",
                error instanceof Error ? error.message : "Please try again.",
              );
            }
          },
        },
      ],
    );
  }

  if (!request) {
    return (
      <Screen>
        <ScreenHeader title="Pickup" onBack={goBack} />
        {loadError ? (
          <EmptyState
            icon={TriangleAlert}
            title="Couldn't load this pickup"
            body={loadError}
            action="Try again"
            onAction={() => void loadRequest()}
          />
        ) : (
          <View className="gap-4">
            <Skeleton height={140} radius={24} />
            <Skeleton height={220} radius={24} />
            <Skeleton height={180} radius={24} />
          </View>
        )}
      </Screen>
    );
  }

  const pickupLocation = getPickupLocation(request);
  const showCollector =
    Boolean(request.collector_id) && withCollector.includes(request.status);
  const price = request.final_price ?? request.estimated_price;

  const footer =
    request.status === "awaiting_payment" ? (
      <Button
        size="lg"
        icon={Wallet}
        onPress={() => router.push(`/requests/${request.id}/payment`)}
      >
        Pay {price != null ? formatGhs(Number(price)) : "now"}
      </Button>
    ) : request.status === "completed" && request.collector_id && !rated ? (
      <Button
        size="lg"
        onPress={() => router.push(`/requests/${request.id}/rate`)}
      >
        Rate pickup
      </Button>
    ) : request.status === "cancelled" ? (
      <Button size="lg" icon={RotateCcw} onPress={() => router.push(`/new-request?again=${request.id}`)}>
        Book again
      </Button>
    ) : undefined;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh} footer={footer}>
      <ScreenHeader title="Pickup" onBack={goBack} />

      <Appear>
        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <StatusChip status={request.status} />
            {price != null ? (
              <Text className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {request.final_price != null ? "" : "~"}
                {formatGhs(Number(price))}
              </Text>
            ) : null}
          </View>
          <Title className="mt-3">
            {missed
              ? "Missed pickup"
              : request.status === "pending" && wasReleased(events)
                ? "Finding you a new collector"
                : headlines[request.status]}
          </Title>
          <View className="mt-3 gap-2">
            <View className="flex-row items-center gap-2">
              <CalendarDays size={16} color={colors.textMuted} />
              <Text className="text-[15px] text-stone-700 dark:text-stone-300">
                {formatPickupDate(request.scheduled_date)} at{" "}
                {request.scheduled_time}
              </Text>
            </View>
            <View className="flex-row items-start gap-2">
              <MapPin size={16} color={colors.textMuted} />
              <Text className="flex-1 text-[15px] text-stone-700 dark:text-stone-300">
                {request.pickup_address}
              </Text>
            </View>
          </View>
          {request.status !== "cancelled" ? (
            <ProgressBar
              className="mt-4"
              progress={requestProgress(request.status)}
            />
          ) : null}
          {missed ? (
            <Banner
              tone="warning"
              className="mt-3"
              body="Your collector came but couldn't find you or the waste."
            />
          ) : request.status === "cancelled" && request.cancel_reason ? (
            <Banner
              tone="danger"
              className="mt-3"
              body={request.cancel_reason}
            />
          ) : null}
        </Card>
      </Appear>

      {request.status === "awaiting_payment" ? (
        <Banner
          tone="warning"
          className="mb-4"
          title="Payment due"
          body="Pay with mobile money or card, or hand cash to your collector."
        />
      ) : null}

      {pickupLocation &&
      request.status !== "cancelled" &&
      request.status !== "completed" ? (
        <View className="mb-4 overflow-hidden rounded-3xl">
          <LiveTrackingMap
            pickupLocation={{
              ...pickupLocation,
              address: request.pickup_address,
            }}
            collectorLocation={collectorLocation}
            routePolyline={routePolyline}
            eta={eta}
            status={request.status}
          />
        </View>
      ) : null}

      {showCollector && collector ? (
        <Appear index={1} className="mb-4">
          <SectionHeader title="Your collector" />
          <Card>
            <View className="flex-row items-center gap-3">
              <Avatar
                name={collector.full_name}
                uri={collector.avatar_url}
                size={52}
              />
              <View className="flex-1">
                <Heading numberOfLines={1}>{collector.full_name}</Heading>
                <View className="mt-1 flex-row items-center gap-2">
                  <RatingStars
                    value={Math.round(Number(collector.avg_rating ?? 0))}
                    size={14}
                  />
                  <Caption>
                    {collector.avg_rating
                      ? Number(collector.avg_rating).toFixed(1)
                      : "New"}{" "}
                    · {collector.total_completed ?? 0} jobs
                  </Caption>
                </View>
              </View>
            </View>
            {canMessage.includes(request.status) ? (
              <View className="mt-4 flex-row gap-2">
                {collector.phone ? (
                  <Button
                    className="flex-1"
                    variant="secondary"
                    icon={Phone}
                    onPress={() =>
                      void Linking.openURL(`tel:${collector.phone}`)
                    }
                  >
                    Call
                  </Button>
                ) : null}
                <Button
                  className="flex-1"
                  variant="secondary"
                  icon={MessageCircle}
                  onPress={() =>
                    router.push(`/requests/${request.id}/chat`)
                  }
                >
                  Message
                </Button>
              </View>
            ) : null}
          </Card>
        </Appear>
      ) : null}

      {request.status !== "cancelled" ? (
        <Appear index={2} className="mb-4">
          <SectionHeader title="Progress" />
          <Card>
            <Timeline items={buildTimeline(request, events)} />
          </Card>
        </Appear>
      ) : null}

      <Appear index={3}>
        <SectionHeader title="Details" />
        <Card padded={false} className="mb-4">
          <ListRow
            className="px-5"
            icon={Recycle}
            title={request.waste_types
              .map((type) => wasteTypeLabels[type])
              .join(", ")}
            subtitle={
              request.bin_size
                ? `${binSizeDetails[request.bin_size].label} bin · ${binSizeDetails[request.bin_size].litres}L`
                : null
            }
          />
          <Divider />
          {request.final_price != null ? (
            <ListRow
              className="px-5"
              icon={Scale}
              title="Final price"
              subtitle={
                request.weight_kg != null && request.per_kg_rate != null
                  ? `${Number(request.weight_kg)} kg × ${formatGhs(Number(request.per_kg_rate))}/kg`
                  : null
              }
              value={formatGhs(Number(request.final_price))}
            />
          ) : (
            <ListRow
              className="px-5"
              icon={Wallet}
              title="Estimated price"
              subtitle="Final price is set by weight"
              value={formatGhs(Number(request.estimated_price ?? 0))}
            />
          )}
          {request.contact_phone ? (
            <>
              <Divider />
              <ListRow
                className="px-5"
                icon={Phone}
                title={request.contact_phone}
                subtitle="Contact phone"
              />
            </>
          ) : null}
          {request.digital_address ? (
            <>
              <Divider />
              <ListRow
                className="px-5"
                icon={Hash}
                title={request.digital_address}
                subtitle="GhanaPostGPS address"
              />
            </>
          ) : null}
          {request.client_notes ? (
            <>
              <Divider />
              <ListRow
                className="px-5"
                icon={StickyNote}
                title={request.client_notes}
                subtitle="Your notes"
              />
            </>
          ) : null}
        </Card>
      </Appear>

      {photos.length > 0 ? (
        <View className="mb-4">
          <SectionHeader title="Proof of pickup" />
          <ScrollView
            horizontal
            className="-mx-5"
            contentContainerClassName="gap-3 px-5"
            showsHorizontalScrollIndicator={false}
          >
            {photos.map((uri) => (
              <Image
                key={uri}
                source={{ uri }}
                className="h-28 w-28 rounded-2xl bg-stone-200"
                accessibilityLabel="Pickup photo"
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {changeable.includes(request.status) ? (
        <View className="mt-2 gap-3">
          <Button
            variant="secondary"
            icon={CalendarClock}
            onPress={() =>
              router.push(`/requests/${request.id}/reschedule`)
            }
          >
            Reschedule
          </Button>
          <Button variant="danger" icon={Trash2} onPress={handleCancel}>
            Cancel pickup
          </Button>
        </View>
      ) : null}
    </Screen>
  );
}
