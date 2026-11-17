import { createFileRoute } from "@tanstack/react-router";
import { CURATED } from "@/lib/video-models";
import { OR, orError, videoKey } from "@/lib/openrouter-video.server";

export const Route = createFileRoute("/api/video/")({
  server: { handlers: { POST: async ({ request }) => {
    const key = videoKey();
    if (!key) return Response.json({ error: "Video generation is not configured (missing OpenRouter key)." }, { status: 500 });
    const b = await request.json() as { model: string; prompt: string; duration: number; resolution: string; aspect_ratio: string; image?: string };
    if (!CURATED.some((c) => c.id === b.model)) return Response.json({ error: "Unsupported model." }, { status: 400 });
    if (!b.prompt?.trim()) return Response.json({ error: "Please describe the video." }, { status: 400 });
    if (b.image && !/^data:image\/(png|jpeg|webp);base64,/.test(b.image)) return Response.json({ error: "Invalid image." }, { status: 400 });
    const body: Record<string, unknown> = { model: b.model, prompt: b.prompt.trim().slice(0, 4000), duration: b.duration, resolution: b.resolution, aspect_ratio: b.aspect_ratio };
    if (b.image) body['frame_images'] = [{ type: "image_url", image_url: { url: b.image }, frame_type: "first_frame" }];
    const res = await fetch(`${OR}/videos`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "MANISH AI" }, body: JSON.stringify(body) });
    if (!res.ok) return orError(res);
    const j = await res.json();
    return Response.json({ id: j.id, status: j.status });
  } } },
});
