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

  // Only complete the pickup if Paystack charged exactly what we asked for.
  const expectedAmount = Math.round(Number(transaction.amount) * 100);
  const paidAmount = Number(event.data?.amount);
  const paidCurrency = String(event.data?.currency ?? "").toUpperCase();
  const expectedCurrency = String(transaction.currency ?? "GHS").toUpperCase();

  if (paidAmount !== expectedAmount || paidCurrency !== expectedCurrency) {
    await adminSupabase
      .from("transactions")
      .update({ payment_status: "failed", provider_data: event.data })
      .eq("id", transaction.id);

    // 200 so Paystack stops retrying; the mismatch is kept on the transaction.
    return Response.json({ ok: false, error: "Amount or currency mismatch" });
  }

  const { error: paidError } = await adminSupabase
    .from("transactions")
    .update({
      payment_status: "paid",
      payment_method: event.data?.channel ?? null,
      provider_data: event.data
    })
    .eq("id", transaction.id);

  if (paidError) {
    return Response.json({ error: paidError.message }, { status: 500 });
  }

  // The notify_request_events trigger tells the resident and the collector.
  const { error: requestUpdateError } = await adminSupabase
    .from("requests")
    .update({
      status: "completed",
      completed_at: new Date().toISOString()
    })
    .eq("id", transaction.request_id)
    .eq("status", "awaiting_payment");

  if (requestUpdateError) {
    return Response.json({ error: requestUpdateError.message }, { status: 500 });
  }

  return Response.json({ ok: true });
});
