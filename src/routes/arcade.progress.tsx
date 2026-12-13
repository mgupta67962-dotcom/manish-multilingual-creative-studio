import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft, Trophy, Target, Brain, Star, Medal,
  CalendarDays, Clock, Puzzle, Sparkles
} from "lucide-react";

export const Route = createFileRoute("/arcade/progress")({
  component: ArcadeProgress,
});

const LEVELS = ["easy", "medium", "hard"];

function ArcadeProgress() {
  const [records, setRecords] = useState<Record<string, number[]>>({});
  const [dailyScore, setDailyScore] = useState<number | null>(null);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);

  useEffect(() => {
    const data: Record<string, number[]> = {};

    try {
      const readLevels = (game: string) =>
        LEVELS.map(level => {
          const value = Number(localStorage.getItem(`manish-${game}-best-${level}`) || 0);
          return Number.isFinite(value) && value > 0 ? value : 0;
        });

      data["memory"] = readLevels("memory");
      data["number"] = readLevels("number");
      data["pattern"] = readLevels("pattern");

      const sudoku = Number(localStorage.getItem("manish-sudoku-best-easy") || 0);
      data["sudoku"] = [sudoku > 0 ? sudoku : 0];

      const sliding = Number(localStorage.getItem("manish-sliding-best") || 0);
      data["sliding"] = [sliding > 0 ? sliding : 0];

      const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      };
      const today = formatDate(new Date());
      const daily = localStorage.getItem(`manish-daily-${today}`);
      if (daily) {
        const parsed = JSON.parse(daily);
        const score = Number(parsed.score);
        if (Number.isFinite(score)) setDailyScore(score);
      }

      const streakData = JSON.parse(
        localStorage.getItem("manish-daily-streak") || "{}"
      );
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const lastDate = String(streakData.lastCompletedDate || "");
      const active = lastDate === today || lastDate === formatDate(yesterdayDate);

      setCurrentStreak(
        active ? Math.max(0, Number(streakData.currentStreak) || 0) : 0
      );
      setLongestStreak(
        Math.max(0, Number(streakData.longestStreak) || 0)
      );
    } catch {
      // Show available records if storage access fails.
    }

    setRecords(data);
  }, []);

  const games = [
    { id: "memory", name: "Memory Match", icon: Brain, type: "score" },
    { id: "sudoku", name: "Sudoku", icon: Target, type: "time" },
    { id: "number", name: "Number Logic", icon: Star, type: "score" },
    { id: "sliding", name: "Sliding Puzzle", icon: Puzzle, type: "moves" },
    { id: "pattern", name: "Pattern Master", icon: Sparkles, type: "score" },
    { id: "daily", name: "Daily Challenge", icon: CalendarDays, type: "daily" },
  ];

  const recordedGames = games.filter(game => {
    if (game.id === "daily") return dailyScore !== null;
    return (records[game.id] || []).some(value => value > 0);
  });

  const scoreGames = ["memory", "number", "pattern"];
  const totalBestPoints = scoreGames.reduce(
    (sum, id) => sum + Math.max(0, ...(records[id] || [])), 0
  );

  const achievements = [
    {
      name: "3-Day Streak",
      description: "Complete Daily Challenge 3 days in a row.",
      unlocked: currentStreak >= 3 || longestStreak >= 3,
      icon: CalendarDays,
    },
    {
      name: "7-Day Streak",
      description: "Maintain a 7-day daily challenge streak.",
      unlocked: currentStreak >= 7 || longestStreak >= 7,
      icon: Trophy,
    },
    {
      name: "14-Day Streak",
      description: "Maintain a 14-day daily challenge streak.",
      unlocked: currentStreak >= 14 || longestStreak >= 14,
      icon: Medal,
    },
    {
      name: "30-Day Streak",
      description: "Reach a 30-day daily challenge streak.",
      unlocked: currentStreak >= 30 || longestStreak >= 30,
      icon: Star,
    },
    {
      name: "First Record",
      description: "Save your first game record.",
      unlocked: recordedGames.length >= 1,
      icon: Star,
    },
    {
      name: "Brain Explorer",
      description: "Save records in 3 different games.",
      unlocked: recordedGames.length >= 3,
      icon: Brain,
    },
    {
      name: "All-Rounder",
      description: "Save records in 5 different games.",
      unlocked: recordedGames.length >= 5,
      icon: Medal,
    },
    {
      name: "Daily Challenger",
      description: "Complete today's daily challenge.",
      unlocked: dailyScore !== null,
      icon: CalendarDays,
    },
    {
      name: "High Scorer",
      description: "Earn at least 100 points in a saved score record.",
      unlocked: scoreGames.some(id => (records[id] || []).some(value => value >= 100)),
      icon: Trophy,
    },
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;
  const totalXP = unlockedCount * 100;
  const playerLevel = Math.floor(totalXP / 500) + 1;
  const currentLevelXP = totalXP % 500;
  const xpProgress = (currentLevelXP / 500) * 100;

  function bestValue(id: string, type: string) {
    if (type === "daily") return dailyScore === null ? "Not played today" : `${dailyScore}/100`;
    const values = (records[id] || []).filter(value => value > 0);
    if (!values.length) return "No record yet";
    const best = type === "time" || type === "moves"
      ? Math.min(...values)
      : Math.max(...values);
    if (type === "time") return `${best}s`;
    if (type === "moves") return `${best} moves`;
    return `${best} points`;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-violet-500/15 via-background to-blue-500/10 p-5 sm:p-7">
        <div className="flex items-center gap-2 text-primary">
          <Trophy className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">MANISH AI ARCADE</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">My Progress & Achievements</h1>
        <p className="mt-2 text-sm text-muted-foreground">Your saved game records and milestones.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <Trophy className="mb-2 size-5 text-yellow-500" />
          <p className="text-2xl font-bold">{totalBestPoints}</p>
          <p className="text-xs text-muted-foreground">Combined best scores*</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <Target className="mb-2 size-5 text-primary" />
          <p className="text-2xl font-bold">{recordedGames.length}/6</p>
          <p className="text-xs text-muted-foreground">Games with records</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <Medal className="mb-2 size-5 text-amber-500" />
          <p className="text-2xl font-bold">{achievements.filter(a => a.unlocked).length}/{achievements.length}</p>
          <p className="text-xs text-muted-foreground">Achievements unlocked</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <CalendarDays className="mb-2 size-5 text-orange-500" />
          <p className="text-2xl font-bold">{currentStreak} days</p>
          <p className="text-xs text-muted-foreground">Current streak 🔥</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <Trophy className="mb-2 size-5 text-yellow-500" />
          <p className="text-2xl font-bold">{longestStreak} days</p>
          <p className="text-xs text-muted-foreground">Longest streak</p>
        </div>
      </div>

      <Link
        to="/arcade/leaderboard"
        className="flex items-center justify-between rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 transition hover:bg-yellow-500/10"
      >
        <div className="flex items-center gap-3">
          <Trophy className="size-6 text-yellow-500" />
          <div>
            <p className="font-bold">Personal Leaderboard</p>
            <p className="text-xs text-muted-foreground">View your best game rankings.</p>
          </div>
        </div>
        <span className="text-sm font-bold text-primary">VIEW →</span>
      </Link>

      <section className="rounded-2xl border border-primary/25 bg-gradient-to-br from-violet-500/10 to-blue-500/10 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">PLAYER LEVEL</p>
            <h2 className="mt-1 text-3xl font-black">Level {playerLevel}</h2>
          </div>
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/10">
            <Trophy className="size-7 text-yellow-500" />
          </div>
        </div>
        <div className="flex justify-between text-sm">
          <span className="font-semibold">{totalXP} XP earned</span>
          <span className="text-muted-foreground">{currentLevelXP}/500 XP</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all" style={{ width: `${xpProgress}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">{500 - currentLevelXP} XP to reach Level {playerLevel + 1}. Each unlocked achievement gives 100 XP.</p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Game Records</h2>
          <span className="text-xs text-muted-foreground">Saved on this device</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {games.map(game => {
            const Icon = game.icon;
            const value = bestValue(game.id, game.type);
            const hasRecord = value !== "No record yet" && value !== "Not played today";
            return (
              <div key={game.id} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{game.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{value}</p>
                </div>
                {hasRecord && <span className="text-xs font-bold text-green-500">RECORDED</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Achievements</h2>
          <span className="text-xs text-muted-foreground">Unlock by playing</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {achievements.map(item => {
            const Icon = item.icon;
            return (
              <div key={item.name} className={`flex items-center gap-3 rounded-xl border p-4 ${item.unlocked ? "border-yellow-500/30 bg-yellow-500/5" : "bg-card opacity-60"}`}>
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary">
                  <Icon className={`size-5 ${item.unlocked ? "text-yellow-500" : "text-muted-foreground"}`} />
                </div>
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                </div>
                <span className="ml-auto text-xs font-bold">{item.unlocked ? "UNLOCKED" : "LOCKED"}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="rounded-xl border border-dashed p-4 text-center">
        <Clock className="mx-auto mb-2 size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">*Combined best scores add the highest saved scores from Memory Match, Number Logic and Pattern Master. Sudoku and Sliding Puzzle records are shown separately.</p>
      </div>
    </div>
  );
}
