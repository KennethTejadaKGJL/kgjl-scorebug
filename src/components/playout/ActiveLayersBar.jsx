import React from 'react';
import HotkeysPopover from './HotkeysPopover';

/**
 * Permanent Bottom Broadcast Status & Active On-Air Layers Dock.
 * Always visible at the bottom of the Playout Desk so firing/clearing graphics
 * never causes vertical layout shift (CLS).
 *
 * Left track: Live On-Air layer chips (countdowns, 1-click Hold, jump-to-editor,
 * instant × take-off) OR Standby status + quick Recall / Fire Next shortcuts when idle.
 * Right cluster: Quick Scorebug display toggles (TO & Fouls, Records), Hotkeys toggle
 * + cheat-sheet popover, and Reset Layout button when splitters are customized.
 */
const ActiveLayersBar = React.memo(function ActiveLayersBar({
  layers,
  isAnyScorebugVisible,
  lastFiredItem,
  upNextCue,
  showTimeoutsAndFouls,
  showTeamRecords,
  hotkeysEnabled,
  safeClearGuard,
  isLayoutModified,
  onFocusLayer,
  onTakeOffLayer,
  onHoldTimer,
  onRecallLast,
  onFireNextCue,
  onPatchScorebugFlag,
  onToggleHotkeys,
  onToggleSafeClearGuard,
  onResetLayout,
}) {
  const hasLayers = Array.isArray(layers) && layers.length > 0;

  return (
    <footer
      className={`po-bottom-dock ${hasLayers ? 'is-live' : 'is-standby'}`}
      aria-label="Broadcast On-Air Status and Quick Controls"
    >
      {/* Left / Main Track: Active On-Air Layers or Calm Standby Utilities */}
      <div className="po-dock-main">
        {hasLayers ? (
          <>
            <span className="po-strip-tag is-live">● ON AIR ({layers.length})</span>
            <div className="po-active-chips">
              {layers.map((layer) => {
                const hasTimer = layer.remainingSec !== null && layer.remainingSec > 0;
                const pct =
                  hasTimer && layer.totalSec > 0
                    ? Math.max(
                        0,
                        Math.min(100, Math.round((layer.remainingSec / layer.totalSec) * 100)),
                      )
                    : 0;
                return (
                  <div
                    key={layer.id}
                    className={`po-layer-chip is-${layer.accent || 'red'}`}
                  >
                    <button
                      type="button"
                      className="po-layer-chip-jump"
                      onClick={() => onFocusLayer(layer)}
                      title={`Jump to ${layer.label} editor`}
                    >
                      <span className="po-layer-dot" aria-hidden="true" />
                      <span className="po-layer-slot">{layer.slotTag}</span>
                      <span className="po-layer-name">{layer.label}</span>
                    </button>
                    {hasTimer && (
                      <>
                        <span className="po-countdown-pill" title="Auto-hide countdown">
                          {layer.remainingSec}s
                        </span>
                        <button
                          type="button"
                          className="po-layer-hold-btn"
                          onClick={() => onHoldTimer(layer.timerKey)}
                          title="Hold / Pin on air (cancel auto-hide timer)"
                          aria-label={`Hold ${layer.label} on air`}
                        >
                          📌
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="po-layer-off-btn"
                      onClick={() => onTakeOffLayer(layer)}
                      title={`Take ${layer.label} OFF air immediately`}
                      aria-label={`Take ${layer.label} off air`}
                    >
                      ×
                    </button>
                    {hasTimer && (
                      <span
                        className="po-layer-progress"
                        style={{ width: `${pct}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="po-dock-standby">
            <span className="po-strip-tag is-standby">○ STANDBY</span>
            <span className="po-dock-idle-text">
              {isAnyScorebugVisible
                ? 'Scorebug live · No graphic overlays active'
                : 'All graphic overlays clear'}
            </span>
            {upNextCue && (
              <button
                type="button"
                className="po-dock-quick-btn is-accent"
                onClick={onFireNextCue}
                title={`Fire UP NEXT playlist cue: ${upNextCue.name} (Alt+Space)`}
              >
                ▶ Next: <span className="po-dock-quick-lbl">{upNextCue.name}</span>
              </button>
            )}
            {lastFiredItem && (
              <button
                type="button"
                className="po-dock-quick-btn"
                onClick={() => onRecallLast(lastFiredItem)}
                title={`Recall last fired graphic: ${lastFiredItem.label || lastFiredItem.targetLabel}`}
              >
                ↺ Recall
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right Anchored Studio Utility Cluster */}
      <div className="po-dock-tools">
        <div className="po-dock-group" role="group" aria-label="Scorebug display options">
          <span className="po-mv-tool-lbl">SCOREBUG</span>
          <button
            type="button"
            aria-pressed={showTimeoutsAndFouls}
            className={`mv-mini-btn ${showTimeoutsAndFouls ? 'is-active' : ''}`}
            onClick={() => onPatchScorebugFlag({ showTimeoutsAndFouls: !showTimeoutsAndFouls })}
            title="Show or hide Timeouts & Fouls on the scorebug (auto-hides during live Bottom Ticker)"
          >
            {showTimeoutsAndFouls ? '✓ TO & Fouls' : '✕ TO & Fouls'}
          </button>
          <button
            type="button"
            aria-pressed={showTeamRecords}
            className={`mv-mini-btn ${showTeamRecords ? 'is-active' : ''}`}
            onClick={() => onPatchScorebugFlag({ showTeamRecords: !showTeamRecords })}
            title="Show or hide Away & Home team season records on the scorebug"
          >
            {showTeamRecords ? '✓ Records' : 'Records'}
          </button>
        </div>

        <span className="po-dock-sep" aria-hidden="true" />

        <div className="po-hk-split" role="group" aria-label="Broadcast keyboard hotkeys">
          <button
            type="button"
            aria-pressed={hotkeysEnabled}
            className={`mv-mini-btn ${hotkeysEnabled ? 'is-accent' : ''}`}
            onClick={() => onToggleHotkeys(!hotkeysEnabled)}
            title={
              hotkeysEnabled
                ? 'Keyboard Hotkeys ACTIVE (click to disable)'
                : 'Enable Broadcast Keyboard Hotkeys (F1–F8, Alt+Space)'
            }
          >
            ⌨ {hotkeysEnabled ? 'Hotkeys ON' : 'Hotkeys'}
          </button>
          <button
            type="button"
            className="mv-mini-btn po-hk-help-btn"
            popoverTarget="po-hotkeys-popover"
            aria-label="Open Hotkeys & Safeguards reference"
            title="Hotkeys Reference & Clear Safeguard Settings"
          >
            ?
          </button>
        </div>

        {isLayoutModified && (
          <>
            <span className="po-dock-sep" aria-hidden="true" />
            <button
              type="button"
              className="mv-mini-btn"
              onClick={onResetLayout}
              title="Reset all resizable panel sizes to default"
            >
              ↺ Layout
            </button>
          </>
        )}
      </div>

      <HotkeysPopover
        popoverId="po-hotkeys-popover"
        hotkeysEnabled={hotkeysEnabled}
        onToggleHotkeys={onToggleHotkeys}
        safeClearGuard={safeClearGuard}
        onToggleSafeClearGuard={onToggleSafeClearGuard}
      />
    </footer>
  );
});

export default ActiveLayersBar;
