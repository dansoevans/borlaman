import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

interface LocationPoint {
  lat: number;
  lng: number;
}

function isLocation(value: unknown): value is LocationPoint {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LocationPoint>;
  return typeof candidate.lat === "number" && typeof candidate.lng === "number";
}

serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
  if (!apiKey) {
    return Response.json({ error: "GOOGLE_DIRECTIONS_API_KEY is not configured" }, { status: 500 });
  }

  const body = await request.json().catch(() => null);
  if (!isLocation(body?.origin) || !isLocation(body?.destination)) {
    return Response.json({ error: "origin and destination must include lat and lng" }, { status: 400 });
  }

  const params = new URLSearchParams({
    origin: `${body.origin.lat},${body.origin.lng}`,
    destination: `${body.destination.lat},${body.destination.lng}`,
    mode: "driving",
    key: apiKey
  });

  const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`);
  const directions = await response.json();

  if (!response.ok || directions.status !== "OK") {
    return Response.json(
      {
        error: "Directions request failed",
        status: directions.status,
        message: directions.error_message
      },
      { status: 502 }
    );
  }

  const route = directions.routes?.[0];
  const leg = route?.legs?.[0];

  return Response.json({
    polyline: route?.overview_polyline?.points ?? "",
    distanceMeters: leg?.distance?.value ?? 0,
    durationSeconds: leg?.duration?.value ?? 0,
    etaText: leg?.duration?.text ?? null
  });
});
