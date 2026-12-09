import type { SupabaseClient } from "@supabase/supabase-js";
import type { AssignedCollector } from "../types/domain";
import { activeJobStatuses, canTransitionRequest, type RequestStatus } from "../constants/status";
import {
  createRequestSchema,
  recordPickupDetailsSchema,
  requestFiltersSchema,
  rescheduleRequestSchema,
  type CreateRequestInput,
  type RecordPickupDetailsInput,
  type RequestFilters,
  type RescheduleRequestInput
} from "../schemas/request";
import { channelName } from "./channelName";

// The database sets estimated_price from the business's pricing config.
export async function createRequest(supabase: SupabaseClient, input: CreateRequestInput) {
  const parsed = createRequestSchema.parse(input);

  return supabase.from("requests").insert(parsed).select("*").single();
}

/** The collector's current jobs (claimed and not yet completed or cancelled). */
export function getCollectorJobs(supabase: SupabaseClient, collectorId: string) {
  return supabase
    .from("requests")
    .select("*")
    .eq("collector_id", collectorId)
    .in("status", [...activeJobStatuses])
    .order("scheduled_date", { ascending: true })
    .order("scheduled_time", { ascending: true });
}

export function subscribeToCollectorJobs(
  supabase: SupabaseClient,
  collectorId: string,
  callback: () => void
) {
  return supabase
    .channel(channelName(`collector-jobs:${collectorId}`))
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "requests",
        filter: `collector_id=eq.${collectorId}`
      },
      callback
    )
    .subscribe();
}

/** Time slots on a date that have reached the business's capacity. */
export async function getFullSlots(supabase: SupabaseClient, businessId: string, scheduledDate: string) {
  const { data, error } = await supabase.rpc("get_full_slots", {
    target_business_id: businessId,
    target_date: scheduledDate
  });

  return { data: (data ?? []) as string[], error };
}

export function getClientRequests(
  supabase: SupabaseClient,
  clientId: string,
  filters: RequestFilters = {},
  page = 0,
  pageSize = 20
) {
  const parsedFilters = requestFiltersSchema.parse(filters);
  const from = page * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("requests")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  if (parsedFilters.status) query = query.eq("status", parsedFilters.status);
  if (parsedFilters.fromDate) query = query.gte("scheduled_date", parsedFilters.fromDate);
  if (parsedFilters.toDate) query = query.lte("scheduled_date", parsedFilters.toDate);

  return query.range(from, to);
}

export function getRequestById(supabase: SupabaseClient, id: string) {
  return supabase.from("requests").select("*").eq("id", id).single();
}

export function getPendingRequests(supabase: SupabaseClient, businessId: string, serviceArea?: string) {
  let query = supabase
    .from("requests")
    .select("*")
    .eq("business_id", businessId)
    .eq("status", "pending")
    .order("scheduled_date", { ascending: true })
    .order("scheduled_time", { ascending: true });

  if (serviceArea) {
    query = query.ilike("pickup_address", `%${serviceArea}%`);
  }

  return query;
}

export async function updateRequestStatus(
  supabase: SupabaseClient,
  requestId: string,
  currentStatus: RequestStatus,
  nextStatus: RequestStatus
) {
  if (!canTransitionRequest(currentStatus, nextStatus)) {
    throw new Error(`Invalid request transition: ${currentStatus} -> ${nextStatus}`);
  }

  return supabase
    .from("requests")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("status", currentStatus)
    .select("*")
    .single();
}

export async function assignCollector(
  supabase: SupabaseClient,
  requestId: string,
  collectorId: string
) {
  return supabase
    .from("requests")
    .update({
      collector_id: collectorId,
      status: "assigned",
      assigned_at: new Date().toISOString()
    })
    .eq("id", requestId)
    .eq("status", "pending")
    .is("collector_id", null)
    .select("*")
    .single();
}

export async function cancelRequest(
  supabase: SupabaseClient,
  requestId: string,
  reason: string,
  cancelledBy: string,
  currentStatus: RequestStatus
) {
  if (!canTransitionRequest(currentStatus, "cancelled")) {
    throw new Error(`Request cannot be cancelled from ${currentStatus}.`);
  }

  return supabase
    .from("requests")
    .update({
      status: "cancelled",
      cancel_reason: reason,
      cancelled_by: cancelledBy,
      cancelled_at: new Date().toISOString()
    })
    .eq("id", requestId)
    .eq("status", currentStatus)
    .select("*")
    .single();
}

/**
 * The assigned collector can't make it: the pickup goes back to pending with no collector,
 * so other collectors can take it. The resident is told a new collector is being found.
 */
export function releaseRequest(supabase: SupabaseClient, requestId: string) {
  return supabase.rpc("release_request", { p_request_id: requestId }).single();
}

/** The collector arrived and nobody was there: the pickup is closed as missed. */
export function markNoShow(supabase: SupabaseClient, requestId: string) {
  return supabase.rpc("mark_no_show", { p_request_id: requestId }).single();
}

/** Moves a pickup to another slot. The database checks ownership, status and slot capacity. */
export async function rescheduleRequest(
  supabase: SupabaseClient,
  requestId: string,
  input: RescheduleRequestInput
) {
  const parsed = rescheduleRequestSchema.parse(input);
  return supabase
    .rpc("reschedule_request", {
      p_request_id: requestId,
      p_date: parsed.scheduled_date,
      p_time: parsed.scheduled_time
    })
    .single();
}

/** The collector confirms they were paid in cash; the pickup is completed. */
export function confirmCashPayment(supabase: SupabaseClient, requestId: string) {
  return supabase.rpc("confirm_cash_payment", { p_request_id: requestId }).single();
}

/** Name, phone and rating of the collector who took a resident's pickup. */
export async function getRequestCollector(supabase: SupabaseClient, requestId: string) {
  const { data, error } = await supabase.rpc("get_request_collector", { p_request_id: requestId });
  const rows = (data ?? []) as AssignedCollector[];
  return { data: rows[0] ?? null, error };
}

/** The pickup's history, oldest first. */
export function getRequestEvents(supabase: SupabaseClient, requestId: string) {
  return supabase
    .from("request_events")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
}

/**
 * Uploads a proof-of-pickup photo to the private request-photos bucket.
 * Returns the storage path to save in the request's pickup_photos.
 */
export async function uploadPickupPhoto(
  supabase: SupabaseClient,
  userId: string,
  requestId: string,
  fileUri: string
) {
  const response = await fetch(fileUri);
  const body = await response.arrayBuffer();
  const path = `${userId}/${requestId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("request-photos")
    .upload(path, body, { contentType: "image/jpeg", upsert: false });
  return { path: error ? null : path, error };
}

/** Short-lived links for showing private pickup photos. */
export async function getPickupPhotoUrls(supabase: SupabaseClient, paths: string[]) {
  if (paths.length === 0) return [];
  const { data } = await supabase.storage.from("request-photos").createSignedUrls(paths, 60 * 60);
  return (data ?? []).flatMap((item) => (item.signedUrl ? [item.signedUrl] : []));
}

export async function recordPickupDetails(
  supabase: SupabaseClient,
  requestId: string,
  input: RecordPickupDetailsInput
) {
  const parsed = recordPickupDetailsSchema.parse(input);
  const note = parsed.note
    ? {
        note: parsed.note,
        created_at: new Date().toISOString()
      }
    : null;

  return supabase
    .from("requests")
    .update({
      status: "picked_up",
      weight_kg: parsed.weight_kg,
      pickup_photos: parsed.pickup_photos,
      ...(note ? { collector_notes: [note] } : {})
    })
    .eq("id", requestId)
    .eq("status", "arrived")
    .select("*")
    .single();
}

export function markAwaitingPayment(supabase: SupabaseClient, requestId: string) {
  return updateRequestStatus(supabase, requestId, "picked_up", "awaiting_payment");
}

export function subscribeToRequest(
  supabase: SupabaseClient,
  requestId: string,
  callback: (payload: unknown) => void
) {
  return supabase
    .channel(channelName(`request:${requestId}`))
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "requests",
        filter: `id=eq.${requestId}`
      },
      callback
    )
    .subscribe();
}
