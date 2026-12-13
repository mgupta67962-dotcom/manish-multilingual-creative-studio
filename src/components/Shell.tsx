import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { Home, MessageSquare, ImagePlus, Wand2, Film, Clapperboard, Sparkles as Enh, FolderHeart, Upload, Images, ScrollText, LayoutTemplate, Menu, Settings, Gamepad2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export const TOOLS = [
  { to: "/chat", label: "AI Chat", icon: MessageSquare, desc: "Hindi, English & Hinglish chat" },
  { to: "/advanced-chat", label: "Advanced AI Chat", icon: Enh, desc: "Advanced chat with image, voice and camera tools" },
  { to: "/image", label: "Image Generator", icon: ImagePlus, desc: "Text to image in 4 styles" },
  { to: "/edit", label: "Image Editor", icon: Wand2, desc: "Edit, remove or replace backgrounds" },
  { to: "/enhance", label: "Photo Enhancer", icon: Enh, desc: "Sharpen, denoise and upscale" },
  { to: "/video", label: "Video Studio", icon: Film, desc: "Image-to-video motion & text-to-video" },
  { to: "/free-video-maker", label: "Free Video Maker", icon: Images, desc: "Photos, captions & music — always free" },
  { to: "/templates", label: "Templates Studio", icon: LayoutTemplate, desc: "Free image, post & video designs — make them yours" },
  { to: "/flow-studio", label: "Flow Prompts", icon: ScrollText, desc: "Scene-by-scene prompts for Google Flow" },
  { to: "/editor", label: "Video Editor", icon: Clapperboard, desc: "Trim, merge, filters, captions" },
  { to: "/gallery", label: "My Creations", icon: FolderHeart, desc: "Saved images and videos" },
  { to: "/arcade", label: "Brain Games", icon: Gamepad2, desc: "Smart brain games and daily challenges" },
] as const;

const NAV = [{ to: "/", label: "Home", icon: Home }, ...TOOLS.filter((t) => ["/chat", "/image", "/video", "/gallery", "/arcade"].includes(t.to)), { to: "/settings", label: "Settings", icon: Settings }];

export function Shell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen pb-24 md:pb-0">
      <header className="sticky top-0 z-30 glass border-x-0 border-t-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-brand font-display text-sm font-bold shadow-glow">M</span>
            <span className="font-display text-lg font-bold tracking-tight">MANISH <span className="text-gradient">AI</span></span>
          </Link>
          <nav className="hidden flex-wrap justify-end gap-1 xl:flex">
            {TOOLS.map((t) => (
              <Link key={t.to} to={t.to} className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground" activeProps={{ className: "bg-secondary text-foreground" }}>{t.label}</Link>
            ))}
          <Link to="/settings" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground" activeProps={{ className: "bg-secondary text-foreground" }}>Settings</Link>
          </nav>
          <Button variant="ghost" size="icon" className="xl:hidden" aria-label="All studio tools" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}><Menu /></Button>
        </div>
        {menuOpen && <nav aria-label="All studio tools" className="grid grid-cols-2 gap-1 border-t px-4 py-3 xl:hidden">{TOOLS.map(t => <Button key={t.to} variant="ghost" asChild className="h-auto justify-start whitespace-normal text-left"><Link to={t.to} onClick={() => setMenuOpen(false)}><t.icon className="shrink-0" />{t.label}</Link></Button>)}</nav>}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 animate-rise">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 glass border-x-0 border-b-0 md:hidden">
        <div className="grid grid-cols-7">
          {NAV.map((t) => (
            <Link key={t.to} to={t.to} activeOptions={{ exact: t.to === "/" }} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground" activeProps={{ className: "text-foreground" }}>
              <t.icon className="size-5" />{t.label.split(" ")[0]}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function PageTitle({ title, sub, note }: { title: string; sub: string; note?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      <p className="mt-1 text-muted-foreground">{sub}</p>
      {note && <p className="mt-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">{note}</p>}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-sm text-muted-foreground">
      <div className="size-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />{label}
    </div>
  );
}

export function BeforeAfter({ before, after }: { before: string; after: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:20px_20px]">
      <img src={after} alt="After" className="block w-full" />
      <div className="ba-before absolute inset-0 overflow-hidden" style={{ clipPath: "inset(0 50% 0 0)" }}>
        <img src={before} alt="Before" className="block h-full w-full object-contain" />
      </div>
      <input type="range" min={0} max={100} defaultValue={50} aria-label="Compare before and after"
        className="absolute inset-x-0 bottom-3 mx-auto w-4/5 accent-primary"
        onChange={(e) => { const el = e.currentTarget.parentElement!.querySelector<HTMLElement>(".ba-before")!; el.style.clipPath = `inset(0 ${100 - +e.currentTarget.value}% 0 0)`; }} />
      <span className="absolute left-2 top-2 rounded bg-background/70 px-2 py-0.5 text-xs">Before</span>
      <span className="absolute right-2 top-2 rounded bg-background/70 px-2 py-0.5 text-xs">After</span>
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

export function UploadBox({ onFile }: { onFile: (f: File) => void }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-sm text-muted-foreground transition hover:border-primary">
      <Upload className="size-6" /> Tap to upload a photo
      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </label>
  );
}

