"use client";

import { signOut as supabaseSignOut, type Session } from "@borlaman/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "./supabase";

export interface Business {
  id: string;
  name: string;
  slug: string;
  contact_email: string | null;
  contact_phone: string | null;
  commission_rate: number | null;
  currency: string | null;
  service_areas: string[] | null;
  pricing_config: Record<string, number | string | null> | null;
  slot_capacity: number;
}

export interface AdminProfile {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: string;
  business_id: string | null;
}

export type AdminState =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "forbidden"; reason: string }
  | { status: "ready"; session: Session; profile: AdminProfile; business: Business };

interface AdminContextValue {
  state: AdminState;
  reloadBusiness: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

const businessColumns =
  "id, name, slug, contact_email, contact_phone, commission_rate, currency, service_areas, pricing_config, slot_capacity";

async function loadAdmin(session: Session): Promise<AdminState> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, business_id, is_active")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error || !profile) return { status: "forbidden", reason: "We couldn't load your profile. Try signing in again." };

  const typed = profile as AdminProfile & { is_active: boolean | null };
  if (typed.is_active === false) {
    return { status: "forbidden", reason: "This admin account has been suspended. Ask another admin of your business to reactivate it." };
  }
  if (typed.role !== "business_admin" && typed.role !== "super_admin") {
    return {
      status: "forbidden",
      reason: "This account isn't a business admin. Residents and collectors use the Borlaman mobile apps."
    };
  }

  // Super admins without a business of their own manage the first active one.
  const query = supabase.from("businesses").select(businessColumns);
  const { data: business } = typed.business_id
    ? await query.eq("id", typed.business_id).maybeSingle()
    : await query.eq("is_active", true).order("created_at").limit(1).maybeSingle();

  if (!business) return { status: "forbidden", reason: "Your account isn't linked to a business yet." };
  return { status: "ready", session, profile: typed, business: business as Business };
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    const apply = async (session: Session | null) => {
      const next = session ? await loadAdmin(session) : ({ status: "signed_out" } as const);
      if (active) setState(next);
    };

    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Token refreshes don't change who is signed in.
      if (event === "TOKEN_REFRESHED") return;
      // Run outside the auth callback so Supabase calls inside don't deadlock.
      setTimeout(() => void apply(session), 0);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const reloadBusiness = useCallback(async () => {
    if (state.status !== "ready") return;
    const { data } = await supabase.from("businesses").select(businessColumns).eq("id", state.business.id).maybeSingle();
    if (data) setState({ ...state, business: data as Business });
  }, [state]);

  const signOut = useCallback(async () => {
    await supabaseSignOut(supabase);
    setState({ status: "signed_out" });
  }, []);

  const value = useMemo(() => ({ state, reloadBusiness, signOut }), [state, reloadBusiness, signOut]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin must be used inside AdminProvider");
  return value;
}

/** For pages inside the console, where the layout guarantees a signed-in admin. */
export function useReadyAdmin() {
  const { state, reloadBusiness, signOut } = useAdmin();
  if (state.status !== "ready") throw new Error("useReadyAdmin used outside the console");
  return { ...state, reloadBusiness, signOut };
}
