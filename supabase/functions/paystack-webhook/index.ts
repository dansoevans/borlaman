import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.3";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

async function hmacSha512Hex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const paystackSecretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

  if (!supabaseUrl || !serviceRoleKey || !paystackSecretKey) {
    return Response.json({ error: "Webhook environment is not configured" }, { status: 500 });
  }

  const rawBody = await request.text();
  const expectedSignature = await hmacSha512Hex(paystackSecretKey, rawBody);
  const receivedSignature = request.headers.get("x-paystack-signature") ?? "";

  if (expectedSignature !== receivedSignature) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const adminSupabase = createClient(supabaseUrl, serviceRoleKey);

  if (event.event !== "charge.success") {
    return Response.json({ ok: true, ignored: event.event });
  }

  const reference = event.data?.reference;
  if (!reference) {
    return Response.json({ error: "Missing reference" }, { status: 400 });
  }

  const { data: transaction, error: transactionError } = await adminSupabase
    .from("transactions")
    .select("*")
    .eq("provider_reference", reference)
    .single();

  if (transactionError || !transaction) {
    return Response.json({ error: "Transaction not found" }, { status: 404 });
  }

  if (transaction.payment_status === "paid") {
    return Response.json({ ok: true, duplicate: true });
  }

  await adminSupabase
    .from("transactions")
    .update({
      payment_status: "paid",
      payment_method: event.data?.channel ?? null,
      provider_data: event.data
    })
    .eq("id", transaction.id);

  await adminSupabase
    .from("requests")
    .update({
      status: "completed",
      completed_at: new Date().toISOString()
    })
    .eq("id", transaction.request_id)
    .eq("status", "awaiting_payment");

  await adminSupabase.from("notifications").insert([
    {
      user_id: transaction.client_id,
      type: "payment",
      title: "Payment confirmed",
      body: "Your Borlaman pickup payment was confirmed.",
      data: { request_id: transaction.request_id, transaction_id: transaction.id }
    }
  ]);

  return Response.json({ ok: true });
});
