import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Trophy, RotateCcw, Puzzle } from "lucide-react";

export const Route = createFileRoute("/arcade/sliding")({
  component: SlidingPuzzle,
});

const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 0];

function getNeighbors(index: number): number[] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  const result: number[] = [];

  if (row > 0) result.push(index - 3);
  if (row < 2) result.push(index + 3);
  if (col > 0) result.push(index - 1);
  if (col < 2) result.push(index + 1);

  return result;
}

function shuffleBoard(): number[] {
  const board = [...SOLVED];
  let empty = 8;
  let previous = -1;

  for (let i = 0; i < 150; i++) {
    let choices = getNeighbors(empty).filter(n => n !== previous);
    if (choices.length === 0) choices = getNeighbors(empty);

    const next = choices[Math.floor(Math.random() * choices.length)]!;
    board[empty] = board[next]!;
    board[next] = 0;

    previous = empty;
    empty = next;
  }

  return board;
}

function SlidingPuzzle() {
  const [board, setBoard] = useState<number[]>(() => shuffleBoard());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);
  const [best, setBest] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("manish-sliding-best");
      setBest(saved ? Number(saved) : null);
    } catch {
      setBest(null);
    }
  }, []);

  useEffect(() => {
    if (won) return;
    const timer = window.setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [won]);

  function newGame() {
    setBoard(shuffleBoard());
    setMoves(0);
    setSeconds(0);
    setWon(false);
  }

  function moveTile(index: number) {
    if (won || board[index] === 0) return;

    const empty = board.indexOf(0);
    if (!getNeighbors(empty).includes(index)) return;

    const next = [...board];
    next[empty] = next[index]!;
    next[index] = 0;

    setBoard(next);
    setMoves(m => m + 1);

    if (next.every((value, i) => value === SOLVED[i])) {
      setWon(true);

      try {
        const old = Number(localStorage.getItem("manish-sliding-best") || 0);
        const newMoves = moves + 1;

        if (!old || newMoves < old) {
          localStorage.setItem("manish-sliding-best", String(newMoves));
          setBest(newMoves);
        }
      } catch {
        // Continue playing without local storage.
      }
    }
  }

  const time = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  const empty = board.indexOf(0);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-green-500/15 via-background to-emerald-500/10 p-5">
        <div className="flex items-center gap-2 text-primary">
          <Puzzle className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Puzzle Challenge</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Sliding Puzzle</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Arrange the tiles from 1 to 8. Tap a tile beside the empty space to move it.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3 text-center">
          <Clock className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold tabular-nums">{time}</p>
          <p className="text-xs text-muted-foreground">Time</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Puzzle className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold">{moves}</p>
          <p className="text-xs text-muted-foreground">Moves</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Trophy className="mx-auto mb-1 size-4 text-yellow-500" />
          <p className="text-lg font-bold">{best ?? "—"}</p>
          <p className="text-xs text-muted-foreground">Best moves</p>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[360px] grid-cols-3 gap-2 rounded-2xl border bg-secondary/40 p-3">
        {board.map((value, index) => {
          const canMove = getNeighbors(empty).includes(index);

          return (
            <button
              key={index}
              onClick={() => moveTile(index)}
              disabled={won || value === 0 || !canMove}
              aria-label={value === 0 ? "Empty space" : `Move tile ${value}`}
              className={`aspect-square rounded-xl border text-3xl font-extrabold transition-all sm:text-4xl ${
                value === 0
                  ? "border-dashed border-muted-foreground/30 bg-background/40"
                  : canMove
                    ? "border-primary/50 bg-primary/15 text-primary hover:bg-primary/25"
                    : "border-border bg-card text-foreground"
              }`}
            >
              {value || ""}
            </button>
          );
        })}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Arrange the numbers in order, with the empty space at the bottom-right.
      </p>

      {won && (
        <div className="rounded-2xl border border-green-500/40 bg-green-500/10 p-5 text-center">
          <Trophy className="mx-auto mb-2 size-9 text-yellow-500" />
          <h2 className="text-2xl font-bold">Puzzle Solved! 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Completed in {moves} moves and {time}.
          </p>
          <p className="mt-1 text-sm font-semibold">
            Personal best: {best ?? moves} moves
          </p>
          <button onClick={newGame} className="mt-4 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">
            Play Again
          </button>
        </div>
      )}

      <button onClick={newGame} className="flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold hover:bg-secondary">
        <RotateCcw className="size-4" /> Restart / Shuffle
      </button>
    </div>
  );
}
