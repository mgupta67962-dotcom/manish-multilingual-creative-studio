import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Lightbulb, Trophy, RotateCcw, Zap } from "lucide-react";

export const Route = createFileRoute("/arcade/number")({
  component: NumberLogic,
});

type Question = {
  question: string;
  answer: number;
  options: number[];
  hint: string;
  explanation: string;
};

const QUESTIONS: Record<string, Question[]> = {
  easy: [
    { question: "2, 4, 6, 8, ?", answer: 10, options: [9, 10, 12, 14], hint: "Add 2 each time.", explanation: "Each number increases by 2." },
    { question: "5, 10, 15, 20, ?", answer: 25, options: [22, 24, 25, 30], hint: "Count in multiples of 5.", explanation: "Each step adds 5." },
    { question: "1, 4, 7, 10, ?", answer: 13, options: [12, 13, 14, 15], hint: "Look at the difference between numbers.", explanation: "Each number increases by 3." },
    { question: "3, 6, 12, 24, ?", answer: 48, options: [36, 42, 48, 50], hint: "Multiply by 2.", explanation: "Each number is double the previous one." },
    { question: "20, 18, 16, 14, ?", answer: 12, options: [10, 11, 12, 13], hint: "Numbers are decreasing.", explanation: "Subtract 2 each time." },
    { question: "1, 2, 4, 8, 16, ?", answer: 32, options: [24, 28, 30, 32], hint: "Every number is doubled.", explanation: "16 × 2 = 32." },
  ],
  medium: [
    { question: "2, 6, 12, 20, 30, ?", answer: 42, options: [36, 40, 42, 44], hint: "Differences are increasing.", explanation: "Add 4, 6, 8, 10, then 12." },
    { question: "1, 1, 2, 3, 5, 8, ?", answer: 13, options: [11, 12, 13, 15], hint: "Add the previous two numbers.", explanation: "5 + 8 = 13. This is the Fibonacci pattern." },
    { question: "100, 90, 81, 73, 66, ?", answer: 60, options: [58, 59, 60, 61], hint: "Subtract 10, then 9, then 8...", explanation: "Subtract 7 next, giving 59? Check: 100−10=90, −9=81, −8=73, −7=66, −6=60." },
    { question: "3, 9, 27, 81, ?", answer: 243, options: [162, 189, 216, 243], hint: "Multiply by 3.", explanation: "81 × 3 = 243." },
    { question: "4, 9, 16, 25, 36, ?", answer: 49, options: [42, 45, 48, 49], hint: "Think of square numbers.", explanation: "These are 2², 3², 4², 5², 6² and 7²." },
    { question: "2, 5, 11, 23, 47, ?", answer: 95, options: [89, 93, 95, 97], hint: "Multiply by 2 and add 1.", explanation: "47 × 2 + 1 = 95." },
  ],
  hard: [
    { question: "1, 8, 27, 64, 125, ?", answer: 216, options: [196, 200, 216, 225], hint: "Think of cubes.", explanation: "These are 1³, 2³, 3³, 4³, 5³ and 6³." },
    { question: "2, 3, 5, 9, 17, 33, ?", answer: 65, options: [49, 63, 64, 65], hint: "The differences double.", explanation: "Add 1, 2, 4, 8, 16, then 32. Answer: 65." },
    { question: "1, 4, 13, 40, 121, ?", answer: 364, options: [242, 360, 364, 366], hint: "Multiply by 3 and add 1.", explanation: "121 × 3 + 1 = 364." },
    { question: "2, 12, 36, 80, 150, ?", answer: 252, options: [200, 216, 240, 252], hint: "Try n² × (n + 1).", explanation: "The pattern is n²(n+1): 1²×2, 2²×3, ... 6²×7 = 252." },
    { question: "7, 14, 28, 56, 112, ?", answer: 224, options: [196, 210, 220, 224], hint: "Each number is multiplied by 2.", explanation: "112 × 2 = 224." },
    { question: "3, 4, 7, 11, 18, 29, ?", answer: 47, options: [42, 45, 47, 50], hint: "Add the previous two terms.", explanation: "18 + 29 = 47." },
  ],
};

function NumberLogic() {
  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const requested = params.get("difficulty") || "easy";
  const initialLevel = ["easy", "medium", "hard"].includes(requested) ? requested : "easy";

  const [level, setLevel] = useState(initialLevel);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState(0);

  const questions = QUESTIONS[level]!;
  const current = questions[index]!;
  const correct = selected === current.answer;

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(`manish-number-best-${level}`) || 0));
    } catch {
      setBest(0);
    }
  }, [level]);

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [finished]);

  function restart(nextLevel = level) {
    setLevel(nextLevel);
    setIndex(0);
    setScore(0);
    setSeconds(0);
    setSelected(null);
    setHintUsed(false);
    setFinished(false);
  }

  function chooseAnswer(value: number) {
    if (selected !== null || finished) return;
    setSelected(value);

    if (value === current.answer) {
      setScore(s => s + (hintUsed ? 5 : 10));
    }
  }

  function nextQuestion() {
    if (index + 1 >= questions.length) {
      setFinished(true);
      const finalScore = score;
      try {
        const key = `manish-number-best-${level}`;
        const old = Number(localStorage.getItem(key) || 0);
        if (finalScore > old) {
          localStorage.setItem(key, String(finalScore));
          setBest(finalScore);
        }
      } catch {
        // Game remains playable without storage.
      }
      return;
    }
    setIndex(i => i + 1);
    setSelected(null);
    setHintUsed(false);
  }

  const time = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-orange-500/15 via-background to-yellow-500/10 p-5">
        <div className="flex items-center gap-2 text-primary">
          <Zap className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Logic Challenge</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Number Logic</h1>
        <p className="mt-1 text-sm text-muted-foreground">Find the hidden pattern and complete the series.</p>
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
          <Zap className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold">{index + 1}/{questions.length}</p>
          <p className="text-xs text-muted-foreground">Question</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl border bg-card p-1">
          {(["easy", "medium", "hard"] as const).map(item => (
            <button key={item} onClick={() => restart(item)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize ${level === item ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {item}
            </button>
          ))}
        </div>
        <button onClick={() => restart()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-secondary">
          <RotateCcw className="size-4" /> Restart
        </button>
      </div>

      {!finished ? (
        <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Find the missing number</span>
            <span className="text-xs text-muted-foreground">{level.toUpperCase()}</span>
          </div>

          <div className="rounded-xl bg-secondary/60 p-6 text-center">
            <p className="text-xs text-muted-foreground">NUMBER SERIES</p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-wider sm:text-3xl">{current.question}</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {current.options.map(option => (
              <button key={option} onClick={() => chooseAnswer(option)} disabled={selected !== null}
                className={`rounded-xl border p-4 text-xl font-bold transition ${
                  selected === option
                    ? correct ? "border-green-500 bg-green-500/15 text-green-500" : "border-red-500 bg-red-500/10 text-red-500"
                    : selected !== null && option === current.answer
                      ? "border-green-500 bg-green-500/10 text-green-500"
                      : "bg-background hover:border-primary hover:bg-primary/10"
                }`}>
                {option}
              </button>
            ))}
          </div>

          {selected !== null && (
            <div className={`rounded-xl p-3 text-sm ${correct ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"}`}>
              <p className="font-bold">{correct ? "Correct! + " + (hintUsed ? 5 : 10) + " points" : "Incorrect answer"}</p>
              <p className="mt-1 text-foreground/80">{current.explanation}</p>
            </div>
          )}

          {hintUsed && selected === null && (
            <p className="rounded-lg bg-primary/10 p-3 text-sm text-primary">{current.hint}</p>
          )}

          <div className="flex flex-wrap justify-between gap-2">
            <button onClick={() => setHintUsed(true)} disabled={hintUsed || selected !== null}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm hover:bg-secondary disabled:opacity-40">
              <Lightbulb className="size-4" /> Hint (-5 points)
            </button>
            {selected !== null && (
              <button onClick={nextQuestion} className="rounded-xl bg-primary px-5 py-2 text-sm font-bold text-primary-foreground">
                {index + 1 === questions.length ? "Finish Game" : "Next Question →"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-green-500/40 bg-green-500/10 p-6 text-center">
          <Trophy className="mx-auto mb-3 size-10 text-yellow-500" />
          <h2 className="text-2xl font-bold">Challenge Complete! 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">You finished all {questions.length} questions.</p>
          <div className="my-5 grid grid-cols-3 gap-2">
            <div><p className="text-2xl font-bold">{score}</p><p className="text-xs text-muted-foreground">Score</p></div>
            <div><p className="text-2xl font-bold">{time}</p><p className="text-xs text-muted-foreground">Time</p></div>
            <div><p className="text-2xl font-bold">{best}</p><p className="text-xs text-muted-foreground">Best</p></div>
          </div>
          <button onClick={() => restart()} className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">Play Again</button>
        </div>
      )}
    </div>
  );
}
