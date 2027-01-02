import React, { useEffect, useState } from 'react';
import { formatGameClock, formatShotClock } from '../../utils/clock';
import mainLogoAsset from '../../assets/logo.webp';

/**
 * Memoized Master Playout Topbar.
 * Isolates live 10Hz clock/score telemetry from the rest of the inspector UI
 * and keeps crisp zero-truncation fit across 1366px–1440px+ viewports.
 */
const PlayoutTopbar = React.memo(function PlayoutTopbar({
  awayName,
  homeName,
  awayScore,
  homeScore,
  awayColor,
  homeColor,
  period,
  gameTimeMs,
  shotClockMs,
  shotClockTenthsMode,
  tallies,
  scorebugVisible,
  connectionStatus,
  safeClearGuard,
  anyGraphicsLive,
  rosterCount,
  onToggleO1Scorebug,
  onJumpTab,
  onOpenRoster,
  onOpenSettings,
  onClearAllGraphics,
}) {
  const [clearArmed, setClearArmed] = useState(false);

  useEffect(() => {
    if (!clearArmed) return undefined;
    const t = setTimeout(() => setClearArmed(false), 3200);
    return () => clearTimeout(t);
  }, [clearArmed]);

  const handleClearClick = (e) => {
    if (!anyGraphicsLive) return;
    if (!safeClearGuard || e.shiftKey || clearArmed) {
      setClearArmed(false);
      onClearAllGraphics();
    } else {
      setClearArmed(true);
    }
  };

  return (
    <header className="po-topbar">
      <div className="po-brand">
        <img src={mainLogoAsset} alt="KGJL Logo" className="po-logo" />
        <div className="po-brand-text">
          <h1 className="po-title">KGJL PLAYOUT</h1>
          <span className="po-subtitle">BROADCAST GRAPHICS &amp; MULTIVIEWER</span>
        </div>
        <div className="po-telemetry-strip" aria-label="Live game status">
          <span className="po-tel-team">
            <i style={{ background: awayColor }} />
            <span className="po-tel-name">{awayName}</span>
            <strong>{awayScore}</strong>
          </span>
          <span className="po-tel-sep">—</span>
          <span className="po-tel-team">
            <strong>{homeScore}</strong>
            <span className="po-tel-name">{homeName}</span>
            <i style={{ background: homeColor }} />
          </span>
          <span className="po-tel-clock">
            {period} · {formatGameClock(gameTimeMs)}
            {shotClockMs >= 0 ? ` · ${formatShotClock(shotClockMs, shotClockTenthsMode)}` : ''}
          </span>
        </div>
      </div>

      {/* Interactive Live Broadcast Tally Lamp Rack */}
      <div className="po-tally-rack" role="group" aria-label="Live channel tallies">
        <button
          type="button"
          className={`po-lamp ${tallies.isMainSuperseded ? 'is-amber' : tallies.isMainActive ? 'is-live' : ''}`}
          title="PGM 1 (/MainOverlay) — click for Routing Matrix"
          onClick={() => onJumpTab('routing')}
        >
          O1
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.isOv2Active ? 'is-live' : ''}`}
          title="PGM 2 (/Overlay2) — click for Routing Matrix"
          onClick={() => onJumpTab('routing')}
        >
          O2
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.isOv3Active ? 'is-live' : ''}`}
          title="PGM 3 (/Overlay3) — click for Routing Matrix"
          onClick={() => onJumpTab('routing')}
        >
          O3
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.leftWing ? 'is-live' : ''}`}
          title="Away Wing — click for Dual Wings Deck"
          onClick={() => onJumpTab('wings')}
        >
          L-W
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.rightWing ? 'is-live' : ''}`}
          title="Home Wing — click for Dual Wings Deck"
          onClick={() => onJumpTab('wings')}
        >
          R-W
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.sideSlab ? 'is-live' : ''}`}
          title="Broadcast Side Slab — click for Side Slab Studio"
          onClick={() => onJumpTab('sideslab')}
        >
          SLAB
        </button>
        <button
          type="button"
          className={`po-lamp ${tallies.centerTicker ? 'is-live' : ''}`}
          title="Center Bottom Ticker — click for Ticker Deck"
          onClick={() => onJumpTab('ticker')}
        >
          TKR
        </button>
      </div>

      <div className="po-topbar-right">
        <button
          type="button"
          className={`po-btn po-btn-master ${scorebugVisible ? 'is-on' : 'is-off'}`}
          onClick={onToggleO1Scorebug}
          title="Toggle O1 Main Scorebug IN / OUT (F1)"
        >
          <span className="po-led" />
          <span className="po-master-lbl">{scorebugVisible ? 'O1 BUG ON' : 'O1 BUG OFF'}</span>
        </button>

        <span
          className={`po-conn-pill is-${connectionStatus}`}
          title={`WebSocket Sync: ${connectionStatus}`}
        >
          {connectionStatus === 'connected' ? '●' : '○'}
          <span className="po-conn-lbl">
            {connectionStatus === 'connected' ? 'SYNC' : connectionStatus}
          </span>
        </span>

        <button
          type="button"
          className="po-btn po-btn-sm"
          onClick={onOpenRoster}
          title="Manage Away & Home Quick Team Rosters"
        >
          👥 <span className="po-btn-lbl">Roster{rosterCount > 0 ? ` (${rosterCount})` : ''}</span>
        </button>

        <button
          type="button"
          className="po-btn po-btn-sm"
          onClick={onOpenSettings}
          title="Open Broadcast, Team, Clock & Appearance Settings"
        >
          ⚙ <span className="po-btn-lbl">Settings</span>
        </button>

        <a href="/" className="po-btn po-btn-sm" title="Return to Scorekeeper Control Panel">
          ← <span className="po-btn-lbl">CP</span>
        </a>

        <button
          type="button"
          className={`po-btn po-btn-sm po-btn-panic ${clearArmed ? 'is-armed' : ''}`}
          onClick={handleClearClick}
          disabled={!anyGraphicsLive}
          title={
            safeClearGuard
              ? 'Click twice (or Shift+Click) to take ALL broadcast graphics off air'
              : 'Take ALL broadcast graphics off air immediately (Shift+Esc)'
          }
        >
          {clearArmed ? '⚠ CONFIRM?' : '✕ CLEAR'}
        </button>
      </div>
    </header>
  );
});

export default PlayoutTopbar;
