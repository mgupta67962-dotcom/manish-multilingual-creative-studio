import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Save, Wand } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageTitle, Spinner } from "@/components/Shell";
import { generateImage } from "@/lib/ai-client";
import { b64ToBlob, download, saveCreation } from "@/lib/gallery";
import { cn, pageHead } from "@/lib/utils";

export const Route = createFileRoute("/image")({
  head: () => pageHead("AI Image Generator", "Turn text into realistic, cinematic, anime or 3D images."),
  component: ImageGen,
});

const STYLES = {
  Realistic: "photorealistic, natural lighting, high detail, sharp focus",
  Cinematic: "cinematic film still, dramatic lighting, shallow depth of field, color graded",
  Anime: "anime illustration, clean line art, vibrant cel shading",
  "3D": "3D render, octane style, soft global illumination, stylized",
} as const;
const RATIOS = { "1:1": "1024x1024", "3:2": "1536x1024", "2:3": "1024x1536" } as const;

function ImageGen() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<keyof typeof STYLES>("Realistic");
  const [ratio, setRatio] = useState<keyof typeof RATIOS>("1:1");
  const [enhance, setEnhance] = useState(true);
  const [loading, setLoading] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState("");

  async function go() {
    setLoading(true); setError(""); setBlob(null);
    const full = `${prompt.trim()}. Style: ${STYLES[style]}.${enhance ? " Masterful composition, rich detail, accurate to the description." : ""}`;
    try { setBlob(b64ToBlob(await generateImage(full, RATIOS[ratio]))); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  const url = blob ? URL.createObjectURL(blob) : "";

  return (
    <div>
      <PageTitle title="AI Image Generator" sub="Describe anything and get a real AI image." note="Uses the free monthly AI allowance. Each image takes about 20–60 seconds." />
      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4 rounded-2xl glass p-5">
          <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="A golden retriever running in a green park at sunset" />
          <Chips label="Style" options={Object.keys(STYLES)} value={style} onChange={(v) => setStyle(v as keyof typeof STYLES)} />
          <Chips label="Aspect ratio" options={Object.keys(RATIOS)} value={ratio} onChange={(v) => setRatio(v as keyof typeof RATIOS)} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enhance} onChange={(e) => setEnhance(e.target.checked)} className="accent-primary" /> Enhance my prompt</label>
          <Button variant="hero" className="w-full" disabled={!prompt.trim() || loading} onClick={go}><Wand /> Generate</Button>
        </div>
        <div className="rounded-2xl glass p-4">
          {loading && <Spinner label="Creating your image…" />}
          {error && <p className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
          {!loading && !blob && !error && <p className="py-16 text-center text-sm text-muted-foreground">Your image will appear here</p>}
          {blob && (
            <div className="space-y-3">
              <img src={url} alt={prompt} className="w-full rounded-xl" />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => download(blob, "manish-ai-image.png")}><Download /> Download</Button>
                <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "image", title: prompt, blob }); toast.success("Saved to My Creations"); }}><Save /> Save</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" onClick={() => onChange(o)} className={cn("rounded-full border px-3 py-1 text-sm transition", value === o ? "border-primary bg-primary/20" : "hover:bg-secondary")}>{o}</button>
        ))}
      </div>
    </div>
  );
}
