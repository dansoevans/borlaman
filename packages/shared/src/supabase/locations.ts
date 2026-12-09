import type { SupabaseClient } from "@supabase/supabase-js";
import type { LocationPoint } from "../types/domain";
import { channelName } from "./channelName";

export async function updateCollectorLocation(
  supabase: SupabaseClient,
  collectorId: string,
  location: LocationPoint
) {
  const timestamp = new Date().toISOString();

  return supabase
    .from("collectors")
    .update({
      current_location: {
        lat: location.lat,
        lng: location.lng,
        heading: location.heading ?? null,
        speed: location.speed ?? null,
        updated_at: timestamp
      }
    })
    .eq("id", collectorId)
    .select("*")
    .single();
}

export async function logCollectorLocation(
  supabase: SupabaseClient,
  collectorId: string,
  requestId: string | null,
  location: LocationPoint
) {
  return supabase.from("collector_locations").insert({
    collector_id: collectorId,
    request_id: requestId,
    lat: location.lat,
    lng: location.lng,
    heading: location.heading ?? null,
    speed: location.speed ?? null
  });
}

export function subscribeToCollectorLocation(
  supabase: SupabaseClient,
  collectorId: string,
  callback: (location: LocationPoint) => void
) {
  return supabase
    .channel(channelName(`collector-location:${collectorId}`))
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "collectors",
        filter: `id=eq.${collectorId}`
      },
      (payload) => {
        const next = payload.new as { current_location?: LocationPoint | null };
        if (next.current_location) callback(next.current_location);
      }
    )
    .subscribe();
}

export function trackCollectorPresence(
  supabase: SupabaseClient,
  collectorId: string,
  requestId: string,
  location: LocationPoint
) {
  const channel = supabase.channel(`tracking:${requestId}`, {
    config: { presence: { key: collectorId } }
  });

  return channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      await channel.track({
        collector_id: collectorId,
        ...location,
        updated_at: new Date().toISOString()
      });
    }
  });
}

export function subscribeToTrackingPresence(
  supabase: SupabaseClient,
  requestId: string,
  callback: (location: LocationPoint) => void
) {
  const channel = supabase.channel(`tracking:${requestId}`);

  channel.on("presence", { event: "sync" }, () => {
    const state = channel.presenceState<Record<string, unknown>>();
    const firstPresence = Object.values(state).flat()[0] as (LocationPoint & { updated_at?: string }) | undefined;
    if (firstPresence?.lat && firstPresence?.lng) callback(firstPresence);
  });

  return channel.subscribe();
}
