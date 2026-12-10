# 🪳👟 Roach Hunter NYC

A movement to rid New York of cockroaches. Take contracts, crunch roaches, earn **Crunch Coins**, and rise through the ranks.

## How it works

- **Map** of ~5,000 real roach hotspots from NYC Open Data:
  - Restaurant inspections with violation `04M` (live roaches present)
  - HPD housing violations for roaches
  - 311 complaints (Unsanitary Condition → Pests → Roaches)
  - Plus live sightings reported by hunters
- **Ranks:** 👑 Supreme Roach Killer (issues Main Contracts) → 🎖️ Captains (run crews) → 🪳 Hunters
- **Contracts:** 👟 Kill · 📞 Report to 311 · 📣 Rally (anti-roach meetups with RSVPs)
- **Proof:** photo + kill count + the sacred pledge: *"I swear on my slipper this is true."* Others can 👟 Stomp your proof.
- **Crews** by borough, plus hunter and crew leaderboards. Everything updates in realtime.

## Stack

Next.js · Supabase (Postgres, RPCs, Storage, Realtime) · Leaflet

## Run locally

```bash
cp .env.example .env.local   # fill in your Supabase URL + publishable key
npm install
npm run dev
```

Built at a hackathon. Not production-hardened: there is no real auth yet.
