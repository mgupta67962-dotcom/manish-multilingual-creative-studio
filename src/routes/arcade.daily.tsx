import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, Clock, Trophy, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/arcade/daily")({
  component: DailyChallenge,
});

const QUESTIONS = [
  { q: "What comes next? 2, 4, 8, 16, ?", options: ["24", "30", "32", "36"], answer: "32", explanation: "Each number is multiplied by 2." },
  { q: "Which one does not belong?", options: ["Triangle", "Square", "Circle", "Cube"], answer: "Cube", explanation: "Cube is a 3D object; the others are 2D shapes." },
  { q: "If 5 machines make 5 items in 5 minutes, how long do 10 machines take to make 10 items?", options: ["5 minutes", "10 minutes", "15 minutes", "20 minutes"], answer: "5 minutes", explanation: "Each machine makes one item in 5 minutes." },
  { q: "Find the missing number: 3, 6, 11, 18, 27, ?", options: ["36", "38", "40", "42"], answer: "38", explanation: "The differences are +3, +5, +7, +9, then +11." },
  { q: "A clock shows 3:15. What is the angle between its hands?", options: ["0°", "7.5°", "15°", "30°"], answer: "7.5°", explanation: "At 3:15, the minute hand is at 90° and the hour hand is at 97.5°. Difference = 7.5°." },
];

function DailyChallenge() {
  const getLocalDate = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const today = getLocalDate();
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState(0);
  const [alreadyPlayed, setAlreadyPlayed] = useState(false);

  const current = QUESTIONS[index]!;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`manish-daily-${today}`);
      if (saved) {
        const data = JSON.parse(saved);
        setAlreadyPlayed(true);
        setBest(Number(data.score) || 0);
      }
    } catch {
      // Continue if storage is unavailable.
    }
  }, [today]);

  useEffect(() => {
    if (finished || alreadyPlayed) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [finished, alreadyPlayed]);

  function choose(option: string) {
    if (selected !== null || finished || alreadyPlayed) return;
    setSelected(option);
    if (option === current.answer) setScore(s => s + 20);
  }

  function next() {
    if (index < QUESTIONS.length - 1) {
      setIndex(i => i + 1);
      setSelected(null);
      return;
    }

    setFinished(true);
    const finalScore = score;
    setBest(finalScore);
    try {
      localStorage.setItem(`manish-daily-${today}`, JSON.stringify({
        score: finalScore,
        completedAt: new Date().toISOString(),
      }));

      const streakKey = "manish-daily-streak";
      const savedStreak = JSON.parse(localStorage.getItem(streakKey) || "{}");
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getLocalDate(yesterdayDate);
      const lastDate = String(savedStreak.lastCompletedDate || "");
      const previousStreak = Number(savedStreak.currentStreak) || 0;

      const currentStreak = lastDate === today
        ? Math.max(1, previousStreak)
        : lastDate === yesterday
          ? previousStreak + 1
          : 1;

      const longestStreak = Math.max(
        Number(savedStreak.longestStreak) || 0,
        currentStreak
      );

      localStorage.setItem(streakKey, JSON.stringify({
        currentStreak,
        longestStreak,
        lastCompletedDate: today,
      }));
      setAlreadyPlayed(true);
    } catch {
      // Keep the result visible for this session.
    }
  }

  function restart() {
    setIndex(0);
    setScore(0);
    setSelected(null);
    setSeconds(0);
    setFinished(false);
  }

  const time = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  const correct = selected === current.answer;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/15 via-background to-orange-500/10 p-5">
        <div className="flex items-center gap-2 text-amber-500">
          <CalendarDays className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">One Challenge Every Day</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Daily Brain Challenge</h1>
        <p className="mt-1 text-sm text-muted-foreground">Five questions. One daily attempt. Test your thinking.</p>
        <p className="mt-3 text-xs font-semibold text-muted-foreground">{today}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3 text-center">
          <Clock className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold tabular-nums">{time}</p>
          <p className="text-xs text-muted-foreground">Time</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Trophy className="mx-auto mb-1 size-4 text-yellow-500" />
          <p className="text-lg font-bold">{score}</p>
          <p className="text-xs text-muted-foreground">Score</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <CalendarDays className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold">{index + 1}/5</p>
          <p className="text-xs text-muted-foreground">Questions</p>
        </div>
      </div>

      {alreadyPlayed && !finished ? (
        <div className="rounded-2xl border bg-card p-6 text-center">
          <Trophy className="mx-auto mb-3 size-10 text-yellow-500" />
          <h2 className="text-xl font-bold">Today's Challenge Completed</h2>
          <p className="mt-2 text-sm text-muted-foreground">Your daily score has been saved.</p>
          <p className="my-4 text-4xl font-black">{best}<span className="text-base font-normal text-muted-foreground"> / 100</span></p>
          <p className="text-sm text-muted-foreground">Come back tomorrow for a new attempt.</p>
        </div>
      ) : finished ? (
        <div className="rounded-2xl border border-green-500/30 bg-green-500/10 p-6 text-center">
          <Trophy className="mx-auto mb-3 size-10 text-yellow-500" />
          <h2 className="text-2xl font-bold">Challenge Completed!</h2>
          <p className="mt-2 text-sm text-muted-foreground">You finished today's five questions.</p>
          <p className="my-5 text-5xl font-black">{score}<span className="text-lg font-normal text-muted-foreground"> / 100</span></p>
          <p className="text-sm text-muted-foreground">Time taken: {time}</p>
          <p className="mt-4 text-sm">Your score is saved for today.</p>
          <Link to="/arcade" className="mt-5 inline-flex rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">Back to Games</Link>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Daily Question {index + 1}</p>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">20 points</span>
          </div>

          <h2 className="text-lg font-bold leading-relaxed">{current.q}</h2>

          <div className="grid gap-2">
            {current.options.map((option, i) => (
              <button key={option} onClick={() => choose(option)} disabled={selected !== null}
                className={`rounded-xl border p-4 text-left text-sm font-semibold transition ${
                  selected === option
                    ? correct ? "border-green-500 bg-green-500/10" : "border-red-500 bg-red-500/10"
                    : selected !== null && option === current.answer
                      ? "border-green-500 bg-green-500/10"
                      : "hover:border-primary hover:bg-primary/5"
                }`}>
                <span className="mr-3 text-muted-foreground">{String.fromCharCode(65 + i)}.</span>{option}
              </button>
            ))}
          </div>

          {selected !== null && (
            <div className={`rounded-xl p-3 text-sm ${correct ? "bg-green-500/10" : "bg-red-500/10"}`}>
              <p className="font-bold">{correct ? "Correct! +20 points" : "Incorrect. No points this time."}</p>
              <p className="mt-1 text-muted-foreground">{current.explanation}</p>
            </div>
          )}

          {selected !== null && (
            <button onClick={next} className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
              {index === QUESTIONS.length - 1 ? "Finish Challenge" : "Next Question →"}
            </button>
          )}
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">Your daily attempt is stored on this device.</p>
    </div>
  );
}
