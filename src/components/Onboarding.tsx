"use client";

import { useEffect, useState } from "react";
import Bootcamp, { titleFor } from "@/components/Bootcamp";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, ArrowRight, Camera, Coins, Crosshair, Crown, Footprints, Megaphone, Phone, Shield } from "lucide-react";
import type { Crew, Profile } from "@/lib/types";

type Step = "love" | "lame" | "landmark" | "reveal" | "story" | "login" | "rules" | "bootcamp" | "crew";
const ORDER: Step[] = ["love", "landmark", "reveal", "story", "login", "rules", "bootcamp", "crew"];

const LANDMARKS = ["Empire State Building", "Times Square", "Central Park"];

export default function Onboarding({
  hotspotCount,
  onRegister,
  onEnter,
}: {
  hotspotCount: number;
  onRegister: (name: string, code: string) => Promise<Profile | null>;
  onEnter: (p: Profile, tab?: "map" | "war") => void;
}) {
  const [step, setStep] = useState<Step>("love");
  const [landmark, setLandmark] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bonus, setBonus] = useState<{ score: number; coins: number } | null>(null);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    if (step !== "crew") return;
    supabase
      .from("crew_leaderboard")
      .select("*")
      .order("kills", { ascending: false })
      .then(({ data }) => setCrews((data as Crew[]) ?? []));
  }, [step]);

  const progressIndex = ORDER.indexOf(step === "lame" ? "love" : step);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(226,88,42,0.10),transparent_60%)]" />
      <div className="vignette pointer-events-none absolute inset-0" />
      <Crosshair
        size={520}
        strokeWidth={0.4}
        className="pointer-events-none absolute -right-40 -top-32 text-accent/[0.06]"
      />
      <header className="relative flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-accent/40 bg-accent-soft text-accent">
            <Crosshair size={17} strokeWidth={2} />
          </div>
          <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.18em]">Roach Hunter</span>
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

      <main className="relative grid flex-1 place-items-center px-6 pb-16">
        <div key={step} className={`w-full animate-[slideIn_0.35s_ease-out] ${step === "bootcamp" ? "max-w-3xl" : "max-w-lg"}`}>
          {step === "love" && (
            <Slide eyebrow="Question 1 of 2" title="Do you love New York?">
              <div className="mt-8 grid grid-cols-2 gap-3">
                <Choice onClick={() => setStep("landmark")}>Yes</Choice>
                <Choice onClick={() => setStep("lame")}>No</Choice>
              </div>
            </Slide>
          )}

          {step === "lame" && (
            <Slide title="…Lame :)" subtitle="Noted. The Supreme will remember this.">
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
                Show me the target <ArrowRight size={15} />
              </button>
            </Slide>
          )}

          {step === "story" && (
            <div>
              <div className="eyebrow">Classified · A tale of the five boroughs</div>
              <div className="mt-4 space-y-4 font-serif text-[19px] leading-relaxed text-ink-2">
                <p>
                  <span className="float-left mr-2 mt-1 font-serif text-6xl leading-[0.8] text-accent">O</span>
                  nce upon a time, in a city that never sleeps, there lived{" "}
                  <b className="text-ink">{hotspotCount ? hotspotCount.toLocaleString() : "thousands of"} nests</b> of
                  cockroaches. They ruled the bodegas, the basements and the subway grates.
                </p>
                <p>
                  Then one night a stranger appeared. Nobody knows their name. Nobody has seen their face.{" "}
                  <span className="font-semibold text-ink">The Supreme Leader.</span> Anonymous.{" "}
                  <span className="font-mono text-[15px] not-italic tracking-widest text-accent">WHO IS HE???</span>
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
              <button onClick={() => setStep("bootcamp")} className="btn btn-primary mt-8 w-full py-3 text-[15px]">
                Begin the hunt <Crosshair size={16} />
              </button>
            </Slide>
          )}

          {step === "bootcamp" && profile && (
            <Bootcamp
              onDone={async (score) => {
                const { data } = await supabase.rpc("finish_training", { p_profile: profile.id, p_score: score });
                setBonus({ score, coins: (data as number) ?? 0 });
                setStep("crew");
              }}
            />
          )}

          {step === "crew" && profile && (
            <Slide
              eyebrow={bonus ? `+${bonus.coins} ${bonus.coins === 1 ? "coin" : "coins"} · ${titleFor(bonus.score)[1]}` : "Allegiance"}
              title="Pick your side."
              subtitle="Five boroughs. One war. Crews take territory by the kill. Choose who you fight for."
            >
              <div className="mt-6 space-y-2">
                {crews.map((c) => (
                  <button
                    key={c.id}
                    disabled={!!joining}
                    onClick={async () => {
                      setJoining(c.id);
                      await supabase.rpc("join_crew", { p_profile: profile.id, p_crew: c.id });
                      onEnter(profile, "war");
                    }}
                    className="group flex w-full items-center gap-4 rounded-xl border border-line bg-surface px-5 py-4 text-left transition hover:-translate-y-px hover:border-accent disabled:opacity-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{c.name}</div>
                      <div className="truncate text-xs text-muted">
                        {c.borough} · {c.members} {c.members === 1 ? "hunter" : "hunters"} · {c.kills} kills
                        {c.motto ? ` · “${c.motto}”` : ""}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted group-hover:text-accent">
                      {joining === c.id ? "Joining…" : "Join"}
                    </span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => onEnter(profile, "map")}
                className="mt-4 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                Go lone wolf. I&apos;ll start my own crew later.
              </button>
            </Slide>
          )}

          {step !== "love" && step !== "rules" && step !== "bootcamp" && step !== "crew" && (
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
                  bootcamp: "rules",
                  crew: "bootcamp",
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
  return (
    <div className="relative mt-6 rotate-[-1deg] rounded-sm border border-line-strong bg-[#1a1713] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
      <div className="text-center font-mono text-[11px] uppercase tracking-[0.35em] text-muted">Roach Hunters · Pest Division</div>
      <div className="mt-1 text-center font-serif text-5xl font-black uppercase tracking-[0.12em] text-ink">Wanted</div>
      <div className="text-center font-mono text-[11px] uppercase tracking-[0.3em] text-accent">Dead. Not alive.</div>
      <div className="relative mt-4 overflow-hidden rounded-sm border border-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/roach_img.jpeg"
          alt="An American cockroach"
          className="aspect-[16/10] w-full object-cover [filter:sepia(0.35)_contrast(1.15)_brightness(0.85)]"
        />
        <div className="vignette absolute inset-0" />
        <Crosshair size={90} strokeWidth={1} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-accent/80" />
      </div>
      <div className="mt-4 flex items-end justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
        <div>
          <div>Alias: Periplaneta americana</div>
          <div>Last seen: everywhere</div>
        </div>
        <div className="text-right">
          <div>Reward</div>
          <div className="text-base font-semibold text-accent">Crunch Coins</div>
        </div>
      </div>
      <div className="absolute -right-3 top-6 rotate-12 rounded-sm border-2 border-accent px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
        Armed &amp; gross
      </div>
    </div>
  );
}
