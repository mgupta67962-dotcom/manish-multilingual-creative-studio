import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FLOW_SYSTEM, toProviderMessages } from "@/lib/chat";

const FREE_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b:free", "google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free"];
const VISION_MODELS = ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "nvidia/nemotron-3.5-super-vl:free"];
const SYSTEM = "You are MANISH AI, a friendly expert assistant. Reply in the same language style the user writes in: Hindi (Devanagari), English, or Hinglish (Hindi in Roman script). Use the conversation history for follow-ups. Use concise markdown. When a photo is attached, answer using its visible contents and say when something cannot be determined from the image.";

const imageSchema = z.string().min(50).max(1_800_000).regex(/^data:image\/(?:jpeg|png|webp);base64,/, "Only JPEG, PNG or WebP data URLs are supported");
const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(12_000),
  image: imageSchema.optional(),
}).superRefine((message, ctx) => {
  if (message.role === "assistant" && message.image) ctx.addIssue({ code: "custom", message: "Assistant messages cannot contain images" });
});
const bodySchema = z.object({ messages: z.array(messageSchema).min(1).max(41), mode: z.enum(["chat", "flow"]).optional() });

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["OPENROUTER_API_KEY"];
        if (!key) return Response.json({ error: "Chat is not configured (missing OpenRouter key)." }, { status: 500 });
        let input: unknown;
        try { input = await request.json(); } catch { return Response.json({ error: "Invalid request body." }, { status: 400 }); }
        const parsed = bodySchema.safeParse(input);
        if (!parsed.success) return Response.json({ error: "Message or photo is invalid or too large." }, { status: 400 });
        const { messages, mode } = parsed.data;
        if (!messages.some((m) => m.role === "user" && (m.content.trim() || m.image))) return Response.json({ error: "No message" }, { status: 400 });
        const recent = messages.slice(-20);
        const hasImages = recent.some((m) => m.image);
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "MANISH AI" },
          body: JSON.stringify({
            models: hasImages ? VISION_MODELS : FREE_MODELS,
            messages: [{ role: "system", content: mode === "flow" ? FLOW_SYSTEM : SYSTEM }, ...toProviderMessages(recent)],
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = res.status === 429 ? "Free model rate limit reached. Please wait a minute and try again." : data?.error?.message || "Chat service error.";
          return Response.json({ error: msg }, { status: res.status });
        }
        const raw = data.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.map((part: { text?: string }) => part.text || "").join("") : "";
        if (!content) return Response.json({ error: "The model returned an empty reply. Try again." }, { status: 502 });
        return Response.json({ content, model: data.model });
      },
    },
  },
});
