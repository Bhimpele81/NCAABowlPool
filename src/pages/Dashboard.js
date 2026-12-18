import React, { useState, useEffect } from 'react';
import { calcTotals, calcGameResult, formatMoney, moneyClass, formatSpread } from '../utils/scoring';
import { SEASON_LABEL, SEASON_START_YEAR, isFutureGame, validResults } from '../season';

function Countdown({ lockTime }) {
  const [remaining, setRemaining] = useState('');
  useEffect(() => {
    const update = () => {
      const diff = new Date(lockTime) - new Date();
      if (diff <= 0) { setRemaining('Locked'); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [lockTime]);
  return <span className="lock-countdown">{remaining}</span>;
}

// Parse dates like "13-Dec", "1-Jan" into a comparable date
// Bowl season spans Dec-Jan so Jan = next year
function parseGameDate(dateStr) {
  if (!dateStr) return new Date(9999, 0, 1);
  const parts = dateStr.split('-');
  if (parts.length !== 2) return new Date(9999, 0, 1);
  const day = parseInt(parts[0]);
  const months = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  const month = months[parts[1]];
  if (month === undefined) return new Date(9999, 0, 1);
  // Jan/Feb are the year after the season starts
  const year = month <= 1 ? SEASON_START_YEAR + 1 : SEASON_START_YEAR;
  return new Date(year, month, day);
}

function isPast(dateStr) {
  const gameDate = parseGameDate(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return gameDate < today;
}

// Teams each player holds in a game. Only the picker chooses; the other player gets
// the other team. Until the picker chooses, both show as TBD.
function sides(game, picks) {
  const pickerKey  = game.billPicker ? 'bill' : 'don';
  const pickerTeam = picks[game.id]?.[pickerKey];
  if (!pickerTeam) return { billPick: 'TBD', donPick: 'TBD', billSpread: '', donSpread: '' };
  const pickedTeam1 = pickerTeam === game.team1;
  const picked  = { team: pickerTeam,                              spread: pickedTeam1 ? game.spread1 : game.spread2 };
  const other   = { team: pickedTeam1 ? game.team2 : game.team1,   spread: pickedTeam1 ? game.spread2 : game.spread1 };
  const bill = pickerKey === 'bill' ? picked : other;
  const don  = pickerKey === 'bill' ? other  : picked;
  return { billPick: bill.team, donPick: don.team, billSpread: formatSpread(bill.spread), donSpread: formatSpread(don.spread) };
}

export default function Dashboard({ state, updateState }) {
  const { games, picks, lockTime, phase } = state;
  // Winners only count once picks are locked, and only for games already played
  const resultsOpen = phase === 'locked' || phase === 'tracking';
  const results = validResults(state);

  if (!games || games.length === 0) {
    return (
      <div>
        <div className="dashboard-hero">
          <div>
            <div className="hero-season">{SEASON_LABEL} Season: Running Total</div>
            <div className="hero-leader">Bowl Pool</div>
            <div className="hero-sub">No games loaded yet</div>
          </div>
        </div>
        <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--text-muted)' }}>
          <div style={{ fontSize:36, marginBottom:12 }}>🏈</div>
          <div style={{ fontSize:16, fontWeight:700, color:'var(--text)', marginBottom:6 }}>No Schedule Loaded</div>
          <div style={{ fontSize:13 }}>Head to Admin to upload the bowl schedule or add games manually.</div>
        </div>
      </div>
    );
  }

  const totals = calcTotals(games, results);
  const { billTotal, donTotal, billRecord, donRecord, billPickRecord, donPickRecord } = totals;
  const settledCount = games.filter(g => results[g.id]).length;

  const leaderName   = billTotal > donTotal ? 'Bill leads' : donTotal > billTotal ? 'Don leads' : 'Tied';
  const leaderAmount = billTotal > donTotal ? billTotal : donTotal > billTotal ? donTotal : 0;
  const leaderColor  = billTotal > donTotal ? 'var(--bill)' : donTotal > billTotal ? 'var(--don)' : 'var(--text-muted)';

  const setResult = (gameId, winner) => {
    if (!updateState || !resultsOpen) return;
    if (isFutureGame(games.find(g => g.id === gameId)?.date)) return;
    const nr = { ...state.results };
    if (nr[gameId] === winner) delete nr[gameId]; else nr[gameId] = winner;
    updateState({ results: nr });
  };

  // Split games into upcoming and past
  // A game is completed once it has a winner or its date has passed
  const isDone = (g) => !!results[g.id] || isPast(g.date);
  const upcomingGames = games.filter(g => !isDone(g));
  const pastGames     = games.filter(g =>  isDone(g));

  // Reusable game row renderer for desktop table
  const renderDesktopRow = (game) => {
    const canSet = resultsOpen && !isFutureGame(game.date);
    const result     = results[game.id];
    const { billPick, donPick, billSpread, donSpread } = sides(game, picks);
    const { billDelta, donDelta, settled } = calcGameResult(game, result);

    // Determine result display for single Result column
    let resultDisplay = null;
    if (settled) {
      const winner = result === 'bill' ? 'Bill' : 'Don';
      const winnerColor = result === 'bill' ? 'var(--bill)' : 'var(--don)';
      const winnerDelta = result === 'bill' ? billDelta : donDelta;
      resultDisplay = (
        <span>
          <span style={{ fontWeight:700, color: winnerColor }}>{winner}</span>
          <span style={{ marginLeft:4, color: winnerColor, fontWeight:600 }}>{formatMoney(winnerDelta)}</span>
        </span>
      );
    }

    const pickerColor = game.billPicker ? 'var(--bill)' : 'var(--don)';
    return (
      <tr key={game.id} style={{ borderLeft: game.isCFP ? '3px solid var(--gold)' : '3px solid transparent' }}>
        <td style={{ color:'var(--text-muted)', fontSize:12, whiteSpace:'nowrap' }}>{game.date}</td>
        <td>
          <div style={{ display:'flex', alignItems:'center', gap:5 }}>
            <span style={{ fontSize:10, fontWeight:800, color:pickerColor, background:`color-mix(in srgb, ${pickerColor} 12%, transparent)`, border:`1px solid color-mix(in srgb, ${pickerColor} 25%, transparent)`, borderRadius:3, padding:'1px 5px', flexShrink:0 }}>{game.billPicker ? 'B' : 'D'}</span>
            {game.isCFP && <span style={{ fontSize:12 }}>🏆</span>}
            <span style={{ fontWeight:600, fontSize:13 }}>{game.name}</span>
          </div>
          {(game.time || game.tv) && (
            <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:2 }}>
              {[game.time, game.tv].filter(Boolean).join(' · ')}
            </div>
          )}
        </td>
        <td><span style={{ fontWeight:600, color:'var(--bill)', fontSize:13 }}>{billPick}</span><span style={{ color:'var(--text-dim)', fontSize:11, marginLeft:4 }}>{billSpread}</span></td>
        <td><span style={{ fontWeight:600, color:'var(--don)', fontSize:13 }}>{donPick}</span><span style={{ color:'var(--text-dim)', fontSize:11, marginLeft:4 }}>{donSpread}</span></td>
        <td>
          <div style={{ display:'flex', gap:5 }}>
            <button disabled={!canSet} title={canSet ? '' : 'Winners can be entered after picks lock and the game is played'} onClick={() => setResult(game.id, 'bill')} style={{ opacity: canSet ? 1 : 0.35,  minWidth:52, height:34, borderRadius:'var(--radius-sm)', fontSize:13, fontWeight:700, cursor: canSet ? 'pointer' : 'not-allowed', border: result === 'bill' ? '2px solid var(--blue)' : '1px solid var(--navy-border)', background: result === 'bill' ? 'var(--bill-bg)' : 'var(--navy-light)', color: result === 'bill' ? 'var(--bill)' : 'var(--text-muted)', transition:'all 0.15s' }}>Bill</button>
            <button disabled={!canSet} title={canSet ? '' : 'Winners can be entered after picks lock and the game is played'} onClick={() => setResult(game.id, 'don')} style={{ opacity: canSet ? 1 : 0.35,  minWidth:52, height:34, borderRadius:'var(--radius-sm)', fontSize:13, fontWeight:700, cursor: canSet ? 'pointer' : 'not-allowed', border: result === 'don' ? '2px solid var(--red)' : '1px solid var(--navy-border)', background: result === 'don' ? 'var(--don-bg)' : 'var(--navy-light)', color: result === 'don' ? 'var(--don)' : 'var(--text-muted)', transition:'all 0.15s' }}>Don</button>
          </div>
        </td>
        <td className="money-cell">
          {settled ? resultDisplay : <span style={{ color:'var(--text-muted)' }}>—</span>}
        </td>
      </tr>
    );
  };

  // Desktop separator row
  const desktopSeparator = (
    <tr key="separator">
      <td colSpan={6} style={{ padding:'6px 12px', background:'var(--navy-mid)', borderTop:'2px solid var(--navy-border)', borderBottom:'2px solid var(--navy-border)' }}>
        <span style={{ fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:1, color:'var(--text-muted)' }}>
          ✓ Completed Games
        </span>
      </td>
    </tr>
  );

  // Reusable mobile card renderer
  const renderMobileCard = (game) => {
    const canSet = resultsOpen && !isFutureGame(game.date);
    const result     = results[game.id];
    const { billPick, donPick, billSpread, donSpread } = sides(game, picks);
    const { billDelta, donDelta, settled } = calcGameResult(game, result);
    const pickerColor = game.billPicker ? 'var(--bill)' : 'var(--don)';
    return (
      <div key={game.id} style={{
        background:'var(--navy-card)',
        border:'1px solid var(--navy-border)',
        borderLeft: game.isCFP ? '3px solid var(--gold)' : '3px solid transparent',
        borderRadius:'var(--radius)',
        padding:'10px 12px',
        display:'flex',
        alignItems:'center',
        gap:10,
      }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:5, marginBottom:3 }}>
            <span style={{ fontSize:10, fontWeight:800, color:pickerColor, background:`color-mix(in srgb, ${pickerColor} 12%, transparent)`, border:`1px solid color-mix(in srgb, ${pickerColor} 25%, transparent)`, borderRadius:3, padding:'1px 5px', flexShrink:0 }}>{game.billPicker ? 'B' : 'D'}</span>
            {game.isCFP && <span style={{ flexShrink:0 }}>🏆</span>}
            <span style={{ fontWeight:700, fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{game.name}</span>
          </div>
          <div style={{ fontSize:12, color:'var(--text-muted)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
            <span style={{ color:'var(--bill)', fontWeight:600 }}>{billPick}</span>
            <span style={{ marginLeft:3 }}>{billSpread}</span>
            <span style={{ margin:'0 5px' }}>vs</span>
            <span style={{ color:'var(--don)', fontWeight:600 }}>{donPick}</span>
            <span style={{ marginLeft:3 }}>{donSpread}</span>
          </div>
        </div>
        <div style={{ display:'flex', gap:6, flexShrink:0 }}>
          <button disabled={!canSet} title={canSet ? '' : 'Winners can be entered after picks lock and the game is played'} onClick={() => setResult(game.id, 'bill')} style={{ opacity: canSet ? 1 : 0.35, 
            width:40, height:40, borderRadius:'var(--radius-sm)',
            fontSize:14, fontWeight:800, cursor: canSet ? 'pointer' : 'not-allowed',
            border: result === 'bill' ? '2px solid var(--blue)' : '1px solid var(--navy-border)',
            background: result === 'bill' ? 'var(--bill-bg)' : 'var(--navy-light)',
            color: result === 'bill' ? 'var(--bill)' : 'var(--text-muted)',
            WebkitTapHighlightColor:'transparent',
          }}>B</button>
          <button disabled={!canSet} title={canSet ? '' : 'Winners can be entered after picks lock and the game is played'} onClick={() => setResult(game.id, 'don')} style={{ opacity: canSet ? 1 : 0.35, 
            width:40, height:40, borderRadius:'var(--radius-sm)',
            fontSize:14, fontWeight:800, cursor: canSet ? 'pointer' : 'not-allowed',
            border: result === 'don' ? '2px solid var(--red)' : '1px solid var(--navy-border)',
            background: result === 'don' ? 'var(--don-bg)' : 'var(--navy-light)',
            color: result === 'don' ? 'var(--don)' : 'var(--text-muted)',
            WebkitTapHighlightColor:'transparent',
          }}>D</button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Hero */}
      <div className="dashboard-hero">
        <div>
          <div className="hero-season">{SEASON_LABEL} Season: Running Total</div>
          <div className="hero-leader">
            <span style={{ color: leaderColor }}>{leaderName} </span>
            {leaderAmount !== 0 && <span className="amount">{formatMoney(leaderAmount)}</span>}
          </div>
          <div className="hero-sub">{settledCount} of {games.length} games settled</div>
        </div>
      </div>

      {/* Lock banner */}
      {phase === 'picking' && lockTime && (
        <div className="lock-banner">
          <span>🔒</span>
          <span className="lock-banner-text"><strong>Picks lock</strong> on {new Date(lockTime).toLocaleString()}</span>
          <Countdown lockTime={lockTime} />
        </div>
      )}

      {/* Score cards */}
      <div className="scoreboard">
        <div className="score-card bill-card">
          <div className="score-card-name">Bill</div>
          <div className="score-card-meta">
            <div className="score-meta-item">Overall: <span>{billRecord}</span></div>
            <div className="score-meta-item">As Picker: <span>{billPickRecord}</span></div>
          </div>
        </div>
        <div className="score-card don-card">
          <div className="score-card-name">Don</div>
          <div className="score-card-meta">
            <div className="score-meta-item">Overall: <span>{donRecord}</span></div>
            <div className="score-meta-item">As Picker: <span>{donPickRecord}</span></div>
          </div>
        </div>
      </div>

      {/* ── DESKTOP TABLE ── */}
      <div className="card desktop-only" style={{ marginBottom:16 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Game</th>
              <th style={{ color:'var(--bill)' }}>Bill's Team</th>
              <th style={{ color:'var(--don)' }}>Don's Team</th>
              <th>Winner</th>
              <th className="num">Result</th>
            </tr>
          </thead>
          <tbody>
            {upcomingGames.map(renderDesktopRow)}
            {pastGames.length > 0 && desktopSeparator}
            {pastGames.map(renderDesktopRow)}
          </tbody>
        </table>
      </div>

      {/* ── MOBILE CARDS ── */}
      <div className="mobile-only">
        <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:16 }}>
        {upcomingGames.map(renderMobileCard)}
        {pastGames.length > 0 && (
          <div style={{ display:'flex', alignItems:'center', gap:10, margin:'6px 0' }}>
            <div style={{ flex:1, height:1, background:'var(--navy-border)' }} />
            <span style={{ fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:1, color:'var(--text-muted)', whiteSpace:'nowrap' }}>Completed</span>
            <div style={{ flex:1, height:1, background:'var(--navy-border)' }} />
          </div>
        )}
        {pastGames.map(renderMobileCard)}
        </div>
      </div>

      {/* Rules */}
      <div className="rules-strip">
        <span>🏈 Regular: Win <strong>+$5</strong> · Loss <strong>−$10</strong></span>
        <span>🏆 CFP: Win <strong>+$10</strong> · Loss <strong>−$20</strong></span>
        <span style={{ marginLeft:'auto', color:'var(--text-dim)', fontSize:11 }}>
          <strong style={{ color:'var(--bill)' }}>B</strong> / <strong style={{ color:'var(--don)' }}>D</strong> = picker
        </span>
      </div>
    </div>
  );
}
