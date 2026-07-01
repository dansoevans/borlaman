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
  const parsed = profileUpdateSchema.parse(data);

  return supabase
    .from("profiles")
    .update({ ...parsed, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("*")
    .single();
}

export async function uploadAvatar(
  supabase: SupabaseClient,
  userId: string,
  file: Blob | ArrayBuffer,
  contentType = "image/jpeg"
) {
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const upload = await supabase.storage.from("avatars").upload(path, file, {
    upsert: true,
    contentType
  });

  if (upload.error) return upload;

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  await updateProfile(supabase, userId, { avatar_url: data.publicUrl });

  return { data: { path, publicUrl: data.publicUrl }, error: null };
}
