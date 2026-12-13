import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, RotateCcw, Trophy, Brain, Star } from "lucide-react";

export const Route = createFileRoute("/arcade/memory")({
  component: MemoryGame,
});

type Card = {
  id: number;
  symbol: string;
  matched: boolean;
};

const symbols = ["🚀", "🎯", "🌟", "🎮", "🧠", "⚡", "🍀", "🎨", "💎", "🦊"];

function shuffle<T,>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = result[i]!;
    result[i] = result[j]!;
    result[j] = temp;
  }
  return result;
}

function makeDeck(level: string): Card[] {
  const count = level === "hard" ? 10 : level === "medium" ? 8 : 6;
  return shuffle(
    symbols.slice(0, count).flatMap((symbol, i) => [
      { id: i * 2, symbol, matched: false },
      { id: i * 2 + 1, symbol, matched: false },
    ])
  );
}

function MemoryGame() {
  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const initialLevel = ["easy", "medium", "hard"].includes(
    params.get("difficulty") || ""
  ) ? params.get("difficulty")! : "easy";

  const [level, setLevel] = useState(initialLevel);
  const [cards, setCards] = useState<Card[]>(() => makeDeck(initialLevel));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState<number | null>(null);

  const matchedPairs = cards.filter(c => c.matched).length / 2;
  const totalPairs = cards.length / 2;
  const score = Math.max(0, 1000 - moves * 15 - seconds * 2);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`manish-memory-best-${level}`);
      setBest(saved ? Number(saved) : null);
    } catch {
      setBest(null);
    }
  }, [level]);

  useEffect(() => {
    if (!started || finished) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [started, finished]);

  useEffect(() => {
    if (flipped.length !== 2) return;

    const first = flipped[0];
    const second = flipped[1];
    if (first === undefined || second === undefined) return;
    const isMatch = cards[first]?.symbol === cards[second]?.symbol;

    const timeout = window.setTimeout(() => {
      if (isMatch) {
        setCards(current =>
          current.map((card, index) =>
            index === first || index === second
              ? { ...card, matched: true }
              : card
          )
        );
      }
      setFlipped([]);
    }, isMatch ? 450 : 850);

    return () => window.clearTimeout(timeout);
  }, [flipped, cards]);

  useEffect(() => {
    if (matchedPairs !== totalPairs || totalPairs === 0 || finished) return;

    setFinished(true);
    const finalScore = Math.max(0, 1000 - moves * 15 - seconds * 2);

    try {
      const key = `manish-memory-best-${level}`;
      const old = Number(localStorage.getItem(key) || 0);
      if (finalScore > old) {
        localStorage.setItem(key, String(finalScore));
        setBest(finalScore);
      }
    } catch {
      // Game remains playable if local storage is unavailable.
    }
  }, [matchedPairs, totalPairs, finished, moves, seconds, level]);

  function restart(nextLevel = level) {
    setLevel(nextLevel);
    setCards(makeDeck(nextLevel));
    setFlipped([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setFinished(false);
  }

  function flipCard(index: number) {
    if (
      finished ||
      flipped.length === 2 ||
      cards[index]?.matched ||
      flipped.includes(index)
    ) return;

    setStarted(true);
    setMoves(m => m + 1);
    setFlipped(current => [...current, index]);
  }

  const timeLabel = `${Math.floor(seconds / 60)
    .toString().padStart(2, "0")}:${(seconds % 60)
    .toString().padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/arcade"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-purple-500/15 via-background to-pink-500/10 p-5">
        <div className="flex items-center gap-2 text-primary">
          <Brain className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Memory Challenge</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Memory Match</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Find all matching pairs. Remember their positions!
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3 text-center">
          <Clock className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold tabular-nums">{timeLabel}</p>
          <p className="text-xs text-muted-foreground">Time</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Brain className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold tabular-nums">{moves}</p>
          <p className="text-xs text-muted-foreground">Moves</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Trophy className="mx-auto mb-1 size-4 text-yellow-500" />
          <p className="text-lg font-bold tabular-nums">{matchedPairs}/{totalPairs}</p>
          <p className="text-xs text-muted-foreground">Pairs</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl border bg-card p-1">
          {(["easy", "medium", "hard"] as const).map(item => (
            <button
              key={item}
              onClick={() => restart(item)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize ${
                level === item ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <button
          onClick={() => restart()}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-secondary"
        >
          <RotateCcw className="size-4" /> Restart
        </button>
      </div>

      <div className={`grid gap-2 sm:gap-3 ${
        level === "hard" ? "grid-cols-4 sm:grid-cols-5" : "grid-cols-4"
      }`}>
        {cards.map((card, index) => {
          const visible = flipped.includes(index) || card.matched;
          return (
            <button
              key={card.id}
              onClick={() => flipCard(index)}
              disabled={card.matched || flipped.length === 2}
              aria-label={visible ? card.symbol : "Hidden card"}
              className={`aspect-square rounded-xl border text-3xl transition-all duration-200 sm:rounded-2xl sm:text-4xl ${
                card.matched
                  ? "border-green-500/50 bg-green-500/15"
                  : visible
                    ? "border-primary bg-primary/15"
                    : "bg-card hover:border-primary/60 hover:bg-secondary"
              }`}
            >
              {visible ? card.symbol : "?"}
            </button>
          );
        })}
      </div>

      {finished && (
        <div className="rounded-2xl border border-green-500/40 bg-green-500/10 p-5 text-center">
          <Star className="mx-auto mb-2 size-9 text-yellow-500" />
          <h2 className="text-2xl font-bold">You Won! 🎉</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            All pairs matched. Great work!
          </p>
          <div className="my-4 grid grid-cols-3 gap-2">
            <div><p className="text-xl font-bold">{score}</p><p className="text-xs text-muted-foreground">Score</p></div>
            <div><p className="text-xl font-bold">{moves}</p><p className="text-xs text-muted-foreground">Moves</p></div>
            <div><p className="text-xl font-bold">{timeLabel}</p><p className="text-xs text-muted-foreground">Time</p></div>
          </div>
          {best !== null && <p className="mb-3 text-xs text-muted-foreground">Personal best: {best}</p>}
          <button
            onClick={() => restart()}
            className="rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
          >
            Play Again
          </button>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Personal best is saved on this device for each difficulty.
      </p>
    </div>
  );
}
