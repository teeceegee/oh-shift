# Oh! Shift — Agent Workspace README

## 1. Project Overview
**Oh! Shift** is an offline-first, tactile 5×5 word-shifting Progressive Web App (PWA) for iPhone, iPad, and Desktop, live at `https://teeceegee.github.io/oh-shift/`.

### Core Gameplay Loop (v5 Production)
- **Slide Rows & Columns (`−1 pt` per shift):** Tap any of the 20 recessed edge arrows (`◀ ▶ ▲ ▼`) or swipe directly across any row or column on the 5×5 grid to wrap tiles cyclically (with 135 ms directional slide animations and a full uncommitted shift **Undo / Reset stack**).
- **1-Tap First-Letter Claiming:** Tap the **first letter** of any horizontal (left → right) or vertical (top → bottom) UK English word (`4+ Letters` default; `3+ Casual` using curated common 3-letter UK words; `5 Only` hard mode). Missed taps trigger a horizontal tile shake and cost `−1 pt`.
- **Scrabble Tile Values, 2× Gold Tiles & Cross Bonus:** Every tile carries a Scrabble-inspired value (`1–10`) multiplied by length (`×2` / `×4` / `×8`), doubled (`×2`) when routed through a **Gold Multiplier Tile**, plus `+30 pts` **Cross-Word Bonus** when claiming horizontal + vertical simultaneously.
- **Board-Aware Tile Replacements:** Replaced tiles dynamically clamp total board vowels inside `[8, 11]` and enforce per-letter caps so long sessions stay balanced indefinitely.
- **Daily 25-Shift Challenge & Final Sweep:** Deterministic daily board (`YYYY-MM-DD` local date) with a bounded **Final Sweep** (no tile respawns after shift 25) and spoiler-free result sharing.

---

## 2. Technical Details
- **Stack:** TypeScript 5, React 19, Vite 6, CSS Custom Properties (warm parchment light & deep charcoal dark modes), Vitest, `vite-plugin-pwa` (Workbox), IndexedDB (`v5` schema + `OS5:` Save Codes), single-instance Web Audio (`src/ui/audio.ts`, muted by default).
- **Repository:** `https://github.com/teeceegee/oh-shift`
- **Live Offline PWA (GitHub Pages):** `https://teeceegee.github.io/oh-shift/`
- **Source Specification:** [Oh_Shift_Game_Specification.md](file:///Volumes/Kingston%20SSD%201T/NeosDrive/08_Tech,%20Dev%20&%20AI/AI/Gemini/AntiGravity/Oh!/Oh!%20Shift/specification/Oh_Shift_Game_Specification.md) (v1.0)
- **Verification Commands:**
  - `npm run build:dict` — Rebuild front-coded UK English dictionary (`uk-en-v1`) from SCOWL tiers.
  - `npm test` — Run Vitest engine, scoring, balance, and persistence test suite.
  - `npm run sim` — Run 2,500-draw board-aware vowel/letter-cap soak simulation.
  - `npm run build` — Strict TypeScript typecheck + Vite offline PWA production bundle.
  - `npm run dev` — Start local Vite development server.

---

## 3. Confluence & Jira Cross-References

### Confluence (`TCG` Space — `https://echopost.atlassian.net`)
- **Architecture & Production Ruleset:** [Oh! Shift — Architecture, Production Ruleset (v5) & Delivery Record](https://echopost.atlassian.net/wiki/spaces/~71202051b19675b2e64a71ac2b1d79eb01b1f7/pages/40861698) (Page ID: `40861698`, Live Document)

### Jira (`EVD` Project — `https://echopost.atlassian.net`)
- **Master Epic:** [EVD-334](https://echopost.atlassian.net/browse/EVD-334) — `[Oh! Shift] Offline-First iOS/iPadOS Word Deduction PWA (MVP)`
- **Completed Tasks:** `EVD-335`, `EVD-336`, `EVD-337`, `EVD-338`, `EVD-340`, `EVD-341`, `EVD-343`, `EVD-344`, `EVD-463` (Backlog: `EVD-339`).
- See [JIRA_TICKETS.md](file:///Volumes/Kingston%20SSD%201T/NeosDrive/08_Tech,%20Dev%20&%20AI/AI/Gemini/AntiGravity/Oh!/Oh!%20Shift/JIRA_TICKETS.md) for full synchronized registry.

---

## 4. Activity & Discovery Log
- **2026-11-24:** Scaffolded project, built `uk-en-v1` front-coded UK English dictionary, implemented initial phases 1–4 (`EVD-335`–`EVD-338`), direct edge shift arrows (`EVD-340`), and v2 single-target iteration (`EVD-341`), and deployed offline PWA to GitHub Pages.
- **2026-11-25:** Iterated through v3 auto-spot (`EVD-343`), expanded SCOWL `10–40` common UK pool, and settled core loop on **v4 deliberate 1-tap first-letter claiming** (`EVD-344`) with `−1 pt` per shift.
- **2026-12-18:** Completed **v5 Full Polish & Balance Upgrade (`EVD-463`)**: implemented board-aware replacement tile generator (`8–11` vowels, per-letter caps), `4+` default + common-only 3-letter pool + `−1 pt` miss penalty, full uncommitted shift `undoStack` + `Reset`, Daily 25-shift Final Sweep (no respawns), Scrabble letter values (`1–10`) × length multipliers (`×2/×4/×8`), `2×` Gold Multiplier Tiles, directional slide animations + floating score pills + swipe-to-shift + single-`AudioContext` tactile sound toggle, and synchronized `Oh_Shift_Game_Specification.md` (v1.0) and Confluence (`40861698`). Verified with `npm test` (9/9), `npm run sim` (2,500 draws: 0 vowel/cap violations), and `npm run build`.
- **2026-12-19:** **Swipe-Only Board (`EVD-468`):** Removed the 20 edge shift arrows around the 5×5 grid to maximize tile size and visual calm; shifting now relies purely on direct horizontal/vertical grid swiping (`touch-action: none`, `24 px` threshold).
- **2026-12-19:** **v6 Challenge Mode, 6×6 Grid & Blank Wildcard Cross-Tiles (`EVD-469`):** Kept Endless & Daily modes and added **Challenge Mode** (Shift-based Streak Multiplier `1×→1.5×→2×→3×`, expiring `2×` Gold tiles, Fuse Hazard tiles `+30` defuse / `−50` blast, 3-Strike miss limit, escalating Round Quotas with clutch survival), toggleable **`5×5` / `6×6` grid sizes** (`6`-letter `×12` multiplier), and **Blank Wildcard (`+`) tiles** that must simultaneously form a horizontal AND vertical word passing through them (claimed by tapping the blank tile). Bumped schema to `v6` (`OS6:` Save Codes) with full snapshot undo/reset. Verified with `npm test` (7/7), `npm run sim` (2,000 draws across 5×5 & 6×6: 0 vowel/cap violations), and `npm run build`.
- **2026-12-19:** **Daily Share Card, In-Game Rename to *Shift Word*, Animation Polish & 6×6 Grid Fix (`bc58a4f`, `ee93c34`, `b3603c5`, `da957ef`):** Upgraded Daily Share Card with matching emoji badges (`🌟`, `⚡`, `🃏`); upgraded staggered ripple-wave claim flash, clean perspective `rotateY` tile flip-ins (no scale overshoot), radial burst particles, and Fuse blast shake; renamed all user-facing in-game branding from *Oh! Shift* to **Shift Word** (keeping repo/URL `oh-shift`); locked `gridTemplateRows: repeat(N, minmax(0, 1fr))` and `aspect-ratio: 1/1` on 6×6 tiles to fix Safari row stretching.
- **2026-12-21:** **Shift Word Icons, Expanded Instructions, Daily Replay Lock, Mode Themes, Responsive Tidy-Up & Auto PWA Update Checks (`59186af`, `bfc5db9`, `63681f1`, `d313510`, `417efd2`, `01d2c8a`):** Replaced `O!` icons with **S / W** shifted-tile SVG/PNG icons (full-bleed square corners for iOS/Android); expanded `RulesSheet.tsx`; locked completed Daily Shift games against Undo/Reset/Save Code replay; defaulted startup to today's Daily Shift with subtle per-mode colour themes (slate-teal Daily, parchment-green Endless, terracotta Challenge); replaced header controls with 5 monoline SVG icons to eliminate portrait iPhone overflow and deduplicated board hints; added compact landscape layout; added `src/ui/pwaUpdate.ts` for automatic foreground/reconnect/30-min and manual **Check for Updates** checks.
