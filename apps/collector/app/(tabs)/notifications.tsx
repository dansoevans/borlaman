import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
  type Notification
} from "@borlaman/shared";
import { Button } from "@borlaman/ui";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function CollectorNotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async (nextUserId = userId) => {
    if (!nextUserId) return;
    setRefreshing(true);
    const { data } = await getNotifications(supabase, nextUserId);
    setNotifications((data ?? []) as Notification[]);
    setRefreshing(false);
  }, [userId]);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.id ?? null;
      setUserId(id);
      void loadNotifications(id);
    });
  }, [loadNotifications]);

  useEffect(() => {
    if (!userId) return;
    const channel = subscribeToNotifications(supabase, userId, (notification) => {
      setNotifications((current) => [notification, ...current]);
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function markAllRead() {
    if (!userId) return;
    await markAllNotificationsRead(supabase, userId);
    setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
  }

  return (
    <ScrollView
      className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotifications()} />}
      contentContainerClassName="pb-10"
    >
      <View className="mb-6 flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Notifications</Text>
        <Button variant="secondary" onPress={markAllRead}>Mark all</Button>
      </View>
      <View className="gap-3">
        {notifications.length === 0 ? (
          <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
            <Text className="font-semibold text-stone-950 dark:text-slate-50">No notifications</Text>
            <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">Pickup assignments and chat updates will appear here.</Text>
          </View>
        ) : (
          notifications.map((notification) => (
            <View key={notification.id} className={`rounded-xl p-4 ${notification.is_read ? "bg-white dark:bg-slate-900" : "bg-emerald-50 dark:bg-emerald-950"}`}>
              <Text className="font-bold text-stone-950 dark:text-slate-50">{notification.title}</Text>
              <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">{notification.body}</Text>
              {!notification.is_read ? (
                <Button className="mt-3" variant="secondary" onPress={() => {
                  void markNotificationRead(supabase, notification.id);
                  setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, is_read: true } : item));
                }}>
                  Mark read
                </Button>
              ) : null}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}
