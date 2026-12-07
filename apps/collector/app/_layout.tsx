import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useOpenRequestFromNotification } from "../lib/push";
import { isProfileComplete } from "../lib/profile";
import { useAuthGate } from "../lib/useAuthGate";

export default function RootLayout() {
  useAuthGate("collector", isProfileComplete);
  useOpenRequestFromNotification();

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </SafeAreaProvider>
  );
}
