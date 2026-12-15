import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import Dashboard from './pages/Dashboard';
import SelectionPhase from './pages/SelectionPhase';
import AdminPanel from './pages/AdminPanel';
import NavBar from './components/NavBar';
import { loadState, saveState, subscribeToState } from './utils/supabase';
import { SEASON_LABEL, STORAGE_KEY, PREV_ROW_ID, PREV_STORAGE_KEY, isCurrentSeasonState, validResults } from './season';

const DEFAULT_STATE = {
  games: [], picks: {}, results: {}, submitted: {}, lockTime: null, phase: 'setup', season: SEASON_LABEL,
};

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

// This device's saved copy for the current season. If there is none, carry over a
// schedule entered before the season update (never last season's finished results).
function initialLocalState() {
  const saved = readLocal(STORAGE_KEY);
  if (saved) return { ...DEFAULT_STATE, ...saved, season: SEASON_LABEL };
  const prev = readLocal(PREV_STORAGE_KEY);
  if (isCurrentSeasonState(prev)) return { ...DEFAULT_STATE, ...prev, season: SEASON_LABEL };
  return DEFAULT_STATE;
}

export default function App() {
  const [state, setState] = useState(initialLocalState);
  const [page, setPage] = useState('dashboard');
  const [syncing, setSyncing] = useState(true);
  const [online, setOnline] = useState(false);
  const saveTimer = useRef(null);
  const isRemoteUpdate = useRef(false);
  // Nothing is saved to Supabase until this device has loaded the shared copy.
  // This keeps a device with an old saved copy from overwriting the other player's picks.
  const loaded = useRef(false);

  // Load from Supabase on startup (retry every 15 seconds until it works)
  useEffect(() => {
    let cancelled = false;
    let retry = null;

    const applyRemote = (remoteState) => {
      isRemoteUpdate.current = true;
      setState({ ...DEFAULT_STATE, ...remoteState, season: SEASON_LABEL });
    };

    const load = async () => {
      setSyncing(true);
      try {
        let remote = await loadState();
        if (cancelled) return;
        if (remote) {
          applyRemote(remote);
        } else {
          // No row for this season yet. Use a current season schedule from last
          // season's row if one was entered there, otherwise this device's copy.
          const prevRemote = await loadState(PREV_ROW_ID);
          if (cancelled) return;
          const local = initialLocalState();
          const seed = isCurrentSeasonState(prevRemote) ? prevRemote
                     : isCurrentSeasonState(local) ? local : null;
          if (seed) {
            await saveState({ ...DEFAULT_STATE, ...seed, season: SEASON_LABEL });
            if (cancelled) return;
            applyRemote(seed);
          }
        }
        loaded.current = true;
        setOnline(true);
        setSyncing(false);
      } catch {
        if (cancelled) return;
        setOnline(false);
        setSyncing(false);
        retry = setTimeout(load, 15000);
      }
    };
    load();

    // Subscribe to real-time updates from other devices
    const channel = subscribeToState((remoteState) => {
      isRemoteUpdate.current = true;
      setState({ ...DEFAULT_STATE, ...remoteState, season: SEASON_LABEL });
    });

    return () => { cancelled = true; clearTimeout(retry); channel.unsubscribe(); };
  }, []);

  // Save to localStorage always, and to Supabase on this device's own changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (isRemoteUpdate.current) {
      isRemoteUpdate.current = false;
      return;
    }
    if (!loaded.current) return;
    // Debounce saves by 800ms
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSyncing(true);
      saveState(state).then(() => {
        setSyncing(false);
        setOnline(true);
      }).catch(() => {
        setSyncing(false);
        setOnline(false);
      });
    }, 800);
  }, [state]);

  // Winners cannot exist before picks lock or for games not yet played. Clear any entered by mistake.
  useEffect(() => {
    if (!loaded.current) return;
    const stored = state.results || {};
    const keep = validResults(state);
    if (state.phase === 'locked' || state.phase === 'tracking') {
      // After lock, drop only winners for games not yet played
      if (Object.keys(keep).length !== Object.keys(stored).length) setState(s => ({ ...s, results: keep }));
    } else if (Object.keys(stored).length > 0) {
      setState(s => ({ ...s, results: {} }));
    }
  }, [state, online]);

  // Auto-lock picks
  useEffect(() => {
    if (state.lockTime && state.phase === 'picking') {
      const check = () => {
        if (new Date() >= new Date(state.lockTime))
          setState(s => ({ ...s, phase: 'locked' }));
      };
      check();
      const t = setInterval(check, 30000);
      return () => clearInterval(t);
    }
  }, [state.lockTime, state.phase]);

  const updateState = (patch) => setState(s => ({ ...s, ...patch }));

  return (
    <div>
      <NavBar page={page} setPage={setPage} phase={state.phase} syncing={syncing} online={online} />
      <main className="app-main">
        {page === 'dashboard' && <Dashboard state={state} updateState={updateState} />}
        {page === 'picks'     && <SelectionPhase state={state} updateState={updateState} />}
        {page === 'admin'     && <AdminPanel state={state} updateState={updateState} />}
      </main>
    </div>
  );
}
