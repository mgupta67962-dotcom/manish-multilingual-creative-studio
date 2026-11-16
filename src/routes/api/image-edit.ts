import { createFileRoute } from "@tanstack/react-router";
import { GATEWAY, IMAGE_MODEL, gatewayFail } from "@/lib/gateway.server";

export const Route = createFileRoute("/api/image-edit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const form = await request.formData();
        const image = form.get("image");
        const prompt = form.get("prompt");
        if (!(image instanceof File) || typeof prompt !== "string" || !prompt.trim())
          return Response.json({ error: "Image and instruction are required" }, { status: 400 });
        if (image.size > 15_000_000) return Response.json({ error: "Image too large (max 15 MB)" }, { status: 400 });
        const fd = new FormData();
        fd.set("model", IMAGE_MODEL);
        fd.set("prompt", prompt);
        fd.set("quality", "medium");
        if (form.get("transparent")) fd.set("background", "transparent");
        fd.set("image", image, image.name || "input.png");
        const res = await fetch(`${GATEWAY}/images/edits`, {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}` },
          body: fd,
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
