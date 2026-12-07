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
      ...(options.storage ? { storage: options.storage } : {})
    }
  });
}
