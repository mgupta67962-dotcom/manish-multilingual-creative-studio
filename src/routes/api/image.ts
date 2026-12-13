import { createFileRoute } from "@tanstack/react-router";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const IMAGE_MODEL = "openai/gpt-image-2.5-sunburst";
const CLOUDFLARE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const SIZES = ["1024x1024", "1536x1024", "1024x1536"];

export const Route = createFileRoute("/api/image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { prompt, size } = (await request.json()) as {
            prompt?: string;
            size?: string;
          };

          if (!prompt?.trim()) {
            return Response.json({ error: "Prompt is required." }, { status: 400 });
          }

          const cleanPrompt = prompt.trim();
          const selectedSize = SIZES.includes(size || "") ? size : "1024x1024";

          let lovableError = "Lovable image service unavailable.";
          const lovableKey = process.env["LOVABLE_API_KEY"];

          // 1. Primary: Lovable AI Gateway
          if (lovableKey) {
            try {
              const res = await fetch(`${GATEWAY}/images/generations`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${lovableKey}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  model: IMAGE_MODEL,
                  prompt: cleanPrompt,
                  size: selectedSize,
                  quality: "low",
                }),
              });

              const text = await res.text();

              if (res.ok) {
                const data = JSON.parse(text);
                const b64 = data.data?.[0]?.b64_json;

                if (b64) return Response.json({ b64 });
                lovableError = "Lovable did not return an image.";
              } else {
                let message = `Lovable image service error: HTTP ${res.status}`;
                try {
                  const data = JSON.parse(text);
                  message = data.error?.message || data.message || message;
                } catch {}
                lovableError = message;
              }
            } catch (error) {
              console.error("Lovable image error:", error);
              lovableError = "Lovable image service failed.";
            }
          } else {
            lovableError = "Lovable API key is missing.";
          }

          // 2. Fallback: Cloudflare FLUX
          const accountId = process.env["CLOUDFLARE_ACCOUNT_ID"];
          const apiToken = process.env["CLOUDFLARE_API_TOKEN"];

          if (!accountId || !apiToken) {
            return Response.json(
              { error: `${lovableError} Cloudflare credentials are also missing.` },
              { status: 503 },
            );
          }

          const res = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${CLOUDFLARE_MODEL}`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ prompt: cleanPrompt }),
            },
          );

          if (!res.ok) {
            const errorText = await res.text();
            let message = `Cloudflare image service error: HTTP ${res.status}`;
            try {
              const data = JSON.parse(errorText);
              message = data.errors?.[0]?.message || data.message || message;
            } catch {}

            return Response.json(
              { error: `Both image services failed. ${message}` },
              { status: 502 },
            );
          }

          const contentType = res.headers.get("content-type") || "";
          let b64 = "";

          if (contentType.includes("application/json")) {
            const data = (await res.json()) as {
              result?: { image?: string };
            };
            b64 = data.result?.image || "";
          } else {
            const bytes = new Uint8Array(await res.arrayBuffer());
            let binary = "";
            for (let i = 0; i < bytes.length; i++) {
              binary += String.fromCharCode(bytes[i] ?? 0);
            }
            b64 = btoa(binary);
          }

          b64 = b64.replace(/^data:image\/[^;]+;base64,/, "");

          if (!b64) {
            return Response.json(
              { error: "Cloudflare did not return an image." },
              { status: 502 },
            );
          }

          return Response.json({ b64 });
        } catch (error) {
          console.error("Image generation error:", error);
          return Response.json(
            { error: "Image generation failed. Please try again." },
            { status: 500 },
          );
        }
      },
    },
  },
});
