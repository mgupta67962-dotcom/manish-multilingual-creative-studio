import { createFileRoute } from "@tanstack/react-router";

const FREE_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b:free", "google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free"];
const SYSTEM = "You are MANISH AI, a friendly expert assistant. Reply in the same language style the user writes in: Hindi (Devanagari), English, or Hinglish (Hindi in Roman script). Use the conversation history for follow-ups. Use concise markdown.";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["OPENROUTER_API_KEY"];
        if (!key) return Response.json({ error: "Chat is not configured (missing OpenRouter key)." }, { status: 500 });
        const { messages } = (await request.json()) as { messages: { role: string; content: string }[] };
        if (!Array.isArray(messages) || !messages.length) return Response.json({ error: "No message" }, { status: 400 });
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "MANISH AI" },
          body: JSON.stringify({ models: FREE_MODELS, messages: [{ role: "system", content: SYSTEM }, ...messages.slice(-20)] }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = res.status === 429 ? "Free model rate limit reached. Please wait a minute and try again." : data?.error?.message || "Chat service error.";
          return Response.json({ error: msg }, { status: res.status });
        }
        const content = data.choices?.[0]?.message?.content;
        if (!content) return Response.json({ error: "The model returned an empty reply. Try again." }, { status: 502 });
        return Response.json({ content, model: data.model });
      },
    },
  },
});
