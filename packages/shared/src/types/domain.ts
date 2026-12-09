import type { BinSize, WasteType } from "../constants/waste";
import type { RequestStatus } from "../constants/status";

export type UserRole = "client" | "collector" | "business_admin" | "super_admin";

export interface Address {
  street?: string;
  city?: string;
  region?: string;
  postal_code?: string;
  /** Something near the home that helps a collector find it. */
  landmark?: string;
  lat?: number;
  lng?: number;
}

/** Which pushes a person wants. Payment and chat messages always send. */
export interface NotificationPrefs {
  status_updates?: boolean;
  promotions?: boolean;
  quiet_hours?: unknown;
}

export interface Profile {
  id: string;
  role: UserRole;
  business_id: string | null;
  full_name: string;
  phone: string | null;
  phone_verified: boolean;
  avatar_url: string | null;
  address: Address | null;
  push_token: string | null;
  notification_prefs?: NotificationPrefs | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  currency: string;
  commission_rate: number;
  service_areas: string[];
  is_active: boolean;
}

export interface PickupRequest {
  id: string;
  business_id: string;
  client_id: string;
  collector_id: string | null;
  waste_types: WasteType[];
  bin_size: BinSize | null;
  estimated_price: number | null;
  final_price: number | null;
  currency: string;
  pickup_address: string;
  contact_phone: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  scheduled_date: string;
  scheduled_time: string;
  status: RequestStatus;
  weight_kg: number | null;
  per_kg_rate: number | null;
  client_notes: string | null;
  cancel_reason: string | null;
  digital_address?: string | null;
  pickup_photos?: string[] | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LocationPoint {
  lat: number;
  lng: number;
  heading?: number | null;
  speed?: number | null;
  updated_at?: string;
}

export interface RouteSummary {
  polyline: string;
  distanceMeters: number;
  durationSeconds: number;
  etaText: string;
}

export type NotificationType = "status_update" | "new_request" | "payment" | "system" | "chat" | "reminder";
export type PaymentStatus = "pending" | "processing" | "paid" | "failed" | "refunded";

export interface Transaction {
  id: string;
  request_id: string;
  business_id: string;
  client_id: string;
  collector_id: string | null;
  amount: number;
  platform_commission: number;
  business_share: number;
  currency: string;
  payment_provider: string;
  payment_method: string | null;
  payment_status: PaymentStatus;
  provider_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface Rating {
  id: string;
  request_id: string;
  from_user_id: string;
  to_collector_id: string;
  rating: number;
  review: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  request_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AssignedCollector {
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  avg_rating: number | null;
  total_completed: number | null;
  vehicle_info: Record<string, unknown> | null;
}

/** "released": the collector handed the pickup back and it is open again. */
export type RequestEventKind = RequestStatus | "rescheduled" | "released";

export interface RequestEvent {
  id: string;
  request_id: string;
  event: RequestEventKind;
  actor_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
