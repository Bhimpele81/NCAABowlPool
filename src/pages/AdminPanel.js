import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { calcGameResult, formatMoney } from '../utils/scoring';
import { isFutureGame } from '../season';

let nextId = Date.now();
const uid = () => String(++nextId);

function parseCSV(rows) {
  return rows
    .filter(r => r['Game'] || r['game'])
    .map(r => {
      const name      = (r['Game']        || r['game']        || '').trim();
      const date      = (r['Date']        || r['date']        || '').trim();
      const team1     = (r['Team1']       || r['team1']       || r['Don']  || '').trim();
      const spread1   = (r['Spread1']     || r['spread1']     || r['DonSpread'] || '').trim();
      const team2     = (r['Team2']       || r['team2']       || r['Bill'] || '').trim();
      const spread2   = (r['Spread2']     || r['spread2']     || r['BillSpread'] || '').trim();
      const cfp       = (r['CFP']         || r['cfp']         || '').trim();
      const firstPick = (r['FirstPicker'] || r['firstPicker'] || r['First'] || 'Bill').trim();
      const time      = (r['Time']        || r['time']        || '').trim();
      const tv        = (r['TV']          || r['tv']          || r['Network'] || '').trim();
      const isCFP     = ['true','yes','1','cfp','x'].includes(cfp.toLowerCase());
      const billFirst = firstPick.toLowerCase() === 'bill';
      return { id: uid(), name, date, team1, spread1, team2, spread2, isCFP, billPicker: billFirst, donPicker: !billFirst, time, tv };
    })
    .filter(g => g.name);
}

// Match rows from a times and TV CSV to existing games: same date, plus an exact team in
// parentheses or the most words shared with the game name or team names. Returns { [gameId]: { time, tv } } and the count of unmatched rows.
const STOP = new Set(['bowl','the','game','cfp','round','first','quarterfinal','semifinal','classic','presented','by','of','and','college','football','playoff']);
const words = (str) => String(str || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w));
const MONS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const normDate = (d) => {
  const slash = String(d || '').trim().match(/^(\d{1,2})\/(\d{1,2})/);   // 12/16 style
  if (slash) return `${parseInt(slash[2], 10)}-${MONS[parseInt(slash[1], 10) - 1]}`;
  const m = String(d || '').trim().match(/^(\d{1,2})-([A-Za-z]{3})/);
  return m ? `${parseInt(m[1], 10)}-${m[2][0].toUpperCase()}${m[2].slice(1, 3).toLowerCase()}` : String(d || '').trim();
};
function matchTimes(rows, games) {
  const updates = {};
  const lc = (x) => String(x || '').trim().toLowerCase();
  const parsed = rows.map(r => ({
    name: r['Game'] || r['game'] || '',
    date: normDate(r['Date'] || r['date']),
    time: (r['Time'] || r['time'] || '').trim(),
    tv:   (r['TV'] || r['tv'] || r['Network'] || '').trim(),
  })).filter(r => r.name && (r.time || r.tv));

  const tryMatch = (r) => {
    const sameDay = games.filter(g => normDate(g.date) === r.date && !updates[g.id]);
    // A team named in parentheses, like "CFP First Round (Texas)", wins on an exact team name
    const paren = lc((r.name.match(/\(([^)]+)\)/) || [])[1]);
    if (paren) {
      const exact = sameDay.filter(g => lc(g.team1) === paren || lc(g.team2) === paren);
      if (exact.length === 1) return exact[0];
    }
    const rw = new Set(words(r.name));
    const scored = sameDay.map(g => ({ g, score: words(`${g.name} ${g.team1} ${g.team2}`).filter(w => rw.has(w)).length }))
                          .sort((a, b) => b.score - a.score);
    if (scored.length && scored[0].score > 0 && (scored.length === 1 || scored[0].score > scored[1].score)) return scored[0].g;
    return null;
  };

  // Two passes: a row that ties at first can match once the other games on that day are taken
  let pending = parsed;
  for (let pass = 0; pass < 2; pass++) {
    pending = pending.filter(r => {
      const g = tryMatch(r);
      if (g) { updates[g.id] = { time: r.time, tv: r.tv }; return false; }
      return true;
    });
  }
  return { updates, unmatched: pending.length };
}

function Toast({ msg, onDone }) {
  React.useEffect(() => { const t = setTimeout(onDone, 2500); return () => clearTimeout(t); }, [onDone]);
  return <div className="toast">✓ {msg}</div>;
}

// A team not known yet (later playoff rounds), like "TBA" or blank
const isTBA = (team) => !team || /\b(tba|tbd|winner|loser)\b/i.test(String(team).trim());

// Fill in a playoff game's teams once earlier rounds are decided. Games set here stay
// pickable after the pool locks, until their game date.
function MatchupRow({ game, onSave }) {
  const [f, setF] = useState({
    team1: isTBA(game.team1) ? '' : game.team1, spread1: game.spread1 || '',
    team2: isTBA(game.team2) ? '' : game.team2, spread2: game.spread2 || '',
  });
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }));
  const ready = f.team1.trim() && f.team2.trim();
  return (
    <div style={{ display:'grid', gridTemplateColumns:'90px 1fr 1fr 70px 1fr 70px auto', gap:8, alignItems:'center', padding:'8px 0', borderBottom:'1px solid var(--navy-border)' }}>
      <div style={{ fontSize:11, color:'var(--text-muted)' }}>{game.date}</div>
      <div style={{ fontWeight:600, fontSize:13 }}>{game.name} <span style={{ fontSize:11, color: game.billPicker ? 'var(--bill)' : 'var(--don)' }}>({game.billPicker ? 'Bill' : 'Don'} picks)</span></div>
      <input className="form-input" placeholder="Team 1" value={f.team1} onChange={set('team1')} />
      <input className="form-input" placeholder="-3.5" value={f.spread1} onChange={set('spread1')} />
      <input className="form-input" placeholder="Team 2" value={f.team2} onChange={set('team2')} />
      <input className="form-input" placeholder="3.5" value={f.spread2} onChange={set('spread2')} />
      <button className="btn btn-primary btn-sm" disabled={!ready} onClick={() => onSave(game.id, f)}>Save</button>
    </div>
  );
}

export default function AdminPanel({ state, updateState }) {
  const { games, picks, results, lockTime, phase } = state;
  const [toast, setToast] = useState(null);
  const fileRef = useRef();
  const [form, setForm] = useState({ name:'', date:'', team1:'', spread1:'', team2:'', spread2:'', isCFP:false, firstPicker:'Bill' });
  const [lockInput, setLockInput] = useState(lockTime ? new Date(lockTime).toISOString().slice(0,16) : '');

  const showToast = (msg) => setToast(msg);

  const handleCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: ({ data }) => {
        const parsed = parseCSV(data);
        if (!parsed.length) { showToast('No valid games found in CSV'); return; }
        updateState({ games: parsed, picks: {}, results: {}, submitted: {} });
        showToast(`Loaded ${parsed.length} games`);
      },
      error: () => showToast('CSV parse error'),
    });
    e.target.value = '';
  };

  // Fill in kickoff times and TV channels only. Games, picks, and results are kept.
  const timesRef = useRef();
  const handleTimesCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: ({ data }) => {
        const { updates, unmatched } = matchTimes(data, games);
        const n = Object.keys(updates).length;
        if (!n) { showToast('No games matched'); return; }
        updateState({ games: games.map(g => updates[g.id] ? { ...g, ...updates[g.id] } : g) });
        showToast(`Times and TV set for ${n} games${unmatched ? `, ${unmatched} rows not matched` : ''}`);
      },
      error: () => showToast('CSV parse error'),
    });
    e.target.value = '';
  };

  const handleAdd = () => {
    if (!form.name || !form.team1 || !form.team2) return;
    const g = {
      id: uid(), name: form.name.trim(), date: form.date.trim(),
      team1: form.team1.trim(), spread1: form.spread1.trim(),
      team2: form.team2.trim(), spread2: form.spread2.trim(),
      isCFP: form.isCFP, billPicker: form.firstPicker === 'Bill', donPicker: form.firstPicker === 'Don',
    };
    updateState({ games: [...games, g] });
    setForm({ name:'', date:'', team1:'', spread1:'', team2:'', spread2:'', isCFP:false, firstPicker:'Bill' });
    showToast(`Added: ${g.name}`);
  };

  const handleRemove = (id) => {
    const nr = { ...results }; delete nr[id];
    const np = { ...picks };   delete np[id];
    updateState({ games: games.filter(g => g.id !== id), results: nr, picks: np });
  };

  const toggleCFP = (id) => updateState({ games: games.map(g => g.id === id ? { ...g, isCFP: !g.isCFP } : g) });

  // Same rule as the Dashboard: winners only after picks lock, and only once the game's date arrives
  const resultsOpen = phase === 'locked' || phase === 'tracking';
  const canSetResult = (game) => resultsOpen && !isFutureGame(game.date);
  const resultHint = resultsOpen ? 'Winners can be entered starting on the game date' : 'Winners can be entered after picks lock';

  const setResult = (gameId, winner) => {
    const game = games.find(g => g.id === gameId);
    if (!game || !canSetResult(game)) return;
    const nr = { ...results };
    if (nr[gameId] === winner) delete nr[gameId]; else nr[gameId] = winner;
    updateState({ results: nr });
  };

  // Games still waiting on teams, plus ones set late that nobody has picked yet (so typos can be fixed)
  const matchupGames = games.filter(g => isTBA(g.team1) || isTBA(g.team2) || (g.lateMatchup && !picks[g.id]?.bill && !picks[g.id]?.don));
  const saveMatchup = (id, f) => {
    const np = { ...picks }; delete np[id];   // teams changed, so any old pick no longer applies
    updateState({
      games: games.map(g => g.id === id ? { ...g, team1: f.team1.trim(), spread1: f.spread1.trim(), team2: f.team2.trim(), spread2: f.spread2.trim(), lateMatchup: true } : g),
      picks: np,
    });
    showToast('Matchup saved');
  };

  const setPhase = (p) => { updateState({ phase: p }); showToast(`Phase: ${p}`); };

  const saveLockTime = () => {
    updateState({ lockTime: lockInput ? new Date(lockInput).toISOString() : null });
    showToast('Lock time saved');
  };

  const clearWinners = () => {
    if (!window.confirm('Clear all game winners? Games, picks, and lock time are kept.')) return;
    updateState({ results: {} });
    showToast('All winners cleared');
  };

  const clearAll = () => {
    if (!window.confirm('Clear ALL data?')) return;
    updateState({ games: [], picks: {}, results: {}, submitted: {}, lockTime: null, phase: 'setup' });
    setLockInput('');
    showToast('All data cleared');
  };

  const settledCount = games.filter(g => results[g.id]).length;
  const unsettledGames = games.filter(g => !results[g.id]);
  const settledGames   = games.filter(g =>  results[g.id]);

  return (
    <div>
      {toast && <Toast msg={toast} onDone={() => setToast(null)} />}

      <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:1, color:'var(--text-muted)', marginBottom:20 }}>
        Admin Panel
      </div>

      <div className="admin-grid">
        {/* Phase Control */}
        <div className="card">
          <div className="card-header"><span className="card-title">Phase Control</span></div>
          <div className="card-body">
            <label className="form-label">Current Phase</label>
            <div className="phase-control" style={{ marginBottom:16 }}>
              {[
                { key:'setup',    label:'⚙ Setup'      },
                { key:'picking',  label:'✏ Picks Open' },
                { key:'locked',   label:'🔒 Locked'     },
                { key:'tracking', label:'📊 Tracking'   },
              ].map(({ key, label }) => (
                <button key={key} className={`phase-btn ${phase === key ? 'active' : ''}`} onClick={() => setPhase(key)}>
                  {label}
                </button>
              ))}
            </div>
            <label className="form-label">Picks Lock Date / Time</label>
            <div style={{ display:'flex', gap:8, marginBottom:8 }}>
              <input type="datetime-local" className="form-input" value={lockInput} onChange={e => setLockInput(e.target.value)} />
              <button className="btn btn-primary btn-sm" onClick={saveLockTime}>Save</button>
            </div>
            {lockTime && (
              <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:12 }}>
                Locks: {new Date(lockTime).toLocaleString()}
              </div>
            )}
            <button className="btn btn-danger btn-sm" onClick={clearWinners} style={{ marginRight:8 }}>Clear Winners</button>
            <button className="btn btn-danger btn-sm" onClick={clearAll}>🗑 Clear All Data</button>
          </div>
        </div>

        {/* CSV Upload */}
        <div className="card">
          <div className="card-header"><span className="card-title">Load Schedule</span></div>
          <div className="card-body">
            <div className="upload-zone">
              <input type="file" accept=".csv" ref={fileRef} onChange={handleCSV} />
              <div className="upload-icon">📂</div>
              <div className="upload-label">Upload Bowl Schedule CSV</div>
              <div className="upload-hint">
                Date, Game, Team1, Spread1, Team2, Spread2, CFP, FirstPicker<br />
                12/19, Gasparilla Bowl, Memphis, +5.5, NC State, -5.5, no, Don<br />
                12/20, CFP First Round, Alabama, -1.5, Oklahoma, +1.5, yes, Bill<br />
                Optional: Time, TV
              </div>
            </div>
            <div className="upload-zone" style={{ marginTop:12 }}>
              <input type="file" accept=".csv" ref={timesRef} onChange={handleTimesCSV} />
              <div className="upload-icon">📺</div>
              <div className="upload-label">Update Game Times and TV</div>
              <div className="upload-hint">
                Keeps all games and picks. Matches each row by date and game name.<br />
                Game, Date, Time, TV<br />
                San Juan Bowl, 16-Dec, 7:00 PM ET, ESPN
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Manual Add */}
      <div className="card" style={{ marginBottom:16 }}>
        <div className="card-header"><span className="card-title">Add Game Manually</span></div>
        <div className="card-body">
          <div className="admin-manual-grid">
            {[
              { label:'Bowl Name', key:'name',    placeholder:'Gasparilla Bowl' },
              { label:'Date',      key:'date',    placeholder:'12/19' },
              { label:'Team 1',    key:'team1',   placeholder:'Memphis' },
              { label:'Spread 1',  key:'spread1', placeholder:'+5.5' },
              { label:'Team 2',    key:'team2',   placeholder:'NC State' },
              { label:'Spread 2',  key:'spread2', placeholder:'-5.5' },
            ].map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="form-label">{label}</label>
                <input className="form-input" placeholder={placeholder} value={form[key]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
              </div>
            ))}
            <div>
              <label className="form-label">CFP Game?</label>
              <select className="form-select" value={form.isCFP ? 'yes' : 'no'}
                onChange={e => setForm(f => ({ ...f, isCFP: e.target.value === 'yes' }))}>
                <option value="no">No — Regular Bowl</option>
                <option value="yes">Yes — CFP (2×)</option>
              </select>
            </div>
            <div>
              <label className="form-label">Who Picks?</label>
              <select className="form-select" value={form.firstPicker}
                onChange={e => setForm(f => ({ ...f, firstPicker: e.target.value }))}>
                <option value="Bill">Bill</option>
                <option value="Don">Don</option>
              </select>
            </div>
          </div>
          <button className="btn btn-primary" onClick={handleAdd} disabled={!form.name || !form.team1 || !form.team2}>
            + Add Game
          </button>
        </div>
      </div>

      {/* ── PLAYOFF MATCHUPS ── */}
      {matchupGames.length > 0 && (
        <div className="card" style={{ marginBottom:16 }}>
          <div className="card-header">
            <span className="card-title">Set Playoff Matchups</span>
            <span style={{ fontSize:12, color:'var(--text-muted)' }}>Saved games can be picked until game day, even after picks lock</span>
          </div>
          <div className="card-body">
            {matchupGames.map(g => <MatchupRow key={g.id} game={g} onSave={saveMatchup} />)}
          </div>
        </div>
      )}

      {/* ── RESULTS ENTRY ── */}
      {games.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Mark Results</span>
            <span style={{ fontSize:12, color:'var(--text-muted)' }}>
              {settledCount} / {games.length} settled
            </span>
          </div>
          <div className="card-body" style={{ padding:0 }}>

            {/* Unsettled games — prominent entry UI */}
            {unsettledGames.length > 0 && (
              <div style={{ padding:'12px 16px', borderBottom: settledGames.length ? '1px solid var(--navy-border)' : 'none' }}>
                <div style={{ fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:1, color:'var(--text-muted)', marginBottom:10 }}>
                  Pending Results
                  <span style={{ textTransform:'none', letterSpacing:0, fontWeight:400, marginLeft:8 }}>{resultHint}</span>
                </div>
                {unsettledGames.map(game => {
                  return (
                    <div key={game.id} style={{
                      display:'grid', gridTemplateColumns:'90px 1fr auto 28px',
                      gap:10, alignItems:'center', padding:'8px 0',
                      borderBottom:'1px solid var(--navy-border)',
                    }}>
                      {/* Date + name */}
                      <div>
                        <div style={{ fontSize:11, color:'var(--text-muted)' }}>{game.date}</div>
                        {game.isCFP && <span className="badge badge-cfp" style={{ marginTop:2 }}>CFP 2×</span>}
                      </div>
                      <div style={{ fontWeight:600, fontSize:13 }}>{game.name}</div>

                      {/* Winner buttons */}
                      <div style={{ display:'flex', gap:6 }}>
                        <button
                          onClick={() => setResult(game.id, 'bill')}
                          disabled={!canSetResult(game)}
                          title={canSetResult(game) ? '' : resultHint}
                          style={{
                            opacity: canSetResult(game) ? 1 : 0.35,
                            background:'var(--bill-bg)', border:'1px solid var(--blue)',
                            borderRadius:'var(--radius-sm)', padding:'7px 20px',
                            cursor: canSetResult(game) ? 'pointer' : 'not-allowed', fontSize:13, fontWeight:700,
                            color:'var(--bill)', transition:'all 0.15s',
                          }}
                          onMouseEnter={e => e.currentTarget.style.background='rgba(37,99,235,0.25)'}
                          onMouseLeave={e => e.currentTarget.style.background='var(--bill-bg)'}
                        >
                          Bill
                        </button>
                        <button
                          onClick={() => setResult(game.id, 'don')}
                          disabled={!canSetResult(game)}
                          title={canSetResult(game) ? '' : resultHint}
                          style={{
                            opacity: canSetResult(game) ? 1 : 0.35,
                            background:'var(--don-bg)', border:'1px solid var(--red)',
                            borderRadius:'var(--radius-sm)', padding:'7px 20px',
                            cursor: canSetResult(game) ? 'pointer' : 'not-allowed', fontSize:13, fontWeight:700,
                            color:'var(--don)', transition:'all 0.15s',
                          }}
                          onMouseEnter={e => e.currentTarget.style.background='rgba(248,113,113,0.2)'}
                          onMouseLeave={e => e.currentTarget.style.background='var(--don-bg)'}
                        >
                          Don
                        </button>

                      </div>

                      {/* Remove */}
                      <button className="btn btn-ghost btn-sm" onClick={() => handleRemove(game.id)} title="Remove">−</button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Settled games — compact list with ability to undo */}
            {settledGames.length > 0 && (
              <div style={{ padding:'12px 16px' }}>
                <div style={{ fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:1, color:'var(--text-muted)', marginBottom:10 }}>
                  Settled Games
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Game</th>
                      <th>Winner</th>
                      <th style={{ color:'var(--bill)' }}>Bill</th>
                      <th style={{ color:'var(--don)' }}>Don</th>
                      <th>Change</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {settledGames.map(game => {
                      const result = results[game.id];
                      const { billDelta, donDelta } = calcGameResult(game, result);
                      return (
                        <tr key={game.id} className={game.isCFP ? 'cfp-row' : ''}>
                          <td style={{ fontSize:12, color:'var(--text-muted)' }}>{game.date}</td>
                          <td>
                            <span style={{ fontWeight:600 }}>{game.name}</span>
                            {game.isCFP && <span className="badge badge-cfp" style={{ marginLeft:6 }}>CFP</span>}
                          </td>
                          <td>
                            {result === 'bill' && <span className="result-chip bill-win">✓ Bill</span>}
                            {result === 'don'  && <span className="result-chip don-win">✓ Don</span>}
                            {result === 'push' && <span className="result-chip push">Push</span>}
                          </td>
                          <td style={{ fontWeight:600, fontSize:13, color: billDelta >= 0 ? 'var(--green)' : 'var(--red)' }}>
                            {formatMoney(billDelta)}
                          </td>
                          <td style={{ fontWeight:600, fontSize:13, color: donDelta >= 0 ? 'var(--green)' : 'var(--red)' }}>
                            {formatMoney(donDelta)}
                          </td>
                          <td>
                            <div className="winner-btn-group">
                              <button className={`winner-btn bill-w ${result === 'bill' ? 'active' : ''}`} onClick={() => setResult(game.id, 'bill')} disabled={!canSetResult(game)}>B</button>
                              <button className={`winner-btn don-w  ${result === 'don'  ? 'active' : ''}`} onClick={() => setResult(game.id, 'don')} disabled={!canSetResult(game)}>D</button>

                            </div>
                          </td>
                          <td>
                            <button className="btn btn-ghost btn-sm" onClick={() => handleRemove(game.id)} title="Remove">−</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {games.length > 0 && unsettledGames.length === 0 && settledGames.length === 0 && (
              <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)', fontSize:13 }}>No games loaded</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
