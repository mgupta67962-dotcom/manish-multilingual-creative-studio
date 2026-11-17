import { useEffect, useRef, useState } from "react";
import { Download, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Chips, Spinner, UploadBox } from "@/components/Shell";
import { download, saveCreation } from "@/lib/gallery";
import { prepareUpload } from "@/lib/image-utils";
import { apiError } from "@/lib/ai-client";
import { estimateCost } from "@/lib/video-models";

type M = { id: string; name: string; available: boolean; durations?: number[]; resolutions?: string[]; aspects?: string[]; firstFrame?: boolean; pricing?: Record<string, string> };
const toDataUrl = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(b); });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LABEL: Record<string, string> = { pending: "Queued at the video service", in_progress: "Generating your video", completed: "Downloading video", failed: "Failed", cancelled: "Cancelled", expired: "Expired" };

export function AiVideo({ withImage }: { withImage: boolean }) {
  const [models, setModels] = useState<M[] | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [modelId, setModelId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(5);
  const [resolution, setResolution] = useState("480p");
  const [aspect, setAspect] = useState("16:9");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [cost, setCost] = useState<number | null>(null);
  const t0 = useRef(0); const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    fetch("/api/video/models").then(async (r) => { if (!r.ok) throw await apiError(r); return r.json(); })
      .then((j) => { const list = (j.models as M[]).filter((m) => !withImage || m.firstFrame || !m.available); setModels(list); const first = list.find((m) => m.available); if (first) pick(first); })
      .catch((e) => setLoadErr(e.message));
  }, [withImage]);
  useEffect(() => { if (!busy) return; const i = setInterval(() => setElapsed(Math.round((Date.now() - t0.current) / 1000)), 1000); return () => clearInterval(i); }, [busy]);

  const model = models?.find((m) => m.id === modelId);
  function pick(m: M) {
    setModelId(m.id);
    setDuration((d) => (m.durations!.includes(d) ? d : m.durations!.includes(5) ? 5 : m.durations![0]!));
    setResolution((r) => (m.resolutions!.includes(r) ? r : m.resolutions!.includes("720p") ? "720p" : m.resolutions![0]!));
    setAspect((a) => (m.aspects!.includes(a) ? a : m.aspects![0]!));
  }
  const est = model?.pricing ? estimateCost({ id: model.id, pricing: model.pricing }, duration, resolution, withImage) : null;

  async function generate() {
    setConfirming(false); setError(""); setBlob(null); setCost(null); t0.current = Date.now(); setElapsed(0);
    try {
      setBusy("Submitting job…");
      const image = withImage && file ? await toDataUrl(await prepareUpload(file, 1280)) : undefined;
      const sub = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: modelId, prompt, duration, resolution, aspect_ratio: aspect, image }) });
      if (!sub.ok) throw await apiError(sub);
      const { id } = await sub.json();
      const deadline = Date.now() + 15 * 60_000;
      for (;;) {
        await sleep(6000);
        const r = await fetch(`/api/video/${id}`);
        if (!r.ok) { if (r.status === 429 || r.status >= 500) continue; throw await apiError(r); }
        const s = await r.json();
        setBusy(LABEL[s.status] ?? s.status);
        if (s.status === "completed") { if (s.cost != null) setCost(s.cost); break; }
        if (["failed", "cancelled", "expired"].includes(s.status)) throw new Error(`Video ${s.status}: ${s.error || "the provider did not give a reason."}`);
        if (Date.now() > deadline) throw new Error("The video took longer than 15 minutes. It may still finish at OpenRouter, but MANISH AI stopped waiting.");
      }
      const c = await fetch(`/api/video/${id}/content`);
      if (!c.ok) throw await apiError(c);
      setBlob(await c.blob());
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    setBusy("");
  }

  const ready = !!model?.available && prompt.trim().length > 3 && (!withImage || !!file) && !busy;
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4 rounded-2xl glass p-5">
        {withImage && (file
          ? <div><img src={URL.createObjectURL(file)} alt="Reference" className="max-h-48 w-full rounded-xl object-contain" /><Button variant="ghost" size="sm" onClick={() => setFile(null)}>Change photo</Button></div>
          : <UploadBox onFile={setFile} />)}
        <Textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)}
          placeholder={withImage ? "Describe the movement and scene, e.g. the dog starts running toward the camera, leaves blowing, slow cinematic push-in" : "Describe the scene in detail, e.g. a golden retriever running through a green park at sunset, slow motion, cinematic"} />
        {loadErr && <p className="text-sm text-destructive">{loadErr}</p>}
        {!models && !loadErr && <p className="text-sm text-muted-foreground">Loading video models…</p>}
        {models && <Chips label="Model" options={models.filter((m) => m.available).map((m) => m.name)} value={model?.name ?? ""} onChange={(n) => pick(models.find((m) => m.name === n)!)} />}
        {models?.some((m) => !m.available) && <p className="text-xs text-muted-foreground">Unavailable right now: {models.filter((m) => !m.available).map((m) => m.name).join(", ")}</p>}
        {model?.available && <>
          <Chips label="Duration (seconds)" options={model.durations!.map(String)} value={String(duration)} onChange={(v) => setDuration(+v)} />
          <Chips label="Resolution" options={model.resolutions!} value={resolution} onChange={setResolution} />
          <Chips label="Aspect ratio" options={model.aspects!} value={aspect} onChange={setAspect} />
        </>}
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
          <p className="font-medium text-warning">Paid generation</p>
          <p className="text-muted-foreground">Estimated cost: <b className="text-foreground">{est != null ? `$${est.toFixed(2)}` : "unknown for this setting"}</b>, charged to your OpenRouter account. This is not free.</p>
        </div>
        {!confirming
          ? <Button variant="hero" className="w-full" disabled={!ready} onClick={() => setConfirming(true)}><Sparkles /> Generate video</Button>
          : <div className="flex gap-2"><Button variant="hero" className="flex-1" onClick={generate}>Confirm & pay ~{est != null ? `$${est.toFixed(2)}` : "?"}</Button><Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button></div>}
        {withImage && <p className="text-xs text-muted-foreground">Your photo is sent as the video's first frame, and your text guides the motion and scene.</p>}
      </div>
      <div className="rounded-2xl glass p-4">
        {busy && <><Spinner label={`${busy}… ${elapsed}s`} /><p className="text-center text-xs text-muted-foreground">Usually takes 1–5 minutes. Keep this page open.</p></>}
        {error && <p className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
        {!busy && !blob && !error && <p className="py-16 text-center text-sm text-muted-foreground">Your AI video will appear here</p>}
        {blob && !busy && (
          <div className="space-y-3">
            <video src={URL.createObjectURL(blob)} controls autoPlay loop playsInline className="w-full rounded-xl" />
            {cost != null && <p className="text-xs text-muted-foreground">Actual cost: ${Number(cost).toFixed(3)}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => download(blob, "manish-ai-video.mp4")}><Download /> Download MP4</Button>
              <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "video", title: prompt.slice(0, 60), blob }); toast.success("Saved to My Creations"); }}><Save /> Save</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
