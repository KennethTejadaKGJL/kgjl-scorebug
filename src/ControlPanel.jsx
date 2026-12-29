import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import './ControlPanel.css';
import {
  formatGameClock,
  formatShotClock,
  formatGameClockCP,
  formatShotClockCP,
  formatTimeoutClock,
  parseTimeInput,
  getPeriodDisplayState,
  getNextPeriodInfo,
} from './utils/clock';
import { compressLogoFile } from './utils/image';
import { useOperatorSurface } from './utils/uiPreferences';
import { useScorebugSync } from './hooks/useScorebugSync';
import ModernColorPicker from './components/ColorPicker';
import ScoreboardPreview from './components/ScoreboardPreview';
import SettingsModal from './components/SettingsModal';
import ConfirmDialog from './components/ConfirmDialog';
import mainLogoAsset from './assets/logo.png';

const CONNECTION_LABELS = {
  connected: 'Live',
  reconnecting: 'Reconnecting…',
  connecting: 'Connecting…',
};

const isEditableElement = (el) => {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

export default function ControlPanel({
  localIp = window.location.hostname,
  networkOverlayUrl,
  copiedObsUrl = false,
  onCopyObsUrl,
}) {
  useOperatorSurface();

  const {
    gameState,
    gameStateRef,
    connectionStatus,
    sendPatch,
    sendLogEvent,
    startGame,
    resetGame,
  } = useScorebugSync({ role: 'Control Panel' });

  const isGameActive = Boolean(gameState.isGameActive);

  const [showSettings, setShowSettings] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [showColorOptions, setShowColorOptions] = useState(
    () => localStorage.getItem('showColorOptions') === 'true',
  );
  const [unlockPeriodControls, setUnlockPeriodControls] = useState(
    () => localStorage.getItem('unlockPeriodControls') === 'true',
  );
  const [shortcutsEnabled, setShortcutsEnabled] = useState(
    () => localStorage.getItem('shortcutsEnabled') !== 'false',
  );

  const toggleColorOptions = (e) => {
    const val = e.target.checked;
    setShowColorOptions(val);
    localStorage.setItem('showColorOptions', String(val));
  };

  const toggleUnlockPeriodControls = (e) => {
    const val = e.target.checked;
    setUnlockPeriodControls(val);
    localStorage.setItem('unlockPeriodControls', String(val));
  };

  const toggleShortcutsEnabled = (e) => {
    const val = e.target.checked;
    setShortcutsEnabled(val);
    localStorage.setItem('shortcutsEnabled', String(val));
  };

  const cpRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('control-panel-mode');
    return () => {
      document.body.classList.remove('control-panel-mode');
    };
  }, []);

  useLayoutEffect(() => {
    const headerEl = headerRef.current;
    const rootEl = cpRef.current;
    if (!headerEl || !rootEl) return undefined;

    const syncHeight = () => {
      const h = Math.round(headerEl.getBoundingClientRect().height);
      if (h > 0) {
        rootEl.style.setProperty('--cp-header-h', `${h}px`);
      }
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(headerEl);
    return () => observer.disconnect();
  }, []);

  const updateScore = (team, delta) => {
    const currentScore = gameStateRef.current[team]?.score ?? 0;
    sendPatch({ [team]: { score: Math.max(0, currentScore + delta) } });
  };

  const updateScoreDirectly = (team, val) => {
    const score = val === '' ? 0 : parseInt(val, 10);
    if (Number.isNaN(score)) return;
    sendPatch({ [team]: { score: Math.max(0, score) } });
  };

  const updateFouls = (team, delta) => {
    const currentFouls = gameStateRef.current[team]?.fouls ?? 0;
    sendPatch({ [team]: { fouls: Math.max(0, currentFouls + delta) } });
  };

  const updateFoulsDirectly = (team, val) => {
    const fouls = val === '' ? 0 : parseInt(val, 10);
    if (Number.isNaN(fouls)) return;
    sendPatch({ [team]: { fouls: Math.max(0, Math.min(99, fouls)) } });
  };

  const updateTimeoutsDirectly = (team, val) => {
    const timeouts = val === '' ? 0 : parseInt(val, 10);
    if (Number.isNaN(timeouts)) return;
    sendPatch({ [team]: { timeouts: Math.max(0, Math.min(9, timeouts)) } });
  };

  const togglePossession = (team) => {
    const isLeft = team === 'leftTeam';
    sendPatch({
      leftTeam: { possession: isLeft },
      rightTeam: { possession: !isLeft },
    });
  };

  const swapTeams = () => {
    const cur = gameStateRef.current;
    sendPatch({
      leftTeam: { ...cur.rightTeam },
      rightTeam: { ...cur.leftTeam },
    });
  };

  const handleUseTimeout = (teamKey) => {
    const cur = gameStateRef.current;
    const remaining = cur[teamKey]?.timeouts ?? 0;
    if (remaining <= 0) return;

    const durationMs = cur.teamTimeoutDurationMs ?? 60000;
    const teamName = cur[teamKey]?.name || (teamKey === 'leftTeam' ? 'AWAY' : 'HOME');
    sendPatch({
      [teamKey]: { timeouts: Math.max(0, remaining - 1) },
      clockRunning: false,
      shotClockRunning: false,
      timeoutClockMs: durationMs,
      timeoutClock: formatTimeoutClock(durationMs),
      timeoutClockRunning: true,
    });
    sendLogEvent(`Timeout Called: ${teamName} (${Math.max(0, remaining - 1)} left)`);
  };

  const handleOfficialTimeout = () => {
    const cur = gameStateRef.current;
    const durationMs = cur.officialTimeoutDurationMs ?? 60000;
    sendPatch({
      clockRunning: false,
      shotClockRunning: false,
      timeoutClockMs: durationMs,
      timeoutClock: formatTimeoutClock(durationMs),
      timeoutClockRunning: true,
    });
    sendLogEvent('Official Timeout');
  };

  const handleBroadcastTimeout = () => {
    const cur = gameStateRef.current;
    const durationMs = cur.broadcastTimeoutDurationMs ?? 60000;
    sendPatch({
      clockRunning: false,
      shotClockRunning: false,
      timeoutClockMs: durationMs,
      timeoutClock: formatTimeoutClock(durationMs),
      timeoutClockRunning: true,
    });
    sendLogEvent('Broadcast Timeout');
  };

  const periodInfo = getPeriodDisplayState(gameState);

  const handleEndOfPeriod = () => {
    const cur = gameStateRef.current;
    if (!unlockPeriodControls && cur.gameTimeMs > 0) return;
    sendPatch({
      isEndOfPeriod: true,
      clockRunning: false,
      shotClockRunning: false,
    });
    sendLogEvent(`Period Ended: ${cur.period}`);
  };

  const handleFinal = () => {
    sendPatch({
      isFinal: true,
      isEndOfPeriod: false,
      clockRunning: false,
      shotClockRunning: false,
    });
    sendLogEvent('Game Finalized');
  };

  const handleUndoFinal = () => {
    sendPatch({
      isFinal: false,
      isEndOfPeriod: false,
    });
    sendLogEvent('Final State Undone (Game Resumed)');
  };

  const handleNextPeriod = () => {
    const cur = gameStateRef.current;
    if (!unlockPeriodControls && cur.gameTimeMs > 0 && !cur.isEndOfPeriod) return;

    const { nextPeriod, shouldResetTimeouts, newTimeoutCount } = getNextPeriodInfo(cur);
    const periodMs = cur.defaultPeriodTimeMs != null ? cur.defaultPeriodTimeMs : 600000;
    const fullScMs = cur.fullShotClockMs != null ? cur.fullShotClockMs : 24000;

    const leftPatch = { fouls: 0 };
    const rightPatch = { fouls: 0 };
    if (shouldResetTimeouts) {
      leftPatch.timeouts = newTimeoutCount;
      rightPatch.timeouts = newTimeoutCount;
    }

    sendPatch({
      period: nextPeriod,
      isEndOfPeriod: false,
      isFinal: false,
      gameTimeMs: periodMs,
      clock: formatGameClock(periodMs),
      clockRunning: false,
      shotClockRunning: false,
      timeoutClockRunning: false,
      shotClockMs: fullScMs,
      shotClock: formatShotClock(fullScMs, cur.shotClockTenthsMode),
      leftTeam: leftPatch,
      rightTeam: rightPatch,
    });
    sendLogEvent(`Period Started: ${nextPeriod}`);
  };

  const handleSetPeriodManual = (newPeriod) => {
    if (!unlockPeriodControls) return;
    if (newPeriod === 'FINAL') {
      handleFinal();
      return;
    }
    sendPatch({
      period: newPeriod,
      isEndOfPeriod: false,
      isFinal: false,
    });
  };

  const toggleGameClock = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.isFinal) return;
    if (cur.gameTimeMs <= 0 && !cur.clockRunning) return;
    const newRunning = !cur.clockRunning;
    const newShotClockRunning = newRunning === false ? false : cur.shotClockRunning;
    sendPatch({
      clockRunning: newRunning,
      shotClockRunning: newShotClockRunning,
      ...(newRunning ? { isEndOfPeriod: false } : {}),
    });
  }, [gameStateRef, sendPatch]);

  const toggleShotClock = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.isFinal) return;
    if (cur.shotClockMs <= 0 && !cur.shotClockRunning) return;
    // Strict shot clock coupling: cannot start shot clock while game clock is stopped
    if (!cur.clockRunning && !cur.shotClockRunning) return;
    sendPatch({ shotClockRunning: !cur.shotClockRunning });
  }, [gameStateRef, sendPatch]);

  const toggleAllClocks = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.isFinal || cur.gameTimeMs <= 0) return;
    const bothRunning = cur.clockRunning && cur.shotClockRunning;
    const targetState = !bothRunning;
    sendPatch({
      clockRunning: targetState,
      shotClockRunning: targetState && cur.shotClockMs > 0 ? true : false,
      ...(targetState ? { isEndOfPeriod: false } : {}),
    });
  }, [gameStateRef, sendPatch]);

  const toggleTimeoutClock = () => {
    const cur = gameStateRef.current;
    if (cur.timeoutClockMs <= 0 && !cur.timeoutClockRunning) return;
    sendPatch({ timeoutClockRunning: !cur.timeoutClockRunning });
  };

  const resetShotClock = useCallback(
    (amountSec) => {
      const cur = gameStateRef.current;
      if (cur.isFinal) return;
      const fullScMs = cur.fullShotClockMs ?? 24000;
      let ms = amountSec < 0 ? -1 : Math.round(amountSec * 1000);
      if (ms === 0 && cur.gameTimeMs <= fullScMs) {
        ms = -1;
      }
      sendPatch({
        shotClockMs: ms,
        shotClock: formatShotClock(ms, cur.shotClockTenthsMode),
        // Keep shot clock running on live 24/14 resets; OFF stops it
        shotClockRunning: ms >= 0 ? cur.shotClockRunning : false,
      });
    },
    [gameStateRef, sendPatch],
  );

  const resetTimeoutClock = (amountSec) => {
    const ms = Math.max(0, Math.round(amountSec * 1000));
    sendPatch({
      timeoutClockMs: ms,
      timeoutClock: formatTimeoutClock(ms),
      timeoutClockRunning: false,
    });
  };

  const setGameClockMs = (ms) => {
    const clamped = Math.max(0, ms);
    sendPatch({
      gameTimeMs: clamped,
      clock: formatGameClock(clamped),
      ...(clamped > 0 ? { isEndOfPeriod: false } : {}),
      ...(clamped === 0 ? { clockRunning: false, shotClockRunning: false } : {}),
    });
  };

  const adjustGameClock = (deltaMs) => {
    const cur = gameStateRef.current;
    setGameClockMs(cur.gameTimeMs + deltaMs);
  };

  const setGameClockManual = (e) => {
    const ms = parseTimeInput(e.target.value);
    if (ms !== null && ms >= 0) {
      setGameClockMs(ms);
      e.target.value = '';
    }
  };

  const setShotClockManual = (e) => {
    const ms = parseTimeInput(e.target.value);
    if (ms !== null && ms >= 0) {
      const cur = gameStateRef.current;
      sendPatch({
        shotClockMs: ms,
        shotClock: formatShotClock(ms, cur.shotClockTenthsMode),
      });
      e.target.value = '';
    }
  };

  const setTimeoutClockManual = (e) => {
    const ms = parseTimeInput(e.target.value);
    if (ms !== null && ms >= 0) {
      sendPatch({
        timeoutClockMs: ms,
        timeoutClock: formatTimeoutClock(ms),
        timeoutClockRunning: false,
      });
      e.target.value = '';
    }
  };

  const handleShotClockTenthsModeChange = (mode) => {
    const cur = gameStateRef.current;
    sendPatch({
      shotClockTenthsMode: mode,
      shotClock: formatShotClock(cur.shotClockMs, mode),
    });
  };

  const handleLogoUpload = async (target, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await compressLogoFile(file, 256);
      if (target === 'leftTeam' || target === 'rightTeam') {
        sendPatch({ [target]: { logo: dataUrl } });
      } else if (target === 'mainLogo') {
        sendPatch({ mainLogo: dataUrl });
      }
    } catch (err) {
      console.error('Failed to process logo upload:', err);
    }
  };

  const handleLogoReset = (target) => {
    if (target === 'leftTeam' || target === 'rightTeam') {
      sendPatch({ [target]: { logo: null } });
    } else if (target === 'mainLogo') {
      sendPatch({ mainLogo: null });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes('.')) {
      const [team, field] = name.split('.');
      sendPatch({ [team]: { [field]: value } });
    } else {
      sendPatch({ [name]: value });
    }
  };

  // Operator keyboard shortcuts (disabled while typing in fields or when a modal is open)
  useEffect(() => {
    if (!shortcutsEnabled) return undefined;

    const handleKeyDown = (e) => {
      if (showSettings || showEndConfirm) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(document.activeElement)) return;

      const cur = gameStateRef.current;
      const fullSec = (cur.fullShotClockMs ?? 24000) / 1000;
      const shortSec = (cur.shortShotClockMs ?? 14000) / 1000;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleAllClocks();
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        toggleGameClock();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        toggleShotClock();
      } else if (e.key === 'r' || e.key === 'R' || e.key === '4') {
        e.preventDefault();
        resetShotClock(fullSec);
      } else if (e.key === '1') {
        e.preventDefault();
        resetShotClock(shortSec);
      } else if (e.key === '0' || e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        resetShotClock(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    shortcutsEnabled,
    showSettings,
    showEndConfirm,
    gameStateRef,
    toggleAllClocks,
    toggleGameClock,
    toggleShotClock,
    resetShotClock,
  ]);

  const portSuffix = window.location.port ? `:${window.location.port}` : '';
  const networkCpUrl = `http://${localIp}${portSuffix}/`;
  const resolvedNetworkOverlayUrl = networkOverlayUrl || `http://${localIp}${portSuffix}/?overlay=true`;

  const shotClockStatusClass =
    gameState.shotClockMs < 0
      ? 'is-off'
      : gameState.shotClockMs === 0
        ? 'is-zero'
        : gameState.shotClockMs <= 5000
          ? 'is-warning'
          : '';

  const bonusThreshold = Math.max(1, gameState.bonusFoulThreshold ?? 4);
  const leftInBonus = (gameState.rightTeam.fouls ?? 0) >= bonusThreshold;
  const rightInBonus = (gameState.leftTeam.fouls ?? 0) >= bonusThreshold;

  const fullSec = Math.round((gameState.fullShotClockMs ?? 24000) / 1000);
  const shortSec = Math.round((gameState.shortShotClockMs ?? 14000) / 1000);

  const isFinalLocked = Boolean(gameState.isFinal);
  const lockedCardClass = isFinalLocked ? 'is-final-locked' : '';

  return (
    <div className="cp" ref={cpRef}>
      {/* Unified Studio Bar */}
      <header className="cp-header" ref={headerRef}>
        <div className="cp-header-inner">
          <div className="cp-header-left">
            <div className="cp-header-brand">
              <img src={mainLogoAsset} alt="" className="cp-brand-logo" />
              <h1 className="cp-title">KGJL Scorebug</h1>
            </div>

            <nav className="cp-nav" aria-label="Broadcast views">
              <a
                href="?overlay=true"
                target="_blank"
                rel="noopener noreferrer"
                className="cp-nav-chip"
                title="Open 3840×2160 (4K) OBS Browser Source"
              >
                ↗ 4K Overlay
              </a>
              <a
                href="?scoreboard=true"
                target="_blank"
                rel="noopener noreferrer"
                className="cp-nav-chip"
              >
                ↗ TV Board
              </a>
              <a
                href="?stats=true"
                target="_blank"
                rel="noopener noreferrer"
                className="cp-nav-chip"
              >
                ↗ Stats
              </a>
              <a
                href={resolvedNetworkOverlayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cp-nav-chip cp-nav-chip-lan"
                title={`LAN Overlay (${localIp})`}
              >
                ↗ LAN ({localIp})
              </a>
              {onCopyObsUrl && (
                <button
                  type="button"
                  className={`cp-nav-chip cp-nav-copy ${copiedObsUrl ? 'is-copied' : ''}`}
                  onClick={onCopyObsUrl}
                >
                  {copiedObsUrl ? '✓ Copied OBS URL' : '⎘ Copy OBS URL'}
                </button>
              )}
            </nav>
          </div>

          <div className="cp-header-actions">
            <span
              className={`cp-status-pill is-${connectionStatus}`}
              title={`Sync status: ${CONNECTION_LABELS[connectionStatus] || connectionStatus}`}
            >
              <span className="cp-status-dot" aria-hidden="true" />
              <span>{CONNECTION_LABELS[connectionStatus] || connectionStatus}</span>
            </span>
            <a
              href={networkCpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cp-network-link"
              title={`Open Control Panel on LAN (${networkCpUrl})`}
            >
              ↗ LAN CP
            </a>
            <button
              type="button"
              className={`cp-edit-mode-btn ${editMode ? 'active' : ''}`}
              aria-pressed={editMode}
              onClick={() => setEditMode((prev) => !prev)}
              title="Toggle direct editing of team names, scores, fouls, timeouts, and manual clocks"
            >
              {editMode ? '✎ Edit ON' : '✎ Edit OFF'}
            </button>
            <button
              type="button"
              className="cp-settings-btn"
              onClick={() => setShowSettings(true)}
            >
              ⚙ Settings
            </button>
          </div>
        </div>
      </header>

      {/* Finalized Lock Notice */}
      {isFinalLocked && (
        <div className="cp-final-wrap">
          <div className="cp-card cp-final-banner" role="status">
            <div className="cp-final-banner-text">
              <strong>{periodInfo.finalStr}</strong>
              <span>Live controls are locked while the game is finalized.</span>
            </div>
            {unlockPeriodControls ? (
              <button
                type="button"
                className="cp-btn cp-btn-accent"
                onClick={handleUndoFinal}
              >
                ↩ Undo Final / Resume
              </button>
            ) : (
              <span className="cp-final-hint">
                Enable &ldquo;Unlock Period Controls&rdquo; in Settings → Controls to resume.
              </span>
            )}
          </div>
        </div>
      )}

      <main className="cp-body">
        {/* Live Cropped Scorebug Preview (merges with sticky header on mobile) */}
        <article className="cp-card cp-area-preview" aria-label="Live Scorebug Preview">
          <ScoreboardPreview gameState={gameState} />
        </article>

        {/* Teams Row (Away | Possession/Swap | Home) */}
        <section className={`cp-teams cp-area-teams ${lockedCardClass}`} aria-label="Team Scores">
          {/* Left Team (Away) */}
          <article
            className="cp-card cp-team-card cp-team-away"
            style={{ '--team-accent': gameState.leftTeam.colorMain || '#2563eb' }}
          >
            <header className="cp-team-header-row">
              <div className="cp-team-id-group">
                <span className="cp-side-badge">AWAY</span>
                <input
                  type="text"
                  name="leftTeam.name"
                  aria-label="Away Team Name"
                  value={gameState.leftTeam.name}
                  onChange={handleChange}
                  disabled={!editMode || isFinalLocked}
                  className="cp-team-input"
                  maxLength={10}
                />
              </div>
              {leftInBonus && <span className="cp-bonus-pill">★ BONUS</span>}
            </header>

            <div className="cp-team-body">
              <div className="cp-score-hero">
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label="Away Team Score"
                  className="cp-score-input"
                  min="0"
                  value={gameState.leftTeam.score}
                  disabled={!editMode || isFinalLocked}
                  onChange={(e) => updateScoreDirectly('leftTeam', e.target.value)}
                />
                <div className="cp-score-btns">
                  <button
                    type="button"
                    className="cp-btn cp-btn-sub"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('leftTeam', -1)}
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    className="cp-btn"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('leftTeam', 1)}
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    className="cp-btn"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('leftTeam', 2)}
                  >
                    +2
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-accent"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('leftTeam', 3)}
                  >
                    +3
                  </button>
                </div>
              </div>

              {/* Compact Side-by-Side Timeouts & Fouls Telemetry Tiles */}
              <div className="cp-telemetry-pair">
                <div className="cp-tile">
                  <div className="cp-tile-top">
                    <span className="cp-tile-label">
                      <span className="cp-lbl-full">Timeouts</span>
                      <span className="cp-lbl-short" aria-hidden="true">TO</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Away Timeouts"
                      min="0"
                      max="9"
                      disabled={!editMode || isFinalLocked}
                      className="cp-mini-num"
                      value={gameState.leftTeam.timeouts ?? 2}
                      onChange={(e) => updateTimeoutsDirectly('leftTeam', e.target.value)}
                    />
                  </div>
                  <div className="cp-tile-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs cp-use-to-btn"
                      disabled={isFinalLocked || (gameState.leftTeam.timeouts ?? 0) <= 0}
                      onClick={() => handleUseTimeout('leftTeam')}
                    >
                      USE TO
                    </button>
                  </div>
                </div>

                <div className="cp-tile">
                  <div className="cp-tile-top">
                    <span className="cp-tile-label">Fouls</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Away Fouls"
                      min="0"
                      max="99"
                      disabled={!editMode || isFinalLocked}
                      className="cp-mini-num"
                      value={gameState.leftTeam.fouls ?? 0}
                      onChange={(e) => updateFoulsDirectly('leftTeam', e.target.value)}
                    />
                  </div>
                  <div className="cp-tile-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs cp-btn-sub"
                      disabled={isFinalLocked || (gameState.leftTeam.fouls ?? 0) <= 0}
                      onClick={() => updateFouls('leftTeam', -1)}
                      aria-label="Decrease Away Fouls"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs"
                      disabled={isFinalLocked}
                      onClick={() => updateFouls('leftTeam', 1)}
                      aria-label="Increase Away Fouls"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>

              {showColorOptions && (
                <div className="cp-colors-grid">
                  <ModernColorPicker
                    label="Primary (Main)"
                    color={gameState.leftTeam.colorMain}
                    onChange={handleChange}
                    name="leftTeam.colorMain"
                  />
                  <ModernColorPicker
                    label="Secondary (BG)"
                    color={gameState.leftTeam.colorSecondary}
                    onChange={handleChange}
                    name="leftTeam.colorSecondary"
                  />
                  <ModernColorPicker
                    label="Tertiary (Logo BG)"
                    color={gameState.leftTeam.colorTertiary}
                    onChange={handleChange}
                    name="leftTeam.colorTertiary"
                  />
                  <ModernColorPicker
                    label="Quaternary (Score)"
                    color={gameState.leftTeam.colorQuaternary}
                    onChange={handleChange}
                    name="leftTeam.colorQuaternary"
                  />
                </div>
              )}
            </div>
          </article>

          {/* Center Possession + Swap Rail */}
          <div className="cp-possession-center">
            <button
              type="button"
              className={`cp-poss-arrow cp-poss-arrow-left ${gameState.leftTeam.possession ? 'active' : ''}`}
              aria-pressed={Boolean(gameState.leftTeam.possession)}
              onClick={() => togglePossession('leftTeam')}
              disabled={isFinalLocked}
              title="Away Possession"
              aria-label="Set Away Possession"
            >
              <span aria-hidden="true">◀</span>
              <span className="cp-poss-side-txt">AWAY</span>
            </button>
            <span className="cp-poss-label">POSS</span>
            <button
              type="button"
              className={`cp-poss-arrow cp-poss-arrow-right ${gameState.rightTeam.possession ? 'active' : ''}`}
              aria-pressed={Boolean(gameState.rightTeam.possession)}
              onClick={() => togglePossession('rightTeam')}
              disabled={isFinalLocked}
              title="Home Possession"
              aria-label="Set Home Possession"
            >
              <span className="cp-poss-side-txt">HOME</span>
              <span aria-hidden="true">▶</span>
            </button>
            <button
              type="button"
              className="cp-swap-btn"
              onClick={swapTeams}
              disabled={isFinalLocked}
              title="Swap Away and Home Teams"
              aria-label="Swap Away and Home Teams"
            >
              ⇄
            </button>
          </div>

          {/* Right Team (Home) */}
          <article
            className="cp-card cp-team-card cp-team-home"
            style={{ '--team-accent': gameState.rightTeam.colorMain || '#dc2626' }}
          >
            <header className="cp-team-header-row">
              <div className="cp-team-id-group">
                <span className="cp-side-badge">HOME</span>
                <input
                  type="text"
                  name="rightTeam.name"
                  aria-label="Home Team Name"
                  value={gameState.rightTeam.name}
                  onChange={handleChange}
                  disabled={!editMode || isFinalLocked}
                  className="cp-team-input"
                  maxLength={10}
                />
              </div>
              {rightInBonus && <span className="cp-bonus-pill">★ BONUS</span>}
            </header>

            <div className="cp-team-body">
              <div className="cp-score-hero">
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label="Home Team Score"
                  className="cp-score-input"
                  min="0"
                  value={gameState.rightTeam.score}
                  disabled={!editMode || isFinalLocked}
                  onChange={(e) => updateScoreDirectly('rightTeam', e.target.value)}
                />
                <div className="cp-score-btns">
                  <button
                    type="button"
                    className="cp-btn cp-btn-sub"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('rightTeam', -1)}
                  >
                    −1
                  </button>
                  <button
                    type="button"
                    className="cp-btn"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('rightTeam', 1)}
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    className="cp-btn"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('rightTeam', 2)}
                  >
                    +2
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-accent"
                    disabled={isFinalLocked}
                    onClick={() => updateScore('rightTeam', 3)}
                  >
                    +3
                  </button>
                </div>
              </div>

              {/* Compact Side-by-Side Timeouts & Fouls Telemetry Tiles */}
              <div className="cp-telemetry-pair">
                <div className="cp-tile">
                  <div className="cp-tile-top">
                    <span className="cp-tile-label">
                      <span className="cp-lbl-full">Timeouts</span>
                      <span className="cp-lbl-short" aria-hidden="true">TO</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Home Timeouts"
                      min="0"
                      max="9"
                      disabled={!editMode || isFinalLocked}
                      className="cp-mini-num"
                      value={gameState.rightTeam.timeouts ?? 2}
                      onChange={(e) => updateTimeoutsDirectly('rightTeam', e.target.value)}
                    />
                  </div>
                  <div className="cp-tile-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs cp-use-to-btn"
                      disabled={isFinalLocked || (gameState.rightTeam.timeouts ?? 0) <= 0}
                      onClick={() => handleUseTimeout('rightTeam')}
                    >
                      USE TO
                    </button>
                  </div>
                </div>

                <div className="cp-tile">
                  <div className="cp-tile-top">
                    <span className="cp-tile-label">Fouls</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Home Fouls"
                      min="0"
                      max="99"
                      disabled={!editMode || isFinalLocked}
                      className="cp-mini-num"
                      value={gameState.rightTeam.fouls ?? 0}
                      onChange={(e) => updateFoulsDirectly('rightTeam', e.target.value)}
                    />
                  </div>
                  <div className="cp-tile-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs cp-btn-sub"
                      disabled={isFinalLocked || (gameState.rightTeam.fouls ?? 0) <= 0}
                      onClick={() => updateFouls('rightTeam', -1)}
                      aria-label="Decrease Home Fouls"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-xs"
                      disabled={isFinalLocked}
                      onClick={() => updateFouls('rightTeam', 1)}
                      aria-label="Increase Home Fouls"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>

              {showColorOptions && (
                <div className="cp-colors-grid">
                  <ModernColorPicker
                    label="Primary (Main)"
                    color={gameState.rightTeam.colorMain}
                    onChange={handleChange}
                    name="rightTeam.colorMain"
                  />
                  <ModernColorPicker
                    label="Secondary (BG)"
                    color={gameState.rightTeam.colorSecondary}
                    onChange={handleChange}
                    name="rightTeam.colorSecondary"
                  />
                  <ModernColorPicker
                    label="Tertiary (Logo BG)"
                    color={gameState.rightTeam.colorTertiary}
                    onChange={handleChange}
                    name="rightTeam.colorTertiary"
                  />
                  <ModernColorPicker
                    label="Quaternary (Score)"
                    color={gameState.rightTeam.colorQuaternary}
                    onChange={handleChange}
                    name="rightTeam.colorQuaternary"
                  />
                </div>
              )}
            </div>
          </article>
        </section>

        {/* Right Column on Desktop / Immediate Stack on Mobile: Game Clock + Shot Clock + Timeout */}
        <div className={`cp-clocks-stack cp-area-clocks ${lockedCardClass}`}>
          {/* Dedicated Game Clock & Period Card */}
          <article className="cp-card cp-game-clock-card">
            <div className="cp-clock-top">
              <div className="cp-clock-left">
                <div className="cp-clock-label-row">
                  <span className="cp-card-label">Game Clock</span>
                  {!periodInfo.hidePeriod && (
                    <span className="cp-period-pill cp-period-pill-inline">
                      {isFinalLocked ? periodInfo.finalStr : gameState.period}
                    </span>
                  )}
                </div>
                <div className={`cp-clock-time cp-dual-readout ${gameState.gameTimeMs <= 0 ? 'is-zero' : ''}`}>
                  <span>{formatGameClock(gameState.gameTimeMs)}</span>
                  <span className="cp-dual-exact">{formatGameClockCP(gameState.gameTimeMs)}</span>
                </div>
              </div>

              <div className="cp-clock-action-col">
                <button
                  type="button"
                  className={`cp-btn cp-btn-clock ${gameState.clockRunning ? 'cp-btn-stop' : 'cp-btn-start'}`}
                  onClick={toggleGameClock}
                  disabled={isFinalLocked}
                >
                  {gameState.clockRunning ? '⏸ STOP GC' : '▶ START GC'}
                </button>
                <button
                  type="button"
                  className={`cp-btn cp-btn-clock ${gameState.clockRunning && gameState.shotClockRunning ? 'cp-btn-stop' : 'cp-btn-accent'}`}
                  onClick={toggleAllClocks}
                  disabled={isFinalLocked}
                >
                  {gameState.clockRunning && gameState.shotClockRunning ? '⏸ STOP ALL' : '▶ START ALL'}
                </button>
              </div>
            </div>

            <div className="cp-clock-presets">
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => setGameClockMs(10 * 60 * 1000)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                10:00
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => setGameClockMs(12 * 60 * 1000)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                12:00
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => setGameClockMs(5 * 60 * 1000)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                5:00
              </button>
              <span className="cp-inline-sep" aria-hidden="true" />
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => adjustGameClock(-1000)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                −1s
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => adjustGameClock(1000)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                +1s
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => adjustGameClock(-100)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                −.1
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs"
                onClick={() => adjustGameClock(100)}
                disabled={gameState.clockRunning || isFinalLocked}
              >
                +.1
              </button>
            </div>

            <div className="cp-clock-controls">
              <div className="cp-control-group cp-period-group">
                <div className="cp-card-label cp-period-label-row">
                  <span>Period</span>
                  {unlockPeriodControls ? (
                    <span className="cp-unlock-badge">Unlocked</span>
                  ) : (
                    gameState.gameTimeMs > 0 &&
                    !gameState.isEndOfPeriod &&
                    !isFinalLocked && (
                      <span className="cp-lock-hint">At 0:00 (or unlock)</span>
                    )
                  )}
                </div>

                <div className="cp-period-row">
                  {unlockPeriodControls ? (
                    <>
                      <input
                        type="text"
                        name="period"
                        aria-label="Period"
                        value={gameState.period}
                        onChange={handleChange}
                        className="cp-input cp-period-input"
                      />
                      <button
                        type="button"
                        className="cp-btn cp-btn-xs cp-period-next-btn"
                        onClick={handleNextPeriod}
                        title="Start Next Period (resets clock & fouls)"
                      >
                        +
                      </button>
                      <button type="button" className="cp-btn cp-btn-xs" onClick={() => handleSetPeriodManual('1ST')}>1st</button>
                      <button type="button" className="cp-btn cp-btn-xs" onClick={() => handleSetPeriodManual('2ND')}>2nd</button>
                      <button type="button" className="cp-btn cp-btn-xs" onClick={() => handleSetPeriodManual('3RD')}>3rd</button>
                      <button type="button" className="cp-btn cp-btn-xs" onClick={() => handleSetPeriodManual('4TH')}>4th</button>
                      <button type="button" className="cp-btn cp-btn-xs" onClick={() => handleSetPeriodManual('OT')}>OT</button>
                      <button type="button" className="cp-btn cp-btn-xs cp-btn-amber" onClick={handleEndOfPeriod}>End</button>
                      <button type="button" className="cp-btn cp-btn-xs cp-btn-final" onClick={() => handleSetPeriodManual('FINAL')}>Final</button>
                    </>
                  ) : (
                    <>
                      {!periodInfo.hidePeriod && (
                        <span className="cp-period-pill">
                          {isFinalLocked ? periodInfo.finalStr : gameState.period}
                        </span>
                      )}
                      {(!gameState.isEndOfPeriod || periodInfo.isFinalScenario) &&
                        !isFinalLocked &&
                        gameState.gameTimeMs === 0 && (
                          <button
                            type="button"
                            className="cp-btn cp-btn-xs cp-btn-amber"
                            onClick={periodInfo.isFinalScenario ? handleFinal : handleEndOfPeriod}
                          >
                            {periodInfo.endButtonText}
                          </button>
                        )}
                      {gameState.isEndOfPeriod && !periodInfo.isFinalScenario && !isFinalLocked && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-xs cp-btn-accent"
                          onClick={handleNextPeriod}
                        >
                          Start Next Period
                        </button>
                      )}
                      {!periodInfo.hidePeriod &&
                        !gameState.isEndOfPeriod &&
                        !isFinalLocked &&
                        gameState.gameTimeMs > 0 && (
                          <button type="button" className="cp-btn cp-btn-xs" disabled>
                            Next Period
                          </button>
                        )}
                    </>
                  )}
                </div>
              </div>

              <div className="cp-control-group cp-set-clock-group">
                <div className="cp-card-label">Set Clock</div>
                <input
                  type="text"
                  aria-label="Set Game Clock"
                  className="cp-input cp-time-input"
                  placeholder={editMode ? '10:00 / 9.9' : 'Edit OFF'}
                  disabled={!editMode || isFinalLocked}
                  onBlur={setGameClockManual}
                  onKeyDown={(e) => e.key === 'Enter' && setGameClockManual(e)}
                />
              </div>
            </div>
          </article>

          {/* Dedicated Shot Clock Card */}
          <article className="cp-card cp-shot-clock-card">
            <div className="cp-shot-clock">
              <div className="cp-shot-left">
                <div className="cp-card-label">Shot Clock</div>
                <div className={`cp-shot-time cp-dual-readout ${shotClockStatusClass}`}>
                  {gameState.shotClockMs < 0 ? (
                    <span>OFF</span>
                  ) : (
                    <>
                      <span>
                        {formatShotClock(gameState.shotClockMs, gameState.shotClockTenthsMode)}
                      </span>
                      <span className="cp-dual-exact">{formatShotClockCP(gameState.shotClockMs)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="cp-shot-right">
                <button
                  type="button"
                  className={`cp-btn cp-btn-clock ${gameState.shotClockRunning ? 'cp-btn-stop' : 'cp-btn-orange'}`}
                  onClick={toggleShotClock}
                  disabled={
                    isFinalLocked || (!gameState.clockRunning && !gameState.shotClockRunning)
                  }
                  title={
                    !gameState.clockRunning && !gameState.shotClockRunning
                      ? 'Start Game Clock first (shot clock is locked to game clock)'
                      : undefined
                  }
                >
                  {gameState.shotClockRunning ? '⏸ STOP SC' : '▶ START SC'}
                </button>
                <div className="cp-shot-btns">
                  <input
                    type="text"
                    aria-label="Set Shot Clock"
                    className="cp-input cp-shot-manual-input"
                    placeholder="Set..."
                    disabled={!editMode || isFinalLocked}
                    onBlur={setShotClockManual}
                    onKeyDown={(e) => e.key === 'Enter' && setShotClockManual(e)}
                  />
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetShotClock(fullSec)}
                  >
                    {fullSec}
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetShotClock(shortSec)}
                  >
                    {shortSec}
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs cp-btn-sub"
                    disabled={isFinalLocked}
                    onClick={() => resetShotClock(-1)}
                  >
                    OFF
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* Compact Timeout / Interval Clock Card */}
          <article className="cp-card cp-timeout-card">
            <div className="cp-timeout-clock">
              <div className="cp-shot-left">
                <div className="cp-card-label">Timeout / Interval</div>
                <div
                  className={`cp-shot-time cp-timeout-readout ${gameState.timeoutClockMs <= 0 ? 'is-zero' : ''}`}
                >
                  {formatTimeoutClock(gameState.timeoutClockMs)}
                </div>
              </div>
              <div className="cp-shot-right">
                <button
                  type="button"
                  className={`cp-btn cp-btn-clock ${gameState.timeoutClockRunning ? 'cp-btn-stop' : 'cp-btn-purple'}`}
                  onClick={toggleTimeoutClock}
                  disabled={isFinalLocked}
                >
                  {gameState.timeoutClockRunning ? '⏸ STOP TO' : '▶ START TO'}
                </button>
                <div className="cp-shot-btns cp-timeout-presets">
                  <input
                    type="text"
                    aria-label="Set Timeout Clock"
                    className="cp-input cp-shot-manual-input"
                    placeholder="Set..."
                    disabled={isFinalLocked}
                    onBlur={setTimeoutClockManual}
                    onKeyDown={(e) => e.key === 'Enter' && setTimeoutClockManual(e)}
                  />
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetTimeoutClock(60)}
                  >
                    1:00
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetTimeoutClock(120)}
                  >
                    2:00
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetTimeoutClock(900)}
                  >
                    15:00
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn-xs"
                    disabled={isFinalLocked}
                    onClick={() => resetTimeoutClock(1200)}
                  >
                    20:00
                  </button>
                </div>
              </div>
            </div>

            <div className="cp-timeout-actions">
              <button
                type="button"
                className="cp-btn cp-btn-xs cp-btn-official-to"
                disabled={isFinalLocked}
                onClick={handleOfficialTimeout}
              >
                OFFICIAL TIMEOUT
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs cp-btn-broadcast-to"
                disabled={isFinalLocked}
                onClick={handleBroadcastTimeout}
              >
                BROADCAST TIMEOUT
              </button>
            </div>
          </article>
        </div>

        {/* Compact Game Session + Bottom Banner Row */}
        <div className="cp-area-meta">
          <article className="cp-card cp-game-settings-card">
            <div className="cp-meta-card-head">
              <span className="cp-card-label">Game Session</span>
              <span className={`cp-session-status ${isGameActive ? 'is-active' : ''}`}>
                {isGameActive ? '● Active' : '○ Standby'}
              </span>
            </div>
            <div className="cp-meta-inline-row">
              <input
                type="text"
                name="gameTitle"
                aria-label="Game Title"
                value={gameState.gameTitle || ''}
                onChange={handleChange}
                className="cp-input"
                placeholder="Game Title (e.g. SEMIFINALS)"
              />
              <button
                type="button"
                className={isGameActive ? 'cp-btn cp-btn-xs cp-btn-active-game' : 'cp-btn cp-btn-xs cp-btn-accent'}
                onClick={startGame}
                disabled={isGameActive}
              >
                {isGameActive ? '✓ Active' : 'Start Game'}
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-xs cp-btn-sub"
                onClick={() => setShowEndConfirm(true)}
                disabled={!isGameActive}
              >
                End
              </button>
            </div>
          </article>

          <article className={`cp-card cp-banner-card ${lockedCardClass}`}>
            <div className="cp-meta-card-head">
              <span className="cp-card-label">Bottom Banner Text</span>
            </div>
            <input
              type="text"
              name="banner"
              aria-label="Bottom Banner Text"
              value={gameState.banner}
              onChange={handleChange}
              disabled={isFinalLocked}
              className="cp-input"
              placeholder="Enter Banner Text"
            />
          </article>
        </div>
      </main>

      {/* Native <dialog> Modals */}
      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        gameState={gameState}
        onFieldChange={handleChange}
        onPatch={sendPatch}
        onSwapTeams={swapTeams}
        showColorOptions={showColorOptions}
        onToggleColorOptions={toggleColorOptions}
        unlockPeriodControls={unlockPeriodControls}
        onToggleUnlockPeriodControls={toggleUnlockPeriodControls}
        shortcutsEnabled={shortcutsEnabled}
        onToggleShortcutsEnabled={toggleShortcutsEnabled}
        onShotClockTenthsModeChange={handleShotClockTenthsModeChange}
        onLogoUpload={handleLogoUpload}
        onLogoReset={handleLogoReset}
      />

      <ConfirmDialog
        open={showEndConfirm}
        title="End Current Game?"
        message="This will save the game log to the Logs/ folder, clear the active game state, and reset scores and clocks back to defaults."
        confirmLabel="End & Reset Game"
        cancelLabel="Cancel"
        onConfirm={() => {
          setShowEndConfirm(false);
          resetGame();
        }}
        onCancel={() => setShowEndConfirm(false)}
      />
    </div>
  );
}
