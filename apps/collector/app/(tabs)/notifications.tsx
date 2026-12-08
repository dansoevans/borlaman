import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
  type Notification,
  type NotificationType
} from "@borlaman/shared";
import { Appear, Button, Card, EmptyState, Screen, ScreenHeader, SectionHeader, SkeletonList, colors } from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import { Bell, Inbox, MessageCircle, ShieldCheck, Truck, Wallet } from "lucide-react-native";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Pressable, Text, View } from "react-native";
import { isSameDay, timeAgo } from "../../lib/format";
import { refreshUnreadCount } from "../../lib/notifications";
import { supabase } from "../../lib/supabase";

const typeIcons: Record<NotificationType, ComponentType<{ size?: number; color?: string }>> = {
  chat: MessageCircle,
  payment: Wallet,
  new_request: Inbox,
  status_update: Truck,
  system: ShieldCheck,
  reminder: Bell
};

function NotificationRow({ item, onPress }: { item: Notification; onPress: () => void }) {
  const Icon = typeIcons[item.type] ?? Bell;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`flex-row gap-3 px-4 py-4 active:opacity-70 ${item.is_read ? "" : "bg-emerald-50/60 dark:bg-emerald-950/40"}`}
    >
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950">
        <Icon size={20} color={colors.brand} />
      </View>
      <View className="flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text
            className={`flex-1 text-[15px] ${item.is_read ? "font-medium" : "font-bold"} text-stone-900 dark:text-stone-50`}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text className="text-xs text-stone-400 dark:text-stone-500">{timeAgo(item.created_at)}</Text>
        </View>
        {item.body ? (
          <Text className="mt-0.5 text-sm leading-5 text-stone-500 dark:text-stone-400" numberOfLines={2}>
            {item.body}
          </Text>
        ) : null}
      </View>
      {!item.is_read ? <View className="mt-1.5 h-2 w-2 rounded-full bg-emerald-600" /> : null}
    </Pressable>
  );
}

export default function CollectorNotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const id = userData.user?.id ?? null;
    setUserId(id);
    if (!id) return;
    const { data } = await getNotifications(supabase, id);
    setNotifications((data ?? []) as Notification[]);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(() => {
    if (!userId) return;
    const channel = subscribeToNotifications(supabase, userId, (notification) => {
      setNotifications((current) =>
        current.some((item) => item.id === notification.id) ? current : [notification, ...current]
      );
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function markAllRead() {
    if (!userId) return;
    setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
    await markAllNotificationsRead(supabase, userId);
    void refreshUnreadCount(userId);
  }

  async function open(notification: Notification) {
    if (!notification.is_read) {
      setNotifications((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, is_read: true } : item))
      );
      await markNotificationRead(supabase, notification.id);
      if (userId) void refreshUnreadCount(userId);
    }
    const requestId = notification.data?.request_id;
    if (typeof requestId !== "string") return;
    if (notification.type === "chat" || notification.data?.screen === "chat") {
      router.push(`/(tabs)/requests/${requestId}/chat`);
    } else {
      router.push(`/(tabs)/requests/${requestId}`);
    }
  }

  const now = new Date();
  const todayItems = notifications.filter((item) => isSameDay(new Date(item.created_at), now));
  const earlierItems = notifications.filter((item) => !isSameDay(new Date(item.created_at), now));
  const hasUnread = notifications.some((item) => !item.is_read);

  function group(title: string, items: Notification[], first: boolean) {
    if (items.length === 0) return null;
    return (
      <View key={title}>
        <View className={first ? "-mt-7" : ""}>
          <SectionHeader title={title} />
        </View>
        <Card padded={false} className="overflow-hidden">
          {items.map((item, index) => (
            <Appear key={item.id} index={index}>
              {index > 0 ? <View className="ml-[68px] h-px bg-stone-100 dark:bg-stone-800" /> : null}
              <NotificationRow item={item} onPress={() => void open(item)} />
            </Appear>
          ))}
        </Card>
      </View>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Alerts"
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        right={
          hasUnread ? (
            <Button size="sm" variant="ghost" onPress={markAllRead}>
              Mark all read
            </Button>
          ) : null
        }
      />
      {!loaded ? (
        <SkeletonList />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="You're all caught up" body="New requests and job updates land here." />
      ) : (
        <>
          {group("Today", todayItems, true)}
          {group("Earlier", earlierItems, todayItems.length === 0)}
        </>
      )}
    </Screen>
  );
}
