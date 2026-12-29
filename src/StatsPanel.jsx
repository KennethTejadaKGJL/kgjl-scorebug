import React, { useEffect, useState } from 'react';
import './StatsPanel.css';
import { formatGameClock, formatTimeoutClock } from './utils/clock';
import { isFibaThreePoint } from './utils/fibaCourt';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import { useScorebugSync } from './hooks/useScorebugSync';
import FibaCourtSvg from './components/FibaCourtSvg';

const areStatsTeamsEqual = (a, b) =>
  a === b ||
  (Boolean(a && b) &&
    a.name === b.name &&
    a.score === b.score &&
    a.fouls === b.fouls &&
    a.timeouts === b.timeouts &&
    a.colorMain === b.colorMain);

const hasStatsPanelVisualChange = (prev, next) => {
  if (prev === next) return false;
  if (!prev || !next) return true;
  if (
    prev.period !== next.period ||
    prev.clockRunning !== next.clockRunning ||
    prev.timeoutClockRunning !== next.timeoutClockRunning ||
    prev.isGameActive !== next.isGameActive ||
    prev.uiTheme !== next.uiTheme ||
    prev.uiStyle !== next.uiStyle ||
    !areStatsTeamsEqual(prev.leftTeam, next.leftTeam) ||
    !areStatsTeamsEqual(prev.rightTeam, next.rightTeam)
  ) {
    return true;
  }
  return (
    formatGameClock(prev.gameTimeMs) !== formatGameClock(next.gameTimeMs) ||
    formatTimeoutClock(prev.timeoutClockMs) !== formatTimeoutClock(next.timeoutClockMs)
  );
};

export default function StatsPanel() {
  useOperatorSurface();

  const { gameState, gameStateRef, connectionStatus, sendPatch, sendLogEvent } = useScorebugSync({
    role: 'Stats Panel',
    shouldCommitState: hasStatsPanelVisualChange,
  });

  useEffect(() => {
    syncUiPreferencesFromServer(gameState.uiTheme, gameState.uiStyle);
  }, [gameState.uiTheme, gameState.uiStyle]);

  const [syncToLive, setSyncToLive] = useState(false);
  const [notice, setNotice] = useState(null);

  const [players, setPlayers] = useState({
    leftTeam: [],
    rightTeam: [],
  });

  const [addForm, setAddForm] = useState({
    leftTeam: { number: '', name: '' },
    rightTeam: { number: '', name: '' },
  });

  const [playByPlay, setPlayByPlay] = useState([]);

  const [activeInput, setActiveInput] = useState({
    step: 'IDLE', // 'IDLE' -> 'ACTION_WAITING' -> 'PLAYER_WAITING'
    x: null,
    y: null,
    team: null,
    action: null,
  });

  useEffect(() => {
    document.body.classList.add('stats-panel-mode');
    return () => {
      document.body.classList.remove('stats-panel-mode');
    };
  }, []);

  const showNotice = (msg) => {
    setNotice(msg);
  };

  const handleAddPlayerSubmit = (team, e) => {
    e.preventDefault();
    const draft = addForm[team];
    const defaultNumber = String(players[team].length + 1);
    const number = (draft.number || '').trim() || defaultNumber;
    const name = (draft.name || '').trim() || `Player ${number}`;

    setPlayers((prev) => ({
      ...prev,
      [team]: [
        ...prev[team],
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          number,
          name,
          pts: 0,
          pf: 0,
          tov: 0,
          onCourt: prev[team].filter((p) => p.onCourt).length < 5,
        },
      ],
    }));

    setAddForm((prev) => ({
      ...prev,
      [team]: { number: '', name: '' },
    }));
    setNotice(null);
  };

  const handleCourtClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    setNotice(null);
    setActiveInput({
      step: 'ACTION_WAITING',
      x,
      y,
      team: null,
      action: null,
    });
  };

  const handleActionClick = (team, actionType) => {
    if (activeInput.step === 'IDLE') {
      showNotice('Tap a spot on the court first to record an action.');
      return;
    }
    setNotice(null);
    setActiveInput((prev) => ({
      ...prev,
      step: 'PLAYER_WAITING',
      team,
      action: actionType,
    }));
  };

  const cancelInput = () => {
    setNotice(null);
    setActiveInput({ step: 'IDLE', x: null, y: null, team: null, action: null });
  };

  const handlePlayerClick = (team, playerId) => {
    if (activeInput.step !== 'PLAYER_WAITING') return;
    if (activeInput.team !== team) {
      showNotice(
        `Select a player from ${gameState[activeInput.team].name} to finish this action.`,
      );
      return;
    }

    const actionKey = activeInput.action;
    let pts = 0;
    let actionName = '';

    // Official FIBA 28m × 15m 3-point geometry (6.75m arc + 0.90m corner lines)
    const isThree = isFibaThreePoint(activeInput.x, activeInput.y);

    if (actionKey === 'made') {
      pts = isThree ? 3 : 2;
      actionName = `${pts}PT MADE`;
    } else if (actionKey === 'missed') {
      actionName = `${isThree ? 3 : 2}PT MISSED`;
    } else if (actionKey === 'foul') {
      actionName = 'PERSONAL FOUL';
    } else if (actionKey === 'turnover') {
      actionName = 'TURNOVER';
    }

    setPlayers((prev) => ({
      ...prev,
      [team]: prev[team].map((p) => {
        if (p.id !== playerId) return p;
        return {
          ...p,
          pts: p.pts + pts,
          pf: p.pf + (actionKey === 'foul' ? 1 : 0),
          tov: p.tov + (actionKey === 'turnover' ? 1 : 0),
        };
      }),
    }));

    const player = players[team].find((p) => p.id === playerId);
    const cur = gameStateRef.current;
    const teamName = cur[team]?.name || (team === 'leftTeam' ? 'AWAY' : 'HOME');

    if (syncToLive) {
      if (pts > 0) {
        sendPatch({ [team]: { score: Math.max(0, (cur[team]?.score ?? 0) + pts) } });
        sendLogEvent(`Stats Sync: ${teamName} #${player?.number} ${actionName}`);
      } else if (actionKey === 'foul') {
        sendPatch({ [team]: { fouls: Math.max(0, (cur[team]?.fouls ?? 0) + 1) } });
        sendLogEvent(`Stats Sync: ${teamName} #${player?.number} ${actionName}`);
      }
    }

    setPlayByPlay((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: formatGameClock(cur.gameTimeMs),
        period: cur.period,
        team: teamName,
        player: player ? `#${player.number} ${player.name}` : 'Unknown',
        action: actionName,
        pts,
        type: actionKey,
        synced: syncToLive && (pts > 0 || actionKey === 'foul'),
      },
      ...prev,
    ]);

    cancelInput();
  };

  const handleJumpBall = () => {
    const cur = gameStateRef.current;
    const nextIsLeft = !cur.leftTeam.possession;
    const nextTeamName = nextIsLeft ? cur.leftTeam.name : cur.rightTeam.name;

    if (syncToLive) {
      sendPatch({
        leftTeam: { possession: nextIsLeft },
        rightTeam: { possession: !nextIsLeft },
      });
      sendLogEvent(`Jump Ball — Possession: ${nextTeamName}`);
    }

    setPlayByPlay((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: formatGameClock(cur.gameTimeMs),
        period: cur.period,
        team: nextTeamName,
        player: 'Possession Arrow',
        action: 'JUMP BALL',
        pts: 0,
        type: 'meta',
        synced: syncToLive,
      },
      ...prev,
    ]);
  };

  const handleTimeout = () => {
    const cur = gameStateRef.current;
    if (syncToLive) {
      const durationMs = cur.officialTimeoutDurationMs ?? 60000;
      sendPatch({
        clockRunning: false,
        shotClockRunning: false,
        timeoutClockMs: durationMs,
        timeoutClock: formatTimeoutClock(durationMs),
        timeoutClockRunning: true,
      });
      sendLogEvent('Official Timeout (from Stats Panel)');
    }

    setPlayByPlay((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: formatGameClock(cur.gameTimeMs),
        period: cur.period,
        team: 'OFFICIAL',
        player: 'Game Stopped',
        action: 'TIME OUT',
        pts: 0,
        type: 'meta',
        synced: syncToLive,
      },
      ...prev,
    ]);
  };

  const onCourtLeft = players.leftTeam.filter((p) => p.onCourt);
  const onCourtRight = players.rightTeam.filter((p) => p.onCourt);

  return (
    <div className="sp-container">
      {/* TOP BAR */}
      <div className="sp-banner-bar">
        <div className="sp-banner-left">
          <span className="sp-exp-badge">Experimental</span>
          <span className="sp-banner-title">KGJL Stats Panel</span>
          <span className={`sp-conn-pill is-${connectionStatus}`}>
            {connectionStatus === 'connected' ? 'Live' : connectionStatus}
          </span>
        </div>

        <label className="sp-sync-toggle" htmlFor="statsSyncToggle">
          <input
            id="statsSyncToggle"
            type="checkbox"
            checked={syncToLive}
            onChange={(e) => setSyncToLive(e.target.checked)}
          />
          <span>
            Sync Scores &amp; Fouls to Live Scorebug{' '}
            <strong>{syncToLive ? '(ON — Live)' : '(OFF — Sandbox)'}</strong>
          </span>
        </label>
      </div>

      {/* SCORE HEADER */}
      <div className="sp-header">
        <div className="sp-score-col left">
          <span className="sp-team-name">{gameState.leftTeam.name}</span>
          <span className="sp-score">{gameState.leftTeam.score}</span>
        </div>

        <div className="sp-center-header">
          <div className="sp-period-label">
            {gameState.period} · {gameState.clockRunning ? 'IN PROGRESS' : 'STOPPED'}
          </div>
          <div className="sp-clock-block">
            <div className="sp-main-clock">{formatGameClock(gameState.gameTimeMs)}</div>
            <div className="sp-header-btns">
              <button type="button" onClick={handleJumpBall}>
                JUMP BALL
              </button>
              <button type="button" onClick={handleTimeout}>
                TIME OUT
              </button>
            </div>
          </div>
        </div>

        <div className="sp-score-col right">
          <span className="sp-score">{gameState.rightTeam.score}</span>
          <span className="sp-team-name">{gameState.rightTeam.name}</span>
        </div>
      </div>

      {/* MAIN BODY */}
      <div className="sp-body">
        {/* LEFT TEAM ACTIONS */}
        <div className="sp-actions">
          <div className="sp-col-heading">{gameState.leftTeam.name} Actions</div>
          <button
            type="button"
            className={`sp-action-btn make ${activeInput.team === 'leftTeam' && activeInput.action === 'made' ? 'active' : ''}`}
            onClick={() => handleActionClick('leftTeam', 'made')}
          >
            MADE
          </button>
          <button
            type="button"
            className={`sp-action-btn miss ${activeInput.team === 'leftTeam' && activeInput.action === 'missed' ? 'active' : ''}`}
            onClick={() => handleActionClick('leftTeam', 'missed')}
          >
            MISSED
          </button>
          <button
            type="button"
            className={`sp-action-btn foul ${activeInput.team === 'leftTeam' && activeInput.action === 'foul' ? 'active' : ''}`}
            onClick={() => handleActionClick('leftTeam', 'foul')}
          >
            FOUL
          </button>
          <button
            type="button"
            className={`sp-action-btn tov ${activeInput.team === 'leftTeam' && activeInput.action === 'turnover' ? 'active' : ''}`}
            onClick={() => handleActionClick('leftTeam', 'turnover')}
          >
            TURNOVER
          </button>

          <form className="sp-add-form" onSubmit={(e) => handleAddPlayerSubmit('leftTeam', e)}>
            <div className="sp-add-title">Add {gameState.leftTeam.name} Player</div>
            <div className="sp-add-row">
              <input
                type="text"
                aria-label="Away Player Jersey Number"
                placeholder="#"
                maxLength={3}
                className="sp-input sp-num-input"
                value={addForm.leftTeam.number}
                onChange={(e) =>
                  setAddForm((prev) => ({
                    ...prev,
                    leftTeam: { ...prev.leftTeam, number: e.target.value },
                  }))
                }
              />
              <input
                type="text"
                aria-label="Away Player Name"
                placeholder="Name"
                className="sp-input sp-name-input"
                value={addForm.leftTeam.name}
                onChange={(e) =>
                  setAddForm((prev) => ({
                    ...prev,
                    leftTeam: { ...prev.leftTeam, name: e.target.value },
                  }))
                }
              />
            </div>
            <button type="submit" className="sp-add-btn">
              + Add Player
            </button>
          </form>
        </div>

        {/* CENTER COURT & ROSTERS */}
        <div className="sp-center-main">
          {notice && (
            <div className="sp-notice-banner" role="status">
              <span>{notice}</span>
              <button type="button" className="sp-cancel-btn" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          )}

          {activeInput.step !== 'IDLE' && (
            <div className={`sp-status-banner ${activeInput.step}`}>
              <span>
                {activeInput.step === 'ACTION_WAITING'
                  ? 'Step 2: Select Action (Made / Missed / Foul / Turnover)'
                  : `Step 3: Select ${gameState[activeInput.team]?.name} Player`}
              </span>
              <button type="button" className="sp-cancel-btn" onClick={cancelInput}>
                Cancel
              </button>
            </div>
          )}

          <div className="sp-oncourt-rosters">
            <div className="sp-oncourt left">
              {onCourtLeft.length === 0 ? (
                <span className="sp-empty-text">Add Away players to log stats</span>
              ) : (
                onCourtLeft.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="sp-oncourt-btn left"
                    title={`${p.name} — ${p.pts} PTS, ${p.pf} PF, ${p.tov} TOV`}
                    onClick={() => handlePlayerClick('leftTeam', p.id)}
                  >
                    <span className="sp-jersey">#{p.number}</span>
                    <span className="sp-mini-stat">{p.pts}p</span>
                  </button>
                ))
              )}
            </div>

            <div className="sp-oncourt right">
              {onCourtRight.length === 0 ? (
                <span className="sp-empty-text">Add Home players to log stats</span>
              ) : (
                onCourtRight.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="sp-oncourt-btn right"
                    title={`${p.name} — ${p.pts} PTS, ${p.pf} PF, ${p.tov} TOV`}
                    onClick={() => handlePlayerClick('rightTeam', p.id)}
                  >
                    <span className="sp-jersey">#{p.number}</span>
                    <span className="sp-mini-stat">{p.pts}p</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div
            className="sp-court-wrapper"
            onClick={handleCourtClick}
            role="button"
            tabIndex={0}
            aria-label="Interactive basketball court — click a spot to begin recording an event"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveInput({
                  step: 'ACTION_WAITING',
                  x: 50,
                  y: 50,
                  team: null,
                  action: null,
                });
              }
            }}
          >
            <FibaCourtSvg
              leftColor={gameState.leftTeam.colorMain}
              rightColor={gameState.rightTeam.colorMain}
            />

            {activeInput.x !== null && activeInput.y !== null && (
              <div
                className="sp-spot-marker"
                style={{ left: `${activeInput.x}%`, top: `${activeInput.y}%` }}
              />
            )}
          </div>
          <div className="sp-court-hint">
            Official FIBA Court (28m × 15m · 6.75m 3PT arc) — tap spot → choose action → tap player.
          </div>
        </div>

        {/* RIGHT TEAM ACTIONS */}
        <div className="sp-actions">
          <div className="sp-col-heading">{gameState.rightTeam.name} Actions</div>
          <button
            type="button"
            className={`sp-action-btn make ${activeInput.team === 'rightTeam' && activeInput.action === 'made' ? 'active' : ''}`}
            onClick={() => handleActionClick('rightTeam', 'made')}
          >
            MADE
          </button>
          <button
            type="button"
            className={`sp-action-btn miss ${activeInput.team === 'rightTeam' && activeInput.action === 'missed' ? 'active' : ''}`}
            onClick={() => handleActionClick('rightTeam', 'missed')}
          >
            MISSED
          </button>
          <button
            type="button"
            className={`sp-action-btn foul ${activeInput.team === 'rightTeam' && activeInput.action === 'foul' ? 'active' : ''}`}
            onClick={() => handleActionClick('rightTeam', 'foul')}
          >
            FOUL
          </button>
          <button
            type="button"
            className={`sp-action-btn tov ${activeInput.team === 'rightTeam' && activeInput.action === 'turnover' ? 'active' : ''}`}
            onClick={() => handleActionClick('rightTeam', 'turnover')}
          >
            TURNOVER
          </button>

          <form className="sp-add-form" onSubmit={(e) => handleAddPlayerSubmit('rightTeam', e)}>
            <div className="sp-add-title">Add {gameState.rightTeam.name} Player</div>
            <div className="sp-add-row">
              <input
                type="text"
                aria-label="Home Player Jersey Number"
                placeholder="#"
                maxLength={3}
                className="sp-input sp-num-input"
                value={addForm.rightTeam.number}
                onChange={(e) =>
                  setAddForm((prev) => ({
                    ...prev,
                    rightTeam: { ...prev.rightTeam, number: e.target.value },
                  }))
                }
              />
              <input
                type="text"
                aria-label="Home Player Name"
                placeholder="Name"
                className="sp-input sp-name-input"
                value={addForm.rightTeam.name}
                onChange={(e) =>
                  setAddForm((prev) => ({
                    ...prev,
                    rightTeam: { ...prev.rightTeam, name: e.target.value },
                  }))
                }
              />
            </div>
            <button type="submit" className="sp-add-btn">
              + Add Player
            </button>
          </form>
        </div>

        {/* ACTION LOG SIDEBAR */}
        <div className="sp-history">
          <div className="sp-history-header">ACTION LOG</div>
          <div className="sp-history-list">
            {playByPlay.length === 0 ? (
              <div className="sp-history-empty">No plays recorded yet.</div>
            ) : (
              playByPlay.map((ev) => (
                <div key={ev.id} className="sp-history-item">
                  <div className="sp-hi-top">
                    <span className="sp-hi-time">
                      {ev.period} · {ev.time}
                    </span>
                    <span className="sp-hi-team">
                      {ev.team}
                      {ev.synced ? ' · LIVE' : ''}
                    </span>
                  </div>
                  <div className={`sp-hi-action ${ev.type}`}>
                    {ev.action} — {ev.player}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
