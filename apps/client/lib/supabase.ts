import { createBorlamanSupabaseClient, createChunkedSecureStorage } from "@borlaman/shared";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Keep the session in the device keychain so people stay signed in after the
// app is closed.
export const supabase = createBorlamanSupabaseClient(
  supabaseUrl,
  supabaseAnonKey,
  Platform.OS === "web"
    ? { storageKey: "borlaman-client-auth", flowType: "pkce" }
    : { storage: createChunkedSecureStorage(SecureStore), storageKey: "borlaman-client-auth", flowType: "pkce" }
);

// Refresh tokens only while the app is in the foreground (Supabase's recommended
// React Native setup).
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
