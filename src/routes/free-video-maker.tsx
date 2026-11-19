import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  ImagePlus,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Chips, PageTitle } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { download, saveCreation } from "@/lib/gallery";
import { loadImage } from "@/lib/image-utils";
import { ASPECTS, ext, startRecording } from "@/lib/recorder";
import {
  clampDuration,
  drawSlideshowFrame,
  FILTERS,
  moveItem,
  totalDuration,
  type FilterName,
  type MotionName,
  type Slide,
  type SlideStyle,
  type TransitionName,
} from "@/lib/slideshow";
import { cn, pageHead } from "@/lib/utils";
import { TextVideoMaker } from "@/components/TextVideoMaker";

export const Route = createFileRoute("/free-video-maker")({
  head: () =>
    pageHead(
      "Free Video Maker",
      "Turn photos, captions and your own music into a video free in your browser. Arrange clips, add transitions and export without login.",
    ),
  component: FreeVideoMaker,
});

const fmt = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const waitForAudio = (audio: HTMLAudioElement, url: string) =>
  new Promise<void>((resolve, reject) => {
    audio.preload = "auto";
    audio.oncanplay = () => resolve();
    audio.onerror = () => reject(new Error("This audio file could not be read. Try an MP3, WAV or M4A file."));
    audio.src = url;
    audio.load();
  });

function FreeVideoMaker() {
  const [mode, setMode] = useState<"photos" | "text">("photos");
  const [slides, setSlides] = useState<Slide[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterName>("None");
  const [transition, setTransition] = useState<TransitionName>("Fade");
  const [motion, setMotion] = useState<MotionName>("Static");
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("16:9");
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState("");
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const [supported, setSupported] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const rafRef = useRef(0);
  const previewRunRef = useRef(0);
  const playheadRef = useRef(0);
  const playingRef = useRef(false);
  const slidesRef = useRef<Slide[]>([]);
  const musicUrlRef = useRef<string | null>(null);
  const styleRef = useRef<SlideStyle>({ filter, transition, motion });
  slidesRef.current = slides;
  musicUrlRef.current = musicUrl;
  styleRef.current = { filter, transition, motion };
  playheadRef.current = playhead;
  playingRef.current = playing;

  const selectedSlide = slides.find((slide) => slide.id === selected);
  const total = totalDuration(slides);
  const [width, height] = ASPECTS[aspect];
  const outputUrl = useMemo(() => (output ? URL.createObjectURL(output) : null), [output]);

  const drawAt = useCallback((time: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawSlideshowFrame(ctx, slidesRef.current, time, styleRef.current);
  }, []);

  const stopPreview = useCallback(() => {
    previewRunRef.current += 1;
    cancelAnimationFrame(rafRef.current);
    audioRef.current?.pause();
    playingRef.current = false;
    setPlaying(false);
  }, []);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    setSupported(
      typeof MediaRecorder !== "undefined" &&
        typeof canvas.captureStream === "function" &&
        typeof MediaRecorder.isTypeSupported === "function",
    );
  }, []);

  useEffect(() => {
    drawAt(playhead);
  }, [slides, aspect, filter, transition, motion, playhead, drawAt]);

  useEffect(() => {
    if (playingRef.current) stopPreview();
  }, [slides, aspect, filter, transition, motion, stopPreview]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      slidesRef.current.forEach((slide) => URL.revokeObjectURL(slide.url));
      if (musicUrlRef.current) URL.revokeObjectURL(musicUrlRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  async function addImages(files: FileList) {
    setError("");
    const images = [...files].filter((file) => file.type.startsWith("image/"));
    if (!images.length) {
      setError("Choose image files such as JPG, PNG or WebP.");
      return;
    }
    setLoading(true);
    const added: Slide[] = [];
    for (const file of images) {
      const url = URL.createObjectURL(file);
      try {
        const image = await loadImage(url);
        added.push({
          id: crypto.randomUUID(),
          name: file.name,
          url,
          image,
          duration: 3,
          caption: "",
        });
      } catch {
        URL.revokeObjectURL(url);
        setError(`${file.name} could not be opened as an image.`);
      }
    }
    if (added.length) {
      setSlides((current) => [...current, ...added]);
      setSelected((current) => current ?? added[0]!.id);
      setPlayhead(0);
      setOutput(null);
    }
    setLoading(false);
  }

  function addMusic(file: File) {
    if (file.type && !file.type.startsWith("audio/")) {
      setError("Choose an audio file such as MP3, WAV or M4A.");
      return;
    }
    stopPreview();
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    setMusicUrl(URL.createObjectURL(file));
    setMusicName(file.name);
    setOutput(null);
    setError("");
  }

  function removeMusic() {
    stopPreview();
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    setMusicUrl(null);
    setMusicName("");
    setOutput(null);
  }

  function updateSlide(id: string, patch: Partial<Pick<Slide, "duration" | "caption">>) {
    setSlides((current) => current.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)));
    setOutput(null);
  }

  function reorder(index: number, direction: -1 | 1) {
    setSlides((current) => moveItem(current, index, direction));
    setPlayhead(0);
    setOutput(null);
  }

  function removeSlide(id: string) {
    const index = slides.findIndex((slide) => slide.id === id);
    const removed = slides[index];
    if (removed) URL.revokeObjectURL(removed.url);
    const next = slides.filter((slide) => slide.id !== id);
    setSlides(next);
    if (selected === id) setSelected(next[Math.min(index, next.length - 1)]?.id ?? null);
    setPlayhead(0);
    setOutput(null);
  }

  async function playPreview() {
    if (!slides.length || playing) return;
    setError("");
    const start = playhead >= total ? 0 : playhead;
    const audio = audioRef.current;
    try {
      if (musicUrl && audio) {
        if (start < (audio.duration || Infinity)) audio.currentTime = start;
        await audio.play();
      }
    } catch {
      setError("The music could not play. Try a different audio file, then preview again.");
      return;
    }

    const run = ++previewRunRef.current;
    const startedAt = performance.now() - start * 1000;
    let lastUpdated = 0;
    playingRef.current = true;
    setPlaying(true);
    const tick = (now: number) => {
      if (run !== previewRunRef.current) return;
      const time = Math.min(total, (now - startedAt) / 1000);
      drawAt(time);
      playheadRef.current = time;
      if (now - lastUpdated > 80 || time >= total) {
        setPlayhead(time);
        lastUpdated = now;
      }
      if (time >= total) {
        audio?.pause();
        playingRef.current = false;
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function restartPreview() {
    stopPreview();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setPlayhead(0);
    playheadRef.current = 0;
    drawAt(0);
  }

  async function exportVideo() {
    if (!slides.length || exporting || !supported) return;
    stopPreview();
    setExporting(true);
    setProgress(0);
    setOutput(null);
    setError("");

    const exportSlides = slides;
    const exportStyle = { filter, transition, motion };
    const duration = totalDuration(exportSlides);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    let audioContext: AudioContext | null = null;
    let exportAudio: HTMLAudioElement | null = null;
    let stream: MediaStream | null = null;
    let finishRecording: (() => Promise<Blob>) | null = null;
    let exportRun = 0;

    try {
      if (!ctx) throw new Error("Your browser could not start the video canvas.");
      drawSlideshowFrame(ctx, exportSlides, 0, exportStyle);
      stream = new MediaStream(canvas.captureStream(30).getVideoTracks());

      if (musicUrl) {
        const AudioContextClass = window.AudioContext;
        if (!AudioContextClass) throw new Error("This browser cannot add music to the video.");
        audioContext = new AudioContextClass();
        await audioContext.resume();
        exportAudio = new Audio();
        await waitForAudio(exportAudio, musicUrl);
        const source = audioContext.createMediaElementSource(exportAudio);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);
        destination.stream.getAudioTracks().forEach((track) => stream!.addTrack(track));
      }

      finishRecording = startRecording(stream);
      if (exportAudio) await exportAudio.play();
      const startedAt = performance.now();
      const run = ++exportRun;
      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          if (run !== exportRun) return;
          const time = Math.min(duration, (now - startedAt) / 1000);
          drawSlideshowFrame(ctx, exportSlides, time, exportStyle);
          setProgress(Math.min(99, (time / duration) * 100));
          if (time >= duration) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const blob = await finishRecording();
      finishRecording = null;
      if (!blob.size) throw new Error("The browser created an empty video. Please try again in Chrome or Edge.");
      setOutput(blob);
      setProgress(100);
      toast.success(`Your ${ext(blob).toUpperCase()} video is ready`);
    } catch (cause) {
      exportRun += 1;
      if (finishRecording) {
        try {
          await finishRecording();
        } catch {
          // The visible export error below is more useful than a recorder cleanup error.
        }
      }
      setError(cause instanceof Error ? cause.message : "Video export failed. Try Chrome or Edge, or use shorter clips.");
    } finally {
      exportAudio?.pause();
      stream?.getTracks().forEach((track) => track.stop());
      if (audioContext) await audioContext.close().catch(() => undefined);
      setExporting(false);
    }
  }

  return (
    <div>
      <PageTitle
        title="Free Video Maker"
        sub="Turn your photos, captions and music into a polished video — completely free, with no login."
        note="Everything stays in your browser. Export plays the full timeline in real time, so a 20-second video takes about 20 seconds. MP4 is used where supported; otherwise you get WebM."
      />
      {!supported && (
        <p role="alert" className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          This browser cannot record canvas video. Use a current version of Chrome, Edge or Firefox to preview and export.
        </p>
      )}

      <div className="mb-5 inline-flex rounded-xl bg-secondary/50 p-1" role="tablist">
        {([["photos", "Photo Slideshow"], ["text", "Text-to-Video Maker"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { stopPreview(); setMode(key); }}
            className={cn("rounded-lg px-4 py-2 text-sm font-medium transition", mode === key ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{label}</button>
        ))}
      </div>
      {mode === "text" ? <TextVideoMaker supported={supported} /> : (
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-5">
          <section className="rounded-2xl glass p-3 md:p-4" aria-label="Video preview">
            <div className="relative mx-auto w-full min-w-0 max-w-full overflow-hidden rounded-xl bg-background" style={{ aspectRatio: `${width} / ${height}` }}>
              <canvas ref={canvasRef} width={width} height={height} className="block size-full" aria-label="Slideshow video preview" />
              {!slides.length && (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
                  <span><Film className="mx-auto mb-3 size-8" />Add images to build your video</span>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="hero" disabled={!slides.length || exporting} onClick={playing ? stopPreview : playPreview}>
                {playing ? <Pause /> : <Play />} {playing ? "Pause preview" : "Preview full video"}
              </Button>
              <Button variant="secondary" disabled={!slides.length || exporting} onClick={restartPreview}>
                <RotateCcw /> Restart
              </Button>
              <span className="ml-auto text-sm tabular-nums text-muted-foreground">{fmt(playhead)} / {fmt(total)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={total || 1}
              step={0.01}
              value={Math.min(playhead, total || 1)}
              disabled={!slides.length || exporting}
              aria-label="Preview position"
              onChange={(event) => {
                stopPreview();
                const time = Number(event.target.value);
                setPlayhead(time);
                playheadRef.current = time;
                drawAt(time);
              }}
              className="mt-3 w-full accent-primary"
            />
          </section>

          <section className="rounded-2xl glass p-4" aria-label="Image timeline">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Timeline</h2>
                <p className="text-xs text-muted-foreground">{slides.length} {slides.length === 1 ? "image" : "images"} · {total.toFixed(1)} seconds</p>
              </div>
              <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm", exporting && "pointer-events-none opacity-50")}>
                <ImagePlus className="size-4" /> Add images
                <input type="file" accept="image/*" multiple className="hidden" disabled={exporting} onChange={(event) => { if (event.target.files) void addImages(event.target.files); event.target.value = ""; }} />
              </label>
            </div>
            {loading && <p className="mb-3 text-sm text-muted-foreground">Opening your images…</p>}
            {slides.length ? (
              <ol className="flex gap-3 overflow-x-auto pb-2">
                {slides.map((slide, index) => (
                  <li key={slide.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelected(slide.id)}
                      className={cn("block w-32 rounded-xl border-2 p-1 text-left transition", selected === slide.id ? "border-primary bg-primary/10" : "border-transparent hover:border-input")}
                      aria-label={`Select image ${index + 1}: ${slide.name}`}
                    >
                      <img src={slide.url} alt="" className="h-20 w-full rounded-lg object-cover" />
                      <span className="mt-1 flex items-center justify-between gap-1 px-1 text-xs">
                        <span className="truncate">{index + 1}. {slide.name}</span>
                        <span className="shrink-0 text-muted-foreground">{slide.duration}s</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-sm text-muted-foreground transition hover:border-primary">
                <ImagePlus className="size-6" /> Upload multiple images from your device
                <input type="file" accept="image/*" multiple className="hidden" onChange={(event) => { if (event.target.files) void addImages(event.target.files); event.target.value = ""; }} />
              </label>
            )}
          </section>

          {exporting && (
            <div className="rounded-2xl glass p-4" aria-live="polite">
              <div className="mb-2 flex justify-between text-sm"><span>Recording your actual video…</span><span>{Math.floor(progress)}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress)}>
                <div className="h-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
          {output && outputUrl && !exporting && (
            <section className="space-y-3 rounded-2xl glass p-4" aria-label="Exported video">
              <h2 className="font-semibold">Your video is ready · {ext(output).toUpperCase()}</h2>
              <video src={outputUrl} controls playsInline className="max-h-[32rem] w-full rounded-xl bg-background" />
              <div className="flex flex-wrap gap-2">
                <Button variant="hero" onClick={() => download(output, `manish-ai-free-video.${ext(output)}`)}><Download /> Download {ext(output).toUpperCase()}</Button>
                <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "video", title: "Free Video Maker slideshow", blob: output }); toast.success("Saved to My Creations on this device"); }}><Save /> Save to My Creations</Button>
              </div>
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-5">
          <section className="space-y-5 rounded-2xl glass p-5">
            <h2 className="font-semibold">Selected image</h2>
            {selectedSlide ? (
              <>
                <div className="flex items-center gap-2">
                  <img src={selectedSlide.url} alt="Selected upload" className="size-14 rounded-lg object-cover" />
                  <p className="min-w-0 flex-1 truncate text-sm">{selectedSlide.name}</p>
                  <Button variant="ghost" size="icon" disabled={exporting || slides.indexOf(selectedSlide) === 0} onClick={() => reorder(slides.indexOf(selectedSlide), -1)} aria-label="Move selected image earlier"><ArrowUp /></Button>
                  <Button variant="ghost" size="icon" disabled={exporting || slides.indexOf(selectedSlide) === slides.length - 1} onClick={() => reorder(slides.indexOf(selectedSlide), 1)} aria-label="Move selected image later"><ArrowDown /></Button>
                  <Button variant="ghost" size="icon" disabled={exporting} onClick={() => removeSlide(selectedSlide.id)} aria-label="Remove selected image"><Trash2 /></Button>
                </div>
                <label className="block text-sm">
                  <span className="mb-2 flex justify-between">Image duration <span className="text-muted-foreground">1–10 seconds</span></span>
                  <div className="flex items-center gap-3">
                    <input type="range" min={1} max={10} step={0.5} value={selectedSlide.duration} disabled={exporting} onChange={(event) => updateSlide(selectedSlide.id, { duration: clampDuration(Number(event.target.value)) })} className="min-w-0 flex-1 accent-primary" aria-label="Image duration" />
                    <Input type="number" min={1} max={10} step={0.5} value={selectedSlide.duration} disabled={exporting} onChange={(event) => updateSlide(selectedSlide.id, { duration: clampDuration(Number(event.target.value)) })} className="w-20" aria-label="Image duration in seconds" />
                  </div>
                </label>
                <label className="block text-sm">
                  <span className="mb-2 block">Text / caption on this image</span>
                  <Input value={selectedSlide.caption} maxLength={180} disabled={exporting} onChange={(event) => updateSlide(selectedSlide.id, { caption: event.target.value })} placeholder="Write something memorable…" />
                </label>
              </>
            ) : <p className="text-sm text-muted-foreground">Upload an image, then select it in the timeline to edit it.</p>}
          </section>

          <section className="space-y-5 rounded-2xl glass p-5">
            <h2 className="font-semibold">Style & sound</h2>
            <Chips label="Transition" options={["None", "Fade", "Zoom", "Slide"]} value={transition} onChange={(value) => { setTransition(value as TransitionName); setOutput(null); }} />
            <Chips label="Motion effect" options={["Static", "Zoom in", "Zoom out", "Pan"]} value={motion} onChange={(value) => { setMotion(value as MotionName); setOutput(null); }} />
            <Chips label="Visual filter" options={Object.keys(FILTERS)} value={filter} onChange={(value) => { setFilter(value as FilterName); setOutput(null); }} />
            <Chips label="Aspect ratio" options={Object.keys(ASPECTS)} value={aspect} onChange={(value) => { setAspect(value as keyof typeof ASPECTS); setOutput(null); }} />
            <div>
              <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Background music (your file)</p>
              {musicUrl ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm"><Music2 className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{musicName}</span><Button variant="ghost" size="icon" disabled={exporting} onClick={removeMusic} aria-label="Remove background music"><Trash2 /></Button></div>
                  <audio ref={audioRef} src={musicUrl} controls className="w-full" />
                  <p className="text-xs text-muted-foreground">Music starts at the beginning and stops when the video ends.</p>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground hover:border-primary">
                  <Music2 className="size-4" /> Add MP3, WAV or M4A
                  <input type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg" className="hidden" disabled={exporting} onChange={(event) => { const file = event.target.files?.[0]; if (file) addMusic(file); event.target.value = ""; }} />
                </label>
              )}
            </div>
          </section>

          <Button variant="hero" size="lg" className="w-full" disabled={!slides.length || exporting || !supported} onClick={exportVideo}>
            <Download /> {exporting ? "Exporting video…" : "Export & create video"}
          </Button>
          <p className="-mt-2 text-center text-xs text-muted-foreground">No upload, no AI credits, no subscription. Your photos and music never leave this device.</p>
        </aside>
      </div>
      )}
    </div>
  );
}
