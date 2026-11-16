import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, Plus, Save, Scissors, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chips, PageTitle, Spinner } from "@/components/Shell";
import { ASPECTS, drawCover, ext, startRecording } from "@/lib/recorder";
import { download, saveCreation } from "@/lib/gallery";
import { cn, pageHead } from "@/lib/utils";

export const Route = createFileRoute("/editor")({
  head: () => pageHead("Video Editor", "Trim, split, merge, speed up, filter, caption and export videos in your browser."),
  component: VideoEditor,
});

type Clip = { id: string; url: string; name: string; duration: number; start: number; end: number; speed: number };
const FILTERS = { None: "none", Vivid: "saturate(1.5) contrast(1.1)", Mono: "grayscale(1)", Warm: "sepia(0.35) saturate(1.2)", Cool: "hue-rotate(15deg) saturate(1.1) brightness(1.05)", Fade: "contrast(0.85) brightness(1.1)" } as const;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function VideoEditor() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<keyof typeof FILTERS>("None");
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("16:9");
  const [caption, setCaption] = useState("");
  const [volume, setVolume] = useState(100);
  const [transition, setTransition] = useState("Fade");
  const [busy, setBusy] = useState("");
  const [out, setOut] = useState<Blob | null>(null);
  const preview = useRef<HTMLVideoElement>(null);
  const clip = clips.find((c) => c.id === sel);
  const upd = (id: string, p: Partial<Clip>) => setClips((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  function addFiles(files: FileList) {
    [...files].forEach((f) => {
      const url = URL.createObjectURL(f);
      const v = document.createElement("video");
      v.preload = "metadata"; v.src = url;
      v.onloadedmetadata = () => {
        const c = { id: crypto.randomUUID(), url, name: f.name, duration: v.duration, start: 0, end: v.duration, speed: 1 };
        setClips((cs) => [...cs, c]); setSel(c.id);
      };
    });
  }
  function split() {
    if (!clip || !preview.current) return;
    const t = preview.current.currentTime;
    if (t <= clip.start + 0.2 || t >= clip.end - 0.2) { toast.error("Move the playhead inside the trimmed part first"); return; }
    const b = { ...clip, id: crypto.randomUUID(), start: t };
    setClips((cs) => cs.flatMap((c) => (c.id === clip.id ? [{ ...c, end: t }, b] : [c])));
    toast.success(`Split at ${fmt(t)}`);
  }
  function move(i: number, d: number) {
    setClips((cs) => { const a = [...cs]; const j = i + d; if (j < 0 || j >= a.length) return a; const tmp = a[i]!; a[i] = a[j]!; a[j] = tmp; return a; });
  }

  async function exportVideo() {
    if (!clips.length) return;
    setOut(null);
    const [W, H] = ASPECTS[aspect];
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const ac = new AudioContext(); const dest = ac.createMediaStreamDestination();
    const gain = ac.createGain(); gain.gain.value = volume / 100; gain.connect(dest);
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const stop = startRecording(stream);
    const FADE = transition === "Fade" ? 0.5 : 0;
    for (let i = 0; i < clips.length; i++) {
      const c = clips[i]!;
      setBusy(`Exporting clip ${i + 1} of ${clips.length}…`);
      const v = document.createElement("video");
      v.src = c.url; v.playsInline = true; v.crossOrigin = "anonymous";
      await new Promise((r) => (v.onloadeddata = r));
      ac.createMediaElementSource(v).connect(gain);
      v.currentTime = c.start; await new Promise((r) => (v.onseeked = r));
      v.playbackRate = c.speed;
      await v.play();
      await new Promise<void>((done) => {
        const draw = () => {
          const t = v.currentTime;
          if (t >= c.end || v.ended) { v.pause(); return done(); }
          const len = (c.end - c.start) / c.speed, pos = (t - c.start) / c.speed;
          const alpha = FADE ? Math.min(1, pos / FADE, (len - pos) / FADE) : 1;
          ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = Math.max(0, alpha); ctx.filter = FILTERS[filter];
          drawCover(ctx, v, v.videoWidth, v.videoHeight, W, H);
          ctx.filter = "none"; ctx.globalAlpha = 1;
          if (caption) {
            const fs = Math.round(Math.min(W, H) / 16);
            ctx.font = `700 ${fs}px Manrope, sans-serif`; ctx.textAlign = "center";
            ctx.lineWidth = fs / 6; ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.fillStyle = "#fff";
            ctx.strokeText(caption, W / 2, H - fs * 1.5); ctx.fillText(caption, W / 2, H - fs * 1.5);
          }
          requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
      });
    }
    setOut(await stop()); ac.close(); setBusy("");
  }

  return (
    <div>
      <PageTitle title="Video Editor" sub="Everything runs in your browser — free and private." note="Export plays your clips in real time, so a 30-second video takes about 30 seconds. Works best in Chrome or Edge." />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl glass p-4">
            {clip ? (
              <>
                <video ref={preview} key={clip.id} src={clip.url} controls playsInline className="w-full rounded-xl bg-background" style={{ filter: FILTERS[filter] }}
                  onLoadedMetadata={(e) => { e.currentTarget.currentTime = clip.start; e.currentTarget.playbackRate = clip.speed; e.currentTarget.volume = volume / 100; }} />
                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <label>Start {fmt(clip.start)}<input type="range" min={0} max={clip.duration} step={0.1} value={clip.start} onChange={(e) => upd(clip.id, { start: Math.min(+e.target.value, clip.end - 0.3) })} className="w-full accent-primary" /></label>
                  <label>End {fmt(clip.end)}<input type="range" min={0} max={clip.duration} step={0.1} value={clip.end} onChange={(e) => upd(clip.id, { end: Math.max(+e.target.value, clip.start + 0.3) })} className="w-full accent-primary" /></label>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Chips label="Speed" options={["0.5x", "1x", "1.5x", "2x"]} value={`${clip.speed}x`} onChange={(v) => { upd(clip.id, { speed: parseFloat(v) }); if (preview.current) preview.current.playbackRate = parseFloat(v); }} />
                  <Button variant="secondary" size="sm" className="mt-6" onClick={split}><Scissors /> Split at playhead</Button>
                </div>
              </>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-10 text-sm text-muted-foreground hover:border-primary">
                <Plus /> Add video clips
                <input type="file" accept="video/*" multiple className="hidden" onChange={(e) => e.target.files && addFiles(e.target.files)} />
              </label>
            )}
          </div>
          {clips.length > 0 && (
            <div className="rounded-2xl glass p-4">
              <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Timeline ({clips.length})</h2>
                <label className="cursor-pointer text-sm text-primary"><Plus className="inline size-4" /> Add<input type="file" accept="video/*" multiple className="hidden" onChange={(e) => e.target.files && addFiles(e.target.files)} /></label></div>
              <ul className="space-y-2">
                {clips.map((c, i) => (
                  <li key={c.id} className={cn("flex items-center gap-2 rounded-lg border p-2 text-sm", sel === c.id && "border-primary bg-primary/10")}>
                    <button className="min-w-0 flex-1 truncate text-left" onClick={() => setSel(c.id)}>{i + 1}. {c.name} · {fmt(c.start)}–{fmt(c.end)} · {c.speed}x</button>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => { setClips((cs) => cs.filter((x) => x.id !== c.id)); if (sel === c.id) setSel(null); }} aria-label="Remove"><Trash2 /></Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="space-y-4 rounded-2xl glass p-5">
          <Chips label="Filter" options={Object.keys(FILTERS)} value={filter} onChange={(v) => setFilter(v as keyof typeof FILTERS)} />
          <Chips label="Crop & resize" options={Object.keys(ASPECTS)} value={aspect} onChange={(v) => setAspect(v as keyof typeof ASPECTS)} />
          <Chips label="Transitions" options={["Fade", "Cut"]} value={transition} onChange={setTransition} />
          <div><p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Caption</p><Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add text on the video" /></div>
          <label className="block text-sm">Volume {volume}%<input type="range" min={0} max={200} value={volume} onChange={(e) => { setVolume(+e.target.value); if (preview.current) preview.current.volume = Math.min(1, +e.target.value / 100); }} className="w-full accent-primary" /></label>
          <Button variant="hero" className="w-full" disabled={!clips.length || !!busy} onClick={exportVideo}><Download /> Export video</Button>
          {busy && <Spinner label={busy} />}
          {out && !busy && (
            <div className="space-y-3">
              <video src={URL.createObjectURL(out)} controls playsInline className="w-full rounded-xl" />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => download(out, `manish-ai-edit.${ext(out)}`)}><Download /> Download</Button>
                <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "video", title: "Edited video", blob: out }); toast.success("Saved"); }}><Save /> Save</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
