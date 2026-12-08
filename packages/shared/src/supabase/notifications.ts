import type { SupabaseClient } from "@supabase/supabase-js";
import type { Notification } from "../types/domain";
import { channelName } from "./channelName";

export function getNotifications(supabase: SupabaseClient, userId: string, page = 0, pageSize = 30) {
  const from = page * pageSize;
  const to = from + pageSize - 1;

  return supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(from, to);
}

export function markNotificationRead(supabase: SupabaseClient, notificationId: string) {
  return supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", notificationId);
}

export function markAllNotificationsRead(supabase: SupabaseClient, userId: string) {
  return supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("is_read", false);
}

export function subscribeToNotifications(
  supabase: SupabaseClient,
  userId: string,
  callback: (notification: Notification) => void
) {
  return supabase
    .channel(channelName(`notifications:${userId}`))
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`
      },
      (payload) => callback(payload.new as Notification)
    )
    .subscribe();
}

/** How many of the user's notifications are still unread. */
export async function getUnreadNotificationCount(supabase: SupabaseClient, userId: string) {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  return { count: count ?? 0, error };
}
