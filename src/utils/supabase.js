import { createClient } from '@supabase/supabase-js';
import { ROW_ID } from '../season';

const SUPABASE_URL = 'https://uwfyjlnjipzzyeoedrad.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV3ZnlqbG5qaXB6enllb2VkcmFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzMDgyMjMsImV4cCI6MjA4OTg4NDIyM30.RGXMJesRuX_HnRpA7iIFKGdpDTHS25afquel_wiUZaU';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


// Load state from Supabase.
// Returns the saved state, or null if this season has no row yet. Throws on a network or database error.
export async function loadState(rowId = ROW_ID) {
  const { data, error } = await supabase
    .from('pool_state')
    .select('state')
    .eq('id', rowId)
    .maybeSingle();
  if (error) throw error;
  return data ? data.state : null;
}

// Save state to Supabase
export async function saveState(state) {
  const { error } = await supabase
    .from('pool_state')
    .upsert({ id: ROW_ID, state, updated_at: new Date().toISOString() });
  if (error) { console.error('Supabase save error:', error); throw error; }
}

// Subscribe to real-time changes
export function subscribeToState(callback) {
  return supabase
    .channel('pool_state_changes')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'pool_state',
      filter: `id=eq.${ROW_ID}`,
    }, (payload) => {
      if (payload.new?.state) callback(payload.new.state);
    })
    .subscribe();
}
