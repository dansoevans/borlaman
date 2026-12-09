import { createClient, type SupabaseClient, type SupportedStorage } from "@supabase/supabase-js";

export type { Session, User } from "@supabase/supabase-js";

export type BorlamanSupabaseClient = SupabaseClient;

export interface BorlamanClientOptions {
  /**
   * Where to keep the signed-in session. The mobile apps pass a SecureStore
   * adapter (see createChunkedSecureStorage); on the web the default is
   * localStorage.
   */
  storage?: SupportedStorage;
  /** Read a session from the URL after an email link (password reset). Web only. */
  detectSessionInUrl?: boolean;
  /**
   * Storage key for the session. Each app uses its own so the resident and
   * collector apps never read (or sign out) each other's session when they
   * share a keychain, as they do inside Expo Go.
   */
  storageKey?: string;
  /**
   * "pkce" for apps that sign in through a browser (Google): the redirect then
   * carries a one-time code instead of the tokens themselves.
   */
  flowType?: "pkce" | "implicit";
}

export function createBorlamanSupabaseClient(
  url: string,
  anonKey: string,
  options: BorlamanClientOptions = {}
) {
  const resolvedUrl = url || "http://127.0.0.1:54321";
  const resolvedAnonKey = anonKey || "anon-key-placeholder";

  return createClient(resolvedUrl, resolvedAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: options.detectSessionInUrl ?? false,
      ...(options.storage ? { storage: options.storage } : {}),
      ...(options.storageKey ? { storageKey: options.storageKey } : {}),
      ...(options.flowType ? { flowType: options.flowType } : {})
    }
  });
}
