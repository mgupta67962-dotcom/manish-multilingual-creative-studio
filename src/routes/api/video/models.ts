import { createFileRoute } from "@tanstack/react-router";
import { CURATED } from "@/lib/video-models";
import { OR } from "@/lib/openrouter-video.server";

export const Route = createFileRoute("/api/video/models")({
  server: { handlers: { GET: async () => {
    const res = await fetch(`${OR}/videos/models`);
    if (!res.ok) return Response.json({ error: "Could not load video models from OpenRouter." }, { status: 502 });
    const live = ((await res.json()).data ?? []) as any[];
    const models = CURATED.map((c) => {
      const m = live.find((x) => x.id === c.id);
      if (!m) return { id: c.id, name: c.label, available: false };
      return { id: m.id, name: c.label, available: true, durations: (m.supported_durations ?? []).filter((d: number) => d > 0 && d <= 15),
        resolutions: m.supported_resolutions ?? [], aspects: m.supported_aspect_ratios ?? [],
        firstFrame: (m.supported_frame_images ?? []).includes("first_frame"), pricing: m.pricing_skus ?? {} };
    });
    return Response.json({ models });
  } } },
});
