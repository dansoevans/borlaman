import { createBorlamanSupabaseClient } from "@borlaman/shared";

/** One Supabase client for the whole admin site; the session lives in localStorage. */
export const supabase = createBorlamanSupabaseClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  { detectSessionInUrl: true }
);
