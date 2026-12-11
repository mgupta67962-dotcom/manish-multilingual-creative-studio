import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, Search, Plus, Film, Image, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TemplateCanvas } from "@/components/TemplateCanvas";
import { TemplateEditor } from "@/components/TemplateEditor";
import { BUILTIN_TEMPLATES, customDesign, filterTemplates, IMAGE_CATEGORIES, rememberTemplate, VIDEO_CATEGORIES, type TemplateDesign, type TemplateKind } from "@/lib/templates";
import { emptyLibrary, readLibrary, saveCustom, writeLibrary, type StudioLibrary } from "@/lib/template-storage";
import { pageHead } from "@/lib/utils";
export const Route = createFileRoute("/templates")({ head: () => pageHead("AI Templates Studio", "Free editable image, social post and video templates. Personalise text, photos, colours and music, save your own designs and export without watermarks or login."), component: TemplatesStudio });
function TemplatesStudio() {
  const [kind, setKind] = useState<TemplateKind>("image");
  const [search, setSearch] = useState(""); const [category, setCategory] = useState("All"); const [view, setView] = useState("All templates");
  const [library, setLibrary] = useState(emptyLibrary); const libraryRef = useRef(library);
  const [loaded, setLoaded] = useState(false); const [error, setError] = useState("");
  const [editing, setEditing] = useState<TemplateDesign | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => { void readLibrary().then(value => { libraryRef.current = value; setLibrary(value); }).catch(cause => setError(cause.message)).finally(() => setLoaded(true)); }, []);
  function persist(next: StudioLibrary) {
    libraryRef.current = next; setLibrary(next);
    const pending = queue.current.catch(() => undefined).then(() => writeLibrary(next)); queue.current = pending; return pending;
  }
  function update(next: StudioLibrary) { void persist(next).catch(cause => setError(cause.message)); }
  function open(design: TemplateDesign) { setEditing(design); update({ ...libraryRef.current, recent: rememberTemplate(libraryRef.current.recent, design.id) }); window.scrollTo({ top: 0 }); }
  const categories = kind === "image" ? IMAGE_CATEGORIES : VIDEO_CATEGORIES;
  const items = filterTemplates([...library.custom, ...BUILTIN_TEMPLATES], kind, search, category, view, library.favourites, library.recent);
  useWebMCP({
    name: "read_visible_templates",
    description: "List the templates currently shown, respecting the selected type, category, search and collection.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    enabled: !editing,
    execute: () => runWebMCPTool("read_visible_templates", () => !loaded ? "Templates are still loading."
      : items.length ? items.map(item => `${item.id}: ${item.name} — ${item.category}, ${item.width} × ${item.height}`).join("\n")
      : "No templates are shown."),
  });
  if (editing) return <TemplateEditor key={editing.id} initial={editing} onBack={() => setEditing(null)} onSave={async design => { await persist(saveCustom(libraryRef.current, design)); }} />;
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase text-accent">Free Templates</p><h1 className="text-2xl font-bold md:text-3xl">AI Templates Studio</h1><p className="mt-2 text-sm text-muted-foreground">Your designs. Your story. No watermark, no subscription.</p></div><Button variant="hero" disabled={!loaded} onClick={() => open(customDesign(kind))}><Plus /> Create Your Own</Button></header>
    <div role="tablist" aria-label="Template type" className="grid grid-cols-2 gap-2 border-b pb-4">{([ ["image", "Image & Post Templates", Image], ["video", "Video Templates", Film] ] as const).map(([key, label, Icon]) => <Button key={key} role="tab" aria-selected={kind === key} variant={kind === key ? "secondary" : "ghost"} className="h-auto min-h-12 whitespace-normal" onClick={() => { setKind(key); setCategory("All"); }}><Icon className="shrink-0" /><span>{label}</span></Button>)}</div>
    <div className="flex flex-wrap gap-3"><div className="relative min-w-0 flex-1 basis-56"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search templates" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search templates…" className="pl-9" /></div><select aria-label="Template category" className="studio-select sm:max-w-64" value={category} onChange={e => setCategory(e.target.value)}><option value="All">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}<option>Custom</option></select></div>
    <div className="flex flex-wrap gap-1" aria-label="Template collections">{["All templates", "Favourites", "Recently used", "My templates"].map(value => <Button key={value} variant={view === value ? "secondary" : "ghost"} size="sm" aria-pressed={view === value} onClick={() => setView(value)}>{value}</Button>)}</div>
    {kind === "video" && <p className="text-sm text-muted-foreground">Template-based videos, not realistic AI footage. <Link to="/video" className="text-accent underline">Paid AI Video Studio <span aria-hidden="true">↗</span></Link></p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex items-center justify-between"><h2 className="font-semibold">{category === "All" ? view : category}</h2><span className="text-xs text-muted-foreground">{items.length} designs · All free</span></div>
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map(design => <article key={design.id} className="min-w-0 overflow-hidden rounded-lg border bg-card">
      <Button variant="ghost" className="block h-52 w-full rounded-none p-0" disabled={!loaded} aria-label={`Open ${design.name}`} onClick={() => open(design)}><TemplateCanvas design={design} thumbnail /></Button>
      <div className="p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="text-sm font-semibold">{design.name}</h3><p className="mt-1 text-xs text-muted-foreground">{design.category}</p></div><Button variant="ghost" size="icon" className={library.favourites.includes(design.id) ? "shrink-0 text-primary" : "shrink-0 text-muted-foreground"} title="Favourite template" aria-label={`Favourite ${design.name}`} aria-pressed={library.favourites.includes(design.id)} disabled={!loaded} onClick={() => update({ ...libraryRef.current, favourites: libraryRef.current.favourites.includes(design.id) ? libraryRef.current.favourites.filter(id => id !== design.id) : [...libraryRef.current.favourites, design.id] })}><Heart fill={library.favourites.includes(design.id) ? "currentColor" : "none"} /></Button></div><div className="mt-3 flex items-center justify-between"><span className="text-xs text-success">Free · {design.width} × {design.height}</span>{design.id.startsWith("custom-") && <Button variant="ghost" size="icon" aria-label={`Delete ${design.name}`} onClick={() => { if (window.confirm(`Delete saved template “${design.name}”?`)) update({ ...libraryRef.current, custom: libraryRef.current.custom.filter(item => item.id !== design.id), favourites: libraryRef.current.favourites.filter(id => id !== design.id), recent: libraryRef.current.recent.filter(id => id !== design.id) }); }}><Trash2 /></Button>}</div></div>
    </article>)}</div>
    {!items.length && <p className="py-12 text-center text-muted-foreground">{view === "My templates" ? "No saved templates yet." : "No templates match this selection."}</p>}
    <footer className="border-t pt-4 text-xs text-muted-foreground">Original studio graphics · Your uploads stay in this browser · Saved templates are available on this device</footer>
  </div>;
}