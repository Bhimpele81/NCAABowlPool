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
