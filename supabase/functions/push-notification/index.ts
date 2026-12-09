import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

// Server-only helper for sending an ad-hoc Expo push (e.g. from an admin job).
// Request status pushes are sent by the database (send_push_for_notification),
// so the apps never call this. It requires the service role key so it cannot be
// used to message arbitrary devices.
serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = request.headers.get("Authorization") ?? "";

  if (!serviceRoleKey || authHeader !== `Bearer ${serviceRoleKey}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  if (!body?.to || !body?.title || !body?.body) {
    return Response.json({ error: "to, title, and body are required" }, { status: 400 });
  }

  const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {})
    },
    body: JSON.stringify({
      to: body.to,
      title: body.title,
      body: body.body,
      sound: "default",
      channelId: "default",
      data: body.data ?? {}
    })
  });

  const result = await response.json();

  return Response.json({ ok: response.ok, result }, { status: response.status });
});
