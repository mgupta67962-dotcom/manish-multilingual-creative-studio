import { ArrowLeft, ArrowUp, ArrowDown, Download, ImagePlus, Music2, Pause, Play, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TemplateCanvas } from "./TemplateCanvas";
import { download, saveCreation } from "@/lib/gallery";
import { ext } from "@/lib/recorder";
import { artColours, canvasBlob, loadDesignImages, recordTemplate, renderTemplate } from "@/lib/template-renderer";
import { designDuration, dimensions, FONTS, sceneDuration, type Animation, type TemplateDesign, type TemplateScene, type Transition } from "@/lib/templates";

const fileData = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the image.")); reader.onerror = () => reject(new Error("Could not read the image.")); reader.readAsDataURL(file); });
export function TemplateEditor({ initial, onBack, onSave }: { initial: TemplateDesign; onBack: () => void; onSave: (design: TemplateDesign) => Promise<void> }) {
  const [design, setDesign] = useState<TemplateDesign>(() => ({ ...initial, scenes: initial.scenes.map(scene => ({ ...scene })), ...artColours(initial) }));
  const [selected, setSelected] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [output, setOutput] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const run = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const video = design.kind === "video";
  const duration = designDuration(design);
  const scene = design.scenes[selected];
  const musicUrl = useMemo(() => design.music ? URL.createObjectURL(design.music) : "", [design.music]);
  const outputUrl = useMemo(() => output ? URL.createObjectURL(output) : "", [output]);
  useEffect(() => () => { if (musicUrl) URL.revokeObjectURL(musicUrl); }, [musicUrl]);
  useEffect(() => () => { if (outputUrl) URL.revokeObjectURL(outputUrl); }, [outputUrl]);
  useEffect(() => () => { run.current++; abort.current?.abort(); }, []);
  const stop = () => { run.current++; audio.current?.pause(); setPlaying(false); };
  function change(patch: Partial<TemplateDesign>) { stop(); setDesign(current => ({ ...current, ...patch })); setOutput(null); setError(""); }
  function changeScene(patch: Partial<TemplateScene>) { change({ scenes: design.scenes.map((item, i) => i === selected ? { ...item, ...patch } : item) }); }
  function chooseScene(index: number) { stop(); setSelected(index); setTime(design.scenes.slice(0, index).reduce((sum, item) => sum + item.duration, 0)); }
  async function play() {
    if (playing) { stop(); return; }
    const start = time >= duration ? 0 : time;
    try { if (audio.current && musicUrl) { audio.current.currentTime = start; await audio.current.play(); } }
    catch { setError("This music file could not play. Try another audio file."); return; }
    const current = ++run.current; const started = performance.now() - start * 1000; setPlaying(true);
    const tick = (now: number) => { if (run.current !== current) return; const next = Math.min(duration, (now - started) / 1000); setTime(next); if (next >= duration) { audio.current?.pause(); setPlaying(false); } else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  async function uploadImage(file: File) {
    try {
      if (!file.type.startsWith("image/")) throw new Error("Choose a JPG, PNG or WebP image.");
      const image = await fileData(file); const next = { ...design, scenes: design.scenes.map((item, i) => i === selected ? { ...item, image } : item) };
      await loadDesignImages(next); change({ scenes: next.scenes });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Image upload failed."); }
  }
  async function exportFile() {
    stop(); setBusy(true); setError(""); setOutput(null); setProgress(0);
    try {
      await document.fonts.ready;
      let blob: Blob;
      if (video) { const controller = new AbortController(); abort.current = controller; blob = await recordTemplate(design, artColours(design), setProgress, controller.signal); }
      else {
        const canvas = document.createElement("canvas"); canvas.width = design.width; canvas.height = design.height; const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Image preview could not be opened.");
        renderTemplate(ctx, design, 0, await loadDesignImages(design), artColours(design)); blob = await canvasBlob(canvas);
      }
      setOutput(blob); toast.success("Your export is ready");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Export failed. Please try again."); }
    finally { setBusy(false); abort.current = null; }
  }
  async function save() {
    setSaving(true); setError("");
    try { const next = { ...design, id: design.id.startsWith("custom-") ? design.id : `custom-${crypto.randomUUID()}` }; await onSave(next); setDesign(next); toast.success("Template saved on this device"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Template could not be saved."); }
    finally { setSaving(false); }
  }
  function reorder(direction: -1 | 1) {
    const destination = selected + direction; const item = design.scenes[selected]; if (!item || destination < 0 || destination >= design.scenes.length) return;
    const next = [...design.scenes]; next.splice(selected, 1); next.splice(destination, 0, item); change({ scenes: next }); setSelected(destination); setTime(0);
  }
  return <div className="min-w-0 space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="ghost" disabled={busy} onClick={() => { stop(); onBack(); }}><ArrowLeft /> All templates</Button>
      <div className="flex gap-2"><Button variant="secondary" onClick={save} disabled={busy || saving}><Save /> {saving ? "Saving…" : "Save template"}</Button><Button variant="hero" onClick={exportFile} disabled={busy}><Download /> {busy ? "Exporting…" : video ? "Export video" : "Export PNG"}</Button></div>
    </div>
    <div><h1 className="text-2xl font-bold">{design.name}</h1><p className="mt-1 text-sm text-muted-foreground">{video ? "Template-based video · not realistic AI footage" : design.category} · Free · No watermark</p></div>
    <div className="studio-layout">
      <div className="min-w-0 space-y-5">
        <div className="overflow-hidden rounded-lg border bg-background p-2"><TemplateCanvas design={design} time={time} /></div>
        {video && <div className="space-y-4">
          <div className="flex items-center gap-3"><Button variant="secondary" disabled={busy} onClick={play}>{playing ? <Pause /> : <Play />}{playing ? "Pause" : "Preview video"}</Button><span className="ml-auto text-sm tabular-nums text-muted-foreground">{time.toFixed(1)} / {duration.toFixed(1)}s</span></div>
          <input type="range" min={0} max={duration} step={.01} value={Math.min(time, duration)} disabled={busy} onChange={e => { stop(); setTime(Number(e.target.value)); }} aria-label="Video preview position" className="w-full accent-primary" />
          <div className="flex items-center justify-between"><h2 className="font-semibold">Scenes</h2><Button variant="ghost" size="sm" disabled={busy} onClick={() => { const next = { id: crypto.randomUUID(), title: "NEW SCENE", text: "Your next moment", duration: 3, image: "" }; change({ scenes: [...design.scenes, next] }); setSelected(design.scenes.length); setTime(duration); }}><Plus /> Add scene</Button></div>
          <ol className="flex gap-2 overflow-x-auto pb-2">{design.scenes.map((item, i) => <li key={item.id} className="shrink-0"><Button variant={i === selected ? "secondary" : "outline"} className="h-auto w-36 flex-col items-start whitespace-normal p-3 text-left" onClick={() => chooseScene(i)} disabled={busy} aria-label={`Edit scene ${i + 1}`}><span className="line-clamp-2">{i + 1}. {item.title}</span><span className="text-xs text-muted-foreground">{item.duration}s</span></Button></li>)}</ol>
        </div>}
        {busy && video && <div className="space-y-2" aria-live="polite"><div className="flex justify-between text-sm"><span>Recording video…</span><span>{Math.floor(progress)}%</span></div><progress value={progress} max={100} className="h-2 w-full accent-primary" /><Button variant="ghost" onClick={() => abort.current?.abort()}><X /> Cancel export</Button></div>}
        {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {output && <section className="space-y-3 border-t pt-5" aria-label="Exported design"><h2 className="font-semibold">Your {video ? ext(output).toUpperCase() : "PNG"} is ready</h2>{video ? <video src={outputUrl} controls className="max-h-80 w-full" /> : <img src={outputUrl} alt="Exported design" className="max-h-80 w-full object-contain" />}<div className="flex flex-wrap gap-2"><Button variant="hero" onClick={() => download(output, `manish-ai-${design.name.replace(/[^a-z0-9]+/gi, "-")}.${video ? ext(output) : "png"}`)}><Download /> Download {video ? ext(output).toUpperCase() : "PNG"}</Button><Button variant="secondary" onClick={async () => { try { await saveCreation({ kind: design.kind, title: design.name, blob: output }); toast.success("Saved to My Creations on this device"); } catch { setError("Could not save the export on this device."); } }}><Save /> Save to My Creations</Button></div></section>}
      </div>
      <aside className="min-w-0">
        <fieldset disabled={busy} className="min-w-0 space-y-5 disabled:opacity-60">
          <label className="block space-y-2 text-sm"><span>Design name</span><Input aria-label="Design name" value={design.name} onChange={e => change({ name: e.target.value })} /></label>
          <div className="flex items-center justify-between"><h2 className="font-semibold">{video ? `Edit scene ${selected + 1}` : "Text & image"}</h2>{video && <div className="flex"><Button variant="ghost" size="icon" disabled={selected === 0} onClick={() => reorder(-1)} aria-label="Move scene earlier"><ArrowUp /></Button><Button variant="ghost" size="icon" disabled={selected === design.scenes.length - 1} onClick={() => reorder(1)} aria-label="Move scene later"><ArrowDown /></Button><Button variant="ghost" size="icon" disabled={design.scenes.length === 1} onClick={() => { change({ scenes: design.scenes.filter((_, i) => i !== selected) }); setSelected(Math.max(0, selected - 1)); setTime(0); }} aria-label="Delete scene"><Trash2 /></Button></div>}</div>
          {scene && <>
            <label className="block space-y-2 text-sm"><span>Headline</span><textarea aria-label="Headline" rows={3} value={scene.title} onChange={e => changeScene({ title: e.target.value })} className="studio-select resize-y" /></label>
            <label className="block space-y-2 text-sm"><span>Supporting text</span><textarea aria-label="Supporting text" rows={2} value={scene.text} onChange={e => changeScene({ text: e.target.value })} className="studio-select resize-y" /></label>
            {video && <label className="block space-y-2 text-sm"><span>Scene duration (seconds)</span><Input aria-label="Scene duration" type="number" min={.5} max={60} step={.5} value={scene.duration} onChange={e => changeScene({ duration: sceneDuration(Number(e.target.value)) })} /></label>}
            <div className="space-y-2"><Button variant="outline" className="w-full" asChild><label><ImagePlus /> {scene.image ? "Replace image" : "Upload image"}<input type="file" accept="image/*" aria-label="Template image" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) void uploadImage(file); e.target.value = ""; }} /></label></Button>{scene.image && <div className="flex items-center gap-2"><img src={scene.image} alt="Uploaded template image" className="size-12 rounded object-cover" /><Button variant="ghost" size="sm" onClick={() => changeScene({ image: "" })}><Trash2 /> Remove image</Button></div>}</div>
          </>}
          <label className="block space-y-2 text-sm"><span>Font</span><select aria-label="Font" className="studio-select" value={design.font} onChange={e => change({ font: e.target.value })}>{FONTS.map(font => <option key={font}>{font}</option>)}</select></label>
          <div className="grid grid-cols-3 gap-3">{(["background", "foreground", "accent"] as const).map(key => <label key={key} className="space-y-2 text-xs"><span className="block capitalize">{key === "foreground" ? "Text colour" : key}</span><input type="color" aria-label={`${key} colour`} value={design[key]} onChange={e => change({ [key]: e.target.value })} className="h-9 w-full cursor-pointer rounded border bg-transparent" /></label>)}</div>
          <div className="border-t pt-4"><h2 className="mb-3 font-semibold">Dimensions</h2><div className="grid grid-cols-2 gap-3"><label className="space-y-2 text-sm"><span>Width</span><Input aria-label="Width" type="number" min={64} max={4096} value={design.width} onChange={e => change({ width: dimensions(Number(e.target.value)) })} /></label><label className="space-y-2 text-sm"><span>Height</span><Input aria-label="Height" type="number" min={64} max={4096} value={design.height} onChange={e => change({ height: dimensions(Number(e.target.value)) })} /></label></div><div className="mt-2 flex gap-2">{[["16:9", 1280, 720], ["9:16", 720, 1280], ["1:1", 1080, 1080]].map(([label, width, height]) => <Button key={label} variant="outline" size="sm" onClick={() => change({ width: Number(width), height: Number(height) })}>{label}</Button>)}</div></div>
          {video && <>
            <label className="block space-y-2 text-sm"><span>Transition</span><select aria-label="Transition" className="studio-select" value={design.transition} onChange={e => change({ transition: e.target.value as Transition })}>{["None", "Fade", "Zoom", "Slide"].map(value => <option key={value}>{value}</option>)}</select></label>
            <label className="block space-y-2 text-sm"><span>Animation</span><select aria-label="Animation" className="studio-select" value={design.animation} onChange={e => change({ animation: e.target.value as Animation })}>{["None", "Rise", "Zoom"].map(value => <option key={value}>{value}</option>)}</select></label>
            <div className="space-y-2"><Button variant="outline" asChild className="w-full"><label><Music2 /> {design.music ? "Replace music" : "Upload music"}<input aria-label="Template audio" type="file" accept="audio/*" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) change({ music: file, musicName: file.name }); e.target.value = ""; }} /></label></Button>{musicUrl && <><p className="break-all text-xs text-muted-foreground">{design.musicName}</p><audio ref={audio} src={musicUrl} controls className="w-full" /><Button variant="ghost" size="sm" onClick={() => change({ music: null, musicName: "" })}><Trash2 /> Remove music</Button></>}</div>
            <p className="text-xs text-muted-foreground">MP4 where supported, otherwise WebM. Export records the video in real time.</p>
          </>}
        </fieldset>
      </aside>
    </div>
  </div>;
}