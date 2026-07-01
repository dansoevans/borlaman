import type { AuthChangeEvent, Session, SupabaseClient } from "@supabase/supabase-js";
import { userRoleSchema, type ProfileUpdateInput } from "../schemas/profile";
import type { UserRole } from "../types/domain";

export interface SignUpInput {
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  businessId?: string;
}

export async function signUp(supabase: SupabaseClient, input: SignUpInput) {
  const role = userRoleSchema.parse(input.role);

  return supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        role,
        full_name: input.fullName,
        business_id: input.businessId
      }
    }
  });
}

export function signIn(supabase: SupabaseClient, email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export function signInWithPhone(supabase: SupabaseClient, phone: string) {
  return supabase.auth.signInWithOtp({ phone });
}

export function verifyPhoneOtp(supabase: SupabaseClient, phone: string, token: string) {
  return supabase.auth.verifyOtp({ phone, token, type: "sms" });
}

export function signInWithGoogle(supabase: SupabaseClient, redirectTo?: string) {
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: redirectTo ? { redirectTo } : {}
  });
}

export function signInWithApple(supabase: SupabaseClient, redirectTo?: string) {
  return supabase.auth.signInWithOAuth({
    provider: "apple",
    options: redirectTo ? { redirectTo } : {}
  });
}

export function resetPassword(supabase: SupabaseClient, email: string, redirectTo?: string) {
  return supabase.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : {});
}

export function signOut(supabase: SupabaseClient) {
  return supabase.auth.signOut();
}

export function onAuthStateChange(
  supabase: SupabaseClient,
  callback: (event: AuthChangeEvent, session: Session | null) => void
) {
  return supabase.auth.onAuthStateChange(callback);
}

export async function updateAuthMetadata(supabase: SupabaseClient, data: ProfileUpdateInput) {
  return supabase.auth.updateUser({ data });
}
