import type { SupabaseClient } from "@supabase/supabase-js";
import { canTransitionRequest, type RequestStatus } from "../constants/status";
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
import { calculateFinalPrice, estimatePickupPrice } from "../utils/pricing";

export async function createRequest(supabase: SupabaseClient, input: CreateRequestInput) {
  const parsed = createRequestSchema.parse(input);

  return supabase
    .from("requests")
    .insert({
      ...parsed,
      estimated_price: estimatePickupPrice(parsed.bin_size),
      currency: "GHS"
    })
    .select("*")
    .single();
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

export function getBookedSlots(supabase: SupabaseClient, businessId: string, scheduledDate: string) {
  return supabase
    .from("requests")
    .select("scheduled_time")
    .eq("business_id", businessId)
    .eq("scheduled_date", scheduledDate)
    .neq("status", "cancelled");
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

export async function rescheduleRequest(
  supabase: SupabaseClient,
  requestId: string,
  input: RescheduleRequestInput
) {
  const parsed = rescheduleRequestSchema.parse(input);

  return supabase
    .from("requests")
    .update(parsed)
    .eq("id", requestId)
    .in("status", ["pending", "assigned"])
    .select("*")
    .single();
}

export async function recordPickupDetails(
  supabase: SupabaseClient,
  requestId: string,
  input: RecordPickupDetailsInput
) {
  const parsed = recordPickupDetailsSchema.parse(input);
  const finalPrice = calculateFinalPrice(parsed.weight_kg, parsed.per_kg_rate);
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
      per_kg_rate: parsed.per_kg_rate,
      final_price: finalPrice,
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
    .channel(`request:${requestId}`)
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
