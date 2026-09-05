# NCAABowlPool: project notes for Claude Code

This file loads automatically at the start of every Claude Code session in this repo.
There is **no README**; this file and `HANDOFF.md` are the documentation. Read HANDOFF.md before
touching the Supabase sync or preparing a new season.

## What this is
A two-person college bowl season pool: **Bill vs Don**. The admin loads the bowl schedule with point
spreads; each game is assigned to one picker who chooses a side, the other player automatically gets
the other team; results settle dollars. React 18, Supabase (Postgres) for shared state with realtime
sync, deployed as a static site on Render at **https://ncaabowlpool.onrender.com**. Header links to
the NASCAR Pool and PGA Pool apps.

## Where things live
- `src/App.js`: state container. Loads from Supabase on start, subscribes to realtime changes,
  saves to Supabase (debounced 800 ms) and localStorage (`bowl_pool_v3`) on every user change.
  Contains a large `SEED_STATE` (the full 2025-26 season, 45 games with picks and results) used
  only when localStorage is empty. Auto-locks picks when `lockTime` passes.
- `src/pages/Dashboard.js`: game table with the single **Result** column (replaced separate Bill$ and
  Don$ columns), totals, records, lock countdown. `parseGameDate` hardcodes Dec = 2025 and
  Jan/Feb = 2026.
- `src/pages/SelectionPhase.js`: the Picks page (each player picks the games assigned to them).
- `src/pages/AdminPanel.js`: CSV upload (papaparse), manual game add, results entry, lock time, phase.
- `src/utils/scoring.js`: payout math. `src/utils/supabase.js`: client, single row `pool_state`
  with `id = 'bowl_pool_2025'`, realtime channel on that row.
- `src/components/NavBar.js` is the header in use; `src/NavBar.js` and `src/App.css.nascar` are leftovers.
- `public/health.html` is the UptimeRobot ping target.

## Deploy and run
- GitHub `Bhimpele81/NCAABowlPool`, branch **`main`**. Push and Render auto-builds. Local: `npm start`.
- Supabase table `pool_state` (`id text`, `state jsonb`, `updated_at`). One row per season.
- Much of the git history is "Add files via upload" because early edits were made in the GitHub web
  UI; do not expect commit messages to explain the code.

## Rules that are implemented (do not change without Bill)
- Each game has exactly one picker (`FirstPicker`, Bill or Don). The picker chooses a team against the
  spread; the other player gets the remaining team.
- **Picker wins: picker +$5, other player -$5. Picker loses: picker -$10, other player +$10.**
  Push = $0. **CFP games double** every amount.
- Phases: `setup` (no schedule yet) -> `picking` -> `locked` (auto at `lockTime`) -> `tracking`.
- CSV columns accepted: `Game`, `Date` (like `27-Dec`), `Team1`/`Don`, `Spread1`, `Team2`/`Bill`,
  `Spread2`, `CFP` (true/yes/1/x), `FirstPicker`. Uploading a CSV **replaces** games, picks, and results.
- Display order everywhere is Bill first, then Don; Result color matches the winner's player color.

## Data safety
- Realtime updates from Supabase set `isRemoteUpdate` so they are **not** echoed back as saves. That
  guard is why this app did not have the stale-device overwrite bug NASCAR had. Keep it.
- `SEED_STATE` is a fallback only. If a future you replaces it, remember an empty Supabase row plus an
  empty localStorage means the app shows whatever is seeded.

## Standing rules from Bill (follow without being asked)
- **Never use em dashes** anywhere (UI text, comments, commits, docs). Use commas, colons,
  parentheses, or separate sentences. The code has a few in comments and toasts; fix only when editing those lines.
- **Do not change layout or formatting** beyond what was asked.
- **Never use the word "corpus."**
- Commit messages end with `Co-Authored-By: Claude <noreply@anthropic.com>`.

## Machines
- Windows: `C:\Users\bhimpele\Desktop\GitHub\NCAABowlPool`. Mac: `/Users/billhimpele/Documents/GitHub/NCAABowlPool`.
- **Open Claude Code directly on this folder** so its history lands here.
- The Windows clone has an **uncommitted** change in `src/pages/AdminPanel.js` (a 16-game cap). See
  HANDOFF.md; it was very likely applied to the wrong repo and should not be committed as is.
