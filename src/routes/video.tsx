import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Film, Save, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chips, PageTitle, Spinner, UploadBox } from "@/components/Shell";
import { ASPECTS, drawCover, ext, startRecording } from "@/lib/recorder";
import { loadImage } from "@/lib/image-utils";
import { download, saveCreation } from "@/lib/gallery";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/video")({
  head: () => pageHead("Video Studio", "Turn photos into smooth motion videos and create animated text clips."),
  component: VideoStudio,
});

const EFFECTS = ["Zoom In", "Zoom Out", "Ken Burns", "Pan Left", "Pan Right", "Pan Up", "Pan Down", "Parallax", "Pulse"] as const;
type Effect = (typeof EFFECTS)[number];
const ease = (t: number) => t * t * (3 - 2 * t);

function motion(e: Effect, t: number) {
  const k = ease(t);
  switch (e) {
    case "Zoom In": return { z: 1 + 0.35 * k, x: 0, y: 0 };
    case "Zoom Out": return { z: 1.35 - 0.35 * k, x: 0, y: 0 };
    case "Ken Burns": return { z: 1.1 + 0.25 * k, x: -0.06 + 0.12 * k, y: 0.04 - 0.08 * k };
    case "Pan Left": return { z: 1.3, x: 0.1 - 0.2 * k, y: 0 };
    case "Pan Right": return { z: 1.3, x: -0.1 + 0.2 * k, y: 0 };
    case "Pan Up": return { z: 1.3, x: 0, y: 0.1 - 0.2 * k };
    case "Pan Down": return { z: 1.3, x: 0, y: -0.1 + 0.2 * k };
    case "Parallax": return { z: 1.2 + 0.1 * k, x: 0.08 * Math.sin(t * Math.PI * 2), y: 0.03 * Math.cos(t * Math.PI * 2) };
    case "Pulse": return { z: 1.08 + 0.06 * Math.sin(t * Math.PI * 4), x: 0, y: 0 };
  }
}

async function render(W: number, H: number, seconds: number, draw: (ctx: CanvasRenderingContext2D, t: number) => void) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d")!; ctx.imageSmoothingQuality = "high";
  draw(ctx, 0);
  const stop = startRecording(c.captureStream(60));
  const t0 = performance.now();
  await new Promise<void>((done) => {
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      draw(ctx, t);
      t < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
  });
  return stop();
}

function VideoStudio() {
  const [tab, setTab] = useState("Image to Video");
  return (
    <div>
      <PageTitle title="Video Studio" sub="Bring photos to life, or create text animation clips." />
      <Chips label="Mode" options={["Image to Video", "Text to Video (AI)", "Text Animation"]} value={tab} onChange={setTab} />
      <div className="mt-5">
        {tab === "Image to Video" && <ImageToVideo />}
        {tab === "Text to Video (AI)" && <TextToVideo />}
        {tab === "Text Animation" && <TextAnim />}
      </div>
    </div>
  );
}

function Result({ blob, title, busy, error }: { blob: Blob | null; title: string; busy: string; error?: string }) {
  return (
    <div className="rounded-2xl glass p-4">
      {busy && <Spinner label={busy} />}
      {error && <p className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
      {!busy && !blob && !error && <p className="py-16 text-center text-sm text-muted-foreground">Your video will appear here</p>}
      {blob && !busy && (
        <div className="space-y-3">
          <video src={URL.createObjectURL(blob)} controls autoPlay loop playsInline className="w-full rounded-xl" />
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => download(blob, `manish-ai-video.${ext(blob)}`)}><Download /> Download</Button>
            <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "video", title, blob }); toast.success("Saved"); }}><Save /> Save</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ImageToVideo() {
  const [file, setFile] = useState<File | null>(null);
  const [effect, setEffect] = useState<Effect>("Ken Burns");
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("16:9");
  const [dur, setDur] = useState(5);
  const [busy, setBusy] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);

  async function go() {
    if (!file) return;
    setBusy(`Rendering ${dur}s video…`); setBlob(null);
    const img = await loadImage(URL.createObjectURL(file));
    const [W, H] = ASPECTS[aspect];
    setBlob(await render(W, H, dur, (ctx, t) => {
      const m = motion(effect, t);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      drawCover(ctx, img, img.width, img.height, W, H, m.z, m.x, m.y);
    }));
    setBusy("");
  }
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4 rounded-2xl glass p-5">
        {file ? <img src={URL.createObjectURL(file)} alt="Source" className="max-h-48 w-full rounded-xl object-contain" /> : <UploadBox onFile={setFile} />}
        {file && <Button variant="ghost" size="sm" onClick={() => setFile(null)}>Change photo</Button>}
        <Chips label="Motion" options={[...EFFECTS]} value={effect} onChange={(v) => setEffect(v as Effect)} />
        <Chips label="Aspect ratio" options={Object.keys(ASPECTS)} value={aspect} onChange={(v) => setAspect(v as keyof typeof ASPECTS)} />
        <label className="block text-sm">Duration: {dur}s<input type="range" min={2} max={15} value={dur} onChange={(e) => setDur(+e.target.value)} className="w-full accent-primary" /></label>
        <Button variant="hero" className="w-full" disabled={!file || !!busy} onClick={go}><Film /> Create video</Button>
        <p className="text-xs text-muted-foreground">Free, made in your browser. This adds camera motion to your photo. It is not AI-generated video.</p>
      </div>
      <Result blob={blob} title={`${effect} video`} busy={busy} />
    </div>
  );
}

function TextToVideo() {
  return (
    <div className="rounded-2xl glass p-6">
      <h2 className="text-lg font-semibold">AI text-to-video is currently unavailable</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Real text-to-video (for example "a golden retriever running in a green park") needs a paid AI video model. No free provider can generate genuine, prompt-accurate video scenes. MANISH AI will not show fake or unrelated clips, so this tool stays off until paid video generation is approved.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">Free alternative: create an image in the Image Generator, then animate it in Image to Video.</p>
    </div>
  );
}

function TextAnim() {
  const [text, setText] = useState("MANISH AI");
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("9:16");
  const [busy, setBusy] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  async function go() {
    setBusy("Rendering…"); setBlob(null);
    const [W, H] = ASPECTS[aspect];
    setBlob(await render(W, H, 4, (ctx, t) => {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, `hsl(${270 + 40 * t} 70% 18%)`); g.addColorStop(1, `hsl(${220 + 30 * t} 80% 22%)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const k = ease(Math.min(1, t * 2));
      ctx.globalAlpha = k; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.round(W / 9)}px Sora, sans-serif`;
      ctx.fillText(text, W / 2, H / 2 + (1 - k) * 60); ctx.globalAlpha = 1;
    }));
    setBusy("");
  }
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4 rounded-2xl glass p-5">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Your text" />
        <Chips label="Aspect ratio" options={Object.keys(ASPECTS)} value={aspect} onChange={(v) => setAspect(v as keyof typeof ASPECTS)} />
        <Button variant="hero" className="w-full" disabled={!text || !!busy} onClick={go}><Type /> Create text animation</Button>
        <p className="text-xs text-muted-foreground">A simple animated title clip. It is not AI video.</p>
      </div>
      <Result blob={blob} title={`Text: ${text}`} busy={busy} />
    </div>
  );
}
