"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, RotateCcw, Timer } from "lucide-react";

type Roach = {
  id: number;
  x: number; // % of arena
  y: number;
  vx: number; // % per second
  vy: number;
  size: number; // px
  dead: number | null; // timestamp of death
  turnAt: number;
};

type Pop = { id: number; x: number; y: number; text: string; at: number };

const DURATION = 20;

const TITLES: [number, string, string][] = [
  [0, "Squeamish tourist", "You screamed. Twice."],
  [8, "Bodega regular", "The cat at the bodega respects you."],
  [18, "Slipper adept", "Your slipper has a reputation now."],
  [30, "Born exterminator", "Roaches in Queens just felt a chill."],
  [45, "Supreme material", "The Supreme has taken note of you."],
];

export function titleFor(score: number) {
  return [...TITLES].reverse().find(([min]) => score >= min)!;
}

function spawnRoach(list: Roach[], id: number, now: number, elapsed: number) {
  const edge = Math.floor(Math.random() * 4);
  const speed = 11 + elapsed * 1.5 + Math.random() * 9;
  let x = Math.random() * 100;
  let y = Math.random() * 100;
  if (edge === 0) y = -6;
  if (edge === 1) x = 106;
  if (edge === 2) y = 106;
  if (edge === 3) x = -6;
  // aim roughly at the middle so they cross the arena
  const tx = 30 + Math.random() * 40 - x;
  const ty = 30 + Math.random() * 40 - y;
  const len = Math.hypot(tx, ty) || 1;
  list.push({
    id,
    x,
    y,
    vx: (tx / len) * speed,
    vy: (ty / len) * speed,
    size: 58 + Math.random() * 30,
    dead: null,
    turnAt: now + 400 + Math.random() * 900,
  });
}

const WORDS = ["CRUNCH", "SPLAT", "SQUISH", "CRACK", "THWACK"];

export default function Bootcamp({ onDone }: { onDone: (score: number) => void }) {
  const [phase, setPhase] = useState<"intro" | "countdown" | "play" | "over">("intro");
  const [count, setCount] = useState(3);
  const [view, setView] = useState<{ roaches: Roach[]; pops: Pop[]; now: number; timeLeft: number; combo: number }>({
    roaches: [],
    pops: [],
    now: 0,
    timeLeft: DURATION,
    combo: 0,
  });
  const [score, setScore] = useState(0);
  const [shake, setShake] = useState(false);

  const roaches = useRef<Roach[]>([]);
  const pops = useRef<Pop[]>([]);
  const nextId = useRef(1);
  const lastHit = useRef(0);
  const comboRef = useRef(0);
  const startAt = useRef(0);

  // countdown 3-2-1, then start the round
  useEffect(() => {
    if (phase !== "countdown") return;
    const t = setTimeout(() => {
      if (count <= 1) {
        startAt.current = performance.now();
        roaches.current = [];
        pops.current = [];
        setPhase("play");
      } else {
        setCount(count - 1);
      }
    }, 650);
    return () => clearTimeout(t);
  }, [phase, count]);

  // game loop
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let lastSpawn = 0;
    const frame = (now: number) => {
      const elapsed = (now - startAt.current) / 1000;
      const left = Math.max(0, DURATION - elapsed);
      if (left <= 0) {
        setView((v) => ({ ...v, timeLeft: 0 }));
        setPhase("over");
        return;
      }
      const spawnEvery = Math.max(260, 750 - elapsed * 28);
      const alive = roaches.current.filter((r) => !r.dead).length;
      if (now - lastSpawn > spawnEvery && alive < 14) {
        spawnRoach(roaches.current, nextId.current++, now, elapsed);
        if (elapsed > 10 && Math.random() < 0.35) spawnRoach(roaches.current, nextId.current++, now, elapsed);
        lastSpawn = now;
      }
      const dt = 1 / 60;
      for (const r of roaches.current) {
        if (r.dead) continue;
        // scurry: random sharp turns, like the real thing
        if (now > r.turnAt) {
          const sp = Math.hypot(r.vx, r.vy) * (0.9 + Math.random() * 0.4);
          const ang = Math.atan2(r.vy, r.vx) + (Math.random() - 0.5) * 2.2;
          r.vx = Math.cos(ang) * sp;
          r.vy = Math.sin(ang) * sp;
          r.turnAt = now + 300 + Math.random() * 900;
        }
        r.x += r.vx * dt;
        r.y += r.vy * dt;
      }
      roaches.current = roaches.current.filter((r) =>
        r.dead ? now - r.dead < 900 : r.x > -15 && r.x < 115 && r.y > -15 && r.y < 115,
      );
      pops.current = pops.current.filter((p) => now - p.at < 700);
      if (now - lastHit.current > 900) comboRef.current = 0;
      setView({
        roaches: roaches.current.map((r) => ({ ...r })),
        pops: [...pops.current],
        now,
        timeLeft: left,
        combo: comboRef.current,
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  function squash(id: number, now: number) {
    if (phase !== "play") return;
    const r = roaches.current.find((x) => x.id === id);
    if (!r || r.dead) return;
    r.dead = now;
    const c = now - lastHit.current < 900 ? comboRef.current + 1 : 1;
    comboRef.current = c;
    lastHit.current = now;
    setScore((s) => s + 1);
    pops.current.push({
      id: r.id,
      x: r.x,
      y: r.y,
      text: c >= 3 ? `${c}x COMBO` : WORDS[r.id % WORDS.length],
      at: now,
    });
    setShake(true);
    setTimeout(() => setShake(false), 120);
  }

  const start = () => {
    setScore(0);
    comboRef.current = 0;
    setView({ roaches: [], pops: [], now: 0, timeLeft: DURATION, combo: 0 });
    setCount(3);
    setPhase("countdown");
  };

  const { now, timeLeft, combo } = view;
  const [, title, quip] = titleFor(score);

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Boot camp · Mandatory</div>
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">Prove you can swing a slipper.</h1>
        </div>
        <div className="flex shrink-0 gap-2 font-mono">
          <div className="rounded-lg border border-line bg-surface px-3 py-2 text-center">
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted">Kills</div>
            <div className="text-xl font-semibold tabular-nums text-accent">{score}</div>
          </div>
          <div className="rounded-lg border border-line bg-surface px-3 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-[0.2em] text-muted">
              <Timer size={10} /> Time
            </div>
            <div className={`text-xl font-semibold tabular-nums ${timeLeft < 5 && phase === "play" ? "text-[#ff6b5a]" : ""}`}>
              {timeLeft.toFixed(1)}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`relative mt-5 aspect-[4/3] w-full select-none overflow-hidden rounded-2xl border border-line-strong bg-[#1a1713] sm:aspect-[16/10] ${
          phase === "play" ? "cursor-crosshair" : ""
        } ${shake ? "translate-x-[1px] translate-y-[1px]" : ""}`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.025) 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, rgba(255,255,255,0.02) 0 1px, transparent 2px)",
          backgroundSize: "38px 38px, 23px 23px",
        }}
      >
        <div className="vignette pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.25em] text-muted">
          Sector 0 · Basement, Bed-Stuy
        </div>

        {view.roaches.map((r) => {
          const angle = (Math.atan2(r.vy, r.vx) * 180) / Math.PI + 90;
          return (
            <button
              key={r.id}
              onPointerDown={(e) => squash(r.id, e.timeStamp)}
              className="absolute -translate-x-1/2 -translate-y-1/2 p-3"
              style={{ left: `${r.x}%`, top: `${r.y}%` }}
              aria-label="roach"
            >
              {r.dead ? (
                <Splat size={r.size} fade={Math.min(1, (now - r.dead) / 900)} />
              ) : (
                <RoachSprite size={r.size} angle={angle} />
              )}
            </button>
          );
        })}

        {view.pops.map((p) => {
          const t = Math.min(1, (now - p.at) / 700);
          return (
            <div
              key={`pop-${p.id}`}
              className="pointer-events-none absolute -translate-x-1/2 font-mono text-sm font-bold tracking-widest text-accent"
              style={{ left: `${p.x}%`, top: `calc(${p.y}% - ${20 + t * 30}px)`, opacity: 1 - t }}
            >
              {p.text}
            </div>
          );
        })}

        {phase === "play" && combo >= 3 && (
          <div className="pointer-events-none absolute right-4 top-3 font-mono text-xs font-bold uppercase tracking-[0.25em] text-accent">
            Combo x{combo}
          </div>
        )}

        {phase === "intro" && (
          <Overlay>
            <Crosshair size={40} strokeWidth={1.2} className="text-accent" />
            <div className="mt-3 text-xl font-semibold">Squash as many as you can in {DURATION} seconds.</div>
            <div className="mt-1 text-sm text-muted">Tap fast for combos. Every kill becomes a starter Crunch Coin.</div>
            <button onClick={start} className="btn btn-primary mt-6 px-6 py-3 text-[15px]">
              I&apos;m ready
            </button>
          </Overlay>
        )}

        {phase === "countdown" && (
          <Overlay>
            <div key={count} className="animate-[slideIn_0.3s_ease-out] font-mono text-7xl font-bold text-accent">
              {count}
            </div>
          </Overlay>
        )}

        {phase === "over" && (
          <Overlay>
            <div className="eyebrow">Time&apos;s up</div>
            <div className="mt-2 font-mono text-6xl font-bold tabular-nums text-accent">{score}</div>
            <div className="text-sm text-muted">roaches crunched</div>
            <div className="mt-4 text-2xl font-semibold">{title}</div>
            <div className="mt-1 text-sm text-ink-2">{quip}</div>
            <div className="mt-6 flex gap-2">
              <button onClick={start} className="btn btn-secondary px-4 py-2.5">
                <RotateCcw size={14} /> Again
              </button>
              <button onClick={() => onDone(score)} className="btn btn-primary px-5 py-2.5">
                {score === 0 ? "Continue anyway" : `Claim ${Math.min(score, 60)} ${Math.min(score, 60) === 1 ? "coin" : "coins"}`}
              </button>
            </div>
          </Overlay>
        )}
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/55 p-6 text-center backdrop-blur-[2px]">
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}

function RoachSprite({ size, angle }: { size: number; angle: number }) {
  return (
    <svg
      viewBox="0 0 60 100"
      width={size * 0.6}
      height={size}
      style={{ transform: `rotate(${angle}deg)` }}
      className="drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]"
    >
      <g stroke="#2a1a10" strokeWidth="2.2" fill="none" strokeLinecap="round" className="animate-[legs_0.12s_linear_infinite_alternate]">
        <path d="M27 14 C 18 4, 8 2, 2 0" />
        <path d="M33 14 C 42 4, 52 2, 58 0" />
        <path d="M22 40 L 8 32 L 2 36" />
        <path d="M38 40 L 52 32 L 58 36" />
        <path d="M21 52 L 6 56 L 0 66" />
        <path d="M39 52 L 54 56 L 60 66" />
        <path d="M22 64 L 10 80 L 8 92" />
        <path d="M38 64 L 50 80 L 52 92" />
      </g>
      <ellipse cx="30" cy="20" rx="8" ry="6" fill="#3a2214" />
      <ellipse cx="30" cy="31" rx="12" ry="8" fill="#6b3a1e" />
      <ellipse cx="30" cy="58" rx="13" ry="26" fill="#7d4524" />
      <path d="M30 34 L 30 84" stroke="#3a2214" strokeWidth="1.2" />
      <ellipse cx="25" cy="50" rx="4" ry="12" fill="#b2703f" opacity="0.45" />
    </svg>
  );
}

function Splat({ size, fade }: { size: number; fade: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size * 1.1} height={size * 1.1} style={{ opacity: 1 - fade * 0.7 }}>
      <path
        d="M50 18 C 60 30, 78 20, 74 38 C 92 40, 84 56, 72 60 C 82 76, 64 82, 56 72 C 50 90, 36 82, 38 68 C 20 76, 14 60, 28 54 C 10 44, 22 30, 36 36 C 32 18, 44 14, 50 18 Z"
        fill="#5a3a1c"
      />
      <circle cx="50" cy="50" r="12" fill="#3a2214" />
      <circle cx="80" cy="24" r="3" fill="#5a3a1c" />
      <circle cx="18" cy="78" r="2.5" fill="#5a3a1c" />
    </svg>
  );
}
