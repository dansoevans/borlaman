import {
  cancelRequest,
  getDirections,
  getRequestById,
  requestStatusLabels,
  subscribeToCollectorLocation,
  subscribeToRequest,
  type LocationPoint,
  type PickupRequest
} from "@borlaman/shared";
import { Button, LiveTrackingMap, StatusChip } from "@borlaman/ui";
import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { supabase } from "../../../lib/supabase";

export default function ClientRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [collectorLocation, setCollectorLocation] = useState<LocationPoint | null>(null);
  const [routePolyline, setRoutePolyline] = useState<string | null>(null);
  const [eta, setEta] = useState<string | null>(null);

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

  useEffect(() => {
    if (!request?.collector_id) return;

    void supabase
      .from("collectors")
      .select("current_location")
      .eq("id", request.collector_id)
      .single()
      .then(({ data }) => {
        const current = data?.current_location as LocationPoint | null | undefined;
        if (current?.lat && current.lng) setCollectorLocation(current);
      });

    const channel = subscribeToCollectorLocation(supabase, request.collector_id, setCollectorLocation);
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [request?.collector_id]);

  useEffect(() => {
    const pickupLocation = getPickupLocation(request);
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
  }, [collectorLocation, request]);

  async function handleCancel() {
    if (!request) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const { error } = await cancelRequest(supabase, request.id, "Cancelled by client", userData.user.id, request.status);
    if (error) Alert.alert("Cancel failed", error.message);
  }

  if (!request) {
    return (
      <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
        <Text className="text-stone-600 dark:text-slate-400">Loading request...</Text>
      </View>
    );
  }

  const cancellable = ["pending", "assigned", "accepted"].includes(request.status);

  return (
    <ScrollView className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950" contentContainerClassName="pb-10">
      <StatusChip status={request.status} />
      <Text className="mt-4 text-2xl font-bold text-stone-950 dark:text-slate-50">{requestStatusLabels[request.status]}</Text>
      <Text className="mt-2 text-stone-600 dark:text-slate-400">{request.pickup_address}</Text>

      <View className="mt-6 gap-3 rounded-xl bg-white p-4 dark:bg-slate-900">
        <Text className="font-bold text-stone-950 dark:text-slate-50">Pickup details</Text>
        <Text className="text-stone-700 dark:text-slate-300">{request.scheduled_date} at {request.scheduled_time}</Text>
        <Text className="text-stone-700 dark:text-slate-300">Estimated: GHS {Number(request.estimated_price ?? 0).toFixed(2)}</Text>
        {request.final_price ? <Text className="text-stone-700 dark:text-slate-300">Final: GHS {Number(request.final_price).toFixed(2)}</Text> : null}
        {request.client_notes ? <Text className="text-stone-700 dark:text-slate-300">{request.client_notes}</Text> : null}
      </View>

      {getPickupLocation(request) ? (
        <View className="mt-4">
          <LiveTrackingMap
            pickupLocation={{ ...getPickupLocation(request)!, address: request.pickup_address }}
            collectorLocation={collectorLocation}
            routePolyline={routePolyline}
            eta={eta}
            status={request.status}
          />
        </View>
      ) : (
        <View className="mt-4 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="font-semibold text-stone-950 dark:text-slate-50">Map unavailable</Text>
          <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">This request needs pickup coordinates before tracking can render.</Text>
        </View>
      )}

      <View className="mt-4 gap-3 rounded-xl bg-white p-4 dark:bg-slate-900">
        <Text className="font-bold text-stone-950 dark:text-slate-50">Timeline</Text>
        {["pending", "assigned", "accepted", "on_the_way", "arrived", "picked_up", "awaiting_payment", "completed"].map((status) => (
          <Text key={status} className={request.status === status ? "font-bold text-emerald-700" : "text-stone-500"}>
            {requestStatusLabels[status as keyof typeof requestStatusLabels]}
          </Text>
        ))}
      </View>

      {["assigned", "accepted", "on_the_way", "arrived", "picked_up", "awaiting_payment"].includes(request.status) ? (
        <Link href={`/(tabs)/requests/${request.id}/chat`} asChild>
          <Button className="mt-4" variant="secondary">Message collector</Button>
        </Link>
      ) : null}

      {request.status === "awaiting_payment" ? (
        <Link href={`/(tabs)/requests/${request.id}/payment`} asChild>
          <Button className="mt-4">Pay now</Button>
        </Link>
      ) : null}

      {request.status === "completed" && request.collector_id ? (
        <Link href={`/(tabs)/requests/${request.id}/rate`} asChild>
          <Button className="mt-4" variant="secondary">Rate pickup</Button>
        </Link>
      ) : null}

      {cancellable ? (
        <Button className="mt-6" variant="danger" onPress={handleCancel}>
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
