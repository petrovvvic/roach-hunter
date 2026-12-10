"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Claim, Contract, Crew, Hotspot, Profile, Proof } from "@/lib/types";
import { KIND_EMOJI, RANK_TITLE, SOURCE_COLOR, SOURCE_LABEL } from "@/lib/types";

const RoachMap = dynamic(() => import("@/components/RoachMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-stone-400">Loading the roach map…</div>,
});

type Tab = "map" | "contracts" | "feed" | "crews" | "ranks";
const ME_KEY = "roach-hunter:me";

const CONTRACT_SELECT =
  "*, issuer:profiles!contracts_issuer_id_fkey(name,rank), hotspot:hotspots(*), crew:crews(name)";

export default function Home() {
  const [me, setMe] = useState<Profile | null>(null);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>("map");
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [myClaims, setMyClaims] = useState<Claim[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [hunters, setHunters] = useState<Profile[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [rsvpCounts, setRsvpCounts] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);

  const [reportMode, setReportMode] = useState(false);
  const [sighting, setSighting] = useState<{ lat: number; lng: number } | null>(null);
  const [postAt, setPostAt] = useState<Hotspot | null | "none">(null);
  const [openContract, setOpenContract] = useState<Contract | null>(null);
  const [proofFor, setProofFor] = useState<{ claim: Claim; contract: Contract } | null>(null);
  const [layers, setLayers] = useState<Record<Hotspot["source"], boolean>>({
    dohmh: true,
    hpd: true,
    "311": true,
    player: true,
  });

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // ---------- loading ----------
  const loadHotspots = useCallback(async () => {
    const all: Hotspot[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("hotspots").select("*").range(from, from + 999);
      if (error || !data) break;
      all.push(...(data as Hotspot[]));
      if (data.length < 1000) break;
    }
    setHotspots(all);
  }, []);

  const loadGame = useCallback(async (meId?: string) => {
    const [c, cr, hu, pr, rs] = await Promise.all([
      supabase.from("contracts").select(CONTRACT_SELECT).order("created_at", { ascending: false }),
      supabase.from("crew_leaderboard").select("*").order("kills", { ascending: false }),
      supabase.from("profiles").select("*").order("kills", { ascending: false }).limit(50),
      supabase
        .from("proofs")
        .select("*, hunter:profiles!proofs_hunter_id_fkey(name), claim:claims(contract:contracts(title))")
        .order("created_at", { ascending: false })
        .limit(40),
      supabase.from("rally_rsvps").select("contract_id"),
    ]);
    setContracts((c.data as Contract[]) ?? []);
    setCrews((cr.data as Crew[]) ?? []);
    setHunters((hu.data as Profile[]) ?? []);
    setProofs((pr.data as Proof[]) ?? []);
    const counts: Record<string, number> = {};
    for (const r of rs.data ?? []) counts[r.contract_id] = (counts[r.contract_id] ?? 0) + 1;
    setRsvpCounts(counts);
    if (meId) {
      const [p, cl] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", meId).single(),
        supabase.from("claims").select("*").eq("hunter_id", meId),
      ]);
      if (p.data) setMe(p.data as Profile);
      setMyClaims((cl.data as Claim[]) ?? []);
    }
  }, []);

  useEffect(() => {
    const id = localStorage.getItem(ME_KEY);
    (async () => {
      await Promise.all([loadHotspots(), loadGame(id ?? undefined)]);
      setBooting(false);
    })();
  }, [loadHotspots, loadGame]);

  // live updates
  useEffect(() => {
    const ch = supabase
      .channel("roach-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "contracts" }, () => loadGame(me?.id))
      .on("postgres_changes", { event: "*", schema: "public", table: "proofs" }, () => loadGame(me?.id))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "hotspots" }, () => loadHotspots())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [loadGame, loadHotspots, me?.id]);

  const refresh = () => loadGame(me?.id);

  // ---------- actions ----------
  async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) {
      flash(`❌ ${error.message}`);
      return null;
    }
    return data as T;
  }

  async function join(name: string, code: string) {
    const p = await rpc<Profile>("join_hunt", { p_name: name, p_code: code || null });
    if (!p) return;
    localStorage.setItem(ME_KEY, p.id);
    setMe(p);
    flash(p.rank === "supreme" ? "👑 All hail the Supreme Roach Killer" : "🪳 Welcome to the hunt. +50 Crunch Coins");
    loadGame(p.id);
  }

  async function accept(c: Contract) {
    if (!me) return;
    const cl = await rpc<Claim>("accept_contract", { p_hunter: me.id, p_contract: c.id });
    if (cl) {
      flash(c.kind === "rally" ? "📣 You're in. See you at the rally." : "🎯 Contract accepted. Go get 'em.");
      refresh();
    }
  }

  const claimFor = (contractId: string) => myClaims.find((c) => c.contract_id === contractId);

  const visibleHotspots = useMemo(() => hotspots.filter((h) => layers[h.source]), [hotspots, layers]);

  if (booting) {
    return <div className="grid min-h-screen place-items-center bg-stone-950 text-2xl text-amber-400">🪳 Summoning the hunt…</div>;
  }

  if (!me) return <JoinScreen onJoin={join} hotspotCount={hotspots.length} />;

  const myCrew = crews.find((c) => c.id === me.crew_id);

  return (
    <div className="flex h-screen flex-col bg-stone-950 text-stone-100">
      {/* header */}
      <header className="flex items-center justify-between gap-3 border-b border-stone-800 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🪳</span>
          <div>
            <div className="font-black tracking-tight text-amber-400">ROACH HUNTER NYC</div>
            <div className="text-xs text-stone-400">
              {RANK_TITLE[me.rank]} · {me.name}
              {myCrew ? ` · ${myCrew.name}` : ""}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span title="Kills">👟 {me.kills}</span>
          <span className="rounded-full bg-amber-400 px-3 py-1 font-bold text-black" title="Crunch Coins">
            🪙 {me.coins}
          </span>
          <button
            className="text-xs text-stone-500 hover:text-stone-300"
            onClick={() => {
              localStorage.removeItem(ME_KEY);
              setMe(null);
            }}
          >
            log out
          </button>
        </div>
      </header>

      {/* tabs */}
      <nav className="flex gap-1 border-b border-stone-800 px-2 text-sm">
        {(
          [
            ["map", "🗺️ Map"],
            ["contracts", "📜 Contracts"],
            ["feed", "📸 Kill Feed"],
            ["crews", "🛡️ Crews"],
            ["ranks", "🏆 Ranks"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 ${tab === t ? "border-b-2 border-amber-400 text-amber-400" : "text-stone-400 hover:text-stone-200"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="relative min-h-0 flex-1">
        {tab === "map" && (
          <div className="relative h-full">
            <RoachMap
              hotspots={visibleHotspots}
              contracts={contracts}
              reportMode={reportMode}
              onPickLocation={(lat, lng) => {
                setSighting({ lat, lng });
                setReportMode(false);
              }}
              onPostContract={(h) => setPostAt(h)}
              onOpenContract={(c) => setOpenContract(c)}
            />
            <div className="absolute left-3 top-3 z-[1000] space-y-1 rounded-lg bg-stone-900/90 p-3 text-xs shadow-lg">
              <div className="mb-1 font-bold">{visibleHotspots.length.toLocaleString()} roach hotspots</div>
              {(Object.keys(SOURCE_LABEL) as Hotspot["source"][]).map((s) => (
                <label key={s} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={layers[s]}
                    onChange={(e) => setLayers({ ...layers, [s]: e.target.checked })}
                  />
                  <span className="inline-block h-3 w-3 rounded-full" style={{ background: SOURCE_COLOR[s] }} />
                  {SOURCE_LABEL[s]} ({hotspots.filter((h) => h.source === s).length})
                </label>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <span className="inline-block h-3 w-3 rounded-full border-2 border-yellow-300" /> Has an open contract
              </div>
            </div>
            <div className="absolute bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 gap-2">
              <button
                onClick={() => setReportMode((v) => !v)}
                className={`rounded-full px-5 py-3 font-bold shadow-xl ${reportMode ? "bg-green-400 text-black" : "bg-amber-400 text-black"}`}
              >
                {reportMode ? "👆 Tap the map where you saw them" : "🪳 Report a sighting (+2🪙)"}
              </button>
              <button
                onClick={() => setPostAt("none")}
                className="rounded-full bg-stone-100 px-5 py-3 font-bold text-black shadow-xl"
              >
                📜 Post contract
              </button>
            </div>
          </div>
        )}

        {tab === "contracts" && (
          <ContractBoard
            me={me}
            contracts={contracts}
            claimFor={claimFor}
            rsvpCounts={rsvpCounts}
            onOpen={setOpenContract}
            onAccept={accept}
            onProof={(claim, contract) => setProofFor({ claim, contract })}
            onPost={() => setPostAt("none")}
          />
        )}

        {tab === "feed" && (
          <KillFeed
            proofs={proofs}
            onStomp={async (p) => {
              await rpc("stomp_proof", { p_proof: p.id });
              refresh();
            }}
          />
        )}

        {tab === "crews" && (
          <CrewsTab
            me={me}
            crews={crews}
            onCreate={async (name, borough, motto) => {
              const c = await rpc("create_crew", { p_profile: me.id, p_name: name, p_borough: borough, p_motto: motto });
              if (c) {
                flash("🛡️ Crew founded. You're the Captain now.");
                refresh();
              }
            }}
            onJoin={async (crew) => {
              await rpc("join_crew", { p_profile: me.id, p_crew: crew.id });
              flash(`🛡️ Joined ${crew.name}`);
              refresh();
            }}
          />
        )}

        {tab === "ranks" && <Ranks hunters={hunters} crews={crews} meId={me.id} />}
      </main>

      {/* modals */}
      {sighting && (
        <SightingModal
          onClose={() => setSighting(null)}
          onSubmit={async (note, severity) => {
            const h = await rpc("report_hotspot", {
              p_profile: me.id,
              p_lat: sighting.lat,
              p_lng: sighting.lng,
              p_note: note,
              p_severity: severity,
            });
            if (h) {
              flash("🪳 Sighting logged. +2 Crunch Coins");
              setSighting(null);
              loadHotspots();
              refresh();
            }
          }}
        />
      )}
      {postAt && (
        <PostContractModal
          me={me}
          hotspot={postAt === "none" ? null : postAt}
          onClose={() => setPostAt(null)}
          onSubmit={async (args) => {
            const c = await rpc("post_contract", {
              p_issuer: me.id,
              p_hotspot: postAt === "none" ? null : postAt.id,
              ...args,
            });
            if (c) {
              flash(me.rank === "supreme" ? "👑 Main Contract issued to the city" : "📜 Contract posted");
              setPostAt(null);
              refresh();
            }
          }}
        />
      )}
      {openContract && (
        <ContractModal
          me={me}
          contract={openContract}
          claim={claimFor(openContract.id)}
          rsvps={rsvpCounts[openContract.id] ?? 0}
          onClose={() => setOpenContract(null)}
          onAccept={async () => {
            await accept(openContract);
            setOpenContract(null);
          }}
          onProof={(claim) => {
            setProofFor({ claim, contract: openContract });
            setOpenContract(null);
          }}
          onCloseContract={async () => {
            await rpc("close_contract", { p_issuer: me.id, p_contract: openContract.id });
            setOpenContract(null);
            refresh();
          }}
        />
      )}
      {proofFor && (
        <ProofModal
          contract={proofFor.contract}
          onClose={() => setProofFor(null)}
          onSubmit={async (file, kills, caption) => {
            let url: string | null = null;
            if (file) {
              const path = `${me.id}/${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, "_")}`;
              const up = await supabase.storage.from("proofs").upload(path, file);
              if (up.error) {
                flash(`❌ Upload failed: ${up.error.message}`);
                return;
              }
              url = supabase.storage.from("proofs").getPublicUrl(path).data.publicUrl;
            }
            const pr = await rpc("submit_proof", {
              p_claim: proofFor.claim.id,
              p_photo_url: url,
              p_kills: kills,
              p_pledge: true,
              p_caption: caption,
            });
            if (pr) {
              flash(`💥 Contract complete! +${proofFor.contract.reward + Math.min(kills, 50)} Crunch Coins`);
              setProofFor(null);
              setTab("feed");
              refresh();
            }
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[3000] -translate-x-1/2 rounded-full bg-stone-100 px-5 py-2 font-semibold text-black shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

// ================= screens =================

function JoinScreen({ onJoin, hotspotCount }: { onJoin: (name: string, code: string) => void; hotspotCount: number }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  return (
    <div className="grid min-h-screen place-items-center bg-stone-950 p-6 text-stone-100">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="text-7xl">🪳👟</div>
        <h1 className="text-4xl font-black tracking-tight text-amber-400">ROACH HUNTER NYC</h1>
        <p className="text-stone-300">
          The city has <b className="text-amber-400">{hotspotCount.toLocaleString()}</b> known roach hotspots. Take
          contracts, crunch roaches, earn Crunch Coins, and rise through the ranks.
        </p>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onJoin(name.trim(), code.trim());
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your hunter name"
            className="w-full rounded-lg border border-stone-700 bg-stone-900 px-4 py-3 text-lg outline-none focus:border-amber-400"
          />
          {showCode && (
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Supreme code"
              type="password"
              className="w-full rounded-lg border border-amber-700 bg-stone-900 px-4 py-3 outline-none focus:border-amber-400"
            />
          )}
          <button className="w-full rounded-lg bg-amber-400 py-3 text-lg font-black text-black hover:bg-amber-300">
            JOIN THE HUNT
          </button>
        </form>
        <button onClick={() => setShowCode((v) => !v)} className="text-xs text-stone-600 hover:text-amber-400">
          👑 I am the Supreme
        </button>
      </div>
    </div>
  );
}

function TierBadge({ tier }: { tier: Contract["tier"] }) {
  const s = {
    main: "bg-amber-400 text-black",
    crew: "bg-sky-500 text-black",
    open: "bg-stone-700 text-stone-100",
  }[tier];
  const label = { main: "👑 MAIN", crew: "🛡️ CREW", open: "OPEN" }[tier];
  return <span className={`rounded px-2 py-0.5 text-[10px] font-black ${s}`}>{label}</span>;
}

function ContractBoard(props: {
  me: Profile;
  contracts: Contract[];
  claimFor: (id: string) => Claim | undefined;
  rsvpCounts: Record<string, number>;
  onOpen: (c: Contract) => void;
  onAccept: (c: Contract) => void;
  onProof: (claim: Claim, c: Contract) => void;
  onPost: () => void;
}) {
  const open = props.contracts.filter((c) => c.status === "open");
  const sections: [string, Contract[]][] = [
    ["👑 Main Contracts from the Supreme", open.filter((c) => c.tier === "main")],
    ["🛡️ Crew Contracts", open.filter((c) => c.tier === "crew")],
    ["🪳 Open Bounties", open.filter((c) => c.tier === "open")],
  ];
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">Contract Board</h2>
          <button onClick={props.onPost} className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-black">
            + Post contract
          </button>
        </div>
        {sections.map(([title, list]) => (
          <section key={title} className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-stone-400">{title}</h3>
            {list.length === 0 && <div className="text-sm text-stone-600">Nothing here yet.</div>}
            {list.map((c) => {
              const claim = props.claimFor(c.id);
              const crewLocked = c.tier === "crew" && c.crew_id !== props.me.crew_id;
              return (
                <div
                  key={c.id}
                  className={`rounded-xl border p-4 ${c.tier === "main" ? "border-amber-400/60 bg-amber-400/5" : "border-stone-800 bg-stone-900"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button onClick={() => props.onOpen(c)} className="text-left">
                      <div className="flex items-center gap-2">
                        <TierBadge tier={c.tier} />
                        <span className="text-xs text-stone-400">
                          {KIND_EMOJI[c.kind]} {c.kind.toUpperCase()}
                          {c.kind === "kill" ? ` ×${c.target_count}` : ""}
                        </span>
                      </div>
                      <div className="mt-1 font-bold">{c.title}</div>
                      <div className="text-xs text-stone-400">
                        by {c.issuer?.name}
                        {c.crew ? ` · ${c.crew.name}` : ""}
                        {c.hotspot?.address ? ` · 📍 ${c.hotspot.address}, ${c.hotspot.borough ?? ""}` : ""}
                        {c.kind === "rally" && c.rally_at ? ` · 🗓️ ${new Date(c.rally_at).toLocaleString()}` : ""}
                        {c.kind === "rally" ? ` · ${props.rsvpCounts[c.id] ?? 0} going` : ""}
                      </div>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="font-black text-amber-400">{c.reward} 🪙</span>
                      {!claim && !crewLocked && (
                        <button onClick={() => props.onAccept(c)} className="rounded bg-stone-100 px-3 py-1 text-sm font-bold text-black">
                          {c.kind === "rally" ? "I'm in" : "Accept"}
                        </button>
                      )}
                      {crewLocked && !claim && <span className="text-xs text-stone-500">crew only</span>}
                      {claim?.status === "active" && (
                        <button onClick={() => props.onProof(claim, c)} className="rounded bg-green-400 px-3 py-1 text-sm font-bold text-black">
                          📸 Submit proof
                        </button>
                      )}
                      {claim?.status === "done" && <span className="text-sm text-green-400">✅ Done</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}

function KillFeed({ proofs, onStomp }: { proofs: Proof[]; onStomp: (p: Proof) => void }) {
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
        {proofs.length === 0 && (
          <div className="col-span-full py-20 text-center text-stone-500">No kills yet. Be the first. 👟</div>
        )}
        {proofs.map((p) => (
          <div key={p.id} className="overflow-hidden rounded-xl border border-stone-800 bg-stone-900">
            {p.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo_url} alt="proof" className="aspect-square w-full object-cover" />
            ) : (
              <div className="grid aspect-square place-items-center text-6xl">🪳💥</div>
            )}
            <div className="space-y-1 p-3">
              <div className="font-bold">
                {p.hunter?.name} crunched {p.kill_count} 🪳
              </div>
              <div className="text-xs text-stone-400">{p.claim?.contract?.title}</div>
              {p.caption && <div className="text-sm">&ldquo;{p.caption}&rdquo;</div>}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-stone-500">🩴 Sworn on the slipper</span>
                <button onClick={() => onStomp(p)} className="rounded-full bg-stone-800 px-3 py-1 text-sm hover:bg-stone-700">
                  👟 Stomp {p.stomps}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CrewsTab(props: {
  me: Profile;
  crews: Crew[];
  onCreate: (name: string, borough: string, motto: string) => void;
  onJoin: (c: Crew) => void;
}) {
  const [name, setName] = useState("");
  const [borough, setBorough] = useState("Manhattan");
  const [motto, setMotto] = useState("");
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-auto max-w-3xl space-y-6">
        <h2 className="text-xl font-black">Crews</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {props.crews.map((c) => (
            <div key={c.id} className="rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div className="font-bold">{c.name}</div>
              <div className="text-xs text-stone-400">
                {c.borough} · {c.members} members · {c.kills} kills
              </div>
              {c.motto && <div className="mt-1 text-sm italic text-stone-300">&ldquo;{c.motto}&rdquo;</div>}
              <div className="mt-3">
                {props.me.crew_id === c.id ? (
                  <span className="text-sm text-green-400">Your crew</span>
                ) : props.me.rank === "captain" ? null : (
                  <button onClick={() => props.onJoin(c)} className="rounded bg-stone-100 px-3 py-1 text-sm font-bold text-black">
                    Join
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {props.me.rank !== "captain" && (
          <form
            className="space-y-2 rounded-xl border border-dashed border-stone-700 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) props.onCreate(name, borough, motto);
            }}
          >
            <div className="font-bold">Found a crew and become Captain</div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Crew name" className="input" />
            <select value={borough} onChange={(e) => setBorough(e.target.value)} className="input">
              {["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="Battle cry" className="input" />
            <button className="rounded bg-amber-400 px-4 py-2 font-bold text-black">Found crew</button>
          </form>
        )}
      </div>
    </div>
  );
}

function Ranks({ hunters, crews, meId }: { hunters: Profile[]; crews: Crew[]; meId: string }) {
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-xl font-black">🏆 Top Hunters</h2>
          <ol className="space-y-1">
            {hunters.map((h, i) => (
              <li
                key={h.id}
                className={`flex items-center justify-between rounded-lg px-3 py-2 ${h.id === meId ? "bg-amber-400/20" : "bg-stone-900"}`}
              >
                <span>
                  <span className="mr-2 text-stone-500">#{i + 1}</span>
                  {h.rank === "supreme" ? "👑 " : h.rank === "captain" ? "🎖️ " : ""}
                  {h.name}
                </span>
                <span className="text-sm text-stone-300">
                  👟 {h.kills} · 🪙 {h.coins}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-black">🛡️ Top Crews</h2>
          <ol className="space-y-1">
            {crews.map((c, i) => (
              <li key={c.id} className="flex items-center justify-between rounded-lg bg-stone-900 px-3 py-2">
                <span>
                  <span className="mr-2 text-stone-500">#{i + 1}</span>
                  {c.name} <span className="text-xs text-stone-500">{c.borough}</span>
                </span>
                <span className="text-sm text-stone-300">👟 {c.kills}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

// ================= modals =================

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-700 bg-stone-900 p-5 text-stone-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-black">{title}</h3>
          <button onClick={onClose} className="text-stone-400 hover:text-white">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SightingModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (note: string, sev: number) => void }) {
  const [note, setNote] = useState("");
  const [sev, setSev] = useState(2);
  return (
    <Modal title="🪳 Report a sighting" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(note, sev);
        }}
      >
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What did you see? e.g. 5 big ones near the trash cans"
          className="input h-24"
        />
        <div>
          <div className="mb-1 text-sm text-stone-400">How bad?</div>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setSev(n)}
                className={`flex-1 rounded py-2 ${sev === n ? "bg-amber-400 text-black" : "bg-stone-800"}`}
              >
                {"🪳".repeat(n > 3 ? 3 : n)}
                {n > 3 ? "+" : ""}
              </button>
            ))}
          </div>
        </div>
        <button className="w-full rounded-lg bg-amber-400 py-2 font-bold text-black">Drop the pin</button>
      </form>
    </Modal>
  );
}

function PostContractModal(props: {
  me: Profile;
  hotspot: Hotspot | null;
  onClose: () => void;
  onSubmit: (args: {
    p_kind: string;
    p_title: string;
    p_description: string;
    p_reward: number;
    p_target: number;
    p_rally_at: string | null;
  }) => void;
}) {
  const h = props.hotspot;
  const [kind, setKind] = useState<Contract["kind"]>("kill");
  const [title, setTitle] = useState(h ? `Clear out ${h.name ?? h.address}` : "");
  const [desc, setDesc] = useState(h?.note ?? "");
  const [reward, setReward] = useState(props.me.rank === "supreme" ? 100 : 10);
  const [target, setTarget] = useState(5);
  const [rallyAt, setRallyAt] = useState("");
  const tier = props.me.rank === "supreme" ? "👑 Main Contract" : props.me.rank === "captain" ? "🛡️ Crew Contract" : "🪳 Open Bounty";
  return (
    <Modal title={`Post ${tier}`} onClose={props.onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit({
            p_kind: kind,
            p_title: title,
            p_description: desc,
            p_reward: reward,
            p_target: target,
            p_rally_at: kind === "rally" && rallyAt ? new Date(rallyAt).toISOString() : null,
          });
        }}
      >
        {h && (
          <div className="rounded bg-stone-800 p-2 text-xs">
            📍 {h.name} · {h.address}, {h.borough}
          </div>
        )}
        <div className="flex gap-2">
          {(["kill", "report", "rally"] as const).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => {
                setKind(k);
                if (h) {
                  const place = h.name && h.source === "dohmh" ? h.name : h.address;
                  setTitle(
                    k === "kill" ? `Clear out ${place}` : k === "report" ? `Report ${place} to 311` : `Anti-roach rally at ${place}`,
                  );
                }
              }}
              className={`flex-1 rounded py-2 text-sm font-bold ${kind === k ? "bg-amber-400 text-black" : "bg-stone-800"}`}
            >
              {KIND_EMOJI[k]} {k}
            </button>
          ))}
        </div>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contract title" className="input" />
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Details" className="input h-20" />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-stone-400">
            Reward 🪙
            <input type="number" min={0} value={reward} onChange={(e) => setReward(+e.target.value)} className="input" />
          </label>
          {kind === "kill" && (
            <label className="text-xs text-stone-400">
              Roaches to crunch
              <input type="number" min={1} value={target} onChange={(e) => setTarget(+e.target.value)} className="input" />
            </label>
          )}
          {kind === "rally" && (
            <label className="text-xs text-stone-400">
              When
              <input type="datetime-local" value={rallyAt} onChange={(e) => setRallyAt(e.target.value)} className="input" />
            </label>
          )}
        </div>
        {props.me.rank !== "supreme" && (
          <div className="text-xs text-stone-500">The reward is staked from your coins ({props.me.coins} 🪙 available).</div>
        )}
        <button className="w-full rounded-lg bg-amber-400 py-2 font-bold text-black">Issue contract</button>
      </form>
    </Modal>
  );
}

function ContractModal(props: {
  me: Profile;
  contract: Contract;
  claim?: Claim;
  rsvps: number;
  onClose: () => void;
  onAccept: () => void;
  onProof: (c: Claim) => void;
  onCloseContract: () => void;
}) {
  const c = props.contract;
  const crewLocked = c.tier === "crew" && c.crew_id !== props.me.crew_id;
  return (
    <Modal title={`${KIND_EMOJI[c.kind]} ${c.title}`} onClose={props.onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-2">
          <TierBadge tier={c.tier} />
          <span className="font-black text-amber-400">{c.reward} 🪙</span>
          {c.kind === "kill" && <span className="text-stone-400">crunch {c.target_count} roaches</span>}
        </div>
        <div className="text-stone-400">
          Issued by {c.issuer?.name}
          {c.crew ? ` for ${c.crew.name}` : ""}
        </div>
        {c.description && <p>{c.description}</p>}
        {c.hotspot && (
          <div className="rounded bg-stone-800 p-2">
            📍 {c.hotspot.name} · {c.hotspot.address}, {c.hotspot.borough}
            <a
              className="ml-2 text-amber-400 underline"
              target="_blank"
              href={`https://www.google.com/maps/dir/?api=1&destination=${c.hotspot.lat},${c.hotspot.lng}`}
            >
              directions
            </a>
          </div>
        )}
        {c.kind === "report" && (
          <a className="block text-amber-400 underline" target="_blank" href="https://portal.311.nyc.gov/">
            📞 Open NYC 311 to file the report
          </a>
        )}
        {c.kind === "rally" && (
          <div>
            🗓️ {c.rally_at ? new Date(c.rally_at).toLocaleString() : "Time TBD"} · {props.rsvps} hunters going
          </div>
        )}
        <div className="pt-2">
          {!props.claim && !crewLocked && (
            <button onClick={props.onAccept} className="w-full rounded-lg bg-amber-400 py-2 font-bold text-black">
              {c.kind === "rally" ? "📣 I'm coming" : "🎯 Accept contract"}
            </button>
          )}
          {crewLocked && !props.claim && <div className="text-center text-stone-500">Only {c.crew?.name} can take this one.</div>}
          {props.claim?.status === "active" && (
            <button onClick={() => props.onProof(props.claim!)} className="w-full rounded-lg bg-green-400 py-2 font-bold text-black">
              📸 Submit proof
            </button>
          )}
          {props.claim?.status === "done" && <div className="text-center text-green-400">✅ You completed this</div>}
          {c.issuer_id === props.me.id && c.status === "open" && (
            <button onClick={props.onCloseContract} className="mt-2 w-full text-xs text-stone-500 hover:text-red-400">
              Close this contract
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function ProofModal(props: {
  contract: Contract;
  onClose: () => void;
  onSubmit: (file: File | null, kills: number, caption: string) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [kills, setKills] = useState(props.contract.kind === "kill" ? props.contract.target_count : 0);
  const [caption, setCaption] = useState("");
  const [pledge, setPledge] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  return (
    <Modal title={`📸 Proof: ${props.contract.title}`} onClose={props.onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await props.onSubmit(file, kills, caption);
          setBusy(false);
        }}
      >
        <label className="grid aspect-video cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-stone-700 bg-stone-950">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="preview" className="h-full w-full object-cover" />
          ) : (
            <span className="text-stone-500">📷 Tap to add the crime scene photo</span>
          )}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block text-xs text-stone-400">
          Roaches crunched
          <input type="number" min={0} max={1000} value={kills} onChange={(e) => setKills(+e.target.value)} className="input" />
        </label>
        <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Last words for the roaches" className="input" />
        <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-400/10 p-3 text-sm">
          <input type="checkbox" checked={pledge} onChange={(e) => setPledge(e.target.checked)} />
          🩴 I swear on my slipper this is true.
        </label>
        <button disabled={!pledge || busy} className="w-full rounded-lg bg-green-400 py-2 font-bold text-black disabled:opacity-40">
          {busy ? "Uploading…" : "Claim my coins"}
        </button>
      </form>
    </Modal>
  );
}
