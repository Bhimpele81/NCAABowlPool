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
- `src/season.js`: the current season (label, start year, Supabase row id, localStorage key).
  Update it once a year; each season gets its own Supabase row, so past seasons stay untouched.
- `src/App.js`: state container. Loads from Supabase on start (retries every 15 s), subscribes to
  realtime changes, saves to Supabase (debounced 800 ms) on user changes and to localStorage always.
  It saves nothing to Supabase until the shared copy has loaded, so a stale device cannot overwrite
  it. If the season's row does not exist yet, it is created from a current-season schedule found in
  the previous row or this device's copy. Auto-locks picks when `lockTime` passes.
- `src/pages/Dashboard.js`: game table with the single **Result** column (replaced separate Bill$ and
  Don$ columns), totals, records, lock countdown. A game stays on top until its
  winner is selected, even after its date passes.
- `src/pages/SelectionPhase.js`: the Picks page. Select a name first, then only that player's games show.
- `src/pages/AdminPanel.js`: CSV upload (papaparse), manual game add, results entry, lock time, phase.
- `src/utils/scoring.js`: payout math. `src/utils/supabase.js`: client, one `pool_state` row per
  season (`bowl_pool_2025` holds 2025-26, `bowl_pool_2026` holds 2026-27), realtime on that row.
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
- Phases: `setup` (no schedule yet) -> `picking` -> `locked` (auto at `lockTime`). Older seasons may hold `tracking`,
  which behaves the same as `locked`; its Admin button was removed.
- Players can Submit picks (locks their own picks) and Edit to unlock, until the pool locks. Games
  with a TBA team do not block submitting.
- Playoff games: Admin fills TBA teams under "Set Playoff Matchups", which marks the game
  `lateMatchup`. Such a game can be picked, and changed, after the lock until its game date. Picks
  made after the lock carry `late: true`. Winners only count once picks lock and the game date has arrived.
- CSV columns accepted: `Game`, `Date` (like `27-Dec`), `Team1`/`Don`, `Spread1`, `Team2`/`Bill`,
  `Spread2`, `CFP` (true/yes/1/x), `FirstPicker`, optional `Time` and `TV`. Uploading a CSV **replaces**
  games, picks, and results.
- Admin "Update Game Times and TV" takes `Game, Date, Time, TV` and only fills `time`/`tv` on matching
  games (same date, shared words with the game name or teams). Picks are kept. Shown on the desktop Dashboard.
- Display order everywhere is Bill first, then Don; Result color matches the winner's player color.

## Odds source
- Use Bill's account at The Odds API (`api.the-odds-api.com`) for spreads, not articles or odds pages. Sport key
  `americanfootball_ncaaf`, `markets=spreads`, `bookmakers=draftkings,fanduel`.
- The API key is saved in Bill's `nfl-confidence-picks` skill. **Never commit it: this repo is public.**
- Cloud sessions need the **NCAABowlPool** environment, which allows the odds and Supabase hosts.
- **Every line must end in .5 so there can be no ties** (Bill's rule; the site has no push button). If one
  book has a whole number, use the other book's .5 line. If neither has a .5 line, add .5 to
  the existing line (-3 / +3 becomes -3.5 / +3.5).

## Data safety
- Realtime updates from Supabase set `isRemoteUpdate` so they are **not** echoed back as saves. That
  guard is why this app did not have the stale-device overwrite bug NASCAR had. Keep it.
- There is no built-in seed data anymore. Saves are blocked until the Supabase load succeeds, and a
  failed save or load shows Offline in the header (it used to show Live even when saves failed).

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
