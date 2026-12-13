import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle } from "@/components/Shell";
import { RotateCcw, Trophy, Undo2 } from "lucide-react";

export const Route = createFileRoute("/arcade/2248")({
  component: Game2248,
});

type Cell = number | null;
type Pos = [number, number];

const SIZE = 5;

function randomTile(): number {
  return Math.random() < 0.85 ? 2 : 4;
}

function newBoard(): Cell[][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => randomTile())
  );
}

function Game2248() {
  const [board, setBoard] = useState<Cell[][]>(newBoard);
  const [selected, setSelected] = useState<Pos[]>([]);
  const selectedRef = useRef<Pos[]>([]);
  const draggingRef = useRef(false);
  const updateSelected = (path: Pos[]) => {
    selectedRef.current = path;
    setSelected(path);
  };
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [previous, setPrevious] = useState<{
    board: Cell[][];
    score: number;
  } | null>(null);

  useEffect(() => {
    setBest(Number(localStorage.getItem("manish-2248-best") || 0));
  }, []);

  const first = selected[0];
  const value = first ? board[first[0]]?.[first[1]] ?? null : null;

  const adjacent = (a: Pos, b: Pos) =>
    Math.abs(a[0] - b[0]) <= 1 &&
    Math.abs(a[1] - b[1]) <= 1 &&
    !(a[0] === b[0] && a[1] === b[1]);

  const choose = (r: number, c: number) => {
    const pos: Pos = [r, c];
    const current = board[r]?.[c];
    const path = selectedRef.current;
    if (current === null || current === undefined) return;

    if (!path.length) {
      updateSelected([pos]);
      return;
    }

    const last = path[path.length - 1];
    if (!last || (last[0] === r && last[1] === c)) return;

    const existing = path.findIndex(([x, y]) => x === r && y === c);
    if (existing >= 0) {
      updateSelected(path.slice(0, existing + 1));
      return;
    }

    const firstPos = path[0];
    const firstValue = firstPos ? board[firstPos[0]]?.[firstPos[1]] : null;

    if (current === firstValue && adjacent(last, pos)) {
      updateSelected([...path, pos]);
    }
  };

  const merge = () => {
    const path = selectedRef.current;
    const firstPos = path[0];
    const mergeValue = firstPos ? board[firstPos[0]]?.[firstPos[1]] : null;
    if (path.length < 2 || mergeValue == null) return;

    const next = board.map(row => [...row]);
    const last = path[path.length - 1];
    if (!last) return;
    const result = mergeValue * 2;
    const gained = result * (path.length - 1);

    path.forEach(([r, c]) => {
      if (next[r]) next[r][c] = null;
    });

    const targetRow = next[last[0]]; if (targetRow) targetRow[last[1]] = result;

    const empty: Pos[] = [];
    next.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell === null) empty.push([r, c]);
      })
    );

    while (empty.length) {
      const i = Math.floor(Math.random() * empty.length);
      const pos = empty.splice(i, 1)[0];
      if (pos) {
        const [r, c] = pos;
        if (next[r]) next[r][c] = randomTile();
      }
    }

    const newScore = score + gained;
    setPrevious({ board: board.map(row => [...row]), score });
    setBoard(next);
    setScore(newScore);
    updateSelected([]);

    if (newScore > best) {
      setBest(newScore);
      localStorage.setItem("manish-2248-best", String(newScore));
    }
  };

  const undo = () => {
    if (!previous) return;
    setBoard(previous.board);
    setScore(previous.score);
    setPrevious(null);
    updateSelected([]);
  };

  const restart = () => {
    setBoard(newBoard());
    setScore(0);
    updateSelected([]);
    setPrevious(null);
  };

  const hasMoves = board.some((row, r) =>
    row.some((cell, c) =>
      cell !== null &&
      board.some((other, rr) =>
        other.some((v, cc) =>
          v === cell && adjacent([r, c], [rr, cc])
        )
      )
    )
  );

  return (
    <div className="space-y-5">
      <PageTitle
        title="2248 Number Merge"
        sub="Connect matching numbers. Merge them into bigger numbers!"
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">CURRENT SCORE</p>
          <p className="text-2xl font-black">{score.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Trophy size={14} /> BEST SCORE
          </p>
          <p className="text-2xl font-black">{best.toLocaleString()}</p>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-3 sm:p-5 space-y-4">
        <div
          className="grid grid-cols-5 gap-2 select-none"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            const tile = (e.target as HTMLElement).closest("[data-row]");
            if (!tile) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            updateSelected([]);
            choose(Number(tile.getAttribute("data-row")), Number(tile.getAttribute("data-col")));
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-row]");
            if (!tile) return;
            choose(Number(tile.getAttribute("data-row")), Number(tile.getAttribute("data-col")));
          }}
          onPointerUp={() => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            merge();
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            updateSelected([]);
          }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const active = selected.some(
                ([x, y]) => x === r && y === c
              );

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  data-row={r}
                  data-col={c}
                  className={`aspect-square rounded-xl flex items-center justify-center font-black text-lg sm:text-2xl transition-all border-2 ${
                    active
                      ? "border-primary bg-primary text-primary-foreground scale-95"
                      : cell === null
                        ? "border-transparent bg-secondary"
                        : "border-transparent bg-gradient-to-br from-cyan-500/20 to-blue-500/20 hover:border-primary/50"
                  }`}
                >
                  {cell ?? ""}
                </button>
              );
            })
          )}
        </div>

        <div className="rounded-xl bg-secondary/50 p-3 text-center">
          {selected.length >= 2 ? (
            <p className="text-sm font-bold">
              {selected.length} tiles selected → {Number(value) * 2}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Swipe across matching neighbouring numbers. Release to merge!
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">

          <button
            onClick={undo}
            disabled={!previous}
            className="flex items-center justify-center gap-2 rounded-xl border p-3 font-bold disabled:opacity-40"
          >
            <Undo2 size={17} /> Undo
          </button>

          <button
            onClick={restart}
            className="col-span-2 flex items-center justify-center gap-2 rounded-xl border p-3 font-bold"
          >
            <RotateCcw size={17} /> New Game
          </button>
        </div>

        {!hasMoves && (
          <p className="rounded-xl bg-destructive/10 p-3 text-center font-bold">
            No matching neighbouring tiles! Start a new game.
          </p>
        )}
      </div>

      <div className="rounded-xl border p-4 text-sm text-muted-foreground">
        <p className="font-bold text-foreground mb-2">How to play</p>
        1. Select a number.
        <br />
        2. Select matching numbers next to it.
        <br />
        3. Press Merge to double the number.
        <br />
        4. Reach 2248 and keep going!
      </div>
    </div>
  );
}
