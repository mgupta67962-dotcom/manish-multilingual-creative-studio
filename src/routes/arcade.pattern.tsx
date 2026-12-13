import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Trophy, Lightbulb, RotateCcw, Shapes } from "lucide-react";

export const Route = createFileRoute("/arcade/pattern")({
  component: PatternMaster,
});

type Question = {
  sequence: string;
  answer: string;
  options: string[];
  hint: string;
  explanation: string;
};

const QUESTIONS: Record<string, Question[]> = {
  easy: [
    { sequence: "●  ■  ●  ■  ●  ?", answer: "■", options: ["●", "■", "▲", "◆"], hint: "Two shapes keep repeating.", explanation: "Circle and square alternate. The next shape is a square." },
    { sequence: "▲  ▲  ●  ▲  ▲  ●  ?", answer: "▲", options: ["●", "■", "▲", "◆"], hint: "Look at the group of three.", explanation: "Two triangles followed by one circle. The next shape is a triangle." },
    { sequence: "★  ☆  ★  ☆  ★  ?", answer: "☆", options: ["★", "☆", "●", "◆"], hint: "Filled and empty stars alternate.", explanation: "The pattern alternates between filled and empty stars." },
    { sequence: "◆  ◆  ●  ◆  ◆  ●  ?", answer: "◆", options: ["●", "■", "◆", "▲"], hint: "Two diamonds, then a circle.", explanation: "The repeating group is diamond, diamond, circle." },
    { sequence: "🔴  🔵  🔴  🔵  ?", answer: "🔴", options: ["🔴", "🔵", "🟢", "🟡"], hint: "Red and blue alternate.", explanation: "The next colour is red." },
  ],
  medium: [
    { sequence: "▲  ■  ●  ▲  ■  ●  ?", answer: "▲", options: ["▲", "■", "●", "◆"], hint: "Find the repeating group of three.", explanation: "Triangle, square, circle repeats." },
    { sequence: "●  ●  ■  ●  ●  ■  ?", answer: "●", options: ["●", "■", "▲", "◆"], hint: "Two circles followed by a square.", explanation: "The repeating group starts again with two circles." },
    { sequence: "★  ▲  ★  ■  ★  ▲  ?", answer: "★", options: ["▲", "■", "★", "●"], hint: "The star appears after every two other shapes.", explanation: "The pattern repeats star, triangle, star, square." },
    { sequence: "🔴  🔵  🟢  🔴  🔵  ?", answer: "🟢", options: ["🔴", "🔵", "🟢", "🟡"], hint: "Three colours repeat in order.", explanation: "Red, blue, green repeats." },
    { sequence: "◆  ▲  ▲  ◆  ▲  ▲  ?", answer: "◆", options: ["◆", "▲", "●", "■"], hint: "One diamond followed by two triangles.", explanation: "The repeating group is diamond, triangle, triangle." },
  ],
  hard: [
    { sequence: "●  ■  ■  ▲  ●  ■  ■  ?", answer: "▲", options: ["●", "■", "▲", "◆"], hint: "Look for a group of four.", explanation: "The group circle, square, square, triangle repeats." },
    { sequence: "▲  ●  ■  ●  ▲  ●  ■  ?", answer: "●", options: ["▲", "●", "■", "◆"], hint: "The middle shape appears twice in each group.", explanation: "Triangle, circle, square, circle repeats." },
    { sequence: "★  ◆  ◆  ★  ◆  ◆  ?", answer: "★", options: ["◆", "★", "●", "▲"], hint: "One star followed by two diamonds.", explanation: "The repeating group is star, diamond, diamond." },
    { sequence: "🔴  🔵  🔵  🟢  🔴  🔵  🔵  ?", answer: "🟢", options: ["🔴", "🔵", "🟢", "🟡"], hint: "One red, two blue, one green.", explanation: "The four-colour group repeats." },
    { sequence: "■  ▲  ●  ●  ▲  ■  ▲  ●  ●  ?", answer: "▲", options: ["■", "▲", "●", "◆"], hint: "The pattern is a longer repeating sequence.", explanation: "Square, triangle, circle, circle, triangle repeats." },
  ],
};

function PatternMaster() {
  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const requested = params.get("difficulty") || "easy";
  const initialLevel = ["easy", "medium", "hard"].includes(requested) ? requested : "easy";

  const [level, setLevel] = useState(initialLevel);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState(0);

  const questions = QUESTIONS[level]!;
  const current = questions[index]!;

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(`manish-pattern-best-${level}`) || 0));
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

  function choose(value: string) {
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
        const key = `manish-pattern-best-${level}`;
        const old = Number(localStorage.getItem(key) || 0);
        if (finalScore > old) {
          localStorage.setItem(key, String(finalScore));
          setBest(finalScore);
        }
      } catch {
        // Continue without local storage.
      }
      return;
    }

    setIndex(i => i + 1);
    setSelected(null);
    setHintUsed(false);
  }

  const time = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  const correct = selected === current.answer;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-pink-500/15 via-background to-rose-500/10 p-5">
        <div className="flex items-center gap-2 text-primary">
          <Shapes className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Visual Brain Challenge</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Pattern Master</h1>
        <p className="mt-1 text-sm text-muted-foreground">Observe the sequence and find the missing shape.</p>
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
          <Shapes className="mx-auto mb-1 size-4 text-primary" />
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
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What comes next?</p>

          <div className="rounded-xl bg-secondary/60 p-5 text-center">
            <p className="text-2xl font-extrabold tracking-widest leading-loose sm:text-3xl">
              {current.sequence}
              <span className="text-primary"> ?</span>
            </p>
          </div>

          <p className="text-center text-sm text-muted-foreground">Choose the missing shape</p>

          <div className="grid grid-cols-4 gap-2">
            {current.options.map(option => (
              <button key={option} onClick={() => choose(option)} disabled={selected !== null}
                className={`aspect-square rounded-xl border text-3xl transition sm:text-4xl ${
                  selected === option
                    ? correct ? "border-green-500 bg-green-500/15" : "border-red-500 bg-red-500/10"
                    : selected !== null && option === current.answer
                      ? "border-green-500 bg-green-500/10"
                      : "bg-background hover:border-primary hover:bg-primary/10"
                }`}>
                {option}
              </button>
            ))}
          </div>

          {hintUsed && selected === null && (
            <p className="rounded-lg bg-primary/10 p-3 text-sm text-primary">{current.hint}</p>
          )}

          {selected !== null && (
            <div className={`rounded-xl p-3 text-sm ${correct ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"}`}>
              <p className="font-bold">{correct ? `Correct! +${hintUsed ? 5 : 10} points` : "Not quite. Keep learning!"}</p>
              <p className="mt-1 text-foreground/80">{current.explanation}</p>
            </div>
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
          <h2 className="text-2xl font-bold">Pattern Mastered! 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">You completed all {questions.length} patterns.</p>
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
