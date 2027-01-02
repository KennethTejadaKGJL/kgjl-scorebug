import React from 'react';
import { OVERLAY_OUTPUT_SLOTS, getFormatMeta } from '../../constants/lowerThirdFormats';
import { getOverlaySlotView } from '../../utils/displayCompare';

/**
 * Memoized Unified Overlay Routing Matrix (O1 / O2 / O3) + Scorebug Display Options.
 */
const OverlayRoutingDeck = React.memo(function OverlayRoutingDeck({
  gameState,
  cueFormat,
  copiedKey,
  onCopyUrl,
  onToggleScorebugOnSlot,
  onToggleSideSlabOnSlot,
  onPushStudioCueToSlot,
  onLoadSlotStandaloneIntoStudio,
  onTakeStandaloneOffAir,
  onClearSingleOutput,
  onOpenSideSlabTab,
  onPatchScorebugFlag,
}) {
  const bg = gameState.broadcastGraphics || {};
  const sideSlab = bg.sideSlab || {};
  const showTimeoutsAndFouls = gameState.showTimeoutsAndFouls !== false;
  const showTeamRecords = Boolean(gameState.showTeamRecords);
  const showPossessionArrows = gameState.showPossessionArrows !== false;

  return (
    <div className="po-routing-wrap">
      {/* Shared Scorebug Display Options */}
      <div className="po-routing-bar">
        <div className="po-route-group">
          <span className="po-route-label">SCOREBUG OPTIONS (ALL OUTPUTS)</span>
          <div className="po-pill-group po-pill-wrap">
            <button
              type="button"
              aria-pressed={showTimeoutsAndFouls}
              className={`po-pill-btn ${showTimeoutsAndFouls ? 'is-active' : ''}`}
              onClick={() => onPatchScorebugFlag({ showTimeoutsAndFouls: !showTimeoutsAndFouls })}
            >
              {showTimeoutsAndFouls ? '✓ Show Timeouts & Fouls' : '✕ Timeouts & Fouls Hidden'}
            </button>
            <button
              type="button"
              aria-pressed={showTeamRecords}
              className={`po-pill-btn ${showTeamRecords ? 'is-active' : ''}`}
              onClick={() => onPatchScorebugFlag({ showTeamRecords: !showTeamRecords })}
            >
              {showTeamRecords
                ? `✓ Team Records (${gameState.leftTeam?.record || '0-0'} / ${gameState.rightTeam?.record || '0-0'})`
                : 'Show Team Records'}
            </button>
            <button
              type="button"
              aria-pressed={showPossessionArrows}
              className={`po-pill-btn ${showPossessionArrows ? 'is-active' : ''}`}
              onClick={() => onPatchScorebugFlag({ showPossessionArrows: !showPossessionArrows })}
            >
              {showPossessionArrows ? '✓ Possession Arrows' : 'Possession Arrows Hidden'}
            </button>
          </div>
        </div>
      </div>

      <div className="po-routing-matrix">
        {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
          const slot = slotMeta.id;
          const view = getOverlaySlotView(bg, slot);
          const slt = view.standaloneLowerThird || {};
          const isSltLive = Boolean(slt.visible);
          const isSlabLive = Boolean(view.sideSlabVisible);
          const isBugLive = Boolean(view.scorebugVisible);
          const isAnyLive = isBugLive || isSltLive || isSlabLive;

          return (
            <div key={slot} className={`po-route-card ${isAnyLive ? 'is-live' : ''}`}>
              <div className="po-route-card-head">
                <div className="po-route-card-title">
                  <span className={`mv-tally-dot ${isAnyLive ? 'is-live' : ''}`} />
                  <strong>
                    {slotMeta.label} ({slotMeta.short})
                  </strong>
                  <span className="mv-route">{slotMeta.route}</span>
                </div>
                <div className="po-toolbar-actions">
                  <button
                    type="button"
                    className="po-btn po-btn-xs"
                    onClick={() => onCopyUrl(`route-${slot}`, slotMeta.route)}
                  >
                    {copiedKey === `route-${slot}` ? '✓ Copied' : '⎘ Copy URL'}
                  </button>
                  <a
                    href={slotMeta.route}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="po-btn po-btn-xs"
                  >
                    ↗ Open
                  </a>
                </div>
              </div>

              <div className="po-route-layer">
                <div className="po-route-layer-row">
                  <span className="po-route-layer-lbl">Scorebug Layer (+ Wings &amp; Ticker)</span>
                  <span className={`po-tally-chip ${isBugLive ? 'is-live' : ''}`}>
                    {isBugLive ? '● ON AIR' : 'OFF'}
                  </span>
                </div>
                <div className="po-route-actions">
                  <button
                    type="button"
                    className={`po-btn po-btn-sm ${isBugLive ? 'po-btn-danger' : 'po-btn-primary'}`}
                    onClick={() => onToggleScorebugOnSlot(slot)}
                  >
                    {isBugLive ? '■ Scorebug OUT' : '▶ Scorebug IN'}
                  </button>
                </div>
              </div>

              <div className="po-route-layer">
                <div className="po-route-layer-row">
                  <span className="po-route-layer-lbl">Broadcast Side Slab</span>
                  <span className={`po-tally-chip ${isSlabLive ? 'is-live' : ''}`}>
                    {isSlabLive ? '● ON AIR' : 'OFF'}
                  </span>
                </div>
                <span className="po-route-layer-val">
                  {sideSlab.titleImage
                    ? `Custom Artwork · ${(sideSlab.position || 'left').toUpperCase()}`
                    : `${sideSlab.titleLine1 || 'GAME NIGHT'} ${sideSlab.titleLine2 || ''} · ${(sideSlab.position || 'left').toUpperCase()}`}
                </span>
                <div className="po-route-actions">
                  <button
                    type="button"
                    className={`po-btn po-btn-xs ${isSlabLive ? 'po-btn-danger' : 'po-btn-primary'}`}
                    onClick={() => onToggleSideSlabOnSlot(slot)}
                  >
                    {isSlabLive ? '■ Side Slab OUT' : '▶ Side Slab IN'}
                  </button>
                  <button
                    type="button"
                    className="po-btn po-btn-xs"
                    onClick={onOpenSideSlabTab}
                  >
                    ✎ Edit Slab
                  </button>
                </div>
              </div>

              <div className="po-route-layer">
                <div className="po-route-layer-row">
                  <span className="po-route-layer-lbl">Standalone Lower-Third Layer</span>
                  <span className={`po-tally-chip ${isSltLive ? 'is-live' : ''}`}>
                    {isSltLive ? '● ON AIR' : 'STANDBY'}
                  </span>
                </div>
                <span className="po-route-layer-val">
                  {isSltLive
                    ? `${getFormatMeta(slt.format).label} · ${(slt.theme || 'away').toUpperCase()} (${(slt.position || 'center').toUpperCase()})`
                    : 'None active — ready for any of the 6 formats'}
                </span>
                <div className="po-route-actions">
                  <button
                    type="button"
                    className="po-btn po-btn-xs po-btn-primary"
                    onClick={() => onPushStudioCueToSlot(slot)}
                  >
                    ▶ Push Studio Cue ({getFormatMeta(cueFormat).shortLabel})
                  </button>
                  <button
                    type="button"
                    className="po-btn po-btn-xs"
                    onClick={() => onLoadSlotStandaloneIntoStudio(slot)}
                  >
                    ✎ Edit in Studio
                  </button>
                  {isSltLive && (
                    <button
                      type="button"
                      className="po-btn po-btn-xs po-btn-danger"
                      onClick={() => onTakeStandaloneOffAir(slot)}
                    >
                      ■ L3 OUT
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="po-btn po-btn-xs po-btn-danger po-btn-full"
                disabled={!isAnyLive}
                onClick={() => onClearSingleOutput(slot)}
              >
                ✕ Clear {slotMeta.route} (Transparent Standby)
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default OverlayRoutingDeck;
