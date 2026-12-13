import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, Lightbulb, RotateCcw, Trophy } from "lucide-react";

export const Route = createFileRoute("/arcade/sudoku")({
  component: SudokuGame,
});

const PUZZLES: Record<string, string> = {
  easy: "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
  medium: "000260701680070090190004500820100040004602900050003028009300074040050036703018000",
  hard: "100007090030020008009600500005300900010080002600004000300000010040000007007000300",
};

function solveSudoku(grid: number[]): number[] | null {
  const board = [...grid];

  function valid(index: number, value: number): boolean {
    const row = Math.floor(index / 9);
    const col = index % 9;

    for (let i = 0; i < 9; i++) {
      if (board[row * 9 + i] === value) return false;
      if (board[i * 9 + col] === value) return false;
    }

    const startRow = Math.floor(row / 3) * 3;
    const startCol = Math.floor(col / 3) * 3;

    for (let r = startRow; r < startRow + 3; r++) {
      for (let c = startCol; c < startCol + 3; c++) {
        if (board[r * 9 + c] === value) return false;
      }
    }
    return true;
  }

  function solve(): boolean {
    const index = board.indexOf(0);
    if (index === -1) return true;

    for (let value = 1; value <= 9; value++) {
      if (valid(index, value)) {
        board[index] = value;
        if (solve()) return true;
        board[index] = 0;
      }
    }
    return false;
  }

  return solve() ? board : null;
}

function createGame(level: string) {
  const puzzle = PUZZLES[level] || PUZZLES["easy"]!;
  const initial = puzzle.split("").map(Number);
  const solution = solveSudoku(initial);
  return { initial, solution: solution || initial };
}

function SudokuGame() {
  const params = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const requested = params.get("difficulty") || "easy";
  const initialLevel = ["easy", "medium", "hard"].includes(requested)
    ? requested : "easy";

  const [level, setLevel] = useState(initialLevel);
  const [puzzle, setPuzzle] = useState(() => createGame(initialLevel).initial);
  const [board, setBoard] = useState(() => createGame(initialLevel).initial);
  const [solution, setSolution] = useState(() => createGame(initialLevel).solution);
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(initialLevel === "easy" ? 3 : initialLevel === "medium" ? 2 : 1);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (won) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [won]);

  function newGame(nextLevel = level) {
    const game = createGame(nextLevel);
    setLevel(nextLevel);
    setPuzzle(game.initial);
    setBoard(game.initial);
    setSolution(game.solution);
    setSelected(null);
    setMistakes(0);
    setHints(nextLevel === "easy" ? 3 : nextLevel === "medium" ? 2 : 1);
    setSeconds(0);
    setWon(false);
    setMessage("");
  }

  function enterNumber(value: number) {
    if (selected === null || puzzle[selected] !== 0 || won) return;

    const next = [...board];
    next[selected] = value;
    setBoard(next);

    if (value !== solution[selected]) {
      setMistakes(m => m + 1);
      setMessage("Not quite right. Try another number.");
      return;
    }

    setMessage("Correct!");
    if (next.every((v, i) => v === solution[i])) {
      setWon(true);
      setMessage("Puzzle completed! Excellent work.");
      try {
        const key = `manish-sudoku-best-${level}`;
        const old = Number(localStorage.getItem(key) || 0);
        if (!old || seconds + 1 < old) {
          localStorage.setItem(key, String(seconds + 1));
        }
      } catch {
        // Continue playing if storage is unavailable.
      }
    }
  }

  function useHint() {
    if (selected === null || puzzle[selected] !== 0 || hints <= 0 || won) {
      setMessage("Select an empty cell to use a hint.");
      return;
    }

    const next = [...board];
    next[selected] = solution[selected]!;
    setBoard(next);
    setHints(h => h - 1);
    setMessage("Hint used!");

    if (next.every((v, i) => v === solution[i])) {
      setWon(true);
      setMessage("Puzzle completed! Excellent work.");
    }
  }

  const time = `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  const selectedRow = selected === null ? -1 : Math.floor(selected / 9);
  const selectedCol = selected === null ? -1 : selected % 9;
  const selectedNumber = selected === null ? 0 : board[selected];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/arcade" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Arcade
      </Link>

      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-blue-500/15 via-background to-violet-500/10 p-5">
        <div className="flex items-center gap-2 text-primary">
          <Trophy className="size-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Brain Challenge</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">Sudoku</h1>
        <p className="mt-1 text-sm text-muted-foreground">Fill every row, column and 3×3 box with numbers 1–9.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border bg-card p-3 text-center">
          <Clock className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold tabular-nums">{time}</p>
          <p className="text-xs text-muted-foreground">Time</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Trophy className="mx-auto mb-1 size-4 text-yellow-500" />
          <p className="text-lg font-bold">{mistakes}</p>
          <p className="text-xs text-muted-foreground">Mistakes</p>
        </div>
        <div className="rounded-xl border bg-card p-3 text-center">
          <Lightbulb className="mx-auto mb-1 size-4 text-primary" />
          <p className="text-lg font-bold">{hints}</p>
          <p className="text-xs text-muted-foreground">Hints left</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl border bg-card p-1">
          {(["easy", "medium", "hard"] as const).map(item => (
            <button
              key={item}
              onClick={() => newGame(item)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize ${
                level === item ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <button onClick={() => newGame()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-secondary">
          <RotateCcw className="size-4" /> New Game
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-[480px] grid-cols-9 overflow-hidden rounded-lg border-2 border-foreground/70 bg-card">
        {board.map((value, index) => {
          const row = Math.floor(index / 9);
          const col = index % 9;
          const fixed = puzzle[index] !== 0;
          const isSelected = selected === index;
          const sameUnit = selected !== null && (row === selectedRow || col === selectedCol);
          const sameNumber = value !== 0 && value === selectedNumber;

          return (
            <button
              key={index}
              onClick={() => setSelected(index)}
              aria-label={`Row ${row + 1}, column ${col + 1}, ${value || "empty"}`}
              className={`aspect-square min-w-0 border-b border-r border-border/70 text-base font-semibold transition sm:text-xl
                ${col % 3 === 2 && col !== 8 ? "border-r-2 border-r-foreground/60" : ""}
                ${row % 3 === 2 && row !== 8 ? "border-b-2 border-b-foreground/60" : ""}
                ${isSelected ? "bg-primary/30 ring-2 ring-inset ring-primary" : sameNumber ? "bg-primary/20" : sameUnit ? "bg-secondary" : ""}
                ${fixed ? "font-extrabold text-foreground" : "text-primary"}
                ${!fixed && value !== 0 && value !== solution[index] ? "text-red-500" : ""}
              `}
            >
              {value || ""}
            </button>
          );
        })}
      </div>

      <div className="mx-auto grid max-w-[480px] grid-cols-9 gap-1">
        {Array.from({ length: 9 }, (_, i) => i + 1).map(number => (
          <button
            key={number}
            onClick={() => enterNumber(number)}
            disabled={won}
            className="aspect-square rounded-lg border bg-card text-base font-bold text-primary hover:bg-primary/15 disabled:opacity-50 sm:text-lg"
          >
            {number}
          </button>
        ))}
      </div>

      <div className="flex justify-center gap-2">
        <button
          onClick={() => {
            if (selected !== null && puzzle[selected] === 0 && !won) {
              const next = [...board];
              next[selected] = 0;
              setBoard(next);
              setMessage("");
            }
          }}
          className="rounded-xl border px-4 py-2 text-sm hover:bg-secondary"
        >
          Erase
        </button>
        <button onClick={useHint} className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/20">
          <Lightbulb className="size-4" /> Use Hint
        </button>
      </div>

      {message && (
        <p className={`text-center text-sm ${won ? "font-bold text-green-500" : "text-muted-foreground"}`}>
          {message}
        </p>
      )}

      {won && (
        <div className="rounded-2xl border border-green-500/40 bg-green-500/10 p-5 text-center">
          <Trophy className="mx-auto mb-2 size-9 text-yellow-500" />
          <h2 className="text-2xl font-bold">Sudoku Completed! 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">Finished in {time} with {mistakes} mistakes.</p>
          <button onClick={() => newGame()} className="mt-4 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">
            Play Again
          </button>
        </div>
      )}
    </div>
  );
}
