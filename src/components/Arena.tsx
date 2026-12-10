"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard, RotateCcw, Timer } from "lucide-react";

type Bug = { id: number; x: number; y: number; vx: number; vy: number; dead: number | null; turnAt: number; frozenUntil: number };
type View = { bugs: Bug[]; shoe: { x: number; y: number; stomp: number }; now: number; left: number };

const DURATION = 30;
const SHOE_RX = 8; // stomp radius in % of arena width
const SHOE_RY = 12.5; // in % of height (arena is 16:10)

function newBug(id: number, now: number, shoeX: number, shoeY: number): Bug {
  let x = 0;
  let y = 0;
  do {
    x = 5 + Math.random() * 90;
    y = 8 + Math.random() * 84;
  } while (Math.hypot(x - shoeX, y - shoeY) < 25);
  const a = Math.random() * Math.PI * 2;
  return { id, x, y, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, dead: null, turnAt: now + 500 + Math.random() * 1000, frozenUntil: 0 };
}

export default function Arena({ target, onFinish }: { target: number; onFinish: (kills: number) => void }) {
  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const [kills, setKills] = useState(0);
  const [view, setView] = useState<View>({ bugs: [], shoe: { x: 50, y: 55, stomp: 0 }, now: 0, left: DURATION });

  const keys = useRef<Set<string>>(new Set());
  const bugs = useRef<Bug[]>([]);
  const shoe = useRef({ x: 50, y: 55, stomp: 0 });
  const nextId = useRef(1);
  const killsRef = useRef(0);
  const arenaRef = useRef<HTMLDivElement>(null);

  function stomp(now: number) {
    if (now - shoe.current.stomp < 280) return;
    shoe.current.stomp = now;
    let hit = 0;
    for (const b of bugs.current) {
      if (b.dead) continue;
      const dx = (b.x - shoe.current.x) / SHOE_RX;
      const dy = (b.y - shoe.current.y) / SHOE_RY;
      if (dx * dx + dy * dy <= 1) {
        b.dead = now;
        hit++;
      }
    }
    if (hit) {
      killsRef.current += hit;
      setKills(killsRef.current);
    }
  }

  // keyboard
  useEffect(() => {
    if (phase !== "play") return;
    const held = keys.current;
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (k === " ") stomp(e.timeStamp);
      else held.add(k);
    };
    const up = (e: KeyboardEvent) => held.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      held.clear();
    };
  }, [phase]);

  // game loop
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = 0;
    const start = performance.now();
    bugs.current = [];
    for (let i = 0; i < 6; i++) bugs.current.push(newBug(nextId.current++, start, shoe.current.x, shoe.current.y));

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const left = Math.max(0, DURATION - (now - start) / 1000);
      if (left <= 0) {
        setView((v) => ({ ...v, left: 0 }));
        setPhase("over");
        return;
      }
      // shoe movement
      const k = keys.current;
      const sp = 48;
      let mx = 0;
      let my = 0;
      if (k.has("a") || k.has("arrowleft")) mx -= 1;
      if (k.has("d") || k.has("arrowright")) mx += 1;
      if (k.has("w") || k.has("arrowup")) my -= 1;
      if (k.has("s") || k.has("arrowdown")) my += 1;
      const len = Math.hypot(mx, my) || 1;
      shoe.current.x = Math.min(96, Math.max(4, shoe.current.x + (mx / len) * sp * dt));
      shoe.current.y = Math.min(93, Math.max(7, shoe.current.y + (my / len) * sp * 1.6 * dt));

      // roaches: wander, and flee when the shoe gets close
      for (const b of bugs.current) {
        if (b.dead) continue;
        const dx = b.x - shoe.current.x;
        const dy = (b.y - shoe.current.y) / 1.6;
        const dist = Math.hypot(dx, dy);
        if (now < b.frozenUntil && dist > 6) {
          continue; // frozen in fear, like the real ones
        }
        if (dist < 16) {
          const flee = 18 + (16 - dist) * 1.3;
          const jitter = (Math.random() - 0.5) * 0.9;
          const a = Math.atan2(dy, dx) + jitter;
          b.vx = Math.cos(a) * flee;
          b.vy = Math.sin(a) * flee * 1.6;
        } else if (now > b.turnAt) {
          if (Math.random() < 0.35) b.frozenUntil = now + 600 + Math.random() * 700;
          const a = Math.random() * Math.PI * 2;
          const s = 8 + Math.random() * 14;
          b.vx = Math.cos(a) * s;
          b.vy = Math.sin(a) * s * 1.6;
          b.turnAt = now + 400 + Math.random() * 1200;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < 3 || b.x > 97) {
          b.vx *= -1;
          b.x = Math.min(97, Math.max(3, b.x));
        }
        if (b.y < 5 || b.y > 95) {
          b.vy *= -1;
          b.y = Math.min(95, Math.max(5, b.y));
        }
      }
      bugs.current = bugs.current.filter((b) => !b.dead || now - b.dead < 1200);
      while (bugs.current.filter((b) => !b.dead).length < 6) {
        bugs.current.push(newBug(nextId.current++, now, shoe.current.x, shoe.current.y));
      }
      setView({ bugs: bugs.current.map((b) => ({ ...b })), shoe: { ...shoe.current }, now, left });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  function begin() {
    killsRef.current = 0;
    setKills(0);
    shoe.current = { x: 50, y: 55, stomp: 0 };
    setPhase("play");
    arenaRef.current?.focus();
  }

  const { bugs: list, shoe: s, now, left } = view;
  const stomping = now - s.stomp < 140;
  const done = kills >= target;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Keyboard size={13} /> WASD to move · Space to stomp
        </span>
        <span className="flex items-center gap-3">
          <span className={done ? "text-good" : "text-accent"}>
            {kills}/{target} kills
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer size={12} /> {left.toFixed(0)}s
          </span>
          {phase === "play" && done && (
            <button
              onClick={() => {
                setPhase("over");
                onFinish(killsRef.current);
              }}
              className="rounded-md bg-good px-2 py-1 font-semibold text-canvas"
            >
              Submit now
            </button>
          )}
        </span>
      </div>
      <div
        ref={arenaRef}
        tabIndex={0}
        onPointerDown={(e) => {
          if (phase !== "play" || !arenaRef.current) return;
          const r = arenaRef.current.getBoundingClientRect();
          shoe.current.x = ((e.clientX - r.left) / r.width) * 100;
          shoe.current.y = ((e.clientY - r.top) / r.height) * 100;
          stomp(e.timeStamp);
        }}
        className="relative aspect-[16/10] w-full select-none overflow-hidden rounded-xl border border-line-strong bg-[#17140f] outline-none focus:border-accent/60"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      >
        <div className="vignette pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute left-3 top-2 font-mono text-[10px] uppercase tracking-[0.25em] text-muted">
          The Arena · somewhere under the city
        </div>

        {list.map((b) => {
          const angle = (Math.atan2(b.vy / 1.6, b.vx) * 180) / Math.PI + 90;
          return (
            <div
              key={b.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
            >
              {b.dead ? (
                <div style={{ opacity: 1 - Math.min(1, (now - b.dead) / 1200) * 0.6 }}>
                  <svg viewBox="0 0 100 100" width="46" height="46">
                    <path
                      d="M50 18 C 60 30, 78 20, 74 38 C 92 40, 84 56, 72 60 C 82 76, 64 82, 56 72 C 50 90, 36 82, 38 68 C 20 76, 14 60, 28 54 C 10 44, 22 30, 36 36 C 32 18, 44 14, 50 18 Z"
                      fill="#5a3a1c"
                    />
                    <circle cx="50" cy="50" r="12" fill="#3a2214" />
                  </svg>
                </div>
              ) : (
                <svg viewBox="0 0 60 100" width="28" height="46" style={{ transform: `rotate(${angle}deg)` }}>
                  <g stroke="#2a1a10" strokeWidth="2.4" fill="none" strokeLinecap="round" className="animate-[legs_0.1s_linear_infinite_alternate]">
                    <path d="M27 14 C 18 4, 8 2, 2 0" />
                    <path d="M33 14 C 42 4, 52 2, 58 0" />
                    <path d="M22 40 L 6 32" />
                    <path d="M38 40 L 54 32" />
                    <path d="M21 52 L 4 58" />
                    <path d="M39 52 L 56 58" />
                    <path d="M22 64 L 8 86" />
                    <path d="M38 64 L 52 86" />
                  </g>
                  <ellipse cx="30" cy="24" rx="11" ry="8" fill="#5a3219" />
                  <ellipse cx="30" cy="58" rx="13" ry="26" fill="#7d4524" />
                </svg>
              )}
            </div>
          );
        })}

        {/* the shoe: shadow + sole */}
        {phase === "play" && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          >
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-black/50 blur-sm transition-all duration-100"
              style={{ width: stomping ? 62 : 52, height: stomping ? 92 : 76 }}
            />
            <svg
              viewBox="0 0 60 100"
              width="56"
              height="92"
              className="relative transition-transform duration-100"
              style={{ transform: stomping ? "translateY(0) scale(0.92)" : "translateY(-14px) scale(1.06)" }}
            >
              <path
                d="M30 2 C 48 2, 56 18, 54 36 C 52 50, 46 56, 46 64 C 46 80, 44 98, 30 98 C 16 98, 14 80, 14 64 C 14 56, 8 50, 6 36 C 4 18, 12 2, 30 2 Z"
                fill="#e2582a"
                stroke="#ece4d4"
                strokeWidth="2"
              />
              <g stroke="#8c2f10" strokeWidth="2.2" strokeLinecap="round">
                <path d="M16 18 L 44 18" />
                <path d="M12 28 L 48 28" />
                <path d="M12 38 L 48 38" />
                <path d="M20 74 L 40 74" />
                <path d="M20 84 L 40 84" />
              </g>
            </svg>
          </div>
        )}

        {phase === "intro" && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 p-6 text-center">
            <div>
              <div className="eyebrow">Hackathon protocol</div>
              <div className="mt-2 text-lg font-semibold">No roaches in the venue? Fight them here.</div>
              <div className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Move the shoe with WASD or the arrow keys. Space stomps. They flee when you get close. On a phone, tap to stomp.
              </div>
              <button onClick={begin} className="btn btn-primary mt-5 px-6 py-2.5">
                Enter the arena
              </button>
            </div>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 grid place-items-center bg-black/65 p-6 text-center">
            <div>
              <div className="eyebrow">{done ? "Contract fulfilled" : "Not enough"}</div>
              <div className="mt-2 font-mono text-5xl font-bold text-accent">{kills}</div>
              <div className="text-sm text-muted">{done ? "The Supreme has seen it." : `The contract needs ${target}.`}</div>
              <div className="mt-5 flex justify-center gap-2">
                <button onClick={begin} className="btn btn-secondary">
                  <RotateCcw size={14} /> Again
                </button>
                {done && (
                  <button onClick={() => onFinish(kills)} className="btn btn-primary px-5">
                    Submit {kills} {kills === 1 ? "kill" : "kills"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
