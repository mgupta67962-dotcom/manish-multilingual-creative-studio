import { createFileRoute } from "@tanstack/react-router";
import { OR, orError, videoKey } from "@/lib/openrouter-video.server";

export const Route = createFileRoute("/api/video/$id/content")({
  server: { handlers: { GET: async ({ params }) => {
    const key = videoKey();
    if (!key || !/^[\w-]+$/.test(params.id)) return Response.json({ error: "Bad request" }, { status: 400 });
    const res = await fetch(`${OR}/videos/${params.id}/content`, { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) return orError(res);
    return new Response(res.body, { headers: { "content-type": res.headers.get("content-type") || "video/mp4" } });
  } } },
});
