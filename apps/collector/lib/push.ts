import { savePushToken } from "@borlaman/shared";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { supabase } from "./supabase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

let remotePushActive = false;
/** True once this device has a push token saved, so the server delivers banners. */
export function hasRemotePush() {
  return remotePushActive;
}

function getProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    process.env.EXPO_PUBLIC_PROJECT_ID ??
    undefined
  );
}

/**
 * Asks for notification permission and stores this device's Expo push token on
 * the user's profile. The database sends pushes to that token.
 */
export async function registerForPushNotifications(userId: string) {
  if (Platform.OS === "web") return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Pickup updates",
      importance: Notifications.AndroidImportance.HIGH
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== "granted") return null;

  const projectId = getProjectId();
  if (!projectId) {
    // Without an EAS project id there is no push token; in-app banners still work.
    return null;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await savePushToken(supabase, userId, token);
    if (error) console.warn("Could not save the push token", error.message);
    else remotePushActive = true;
    return token;
  } catch (error) {
    // Simulators and devices without push services cannot get a token.
    console.warn("Could not get a push token", error);
    return null;
  }
}

/** Removes this device's token so a signed-out phone stops getting the user's pushes. */
export async function unregisterPushNotifications(userId: string) {
  remotePushActive = false;
  await savePushToken(supabase, userId, null);
}

/** Opens the related request when someone taps a notification, including on a cold start. */
export function useOpenRequestFromNotification() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    const data = response?.notification.request.content.data;
    const requestId = data?.request_id;
    if (typeof requestId !== "string") return;
    router.push(data?.screen === "chat" ? `/(tabs)/requests/${requestId}/chat` : `/(tabs)/requests/${requestId}`);
  }, [response]);
}
