import type { SupabaseClient } from "@supabase/supabase-js";
import { profileUpdateSchema, type ProfileUpdateInput } from "../schemas/profile";

export async function getProfile(supabase: SupabaseClient, userId: string) {
  return supabase.from("profiles").select("*").eq("id", userId).single();
}

export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  data: ProfileUpdateInput
) {
  const parsed = profileUpdateSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join(".") || "profile";
    return { data: null, error: new Error(`Check ${field.replace("_", " ")}: ${issue?.message ?? "invalid value"}`) };
  }

  return supabase
    .from("profiles")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("*")
    .single();
}

/** Stores (or clears, with null) the Expo push token for this device's user. */
export function savePushToken(supabase: SupabaseClient, userId: string, token: string | null) {
  return supabase.from("profiles").update({ push_token: token }).eq("id", userId);
}

export async function uploadAvatar(
  supabase: SupabaseClient,
  userId: string,
  file: Blob | ArrayBuffer,
  contentType = "image/jpeg"
) {
  const extension = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar-${Date.now()}.${extension}`;
  const upload = await supabase.storage.from("avatars").upload(path, file, {
    upsert: true,
    contentType
  });

  if (upload.error) return upload;

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const saved = await updateProfile(supabase, userId, { avatar_url: data.publicUrl });
  if (saved.error) return { data: null, error: saved.error };

  return { data: { path, publicUrl: data.publicUrl }, error: null };
}
