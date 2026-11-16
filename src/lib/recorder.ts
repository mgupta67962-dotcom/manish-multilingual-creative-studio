export function pickMime() {
  const c = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return c.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) || "video/webm";
}
export function startRecording(stream: MediaStream) {
  const mimeType = pickMime();
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(250);
  return () => new Promise<Blob>((res) => { rec.onstop = () => res(new Blob(chunks, { type: mimeType.split(";")[0] ?? "video/webm" })); rec.stop(); });
}
export const ext = (b: Blob) => (b.type.includes("mp4") ? "mp4" : "webm");
export const ASPECTS = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [1080, 1080] } as const;
export function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, W: number, H: number, zoom = 1, ox = 0, oy = 0) {
  const s = Math.max(W / sw, H / sh) * zoom;
  const w = sw * s, h = sh * s;
  ctx.drawImage(src, (W - w) / 2 + ox * W, (H - h) / 2 + oy * H, w, h);
}
