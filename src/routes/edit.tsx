import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Save, Upload, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { BeforeAfter, Chips, PageTitle, Spinner } from "@/components/Shell";
import { editImage } from "@/lib/ai-client";
import { prepareUpload } from "@/lib/image-utils";
import { b64ToBlob, download, saveCreation } from "@/lib/gallery";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/edit")({
  head: () => pageHead("AI Image Editor", "Edit photos with AI: remove or replace backgrounds, change objects, enhance."),
  component: Editor,
});

const MODES = ["Custom edit", "Remove background", "Replace background", "Enhance"] as const;
type Mode = (typeof MODES)[number];

export function UploadBox({ onFile }: { onFile: (f: File) => void }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-sm text-muted-foreground transition hover:border-primary">
      <Upload className="size-6" /> Tap to upload a photo
      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </label>
  );
}

function Editor() {
  const [file, setFile] = useState<Blob | null>(null);
  const [mode, setMode] = useState<Mode>("Custom edit");
  const [text, setText] = useState("");
  const [out, setOut] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!file) return;
    const prompts: Record<Mode, string> = {
      "Custom edit": `${text}. Keep everything else in the photo unchanged.`,
      "Remove background": "Remove the background completely. Keep the main subject exactly as it is, with clean edges.",
      "Replace background": `Replace the background with: ${text}. Keep the main subject exactly as it is, matching lighting naturally.`,
      Enhance: "Enhance this photo: sharpen details, reduce noise and blur, improve lighting and color. Keep faces natural and identical. Do not change content.",
    };
    setLoading(true); setError(""); setOut(null);
    try { setOut(b64ToBlob(await editImage(await prepareUpload(file), prompts[mode], mode === "Remove background"))); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }
  const needsText = mode === "Custom edit" || mode === "Replace background";

  return (
    <div>
      <PageTitle title="AI Image Editor" sub="Upload a photo and tell the AI what to change." note="Uses the free monthly AI allowance. Each edit takes about 30–90 seconds." />
      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4 rounded-2xl glass p-5">
          {file ? <img src={URL.createObjectURL(file)} alt="Your upload" className="max-h-56 w-full rounded-xl object-contain" /> : <UploadBox onFile={(f) => { setFile(f); setOut(null); }} />}
          {file && <Button variant="ghost" size="sm" onClick={() => { setFile(null); setOut(null); }}>Change photo</Button>}
          <Chips label="Tool" options={[...MODES]} value={mode} onChange={(v) => setMode(v as Mode)} />
          {needsText && <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={mode === "Custom edit" ? "Change the shirt colour to red" : "A beach at golden hour"} />}
          <Button variant="hero" className="w-full" disabled={!file || loading || (needsText && !text.trim())} onClick={run}><Wand2 /> Apply</Button>
        </div>
        <div className="rounded-2xl glass p-4">
          {loading && <Spinner label="AI is editing your photo…" />}
          {error && <p className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
          {!loading && !out && !error && <p className="py-16 text-center text-sm text-muted-foreground">Before / after comparison appears here</p>}
          {out && file && (
            <div className="space-y-3">
              <BeforeAfter before={URL.createObjectURL(file)} after={URL.createObjectURL(out)} />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => download(out, "manish-ai-edit.png")}><Download /> Download</Button>
                <Button variant="secondary" onClick={async () => { await saveCreation({ kind: "image", title: `${mode}${text ? `: ${text}` : ""}`, blob: out }); toast.success("Saved"); }}><Save /> Save</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
