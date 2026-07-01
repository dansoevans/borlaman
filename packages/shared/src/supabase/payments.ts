import type { SupabaseClient } from "@supabase/supabase-js";
import { createPaymentSchema, type CreatePaymentInput } from "../schemas/payment";

export async function createPayment(
  supabase: SupabaseClient,
  input: CreatePaymentInput,
  edgeFunctionUrl: string
) {
  const parsed = createPaymentSchema.parse(input);
  const { data } = await supabase.auth.getSession();

  const response = await fetch(edgeFunctionUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {})
    },
    body: JSON.stringify(parsed)
  });

  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error ?? "Payment initialization failed");
  }

  return body as {
    authorization_url: string;
    access_code: string;
    reference: string;
    transaction_id: string;
    amount: number;
    currency: string;
  };
}

export function getTransactionsForRequest(supabase: SupabaseClient, requestId: string) {
  return supabase
    .from("transactions")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });
}
