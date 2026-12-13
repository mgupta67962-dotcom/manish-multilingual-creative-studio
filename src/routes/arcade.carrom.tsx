import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageTitle } from "@/components/Shell";
import { RotateCcw, Users, Bot, Trophy } from "lucide-react";

export const Route = createFileRoute("/arcade/carrom")({
  component: CarromPage,
});

type Coin = { x: number; y: number; vx: number; vy: number; type: "white" | "black" | "queen"; pocketed: boolean };
type Difficulty = "Easy" | "Medium" | "Hard" | "Expert";

const SIZE = 600;
const R = 11;
const POCKET = 29;
const FRICTION = 0.986;
const MAX_POWER = 17;

function CarromPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const coinsRef = useRef<Coin[]>([]);
  const strikerRef = useRef<Coin>({ x: 300, y: 510, vx: 0, vy: 0, type: "white", pocketed: false });
  const aimRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef(false);
  const runningRef = useRef(false);
  const turnRef = useRef<"white" | "black">("white");
  const modeRef = useRef<"computer" | "two">("computer");
  const scoreRef = useRef({ white: 0, black: 0 });
  const queenRef = useRef(false);
  const queenPendingRef = useRef(false);
  const foulRef = useRef(false);
  const difficultyRef = useRef<Difficulty>("Hard");

  const [mode, setMode] = useState<"computer" | "two">("computer");
  const [difficulty, setDifficulty] = useState<Difficulty>("Hard");
  const [turn, setTurn] = useState<"white" | "black">("white");
  const [score, setScore] = useState({ white: 0, black: 0 });
  const [message, setMessage] = useState("Your turn — drag the striker to aim");
  const [moving, setMoving] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [queenPending, setQueenPending] = useState(false);
  const [fouls, setFouls] = useState(0);

  const sync = useCallback(() => {
    setTurn(turnRef.current);
    setScore({ ...scoreRef.current });
    setMoving(coinsRef.current.some(c => !c.pocketed && Math.hypot(c.vx, c.vy) > 0.12) ||
      Math.hypot(strikerRef.current.vx, strikerRef.current.vy) > 0.12);
    setQueenPending(queenPendingRef.current);
  }, []);

  const reset = useCallback((nextMode = modeRef.current) => {
    modeRef.current = nextMode;
    const coins: Coin[] = [];
    const cx = 300, cy = 300;
    coins.push({ x: cx, y: cy, vx: 0, vy: 0, type: "queen", pocketed: false });
    const ring = [ [0,-25], [22,-13], [22,13], [0,25], [-22,13], [-22,-13] ];
    ring.forEach(([dx,dy], i) => {
      coins.push({ x: cx + dx!, y: cy + dy!, vx: 0, vy: 0, type: i % 2 ? "black" : "white", pocketed: false });
    });
    const outer = [ [0,-50], [43,-25], [43,25], [0,50], [-43,25], [-43,-25] ];
    outer.forEach(([dx,dy], i) => {
      coins.push({ x: cx + dx!, y: cy + dy!, vx: 0, vy: 0, type: i % 2 ? "white" : "black", pocketed: false });
    });
    coinsRef.current = coins;
    strikerRef.current = { x: 300, y: 510, vx: 0, vy: 0, type: "white", pocketed: false };
    turnRef.current = "white";
    scoreRef.current = { white: 0, black: 0 };
    queenRef.current = false;
    queenPendingRef.current = false;
    foulRef.current = false;
    runningRef.current = false;
    setWinner(null);
    setFouls(0);
    setMessage("Your turn — drag the striker to aim");
    sync();
  }, [sync]);

  useEffect(() => {
    reset("computer");
  }, [reset]);

  const pocketCoin = useCallback((coin: Coin) => {
    if (coin.pocketed) return;
    coin.pocketed = true;
    coin.vx = coin.vy = 0;
    if (coin.type === "queen") {
      queenRef.current = true;
      queenPendingRef.current = true;
      setMessage("Queen pocketed! Cover it with your next coin.");
    } else {
      scoreRef.current[turnRef.current] += coin.type === "white" ? 10 : 10;
      if (queenPendingRef.current) {
        queenPendingRef.current = false;
        scoreRef.current[turnRef.current] += 50;
        setMessage("Queen covered! +50 bonus.");
      } else {
        setMessage(`${turnRef.current === "white" ? "White" : "Black"} coin pocketed!`);
      }
    }
  }, []);

  const simulate = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // Premium wooden carrom board
    ctx.clearRect(0,0,SIZE,SIZE);
    const wood = ctx.createLinearGradient(0,0,600,600);
    wood.addColorStop(0,"#70401f");
    wood.addColorStop(0.5,"#321b13");
    wood.addColorStop(1,"#80502b");
    ctx.fillStyle = wood;
    ctx.fillRect(0,0,SIZE,SIZE);

    ctx.fillStyle = "#d5a052";
    ctx.fillRect(22,22,556,556);
    const surface = ctx.createLinearGradient(35,35,565,565);
    surface.addColorStop(0,"#fff0cf");
    surface.addColorStop(1,"#dfbd86");
    ctx.fillStyle = surface;
    ctx.fillRect(35,35,530,530);

    ctx.strokeStyle = "#8b572e";
    ctx.lineWidth = 4;
    ctx.strokeRect(72,72,456,456);

    // Centre decoration and baselines
    ctx.strokeStyle = "#a36b39";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(300,300,64,0,Math.PI*2);
    ctx.arc(300,300,29,0,Math.PI*2);
    ctx.stroke();

    ctx.strokeStyle = "#b17a43";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(100,100); ctx.lineTo(500,100);
    ctx.moveTo(100,120); ctx.lineTo(500,120);
    ctx.moveTo(100,480); ctx.lineTo(500,480);
    ctx.moveTo(100,500); ctx.lineTo(500,500);
    ctx.stroke();

    // Golden glowing pockets
    for (const [px,py] of [[58,58],[542,58],[58,542],[542,542]]) {
      const glow = ctx.createRadialGradient(px!,py!,POCKET-2,px!,py!,POCKET+19);
      glow.addColorStop(0,"rgba(255,190,80,0.35)");
      glow.addColorStop(1,"rgba(255,190,80,0)");
      ctx.beginPath();
      ctx.arc(px!,py!,POCKET+19,0,Math.PI*2);
      ctx.fillStyle = glow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px!,py!,POCKET+5,0,Math.PI*2);
      ctx.fillStyle = "#d5a052";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px!,py!,POCKET,0,Math.PI*2);
      ctx.fillStyle = "#160d09";
      ctx.fill();
      ctx.strokeStyle = "#f2d18b";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const all = [...coinsRef.current, strikerRef.current];
    for (const c of all) {
      if (c.pocketed) continue;

      // Velocity-based motion trail
      const speed = Math.hypot(c.vx,c.vy);
      if (speed > 0.8) {
        const length = Math.min(30,speed*2.2);
        const tx = c.x-(c.vx/speed)*length;
        const ty = c.y-(c.vy/speed)*length;
        ctx.save();
        const trail = ctx.createLinearGradient(tx,ty,c.x,c.y);
        trail.addColorStop(0,"rgba(255,255,255,0)");
        trail.addColorStop(1,c.type === "queen" ? "#ff555599" : "#f5d49a99");
        ctx.beginPath();
        ctx.moveTo(tx,ty);
        ctx.lineTo(c.x,c.y);
        ctx.strokeStyle = trail;
        ctx.lineWidth = Math.min(9,speed*0.35);
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
      }

      const white = c.type === "white";
      const queen = c.type === "queen";
      const colors = white
        ? ["#ffffff","#eee0c5","#bda982"]
        : queen
        ? ["#ff7777","#c62828","#650d18"]
        : ["#777777","#292929","#080808"];

      ctx.save();
      ctx.shadowColor = queen ? "#ff3333" : "#000000";
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;

      const g = ctx.createRadialGradient(
        c.x-R*0.4,c.y-R*0.45,1,c.x,c.y,R
      );
      g.addColorStop(0,colors[0]!);
      g.addColorStop(0.58,colors[1]!);
      g.addColorStop(1,colors[2]!);

      ctx.beginPath();
      ctx.arc(c.x,c.y,R,0,Math.PI*2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = queen ? "#ffd36b" : "#a77b45";
      ctx.lineWidth = queen ? 2 : 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c.x,c.y,R*0.58,0,Math.PI*2);
      ctx.strokeStyle = white ? "#c8ad7d" : queen ? "#ffb7a0" : "#777777";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c.x-R*0.32,c.y-R*0.35,R*0.2,0,Math.PI*2);
      ctx.fillStyle = "#ffffff99";
      ctx.fill();
      ctx.restore();
    }

    const s = strikerRef.current;
    if (!s.pocketed) {
      ctx.save();
      ctx.shadowColor = "#38aaff";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;

      const sg = ctx.createRadialGradient(
        s.x-6,s.y-7,1,s.x,s.y,15
      );
      sg.addColorStop(0,"#ffffff");
      sg.addColorStop(0.3,"#80d4ff");
      sg.addColorStop(0.7,"#287ed0");
      sg.addColorStop(1,"#102d67");

      ctx.beginPath();
      ctx.arc(s.x,s.y,15,0,Math.PI*2);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#f4d28a";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(s.x,s.y,6,0,Math.PI*2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

        if (dragRef.current && aimRef.current) {
      const dx = s.x-aimRef.current.x, dy = s.y-aimRef.current.y;
      const power = Math.min(MAX_POWER, Math.hypot(dx,dy)/8);
      ctx.beginPath(); ctx.moveTo(s.x,s.y); ctx.lineTo(s.x+dx*2,s.y+dy*2);
      ctx.strokeStyle = "#e53935"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#222"; ctx.font = "bold 14px sans-serif";
      ctx.fillText(`POWER ${Math.round(power*6)}%`, 230, 570);
    }

    frameRef.current = requestAnimationFrame(simulate);
  }, [pocketCoin]);

  useEffect(() => {
    frameRef.current = requestAnimationFrame(simulate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [simulate]);

  const busy = useCallback(() => {
    return coinsRef.current.some(c => !c.pocketed && Math.hypot(c.vx,c.vy)>0.12) ||
      Math.hypot(strikerRef.current.vx,strikerRef.current.vy)>0.12;
  }, []);

  const finishShot = useCallback(() => {
    if (busy()) {
      window.setTimeout(finishShot, 180);
      return;
    }
    const remaining = coinsRef.current.filter(c => !c.pocketed && c.type !== "queen").length;
    if (remaining === 0) {
      setWinner(scoreRef.current.white >= scoreRef.current.black ? "White wins!" : "Black wins!");
      setMessage("Game complete!");
      sync();
      return;
    }
    turnRef.current = turnRef.current === "white" ? "black" : "white";
    strikerRef.current = { x: 300, y: turnRef.current === "white" ? 510 : 90, vx: 0, vy: 0, type: "white", pocketed: false };
    sync();
    setMessage(modeRef.current === "computer" && turnRef.current === "black" ? "Computer is thinking..." : "Drag the striker to aim");
    if (modeRef.current === "computer" && turnRef.current === "black") {
      window.setTimeout(() => {
        const targets = coinsRef.current.filter(c => !c.pocketed && c.type !== "queen");
        const target = targets.sort((a,b) => Math.hypot(a.x-300,a.y-300)-Math.hypot(b.x-300,b.y-300))[0];
        if (!target) return;
        const pocket = [[58,58],[542,58],[58,542],[542,542]].sort((a,b) => Math.hypot(target.x-a[0]!,target.y-a[1]!)-Math.hypot(target.x-b[0]!,target.y-b[1]!))[0]!;
        const dx = pocket[0]!-target.x, dy = pocket[1]!-target.y;
        const len = Math.hypot(dx,dy)||1;
        const sx = target.x-dx/len*30, sy = target.y-dy/len*30;
        strikerRef.current = { x: Math.max(100,Math.min(500,sx)), y: 90, vx: 0, vy: 0, type: "white", pocketed: false };
        const aimX = target.x-strikerRef.current.x, aimY = target.y-strikerRef.current.y;
        const power = difficultyRef.current === "Easy" ? 5 : difficultyRef.current === "Medium" ? 8 : difficultyRef.current === "Hard" ? 11 : 14;
        strikerRef.current.vx = aimX/(Math.hypot(aimX,aimY)||1)*power;
        strikerRef.current.vy = aimY/(Math.hypot(aimX,aimY)||1)*power;
        window.setTimeout(finishShot, 180);
      }, 650);
    }
  }, [busy, sync]);

  const pointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (busy() || winner || (mode === "computer" && turn === "black")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX-rect.left)/rect.width*SIZE;
    const y = (e.clientY-rect.top)/rect.height*SIZE;
    const s = strikerRef.current;
    if (Math.hypot(x-s.x,y-s.y) < 48) {
      dragRef.current = true;
      aimRef.current = { x, y };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const pointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    aimRef.current = { x: (e.clientX-rect.left)/rect.width*SIZE, y: (e.clientY-rect.top)/rect.height*SIZE };
  };

  const pointerUp = () => {
    if (!dragRef.current || !aimRef.current) return;
    const s = strikerRef.current;
    const dx = s.x-aimRef.current.x, dy = s.y-aimRef.current.y;
    const len = Math.hypot(dx,dy);
    const power = Math.min(MAX_POWER,len/8);
    dragRef.current = false;
    aimRef.current = null;
    if (len > 8) {
      s.vx = dx/(len||1)*power;
      s.vy = dy/(len||1)*power;
      setMessage("Shot played!");
      window.setTimeout(finishShot,180);
    }
  };

  const changeMode = (next: "computer" | "two") => {
    setMode(next);
    modeRef.current = next;
    reset(next);
  };

  const changeDifficulty = (next: Difficulty) => {
    setDifficulty(next);
    difficultyRef.current = next;
  };

  return (
    <div className="space-y-5 rounded-3xl bg-gradient-to-br from-[#100b25] via-[#211044] to-[#090817] p-3 sm:p-5 text-white">
      <PageTitle title="Advanced Carrom" sub="Physics-based carrom • Aim, strike and pocket coins" />
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => changeMode("computer")} className={`rounded-xl border p-3 font-bold ${mode === "computer" ? "border-primary bg-primary/15 text-primary" : "bg-card"}`}><Bot className="mx-auto mb-1" />Play vs Computer</button>
        <button onClick={() => changeMode("two")} className={`rounded-xl border p-3 font-bold ${mode === "two" ? "border-primary bg-primary/15 text-primary" : "bg-card"}`}><Users className="mx-auto mb-1" />Two Players</button>
      </div>

      {mode === "computer" && (
        <div className="flex items-center justify-between rounded-xl border bg-card p-3">
          <span className="text-sm font-semibold">Computer difficulty</span>
          <select value={difficulty} onChange={e => changeDifficulty(e.target.value as Difficulty)} className="rounded-lg border bg-background p-2 text-sm">
            {(["Easy","Medium","Hard","Expert"] as const).map(v => <option key={v}>{v}</option>)}
          </select>
        </div>
      )}

      <div className="rounded-2xl border bg-card p-3 sm:p-5 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-2xl border p-3 transition-all ${turn === "white" ? "border-amber-300 bg-gradient-to-br from-amber-500/20 to-orange-500/5 shadow-lg shadow-amber-500/10" : "border-white/10 bg-white/5 opacity-75"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-200">Player 1</span>
              <span className="text-xl">⚪</span>
            </div>
            <p className="mt-2 text-2xl font-black tabular-nums">{score.white}</p>
            <p className="text-xs text-white/60">White coins</p>
            {turn === "white" && <p className="mt-2 text-[10px] font-bold tracking-widest text-amber-300">YOUR TURN</p>}
          </div>
          <div className={`rounded-2xl border p-3 transition-all ${turn === "black" ? "border-sky-300 bg-gradient-to-br from-sky-500/20 to-blue-500/5 shadow-lg shadow-sky-500/10" : "border-white/10 bg-white/5 opacity-75"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-200">{mode === "computer" ? "Computer" : "Player 2"}</span>
              <span className="text-xl">⚫</span>
            </div>
            <p className="mt-2 text-2xl font-black tabular-nums">{score.black}</p>
            <p className="text-xs text-white/60">Black coins</p>
            {turn === "black" && <p className="mt-2 text-[10px] font-bold tracking-widest text-sky-300">YOUR TURN</p>}
          </div>
        </div>
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="mx-auto block w-full max-w-[600px] touch-none rounded-xl shadow-lg" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} />
        <p className="text-center text-sm font-medium text-muted-foreground">{message}</p>
        <div className="flex gap-2">
          <button onClick={() => reset()} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-bold text-primary-foreground"><RotateCcw className="size-4" />New Game</button>
        </div>
        <div className="rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground">
          Drag backward from the blue striker and release to shoot. Pocket coins to score. The red queen needs a cover coin.
        </div>
        {winner && <div className="rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-center"><Trophy className="mx-auto mb-2 text-yellow-500" /><p className="text-xl font-black">{winner}</p><button onClick={() => reset()} className="mt-3 rounded-lg bg-primary px-5 py-2 font-bold text-primary-foreground">Play Again</button></div>}
      </div>
    </div>
  );
}
