import { createFileRoute } from "@tanstack/react-router";
import { OR, orError, videoKey } from "@/lib/openrouter-video.server";

export const Route = createFileRoute("/api/video/$id")({
  server: { handlers: { GET: async ({ params }) => {
    const key = videoKey();
    if (!key || !/^[\w-]+$/.test(params.id)) return Response.json({ error: "Bad request" }, { status: 400 });
    const res = await fetch(`${OR}/videos/${params.id}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) return orError(res);
    const j = await res.json();
    return Response.json({ status: j.status, error: j.error, cost: j.usage?.cost ?? null, outputs: (j.unsigned_urls ?? []).length });
  } } },
});
