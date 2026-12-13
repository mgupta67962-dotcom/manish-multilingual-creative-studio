import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft, Trophy, Medal, Brain, Target, Star,
  Puzzle, Sparkles, CalendarDays, Crown
} from "lucide-react";

export const Route = createFileRoute("/arcade/leaderboard")({
  component: ArcadeLeaderboard,
});

type Entry = {
  id: string;
  name: string;
  value: number;
  label: string;
  detail: string;
  icon: typeof Trophy;
  lowerIsBetter?: boolean;
};

function ArcadeLeaderboard() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const result: Entry[] = [];
    const levels = ["easy", "medium", "hard"];

    try {
      const scoreGames = [
        { id: "memory", name: "Memory Match", icon: Brain },
        { id: "number", name: "Number Logic", icon: Star },
        { id: "pattern", name: "Pattern Master", icon: Sparkles },
      ];

      scoreGames.forEach(game => {
        let best = 0;
        let bestLevel = "";

        levels.forEach(level => {
          const value = Number(
            localStorage.getItem(`manish-${game.id}-best-${level}`) || 0
          );
          if (Number.isFinite(value) && value > best) {
            best = value;
            bestLevel = level;
          }
        });

        if (best > 0) {
          result.push({
            id: game.id,
            name: game.name,
            value: best,
            label: `${best} points`,
            detail: `${bestLevel} difficulty`,
            icon: game.icon,
          });
        }
      });

      let sudokuBest = 0;
      let sudokuLevel = "";
      levels.forEach(level => {
        const value = Number(
          localStorage.getItem(`manish-sudoku-best-${level}`) || 0
        );
        if (value > 0 && (!sudokuBest || value < sudokuBest)) {
          sudokuBest = value;
          sudokuLevel = level;
        }
      });

      if (sudokuBest > 0) {
        result.push({
          id: "sudoku",
          name: "Sudoku",
          value: sudokuBest,
          label: `${sudokuBest} seconds`,
          detail: `${sudokuLevel} difficulty · Fastest`,
          icon: Target,
          lowerIsBetter: true,
        });
      }

      const sliding = Number(
        localStorage.getItem("manish-sliding-best") || 0
      );
      if (sliding > 0) {
        result.push({
          id: "sliding",
          name: "Sliding Puzzle",
          value: sliding,
          label: `${sliding} moves`,
          detail: "Personal best",
          icon: Puzzle,
          lowerIsBetter: true,
        });
      }

      const today = new Date();
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      const daily = localStorage.getItem(`manish-daily-${date}`);
      if (daily) {
        const score = Number(JSON.parse(daily).score);
        if (Number.isFinite(score)) {
          result.push({
            id: "daily",
            name: "Daily Challenge",
            value: score,
            label: `${score}/100 points`,
            detail: "Today's challenge",
            icon: CalendarDays,
          });
        }
      }
    } catch {
      // Keep any records already loaded.
    }

    setEntries(result);
    setLoaded(true);
  }, []);

  const ranked = [...entries].sort((a, b) => {
    if (a.lowerIsBetter && b.lowerIsBetter) return a.value - b.value;
    if (a.lowerIsBetter) return 1;
    if (b.lowerIsBetter) return -1;
    return b.value - a.value;
  });

  const totalGames = ranked.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/arcade"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/15 via-background to-orange-500/10 p-6">
        <div className="flex items-center gap-2 text-yellow-500">
          <Trophy className="size-6" />
          <span className="text-xs font-bold uppercase tracking-widest">
            MANISH AI ARCADE
          </span>
        </div>
        <h1 className="mt-3 text-3xl font-black">Leaderboard</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your personal best game records and rankings.
        </p>
        <div className="mt-5 flex items-center gap-3">
          <div className="rounded-xl bg-background/70 p-3">
            <Crown className="size-6 text-yellow-500" />
          </div>
          <div>
            <p className="text-2xl font-black">{totalGames}/6</p>
            <p className="text-xs text-muted-foreground">Games with records</p>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Your Rankings</h2>
          <span className="text-xs text-muted-foreground">Personal best</span>
        </div>

        {!loaded ? (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Loading leaderboard...
          </div>
        ) : ranked.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <Trophy className="mx-auto mb-3 size-10 text-muted-foreground" />
            <h3 className="font-bold">No records yet</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Play a game to appear on your leaderboard.
            </p>
            <Link
              to="/arcade"
              className="mt-4 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
            >
              Play Games
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {ranked.map((entry, index) => {
              const Icon = entry.icon;
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 rounded-xl border bg-card p-4"
                >
                  <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                    index === 0 ? "bg-yellow-500/15 text-yellow-500" :
                    index === 1 ? "bg-slate-400/15 text-slate-400" :
                    index === 2 ? "bg-orange-500/15 text-orange-500" :
                    "bg-secondary text-muted-foreground"
                  }`}>
                    {index === 0 ? <Crown className="size-5" /> :
                     index === 1 ? <Medal className="size-5" /> :
                     <span className="font-black">#{index + 1}</span>}
                  </div>
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{entry.name}</p>
                    <p className="text-xs text-muted-foreground">{entry.detail}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black tabular-nums">{entry.label}</p>
                    <p className="text-xs text-muted-foreground">Best</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-dashed p-4 text-center">
        <Trophy className="mx-auto mb-2 size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">
          This is a personal leaderboard stored on this device. It is not a global ranking.
          Score-based games and time/move-based games are shown in separate ranking groups.
        </p>
      </div>
    </div>
  );
}
