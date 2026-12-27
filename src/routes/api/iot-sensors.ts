import { createFileRoute } from "@tanstack/react-router";

const IOT_API_URL =
  process.env.IOT_API_URL ?? "https://landslide-iot-backend.onrender.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

// Server-side proxy for the IoT sensor backend.
// The upstream backend does not send CORS headers, so the browser cannot read
// its response directly. We fetch it here (server-to-server, no CORS) and
// re-serve it same-origin to the frontend.
export const Route = createFileRoute("/api/iot-sensors")({
  server: {
    handlers: {
      OPTIONS: async () =>
        new Response(null, { status: 204, headers: corsHeaders }),

      GET: async () => {
        try {
          const upstream = await fetch(`${IOT_API_URL}/sensor-data`, {
            headers: { Accept: "application/json" },
          });

          if (!upstream.ok) {
            return new Response(
              JSON.stringify({ error: `Upstream ${upstream.status}` }),
              {
                status: 502,
                headers: { "Content-Type": "application/json", ...corsHeaders },
              },
            );
          }

          const body = await upstream.text();
          return new Response(body, {
            status: 200,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        } catch (err) {
          return new Response(
            JSON.stringify({ error: "Failed to reach IoT backend" }),
            {
              status: 502,
              headers: { "Content-Type": "application/json", ...corsHeaders },
            },
          );
        }
      },
    },
  },
});
