import { getProfile } from "@borlaman/shared";
import { colors } from "@borlaman/ui";
import { Tabs } from "expo-router";
import { Bell, ClipboardList, Inbox, LayoutDashboard, UserRound, UsersRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useUnreadCount } from "../../lib/notifications";
import { supabase } from "../../lib/supabase";

const hiddenRoutes = ["requests/[id]", "requests/[id]/chat/index"];

/** Whether the signed-in account manages a business (shows the Team tab). */
function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    async function check(userId: string | undefined) {
      if (!userId) {
        if (active) setIsAdmin(false);
        return;
      }
      const { data } = await getProfile(supabase, userId);
      if (active) setIsAdmin(data?.role === "business_admin" || data?.role === "super_admin");
    }
    void supabase.auth.getUser().then(({ data }) => check(data.user?.id));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => void check(session?.user.id));
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);
  return isAdmin;
}

export default function CollectorTabsLayout() {
  const unread = useUnreadCount();
  const isAdmin = useIsAdmin();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          borderTopWidth: 0.5
        }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="feed"
        options={{ title: "Requests", tabBarIcon: ({ color, size }) => <Inbox color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="jobs"
        options={{ title: "My jobs", tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: "Team",
          href: isAdmin ? "/(tabs)/team" : null,
          tabBarIcon: ({ color, size }) => <UsersRound color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          ...(unread > 0 ? { tabBarBadge: unread > 9 ? "9+" : unread } : {}),
          tabBarBadgeStyle: { backgroundColor: colors.danger, fontSize: 10 },
          tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }}
      />
      {hiddenRoutes.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
