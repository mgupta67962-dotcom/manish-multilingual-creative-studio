import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BeforeAfter, PageTitle, Spinner } from "@/components/Shell";
import { UploadBox } from "./edit";
import { editImage } from "@/lib/ai-client";
import { prepareUpload, upscale2x } from "@/lib/image-utils";
import { b64ToBlob, download, saveCreation } from "@/lib/gallery";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/enhance")({
  head: () => pageHead("AI Photo Enhancer", "Reduce noise and blur, improve resolution and keep faces natural."),
  component: Enhancer,
});

function Enhancer() {
  const [file, setFile] = useState<Blob | null>(null);
  const [out, setOut] = useState<Blob | null>(null);
  const [scale, setScale] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!file) return;
    setLoading(true); setError(""); setOut(null);
    try {
      const b64 = await editImage(await prepareUpload(file, 1024),
        "Restore and enhance this exact photo: remove noise and grain, reduce blur, recover fine detail and texture, balanced natural color. Faces must stay natural and identical to the original person. Do not add, remove or move anything.");
      const blob = b64ToBlob(b64);
      setOut(scale ? await upscale2x(blob) : blob);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <PageTitle title="AI Photo Enhancer" sub="Clean up noisy or blurry photos with AI." note="Uses the free monthly AI allowance. The 2× upscale is done in your browser after the AI enhancement." />
      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4 rounded-2xl glass p-5">
          {file ? <img src={URL.createObjectURL(file)} alt="Your upload" className="max-h-56 w-full rounded-xl object-contain" /> : <UploadBox onFile={(f) => { setFile(f); setOut(null); }} />}
          {file && <Button variant="ghost" size="sm" onClick={() => setFile(null)}>Change photo</Button>}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={scale} onChange={(e) => setScale(e.target.checked)} /> Upscale result 2×</label>
          <Button variant="hero" className="w-full" disabled={!file || loading} onClick={run}><Sparkles /> Enhance</Button>
        </div>
        <div className="rounded-2xl glass p-4">
          {loading && <Spinner label="Enhancing…" />}
          {error && <p className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
          {!loading && !out && !error && <p className="py-16 text-center text-sm text-muted-foreground">Before / after appears here</p>}
          {out && file && (
            <div className="space-y-3">
              <BeforeAfter before={URL.createObjectURL(file)} after={URL.createObjectURL(out)} />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => download(out, "manish-ai-enhanced.png")}><Download /> Download</Button>
                <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "image", title: "Enhanced photo", blob: out }); toast.success("Saved"); }}><Save /> Save</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
