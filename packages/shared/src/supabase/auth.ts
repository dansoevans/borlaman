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

export interface AcceptInviteInput {
  email: string;
  code: string;
  password: string;
  fullName?: string;
}

export interface AcceptInviteResult {
  role: "collector" | "business_admin";
  businessName: string;
}

/**
 * Redeems an admin's invite: the accept-invite Edge Function creates a
 * confirmed email/password account with the invited role, then this signs in.
 * Throws an Error whose message is ready to show to the person.
 */
export async function acceptInvite(supabase: SupabaseClient, input: AcceptInviteInput, signInAfter = true): Promise<AcceptInviteResult> {
  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.functions.invoke("accept-invite", {
    body: { email, code: input.code.trim().toUpperCase(), password: input.password, fullName: input.fullName?.trim() ?? "" }
  });

  if (error) {
    let message = "Could not set up your account. Try again.";
    const response = (error as { context?: unknown }).context;
    if (response instanceof Response) {
      const body = await response.json().catch(() => null);
      if (body && typeof body.error === "string") message = body.error;
    }
    throw new Error(message);
  }

  if (signInAfter) {
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: input.password });
    if (signInError) throw new Error("Your account is ready, but signing in failed. Sign in with your email and password.");
  }

  return { role: data.role, businessName: data.businessName };
}

/**
 * Turns what a person types into an E.164 number. Local numbers ("024 123 4567")
 * get the default country code; returns null if it can't be a phone number.
 */
export function normalizePhone(input: string, defaultDialCode = "+233"): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  let e164: string;
  if (trimmed.startsWith("+")) e164 = `+${digits}`;
  else if (trimmed.startsWith("00")) e164 = `+${digits.slice(2)}`;
  else e164 = `${defaultDialCode}${digits.replace(/^0/, "")}`;

  return /^\+[1-9]\d{9,14}$/.test(e164) ? e164 : null;
}

/**
 * Sends an SMS code. Works for both sign-in and sign-up: a number that has no
 * account yet gets one (with the given role) once the code is verified.
 */
export function signInWithPhone(
  supabase: SupabaseClient,
  phone: string,
  options: { role?: UserRole } = {}
) {
  return supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: true, data: { role: userRoleSchema.parse(options.role ?? "client") } }
  });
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

/**
 * Signs out this device only. Supabase's default ("global") would also end the
 * account's sessions on every other phone, so opening the wrong app or tapping
 * Sign out here would log a collector out of the app they work in.
 */
export function signOut(supabase: SupabaseClient, scope: "local" | "global" = "local") {
  return supabase.auth.signOut({ scope });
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
