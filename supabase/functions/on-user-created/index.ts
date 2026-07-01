import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const payload = await request.json().catch(() => null);

  return Response.json({
    ok: true,
    event: "on-user-created",
    userId: payload?.record?.id ?? null,
    message: "Welcome workflow placeholder. Wire this to Expo push and audit_log in Phase 4."
  });
});
