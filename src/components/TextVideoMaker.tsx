import { ArrowDown, ArrowUp, Download, ImagePlus, Music2, Pause, Play, Plus, Save, Sparkles, Trash2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Chips } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { download, saveCreation } from "@/lib/gallery";
import { loadImage } from "@/lib/image-utils";
import { ASPECTS, ext, startRecording } from "@/lib/recorder";
import { moveItem } from "@/lib/slideshow";
import {
  clampSceneDuration, createEmptyScene, createStoryboard, drawTextVideoFrame, storyboardDuration,
  TEXT_VIDEO_TEMPLATES, type TextScene, type TextVideoStyle, type TextVideoTemplate, type TextVideoTransition,
} from "@/lib/text-video";
import { cn } from "@/lib/utils";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function TextVideoMaker({ supported }: { supported: boolean }) {
  const [prompt, setPrompt] = useState("");
  const [template, setTemplate] = useState<TextVideoTemplate>("Emotional story");
  const [transition, setTransition] = useState<TextVideoTransition>("Fade");
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("9:16");
  const [scenes, setScenes] = useState<TextScene[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState("");
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<Blob | null>(null);
  const [error, setError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const runRef = useRef(0);
  const scenesRef = useRef(scenes);
  const styleRef = useRef<TextVideoStyle>({ template, transition });
  scenesRef.current = scenes;
  styleRef.current = { template, transition };

  const total = storyboardDuration(scenes);
  const [width, height] = ASPECTS[aspect];
  const scene = scenes.find((s) => s.id === selected);
  const outputUrl = useMemo(() => (output ? URL.createObjectURL(output) : null), [output]);
  useEffect(() => () => { if (outputUrl) URL.revokeObjectURL(outputUrl); }, [outputUrl]);

  const drawAt = useCallback((t: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawTextVideoFrame(ctx, scenesRef.current, t, styleRef.current);
  }, []);
  const stop = useCallback(() => { runRef.current += 1; audioRef.current?.pause(); setPlaying(false); }, []);
  useEffect(() => { drawAt(playhead); }, [scenes, template, transition, aspect, playhead, drawAt]);
  useEffect(() => { stop(); }, [scenes, template, transition, aspect, stop]);

  const changed = () => setOutput(null);
  function generate() {
    setError("");
    const next = createStoryboard(prompt, template);
    if (!next.length) { setError("Describe your video first, for example: “A mother's love never fades.”"); return; }
    setScenes(next); setSelected(next[0]!.id); setPlayhead(0); changed();
    toast.success("Storyboard created from your prompt using the template");
  }
  const update = (id: string, patch: Partial<TextScene>) => { setScenes((c) => c.map((s) => (s.id === id ? { ...s, ...patch } : s))); changed(); };

  async function setImage(id: string, file: File) {
    if (!file.type.startsWith("image/")) { setError("Choose a JPG, PNG or WebP image."); return; }
    const url = URL.createObjectURL(file);
    try { update(id, { image: await loadImage(url), imageUrl: url, imageName: file.name }); }
    catch { URL.revokeObjectURL(url); setError(`${file.name} could not be opened.`); }
  }

  async function play() {
    if (!scenes.length) return;
    const start = playhead >= total ? 0 : playhead;
    try { if (musicUrl && audioRef.current) { audioRef.current.currentTime = start; await audioRef.current.play(); } }
    catch { setError("The music could not play. Try a different file."); return; }
    const run = ++runRef.current; const t0 = performance.now() - start * 1000;
    setPlaying(true);
    const tick = (now: number) => {
      if (run !== runRef.current) return;
      const t = Math.min(total, (now - t0) / 1000);
      drawAt(t); setPlayhead(t);
      if (t >= total) { audioRef.current?.pause(); setPlaying(false); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  async function exportVideo() {
    if (!scenes.length || exporting || !supported) return;
    stop(); setExporting(true); setProgress(0); setOutput(null); setError("");
    const list = scenes, style = { template, transition }, duration = storyboardDuration(list);
    const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    let ac: AudioContext | null = null, audio: HTMLAudioElement | null = null, stream: MediaStream | null = null;
    try {
      if (!ctx) throw new Error("Your browser could not start the video canvas.");
      drawTextVideoFrame(ctx, list, 0, style);
      stream = new MediaStream(canvas.captureStream(30).getVideoTracks());
      if (musicUrl) {
        ac = new AudioContext(); await ac.resume();
        audio = new Audio(musicUrl);
        await new Promise<void>((res, rej) => { audio!.oncanplay = () => res(); audio!.onerror = () => rej(new Error("The music file could not be read.")); audio!.load(); });
        const dest = ac.createMediaStreamDestination(); ac.createMediaElementSource(audio).connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream!.addTrack(t));
      }
      const finish = startRecording(stream);
      if (audio) await audio.play();
      const t0 = performance.now();
      await new Promise<void>((res) => {
        const tick = (now: number) => {
          const t = Math.min(duration, (now - t0) / 1000);
          drawTextVideoFrame(ctx, list, t, style);
          setProgress(Math.min(99, (t / duration) * 100));
          if (t >= duration) res(); else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const blob = await finish();
      if (!blob.size) throw new Error("The browser created an empty video. Try Chrome or Edge.");
      setOutput(blob); setProgress(100);
      toast.success(`Your ${ext(blob).toUpperCase()} video is ready`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed. Try Chrome or Edge.");
    } finally {
      audio?.pause(); stream?.getTracks().forEach((t) => t.stop());
      if (ac) await ac.close().catch(() => undefined);
      setExporting(false);
    }
  }

  const idx = scene ? scenes.indexOf(scene) : -1;
  return (
    <div className="space-y-5">
      <p className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">
        <strong>Template-based video creation — not realistic AI video.</strong> Your prompt is split into scenes and drawn with cinematic graphics, your text and your own images. For real AI-generated footage, use the paid <a href="/video" className="underline">AI Video Studio</a>.
      </p>
      <section className="space-y-4 rounded-2xl glass p-5">
        <label className="block text-sm">
          <span className="mb-2 block font-semibold">Describe your video</span>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={800} rows={4} disabled={exporting}
            placeholder="A mother wakes before sunrise. She works all day for her children. Her smile hides every struggle. Her love is our greatest blessing."
            className="w-full rounded-md border border-input bg-background/60 p-3 text-sm" aria-label="Video prompt" />
          <span className="text-xs text-muted-foreground">Tip: write up to 4 sentences — each becomes one scene.</span>
        </label>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(TEXT_VIDEO_TEMPLATES) as TextVideoTemplate[]).map((key) => {
            const t = TEXT_VIDEO_TEMPLATES[key];
            return (
              <button key={key} type="button" onClick={() => { setTemplate(key); changed(); }} aria-pressed={template === key}
                className={cn("rounded-xl border-2 p-3 text-left transition", template === key ? "border-primary bg-primary/10" : "border-transparent bg-secondary/40 hover:border-input")}>
                <span className="mb-2 block h-8 rounded-md" style={{ background: `linear-gradient(120deg, ${t.colors.join(",")})` }} />
                <span className="block text-sm font-semibold">{key}</span>
                <span className="block text-xs text-muted-foreground">{t.description}</span>
              </button>
            );
          })}
        </div>
        <Button variant="hero" onClick={generate} disabled={exporting}><Wand2 /> {scenes.length ? "Rebuild storyboard" : "Create storyboard"}</Button>
      </section>

      {scenes.length > 0 && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,1fr)]">
          <div className="min-w-0 space-y-5">
            <section className="rounded-2xl glass p-3 md:p-4" aria-label="Template video preview">
              <div className="mx-auto w-full overflow-hidden rounded-xl bg-background" style={{ aspectRatio: `${width} / ${height}`, maxHeight: "70vh", maxWidth: `calc(70vh * ${width / height})` }}>
                <canvas ref={canvasRef} width={width} height={height} className="block size-full" aria-label="Template video canvas" />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button variant="hero" disabled={exporting} onClick={playing ? stop : play}>{playing ? <Pause /> : <Play />} {playing ? "Pause" : "Preview video"}</Button>
                <span className="ml-auto text-sm tabular-nums text-muted-foreground">{fmt(playhead)} / {fmt(total)}</span>
              </div>
              <input type="range" min={0} max={total} step={0.01} value={Math.min(playhead, total)} disabled={exporting} aria-label="Template preview position"
                onChange={(e) => { stop(); setPlayhead(Number(e.target.value)); }} className="mt-3 w-full accent-primary" />
            </section>
            <section className="rounded-2xl glass p-4" aria-label="Scenes">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Scenes · {total.toFixed(1)}s</h2>
                <Button size="sm" variant="secondary" disabled={exporting || scenes.length >= 10} onClick={() => { const s = createEmptyScene(); setScenes((c) => [...c, s]); setSelected(s.id); changed(); }}><Plus /> Add scene</Button>
              </div>
              <ol className="flex gap-3 overflow-x-auto pb-2">
                {scenes.map((s, i) => (
                  <li key={s.id} className="shrink-0">
                    <button type="button" onClick={() => setSelected(s.id)} aria-label={`Select scene ${i + 1}`}
                      className={cn("block w-36 rounded-xl border-2 p-2 text-left text-xs", selected === s.id ? "border-primary bg-primary/10" : "border-transparent bg-secondary/40")}>
                      <span className="block font-semibold">{i + 1}. {s.title}</span>
                      <span className="line-clamp-2 text-muted-foreground">{s.text}</span>
                      <span className="mt-1 block text-muted-foreground">{s.duration}s{s.imageName ? " · photo" : ""}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
            {exporting && (
              <div className="rounded-2xl glass p-4" aria-live="polite">
                <div className="mb-2 flex justify-between text-sm"><span>Recording your actual video…</span><span>{Math.floor(progress)}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-brand" style={{ width: `${progress}%` }} /></div>
              </div>
            )}
            {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
            {output && outputUrl && !exporting && (
              <section className="space-y-3 rounded-2xl glass p-4" aria-label="Exported template video">
                <h2 className="font-semibold">Your template video is ready · {ext(output).toUpperCase()}</h2>
                <video src={outputUrl} controls playsInline className="max-h-[32rem] w-full rounded-xl bg-background" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="hero" onClick={() => download(output, `manish-ai-template-video.${ext(output)}`)}><Download /> Download {ext(output).toUpperCase()}</Button>
                  <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "video", title: `Template video: ${template}`, blob: output }); toast.success("Saved to My Creations on this device"); }}><Save /> Save to My Creations</Button>
                </div>
              </section>
            )}
          </div>
          <aside className="min-w-0 space-y-5">
            <section className="space-y-4 rounded-2xl glass p-5">
              <div className="flex items-center gap-1">
                <h2 className="flex-1 font-semibold">Edit scene {idx + 1}</h2>
                {scene && <>
                  <Button variant="ghost" size="icon" disabled={exporting || idx === 0} onClick={() => { setScenes((c) => moveItem(c, idx, -1)); changed(); }} aria-label="Move scene earlier"><ArrowUp /></Button>
                  <Button variant="ghost" size="icon" disabled={exporting || idx === scenes.length - 1} onClick={() => { setScenes((c) => moveItem(c, idx, 1)); changed(); }} aria-label="Move scene later"><ArrowDown /></Button>
                  <Button variant="ghost" size="icon" disabled={exporting || scenes.length === 1} onClick={() => { const n = scenes.filter((s) => s.id !== scene.id); setScenes(n); setSelected(n[Math.min(idx, n.length - 1)]!.id); changed(); }} aria-label="Delete scene"><Trash2 /></Button>
                </>}
              </div>
              {scene && <>
                <label className="block text-sm"><span className="mb-1 block">Title</span><Input value={scene.title} maxLength={70} disabled={exporting} onChange={(e) => update(scene.id, { title: e.target.value })} aria-label="Scene title" /></label>
                <label className="block text-sm"><span className="mb-1 block">Text</span>
                  <textarea value={scene.text} maxLength={220} rows={3} disabled={exporting} onChange={(e) => update(scene.id, { text: e.target.value })} className="w-full rounded-md border border-input bg-background/60 p-2 text-sm" aria-label="Scene text" /></label>
                <label className="block text-sm"><span className="mb-1 flex justify-between">Duration <span className="text-muted-foreground">{scene.duration}s (2–8)</span></span>
                  <input type="range" min={2} max={8} step={0.5} value={scene.duration} disabled={exporting} onChange={(e) => update(scene.id, { duration: clampSceneDuration(Number(e.target.value)) })} className="w-full accent-primary" aria-label="Scene duration" /></label>
                <div className="text-sm">
                  <p className="mb-1">Background image (optional)</p>
                  {scene.imageUrl ? (
                    <div className="flex items-center gap-2"><img src={scene.imageUrl} alt="" className="size-12 rounded object-cover" /><span className="min-w-0 flex-1 truncate">{scene.imageName}</span>
                      <Button variant="ghost" size="icon" disabled={exporting} onClick={() => update(scene.id, { image: null, imageUrl: null, imageName: "" })} aria-label="Remove scene image"><Trash2 /></Button></div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-3 text-muted-foreground hover:border-primary">
                      <ImagePlus className="size-4" /> Add your photo
                      <input type="file" accept="image/*" className="hidden" aria-label="Scene image" onChange={(e) => { const f = e.target.files?.[0]; if (f) void setImage(scene.id, f); e.target.value = ""; }} />
                    </label>
                  )}
                </div>
              </>}
            </section>
            <section className="space-y-4 rounded-2xl glass p-5">
              <h2 className="font-semibold">Style & sound</h2>
              <Chips label="Transition" options={["Fade", "Zoom", "Slide"]} value={transition} onChange={(v) => { setTransition(v as TextVideoTransition); changed(); }} />
              <Chips label="Aspect ratio" options={Object.keys(ASPECTS)} value={aspect} onChange={(v) => { setAspect(v as keyof typeof ASPECTS); changed(); }} />
              {musicUrl ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm"><Music2 className="size-4 text-primary" /><span className="min-w-0 flex-1 truncate">{musicName}</span>
                    <Button variant="ghost" size="icon" disabled={exporting} onClick={() => { stop(); URL.revokeObjectURL(musicUrl); setMusicUrl(null); changed(); }} aria-label="Remove music"><Trash2 /></Button></div>
                  <audio ref={audioRef} src={musicUrl} controls className="w-full" />
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground hover:border-primary">
                  <Music2 className="size-4" /> Add your music (MP3, WAV, M4A)
                  <input type="file" accept="audio/*" className="hidden" aria-label="Template music" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setMusicUrl(URL.createObjectURL(f)); setMusicName(f.name); changed(); } e.target.value = ""; }} />
                </label>
              )}
            </section>
            <Button variant="hero" size="lg" className="w-full" disabled={exporting || !supported} onClick={exportVideo}>
              <Sparkles /> {exporting ? "Exporting video…" : "Export template video"}
            </Button>
            <p className="-mt-2 text-center text-xs text-muted-foreground">Free · runs in your browser · export takes as long as the video.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
