import React from 'react';
import { CenterTickerPreview } from '../OutputMonitors';

/**
 * Memoized Center Bottom Ticker & Idle Banner Deck.
 * Highlights automatic full-width expansion (hides Timeouts & Fouls when live),
 * exact original condensed ticker typography, live countdown + Hold, and Save to Playlist.
 */
const BottomTickerDeck = React.memo(function BottomTickerDeck({
  gameState,
  awayName,
  homeName,
  awayColor,
  homeColor,
  isCenterTickerLive,
  tickerDraft,
  pvwTickerConfig,
  tickerPresets,
  countdownSec = null,
  onTriggerSweep,
  onPushCenterTicker,
  onUpdateTickerDraft,
  onApplyPreset,
  onHoldTimer,
  onSaveToPlaylist,
  onUpdateBanner,
  onToggleTimeoutsAndFouls,
}) {
  const showTimeoutsAndFouls = gameState.showTimeoutsAndFouls !== false;

  return (
    <div className="po-ticker-deck">
      {/* Live WYSIWYG Center Bottom Ticker Preview */}
      <div className={`po-pvw-box ${isCenterTickerLive ? 'is-live' : ''}`}>
        <div className="po-pvw-bar">
          <div className="po-pvw-id">
            <span className={`po-pvw-tag ${isCenterTickerLive ? 'is-pgm' : 'is-pvw'}`}>
              {isCenterTickerLive ? '● ON AIR · CENTER TICKER' : 'PVW · CENTER TICKER'}
            </span>
            <strong>Full-Width Broadcast Ticker</strong>
            <span className="po-pvw-desc">
              Auto-expands across full bar width &amp; hides Timeouts/Fouls while active
            </span>
          </div>
          <div className="po-pvw-actions">
            {countdownSec > 0 && (
              <button
                type="button"
                className="po-countdown-btn"
                onClick={onHoldTimer}
                title="Hold / Pin ticker on air (cancel auto-hide)"
              >
                {countdownSec}s · 📌 Hold
              </button>
            )}
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={onSaveToPlaylist}
              title="Save this Ticker cue to the Saved Playlist"
            >
              ★ Save Cue
            </button>
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={onTriggerSweep}
              title="Replay luminous gradient sweep animation (Shift+F7)"
            >
              ✦ Re-Sweep
            </button>
            {isCenterTickerLive && (
              <button
                type="button"
                className="po-btn po-btn-sm po-btn-primary"
                onClick={() => onPushCenterTicker(true)}
                title="Push edited text live and trigger sweep"
              >
                ↻ Update &amp; Sweep
              </button>
            )}
            <button
              type="button"
              className={`po-btn po-btn-sm ${isCenterTickerLive ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => onPushCenterTicker(!isCenterTickerLive)}
            >
              {isCenterTickerLive ? '■ RETURN TO BANNER' : '▶ TAKE TICKER ON AIR'}
            </button>
          </div>
        </div>
        <CenterTickerPreview
          gameState={gameState}
          tickerConfig={pvwTickerConfig}
          bannerText={gameState.banner}
        />
      </div>

      <div className="po-ticker-grid">
        {/* Live Stat / Alert Broadcast Ticker Controls */}
        <div className="po-ticker-card">
          <div className="po-ticker-card-head">
            <strong>Live Stat / Alert Center Ticker</strong>
            <span className={`po-tally-chip ${isCenterTickerLive ? 'is-live' : ''}`}>
              {isCenterTickerLive ? '● ON AIR' : 'IDLE (BANNER)'}
            </span>
          </div>

          <div className="po-routing-bar">
            <div className="po-route-group">
              <span className="po-route-label">BAR COLOR</span>
              <div className="po-pill-group" role="group" aria-label="Bottom ticker team color">
                {[
                  { id: 'away', label: awayName, dot: awayColor },
                  { id: 'home', label: homeName, dot: homeColor },
                  { id: 'neutral', label: 'Neutral Studio', dot: '#f0cb69' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={tickerDraft.theme === opt.id}
                    className={`po-pill-btn po-pill-dest ${tickerDraft.theme === opt.id ? 'is-active' : ''}`}
                    onClick={() => onUpdateTickerDraft({ theme: opt.id }, true)}
                  >
                    <i className="po-pill-dot" style={{ background: opt.dot }} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="po-route-group">
              <span className="po-route-label">SWEEP FX</span>
              <button
                type="button"
                aria-pressed={tickerDraft.gradientSweep}
                className={`po-pill-btn ${tickerDraft.gradientSweep ? 'is-active' : ''}`}
                onClick={() =>
                  onUpdateTickerDraft({ gradientSweep: !tickerDraft.gradientSweep }, true)
                }
              >
                {tickerDraft.gradientSweep ? '✦ Gradient Sweep ON' : 'Static Bar'}
              </button>
            </div>

            <div className="po-route-group">
              <span className="po-route-label">AUTO-HIDE</span>
              <select
                className="po-input po-input-compact"
                value={tickerDraft.autoHideSec}
                onChange={(e) =>
                  onUpdateTickerDraft({ autoHideSec: Number(e.target.value) }, false)
                }
              >
                <option value={0}>Manual</option>
                <option value={6}>6s</option>
                <option value={8}>8s</option>
                <option value={12}>12s</option>
                <option value={18}>18s</option>
                <option value={30}>30s</option>
              </select>
            </div>
          </div>

          <div className="po-grid-6">
            <label className="po-field po-span-2">
              <span>Lead Tag (Optional)</span>
              <input
                className="po-input"
                maxLength={24}
                placeholder="STAT ALERT (blank hides)"
                value={tickerDraft.label}
                onChange={(e) => onUpdateTickerDraft({ label: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onPushCenterTicker(true);
                }}
              />
            </label>
            <label className="po-field po-span-4">
              <span>Center Ticker Stat / Message (Press Enter to Push &amp; Sweep)</span>
              <input
                className="po-input"
                maxLength={140}
                placeholder="e.g. REYES 22 PTS ON 8-10 FG · 4-5 FROM 3PT"
                value={tickerDraft.text}
                onChange={(e) => onUpdateTickerDraft({ text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onPushCenterTicker(true);
                }}
              />
            </label>
          </div>

          <div className="po-field">
            <span>Quick Live-Game Presets</span>
            <div className="po-preset-list">
              {tickerPresets.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="po-preset-chip"
                  onClick={() => onApplyPreset(preset)}
                >
                  <span className="po-preset-tag">{preset.label}</span>
                  <span>{preset.text}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Static Idle Bottom Banner Text & Bottom Bar Telemetry Toggle */}
        <div className="po-ticker-card">
          <div className="po-ticker-card-head">
            <strong>Idle Bottom Banner &amp; Bar Mode</strong>
            <span className="po-tally-chip">DEFAULT BAR</span>
          </div>
          <p className="po-ticker-hint">
            Displayed whenever the Live Stat/Alert Ticker is off air. Uses the exact condensed
            bottom-bar typography shared with the active Center Ticker.
          </p>
          <label className="po-field">
            <span>Bottom Banner Text</span>
            <div className="po-banner-row">
              <input
                type="text"
                className="po-input"
                maxLength={200}
                placeholder="e.g. KGJL BASKETBALL LEAGUE"
                value={gameState.banner || ''}
                onChange={(e) => onUpdateBanner(e.target.value)}
              />
              <button
                type="button"
                className="po-btn po-btn-sm"
                disabled={!gameState.banner}
                onClick={() => onUpdateBanner('')}
              >
                Clear
              </button>
            </div>
          </label>
          <label className="po-checkbox-inline">
            <input
              type="checkbox"
              checked={showTimeoutsAndFouls}
              onChange={(e) => onToggleTimeoutsAndFouls(e.target.checked)}
            />
            <span>
              <strong>Show Timeouts &amp; Fouls when Idle</strong> (auto-hides whenever Live Ticker
              is active)
            </span>
          </label>
        </div>
      </div>
    </div>
  );
});

export default BottomTickerDeck;
