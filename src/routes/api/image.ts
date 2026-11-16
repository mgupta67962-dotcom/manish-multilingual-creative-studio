import { createFileRoute } from "@tanstack/react-router";
import { GATEWAY, IMAGE_MODEL, gatewayFail } from "@/lib/gateway.server";

const SIZES = ["1024x1024", "1536x1024", "1024x1536"];
export const Route = createFileRoute("/api/image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { prompt, size } = (await request.json()) as { prompt: string; size: string };
        if (!prompt?.trim()) return Response.json({ error: "Prompt is required" }, { status: 400 });
        const res = await fetch(`${GATEWAY}/images/generations`, {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: IMAGE_MODEL, prompt, size: SIZES.includes(size) ? size : "1024x1024", quality: "low" }),
        });
        const text = await res.text();
        if (!res.ok) return gatewayFail(res.status, text);
        const b64 = JSON.parse(text).data?.[0]?.b64_json;
        if (!b64) return Response.json({ error: "No image was returned (the request may have been refused)." }, { status: 502 });
        return Response.json({ b64 });
      },
    },
  },
});
