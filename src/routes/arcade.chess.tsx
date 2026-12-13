import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Chess, type Square } from "chess.js";
import { PageTitle } from "@/components/Shell";
import { RotateCcw, Undo2, Crown } from "lucide-react";

export const Route = createFileRoute("/arcade/chess")({
  component: ChessPage,
});

const pieces: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};

function ChessPage() {
  const [game] = useState(() => new Chess());
  const [mode, setMode] = useState<"computer" | "two">("computer");
  const [selected, setSelected] = useState<Square | null>(null);
  const [targets, setTargets] = useState<Square[]>([]);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [, refresh] = useState(0);

  const update = () => {
    setHistory(game.history());
    refresh(v => v + 1);
  };

  useEffect(() => {
    if (mode !== "computer" || game.turn() !== "b" || game.isGameOver()) return;

    const timer = setTimeout(() => {
      const moves = game.moves({ verbose: true });
      if (moves.length) {
        const move = moves[Math.floor(Math.random() * moves.length)];
        if (move) {
          game.move({
            from: move.from,
            to: move.to,
            ...(move.promotion ? { promotion: move.promotion } : {}),
          });
        }
        update();
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [mode, history]);

  const reset = () => {
    game.reset();
    setSelected(null);
    setTargets([]);
    setPromotion(null);
    setHistory([]);
    refresh(v => v + 1);
  };

  const undo = () => {
    if (mode === "computer" && game.history().length >= 2) {
      game.undo();
      game.undo();
      setSelected(null);
      setTargets([]);
      setPromotion(null);
      update();
      return;
    }
    if (game.undo()) {
      setSelected(null);
      setTargets([]);
      setPromotion(null);
      update();
    }
  };

  const chooseSquare = (square: Square) => {
    if (game.isGameOver() || promotion) return;

    if (selected && targets.includes(square)) {
      const move = game.moves({ square: selected, verbose: true })
        .find(m => m.to === square);

      if (move?.flags.includes("p")) {
        setPromotion({ from: selected, to: square });
        return;
      }

      game.move({ from: selected, to: square });
      setSelected(null);
      setTargets([]);
      update();
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      setSelected(square);
      setTargets(game.moves({ square, verbose: true }).map(m => m.to));
    } else {
      setSelected(null);
      setTargets([]);
    }
  };

  const promote = (piece: "q" | "r" | "b" | "n") => {
    if (!promotion) return;
    game.move({ ...promotion, promotion: piece });
    setPromotion(null);
    setSelected(null);
    setTargets([]);
    update();
  };

  const status = game.isCheckmate()
    ? `Checkmate! ${game.turn() === "w" ? "Black" : "White"} wins.`
    : game.isStalemate()
      ? "Draw by stalemate."
      : game.isDraw()
        ? "Game drawn."
        : game.isCheck()
          ? `${game.turn() === "w" ? "White" : "Black"} is in check!`
          : `${game.turn() === "w" ? "White" : "Black"} to move`;

  const board = game.board();

  return (
    <div className="space-y-5">
      <PageTitle title="Chess Arena" sub={mode === "computer" ? "Play against the computer." : "Two players on one device."} />

      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => {
          setMode("computer");
          game.reset();
          setSelected(null);
          setTargets([]);
          setPromotion(null);
          setHistory([]);
        }}
          className={`rounded-xl border p-4 text-sm font-bold transition ${mode === "computer" ? "border-primary bg-primary/15 text-primary" : "bg-card"}`}>
          🤖 Play vs Computer
        </button>
        <button onClick={() => {
          setMode("two");
          game.reset();
          setSelected(null);
          setTargets([]);
          setPromotion(null);
          setHistory([]);
        }}
          className={`rounded-xl border p-4 text-sm font-bold transition ${mode === "two" ? "border-primary bg-primary/15 text-primary" : "bg-card"}`}>
          👥 Two Players
        </button>
      </div>

      <div className="rounded-2xl border bg-card p-3 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Game status</p>
            <h2 className="font-bold text-lg">{status}</h2>
          </div>
          <Crown className="size-7 text-yellow-500" />
        </div>

        <div className="mx-auto grid aspect-square w-full max-w-[520px] grid-cols-8 overflow-hidden rounded-xl border-2 border-border">
          {board.flatMap((row, r) =>
            row.map((piece, c) => {
              const square = `${"abcdefgh"[c]}${8-r}` as Square;
              const light = (r + c) % 2 === 0;
              const isSelected = selected === square;
              const isTarget = targets.includes(square);
              const symbol = piece ? pieces[piece.color + piece.type] : "";

              return (
                <button
                  key={square}
                  onClick={() => chooseSquare(square)}
                  aria-label={square}
                  className={`relative flex aspect-square items-center justify-center text-[clamp(22px,7vw,44px)] transition
                    ${light ? "bg-amber-100 dark:bg-amber-200" : "bg-amber-700 dark:bg-amber-800"}
                    ${isSelected ? "ring-4 ring-inset ring-yellow-400" : ""}
                    ${isTarget ? "after:absolute after:size-3 after:rounded-full after:bg-green-500/70" : ""}
                  `}
                >
                  {symbol && (
                    <span className={piece?.color === "w"
                      ? "text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]"
                      : "text-gray-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.35)]"
                    }>
                      {symbol}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {promotion && (
          <div className="rounded-xl border p-3 space-y-3">
            <p className="font-semibold text-center">Choose promotion piece</p>
            <div className="grid grid-cols-4 gap-2">
              {(["q", "r", "b", "n"] as const).map(type => (
                <button key={type} onClick={() => promote(type)}
                  className="rounded-lg border bg-secondary p-3 text-3xl">
                  {pieces[game.turn() + type]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={undo} disabled={history.length === 0}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold disabled:opacity-40">
            <Undo2 className="size-4" /> Undo
          </button>
          <button onClick={reset}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">
            <RotateCcw className="size-4" /> New Game
          </button>
        </div>

        <div className="rounded-xl bg-secondary/50 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Move History</p>
          <div className="flex flex-wrap gap-2 text-sm">
            {history.length === 0 ? (
              <span className="text-muted-foreground">Make the first move.</span>
            ) : (
              Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => (
                <span key={i} className="rounded-md bg-background px-2 py-1">
                  {i + 1}. {history[i * 2]} {history[i * 2 + 1] || ""}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
