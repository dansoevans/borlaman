import { TabBar, colors, type TabBarProps } from "@borlaman/ui";
import { Tabs } from "expo-router";
import { Bell, History, House, UserRound } from "lucide-react-native";
import { useUnreadCount } from "../../lib/notifications";


export default function TabsLayout() {
  const unread = useUnreadCount();

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <TabBar {...(props as unknown as TabBarProps)} />}
      screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.brand }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
      <Tabs.Screen name="history" options={{ title: "Pickups", tabBarIcon: ({ color, size }) => <History color={color} size={size} /> }} />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          ...(unread > 0 ? { tabBarBadge: unread > 9 ? "9+" : unread } : {}),
          tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
    </Tabs>
  );
}
