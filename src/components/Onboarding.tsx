"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Bug, Camera, Coins, Crown, Footprints, Megaphone, Phone, Shield } from "lucide-react";
import type { Profile } from "@/lib/types";

type Step = "love" | "lame" | "landmark" | "reveal" | "story" | "login" | "rules";
const ORDER: Step[] = ["love", "landmark", "reveal", "story", "login", "rules"];

const LANDMARKS = ["Empire State Building", "Times Square", "Central Park"];

export default function Onboarding({
  hotspotCount,
  onRegister,
  onEnter,
}: {
  hotspotCount: number;
  onRegister: (name: string, code: string) => Promise<Profile | null>;
  onEnter: (p: Profile) => void;
}) {
  const [step, setStep] = useState<Step>("love");
  const [landmark, setLandmark] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  const progressIndex = ORDER.indexOf(step === "lame" ? "love" : step);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white">
            <Bug size={17} strokeWidth={2.2} />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Roach Hunter</span>
        </div>
        <div className="flex gap-1.5">
          {ORDER.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === progressIndex ? "w-6 bg-accent" : i < progressIndex ? "w-1.5 bg-accent/50" : "w-1.5 bg-line-strong"
              }`}
            />
          ))}
        </div>
      </header>

      <main className="grid flex-1 place-items-center px-6 pb-16">
        <div key={step} className="w-full max-w-lg animate-[slideIn_0.35s_ease-out]">
          {step === "love" && (
            <Slide eyebrow="Question 1 of 2" title="Do you love New York?">
              <div className="mt-8 grid grid-cols-2 gap-3">
                <Choice onClick={() => setStep("landmark")}>Yes</Choice>
                <Choice onClick={() => setStep("lame")}>No</Choice>
              </div>
            </Slide>
          )}

          {step === "lame" && (
            <Slide title="…Lame :)" subtitle="We'll let it slide. The roaches won't.">
              <button onClick={() => setStep("landmark")} className="btn btn-primary mt-8 px-5 py-2.5">
                Fine, continue <ArrowRight size={15} />
              </button>
            </Slide>
          )}

          {step === "landmark" && (
            <Slide eyebrow="Question 2 of 2" title="What reminds you of New York the most?">
              <div className="mt-8 space-y-2">
                {LANDMARKS.map((l, i) => (
                  <Choice
                    key={l}
                    onClick={() => {
                      setLandmark(l);
                      setStep("reveal");
                    }}
                    left={<span className="w-5 text-sm tabular-nums text-muted">{i + 1}</span>}
                  >
                    {l}
                  </Choice>
                ))}
              </div>
            </Slide>
          )}

          {step === "reveal" && (
            <Slide
              title={`${landmark}? Okay answer.`}
              subtitle="But honestly, we think these guys are the real New York icon:"
            >
              <RoachPhoto />
              <button onClick={() => setStep("story")} className="btn btn-primary mt-6 px-5 py-2.5">
                Ew. Go on <ArrowRight size={15} />
              </button>
            </Slide>
          )}

          {step === "story" && (
            <div>
              <div className="eyebrow">A tale of the five boroughs</div>
              <div className="mt-4 space-y-4 font-serif text-[19px] leading-relaxed text-ink-2">
                <p>
                  <span className="float-left mr-2 mt-1 font-serif text-6xl leading-[0.8] text-accent">O</span>
                  nce upon a time, in a city that never sleeps, there lived{" "}
                  <b className="text-ink">{hotspotCount ? hotspotCount.toLocaleString() : "thousands of"} nests</b> of
                  cockroaches. They ruled the bodegas, the basements and the subway grates.
                </p>
                <p>
                  Then one night a stranger appeared. Nobody knows their name. Nobody has seen their face.{" "}
                  <span className="font-semibold text-ink">The Supreme Leader.</span>{" "}
                  <span className="italic text-accent">Who is he???</span>
                </p>
                <p>
                  Armed with a single golden slipper, the Supreme began a great journey: to wipe every last cockroach
                  from New York.
                </p>
                <p className="text-ink">And now, hunter, you are part of it.</p>
              </div>
              <button onClick={() => setStep("login")} className="btn btn-primary mt-8 px-5 py-2.5">
                I&apos;m in <ArrowRight size={15} />
              </button>
            </div>
          )}

          {step === "login" && (
            <Slide eyebrow="Enlist" title="What should the city call you?" subtitle="Your hunter name shows on contracts and the leaderboard.">
              <form
                className="mt-8 space-y-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!name.trim() || busy) return;
                  setBusy(true);
                  const p = await onRegister(name.trim(), code.trim());
                  setBusy(false);
                  if (p) {
                    setProfile(p);
                    setStep("rules");
                  }
                }}
              >
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Hunter name"
                    className="input mt-0 flex-1 py-2.5"
                  />
                  <button disabled={busy || !name.trim()} className="btn btn-primary px-5">
                    {busy ? "Enlisting…" : "Enlist"}
                  </button>
                </div>
                {showCode && (
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Supreme access code"
                    type="password"
                    className="input py-2.5"
                  />
                )}
              </form>
              <button
                onClick={() => setShowCode((v) => !v)}
                className="mt-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
              >
                <Crown size={12} /> I am the Supreme
              </button>
            </Slide>
          )}

          {step === "rules" && profile && (
            <Slide
              eyebrow={profile.rank === "supreme" ? "Welcome back, Supreme" : `Welcome, ${profile.name}`}
              title="The rules"
            >
              <ol className="mt-6 space-y-3">
                {[
                  [Crown, "The Supreme issues Main Contracts. They pay the most."],
                  [Shield, "Join a crew or start one. Captains post crew-only jobs."],
                  [Footprints, "Take a contract: kill, report to 311, or rally the block."],
                  [Camera, "Snap a photo and swear on your slipper. Honor system."],
                  [Coins, "Earn Crunch Coins. Climb the leaderboard."],
                ].map(([Icon, text], i) => {
                  const I = Icon as typeof Crown;
                  return (
                    <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[15px]">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                        <I size={16} />
                      </span>
                      {text as string}
                    </li>
                  );
                })}
              </ol>
              <div className="mt-3 flex items-center gap-4 px-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <Phone size={12} /> Can&apos;t go inside? Report it to 311.
                </span>
                <span className="inline-flex items-center gap-1">
                  <Megaphone size={12} /> Never trespass.
                </span>
              </div>
              <button onClick={() => onEnter(profile)} className="btn btn-primary mt-8 w-full py-3 text-[15px]">
                Start hunting <ArrowRight size={16} />
              </button>
            </Slide>
          )}

          {step !== "love" && step !== "rules" && (
            <button
              onClick={() => {
                const back: Record<Step, Step> = {
                  love: "love",
                  lame: "love",
                  landmark: "love",
                  reveal: "landmark",
                  story: "reveal",
                  login: "story",
                  rules: "login",
                };
                setStep(back[step]);
              }}
              className="mt-10 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
            >
              <ArrowLeft size={12} /> Back
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

function Slide({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h1 className="mt-2 text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">{title}</h1>
      {subtitle && <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{subtitle}</p>}
      {children}
    </div>
  );
}

function Choice({ children, onClick, left }: { children: React.ReactNode; onClick: () => void; left?: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-5 py-4 text-left text-[16px] font-medium transition hover:-translate-y-px hover:border-accent hover:shadow-[0_6px_20px_rgba(217,83,30,0.12)]"
    >
      {left}
      <span className="flex-1">{children}</span>
      <ArrowRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
    </button>
  );
}

function RoachPhoto() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
      {!failed ? (
        // Drop a real photo at public/roaches.jpg. Falls back to the illustration below.
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/roaches.jpg" alt="Cockroaches" onError={() => setFailed(true)} className="aspect-[16/10] w-full object-cover" />
      ) : (
        <div className="relative aspect-[16/10] w-full bg-[#ece7dc]">
          {[
            { x: 18, y: 30, r: -25, s: 1.1 },
            { x: 55, y: 18, r: 40, s: 0.8 },
            { x: 72, y: 58, r: 160, s: 1.25 },
            { x: 34, y: 66, r: 95, s: 0.9 },
            { x: 82, y: 22, r: -70, s: 0.6 },
            { x: 8, y: 72, r: 20, s: 0.7 },
          ].map((r, i) => (
            <RoachSvg key={i} style={{ left: `${r.x}%`, top: `${r.y}%`, transform: `rotate(${r.r}deg) scale(${r.s})` }} />
          ))}
          <div className="absolute bottom-3 left-3 rounded-md bg-surface/90 px-2 py-1 text-[11px] text-muted">
            Periplaneta americana, a true New Yorker
          </div>
        </div>
      )}
    </div>
  );
}

function RoachSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 60 100" className="absolute h-24 w-14" style={style} aria-hidden>
      <g stroke="#3b2416" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M27 14 C 18 4, 8 2, 2 0" />
        <path d="M33 14 C 42 4, 52 2, 58 0" />
        <path d="M22 40 L 8 32 L 2 36" />
        <path d="M38 40 L 52 32 L 58 36" />
        <path d="M21 52 L 6 56 L 0 66" />
        <path d="M39 52 L 54 56 L 60 66" />
        <path d="M22 64 L 10 80 L 8 92" />
        <path d="M38 64 L 50 80 L 52 92" />
      </g>
      <ellipse cx="30" cy="20" rx="8" ry="6" fill="#4a2c1a" />
      <ellipse cx="30" cy="31" rx="12" ry="8" fill="#6b3d22" />
      <ellipse cx="30" cy="58" rx="13" ry="26" fill="#7a4526" />
      <path d="M30 34 L 30 84" stroke="#4a2c1a" strokeWidth="1" />
      <ellipse cx="26" cy="50" rx="4" ry="12" fill="#9a5b33" opacity="0.5" />
    </svg>
  );
}
