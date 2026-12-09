import {
  assignCollector,
  binSizeDetails,
  confirmCashPayment,
  formatPickupDate,
  getDirections,
  shouldRefreshRoute,
  type RouteFetchMark,
  getPickupPhotoUrls,
  getRequestById,
  getRequestEvents,
  markAwaitingPayment,
  markNoShow,
  noShowSecondsLeft,
  recordPickupDetails,
  releasableStatuses,
  releaseRequest,
  subscribeToRequest,
  updateRequestStatus,
  uploadPickupPhoto,
  wasteTypeLabels,
  type LocationPoint,
  type PickupRequest,
  type RequestEvent,
  type RequestStatus
} from "@borlaman/shared";
import {
  Appear,
  Banner,
  Button,
  Card,
  Divider,
  EmptyState,
  ProgressBar,
  Input,
  ListRow,
  LiveTrackingMap,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonList,
  StatusChip,
  Timeline,
  colors,
  showToast,
  type TimelineItem
} from "@borlaman/ui";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { Camera, MapPinOff, MessageCircle, Navigation, Phone, PackageSearch, UserRound, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Linking, Pressable, Text, View } from "react-native";
import { useCollectorTracking } from "../../../hooks/useCollectorTracking";
import { useCollectorContext } from "../../../lib/collector";
import { eventTime, ghs } from "../../../lib/format";
import { supabase } from "../../../lib/supabase";

const MAX_PHOTOS = 3;

const nextAction: Partial<Record<RequestStatus, { label: string; next: RequestStatus }>> = {
  assigned: { label: "Confirm pickup", next: "accepted" },
  accepted: { label: "Start navigation", next: "on_the_way" },
  on_the_way: { label: "I've arrived", next: "arrived" }
};

const happyPath: { status: RequestStatus; title: string }[] = [
  { status: "pending", title: "Requested" },
  { status: "assigned", title: "Accepted" },
  { status: "accepted", title: "Confirmed" },
  { status: "on_the_way", title: "On the way" },
  { status: "arrived", title: "Arrived" },
  { status: "picked_up", title: "Picked up" },
  { status: "awaiting_payment", title: "Payment requested" },
  { status: "completed", title: "Paid" }
];

const progressToast: Partial<Record<RequestStatus, string>> = {
  accepted: "Pickup confirmed",
  on_the_way: "On your way — resident notified",
  arrived: "Arrival shared"
};

const chatOpen: RequestStatus[] = ["assigned", "accepted", "on_the_way", "arrived", "picked_up", "awaiting_payment"];

function getPickupLocation(request: PickupRequest | null): LocationPoint | null {
  if (!request?.pickup_lat || !request.pickup_lng) return null;
  return { lat: Number(request.pickup_lat), lng: Number(request.pickup_lng) };
}

function slotLabel(date: unknown, time: unknown) {
  if (typeof date !== "string") return null;
  return `${formatPickupDate(date)}${typeof time === "string" ? ` at ${time}` : ""}`;
}

function buildTimeline(request: PickupRequest, events: RequestEvent[]): TimelineItem[] {
  const lastEvent = (kind: RequestEvent["event"]) => [...events].reverse().find((event) => event.event === kind);
  const rescheduled = lastEvent("rescheduled");
  const rescheduledTo = rescheduled ? slotLabel(rescheduled.details.to_date, rescheduled.details.to_time) : null;

  if (request.status === "cancelled") {
    const reached = happyPath.filter((step) => step.status === "pending" || lastEvent(step.status));
    const cancelled = lastEvent("cancelled");
    return [
      ...reached.map<TimelineItem>((step) => ({
        key: step.status,
        title: step.title,
        time: lastEvent(step.status) ? eventTime(lastEvent(step.status)!.created_at) : step.status === "pending" ? eventTime(request.created_at) : null,
        detail: step.status === "pending" && rescheduledTo ? `Rescheduled to ${rescheduledTo}` : null,
        state: "done"
      })),
      {
        key: "cancelled",
        title: "Cancelled",
        time: cancelled ? eventTime(cancelled.created_at) : null,
        detail: request.cancel_reason,
        state: "current"
      }
    ];
  }

  const current = happyPath.findIndex((step) => step.status === request.status);
  return happyPath.map((step, index) => {
    const event = lastEvent(step.status);
    const time = event ? event.created_at : step.status === "pending" ? request.created_at : null;
    return {
      key: step.status,
      title: step.title,
      time: time ? eventTime(time) : null,
      detail: step.status === "pending" && rescheduledTo ? `Rescheduled to ${rescheduledTo}` : null,
      state: index < current || request.status === "completed" ? "done" : index === current ? "current" : "upcoming"
    };
  });
}

/** When the collector tapped "I've arrived": the latest arrival in the history, else the last update. */
function arrivalTime(request: PickupRequest, events: RequestEvent[]) {
  return [...events].reverse().find((event) => event.event === "arrived")?.created_at ?? request.updated_at;
}

/** "3:05" */
function countdown(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Ticks on its own so the rest of the screen (and its map) doesn't re-render every second. */
function NoShowWait({ arrivedAt }: { arrivedAt: string }) {
  const [secondsLeft, setSecondsLeft] = useState(() => noShowSecondsLeft(arrivedAt));

  useEffect(() => {
    setSecondsLeft(noShowSecondsLeft(arrivedAt));
    if (noShowSecondsLeft(arrivedAt) === 0) return;
    const timer = setInterval(() => {
      const left = noShowSecondsLeft(arrivedAt);
      setSecondsLeft(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [arrivedAt]);

  return (
    <Text className="text-center text-[13px] text-stone-500 dark:text-stone-400">
      {secondsLeft > 0
        ? `Nobody here yet? You can mark it missed in ${countdown(secondsLeft)}.`
        : "Nobody came out? Tap Can't collect to mark it missed."}
    </Text>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-2.5">
      <Text className="text-[15px] text-stone-500 dark:text-stone-400">{label}</Text>
      <Text className="flex-1 text-right text-[15px] font-medium text-stone-900 dark:text-stone-50">{value}</Text>
    </View>
  );
}

export default function CollectorRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, collector, isAdmin, loaded } = useCollectorContext();
  const collectorId = collector?.id ?? null;
  const rate = collector?.per_kg_rate ? Number(collector.per_kg_rate) : null;

  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [events, setEvents] = useState<RequestEvent[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [weightError, setWeightError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [savedPhotoUrls, setSavedPhotoUrls] = useState<string[]>([]);
  const [routePolyline, setRoutePolyline] = useState<string | null>(null);
  const [eta, setEta] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tracking = useCollectorTracking({
    collectorId,
    requestId: request?.id ?? null,
    status: request?.status ?? "pending"
  });

  const loadRequest = useCallback(async () => {
    if (!id) return;
    const { data, error } = await getRequestById(supabase, id);
    if (error || !data) setLoadError("This pickup couldn't be loaded. Another collector may have taken it.");
    else setRequest(data as PickupRequest);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    setRequest(null);
    setLoadError(null);
    void loadRequest();
    const channel = subscribeToRequest(supabase, id, (payload) => {
      const next = payload as { new?: PickupRequest };
      if (next.new) setRequest(next.new);
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, loadRequest]);

  // The history changes with every status move, so reload it then.
  const status = request?.status;
  useEffect(() => {
    if (!id || !status) return;
    void getRequestEvents(supabase, id).then(({ data }) => setEvents((data ?? []) as RequestEvent[]));
  }, [id, status]);

  const savedPhotoKey = (request?.pickup_photos ?? []).join("|");
  useEffect(() => {
    const paths = savedPhotoKey ? savedPhotoKey.split("|") : [];
    if (paths.length === 0) {
      setSavedPhotoUrls([]);
      return;
    }
    void getPickupPhotoUrls(supabase, paths).then(setSavedPhotoUrls);
  }, [savedPhotoKey]);

  // Re-route only after moving ~200 m or a minute passing, not on every fix.
  const lastRoute = useRef<RouteFetchMark | null>(null);
  useEffect(() => {
    const pickupLocation = getPickupLocation(request);
    const collectorLocation = tracking.location;
    if (!pickupLocation || !collectorLocation) return;
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return;
    if (!shouldRefreshRoute(lastRoute.current, collectorLocation, pickupLocation)) return;
    lastRoute.current = { origin: collectorLocation, destination: pickupLocation, at: Date.now() };

    void supabase.auth.getSession().then(({ data }) =>
      getDirections(collectorLocation, pickupLocation, `${supabaseUrl}/functions/v1/optimize-route`, data.session?.access_token)
        .then((route) => {
          setRoutePolyline(route.polyline);
          setEta(route.etaText);
        })
        .catch(() => {
          lastRoute.current = null;
          setRoutePolyline(null);
          setEta(null);
        })
    );
  }, [request, tracking.location]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/jobs");
  }

  async function handleAccept() {
    if (!request || !collectorId) return;
    setBusy(true);
    const { data, error } = await assignCollector(supabase, request.id, collectorId);
    setBusy(false);
    if (error || !data) Alert.alert("Couldn't accept", "Another collector may have taken this pickup.");
    else {
      setRequest(data as PickupRequest);
      showToast("Pickup accepted");
    }
  }

  async function handleProgress(next: RequestStatus) {
    if (!request) return;
    setBusy(true);
    try {
      const { data, error } = await updateRequestStatus(supabase, request.id, request.status, next);
      if (error) Alert.alert("Update failed", error.message);
      else if (data) {
        setRequest(data as PickupRequest);
        const message = progressToast[next];
        if (message) showToast(message);
      }
    } catch (error) {
      Alert.alert("Update failed", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto() {
    if (photos.length >= MAX_PHOTOS) return;
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6 };
    let result: ImagePicker.ImagePickerResult | null = null;
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (permission.granted) result = await ImagePicker.launchCameraAsync(options);
    } catch {
      result = null; // No camera (e.g. simulator): fall back to the library.
    }
    if (!result) {
      try {
        result = await ImagePicker.launchImageLibraryAsync(options);
      } catch {
        Alert.alert("Couldn't add photo", "Allow camera or photo access in Settings and try again.");
        return;
      }
    }
    const uri = result.canceled ? null : result.assets[0]?.uri;
    if (uri) setPhotos((current) => [...current, uri].slice(0, MAX_PHOTOS));
  }

  async function handleRecordPickup() {
    if (!request || !userId) return;
    const weightKg = Number(weight.replace(",", "."));
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      setWeightError("Weigh the waste and enter the weight in kg.");
      return;
    }
    setWeightError(null);
    setBusy(true);

    const paths: string[] = [];
    let failedUploads = 0;
    for (const uri of photos) {
      const { path } = await uploadPickupPhoto(supabase, userId, request.id, uri);
      if (path) paths.push(path);
      else failedUploads += 1;
    }

    const pickup = await recordPickupDetails(supabase, request.id, {
      weight_kg: weightKg,
      pickup_photos: paths,
      note: "Pickup recorded by collector"
    });
    if (pickup.error) {
      setBusy(false);
      Alert.alert("Pickup not saved", pickup.error.message);
      return;
    }

    const payment = await markAwaitingPayment(supabase, request.id);
    setBusy(false);
    setPhotos([]);
    if (payment.error) Alert.alert("Payment request failed", "Pickup saved. Tap Request payment to try again.");
    else if (payment.data) {
      setRequest(payment.data as PickupRequest);
      showToast("Pickup recorded");
    }
    if (failedUploads > 0) Alert.alert("Some photos didn't upload", "The pickup was saved without them.");
  }

  async function handleRequestPayment() {
    if (!request) return;
    setBusy(true);
    const { data, error } = await markAwaitingPayment(supabase, request.id);
    setBusy(false);
    if (error) Alert.alert("Payment request failed", error.message);
    else if (data) setRequest(data as PickupRequest);
  }

  function handleCash() {
    if (!request) return;
    Alert.alert("Paid in cash?", `Confirm you received ${ghs(request.final_price)} from the resident.`, [
      { text: "Not yet", style: "cancel" },
      {
        text: "Yes, I was paid",
        onPress: async () => {
          setBusy(true);
          const { error } = await confirmCashPayment(supabase, request.id);
          setBusy(false);
          if (error) {
            Alert.alert("Couldn't confirm", error.message);
            return;
          }
          showToast("Payment confirmed");
          await loadRequest();
        }
      }
    ]);
  }

  async function release() {
    if (!request) return;
    setBusy(true);
    const { error } = await releaseRequest(supabase, request.id);
    setBusy(false);
    if (error) {
      Alert.alert("Couldn't hand it back", error.message);
      return;
    }
    showToast("Pickup handed back", "info");
    goBack();
  }

  async function markMissed() {
    if (!request) return;
    setBusy(true);
    const { error } = await markNoShow(supabase, request.id);
    setBusy(false);
    if (error) {
      Alert.alert("Couldn't close the pickup", error.message);
      return;
    }
    showToast("Marked as missed", "info");
    goBack();
  }

  function handleCantCollect() {
    if (!request) return;
    if (request.status === "arrived") {
      const secondsLeft = noShowSecondsLeft(arrivalTime(request, events));
      if (secondsLeft > 0) {
        const wait = secondsLeft >= 60 ? `${Math.ceil(secondsLeft / 60)} min` : `${secondsLeft} sec`;
        Alert.alert(
          "Give the resident a moment",
          `You can mark this pickup missed in ${wait}, so the resident has time to come out. If you can't take it, you can hand it back now.`,
          [
            { text: "Keep waiting", style: "cancel" },
            { text: "Hand it back", onPress: () => void release() }
          ]
        );
        return;
      }
      Alert.alert(
        "Can't collect this pickup?",
        "If nobody's here, the pickup is closed and the resident is told. If you can't take it, it goes back on the feed.",
        [
          { text: "Nobody's here", style: "destructive", onPress: () => void markMissed() },
          { text: "Hand it back", onPress: () => void release() },
          { text: "Keep it", style: "cancel" }
        ]
      );
      return;
    }
    Alert.alert(
      "Hand this pickup back?",
      "It goes back on the feed so another collector can take it. The resident is told you can't make it.",
      [
        { text: "Keep it", style: "cancel" },
        { text: "Hand it back", style: "destructive", onPress: () => void release() }
      ]
    );
  }

  if (!request) {
    return (
      <Screen>
        <ScreenHeader title="Pickup" onBack={goBack} />
        {loadError ? (
          <EmptyState icon={PackageSearch} title="Pickup not found" body={loadError} action="Back to jobs" onAction={() => router.replace("/(tabs)/jobs")} />
        ) : (
          <SkeletonList />
        )}
      </Screen>
    );
  }

  const isMine = Boolean(collectorId && request.collector_id === collectorId);
  const canAccept = request.status === "pending" && Boolean(collector?.is_verified);
  const canRelease = isMine && (releasableStatuses as readonly RequestStatus[]).includes(request.status);
  const action = isMine ? nextAction[request.status] : undefined;
  const pickupLocation = getPickupLocation(request);
  const previewPrice = rate && Number(weight) > 0 ? Number(weight) * rate : null;

  let primary: { label: string; onPress: () => void; icon?: typeof Camera } | null = null;
  if (canAccept) primary = { label: "Accept pickup", onPress: handleAccept };
  else if (action) primary = { label: action.label, onPress: () => void handleProgress(action.next) };
  else if (isMine && request.status === "arrived") primary = { label: "Record pickup", onPress: () => void handleRecordPickup() };
  else if (isMine && request.status === "picked_up") primary = { label: "Request payment", onPress: () => void handleRequestPayment() };
  else if (isMine && request.status === "awaiting_payment") primary = { label: "Paid in cash", onPress: handleCash };

  const footer =
    primary || canRelease ? (
      <View className="gap-2">
        {primary ? (
          <Button size="lg" loading={busy} onPress={primary.onPress}>
            {primary.label}
          </Button>
        ) : null}
        {canRelease ? (
          <Button variant="danger" disabled={busy} onPress={handleCantCollect}>
            {request.status === "arrived" ? "Can't collect" : "Can't make it"}
          </Button>
        ) : null}
        {canRelease && request.status === "arrived" ? <NoShowWait arrivedAt={arrivalTime(request, events)} /> : null}
      </View>
    ) : undefined;

  const priceLine = request.final_price
    ? ghs(request.final_price)
    : request.estimated_price
      ? `About ${ghs(request.estimated_price)}`
      : "Priced by weight";

  return (
    <Screen keyboard footer={footer}>
      <ScreenHeader title="Pickup" onBack={goBack} />

      {/* Status hero */}
      <Appear>
        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <StatusChip status={request.status} />
            <Text className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{priceLine}</Text>
          </View>
          <Text className="mt-3 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">{request.pickup_address}</Text>
          <Text className="mt-1 text-[15px] text-stone-500 dark:text-stone-400">
            {`${formatPickupDate(request.scheduled_date)} at ${request.scheduled_time}`}
          </Text>
          {request.status !== "cancelled" ? (
            <ProgressBar
              className="mt-4"
              progress={(happyPath.findIndex((step) => step.status === request.status) + 1) / happyPath.length}
            />
          ) : null}
        </Card>
      </Appear>

      {loaded && !collector ? (
        <Banner
          className="mb-4"
          tone="info"
          body={isAdmin ? "Viewing as admin." : "This account isn't linked to a collector."}
        />
      ) : null}
      {collector && !collector.is_verified && request.status === "pending" ? (
        <Banner className="mb-4" tone="warning" title="Not verified yet" body="You can accept pickups once verified." />
      ) : null}

      {/* Cash payment */}
      {isMine && request.status === "awaiting_payment" ? (
        <Card tone="tint" className="mb-4">
          <Text className="text-[13px] font-medium text-emerald-800 dark:text-emerald-200">Amount due</Text>
          <Text className="mt-1 text-4xl font-bold tracking-tight text-emerald-900 dark:text-emerald-50">{ghs(request.final_price)}</Text>
          <Text className="mt-1 text-[13px] text-emerald-800 dark:text-emerald-200">
            {`${Number(request.weight_kg ?? 0)} kg × ${ghs(request.per_kg_rate)}`}
          </Text>
          <Text className="mt-3 text-[13px] leading-5 text-emerald-900 dark:text-emerald-100">
            Collect cash, or wait — in-app payment completes it automatically.
          </Text>
        </Card>
      ) : null}

      {/* Map */}
      {pickupLocation ? (
        <View className="mb-4">
          <LiveTrackingMap
            pickupLocation={{ ...pickupLocation, address: request.pickup_address }}
            collectorLocation={tracking.location}
            routePolyline={routePolyline}
            eta={eta}
            status={request.status}
          />
          {isMine && chatOpen.includes(request.status) ? (
            <Button
              className="mt-2"
              size="sm"
              variant="secondary"
              icon={Navigation}
              onPress={() =>
                void Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${pickupLocation.lat},${pickupLocation.lng}`
                )
              }
            >
              Directions
            </Button>
          ) : null}
          {tracking.mode === "denied" ? (
            <Text className="mt-2 text-[13px] text-rose-600 dark:text-rose-300">
              Location is off, so the client can't see you coming. Turn it on in Settings.
            </Text>
          ) : tracking.mode === "foreground" ? (
            <Text className="mt-2 text-[13px] text-amber-700 dark:text-amber-300">
              Keep Borlaman open while you drive so the client can follow you. To share with the screen locked, allow location "Always" in Settings.
            </Text>
          ) : null}
        </View>
      ) : (
        <Card className="mb-4" padded={false}>
          <View className="px-4">
            <ListRow icon={MapPinOff} iconTone="neutral" title="No map pin" subtitle="Use the address or call the resident." />
          </View>
        </Card>
      )}

      {/* Resident contact */}
      {isMine && chatOpen.includes(request.status) ? (
        <>
          <SectionHeader title="Resident" />
          <Card className="mb-4">
            <ListRow icon={UserRound} title="Resident" subtitle={request.contact_phone ?? "No phone number given"} />
            <View className="mt-2 flex-row gap-2">
              {request.contact_phone ? (
                <View className="flex-1">
                  <Button variant="secondary" icon={Phone} onPress={() => void Linking.openURL(`tel:${request.contact_phone}`)}>
                    Call
                  </Button>
                </View>
              ) : null}
              <View className="flex-1">
                <Button variant="outline" icon={MessageCircle} onPress={() => router.push(`/requests/${request.id}/chat`)}>
                  Message
                </Button>
              </View>
            </View>
          </Card>
        </>
      ) : null}

      {/* Record pickup */}
      {isMine && request.status === "arrived" ? (
        <>
          <SectionHeader title="Record pickup" />
          <Card className="mb-4 gap-4">
            <Input
              label="Weight (kg)"
              keyboardType="decimal-pad"
              placeholder="e.g. 12.5"
              value={weight}
              onChangeText={setWeight}
              hint={`${rate ? `${ghs(rate)} per kg` : "Rate set by your business"}${previewPrice ? ` · about ${ghs(previewPrice)}` : ""}`}
              {...(weightError ? { error: weightError } : {})}
            />
            <View>
              <Text className="mb-2 text-[13px] font-medium text-stone-700 dark:text-stone-300">
                {`Proof photos (${photos.length}/${MAX_PHOTOS}, optional)`}
              </Text>
              <View className="flex-row flex-wrap gap-3">
                {photos.map((uri) => (
                  <View key={uri} className="h-20 w-20 overflow-hidden rounded-2xl">
                    <Image source={{ uri }} className="h-full w-full" />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Remove photo"
                      hitSlop={8}
                      onPress={() => setPhotos((current) => current.filter((item) => item !== uri))}
                      className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-full bg-black/60"
                    >
                      <X size={14} color={colors.white} />
                    </Pressable>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add photo"
                    onPress={() => void addPhoto()}
                    className="h-20 w-20 items-center justify-center gap-1 rounded-2xl border border-dashed border-stone-300 bg-stone-50 active:opacity-70 dark:border-stone-700 dark:bg-stone-800"
                  >
                    <Camera size={22} color={colors.brand} />
                    <Text className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Add</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Card>
        </>
      ) : null}

      {/* Saved proof photos */}
      {savedPhotoUrls.length > 0 ? (
        <>
          <SectionHeader title="Proof of pickup" />
          <Card className="mb-4">
            <View className="flex-row flex-wrap gap-3">
              {savedPhotoUrls.map((url) => (
                <Image key={url} source={{ uri: url }} className="h-24 w-24 rounded-2xl bg-stone-100 dark:bg-stone-800" />
              ))}
            </View>
          </Card>
        </>
      ) : null}

      {/* Timeline */}
      <SectionHeader title="Progress" />
      <Card className="mb-4">
        <Timeline items={buildTimeline(request, events)} />
      </Card>

      {/* Details */}
      <SectionHeader title="Details" />
      <Card className="mb-4">
        <DetailRow label="Waste" value={request.waste_types.map((type) => wasteTypeLabels[type]).join(", ") || "Not given"} />
        <Divider />
        <DetailRow label="Bin" value={request.bin_size ? `${binSizeDetails[request.bin_size].label} (${binSizeDetails[request.bin_size].litres} L)` : "Not given"} />
        <Divider />
        <DetailRow label="Estimate" value={request.estimated_price ? ghs(request.estimated_price) : "None"} />
        {request.final_price ? (
          <>
            <Divider />
            <DetailRow label="Final" value={`${ghs(request.final_price)} · ${Number(request.weight_kg ?? 0)} kg`} />
          </>
        ) : null}
        {request.digital_address ? (
          <>
            <Divider />
            <DetailRow label="GhanaPost GPS" value={request.digital_address} />
          </>
        ) : null}
        {request.client_notes ? (
          <>
            <Divider />
            <View className="py-2.5">
              <Text className="text-[15px] text-stone-500 dark:text-stone-400">Notes from resident</Text>
              <Text className="mt-1 text-[15px] leading-6 text-stone-900 dark:text-stone-50">{request.client_notes}</Text>
            </View>
          </>
        ) : null}
      </Card>
    </Screen>
  );
}
