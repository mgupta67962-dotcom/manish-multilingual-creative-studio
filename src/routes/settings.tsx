import { createFileRoute } from "@tanstack/react-router";
import { Check, Palette, Settings2 } from "lucide-react";
import { PageTitle } from "@/components/Shell";
import { THEMES, useTheme } from "@/components/ThemeProvider";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

const previews: Record<string, string> = {
  "gemini-light": "linear-gradient(120deg,#9b72f2,#f09acb,#79baff)",
  midnight: "linear-gradient(120deg,#7c3aed,#312e81,#09090b)",
  aurora: "linear-gradient(120deg,#22d3ee,#3b82f6,#8b5cf6)",
  sunset: "linear-gradient(120deg,#fb923c,#f472b6,#a78bfa)",
  dynamic: "linear-gradient(120deg,#8b5cf6,#06b6d4,#ec4899)",
};

function SettingsPage() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle
        title="Settings"
        sub="Personalize your MANISH X AI experience."
      />

      <section className="glass rounded-2xl p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <Palette className="size-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold">Appearance & Themes</h2>
            <p className="text-sm text-muted-foreground">Choose a theme for the entire website.</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {THEMES.map((item) => {
            const selected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "border-primary bg-primary/10 shadow-glow"
                    : "border-border hover:border-primary/50 hover:bg-secondary/50"
                }`}
              >
                <div
                  className="mb-3 h-20 rounded-lg border border-white/10"
                  style={{ background: previews[item.id] }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{item.name}</span>
                  {selected && <Check className="size-5 text-primary" />}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="glass mt-4 flex items-center gap-3 rounded-2xl p-4">
        <Settings2 className="size-5 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">Theme saved automatically</p>
          <p className="text-xs text-muted-foreground">Your selection stays saved on this device.</p>
        </div>
      </section>
    </div>
  );
}
