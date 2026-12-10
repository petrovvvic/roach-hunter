"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Coins,
  Crosshair,
  Flag,
  Crown,
  Footprints,
  Images,
  Lock,
  Swords as SwordsIcon,
  LogOut,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  ScrollText,
  Shield,
  Swords,
  ThumbsUp,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Arena from "@/components/Arena";
import { Archive as LoreArchive, Redacted, Transmission } from "@/components/Lore";
import Onboarding from "@/components/Onboarding";
import { LOADING_LINES } from "@/lib/lore";
import type { BoroughControl, BoroughShape } from "@/components/WarMap";
import { supabase } from "@/lib/supabase";
import type { Claim, Contract, Crew, Hotspot, Profile, Proof } from "@/lib/types";
import { KIND_LABEL, RANK_TITLE, SOURCE_COLOR, SOURCE_LABEL } from "@/lib/types";

const WarMap = dynamic(() => import("@/components/WarMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading the front lines…</div>,
});

const RoachMap = dynamic(() => import("@/components/RoachMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading map…</div>,
});

type Tab = "map" | "war" | "contracts" | "feed" | "crews" | "ranks" | "archive";
type WarRow = { borough: string; crew_id: string; crew_name: string; kills: number; raids: number };
const BOROUGHS = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];
const CREW_COLORS = ["#e2582a", "#cfae63", "#79a2db", "#63b083", "#d46a8a", "#b98b5e", "#8fb8a8"];
const ME_KEY = "roach-hunter:me";

const CONTRACT_SELECT =
  "*, issuer:profiles!contracts_issuer_id_fkey(name,rank), hotspot:hotspots(*), crew:crews(name)";

const KIND_ICON: Record<Contract["kind"], LucideIcon> = { kill: Footprints, report: Phone, rally: Megaphone };

const NAV: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "map", label: "Hunting grounds", icon: MapIcon },
  { id: "war", label: "Borough war", icon: Flag },
  { id: "contracts", label: "Contracts", icon: ScrollText },
  { id: "feed", label: "Kill log", icon: Images },
  { id: "crews", label: "Crews", icon: Users },
  { id: "ranks", label: "Hall of fame", icon: Trophy },
  { id: "archive", label: "The Archive", icon: Lock },
];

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
  const [war, setWar] = useState<WarRow[]>([]);
  const [shapes, setShapes] = useState<BoroughShape[]>([]);
  const [rsvpCounts, setRsvpCounts] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);

  const [reportMode, setReportMode] = useState(false);
  const [showAll, setShowAll] = useState(false);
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

  const flash = (msg: string, bad = false) => {
    setToast({ msg, bad });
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
    const [c, cr, hu, pr, rs, wr] = await Promise.all([
      supabase.from("contracts").select(CONTRACT_SELECT).order("created_at", { ascending: false }),
      supabase.from("crew_leaderboard").select("*").order("kills", { ascending: false }),
      supabase.from("profiles").select("*").order("kills", { ascending: false }).limit(50),
      supabase
        .from("proofs")
        .select("*, hunter:profiles!proofs_hunter_id_fkey(name), claim:claims(contract:contracts(title))")
        .order("created_at", { ascending: false })
        .limit(40),
      supabase.from("rally_rsvps").select("contract_id"),
      supabase.from("borough_war").select("*"),
    ]);
    setWar((wr.data as WarRow[]) ?? []);
    setContracts((c.data as Contract[]) ?? []);
    setCrews((cr.data as Crew[]) ?? []);
    setHunters((hu.data as Profile[]) ?? []);
    setProofs((pr.data as Proof[]) ?? []);
    const counts: Record<string, number> = {};
    for (const r of rs.data ?? []) counts[r.contract_id] = (counts[r.contract_id] ?? 0) + 1;
    setRsvpCounts(counts);
    if (meId) {
      const [p, cl] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", meId).maybeSingle(),
        supabase.from("claims").select("*").eq("hunter_id", meId),
      ]);
      if (p.data) setMe(p.data as Profile);
      else localStorage.removeItem(ME_KEY);
      setMyClaims((cl.data as Claim[]) ?? []);
    }
  }, []);

  useEffect(() => {
    const id = localStorage.getItem(ME_KEY);
    (async () => {
      loadHotspots();
      supabase
        .from("boroughs")
        .select("name, geom")
        .then(({ data }) => setShapes((data as BoroughShape[]) ?? []));
      await loadGame(id ?? undefined);
      setBooting(false);
    })();
  }, [loadHotspots, loadGame]);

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
      flash(error.message, true);
      return null;
    }
    return data as T;
  }

  async function register(name: string, code: string) {
    return rpc<Profile>("join_hunt", { p_name: name, p_code: code || null });
  }

  function enter(p: Profile, to: Tab = "map") {
    localStorage.setItem(ME_KEY, p.id);
    setMe(p);
    setTab(to);
    flash("Transmission received: your first contract is waiting.");
    loadGame(p.id);
  }

  async function accept(c: Contract) {
    if (!me) return;
    const cl = await rpc<Claim>("accept_contract", { p_hunter: me.id, p_contract: c.id });
    if (cl) {
      flash(c.kind === "rally" ? "You're on the list. See you there." : "Contract accepted.");
      refresh();
    }
  }

  const claimFor = (contractId: string) => myClaims.find((c) => c.contract_id === contractId);
  const myContracts = contracts.filter((c) => !c.assignee_id || c.assignee_id === me?.id);
  const contractSpots = useMemo(
    () => new Set(contracts.filter((c) => c.status === "open" && c.hotspot_id).map((c) => c.hotspot_id)),
    [contracts],
  );
  const visibleHotspots = useMemo(
    () => hotspots.filter((h) => layers[h.source] && (showAll || h.featured || contractSpots.has(h.id))),
    [hotspots, layers, showAll, contractSpots],
  );
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const h of hotspots) if (showAll || h.featured) m[h.source] = (m[h.source] ?? 0) + 1;
    return m;
  }, [hotspots, showAll]);
  const openCount = myContracts.filter((c) => c.status === "open").length;

  if (booting) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <Logo />
          <div className="animate-pulse font-mono text-[11px] uppercase tracking-[0.25em] text-muted">{LOADING_LINES[0]}</div>
        </div>
      </div>
    );
  }

  if (!me) return <Onboarding hotspotCount={hotspots.length} onRegister={register} onEnter={enter} />;

  const myCrew = crews.find((c) => c.id === me.crew_id);

  return (
    <div className="flex h-screen flex-col bg-canvas text-ink md:flex-row">
      {/* sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="px-5 pb-4 pt-5">
          <Logo />
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
                tab === n.id ? "bg-sunken font-medium text-ink" : "text-ink-2 hover:bg-canvas"
              }`}
            >
              <n.icon size={16} strokeWidth={tab === n.id ? 2.2 : 1.8} />
              {n.label}
              {n.id === "contracts" && openCount > 0 && (
                <span className="ml-auto rounded-md bg-accent-soft px-1.5 text-[11px] font-semibold text-accent">{openCount}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="mx-3 mb-0">
          <Transmission compact />
        </div>
        <div className="m-3 rounded-xl border border-line p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={me.name} rank={me.rank} />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{me.name}</div>
              <div className="truncate text-xs text-muted">
                {RANK_TITLE[me.rank]}
                {myCrew ? ` · ${myCrew.name}` : ""}
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat icon={Coins} label="Coins" value={me.coins.toLocaleString()} accent />
            <Stat icon={Footprints} label="Kills" value={me.kills.toLocaleString()} />
          </div>
          <button
            onClick={() => {
              localStorage.removeItem(ME_KEY);
              setMe(null);
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs text-muted hover:bg-canvas hover:text-ink"
          >
            <LogOut size={12} /> Sign out
          </button>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 md:hidden">
        <Logo small />
        <div className="flex items-center gap-2 text-sm">
          <span className="flex items-center gap-1 rounded-lg bg-accent-soft px-2 py-1 font-semibold text-accent">
            <Coins size={14} /> {me.coins}
          </span>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {tab === "map" && (
          <div className="relative h-full">
            <RoachMap
              hotspots={visibleHotspots}
              contracts={myContracts}
              reportMode={reportMode}
              onPickLocation={(lat, lng) => {
                setSighting({ lat, lng });
                setReportMode(false);
              }}
              onPostContract={(h) => setPostAt(h)}
              onOpenContract={(c) => setOpenContract(c)}
            />
            {/* layers panel */}
            <div className="card absolute left-4 top-4 z-[1000] w-64 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.55)] bg-surface/95 backdrop-blur">
              <div className="eyebrow">Targets on the map</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">{visibleHotspots.length.toLocaleString()}</div>
              <div className="mt-3 space-y-1">
                {(Object.keys(SOURCE_LABEL) as Hotspot["source"][]).map((s) => (
                  <label
                    key={s}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-[13px] hover:bg-canvas"
                  >
                    <input
                      type="checkbox"
                      className="accent-[#e2582a]"
                      checked={layers[s]}
                      onChange={(e) => setLayers({ ...layers, [s]: e.target.checked })}
                    />
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: SOURCE_COLOR[s] }} />
                    <span className={layers[s] ? "text-ink" : "text-muted"}>{SOURCE_LABEL[s]}</span>
                    <span className="ml-auto tabular-nums text-muted">{(counts[s] ?? 0).toLocaleString()}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-[12px] text-muted">
                <span className="inline-block h-3 w-3 rounded-full border-2 border-ink bg-[#e8893a]" />
                Open contract at this spot
              </div>
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12px] text-ink-2">
                <input type="checkbox" className="accent-[#e2582a]" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
                Show all intel ({hotspots.length.toLocaleString()})
              </label>
            </div>
            {/* actions */}
            <div className="absolute bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
              <button
                onClick={() => setReportMode((v) => !v)}
                className={`btn ${reportMode ? "bg-good text-canvas" : "btn-secondary border-transparent"}`}
              >
                <MapPin size={15} />
                {reportMode ? "Click the map to drop a pin" : "Report sighting"}
                {!reportMode && <span className="text-xs text-muted">+2</span>}
              </button>
              <button onClick={() => setPostAt("none")} className="btn btn-primary">
                <Plus size={15} /> New contract
              </button>
            </div>
          </div>
        )}

        {tab === "war" && (
          <BoroughWar
            me={me}
            crews={crews}
            war={war}
            shapes={shapes}
            onGo={() => setTab("contracts")}
          />
        )}

        {tab === "contracts" && (
          <ContractBoard
            me={me}
            contracts={myContracts}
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
                flash("Crew founded. You're the Captain now.");
                refresh();
              }
            }}
            onJoin={async (crew) => {
              await rpc("join_crew", { p_profile: me.id, p_crew: crew.id });
              flash(`Joined ${crew.name}`);
              refresh();
            }}
          />
        )}

        {tab === "ranks" && <Ranks hunters={hunters} crews={crews} meId={me.id} />}

        {tab === "archive" && <LoreArchive kills={me.kills} />}
      </main>

      {/* mobile bottom nav */}
      <nav className="flex border-t border-line bg-surface md:hidden">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setTab(n.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${tab === n.id ? "text-accent" : "text-muted"}`}
          >
            <n.icon size={18} />
            {n.label}
          </button>
        ))}
      </nav>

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
              flash("Sighting logged. +2 coins");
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
              flash(me.rank === "supreme" ? "Main contract issued." : "Contract posted.");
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
          onSubmit={async (file, kills, caption, method) => {
            let url: string | null = null;
            if (file) {
              const path = `${me.id}/${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, "_")}`;
              const up = await supabase.storage.from("proofs").upload(path, file);
              if (up.error) {
                flash(`Upload failed: ${up.error.message}`, true);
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
              p_method: method,
            });
            if (pr) {
              flash(
                proofFor.contract.title === "First Blood"
                  ? "First Blood. The Supreme knows your name now."
                  : `Contract complete. +${proofFor.contract.reward + Math.min(kills, 50)} coins`,
              );
              setProofFor(null);
              setTab("feed");
              refresh();
            }
          }}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-24 left-1/2 z-[3000] flex -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border border-line-strong shadow-[0_10px_40px_rgba(0,0,0,0.6)] ${
            toast.bad ? "bg-[#5a1a10] text-ink" : "bg-sunken text-ink"
          }`}
        >
          {toast.bad ? <X size={15} /> : <Check size={15} />}
          {toast.msg}
        </div>
      )}
    </div>
  );
}

// ================= primitives =================

function Logo({ small }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`grid place-items-center rounded-lg border border-accent/40 bg-accent-soft text-accent ${small ? "h-7 w-7" : "h-8 w-8"}`}>
        <Crosshair size={small ? 15 : 17} strokeWidth={2} />
      </div>
      <div className="leading-tight">
        <div className="font-mono text-[13px] font-semibold uppercase tracking-[0.18em]">Roach Hunter</div>
        {!small && <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">NYC · Pest Division</div>}
      </div>
    </div>
  );
}

function Avatar({ name, rank }: { name: string; rank: Profile["rank"] }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="relative">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-sunken text-xs font-semibold text-ink-2">{initials}</div>
      {rank !== "hunter" && (
        <div className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border-2 border-surface bg-accent text-white">
          {rank === "supreme" ? <Crown size={8} /> : <Shield size={8} />}
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, accent }: { icon: LucideIcon; label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-lg px-2.5 py-2 ${accent ? "bg-accent-soft" : "bg-canvas"}`}>
      <div className="flex items-center gap-1 text-[11px] text-muted">
        <Icon size={11} /> {label}
      </div>
      <div className={`text-sm font-semibold tabular-nums ${accent ? "text-accent" : ""}`}>{value}</div>
    </div>
  );
}

function PageShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-4xl px-5 py-8 md:px-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}

function TierBadge({ tier }: { tier: Contract["tier"] }) {
  const cfg = {
    main: { cls: "bg-accent-soft text-accent", label: "Main", icon: Crown },
    crew: { cls: "bg-info-soft text-info", label: "Crew", icon: Shield },
    open: { cls: "bg-sunken text-ink-2", label: "Open", icon: Swords },
  }[tier];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}>
      <cfg.icon size={11} /> {cfg.label}
    </span>
  );
}

function KindTag({ c }: { c: Contract }) {
  const Icon = KIND_ICON[c.kind];
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-muted">
      <Icon size={12} />
      {KIND_LABEL[c.kind]}
      {c.kind === "kill" ? ` · ${c.target_count} ${c.target_count === 1 ? "roach" : "roaches"}` : ""}
    </span>
  );
}

// ================= screens =================

function BoroughWar({
  me,
  crews,
  war,
  shapes,
  onGo,
}: {
  me: Profile;
  crews: Crew[];
  war: WarRow[];
  shapes: BoroughShape[];
  onGo: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const colorOf = (crewId: string) => {
    const ids = [...crews].map((c) => c.id).sort();
    return CREW_COLORS[Math.max(0, ids.indexOf(crewId)) % CREW_COLORS.length];
  };

  const fronts = BOROUGHS.map((b) => {
    const rows = war.filter((w) => w.borough === b).sort((a, z) => z.kills - a.kills);
    const total = rows.reduce((n, r) => n + r.kills, 0);
    const leader = rows[0];
    const contested = rows.length > 1 && rows[1].kills >= leader.kills * 0.75;
    return { borough: b, rows, total, leader, contested };
  });

  const control: Record<string, BoroughControl> = {};
  for (const f of fronts) {
    control[f.borough] = {
      color: f.leader ? colorOf(f.leader.crew_id) : null,
      label: f.leader ? `${f.leader.crew_name}${f.contested ? " · contested" : ""}` : "Unclaimed",
      contested: f.contested,
    };
  }

  const myCrew = crews.find((c) => c.id === me.crew_id);
  const held = myCrew ? fronts.filter((f) => f.leader?.crew_id === myCrew.id).length : 0;
  const focus = fronts.find((f) => f.borough === selected);

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <div className="relative min-h-[45%] flex-1">
        <WarMap shapes={shapes} control={control} selected={selected} onSelect={setSelected} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] bg-gradient-to-b from-canvas via-canvas/80 to-transparent px-5 pb-10 pt-4">
          <div className="eyebrow">Live front lines</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight">Borough war</div>
          <div className="mt-1 max-w-xs text-xs text-muted">
            The crew with the most kills in a borough controls it. Dashed borders are contested. Click a borough.
          </div>
        </div>
      </div>
      <aside className="w-full shrink-0 overflow-y-auto border-l border-line bg-surface lg:w-[380px]">
        <div className="border-b border-line p-5">
          {myCrew ? (
            <>
              <div className="eyebrow">Your crew</div>
              <div className="mt-1 flex items-center gap-2 font-semibold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(myCrew.id) }} />
                {myCrew.name}
              </div>
              <div className="mt-1 text-sm text-muted">
                Holding <b className="text-ink">{held}</b> of 5 boroughs.
              </div>
            </>
          ) : (
            <>
              <div className="eyebrow">No allegiance</div>
              <div className="mt-1 text-sm text-ink-2">Join or found a crew to fight for a borough. Lone hunters don&apos;t hold territory.</div>
            </>
          )}
        </div>
        <ol className="divide-y divide-line">
          {(focus ? [focus] : fronts).map((f) => (
            <li key={f.borough} className="cursor-pointer p-5 hover:bg-sunken/50" onClick={() => setSelected(f.borough === selected ? null : f.borough)}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="eyebrow">{f.borough}</div>
                  <div className="mt-1 flex items-center gap-2 font-medium">
                    {f.leader ? (
                      <>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(f.leader.crew_id) }} />
                        {f.leader.crew_name}
                      </>
                    ) : (
                      <span className="text-muted">Unclaimed territory</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  {f.contested && (
                    <span className="rounded border border-accent/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-accent">
                      Contested
                    </span>
                  )}
                  <div className="mt-1 text-xs tabular-nums text-muted">{f.total} kills</div>
                </div>
              </div>
              {f.total > 0 ? (
                <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-sunken">
                  {f.rows.map((r) => (
                    <div
                      key={r.crew_id}
                      title={`${r.crew_name}: ${r.kills}`}
                      style={{ width: `${(r.kills / f.total) * 100}%`, background: colorOf(r.crew_id) }}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-3 h-2 rounded-full border border-dashed border-line-strong" />
              )}
              {(focus || f.rows.length > 1) && f.rows.length > 0 && (
                <ul className="mt-3 space-y-1 text-[13px]">
                  {f.rows.map((r, i) => (
                    <li key={r.crew_id} className="flex items-center gap-2">
                      <span className="w-4 font-mono text-[11px] text-muted">{i + 1}</span>
                      <span className="h-2 w-2 rounded-full" style={{ background: colorOf(r.crew_id) }} />
                      <span className={`flex-1 truncate ${r.crew_id === me.crew_id ? "font-semibold text-ink" : "text-ink-2"}`}>{r.crew_name}</span>
                      <span className="tabular-nums text-muted">{r.kills}</span>
                    </li>
                  ))}
                </ul>
              )}
              {myCrew && f.leader?.crew_id !== myCrew.id && (
                <div className="mt-3 text-xs text-muted">
                  {f.leader
                    ? `${myCrew.name} needs ${f.leader.kills - (f.rows.find((r) => r.crew_id === myCrew.id)?.kills ?? 0) + 1} kills to take it.`
                    : "First crew to make a kill here takes it."}
                </div>
              )}
            </li>
          ))}
        </ol>
        <div className="p-5">
          <button onClick={onGo} className="btn btn-primary w-full py-2.5">
            <Crosshair size={15} /> Find a contract and attack
          </button>
          {focus && (
            <button onClick={() => setSelected(null)} className="mt-2 w-full text-xs text-muted hover:text-ink">
              Show all boroughs
            </button>
          )}
        </div>
      </aside>
    </div>
  );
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
  const [filter, setFilter] = useState<"all" | Contract["tier"]>("all");
  const open = props.contracts
    .filter((c) => c.status === "open" && (filter === "all" || c.tier === filter))
    .sort((a, b) => Number(!!b.assignee_id) - Number(!!a.assignee_id));
  return (
    <PageShell
      title="Contracts"
      subtitle="Main contracts come from the Supreme. Captains post for their crews. Anyone can put up a bounty."
      action={
        <button onClick={props.onPost} className="btn btn-primary shrink-0">
          <Plus size={15} /> New contract
        </button>
      }
    >
      <div className="mb-4 inline-flex rounded-lg border border-line bg-surface p-0.5 text-sm">
        {(["all", "main", "crew", "open"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-md px-3 py-1 capitalize ${filter === f ? "bg-sunken font-medium text-ink" : "text-muted hover:text-ink"}`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="card divide-y divide-line overflow-hidden">
        {open.length === 0 && <div className="p-10 text-center text-sm text-muted">No open contracts here yet.</div>}
        {open.map((c) => {
          const claim = props.claimFor(c.id);
          const crewLocked = c.tier === "crew" && c.crew_id !== props.me.crew_id;
          return (
            <div key={c.id} className="flex items-center gap-4 px-5 py-4 transition hover:bg-canvas/60">
              <button onClick={() => props.onOpen(c)} className="min-w-0 flex-1 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <TierBadge tier={c.tier} />
                  {c.assignee_id && (
                    <span className="rounded border border-accent/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                      For your eyes only
                    </span>
                  )}
                  <KindTag c={c} />
                </div>
                <div className="mt-1.5 truncate font-medium">{c.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted">
                  <span>by {c.issuer?.name}</span>
                  {c.hotspot?.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} />
                      {c.hotspot.address}, {c.hotspot.borough}
                    </span>
                  )}
                  {c.kind === "rally" && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={11} />
                      {c.rally_at ? new Date(c.rally_at).toLocaleDateString() : "TBD"} · {props.rsvpCounts[c.id] ?? 0} going
                    </span>
                  )}
                </div>
              </button>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums">{c.reward}</div>
                  <div className="text-[11px] text-muted">coins</div>
                </div>
                <div className="w-32 text-right">
                  {!claim && !crewLocked && (
                    <button onClick={() => props.onAccept(c)} className="btn btn-secondary w-full">
                      {c.kind === "rally" ? "RSVP" : "Accept"}
                    </button>
                  )}
                  {crewLocked && !claim && <span className="text-xs text-muted">{c.crew?.name} only</span>}
                  {claim?.status === "active" && (
                    <button onClick={() => props.onProof(claim, c)} className="btn w-full bg-good text-canvas hover:opacity-90">
                      <Camera size={14} /> Submit proof
                    </button>
                  )}
                  {claim?.status === "done" && (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-good">
                      <Check size={14} /> Completed
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}

function KillFeed({ proofs, onStomp }: { proofs: Proof[]; onStomp: (p: Proof) => void }) {
  return (
    <PageShell title="Kill log" subtitle="Every kill is sworn on the slipper. Stomp the ones you respect.">
      {proofs.length === 0 && (
        <div className="card grid place-items-center gap-2 p-16 text-center">
          <Footprints className="text-muted" />
          <div className="font-medium">No kills yet</div>
          <div className="text-sm text-muted">Accept a contract and be the first on the board.</div>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {proofs.map((p) => (
          <div key={p.id} className="card overflow-hidden">
            {p.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo_url} alt="proof" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center bg-sunken">
                <div className="flex flex-col items-center gap-2 text-center">
                  <SwordsIcon size={30} className="text-accent/70" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted">
                    {p.method === "arena" ? "Proven in the arena" : "No photo. Honor only."}
                  </span>
                </div>
              </div>
            )}
            <div className="p-4">
              <div className="flex items-baseline justify-between gap-2">
                <div className="truncate font-medium">{p.hunter?.name}</div>
                <div className="shrink-0 text-sm font-semibold text-accent tabular-nums">{p.kill_count} {p.kill_count === 1 ? "kill" : "kills"}</div>
              </div>
              <div className="mt-0.5 truncate text-xs text-muted">{p.claim?.contract?.title}</div>
              {p.caption && <div className="mt-2 text-sm text-ink-2">&ldquo;{p.caption}&rdquo;</div>}
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="text-[11px] text-muted">Sworn on the slipper</span>
                <button
                  onClick={() => onStomp(p)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:border-accent hover:text-accent"
                >
                  <ThumbsUp size={12} /> {p.stomps}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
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
    <PageShell title="Crews" subtitle="Hunt together. Captains post crew-only contracts.">
      <div className="grid gap-3 sm:grid-cols-2">
        {props.crews.map((c) => (
          <div key={c.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-muted">{c.borough}</div>
              </div>
              {props.me.crew_id === c.id ? (
                <span className="rounded-md bg-good-soft px-2 py-0.5 text-xs font-medium text-good">Your crew</span>
              ) : props.me.rank === "captain" ? null : (
                <button onClick={() => props.onJoin(c)} className="btn btn-secondary px-3 py-1 text-xs">
                  Join
                </button>
              )}
            </div>
            {c.motto && <div className="mt-3 text-sm text-ink-2">&ldquo;{c.motto}&rdquo;</div>}
            <div className="mt-4 flex gap-5 border-t border-line pt-3 text-xs text-muted">
              <span>
                <b className="text-ink">{c.members}</b> members
              </span>
              <span>
                <b className="text-ink">{c.kills}</b> kills
              </span>
            </div>
          </div>
        ))}
      </div>
      {props.me.rank !== "captain" && (
        <form
          className="card mt-6 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) props.onCreate(name, borough, motto);
          }}
        >
          <div className="font-medium">Start a crew</div>
          <div className="text-sm text-muted">You&apos;ll become its Captain.</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Crew name" className="input mt-0" />
            <select value={borough} onChange={(e) => setBorough(e.target.value)} className="input mt-0">
              {["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="Battle cry" className="input mt-0" />
          </div>
          <button className="btn btn-primary mt-4">Found crew</button>
        </form>
      )}
    </PageShell>
  );
}

function Ranks({ hunters, crews, meId }: { hunters: Profile[]; crews: Crew[]; meId: string }) {
  return (
    <PageShell title="Hall of fame" subtitle="Ranked by confirmed kills. The Supreme is watching.">
      <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
        <section className="card overflow-hidden">
          <div className="eyebrow border-b border-line px-5 py-3">Hunters</div>
          <ol className="divide-y divide-line">
            {hunters.map((h, i) => (
              <li key={h.id} className={`flex items-center gap-3 px-5 py-3 ${h.id === meId ? "bg-accent-soft/60" : ""}`}>
                <span className={`w-6 text-sm tabular-nums ${i < 3 ? "font-semibold text-accent" : "text-muted"}`}>{i + 1}</span>
                <Avatar name={h.name} rank={h.rank} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{h.name}</div>
                  <div className="text-xs text-muted">{RANK_TITLE[h.rank]}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums">{h.kills}</div>
                  <div className="text-[11px] text-muted tabular-nums">{h.coins.toLocaleString()} coins</div>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="card h-fit overflow-hidden">
          <div className="eyebrow border-b border-line px-5 py-3">Crews</div>
          <ol className="divide-y divide-line">
            {crews.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                <span className={`w-6 text-sm tabular-nums ${i < 3 ? "font-semibold text-accent" : "text-muted"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{c.name}</div>
                  <div className="text-xs text-muted">{c.borough}</div>
                </div>
                <div className="text-sm font-semibold tabular-nums">{c.kills}</div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </PageShell>
  );
}

// ================= modals =================

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-black/70 p-4 backdrop-blur-[3px]" onClick={onClose}>
      <div
        className={`max-h-[92vh] w-full ${wide ? "max-w-3xl" : "max-w-md"} overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-[0_30px_80px_rgba(0,0,0,0.7)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-[13px] font-medium text-ink-2">
      {label}
      {children}
    </label>
  );
}

function SightingModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (note: string, sev: number) => void }) {
  const [note, setNote] = useState("");
  const [sev, setSev] = useState(2);
  return (
    <Modal title="Report a sighting" subtitle="Drop a pin so other hunters know where to go." onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(note, sev);
        }}
      >
        <Field label="What did you see?">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Five big ones near the trash cans"
            className="input h-24 resize-none"
          />
        </Field>
        <Field label="Severity">
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setSev(n)}
                className={`rounded-lg border py-2 text-sm font-medium ${
                  sev === n ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-2 hover:border-line-strong"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] font-normal text-muted">
            <span>A couple</span>
            <span>Infestation</span>
          </div>
        </Field>
        <button className="btn btn-primary w-full py-2.5">Drop the pin</button>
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
  const place = h ? (h.name && h.source === "dohmh" ? h.name : h.address) : "";
  const [kind, setKind] = useState<Contract["kind"]>("kill");
  const [title, setTitle] = useState(h ? `Clear out ${place}` : "");
  const [desc, setDesc] = useState(h?.note ?? "");
  const [reward, setReward] = useState(props.me.rank === "supreme" ? 100 : 10);
  const [target, setTarget] = useState(5);
  const [rallyAt, setRallyAt] = useState("");
  const tier = props.me.rank === "supreme" ? "Main contract" : props.me.rank === "captain" ? "Crew contract" : "Open bounty";
  return (
    <Modal
      title={`New ${tier.toLowerCase()}`}
      subtitle={props.me.rank === "supreme" ? "Issued by the Supreme. Free to post." : `Reward comes out of your ${props.me.coins} coins.`}
      onClose={props.onClose}
    >
      <form
        className="space-y-4"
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
          <div className="flex items-start gap-2 rounded-lg bg-canvas p-3 text-[13px]">
            <MapPin size={14} className="mt-0.5 shrink-0 text-accent" />
            <div>
              <div className="font-medium">{h.name}</div>
              <div className="text-muted">
                {h.address}, {h.borough}
              </div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {(["kill", "report", "rally"] as const).map((k) => {
            const Icon = KIND_ICON[k];
            return (
              <button
                type="button"
                key={k}
                onClick={() => {
                  setKind(k);
                  if (h) setTitle(k === "kill" ? `Clear out ${place}` : k === "report" ? `Report ${place} to 311` : `Anti-roach rally at ${place}`);
                }}
                className={`flex flex-col items-center gap-1 rounded-lg border py-2.5 text-[13px] font-medium ${
                  kind === k ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-2 hover:border-line-strong"
                }`}
              >
                <Icon size={16} />
                {KIND_LABEL[k]}
              </button>
            );
          })}
        </div>
        <Field label="Title">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
        </Field>
        <Field label="Details">
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} className="input h-20 resize-none" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Reward (coins)">
            <input type="number" min={0} value={reward} onChange={(e) => setReward(+e.target.value)} className="input" />
          </Field>
          {kind === "kill" && (
            <Field label="Roaches to kill">
              <input type="number" min={1} value={target} onChange={(e) => setTarget(+e.target.value)} className="input" />
            </Field>
          )}
          {kind === "rally" && (
            <Field label="When">
              <input type="datetime-local" value={rallyAt} onChange={(e) => setRallyAt(e.target.value)} className="input" />
            </Field>
          )}
        </div>
        <button className="btn btn-primary w-full py-2.5">Publish contract</button>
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
    <Modal title={c.title} subtitle={`Issued by ${c.issuer?.name}${c.crew ? ` for ${c.crew.name}` : ""}`} onClose={props.onClose}>
      <div className="space-y-4 text-sm">
        <div className="flex items-center gap-2">
          <TierBadge tier={c.tier} />
          <KindTag c={c} />
          <span className="ml-auto font-semibold text-accent">{c.reward} coins</span>
        </div>
        {c.description && (
          <p className={`leading-relaxed text-ink-2 ${c.tier === "main" ? "border-l-2 border-accent/60 pl-3 font-serif text-[15px] italic" : ""}`}>
            <Redacted text={c.description} />
          </p>
        )}
        {c.hotspot && (
          <a
            target="_blank"
            href={`https://www.google.com/maps/dir/?api=1&destination=${c.hotspot.lat},${c.hotspot.lng}`}
            className="flex items-center gap-2 rounded-lg border border-line p-3 hover:border-line-strong"
          >
            <MapPin size={15} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{c.hotspot.name}</div>
              <div className="truncate text-xs text-muted">
                {c.hotspot.address}, {c.hotspot.borough}
              </div>
            </div>
            <span className="inline-flex items-center gap-0.5 text-xs text-muted">
              Directions <ArrowUpRight size={12} />
            </span>
          </a>
        )}
        {c.kind === "report" && (
          <a
            className="flex items-center gap-2 rounded-lg border border-line p-3 hover:border-line-strong"
            target="_blank"
            href="https://portal.311.nyc.gov/"
          >
            <Phone size={15} className="text-accent" />
            <span className="flex-1 font-medium">File the report on NYC 311</span>
            <ArrowUpRight size={14} className="text-muted" />
          </a>
        )}
        {c.kind === "rally" && (
          <div className="flex items-center gap-2 rounded-lg bg-canvas p-3">
            <Calendar size={15} className="text-accent" />
            <span>{c.rally_at ? new Date(c.rally_at).toLocaleString() : "Time TBD"}</span>
            <span className="ml-auto text-muted">{props.rsvps} going</span>
          </div>
        )}
        <div className="pt-1">
          {!props.claim && !crewLocked && (
            <button onClick={props.onAccept} className="btn btn-primary w-full py-2.5">
              {c.kind === "rally" ? "RSVP to the rally" : "Accept contract"}
            </button>
          )}
          {crewLocked && !props.claim && <div className="text-center text-muted">Only {c.crew?.name} can take this one.</div>}
          {props.claim?.status === "active" && (
            <button onClick={() => props.onProof(props.claim!)} className="btn w-full bg-good py-2.5 text-canvas hover:opacity-90">
              <Camera size={15} /> Submit proof
            </button>
          )}
          {props.claim?.status === "done" && (
            <div className="flex items-center justify-center gap-1 font-medium text-good">
              <Check size={15} /> You completed this contract
            </div>
          )}
          {c.issuer_id === props.me.id && c.status === "open" && (
            <button onClick={props.onCloseContract} className="mt-2 w-full text-xs text-muted hover:text-[#ff6b5a]">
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
  onSubmit: (file: File | null, kills: number, caption: string, method: "photo" | "arena") => Promise<void>;
}) {
  const [mode, setMode] = useState<"arena" | "photo">("arena");
  const [file, setFile] = useState<File | null>(null);
  const [kills, setKills] = useState(props.contract.kind === "kill" ? props.contract.target_count : 0);
  const [caption, setCaption] = useState("");
  const [pledge, setPledge] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const target = props.contract.kind === "kill" ? Math.max(1, props.contract.target_count) : 1;
  return (
    <Modal title="Submit proof" subtitle={props.contract.title} onClose={props.onClose} wide={mode === "arena"}>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-line bg-canvas p-1 text-sm">
        <button
          onClick={() => setMode("arena")}
          className={`rounded-md px-3 py-2 font-medium ${mode === "arena" ? "bg-accent text-white" : "text-muted hover:text-ink"}`}
        >
          You from the hackathon?
        </button>
        <button
          onClick={() => setMode("photo")}
          className={`rounded-md px-3 py-2 font-medium ${mode === "photo" ? "bg-sunken text-ink" : "text-muted hover:text-ink"}`}
        >
          I have a real photo
        </button>
      </div>

      {mode === "arena" ? (
        <Arena
          target={target}
          onFinish={async (k) => {
            setBusy(true);
            await props.onSubmit(null, k, "Proven in the arena", "arena");
            setBusy(false);
          }}
        />
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await props.onSubmit(file, kills, caption, "photo");
            setBusy(false);
          }}
        >
          <label className="grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-canvas hover:border-accent">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="preview" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1.5 text-sm text-muted">
                <Camera size={20} />
                Add a photo of the scene
              </span>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Field label="Kills">
              <input type="number" min={0} max={1000} value={kills} onChange={(e) => setKills(+e.target.value)} className="input" />
            </Field>
            <Field label="Caption">
              <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Last words" className="input" />
            </Field>
          </div>
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${
              pledge ? "border-accent bg-accent-soft" : "border-line"
            }`}
          >
            <input type="checkbox" className="accent-[#e2582a]" checked={pledge} onChange={(e) => setPledge(e.target.checked)} />
            <span>
              <span className="font-medium">I swear on my slipper</span>
              <span className="text-muted"> this is true.</span>
            </span>
          </label>
          <button disabled={!pledge || busy} className="btn btn-primary w-full py-2.5">
            {busy ? "Uploading…" : "Claim my coins"}
          </button>
        </form>
      )}
      {busy && mode === "arena" && <div className="mt-3 text-center text-sm text-muted">Sending proof to the Supreme…</div>}
    </Modal>
  );
}
