import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, Plus, Trash2, Wand2 } from "lucide-react";
import { useState } from "react";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { toast } from "sonner";
import { Chips, PageTitle } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildScenePrompt, CAMERA_MOVES, LIGHTING, splitStory, STYLES,
  type CameraMove, type FlowScene, type FlowSettings, type FlowStyle, type Lighting,
} from "@/lib/flow-prompts";

const FLOW_URL = "https://labs.google/fx/tools/flow";

export const Route = createFileRoute("/flow-studio")({
  head: () => ({
    meta: [
      { title: "Flow Scene & Prompt Studio — MANISH X AI" },
      { name: "description", content: "Turn a story into scene-by-scene video prompts with camera moves and lighting, then copy them into Google Flow." },
      { property: "og:title", content: "Flow Scene & Prompt Studio — MANISH X AI" },
      { property: "og:description", content: "Scene-by-scene video prompts with camera directions, ready to copy into Google Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FlowStudio,
});

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); toast.success("Prompt copied"); return true; }
  catch { toast.error("Copy failed — select the text and copy it manually."); return false; }
}

function FlowStudio() {
  const [story, setStory] = useState("");
  const [settings, setSettings] = useState<FlowSettings>({ subject: "", setting: "", style: "Cinematic film", aspect: "16:9" });
  const [scenes, setScenes] = useState<FlowScene[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const set = (p: Partial<FlowSettings>) => setSettings((s) => ({ ...s, ...p }));
  const update = (id: string, p: Partial<FlowScene>) => setScenes((c) => c.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const prompts = scenes.map((s, i) => buildScenePrompt(s, i, scenes.length, settings));
  useWebMCP({
    name: "read_flow_scenes",
    description: "Read the scene prompts currently shown in Flow Scene & Prompt Studio.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("read_flow_scenes", () => scenes.length
      ? scenes.map((scene, i) => `${scene.id}: Scene ${i + 1}: ${prompts[i] ?? ""}`).join("\n\n")
      : "No scene prompts are currently shown."),
  });

  async function copy(id: string, text: string) { if (await copyText(text)) { setCopied(id); setTimeout(() => setCopied(null), 1500); } }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle title="Flow Scene & Prompt Studio" sub="Write your story, get a detailed prompt for every scene, then paste them into Google Flow." />
        <Button variant="hero" asChild><a href={FLOW_URL} target="_blank" rel="noopener noreferrer"><ExternalLink /> Open Google Flow</a></Button>
      </div>

      <section className="space-y-4 rounded-2xl glass p-5">
        <label className="block text-sm">
          <span className="mb-2 block font-semibold">Your story</span>
          <textarea value={story} onChange={(e) => setStory(e.target.value)} rows={4} maxLength={2000} aria-label="Story"
            placeholder="A young boy finds an old kite in his grandfather's attic. He runs to the hilltop. The wind lifts the kite high. His grandfather watches and smiles."
            className="w-full rounded-md border border-input bg-background/60 p-3 text-sm" />
          <span className="text-xs text-muted-foreground">Each sentence becomes one scene (up to 8).</span>
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm"><span className="mb-1 block">Main character (kept the same in every scene)</span>
            <Input value={settings.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="10-year-old boy, curly hair, red sweater" aria-label="Main character" /></label>
          <label className="text-sm"><span className="mb-1 block">Location</span>
            <Input value={settings.setting} onChange={(e) => set({ setting: e.target.value })} placeholder="Village in the Himalayan foothills" aria-label="Location" /></label>
        </div>
        <Chips label="Visual style" options={[...STYLES]} value={settings.style} onChange={(v) => set({ style: v as FlowStyle })} />
        <Chips label="Frame" options={["16:9", "9:16"]} value={settings.aspect} onChange={(v) => set({ aspect: v as FlowSettings["aspect"] })} />
        <div className="flex flex-wrap gap-2">
          <Button variant="hero" onClick={() => { const s = splitStory(story); if (!s.length) { toast.error("Write your story first."); return; } setScenes(s); }}><Wand2 /> Generate scene prompts</Button>
          {scenes.length > 0 && <Button variant="secondary" onClick={() => copy("all", prompts.map((p, i) => `Scene ${i + 1}: ${p}`).join("\n\n"))}>{copied === "all" ? <Check /> : <Copy />} Copy all scenes</Button>}
        </div>
      </section>

      {scenes.map((scene, i) => (
        <section key={scene.id} className="space-y-3 rounded-2xl glass p-5" aria-label={`Scene ${i + 1}`}>
          <div className="flex items-center gap-2">
            <h2 className="flex-1 font-semibold">Scene {i + 1}</h2>
            <Button size="sm" variant="hero" onClick={() => copy(scene.id, prompts[i]!)} aria-label={`Copy scene ${i + 1} prompt`}>{copied === scene.id ? <Check /> : <Copy />} {copied === scene.id ? "Copied" : "Copy prompt"}</Button>
            <Button size="icon" variant="ghost" onClick={() => setScenes((c) => c.filter((s) => s.id !== scene.id))} aria-label={`Delete scene ${i + 1}`}><Trash2 /></Button>
          </div>
          <Input value={scene.action} onChange={(e) => update(scene.id, { action: e.target.value })} aria-label={`Scene ${i + 1} action`} />
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm"><span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Camera</span>
              <select value={scene.camera} onChange={(e) => update(scene.id, { camera: e.target.value as CameraMove })} aria-label={`Scene ${i + 1} camera`} className="h-9 w-full rounded-md border border-input bg-background px-2">
                {Object.keys(CAMERA_MOVES).map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="text-sm"><span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Lighting</span>
              <select value={scene.lighting} onChange={(e) => update(scene.id, { lighting: e.target.value as Lighting })} aria-label={`Scene ${i + 1} lighting`} className="h-9 w-full rounded-md border border-input bg-background px-2">
                {Object.keys(LIGHTING).map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="text-sm"><span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Seconds</span>
              <select value={scene.duration} onChange={(e) => update(scene.id, { duration: Number(e.target.value) })} aria-label={`Scene ${i + 1} seconds`} className="h-9 w-full rounded-md border border-input bg-background px-2">
                {[4, 6, 8].map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
          </div>
          <p className="rounded-lg bg-background/60 p-3 text-sm leading-relaxed text-muted-foreground" data-testid="scene-prompt">{prompts[i]}</p>
        </section>
      ))}
      {scenes.length > 0 && scenes.length < 8 && (
        <Button variant="secondary" onClick={() => setScenes((c) => [...c, { id: crypto.randomUUID(), action: "Describe what happens in this scene", camera: "Static", lighting: "Golden hour", duration: 8 }])}><Plus /> Add scene</Button>
      )}
    </div>
  );
}
