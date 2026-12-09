import { getProfile, type Profile } from "@borlaman/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { supabase } from "./supabase";

export interface CollectorRow {
  id: string;
  business_id: string;
  is_verified: boolean | null;
  avg_rating: number | null;
  per_kg_rate: number | null;
  total_completed: number | null;
  total_earnings: number | null;
  status: "online" | "offline" | "on_job" | null;
}

export interface CollectorContext {
  userId: string | null;
  email: string;
  profile: Profile | null;
  collector: CollectorRow | null;
  isAdmin: boolean;
  loaded: boolean;
}

const empty: CollectorContext = { userId: null, email: "", profile: null, collector: null, isAdmin: false, loaded: false };

/** Loads who is signed in: their profile and, for collectors, their collector row. */
export async function loadCollectorContext(): Promise<CollectorContext> {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { ...empty, loaded: true };
  const [{ data: profile }, { data: collector }] = await Promise.all([
    getProfile(supabase, user.id),
    supabase
      .from("collectors")
      .select("id, business_id, is_verified, avg_rating, per_kg_rate, total_completed, total_earnings, status")
      .eq("user_id", user.id)
      .maybeSingle()
  ]);
  const typedProfile = (profile as Profile | null) ?? null;
  return {
    userId: user.id,
    email: user.email ?? "",
    profile: typedProfile,
    collector: (collector as CollectorRow | null) ?? null,
    isAdmin: typedProfile?.role === "business_admin" || typedProfile?.role === "super_admin",
    loaded: true
  };
}

/** Goes online (ready for jobs) or offline. "on_job" is left alone unless going offline. */
export async function setCollectorOnline(collectorId: string, online: boolean) {
  return supabase.from("collectors").update({ status: online ? "online" : "offline" }).eq("id", collectorId);
}

/** Reloads the context whenever the screen comes into focus. */
export function useCollectorContext() {
  const [context, setContext] = useState<CollectorContext>(empty);
  const reload = useCallback(async () => {
    const next = await loadCollectorContext();
    setContext(next);
    return next;
  }, []);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );
  return { ...context, reload };
}
