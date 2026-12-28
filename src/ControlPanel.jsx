import React, { useState, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import './ControlPanel.css';
import { ScoreboardUI } from './Overlay';
import {
  formatGameClock,
  formatShotClock,
  formatGameClockCP,
  formatShotClockCP,
  parseTimeInput,
} from './utils/clock';
import { compressLogoFile } from './utils/image';
import { useScorebugSync } from './hooks/useScorebugSync';
import ModernColorPicker from './components/ColorPicker';
import SettingsModal from './components/SettingsModal';
import ConfirmDialog from './components/ConfirmDialog';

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

export default function ControlPanel({ localIp = window.location.hostname }) {
  const { gameState, gameStateRef, connectionStatus, sendPatch, startGame, resetGame } =
    useScorebugSync({ role: 'Control Panel' });

  const isGameActive = Boolean(gameState.isGameActive);

  const [showSettings, setShowSettings] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const [showColorOptions, setShowColorOptions] = useState(
    () => localStorage.getItem('showColorOptions') !== 'false',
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

  useEffect(() => {
    document.body.classList.add('control-panel-mode');
    return () => {
      document.body.classList.remove('control-panel-mode');
    };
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

  const swapTeams = () => {
    const cur = gameStateRef.current;
    sendPatch({
      leftTeam: { ...cur.rightTeam },
      rightTeam: { ...cur.leftTeam },
    });
  };

  const isPeriodLocked = !unlockPeriodControls && gameState.gameTimeMs > 0;
  const currentPeriodUpper = (gameState?.period?.toString() || '').toUpperCase();
  const isFinalDisabled =
    isPeriodLocked ||
    (!unlockPeriodControls && !currentPeriodUpper.includes('4TH') && !currentPeriodUpper.includes('OT'));

  const handleNextPeriod = () => {
    if (!unlockPeriodControls && gameStateRef.current.gameTimeMs > 0) return;

    const current = (gameStateRef.current?.period?.toString() || '').toUpperCase();
    let next = '1ST';

    if (current === '1ST') next = '2ND';
    else if (current === '2ND') next = '3RD';
    else if (current === '3RD') next = '4TH';
    else if (current === '4TH') next = 'OT';
    else if (current === 'OT') next = '2OT';
    else if (current.includes('OT')) {
      const match = current.match(/^(\d+)OT$/);
      if (match) {
        next = `${parseInt(match[1], 10) + 1}OT`;
      } else {
        next = 'OT';
      }
    } else {
      next = current;
    }

    sendPatch({ period: next });
  };

  const handleSetPeriod = (newPeriod) => {
    if (!unlockPeriodControls && gameStateRef.current.gameTimeMs > 0) return;

    if (newPeriod === 'FINAL') {
      const current = (gameStateRef.current?.period?.toString() || '').toUpperCase();
      if (!unlockPeriodControls && !current.includes('4TH') && !current.includes('OT')) return;
      sendPatch({ period: newPeriod, clockRunning: false, shotClockRunning: false });
      return;
    }

    sendPatch({ period: newPeriod });
  };

  const toggleGameClock = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.gameTimeMs <= 0 && !cur.clockRunning) return;
    const newRunning = !cur.clockRunning;
    const newShotClockRunning = newRunning === false ? false : cur.shotClockRunning;
    sendPatch({
      clockRunning: newRunning,
      shotClockRunning: newShotClockRunning,
    });
  }, [gameStateRef, sendPatch]);

  const toggleShotClock = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.shotClockMs <= 0 && !cur.shotClockRunning) return;
    sendPatch({ shotClockRunning: !cur.shotClockRunning });
  }, [gameStateRef, sendPatch]);

  const toggleAllClocks = useCallback(() => {
    const cur = gameStateRef.current;
    if (cur.gameTimeMs <= 0) return;
    const bothRunning = cur.clockRunning && cur.shotClockRunning;
    const targetState = !bothRunning;
    sendPatch({
      clockRunning: targetState,
      shotClockRunning: targetState && cur.shotClockMs > 0 ? true : false,
    });
  }, [gameStateRef, sendPatch]);

  const resetShotClock = useCallback(
    (amount) => {
      const cur = gameStateRef.current;
      let ms = amount < 0 ? -1 : amount * 1000;
      if (ms === 0 && cur.gameTimeMs <= 24000) {
        ms = -1;
      }
      sendPatch({
        shotClockMs: ms,
        shotClock: formatShotClock(ms, cur.shotClockTenthsMode),
        shotClockRunning: false,
      });
    },
    [gameStateRef, sendPatch],
  );

  const setGameClockMs = (ms) => {
    const clamped = Math.max(0, ms);
    sendPatch({
      gameTimeMs: clamped,
      clock: formatGameClock(clamped),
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
        resetShotClock(24);
      } else if (e.key === '1') {
        e.preventDefault();
        resetShotClock(14);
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
    toggleAllClocks,
    toggleGameClock,
    toggleShotClock,
    resetShotClock,
  ]);

  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        // The cropped scoreboard is exactly 682px wide on the 1080p canvas
        setPreviewScale(entry.contentRect.width / 682);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const portSuffix = window.location.port ? `:${window.location.port}` : '';
  const networkCpUrl = `http://${localIp}${portSuffix}/`;

  const shotClockStatusClass =
    gameState.shotClockMs < 0
      ? 'is-off'
      : gameState.shotClockMs === 0
        ? 'is-zero'
        : gameState.shotClockMs <= 5000
          ? 'is-warning'
          : '';

  return (
    <div className="cp">
      {/* Header */}
      <header className="cp-header">
        <div className="cp-header-inner">
          <div className="cp-header-brand">
            <h1 className="cp-title">SKBL Scorebug Control by kgjl</h1>
            <span className="cp-subtitle">Changes sync live to overlay</span>
          </div>
          <div className="cp-header-actions">
            <span
              className={`cp-status-pill is-${connectionStatus}`}
              title={`Sync status: ${CONNECTION_LABELS[connectionStatus] || connectionStatus}`}
            >
              <span className="cp-status-dot" />
              {CONNECTION_LABELS[connectionStatus] || connectionStatus}
            </span>
            <a
              href={networkCpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cp-network-link"
            >
              ↗ Network CP
            </a>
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

      <div className="cp-body">
        {/* Game Settings */}
        <div className="cp-card cp-game-settings-card">
          <div className="cp-game-title-field">
            <div className="cp-card-label">Game Title</div>
            <input
              type="text"
              name="gameTitle"
              value={gameState.gameTitle || ''}
              onChange={handleChange}
              className="cp-input"
              placeholder="e.g. SEMIFINALS"
            />
          </div>
          <div className="cp-game-session-btns">
            <button
              type="button"
              className={isGameActive ? 'cp-btn cp-btn-active-game' : 'cp-btn cp-btn-accent'}
              onClick={startGame}
              disabled={isGameActive}
            >
              {isGameActive ? '✓ Game Active' : 'Start Game'}
            </button>
            <button
              type="button"
              className="cp-btn cp-btn-sub"
              onClick={() => setShowEndConfirm(true)}
              disabled={!isGameActive}
            >
              End Game
            </button>
          </div>
        </div>

        {/* Scoreboard Preview (Cropped) */}
        <div ref={previewRef} className="cp-preview-shell">
          <div
            className="cp-preview-stage"
            style={{ transform: `scale(${previewScale})` }}
          >
            <div className="cp-preview-canvas">
              <ScoreboardUI gameState={gameState} />
            </div>
          </div>
        </div>

        {/* Teams Row */}
        <div className="cp-teams">
          {/* Left Team (Away) */}
          <div className="cp-card cp-team-card">
            <div className="cp-card-label">Away</div>
            <input
              type="text"
              name="leftTeam.name"
              aria-label="Away Team Name"
              value={gameState.leftTeam.name}
              onChange={handleChange}
              className="cp-input cp-team-input"
              maxLength={10}
            />
            <input
              type="number"
              aria-label="Away Team Score"
              className="cp-score-input"
              min="0"
              value={gameState.leftTeam.score}
              onChange={(e) => updateScoreDirectly('leftTeam', e.target.value)}
            />
            <div className="cp-score-btns">
              <button type="button" className="cp-btn cp-btn-sub" onClick={() => updateScore('leftTeam', -1)}>−1</button>
              <button type="button" className="cp-btn" onClick={() => updateScore('leftTeam', 1)}>+1</button>
              <button type="button" className="cp-btn" onClick={() => updateScore('leftTeam', 2)}>+2</button>
              <button type="button" className="cp-btn cp-btn-accent" onClick={() => updateScore('leftTeam', 3)}>+3</button>
            </div>
            {showColorOptions && (
              <div className="cp-colors-grid">
                <ModernColorPicker label="Primary (Main Color)" color={gameState.leftTeam.colorMain} onChange={handleChange} name="leftTeam.colorMain" />
                <ModernColorPicker label="Secondary (BG Color)" color={gameState.leftTeam.colorSecondary} onChange={handleChange} name="leftTeam.colorSecondary" />
                <ModernColorPicker label="Tertiary (Logo BG)" color={gameState.leftTeam.colorTertiary} onChange={handleChange} name="leftTeam.colorTertiary" />
                <ModernColorPicker label="Quaternary (Score Color)" color={gameState.leftTeam.colorQuaternary} onChange={handleChange} name="leftTeam.colorQuaternary" />
              </div>
            )}
          </div>

          {/* Center Divider + Swap */}
          <div className="cp-vs-col">
            <div className="cp-vs">VS</div>
            <button
              type="button"
              className="cp-swap-btn"
              onClick={swapTeams}
              title="Swap Away and Home Teams"
              aria-label="Swap Away and Home Teams"
            >
              ⇄
            </button>
          </div>

          {/* Right Team (Home) */}
          <div className="cp-card cp-team-card">
            <div className="cp-card-label">Home</div>
            <input
              type="text"
              name="rightTeam.name"
              aria-label="Home Team Name"
              value={gameState.rightTeam.name}
              onChange={handleChange}
              className="cp-input cp-team-input"
              maxLength={10}
            />
            <input
              type="number"
              aria-label="Home Team Score"
              className="cp-score-input"
              min="0"
              value={gameState.rightTeam.score}
              onChange={(e) => updateScoreDirectly('rightTeam', e.target.value)}
            />
            <div className="cp-score-btns">
              <button type="button" className="cp-btn cp-btn-sub" onClick={() => updateScore('rightTeam', -1)}>−1</button>
              <button type="button" className="cp-btn" onClick={() => updateScore('rightTeam', 1)}>+1</button>
              <button type="button" className="cp-btn" onClick={() => updateScore('rightTeam', 2)}>+2</button>
              <button type="button" className="cp-btn cp-btn-accent" onClick={() => updateScore('rightTeam', 3)}>+3</button>
            </div>
            {showColorOptions && (
              <div className="cp-colors-grid">
                <ModernColorPicker label="Primary (Main Color)" color={gameState.rightTeam.colorMain} onChange={handleChange} name="rightTeam.colorMain" />
                <ModernColorPicker label="Secondary (BG Color)" color={gameState.rightTeam.colorSecondary} onChange={handleChange} name="rightTeam.colorSecondary" />
                <ModernColorPicker label="Tertiary (Logo BG)" color={gameState.rightTeam.colorTertiary} onChange={handleChange} name="rightTeam.colorTertiary" />
                <ModernColorPicker label="Quaternary (Score Color)" color={gameState.rightTeam.colorQuaternary} onChange={handleChange} name="rightTeam.colorQuaternary" />
              </div>
            )}
          </div>
        </div>

        {/* Clock Section */}
        <div className="cp-card cp-clock-card">
          <div className="cp-clock-top">
            <div className="cp-clock-left">
              <div className="cp-card-label">Game Clock</div>
              <div className={`cp-clock-time ${gameState.gameTimeMs <= 0 ? 'is-zero' : ''}`}>
                {formatGameClockCP(gameState.gameTimeMs)}
              </div>
              <div className="cp-clock-presets">
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => setGameClockMs(10 * 60 * 1000)} disabled={gameState.clockRunning}>10:00</button>
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => setGameClockMs(12 * 60 * 1000)} disabled={gameState.clockRunning}>12:00</button>
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => setGameClockMs(5 * 60 * 1000)} disabled={gameState.clockRunning}>5:00</button>
                <span className="cp-inline-sep" />
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => adjustGameClock(-1000)} disabled={gameState.clockRunning}>−1s</button>
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => adjustGameClock(1000)} disabled={gameState.clockRunning}>+1s</button>
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => adjustGameClock(-100)} disabled={gameState.clockRunning}>−.1</button>
                <button type="button" className="cp-btn cp-btn-xs" onClick={() => adjustGameClock(100)} disabled={gameState.clockRunning}>+.1</button>
              </div>
            </div>
            <div className="cp-clock-action-col">
              <button
                type="button"
                className={`cp-btn cp-btn-clock ${gameState.clockRunning ? 'cp-btn-stop' : 'cp-btn-start'}`}
                onClick={toggleGameClock}
              >
                {gameState.clockRunning ? '⏸ STOP GC' : '▶ START GC'}
              </button>
              <button
                type="button"
                className={`cp-btn cp-btn-clock ${gameState.clockRunning && gameState.shotClockRunning ? 'cp-btn-stop' : 'cp-btn-accent'}`}
                onClick={toggleAllClocks}
              >
                {gameState.clockRunning && gameState.shotClockRunning ? '⏸ STOP ALL' : '▶ START ALL'}
              </button>
            </div>
          </div>

          <div className="cp-clock-controls">
            <div className="cp-control-group cp-period-group">
              <div className="cp-card-label cp-period-label-row">
                <span>Period</span>
                {isPeriodLocked ? (
                  <span className="cp-lock-hint">(Clock must be 0:00 — or unlock in Settings)</span>
                ) : (
                  unlockPeriodControls &&
                  gameState.gameTimeMs > 0 && (
                    <span className="cp-unlock-badge">Unlocked</span>
                  )
                )}
              </div>
              <div className="cp-period-row">
                <input
                  type="text"
                  name="period"
                  aria-label="Period"
                  value={gameState.period}
                  onChange={handleChange}
                  disabled={isPeriodLocked}
                  className="cp-input cp-period-input"
                />
                <button
                  type="button"
                  className="cp-btn cp-btn-sm cp-period-next-btn"
                  onClick={handleNextPeriod}
                  disabled={isPeriodLocked}
                  title="Next Period"
                >
                  +
                </button>
                <span className="cp-inline-sep" />
                <button type="button" className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('1ST')} disabled={isPeriodLocked}>1st</button>
                <button type="button" className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('2ND')} disabled={isPeriodLocked}>2nd</button>
                <button type="button" className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('3RD')} disabled={isPeriodLocked}>3rd</button>
                <button type="button" className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('4TH')} disabled={isPeriodLocked}>4th</button>
                <button type="button" className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('OT')} disabled={isPeriodLocked}>OT</button>
                <button
                  type="button"
                  className="cp-btn cp-btn-sm cp-btn-final"
                  onClick={() => handleSetPeriod('FINAL')}
                  disabled={isFinalDisabled}
                >
                  Final
                </button>
              </div>
            </div>
            <div className="cp-control-group cp-set-clock-group">
              <div className="cp-card-label">Set Game Clock</div>
              <div className="cp-time-btns">
                <input
                  type="text"
                  aria-label="Set Game Clock"
                  className="cp-input cp-time-input"
                  placeholder="e.g. 10:00 or 9.9"
                  onBlur={setGameClockManual}
                  onKeyDown={(e) => e.key === 'Enter' && setGameClockManual(e)}
                />
              </div>
            </div>
          </div>

          <div className="cp-divider" />

          <div className="cp-shot-clock">
            <div className="cp-shot-left">
              <div className="cp-card-label">Shot Clock</div>
              <div className={`cp-shot-time ${shotClockStatusClass}`}>
                {formatShotClockCP(gameState.shotClockMs)}
              </div>
            </div>
            <div className="cp-shot-right">
              <button
                type="button"
                className={`cp-btn cp-btn-clock ${gameState.shotClockRunning ? 'cp-btn-stop' : 'cp-btn-orange'}`}
                onClick={toggleShotClock}
              >
                {gameState.shotClockRunning ? '⏸ STOP SC' : '▶ START SC'}
              </button>
              <div className="cp-shot-btns">
                <input
                  type="text"
                  aria-label="Set Shot Clock"
                  className="cp-input cp-shot-manual-input"
                  placeholder="Set..."
                  onBlur={setShotClockManual}
                  onKeyDown={(e) => e.key === 'Enter' && setShotClockManual(e)}
                />
                <button type="button" className="cp-btn" onClick={() => resetShotClock(24)}>24</button>
                <button type="button" className="cp-btn" onClick={() => resetShotClock(14)}>14</button>
                <button type="button" className="cp-btn cp-btn-sub" onClick={() => resetShotClock(-1)}>OFF</button>
              </div>
            </div>
          </div>
        </div>

        {/* Banner Section */}
        <div className="cp-card cp-banner-card">
          <div className="cp-card-label">Bottom Banner Text</div>
          <input
            type="text"
            name="banner"
            aria-label="Bottom Banner Text"
            value={gameState.banner}
            onChange={handleChange}
            className="cp-input"
            placeholder="Enter Banner Text"
          />
        </div>
      </div>

      {/* Native <dialog> Modals */}
      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        gameState={gameState}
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
