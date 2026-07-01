import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type BorlamanSupabaseClient = SupabaseClient;

export function createBorlamanSupabaseClient(url: string, anonKey: string) {
  const resolvedUrl = url || "http://127.0.0.1:54321";
  const resolvedAnonKey = anonKey || "anon-key-placeholder";

  return createClient(resolvedUrl, resolvedAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false
    }
  });
}
