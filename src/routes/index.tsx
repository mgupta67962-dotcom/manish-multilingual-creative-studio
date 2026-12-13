import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { TOOLS } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => pageHead("Your All-in-One AI Creation Studio", "Chat, generate and edit images, animate photos and edit videos with MANISH X AI. No sign up needed."),
  component: Index,
});

function Index() {
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl glass p-6 md:p-12">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-brand opacity-40 blur-3xl animate-float" />
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">No sign up · Free to start</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-6xl">MANISH <span className="text-gradient">AI</span></h1>
        <p className="mt-3 max-w-lg text-lg text-muted-foreground">Your All-in-One AI Creation Studio.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="hero" size="lg" asChild><Link to="/chat">Start chatting <ArrowRight /></Link></Button>
          <Button variant="secondary" size="lg" asChild><Link to="/image">Create an image</Link></Button>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t, i) => (
          <Link key={t.to} to={t.to} style={{ animationDelay: `${i * 60}ms` }}
            className="group animate-rise rounded-2xl glass p-5 transition hover:-translate-y-1 hover:shadow-glow">
            <span className="grid size-11 place-items-center rounded-xl bg-brand"><t.icon className="size-5" /></span>
            <h2 className="mt-4 text-lg font-semibold">{t.label}</h2>
            <p className="text-sm text-muted-foreground">{t.desc}</p>
          </Link>
        ))}
      </section>
      <section className="rounded-2xl glass p-5 text-sm text-muted-foreground">
        <h2 className="mb-2 text-base font-semibold text-foreground">Usage limits</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Chat uses free OpenRouter models, which have daily and per-minute limits.</li>
          <li>Image creation and editing use a small free monthly AI allowance. It is not unlimited.</li>
          <li>AI video models show their paid cost before you confirm. Free Video Maker, photo motion, text animation and video editing run free in your browser.</li>
          <li>Creations are saved only in this browser on this device. There is no cloud account.</li>
        </ul>
      </section>
    </div>
  );
}
