import { colors } from "@borlaman/ui";
import { Tabs } from "expo-router";
import { Bell, History, House, UserRound } from "lucide-react-native";
import { useUnreadCount } from "../../lib/notifications";

// Screens that open from inside a tab. They get no tab of their own (and hide
// the tab bar); names must match the file paths exactly or they show up as tabs.
const hiddenScreens = [
  "new-request",
  "requests/[id]",
  "requests/[id]/payment/index",
  "requests/[id]/rate/index",
  "requests/[id]/chat/index",
  "requests/[id]/reschedule/index"
];

export default function TabsLayout() {
  const unread = useUnreadCount();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          borderTopWidth: 0.5,
          paddingTop: 6
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarBadgeStyle: { backgroundColor: colors.danger, fontSize: 10, fontWeight: "700" }
      }}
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
      {hiddenScreens.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null, tabBarStyle: { display: "none" } }} />
      ))}
    </Tabs>
  );
}
