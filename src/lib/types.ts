export type Rank = "supreme" | "captain" | "hunter";

export type Profile = {
  id: string;
  name: string;
  rank: Rank;
  coins: number;
  kills: number;
  crew_id: string | null;
};

export type Hotspot = {
  id: string;
  source: "dohmh" | "hpd" | "311" | "player";
  name: string | null;
  address: string | null;
  borough: string | null;
  lat: number;
  lng: number;
  severity: number;
  last_seen: string | null;
  note: string | null;
};

export type Contract = {
  id: string;
  issuer_id: string;
  tier: "main" | "crew" | "open";
  kind: "kill" | "report" | "rally";
  title: string;
  description: string | null;
  hotspot_id: string | null;
  crew_id: string | null;
  reward: number;
  target_count: number;
  rally_at: string | null;
  status: "open" | "closed";
  created_at: string;
  issuer: { name: string; rank: Rank } | null;
  hotspot: Hotspot | null;
  crew: { name: string } | null;
};

export type Claim = {
  id: string;
  contract_id: string;
  hunter_id: string;
  status: "active" | "done";
};

export type Crew = {
  id: string;
  name: string;
  borough: string | null;
  motto: string | null;
  members: number;
  kills: number;
  coins: number;
};

export type Proof = {
  id: string;
  photo_url: string | null;
  kill_count: number;
  caption: string | null;
  stomps: number;
  created_at: string;
  hunter: { name: string } | null;
  claim: { contract: { title: string } | null } | null;
};

export const SOURCE_LABEL: Record<Hotspot["source"], string> = {
  dohmh: "Restaurant inspection",
  hpd: "Housing violation",
  "311": "311 complaint",
  player: "Hunter sighting",
};

export const SOURCE_COLOR: Record<Hotspot["source"], string> = {
  dohmh: "#f59e0b",
  hpd: "#ef4444",
  "311": "#a855f7",
  player: "#22c55e",
};

export const KIND_EMOJI: Record<Contract["kind"], string> = {
  kill: "👟",
  report: "📞",
  rally: "📣",
};

export const RANK_TITLE: Record<Rank, string> = {
  supreme: "👑 Supreme Roach Killer",
  captain: "🎖️ Captain",
  hunter: "🪳 Hunter",
};
