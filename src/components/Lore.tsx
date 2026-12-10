"use client";

import { useEffect, useState } from "react";
import { Eye, Lock, Radio } from "lucide-react";
import { FRAGMENTS, TRANSMISSIONS } from "@/lib/lore";

/** Renders text where [[words]] are blacked out. Hover to peek. */
export function Redacted({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[[") ? (
          <span
            key={i}
            title="Classified"
            className="cursor-help rounded-[2px] bg-ink-2 px-0.5 text-transparent transition-colors duration-300 hover:bg-transparent hover:text-accent"
          >
            {p.slice(2, -2)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** A rotating, typewritten message from the Supreme. */
export function Transmission({ compact }: { compact?: boolean }) {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * TRANSMISSIONS.length));
  const [shown, setShown] = useState(0);
  const msg = TRANSMISSIONS[idx];
  const plain = msg.replace(/\[\[|\]\]/g, "");

  useEffect(() => {
    if (shown < plain.length) {
      const t = setTimeout(() => setShown((n) => n + 1), 28);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setIdx((i) => (i + 1) % TRANSMISSIONS.length);
      setShown(0);
    }, 9000);
    return () => clearTimeout(t);
  }, [shown, plain.length]);

  const typing = shown < plain.length;
  return (
    <div className={`rounded-xl border border-line bg-canvas/60 ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
        <Radio size={11} className="animate-pulse" /> Transmission · the Supreme
      </div>
      <p className={`mt-2 font-serif leading-snug text-ink-2 ${compact ? "min-h-[3.6em] text-[13px]" : "text-[15px]"}`}>
        {typing ? (
          <>
            {plain.slice(0, shown)}
            <span className="ml-0.5 inline-block h-[1em] w-[6px] translate-y-[2px] animate-pulse bg-accent" />
          </>
        ) : (
          <Redacted text={msg} />
        )}
      </p>
    </div>
  );
}

export function Archive({ kills }: { kills: number }) {
  const unlocked = FRAGMENTS.filter((f) => kills >= f.unlockAt).length;
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-10 md:px-10">
        <div className="eyebrow">Restricted · Clearance by kill count</div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">The Archive</h1>
        <p className="mt-2 text-sm text-muted">
          What we know about the colony, the war and the one who started it. {unlocked} of {FRAGMENTS.length} fragments
          recovered. Hover the black bars if you dare.
        </p>
        <div className="mt-8 space-y-4">
          {FRAGMENTS.map((f) => {
            const open = kills >= f.unlockAt;
            return (
              <article
                key={f.n}
                className={`rounded-xl border p-5 ${open ? "border-line bg-surface" : "border-dashed border-line bg-transparent"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">Fragment {f.n}</div>
                  {open ? (
                    <Eye size={14} className="text-accent" />
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                      <Lock size={11} /> {f.unlockAt} kills
                    </span>
                  )}
                </div>
                <h2 className={`mt-1 text-lg font-semibold ${open ? "" : "text-muted"}`}>{open ? f.title : "████████ ███"}</h2>
                {open ? (
                  <p className="mt-2 font-serif text-[16px] leading-relaxed text-ink-2">
                    <Redacted text={f.body} />
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    <div className="h-3 w-full rounded-sm bg-sunken" />
                    <div className="h-3 w-4/5 rounded-sm bg-sunken" />
                    <div className="h-3 w-3/5 rounded-sm bg-sunken" />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
