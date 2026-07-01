import {
  assignCollector,
  cancelRequest,
  getRequestById,
  getDirections,
  markAwaitingPayment,
  recordPickupDetails,
  requestStatusLabels,
  subscribeToRequest,
  updateRequestStatus,
  type LocationPoint,
  type PickupRequest,
  type RequestStatus
} from "@borlaman/shared";
import { Button, Input, LiveTrackingMap, StatusChip } from "@borlaman/ui";
import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { useCollectorTracking } from "../../../hooks/useCollectorTracking";
import { supabase } from "../../../lib/supabase";

const nextAction: Partial<Record<RequestStatus, { label: string; next: RequestStatus }>> = {
  assigned: { label: "Confirm pickup", next: "accepted" },
  accepted: { label: "Start navigation", next: "on_the_way" },
  on_the_way: { label: "I've arrived", next: "arrived" }
};

export default function CollectorRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [collectorId, setCollectorId] = useState<string | null>(null);
  const [weight, setWeight] = useState("5");
  const [rate, setRate] = useState("8");
  const [routePolyline, setRoutePolyline] = useState<string | null>(null);
  const [eta, setEta] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const tracking = useCollectorTracking({
    collectorId,
    requestId: request?.id ?? null,
    status: request?.status ?? "pending"
  });

  useEffect(() => {
    void supabase
      .from("collectors")
      .select("id, per_kg_rate")
      .single()
      .then(({ data }) => {
        if (data?.id) setCollectorId(data.id);
        if (data?.per_kg_rate) setRate(String(data.per_kg_rate));
      });
  }, []);

  useEffect(() => {
    if (!id) return;

    void getRequestById(supabase, id).then(({ data }) => setRequest(data as PickupRequest | null));
    const channel = subscribeToRequest(supabase, id, (payload) => {
      const next = payload as { new?: PickupRequest };
      if (next.new) setRequest(next.new);
    });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id]);

  async function handleAccept() {
    if (!request || !collectorId) return;
    setLoading(true);
    const { error } = await assignCollector(supabase, request.id, collectorId);
    setLoading(false);
    if (error) Alert.alert("Accept failed", error.message);
  }

  async function handleProgress(next: RequestStatus) {
    if (!request) return;
    setLoading(true);
    const { error } = await updateRequestStatus(supabase, request.id, request.status, next);
    setLoading(false);
    if (error) Alert.alert("Update failed", error.message);
  }

  useEffect(() => {
    const pickupLocation = getPickupLocation(request);
    const collectorLocation = tracking.location;
    if (!pickupLocation || !collectorLocation) return;

    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return;

    void supabase.auth.getSession().then(({ data }) =>
      getDirections(
        collectorLocation,
        pickupLocation,
        `${supabaseUrl}/functions/v1/optimize-route`,
        data.session?.access_token
      )
        .then((route) => {
          setRoutePolyline(route.polyline);
          setEta(route.etaText);
        })
        .catch(() => {
          setRoutePolyline(null);
          setEta(null);
        })
    );
  }, [request, tracking.location]);

  async function handleRecordPickup() {
    if (!request) return;
    setLoading(true);
    const pickup = await recordPickupDetails(supabase, request.id, {
      weight_kg: Number(weight),
      per_kg_rate: Number(rate),
      pickup_photos: [],
      note: "Pickup recorded by collector"
    });

    if (!pickup.error) {
      await markAwaitingPayment(supabase, request.id);
    }

    setLoading(false);
    if (pickup.error) Alert.alert("Pickup failed", pickup.error.message);
  }

  async function handleCancel() {
    if (!request) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error } = await cancelRequest(supabase, request.id, "Cancelled by collector", userData.user.id, request.status);
    if (error) Alert.alert("Cancel failed", error.message);
  }

  if (!request) {
    return (
      <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
        <Text className="text-stone-600 dark:text-slate-400">Loading request...</Text>
      </View>
    );
  }

  const action = nextAction[request.status];
  const canCancel = ["pending", "assigned", "accepted", "on_the_way", "arrived"].includes(request.status);

  return (
    <ScrollView className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950" contentContainerClassName="pb-10">
      <StatusChip status={request.status} />
      <Text className="mt-4 text-2xl font-bold text-stone-950 dark:text-slate-50">{request.pickup_address}</Text>
      <Text className="mt-2 text-stone-600 dark:text-slate-400">{request.scheduled_date} at {request.scheduled_time}</Text>

      <View className="mt-6 rounded-xl bg-white p-4 dark:bg-slate-900">
        <Text className="font-bold text-stone-950 dark:text-slate-50">Pickup details</Text>
        <Text className="mt-2 text-stone-700 dark:text-slate-300">Status: {requestStatusLabels[request.status]}</Text>
        <Text className="text-stone-700 dark:text-slate-300">Estimated: GHS {Number(request.estimated_price ?? 0).toFixed(2)}</Text>
        {request.client_notes ? <Text className="mt-2 text-stone-700 dark:text-slate-300">{request.client_notes}</Text> : null}
      </View>

      {getPickupLocation(request) ? (
        <View className="mt-4">
          <LiveTrackingMap
            pickupLocation={{ ...getPickupLocation(request)!, address: request.pickup_address }}
            collectorLocation={tracking.location}
            routePolyline={routePolyline}
            eta={eta}
            status={request.status}
          />
          {tracking.permissionStatus && tracking.permissionStatus !== "granted" ? (
            <Text className="mt-2 text-sm text-rose-600">Location permission is required for live tracking.</Text>
          ) : null}
        </View>
      ) : (
        <View className="mt-4 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="font-semibold text-stone-950 dark:text-slate-50">Map unavailable</Text>
          <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">This request needs pickup coordinates before route tracking can render.</Text>
        </View>
      )}

      {request.status === "pending" ? (
        <Button className="mt-6" loading={loading} onPress={handleAccept}>
          Accept pickup
        </Button>
      ) : null}

      {["assigned", "accepted", "on_the_way", "arrived", "picked_up", "awaiting_payment"].includes(request.status) ? (
        <Link href={`/(tabs)/requests/${request.id}/chat`} asChild>
          <Button className="mt-4" variant="secondary">Message client</Button>
        </Link>
      ) : null}

      {action ? (
        <Button className="mt-6" loading={loading} onPress={() => handleProgress(action.next)}>
          {action.label}
        </Button>
      ) : null}

      {request.status === "arrived" ? (
        <View className="mt-6 gap-4 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="font-bold text-stone-950 dark:text-slate-50">Record pickup</Text>
          <Input label="Weight kg" keyboardType="numeric" value={weight} onChangeText={setWeight} />
          <Input label="Per kg rate" keyboardType="numeric" value={rate} onChangeText={setRate} />
          <Button loading={loading} onPress={handleRecordPickup}>Record details</Button>
        </View>
      ) : null}

      {canCancel ? (
        <Button className="mt-4" variant="danger" onPress={handleCancel}>
          Cancel pickup
        </Button>
      ) : null}
    </ScrollView>
  );
}

function getPickupLocation(request: PickupRequest | null): LocationPoint | null {
  if (!request?.pickup_lat || !request.pickup_lng) return null;
  return {
    lat: Number(request.pickup_lat),
    lng: Number(request.pickup_lng)
  };
}
