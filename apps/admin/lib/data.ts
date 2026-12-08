import type { LocationPoint, RequestStatus } from "@borlaman/shared";
import { supabase } from "./supabase";

export interface RequestRow {
  id: string;
  client_id: string;
  collector_id: string | null;
  waste_types: string[] | null;
  bin_size: string | null;
  estimated_price: number | null;
  final_price: number | null;
  weight_kg: number | null;
  per_kg_rate: number | null;
  pickup_address: string;
  contact_phone: string | null;
  digital_address: string | null;
  scheduled_date: string;
  scheduled_time: string;
  status: RequestStatus;
  client_notes: string | null;
  cancel_reason: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface Person {
  id: string;
  full_name: string | null;
  phone: string | null;
  address: { city?: string | null } | null;
  is_active: boolean | null;
  created_at: string;
}

export interface CollectorRow {
  id: string;
  user_id: string;
  is_verified: boolean | null;
  per_kg_rate: number | null;
  avg_rating: number | null;
  total_completed: number | null;
  total_earnings: number | null;
  status: string | null;
  service_areas: string[] | null;
  license_number: string | null;
  vehicle_info: { type?: string | null; plate?: string | null } | null;
  created_at: string;
  person: Person | null;
}

export interface TransactionRow {
  id: string;
  request_id: string;
  client_id: string;
  collector_id: string | null;
  amount: number;
  platform_commission: number;
  business_share: number;
  payment_method: string | null;
  payment_provider: string | null;
  payment_status: string;
  created_at: string;
}

export interface RequestEvent {
  id: string;
  event: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

const requestColumns =
  "id, client_id, collector_id, waste_types, bin_size, estimated_price, final_price, weight_kg, per_kg_rate, pickup_address, contact_phone, digital_address, scheduled_date, scheduled_time, status, client_notes, cancel_reason, created_at, completed_at";

export async function fetchRequests(businessId: string) {
  const { data, error } = await supabase
    .from("requests")
    .select(requestColumns)
    .eq("business_id", businessId)
    .order("scheduled_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as RequestRow[];
}

export async function fetchPeople(ids: Array<string | null | undefined>) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!unique.length) return new Map<string, Person>();
  const { data } = await supabase.from("profiles").select("id, full_name, phone, address, is_active, created_at").in("id", unique);
  return new Map(((data ?? []) as Person[]).map((person) => [person.id, person]));
}

const collectorColumns =
  "id, user_id, is_verified, per_kg_rate, avg_rating, total_completed, total_earnings, status, service_areas, license_number, vehicle_info, created_at";

async function selectCollectors<Row extends Omit<CollectorRow, "person">>(businessId: string, columns: string) {
  const { data, error } = await supabase
    .from("collectors")
    .select(columns)
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as unknown as Row[];
  const people = await fetchPeople(rows.map((row) => row.user_id));
  return rows.map((row) => ({ ...row, person: people.get(row.user_id) ?? null }));
}

export function fetchCollectors(businessId: string): Promise<CollectorRow[]> {
  return selectCollectors<Omit<CollectorRow, "person">>(businessId, collectorColumns);
}

/** A collector with the last position their app reported. */
export interface LiveCollector extends CollectorRow {
  current_location: LocationPoint | null;
}

export function fetchLiveCollectors(businessId: string): Promise<LiveCollector[]> {
  return selectCollectors<Omit<LiveCollector, "person">>(businessId, `${collectorColumns}, current_location`);
}

/** A pickup with its map position; older bookings may have none. */
export interface MapRequest extends RequestRow {
  pickup_lat: number | null;
  pickup_lng: number | null;
}

/** Pickups that are neither completed nor cancelled, for the live map. */
export async function fetchOpenRequests(businessId: string) {
  const { data, error } = await supabase
    .from("requests")
    .select(`${requestColumns}, pickup_lat, pickup_lng`)
    .eq("business_id", businessId)
    .not("status", "in", "(completed,cancelled)")
    .order("scheduled_date", { ascending: true })
    .limit(1000);
  if (error) throw error;
  const coordinate = (value: unknown) => (value === null || value === undefined || value === "" ? null : Number(value));
  return ((data ?? []) as unknown as MapRequest[]).map((row) => ({
    ...row,
    pickup_lat: coordinate(row.pickup_lat),
    pickup_lng: coordinate(row.pickup_lng)
  }));
}

export async function fetchTransactions(businessId: string) {
  const { data, error } = await supabase
    .from("transactions")
    .select("id, request_id, client_id, collector_id, amount, platform_commission, business_share, payment_method, payment_provider, payment_status, created_at")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw error;
  return (data ?? []) as TransactionRow[];
}

export async function fetchEvents(requestId: string) {
  const { data } = await supabase
    .from("request_events")
    .select("id, event, details, created_at")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  return (data ?? []) as RequestEvent[];
}

export interface Invite {
  id: string;
  role: "collector" | "business_admin";
  email: string;
  full_name: string;
  phone: string | null;
  per_kg_rate: number | null;
  service_areas: string[];
  code: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
}

/** Invites nobody has used or cancelled yet, newest first. Expired ones are included and marked by the UI. */
export async function fetchOpenInvites(businessId: string, role: Invite["role"]) {
  const { data, error } = await supabase
    .from("member_invites")
    .select("id, role, email, full_name, phone, per_kg_rate, service_areas, code, created_at, expires_at, accepted_at, revoked_at")
    .eq("business_id", businessId)
    .eq("role", role)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Invite[];
}

/** Email addresses of collectors and admins in the admin's business, by profile id. */
export async function fetchMemberEmails() {
  const { data } = await supabase.rpc("admin_member_emails");
  return new Map(((data ?? []) as Array<{ id: string; email: string | null }>).map((row) => [row.id, row.email]));
}

/** Suspends or reactivates a person. Returns how many pickups are still assigned to them (collectors). */
export async function setMemberActive(memberId: string, active: boolean) {
  const { data, error } = await supabase.rpc("admin_set_member_active", { member_id: memberId, active });
  if (error) throw error;
  return Number(data ?? 0);
}

export function inviteLink(code: string) {
  return `${window.location.origin}/join?code=${code}`;
}

/** Status groups the pickups page filters by. */
export const statusGroups = {
  waiting: ["pending"],
  active: ["assigned", "accepted", "on_the_way", "arrived"],
  payment: ["picked_up", "awaiting_payment"],
  completed: ["completed"],
  cancelled: ["cancelled"]
} as const satisfies Record<string, readonly RequestStatus[]>;

export type StatusGroup = keyof typeof statusGroups;

export function inGroup(status: RequestStatus, group: StatusGroup) {
  return (statusGroups[group] as readonly RequestStatus[]).includes(status);
}
