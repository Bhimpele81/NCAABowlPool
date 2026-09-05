# Handoff: NCAABowlPool (Bill vs Don bowl season pool)

Read `CLAUDE.md` first (it loads automatically; it is also the closest thing to a README).
Last updated: 2026-09-05.

## Why the Claude history for this project looked empty
Bowl pool work happened in Claude Code sessions opened from the **Aapryl-Efficacy** folder or the
parent `GitHub` folder, so the transcripts were filed there. Nothing was lost. Open Claude Code
directly on `NCAABowlPool` from now on.

## State of the app
The **2025-26 bowl season is complete** (all 45 games have results, phase is `tracking`). Live at
https://ncaabowlpool.onrender.com. Last commit: March 24, 2026. Nothing is broken; the next real work
is setting up the 2026-27 season (see Open items).

## How it evolved (what shipped and why)
1. **Core pool** built from the NASCAR app's template (dark navy theme, Bill/Don colors, same header
   style). Admin loads the schedule by CSV or manual entry; games carry spreads, a CFP flag, and the
   assigned picker.
2. **Picks page**: each player sees the games where they are the picker and chooses a side; the other
   player is shown "you get the other team." A lock time auto-locks picks.
3. **Scoring**: picker +$5 / -$10 asymmetry with CFP games doubled (see CLAUDE.md). Records shown two
   ways: overall $ record and picker record (did the picker's team cover).
4. **Supabase realtime**: one JSONB row (`bowl_pool_2025`) with a `postgres_changes` subscription so a
   pick on one device shows up on the other without reload. Offline/Live/Saving indicator in the header.
5. **Result column**: the duplicate Bill$ / Don$ columns were replaced with a single Result column
   whose dollar color matches the winner's player color (branch `feature/single-result-column`,
   merged to main).
6. **Navbar**: links to the PGA Pool and NASCAR Pool; underlines removed.
7. **Data-loss audit**: after NASCAR lost data to a stale device overwriting Supabase, this app was
   checked and judged **already protected** by the `isRemoteUpdate` guard (remote updates are not
   re-saved; saves happen only on user changes). No change was needed.

## Uncommitted local change (Windows clone), please read
`src/pages/AdminPanel.js` has an **uncommitted** edit adding `MAX_DRAFT_PICKS = 16`: CSV uploads are
truncated to 16 games, manual add is blocked after 16, and a "N / 16 draft picks" counter appears.
The 16-pick cap is a **NASCAR playoff rule**; a bowl season has 40+ games, so this cap makes no sense
here. It almost certainly came from a session opened on the parent `GitHub` folder where a NASCAR
request was applied to this repo's AdminPanel by mistake. It was never committed or deployed.
Recommended: discard it with `git checkout -- src/pages/AdminPanel.js` (confirm with Bill first).
If Bill does want a game cap for the bowl pool, it should not be 16.

## Operations
- Render static site, auto-deploys from `main`. UptimeRobot pings `/health.html`.
- Supabase free tier pauses inactive projects; the pool is idle most of the year, so expect to
  reactivate it in December. If the header shows Offline, that is the first thing to check.
- Supabase anon key is in `src/utils/supabase.js` (normal for a public anon key with RLS).

## Open items
- **2026-27 season setup**: (a) decide on a new Supabase row id (`bowl_pool_2026`) or reset the
  existing row; (b) update `parseGameDate` in `Dashboard.js`, which hardcodes Dec = 2025 and
  Jan/Feb = 2026; (c) update `season` in `DEFAULT_STATE` and either refresh or remove `SEED_STATE`;
  (d) phase back to `setup`, then upload the new schedule CSV.
- Resolve the uncommitted `AdminPanel.js` change above.
- Leftover files: `src/NavBar.js` (unused, `components/NavBar.js` is the real one),
  `src/App.css.nascar`. Safe to delete.
- No README exists; CLAUDE.md serves that purpose for now.

## Related projects (same owner, same patterns)
- **NascarPool**: the template this app was built from; has the data-safety history in its HANDOFF.
- **PGAGolfPool**: golf major pool, same header conventions.
