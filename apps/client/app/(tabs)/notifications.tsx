import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
  type Notification,
  type NotificationType,
} from "@borlaman/shared";
import {
  Appear,
  Card,
  Divider,
  EmptyState,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonList,
  colors,
} from "@borlaman/ui";
import { router, useFocusEffect } from "expo-router";
import {
  Bell,
  BellOff,
  CalendarClock,
  MessageCircle,
  Truck,
  Wallet,
} from "lucide-react-native";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import { Pressable, Text, View } from "react-native";
import { refreshUnreadCount } from "../../lib/notifications";
import { supabase } from "../../lib/supabase";

const typeIcon: Record<
  NotificationType,
  {
    icon: ComponentType<{ size?: number; color?: string }>;
    bg: string;
    color: string;
  }
> = {
  chat: {
    icon: MessageCircle,
    bg: "bg-sky-100 dark:bg-sky-950",
    color: colors.info,
  },
  payment: {
    icon: Wallet,
    bg: "bg-amber-100 dark:bg-amber-950",
    color: colors.warning,
  },
  new_request: {
    icon: Truck,
    bg: "bg-emerald-100 dark:bg-emerald-950",
    color: colors.brand,
  },
  status_update: {
    icon: Truck,
    bg: "bg-emerald-100 dark:bg-emerald-950",
    color: colors.brand,
  },
  reminder: {
    icon: CalendarClock,
    bg: "bg-violet-100 dark:bg-violet-950",
    color: "#6D28D9",
  },
  system: {
    icon: Bell,
    bg: "bg-stone-100 dark:bg-stone-800",
    color: colors.textMuted,
  },
};

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

function isToday(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function NotificationRow({
  item,
  onPress,
}: {
  item: Notification;
  onPress: () => void;
}) {
  const { icon: Icon, bg, color } = typeIcon[item.type] ?? typeIcon.system;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row gap-3 px-5 py-4 active:bg-stone-50 dark:active:bg-stone-800"
    >
      <View
        className={`h-10 w-10 items-center justify-center rounded-xl ${bg}`}
      >
        <Icon size={19} color={color} />
      </View>
      <View className="flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text
            className={`flex-1 text-[15px] text-stone-900 dark:text-stone-50 ${item.is_read ? "font-medium" : "font-bold"}`}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text className="text-xs text-stone-400">
            {timeAgo(item.created_at)}
          </Text>
        </View>
        {item.body ? (
          <Text
            className="mt-0.5 text-sm leading-5 text-stone-600 dark:text-stone-400"
            numberOfLines={2}
          >
            {item.body}
          </Text>
        ) : null}
      </View>
      {!item.is_read ? (
        <View className="mt-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600" />
      ) : null}
    </Pressable>
  );
}

export default function ClientNotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    setUserId(userData.user.id);
    const { data } = await getNotifications(supabase, userData.user.id);
    setNotifications((data ?? []) as Notification[]);
    setLoaded(true);
    void refreshUnreadCount(userData.user.id);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    if (!userId) return;
    const channel = subscribeToNotifications(supabase, userId, (item) => {
      setNotifications((current) =>
        current.some((existing) => existing.id === item.id)
          ? current
          : [item, ...current],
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

  async function open(item: Notification) {
    if (!item.is_read) {
      setNotifications((current) =>
        current.map((existing) =>
          existing.id === item.id ? { ...existing, is_read: true } : existing,
        ),
      );
      await markNotificationRead(supabase, item.id);
      if (userId) void refreshUnreadCount(userId);
    }
    const requestId =
      typeof item.data?.request_id === "string" ? item.data.request_id : null;
    if (!requestId) return;
    router.push(
      item.type === "chat"
        ? `/(tabs)/requests/${requestId}/chat`
        : `/(tabs)/requests/${requestId}`,
    );
  }

  async function markAll() {
    if (!userId) return;
    setNotifications((current) =>
      current.map((item) => ({ ...item, is_read: true })),
    );
    await markAllNotificationsRead(supabase, userId);
    void refreshUnreadCount(userId);
  }

  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const groups = useMemo(
    () =>
      [
        {
          title: "Today",
          items: notifications.filter((item) => isToday(item.created_at)),
        },
        {
          title: "Earlier",
          items: notifications.filter((item) => !isToday(item.created_at)),
        },
      ].filter((group) => group.items.length > 0),
    [notifications],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Alerts"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
        right={
          unreadCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={markAll}
              hitSlop={10}
            >
              <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                Mark all read
              </Text>
            </Pressable>
          ) : undefined
        }
      />
      {!loaded ? (
        <SkeletonList count={5} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="No alerts yet"
          body="Pickup updates and messages land here."
        />
      ) : (
        <View className="gap-5">
          {groups.map((group, groupIndex) => (
            <Appear key={group.title} index={groupIndex}>
              <SectionHeader title={group.title} />
              <Card padded={false}>
                {group.items.map((item, index) => (
                  <Fragment key={item.id}>
                    {index > 0 ? <Divider className="ml-[72px]" /> : null}
                    <NotificationRow
                      item={item}
                      onPress={() => void open(item)}
                    />
                  </Fragment>
                ))}
              </Card>
            </Appear>
          ))}
        </View>
      )}
    </Screen>
  );
}
