import { getUnreadNotificationCount, type Notification as AppNotification, channelName } from "@borlaman/shared";
import * as Notifications from "expo-notifications";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { hasRemotePush } from "./push";
import { supabase } from "./supabase";

// A tiny shared store for the unread count, so the tab bar and screens agree.
let unread = 0;
const listeners = new Set<() => void>();
function setUnread(next: number) {
  unread = Math.max(0, next);
  listeners.forEach((listener) => listener());
  void Notifications.setBadgeCountAsync(unread).catch(() => undefined);
}

export function useUnreadCount() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => unread
  );
}

export async function refreshUnreadCount(userId: string) {
  const { count } = await getUnreadNotificationCount(supabase, userId);
  setUnread(count ?? 0);
}

/**
 * Listens for the user's new notifications while the app is running and shows
 * each one as a system banner. When this device also gets remote pushes, the
 * banner comes from the push instead, so it isn't shown twice.
 */
export function useLiveNotifications(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      setUnread(0);
      return;
    }

    void refreshUnreadCount(userId);

    const channel = supabase
      .channel(channelName(`live-notifications:${userId}`))
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const item = payload.new as AppNotification;
          setUnread(unread + 1);
          if (!hasRemotePush()) {
            void Notifications.scheduleNotificationAsync({
              content: { title: item.title, body: item.body ?? "", data: item.data ?? {}, sound: true },
              trigger: null
            }).catch(() => undefined);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => void refreshUnreadCount(userId)
      )
      .subscribe();

    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void refreshUnreadCount(userId);
    });

    return () => {
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [userId]);
}
