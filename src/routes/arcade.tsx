import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageTitle } from "@/components/Shell";
import {
  Brain, Grid3X3, Puzzle, Hash, Shapes, CalendarDays,
  Lock, Trophy, Sparkles, Gamepad2, CircleDot
} from "lucide-react";

export const Route = createFileRoute("/arcade")({
  component: ArcadePage,
});

const games = [
  {
    id: "memory",
    title: "Memory Match",
    desc: "Test your memory by matching hidden pairs.",
    icon: Brain,
    color: "from-purple-500/20 to-pink-500/10",
    status: "PLAY NOW",
  },
  {
    id: "sudoku",
    title: "Sudoku",
    desc: "Complete the number grid using logic.",
    icon: Grid3X3,
    color: "from-blue-500/20 to-cyan-500/10",
    status: "PLAY NOW",
  },
  {
    id: "number",
    title: "Number Logic",
    desc: "Solve number patterns and puzzles.",
    icon: Hash,
    color: "from-orange-500/20 to-yellow-500/10",
    status: "PLAY NOW",
  },
  {
    id: "sliding",
    title: "Sliding Puzzle",
    desc: "Arrange the tiles in the correct order.",
    icon: Puzzle,
    color: "from-green-500/20 to-emerald-500/10",
    status: "PLAY NOW",
  },
  {
    id: "pattern",
    title: "Pattern Master",
    desc: "Find the missing shape in each pattern.",
    icon: Shapes,
    color: "from-pink-500/20 to-rose-500/10",
    status: "PLAY NOW",
  },
  {
    id: "daily",
    title: "Daily Brain Challenge",
    desc: "A fresh challenge every day.",
    icon: CalendarDays,
    color: "from-indigo-500/20 to-violet-500/10",
    status: "PLAY NOW",
  },
  {
    id: "2248",
    title: "2248 Number Merge",
    desc: "Connect matching numbers and merge them into bigger numbers.",
    icon: Hash,
    color: "from-cyan-500/20 to-blue-500/10",
    status: "PLAY NOW",
  },
  {
    id: "carrom",
    title: "Advanced Carrom",
    desc: "Realistic physics, queen, trick shots and challenging AI.",
    icon: CircleDot,
    color: "from-amber-500/20 to-orange-500/10",
    status: "PLAY NOW",
  },
  {
    id: "chess",
    title: "Chess",
    desc: "Challenge a friend in classic offline chess.",
    icon: Trophy,
    color: "from-amber-500/20 to-orange-500/10",
    status: "PLAY NOW",
  },
];

function ArcadePage() {
  const [difficulty, setDifficulty] = useState("Easy");
  const rewards = [20, 30, 40, 50, 75, 100, 150];
  const [rewardDay, setRewardDay] = useState(1);
  const [claimed, setClaimed] = useState(false);
  const [rewardXP, setRewardXP] = useState(0);
  const [cycleClaims, setCycleClaims] = useState<{ date: string; day: number }[]>([]);

  const getToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("manish-login-reward") || "{}");
      const today = getToday();
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const y = yesterdayDate;
      const yesterday = `${y.getFullYear()}-${String(y.getMonth()+1).padStart(2,"0")}-${String(y.getDate()).padStart(2,"0")}`;

      const streak = data.lastDate === yesterday
        ? Math.min(7, Math.max(1, Number(data.streak) || 1))
        : data.lastDate === today
          ? Math.min(7, Math.max(1, Number(data.streak) || 1))
          : 1;

      setRewardDay(streak);
      setClaimed(data.lastDate === today);
      if (data.lastDate !== today) {
        toast("Daily reward is ready!", {
          description: `Claim your Day ${streak} reward of ${rewards[streak - 1] ?? 20} XP.`,
        });
      }
      setRewardXP(Math.max(0, Number(data.totalXP) || 0));
      setCycleClaims(Array.isArray(data.cycleClaims) ? data.cycleClaims : []);
    } catch {
      setRewardDay(1);
      setClaimed(false);
      setRewardXP(0);
    }
  }, []);

  const claimDailyReward = () => {
    if (claimed) return;
    const today = getToday();
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const y = yesterdayDate;
    const yesterday = `${y.getFullYear()}-${String(y.getMonth()+1).padStart(2,"0")}-${String(y.getDate()).padStart(2,"0")}`;
    const old = JSON.parse(localStorage.getItem("manish-login-reward") || "{}");
    const previousStreak = Math.max(1, Number(old.streak) || 1);
    const day = old.lastDate === yesterday
      ? (previousStreak >= 7 ? 1 : previousStreak + 1)
      : 1;
    const amount = rewards[day - 1] ?? rewards[0] ?? 20;
    const previousClaims = day === 1 ? [] : (Array.isArray(old.cycleClaims) ? old.cycleClaims : []);
    const nextClaims = [...previousClaims, { date: today, day }];
    const total = Math.max(0, Number(old.totalXP) || 0) + amount;
    localStorage.setItem("manish-login-reward", JSON.stringify({
      lastDate: today, streak: day, totalXP: total,
      cycleClaims: nextClaims
    }));
    setRewardDay(day);
    setRewardXP(total);
    setCycleClaims(nextClaims);
    setClaimed(true);
    toast.success("Daily reward claimed!", {
      description: `You earned ${amount} XP.`,
    });
  };

  const [topRecords, setTopRecords] = useState<{ name: string; score: number }[]>([]);

  useEffect(() => {
    try {
      const records = [
        { name: "Memory Match", key: "memory" },
        { name: "Number Logic", key: "number" },
        { name: "Pattern Master", key: "pattern" },
      ];

      const scores = records.map(game => {
        const values = ["easy", "medium", "hard"].map(level =>
          Number(localStorage.getItem(`manish-${game.key}-best-${level}`) || 0)
        );
        return { name: game.name, score: Math.max(0, ...values) };
      });

      setTopRecords(scores.filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score).slice(0, 3));
    } catch {
      setTopRecords([]);
    }
  }, []);

  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (pathname !== "/arcade" && pathname !== "/arcade/") {
    return <Outlet />;
  }

  return (
    <div className="space-y-6">
      <PageTitle
        title="Brain Games Arcade"
        sub="Train your brain. Challenge yourself. Have fun."
      />

      <section className="rounded-2xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-yellow-500">DAILY LOGIN REWARD</p>
            <h2 className="mt-1 text-xl font-bold">Day {rewardDay} Reward 🎁</h2>
            <p className="text-xs text-muted-foreground">Total login XP: {rewardXP}</p>
          </div>
          <Trophy className="size-8 text-yellow-500" />
        </div>
        <div className="grid grid-cols-7 gap-1">
          {rewards.map((amount, index) => (
            <div key={index} className={`rounded-lg border p-2 text-center ${index + 1 === rewardDay ? "border-yellow-500 bg-yellow-500/15" : "bg-card"}`}>
              <p className="text-[10px] text-muted-foreground">D{index + 1}</p>
              <p className="text-xs font-bold">{amount}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {rewards.map((amount, index) => {
            const day = index + 1;
            const isDone = cycleClaims.some(item => item.day === day);
            const isToday = !claimed && rewardDay === day;
            return (
              <div key={day} className={`rounded-lg border p-2 text-center ${
                isDone ? "border-green-500/40 bg-green-500/10" :
                isToday ? "border-primary bg-primary/10" : "bg-card opacity-60"
              }`}>
                <p className="text-[10px] text-muted-foreground">Day {day}</p>
                <p className="text-xs font-bold">{amount} XP</p>
                <p className="mt-1 text-xs">{isDone ? "✓" : isToday ? "●" : "🔒"}</p>
              </div>
            );
          })}
        </div>
        <button onClick={claimDailyReward} disabled={claimed}
          className="w-full rounded-xl bg-yellow-500 px-4 py-3 text-sm font-bold text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50">
          {claimed ? "REWARD CLAIMED ✓" : `CLAIM ${rewards[rewardDay - 1]} XP`}
        </button>
      </section>

      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-violet-600/20 via-background to-blue-600/20 p-5 md:p-8">
        <div className="absolute -right-8 -top-8 opacity-10">
          <Gamepad2 className="size-48" />
        </div>
        <div className="relative">
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Sparkles className="size-5" />
            <span className="text-xs font-bold uppercase tracking-widest">MANISH AI ARCADE</span>
          </div>
          <h2 className="text-2xl font-bold md:text-3xl">Play Smart. Think Better.</h2>
          <p className="mt-2 max-w-lg text-sm text-muted-foreground">
            Explore fun puzzles, memory games and logic challenges.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <Trophy className="size-5 text-yellow-500" />
            <span className="text-sm">Your personal game journey starts here.</span>
          </div>
        </div>
      </div>

      <a href="/arcade/progress" className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 transition hover:bg-primary/10">
        <div className="flex items-center gap-3">
          <Trophy className="size-6 text-yellow-500" />
          <div>
            <p className="font-bold">My Progress & Achievements</p>
            <p className="text-xs text-muted-foreground">View your saved records and unlocked badges.</p>
          </div>
        </div>
        <span className="text-sm font-bold text-primary">VIEW →</span>
      </a>

      <a href="/arcade/leaderboard" className="block rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 via-background to-orange-500/5 p-4 transition hover:border-yellow-500/40">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="size-5 text-yellow-500" />
            <h2 className="font-bold">Personal Leaderboard</h2>
          </div>
          <span className="text-xs font-bold text-primary">VIEW ALL →</span>
        </div>
        {topRecords.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {topRecords.map((record, index) => (
              <div key={record.name} className="flex items-center gap-3 rounded-xl border bg-card/70 p-3">
                <span className={`text-lg font-black ${index === 0 ? "text-yellow-500" : "text-muted-foreground"}`}>
                  {index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉"}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{record.name}</p>
                  <p className="text-xs text-muted-foreground">{record.score} points</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Play a score-based game to see your top records here.</p>
        )}
      </a>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Choose Difficulty</h2>
          <span className="text-xs text-muted-foreground">Game settings</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {["Easy", "Medium", "Hard"].map((level) => (
            <button
              key={level}
              onClick={() => setDifficulty(level)}
              className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                difficulty === level
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-card hover:bg-secondary"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">All Brain Games</h2>
          <span className="text-xs text-muted-foreground">9 Games</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => {
            const Icon = game.icon;
            const available = ["memory", "sudoku", "number", "sliding", "pattern", "daily", "chess", "2248", "carrom"].includes(game.id);
            return (
              <div
                key={game.id}
                className={`rounded-2xl border bg-gradient-to-br ${game.color} p-4 transition hover:border-primary/50`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="grid size-12 place-items-center rounded-xl border bg-background/60">
                    <Icon className="size-6" />
                  </div>
                  {available ? (
                    <span className="rounded-full bg-primary/15 px-2 py-1 text-[10px] font-bold text-primary">
                      AVAILABLE
                    </span>
                  ) : (
                    <Lock className="size-4 text-muted-foreground" />
                  )}
                </div>
                <h3 className="font-bold">{game.title}</h3>
                <p className="mt-1 min-h-10 text-xs leading-relaxed text-muted-foreground">
                  {game.desc}
                </p>
                {available ? (
                  <Link
                    to={`/arcade/${game.id}` as any}
                    className="mt-4 flex w-full items-center justify-center rounded-lg border bg-background/60 py-2 text-xs font-bold transition hover:bg-primary hover:text-primary-foreground"
                  >
                    PLAY NOW →
                  </Link>
                ) : (
                  <button disabled className="mt-4 w-full rounded-lg border bg-background/60 py-2 text-xs font-bold opacity-50">
                    COMING SOON
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="rounded-xl border border-dashed p-4 text-center">
        <Trophy className="mx-auto mb-2 size-6 text-yellow-500" />
        <h3 className="font-semibold">Your Achievements</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Complete games, save your best records and unlock achievements.
        </p>
      </div>
    </div>
  );
}
