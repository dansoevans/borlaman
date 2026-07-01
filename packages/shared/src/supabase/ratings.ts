import type { SupabaseClient } from "@supabase/supabase-js";
import { submitRatingSchema, type SubmitRatingInput } from "../schemas/rating";

export function submitRating(supabase: SupabaseClient, input: SubmitRatingInput) {
  const parsed = submitRatingSchema.parse(input);

  return supabase
    .from("ratings")
    .insert(parsed)
    .select("*")
    .single();
}

export function getCollectorRatings(supabase: SupabaseClient, collectorId: string, page = 0, pageSize = 20) {
  const from = page * pageSize;
  const to = from + pageSize - 1;

  return supabase
    .from("ratings")
    .select("*")
    .eq("to_collector_id", collectorId)
    .order("created_at", { ascending: false })
    .range(from, to);
}
