import "../global.css";
import { CrashScreen, OfflineBanner, ToastHost } from "@borlaman/ui";
import NetInfo from "@react-native-community/netinfo";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SplashOverlay } from "../components/SplashOverlay";
import { isProfileComplete } from "../lib/profile";
import { useOpenRequestFromNotification } from "../lib/push";
import { useAuthGate } from "../lib/useAuthGate";

/** Replaces the red error screen with a friendly retry when a screen crashes. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <CrashScreen onRetry={() => void retry()} />
    </SafeAreaProvider>
  );
}

function useOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(
    () => NetInfo.addEventListener((state) => setOffline(state.isConnected === false || state.isInternetReachable === false)),
    []
  );
  return offline;
}

export default function RootLayout() {
  const { ready } = useAuthGate("client", isProfileComplete);
  useOpenRequestFromNotification();
  const offline = useOffline();

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
          <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
          <Stack.Screen name="index" options={{ animation: "none" }} />
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen name="new-request" options={{ animation: "slide_from_bottom" }} />
        </Stack>
        <OfflineBanner offline={offline} />
        <ToastHost />
        <SplashOverlay ready={ready} />
      </View>
    </SafeAreaProvider>
  );
}
