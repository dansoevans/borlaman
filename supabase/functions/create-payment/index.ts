import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.3";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

interface PaymentRequestBody {
  requestId?: string;
}

serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const paystackSecretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !paystackSecretKey) {
    return Response.json({ error: "Payment environment is not configured" }, { status: 500 });
  }

  const authHeader = request.headers.get("Authorization") ?? "";
  const authedSupabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } }
  });
  const adminSupabase = createClient(supabaseUrl, serviceRoleKey);
  const body = (await request.json().catch(() => ({}))) as PaymentRequestBody;

  if (!body.requestId) {
    return Response.json({ error: "requestId is required" }, { status: 400 });
  }

  const { data: userData, error: userError } = await authedSupabase.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!userData.user.email) {
    return Response.json({ error: "A verified email is required for Paystack checkout" }, { status: 409 });
  }

  const { data: pickupRequest, error: requestError } = await adminSupabase
    .from("requests")
    .select("*, businesses(commission_rate)")
    .eq("id", body.requestId)
    .single();

  if (requestError || !pickupRequest) {
    return Response.json({ error: "Request not found" }, { status: 404 });
  }

  if (pickupRequest.client_id !== userData.user.id) {
    return Response.json({ error: "Only the client can pay for this request" }, { status: 403 });
  }

  if (pickupRequest.status !== "awaiting_payment") {
    return Response.json({ error: "Request is not awaiting payment" }, { status: 409 });
  }

  const amount = Number(pickupRequest.final_price ?? 0);
  if (!amount || amount <= 0) {
    return Response.json({ error: "Request final price is not available" }, { status: 409 });
  }

  const commissionRate = Number(pickupRequest.businesses?.commission_rate ?? 10);
  const platformCommission = Number(((amount * commissionRate) / 100).toFixed(2));
  const businessShare = Number((amount - platformCommission).toFixed(2));
  const reference = `borlaman-${body.requestId.slice(0, 8)}-${Date.now()}`;

  const paystackResponse = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${paystackSecretKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email: userData.user.email,
      amount: Math.round(amount * 100),
      currency: pickupRequest.currency ?? "GHS",
      reference,
      metadata: {
        request_id: pickupRequest.id,
        client_id: pickupRequest.client_id,
        collector_id: pickupRequest.collector_id,
        business_id: pickupRequest.business_id
      }
    })
  });

  const paystackBody = await paystackResponse.json();
  if (!paystackResponse.ok || !paystackBody.status) {
    return Response.json({ error: paystackBody.message ?? "Paystack initialization failed" }, { status: 502 });
  }

  const { data: transaction, error: transactionError } = await adminSupabase
    .from("transactions")
    .insert({
      request_id: pickupRequest.id,
      business_id: pickupRequest.business_id,
      client_id: pickupRequest.client_id,
      collector_id: pickupRequest.collector_id,
      amount,
      platform_commission: platformCommission,
      business_share: businessShare,
      currency: pickupRequest.currency ?? "GHS",
      payment_status: "processing",
      provider_reference: reference,
      provider_data: paystackBody.data
    })
    .select("*")
    .single();

  if (transactionError) {
    return Response.json({ error: transactionError.message }, { status: 500 });
  }

  return Response.json({
    authorization_url: paystackBody.data.authorization_url,
    access_code: paystackBody.data.access_code,
    reference,
    transaction_id: transaction.id,
    amount,
    currency: pickupRequest.currency ?? "GHS"
  });
});
