# Oh! Shift — Production Game Design & Technical Specification

**Version:** 1.0 — Production v5 Ruleset (Playtest-Refined)  
**Created:** 23 November 2026  
**Last Updated:** 18 December 2026  
**Status:** Live in Production (`https://teeceegee.github.io/oh-shift/`)  
**Product:** Oh! Shift  
**Platforms:** iPhone, iPad, and Desktop via installable Offline-First Progressive Web App (PWA)

---

## 1. Document Provenance & Evolution

- **Human product owner:** User commissioning and playtesting the game; owns product vision and final gameplay decisions.
- **Initial v0.1 draft (23 Nov 2026):** OpenAI ChatGPT (GPT-6), initial Wordle/Scrabble deduction proposal.
- **Iterative implementation & v5 production design (Nov–Dec 2026):** Antigravity AI Agent (Gemini 4 Neon / Gemini 4 Carbon), refined iteratively with the product owner through live iPhone/iPad playtesting (`v1` → `v5`).
- **Repository:** `https://github.com/teeceegee/oh-shift`
- **Confluence Architecture Page:** `https://echopost.atlassian.net/wiki/spaces/~71202051b19675b2e64a71ac2b1d79eb01b1f7/pages/40861698`
- **Jira Master Epic:** `EVD-334` (`EVD-335`–`EVD-338`, `EVD-340`, `EVD-341`, `EVD-343`, `EVD-344`, `EVD-463`)

---

## 2. Executive Summary

**Oh! Shift** is an offline-first, tactile word-shifting puzzle PWA on a compact **5×5 letter grid**. Players slide entire rows left/right or columns up/down with cyclic wraparound (`−1 pt` per shift, negative scores permitted) to align valid UK English words horizontally (left → right) or vertically (top → bottom), then **tap the first letter** of a word to claim it.

Claimed words flash emerald-green, pop a floating score pill directly over the grid, save into the player's Word Collection, and are replaced by **board-aware seeded letters** that maintain optimal vowel density (`8–11` vowels) and spawn **2× Gold Multiplier Tiles** as focal targets.

---

## 3. Core Gameplay Rules (v5 Production)

### 3.1 The 5×5 Board & Shifting
- **Grid:** 5 rows × 5 columns (25 tactile letter tiles) framed by 20 recessed neutral edge arrows (`▲ ▼ ◀ ▶` with warm red active glyphs).
- **Dual Shift Input:** Tap any edge arrow **or** swipe horizontally/vertically (`≥26 px`) directly across any row or column on the grid.
- **Cyclic Wraparound:** Shifting `[S, T, A, R, E]` right yields `[E, S, T, A, R]` (sliding with a 135 ms directional animation); shifting left restores it. Gold Multiplier Tiles (`2×`) shift in lockstep with their letters.
- **Shift Cost (`−1 pt`):** Unlimited shifts in Endless mode; each shift deducts `1 point` from the score (negative scores are permitted so play never deadlocks).
- **Full Uncommitted Undo Stack:** All shifts since the last claimed word are stored on `undoStack`. Players can step back one shift at a time (`↶ Undo`) or rewind the entire sequence (`Reset`) for a full `1 pt/shift` refund.

### 3.2 Deliberate 1-Tap Word Claiming
- **Tap First Letter:** Tapping a tile claims the longest valid horizontal (left → right) and/or vertical (top → bottom) UK English word starting on that tile.
- **Default Minimum Length (`4+ Letters`):** Standard mode requires 4- or 5-letter words (checked against the 76,524-word curated SCOWL UK English dictionary `uk-en-v1`).
  - **3+ Casual Preset:** Also permits 3-letter words, restricted to the 501-word everyday UK common tier (`SCOWL 10–40`) so obscure 3-letter Scrabble codes cannot be blind-farmed.
  - **5-Only Hard Preset:** Requires full 5-letter row or column words.
- **Miss Penalty (`−1 pt`):** Tapping a tile that starts no valid word triggers a horizontal shake animation and deducts `1 point` (without clearing `undoStack`), discouraging blind tile mashing.

### 3.3 Scrabble-Style Tile Values & Multipliers
Every tile displays a Scrabble-inspired point subscript (`1–10`):
- `1 pt`: `A, E, I, L, N, O, R, S, T, U`
- `2 pts`: `D, G`
- `3 pts`: `B, C, M, P`
- `4 pts`: `F, H, V, W, Y`
- `5 pts`: `K`
- `8 pts`: `J, X`
- `10 pts`: `Q, Z`

| Word Event | Formula / Bonus |
| :--- | :--- |
| **3-Letter Word** *(Casual mode)* | `(sum of tile values) × 2` |
| **4-Letter Word** | `(sum of tile values) × 4` |
| **5-Letter Word** | `(sum of tile values) × 8` |
| **2× Gold Tile Multiplier** | `× 2` applied to any word containing a gold-rimmed `2×` tile |
| **Cross-Word Bonus** | `+30 pts` when a single tapped tile starts both a horizontal and vertical word |
| **Row / Column Shift** | `−1 pt` (refunded on Undo / Reset) |
| **Missed Tile Tap** | `−1 pt` |

### 3.4 Board-Aware Tile Bag & 2× Gold Tiles
- **Vowel Clamping (`8–11` vowels):** On every tile replacement, `applyBoardAwareReplacements` inspects surviving tiles on the 5×5 grid and clamps total board vowels strictly between `8` and `11` (verified across 2,500-draw soak simulations with 0 violations).
- **Per-Letter Board Caps:** Prevents clumping (`J, X, Z, V, Q` max `1` on board; `K, W, F, Y, B, G` max `2`; other consonants max `3`; single vowel max `4`).
- **2× Gold Focal Tiles:** At least `1` gold-rimmed `2×` tile is active on the board at all times (occasionally `2` on a 22% seeded roll), creating natural short-term spatial routing goals.

---

## 4. Game Modes

### 4.1 Endless Mode
- Unlimited shifts, persistent board-aware letter stream, lifetime high-score and best single-claim tracking, selectable `3+ Casual`, `4+ Standard` (default), or `5 Only` presets, plus optional custom seeds.

### 4.2 Daily 25-Shift Challenge & Final Sweep
- Date-seeded (`YYYY-MM-DD` local timezone) deterministic starting board and replacement stream (`4+ Standard` rules).
- Players have **25 shifts** to maximise their score.
- **Final Sweep Finale:** Once all 25 shifts are spent, shifting locks and players may claim any remaining valid words on the final grid — cleared tiles turn into blank slots (`''`) without respawning new letters, ensuring a bounded, skill-fair finale before sharing spoiler-free results.

---

## 5. Technical Architecture & Offline PWA

- **Stack:** TypeScript 5, React 19, Vite 6, CSS Custom Properties (warm parchment light mode & charcoal dark mode), Vitest, `vite-plugin-pwa` (Workbox).
- **Dictionary (`uk-en-v1`):** Front-coded SCOWL UK English assets (`322.8 KB` board list + `72.1 KB` common tier) decoded in `~11 ms` into sorted arrays with `O(log N)` binary search (`< 2 MB` RAM on iOS Safari).
- **Persistence:** Schema-versioned IndexedDB (`v5`) saving atomically after every action across independent `solo` and `daily:YYYY-MM-DD` slots, `localStorage` fallback, and portable `OS5:` base64url Save Codes.
- **Audio Lifecycle:** Optional tactile Web Audio synthesis (`src/ui/audio.ts`), muted by default, reusing a **single persistent `AudioContext` instance** resumed synchronously during user gestures.
- **Deployment:** Automated GitHub Actions two-job workflow (`.github/workflows/deploy-pages.yml`) deploying over enforced HTTPS to `https://teeceegee.github.io/oh-shift/` with non-intrusive deferred Service Worker update prompts (`PwaUpdateBanner.tsx`).
