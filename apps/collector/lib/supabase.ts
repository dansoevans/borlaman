import { createBorlamanSupabaseClient } from "@borlaman/shared";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase = createBorlamanSupabaseClient(supabaseUrl, supabaseAnonKey);
