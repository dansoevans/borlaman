import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { isProfileComplete } from "../lib/profile";
import { useOpenRequestFromNotification } from "../lib/push";
import { useAuthGate } from "../lib/useAuthGate";

export default function RootLayout() {
  useAuthGate("client", isProfileComplete);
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
