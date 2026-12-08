import { getProfile } from "@borlaman/shared";
import { TabBar, colors, type TabBarProps } from "@borlaman/ui";
import { Tabs } from "expo-router";
import { ClipboardList, Inbox, LayoutDashboard, Map as MapIcon, UserRound, UsersRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const hiddenRoutes = ["notifications", "requests/[id]", "requests/[id]/chat/index"];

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
  const isAdmin = useIsAdmin();

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <TabBar {...(props as unknown as TabBarProps)} />}
      screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.brand }}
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
        name="route"
        options={{ title: "Route", tabBarIcon: ({ color, size }) => <MapIcon color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="jobs"
        options={{ title: "Jobs", tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} /> }}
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
        name="profile"
        options={{ title: "Profile", tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }}
      />
      {hiddenRoutes.map((name) => (
        <Tabs.Screen
          key={name}
          name={name}
          // Detail screens have their own footer actions; the tab bar steps aside.
          options={{ href: null, ...(name === "notifications" ? {} : { tabBarStyle: { display: "none" } }) }}
        />
      ))}
    </Tabs>
  );
}
