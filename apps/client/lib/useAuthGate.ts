import { getProfile, signOut, type Profile, type Session, type UserRole } from "@borlaman/shared";
import { router, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { useLiveNotifications } from "./notifications";
import { hasSeenWelcome, markWelcomeSeen } from "./onboarding";
import { registerForPushNotifications } from "./push";
import { supabase } from "./supabase";

// Lets the profile-completion screen tell the gate the profile is now complete,
// so it doesn't send the user back there after they save.
const profileListeners = new Set<() => void>();
export function notifyProfileUpdated() {
  profileListeners.forEach((listener) => listener());
}

const wrongAppMessage: Record<"client" | "collector", string> = {
  client: "This is a collector account. Please sign in with the Borlaman Collector app.",
  collector: "This account is not a collector account. Residents should use the Borlaman app."
};

/**
 * Restores the saved session on launch, keeps the user on the right screens for
 * their sign-in state, sends signed-in users with an unfinished profile to
 * profile completion, signs out accounts that belong in the other app, and
 * registers the device for push notifications.
 */
export function useAuthGate(
  appRole: "client" | "collector",
  isProfileComplete: (profile: Profile) => boolean
) {
  const segments = useSegments();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  // null until we know whether this device has seen the welcome slides.
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(appRole === "client" ? null : true);
  const ready = sessionChecked && welcomeSeen !== null;
  // null while the profile is loading (or signed out); then whether it's complete.
  const [profileComplete, setProfileComplete] = useState<boolean | null>(null);
  const [profileVersion, setProfileVersion] = useState(0);

  useEffect(() => {
    const listener = () => setProfileVersion((version) => version + 1);
    profileListeners.add(listener);
    return () => {
      profileListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (appRole === "client") void hasSeenWelcome().then((seen) => active && setWelcomeSeen((known) => known === true || seen));

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setSessionChecked(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionChecked(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [appRole]);

  const userId = session?.user.id ?? null;

  // Anyone who has signed in on this device skips the welcome slides from now on,
  // including after they sign out.
  useEffect(() => {
    if (!userId || appRole !== "client") return;
    setWelcomeSeen(true);
    void markWelcomeSeen();
  }, [userId, appRole]);

  useEffect(() => {
    if (!userId) {
      setProfileComplete(null);
      return;
    }
    let cancelled = false;

    void getProfile(supabase, userId).then(async ({ data }) => {
      if (cancelled || !data) return;

      // Business admins run their team from the collector app.
      const allowed: UserRole[] = appRole === "collector" ? ["collector", "business_admin"] : ["client"];
      if (!allowed.includes(data.role as UserRole)) {
        await signOut(supabase);
        Alert.alert("Wrong app", wrongAppMessage[appRole]);
        return;
      }

      setProfileComplete(isProfileComplete(data as Profile));
    });

    return () => {
      cancelled = true;
    };
    // isProfileComplete is a module-level function in each app's layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appRole, userId, profileVersion]);

  useEffect(() => {
    if (userId && profileComplete) void registerForPushNotifications(userId);
  }, [userId, profileComplete]);

  useLiveNotifications(userId && profileComplete ? userId : null);

  useEffect(() => {
    if (!ready) return;

    const [group, screen] = segments as string[];
    const inAuthGroup = group === "(auth)";
    const atStart = !group;

    const onCompletion = inAuthGroup && screen === "profile-completion";

    if (!session) {
      if (!inAuthGroup) router.replace(welcomeSeen ? "/(auth)/login" : "/(auth)/welcome");
      return;
    }

    if (profileComplete === false && !onCompletion) {
      router.replace("/(auth)/profile-completion");
    } else if (profileComplete === true && (atStart || inAuthGroup)) {
      router.replace("/(tabs)");
    }
  }, [ready, session, segments, profileComplete, welcomeSeen]);

  return { ready, session, profileComplete };
}
