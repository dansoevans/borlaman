import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const body = await request.json();

  if (!body.to || !body.title || !body.body) {
    return Response.json({ error: "to, title, and body are required" }, { status: 400 });
  }

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      to: body.to,
      title: body.title,
      body: body.body,
      data: body.data ?? {}
    })
  });

  const result = await response.json();

  return Response.json({ ok: response.ok, result }, { status: response.status });
});
