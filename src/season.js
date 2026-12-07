// Current bowl season. Update these once a year when setting up a new season.
// Each season gets its own Supabase row, so past seasons are never overwritten.
export const SEASON_LABEL      = '2026–27';
export const SEASON_START_YEAR = 2026;            // December games; January games are the next year
export const ROW_ID            = 'bowl_pool_2026';
export const STORAGE_KEY       = 'bowl_pool_2026';

// Previous season (used once to carry over a schedule entered before this update)
export const PREV_ROW_ID      = 'bowl_pool_2025';
export const PREV_STORAGE_KEY = 'bowl_pool_v3';

// True if a saved state belongs to this season rather than a finished past season
export function isCurrentSeasonState(s) {
  if (!s || !Array.isArray(s.games) || s.games.length === 0) return false;
  if (s.lockTime && new Date(s.lockTime).getFullYear() >= SEASON_START_YEAR) return true;
  return s.phase === 'setup' || s.phase === 'picking';
}

// True if a game's date (like "16-Dec" or "2-Jan") is after today. A winner cannot exist for such a game.
// Dates that cannot be read are treated as not in the future.
export function isFutureGame(dateStr) {
  const parts = (dateStr || '').split('-');
  if (parts.length !== 2) return false;
  const months = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  const month = months[parts[1]];
  const day = parseInt(parts[0], 10);
  if (month === undefined || isNaN(day)) return false;
  const year = month <= 1 ? SEASON_START_YEAR + 1 : SEASON_START_YEAR;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return new Date(year, month, day) > today;
}

// Winners that can be real: none before picks lock, and none for games not yet played
export function validResults(state) {
  const { games = [], results = {}, phase } = state;
  if (phase !== 'locked' && phase !== 'tracking') return {};
  const out = {};
  games.forEach(g => { if (results[g.id] && !isFutureGame(g.date)) out[g.id] = results[g.id]; });
  return out;
}
