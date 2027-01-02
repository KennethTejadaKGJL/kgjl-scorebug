import React from 'react';
import { OVERLAY_OUTPUT_SLOTS } from '../../constants/lowerThirdFormats';
import { getOverlaySlotView } from '../../utils/displayCompare';
import {
  DEFAULT_PLAYOUT_LAYOUT,
  PLAYOUT_LAYOUT_BOUNDS,
  clampNumber,
} from '../../utils/playoutLayout';
import { OverlayOutputMonitor, TvOutputMonitor } from '../OutputMonitors';
import PanelSplitter from '../PanelSplitter';

const BACKDROP_OPTIONS = [
  { id: 'dark', label: 'Dark' },
  { id: 'checker', label: 'Alpha' },
  { id: 'arena', label: 'Arena' },
  { id: 'chroma', label: 'Chroma' },
];

const WALL_PRESETS = [
  { id: 'program', label: 'Program' },
  { id: '4up', label: '4-Up' },
  { id: 'quad', label: '2×2' },
  { id: 'single', label: 'Single' },
  { id: 'hidden', label: 'Hide' },
];

const ALL_MONITOR_SOURCES = [
  ...OVERLAY_OUTPUT_SLOTS.map((slot) => ({
    id: slot.id,
    short: slot.short,
    label: slot.label,
    route: slot.route,
    resolution: '4K',
    isAux: false,
  })),
  {
    id: 'tv',
    short: 'AUX',
    label: 'AUX',
    route: '/TVScoreboard',
    resolution: '1080p',
    isAux: true,
  },
];

/**
 * Memoized Multi-Viewer Wall + Studio Monitor Controls Bar.
 * Default 'Program' view features 1 large dynamic 16:9 Program Monitor capable of
 * switching to any output (O1 / O2 / O3 / AUX) paired with all 4 live 16:9 monitors
 * in a crisp 2×2 side rail. Also supports 4-Up, 2×2 Quad, Single, and Hide presets.
 */
const MultiViewerWall = React.memo(function MultiViewerWall({
  mvRef,
  gameState,
  layout,
  mvTotalWeight,
  prefs,
  monitorModes,
  copiedKey,
  activeTab,
  cueDestination,
  timersRemaining,
  onUpdatePrefs,
  onSetMonitorMode,
  onCopyUrl,
  onSelectMonitorSlot,
  onToggleScorebugOnSlot,
  onToggleSideAir,
  onPatchSlotSideSlab,
  onTakeStandaloneOffAir,
  onHoldTimer,
  onMvCardResizeStart,
  onMvCardResizeDelta,
  onMvCardKeyboardDelta,
  onStartProgramResize,
  onSetProgramSplit,
  onResizeEnd,
  onResetMvWeights,
  getOutputStatusText,
}) {
  const bg = gameState.broadcastGraphics || {};
  const leftLt = bg.leftLowerThird || {};
  const rightLt = bg.rightLowerThird || {};
  const activeProgramSlot = prefs.programSlot || 'main';
  const programSplit = layout.programSplit ?? DEFAULT_PLAYOUT_LAYOUT.programSplit;

  const isSourceLive = (sourceId) => {
    if (sourceId === 'tv') return true;
    const view = getOverlaySlotView(bg, sourceId);
    return Boolean(
      view.scorebugVisible || view.standaloneLowerThird?.visible || view.sideSlabVisible,
    );
  };

  const handleSelectProgramSource = (sourceId) => {
    if (activeProgramSlot !== sourceId) {
      onUpdatePrefs({ programSlot: sourceId });
    }
    if (sourceId !== 'tv') {
      onSelectMonitorSlot(sourceId);
    }
  };

  const renderOverlayFootControls = (slot) => {
    const view = getOverlaySlotView(bg, slot);
    const isPrimary = slot === 'main';
    const sltRem = timersRemaining?.[`standalone_${slot}`] ?? null;
    const lWingRem = isPrimary ? timersRemaining?.leftLowerThird ?? null : null;
    const rWingRem = isPrimary ? timersRemaining?.rightLowerThird ?? null : null;
    const tickerRem = isPrimary ? timersRemaining?.centerTicker ?? null : null;

    return (
      <div className="mv-foot-btns">
        {sltRem > 0 && (
          <button
            type="button"
            className="po-countdown-btn"
            onClick={() => onHoldTimer(`standalone_${slot}`)}
            title="Click to Hold / Pin lower-third on air"
          >
            {sltRem}s 📌
          </button>
        )}
        {tickerRem > 0 && (
          <button
            type="button"
            className="po-countdown-btn"
            onClick={() => onHoldTimer('centerTicker')}
            title="Click to Hold / Pin ticker on air"
          >
            TKR {tickerRem}s 📌
          </button>
        )}
        {isPrimary && leftLt.visible && (
          <button
            type="button"
            className="po-btn po-btn-xs po-btn-danger"
            onClick={() => onToggleSideAir('leftLowerThird', leftLt)}
          >
            L-W{lWingRem > 0 ? ` ${lWingRem}s` : ''} OUT
          </button>
        )}
        {isPrimary && rightLt.visible && (
          <button
            type="button"
            className="po-btn po-btn-xs po-btn-danger"
            onClick={() => onToggleSideAir('rightLowerThird', rightLt)}
          >
            R-W{rWingRem > 0 ? ` ${rWingRem}s` : ''} OUT
          </button>
        )}
        {view.sideSlabVisible && (
          <button
            type="button"
            className="po-btn po-btn-xs po-btn-danger"
            onClick={() => onPatchSlotSideSlab(slot, false)}
          >
            Slab OUT
          </button>
        )}
        {view.standaloneLowerThird?.visible && (
          <button
            type="button"
            className="po-btn po-btn-xs po-btn-danger"
            onClick={() => onTakeStandaloneOffAir(slot)}
          >
            L3 OUT
          </button>
        )}
        <button
          type="button"
          className={`po-btn po-btn-xs ${view.scorebugVisible ? 'po-btn-danger' : 'po-btn-primary'}`}
          onClick={() => onToggleScorebugOnSlot(slot)}
        >
          {view.scorebugVisible ? 'Bug OUT' : 'Bug IN'}
        </button>
      </div>
    );
  };

  /**
   * Large Dynamic Program Monitor (16:9 default) capable of switching between
   * O1 (/MainOverlay), O2 (/Overlay2), O3 (/Overlay3), and AUX (/TVScoreboard).
   */
  const renderDynamicProgramMonitor = (overrideFlex = null) => {
    const src =
      ALL_MONITOR_SOURCES.find((s) => s.id === activeProgramSlot) || ALL_MONITOR_SOURCES[0];
    const isAux = src.isAux;
    const isLive = isSourceLive(src.id);
    const mode = isAux ? 'full' : monitorModes[src.id] || 'full';

    return (
      <article
        className={`mv-card mv-program-hero ${isAux ? 'mv-card-aux' : isLive ? 'is-on-air' : ''}`}
        style={overrideFlex ? { flex: overrideFlex } : undefined}
        aria-label={`Program Monitor: ${src.label}`}
      >
        <div className="mv-bezel-top">
          <div className="mv-id">
            <span className={`mv-tally-dot ${isAux ? 'is-aux' : isLive ? 'is-live' : ''}`} />
            <span className={`mv-pgm-badge ${isAux ? 'is-aux' : isLive ? 'is-live' : ''}`}>
              PGM
            </span>
            <strong>{src.label}</strong>
            <span className="mv-route">
              {src.route} · {src.resolution}
            </span>
          </div>

          <div className="mv-bezel-tools" onClick={(e) => e.stopPropagation()}>
            {/* Dynamic Source Switcher (O1 | O2 | O3 | AUX) */}
            <div className="mv-seg mv-source-seg" role="group" aria-label="Program Monitor Source">
              {ALL_MONITOR_SOURCES.map((item) => {
                const selected = item.id === src.id;
                const itemLive = !item.isAux && isSourceLive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    className={`${selected ? 'is-active' : ''} ${itemLive ? 'has-live' : ''}`}
                    onClick={() => handleSelectProgramSource(item.id)}
                    title={`Switch Program Monitor to ${item.label} (${item.route})`}
                  >
                    {itemLive && <span className="mv-src-dot" aria-hidden="true" />}
                    {item.short}
                  </button>
                );
              })}
            </div>

            {!isAux && (
              <div className="mv-seg" role="group" aria-label="Program aspect view">
                <button
                  type="button"
                  aria-pressed={mode === 'full'}
                  className={mode === 'full' ? 'is-active' : ''}
                  onClick={() => onSetMonitorMode(src.id, 'full')}
                >
                  16:9
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'crop'}
                  className={mode === 'crop' ? 'is-active' : ''}
                  onClick={() => onSetMonitorMode(src.id, 'crop')}
                >
                  L3 Crop
                </button>
              </div>
            )}

            <button
              type="button"
              className="mv-mini-btn"
              onClick={() => onCopyUrl(src.id, src.route)}
              title={`Copy ${src.route} URL`}
            >
              {copiedKey === src.id ? '✓' : '⎘'}
            </button>
            <a
              href={src.route}
              target="_blank"
              rel="noopener noreferrer"
              className="mv-mini-btn"
              title={`Open ${src.route}`}
            >
              ↗
            </a>
          </div>
        </div>

        {isAux ? (
          <TvOutputMonitor gameState={gameState} safeGuides={prefs.safeGuides} paused={false} />
        ) : (
          <OverlayOutputMonitor
            gameState={gameState}
            outputSlot={src.id}
            cropMode={mode}
            showStandby
            safeGuides={prefs.safeGuides}
            paused={false}
          />
        )}

        <div className="mv-bezel-foot" onClick={(e) => e.stopPropagation()}>
          <span className="mv-status-txt">
            {isAux ? 'ARENA LED / HDMI DISPLAY' : getOutputStatusText(src.id)}
          </span>
          {isAux ? (
            <span className="mv-aux-pill">LIVE</span>
          ) : (
            renderOverlayFootControls(src.id)
          )}
        </div>
      </article>
    );
  };

  /**
   * Compact 16:9 Side Monitor Tile for all 4 outputs in the default 'Program' view.
   * Clicking any tile switches the Hero Program Monitor to that output.
   */
  const renderSideMonitorTile = (src) => {
    const isSelected = activeProgramSlot === src.id;
    const isAux = src.isAux;
    const isLive = isSourceLive(src.id);

    return (
      <article
        key={src.id}
        className={`mv-side-tile ${isSelected ? 'is-selected' : ''} ${!isAux && isLive ? 'is-on-air' : ''} ${isAux ? 'is-aux' : ''}`}
        onClick={() => handleSelectProgramSource(src.id)}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={`View ${src.label} (${src.route}) in Program Monitor`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSelectProgramSource(src.id);
          }
        }}
        title={`Click to switch Program Monitor to ${src.label} (${src.route})`}
      >
        <div className="mv-side-head">
          <div className="mv-id">
            <span className={`mv-tally-dot ${isAux ? 'is-aux' : isLive ? 'is-live' : ''}`} />
            <strong>{src.short}</strong>
            <span className="mv-side-route">{src.route}</span>
          </div>
          <div className="mv-side-badges">
            {isSelected && <span className="mv-side-pgm-tag">PGM</span>}
            {!isSelected && !isAux && isLive && <span className="mv-side-live-tag">LIVE</span>}
          </div>
        </div>

        {isAux ? (
          <TvOutputMonitor
            gameState={gameState}
            safeGuides={prefs.safeGuides}
            paused={prefs.lowCpuMode && !isSelected}
            compact
          />
        ) : (
          <OverlayOutputMonitor
            gameState={gameState}
            outputSlot={src.id}
            cropMode="full"
            showStandby
            safeGuides={prefs.safeGuides}
            paused={prefs.lowCpuMode && !isSelected}
            compact
          />
        )}
      </article>
    );
  };

  /**
   * Standard full-bezel monitor card used in 4-Up and 2×2 Quad views.
   */
  const renderPgmMonitor = (slotMeta, weightIdx, overrideFlex = null) => {
    const slot = slotMeta.id;
    const view = getOverlaySlotView(bg, slot);
    const isLive = Boolean(
      view.scorebugVisible || view.standaloneLowerThird?.visible || view.sideSlabVisible,
    );
    const isTargetedInStudio = activeTab === 'studio' && cueDestination === slot;
    const mode = monitorModes[slot] || 'full';
    const isPrimary = slot === 'main';

    return (
      <article
        key={slot}
        className={`mv-card ${isPrimary ? 'mv-card-hero' : ''} ${isLive ? 'is-on-air' : ''} ${isTargetedInStudio ? 'is-studio-target' : ''}`}
        style={
          overrideFlex !== null
            ? { flex: overrideFlex }
            : weightIdx !== null
              ? { flex: `${layout.mvWeights[weightIdx]} 1 0` }
              : undefined
        }
        onClick={() => handleSelectProgramSource(slot)}
        title={`Click to route Studio cue to ${slotMeta.route}`}
      >
        <div className="mv-bezel-top">
          <div className="mv-id">
            <span className={`mv-tally-dot ${isLive ? 'is-live' : ''}`} />
            <strong>{slotMeta.label}</strong>
            <span className="mv-route">{slotMeta.route} · 4K</span>
          </div>
          <div className="mv-bezel-tools" onClick={(e) => e.stopPropagation()}>
            <div className="mv-seg">
              <button
                type="button"
                aria-pressed={mode === 'full'}
                className={mode === 'full' ? 'is-active' : ''}
                onClick={() => onSetMonitorMode(slot, 'full')}
              >
                16:9
              </button>
              <button
                type="button"
                aria-pressed={mode === 'crop'}
                className={mode === 'crop' ? 'is-active' : ''}
                onClick={() => onSetMonitorMode(slot, 'crop')}
              >
                {isPrimary ? 'L3 Crop' : 'Crop'}
              </button>
            </div>
            <button
              type="button"
              className="mv-mini-btn"
              onClick={() => onCopyUrl(slot, slotMeta.route)}
              title={`Copy ${slotMeta.route} URL`}
            >
              {copiedKey === slot ? '✓' : '⎘'}
            </button>
            <a
              href={slotMeta.route}
              target="_blank"
              rel="noopener noreferrer"
              className="mv-mini-btn"
              title={`Open ${slotMeta.route}`}
            >
              ↗
            </a>
          </div>
        </div>
        <OverlayOutputMonitor
          gameState={gameState}
          outputSlot={slot}
          cropMode={mode}
          showStandby={!isPrimary}
          safeGuides={prefs.safeGuides}
          paused={prefs.lowCpuMode && !isPrimary}
        />
        <div className="mv-bezel-foot" onClick={(e) => e.stopPropagation()}>
          <span className="mv-status-txt">{getOutputStatusText(slot)}</span>
          {renderOverlayFootControls(slot)}
        </div>
      </article>
    );
  };

  const renderAuxCard = (weightIdx = null) => (
    <article
      key="tv"
      className="mv-card mv-card-aux"
      style={weightIdx !== null ? { flex: `${layout.mvWeights[weightIdx]} 1 0` } : undefined}
    >
      <div className="mv-bezel-top">
        <div className="mv-id">
          <span className="mv-tally-dot is-aux" />
          <strong>AUX</strong>
          <span className="mv-route">/TVScoreboard</span>
        </div>
        <div className="mv-bezel-tools">
          <button
            type="button"
            className="mv-mini-btn"
            onClick={() => onCopyUrl('tv', '/TVScoreboard')}
            title="Copy /TVScoreboard URL"
          >
            {copiedKey === 'tv' ? '✓' : '⎘'}
          </button>
          <a
            href="/TVScoreboard"
            target="_blank"
            rel="noopener noreferrer"
            className="mv-mini-btn"
            title="Open /TVScoreboard"
          >
            ↗
          </a>
        </div>
      </div>
      <TvOutputMonitor
        gameState={gameState}
        safeGuides={prefs.safeGuides}
        paused={prefs.lowCpuMode}
      />
      <div className="mv-bezel-foot">
        <span className="mv-status-txt">ARENA LED / HDMI DISPLAY</span>
        <span className="mv-aux-pill">LIVE</span>
      </div>
    </article>
  );

  const wallClass =
    prefs.wallPreset === 'program'
      ? 'is-program'
      : prefs.wallPreset === 'quad'
        ? 'is-quad'
        : prefs.wallPreset === 'single'
          ? 'is-single'
          : '';

  return (
    <div className={`po-mv-panel ${prefs.wallPreset === 'hidden' ? 'is-collapsed' : ''}`}>
      {/* Compact Multi-Viewer Studio Toolbar (always reachable even when wall is hidden) */}
      <div className="po-mv-toolbar" role="toolbar" aria-label="Multi-Viewer Studio Tools">
        <div className="po-mv-tool-group" role="group" aria-label="Wall layout presets">
          <span className="po-mv-tool-lbl">VIEW</span>
          <div className="mv-seg">
            {WALL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={prefs.wallPreset === p.id}
                className={prefs.wallPreset === p.id ? 'is-active' : ''}
                onClick={() => onUpdatePrefs({ wallPreset: p.id })}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="po-mv-tool-group" role="group" aria-label="Preview backdrop">
          <span className="po-mv-tool-lbl">BG</span>
          <div className="mv-seg">
            {BACKDROP_OPTIONS.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={prefs.backdrop === b.id}
                className={prefs.backdrop === b.id ? 'is-active' : ''}
                onClick={() => onUpdatePrefs({ backdrop: b.id })}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="po-mv-tool-group" role="group" aria-label="Preview diagnostic overlays">
          <button
            type="button"
            aria-pressed={prefs.safeGuides}
            className={`mv-mini-btn ${prefs.safeGuides ? 'is-active' : ''}`}
            onClick={() => onUpdatePrefs({ safeGuides: !prefs.safeGuides })}
            title="Toggle 93% Action / 90% Title Broadcast Safe Guides on previews only"
          >
            ⊞ Safe Guides
          </button>
          <button
            type="button"
            aria-pressed={prefs.lowCpuMode}
            className={`mv-mini-btn ${prefs.lowCpuMode ? 'is-active' : ''}`}
            onClick={() => onUpdatePrefs({ lowCpuMode: !prefs.lowCpuMode })}
            title="Pause rendering of off-air non-selected monitor previews to reduce CPU/GPU usage"
          >
            ⚡ {prefs.lowCpuMode ? 'Low-CPU ON' : 'Low-CPU'}
          </button>
        </div>
      </div>

      {/* Upper Multi-Viewer Output Wall */}
      {prefs.wallPreset !== 'hidden' && (
        <section
          ref={mvRef}
          className={`po-multiviewer ${wallClass}`}
          style={{ height: `${layout.multiviewerHeight}px` }}
          aria-label="Live Multi-Viewer Outputs"
        >
          {prefs.wallPreset === 'program' && (
            <>
              {renderDynamicProgramMonitor(`${programSplit} 1 0`)}

              <PanelSplitter
                orientation="vertical"
                label="Resize Dynamic Program Monitor and Side Monitors rail"
                value={Math.round(programSplit)}
                min={PLAYOUT_LAYOUT_BOUNDS.programSplit.min}
                max={PLAYOUT_LAYOUT_BOUNDS.programSplit.max}
                onDragStart={() => {
                  onStartProgramResize();
                  return {
                    startPct: programSplit,
                    trackPx: Math.max(320, (mvRef.current?.clientWidth || 1040) - 24),
                  };
                }}
                onDragDelta={(deltaPx, snap) => {
                  const nextPct =
                    Math.round(
                      clampNumber(
                        snap.startPct + (deltaPx / snap.trackPx) * 100,
                        PLAYOUT_LAYOUT_BOUNDS.programSplit.min,
                        PLAYOUT_LAYOUT_BOUNDS.programSplit.max,
                      ) * 10,
                    ) / 10;
                  onSetProgramSplit(nextPct);
                }}
                onDragEnd={onResizeEnd}
                onKeyboardDelta={(deltaPx) => {
                  const step = deltaPx > 0 ? 2 : -2;
                  onSetProgramSplit(
                    clampNumber(
                      programSplit + step,
                      PLAYOUT_LAYOUT_BOUNDS.programSplit.min,
                      PLAYOUT_LAYOUT_BOUNDS.programSplit.max,
                    ),
                  );
                }}
                onReset={() => onSetProgramSplit(DEFAULT_PLAYOUT_LAYOUT.programSplit)}
              />

              <div
                className="mv-side-grid"
                style={{ flex: `${Math.max(20, 100 - programSplit)} 1 0` }}
                aria-label="All Overlay Output Monitors"
              >
                {ALL_MONITOR_SOURCES.map((src) => renderSideMonitorTile(src))}
              </div>
            </>
          )}

          {prefs.wallPreset === 'single' && renderDynamicProgramMonitor('1 1 0')}

          {prefs.wallPreset === 'quad' && (
            <>
              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[0], null)}
              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[1], null)}
              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[2], null)}
              {renderAuxCard(null)}
            </>
          )}

          {prefs.wallPreset === '4up' && (
            <>
              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[0], 0)}

              <PanelSplitter
                orientation="vertical"
                label="Resize PGM 1 and PGM 2 monitor widths"
                value={Math.round((layout.mvWeights[0] / mvTotalWeight) * 100)}
                min={10}
                max={80}
                onDragStart={onMvCardResizeStart}
                onDragDelta={(delta, snap) => onMvCardResizeDelta(0, delta, snap)}
                onDragEnd={onResizeEnd}
                onKeyboardDelta={(delta) => onMvCardKeyboardDelta(0, delta)}
                onReset={onResetMvWeights}
              />

              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[1], 1)}

              <PanelSplitter
                orientation="vertical"
                label="Resize PGM 2 and PGM 3 monitor widths"
                value={Math.round((layout.mvWeights[1] / mvTotalWeight) * 100)}
                min={10}
                max={80}
                onDragStart={onMvCardResizeStart}
                onDragDelta={(delta, snap) => onMvCardResizeDelta(1, delta, snap)}
                onDragEnd={onResizeEnd}
                onKeyboardDelta={(delta) => onMvCardKeyboardDelta(1, delta)}
                onReset={onResetMvWeights}
              />

              {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[2], 2)}

              <PanelSplitter
                orientation="vertical"
                label="Resize PGM 3 and AUX monitor widths"
                value={Math.round((layout.mvWeights[2] / mvTotalWeight) * 100)}
                min={10}
                max={80}
                onDragStart={onMvCardResizeStart}
                onDragDelta={(delta, snap) => onMvCardResizeDelta(2, delta, snap)}
                onDragEnd={onResizeEnd}
                onKeyboardDelta={(delta) => onMvCardKeyboardDelta(2, delta)}
                onReset={onResetMvWeights}
              />

              {renderAuxCard(3)}
            </>
          )}
        </section>
      )}
    </div>
  );
});

export default MultiViewerWall;
