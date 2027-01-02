import React from 'react';
import {
  LOWER_THIRD_DESTINATIONS,
  STANDALONE_LT_FORMATS,
  STANDALONE_LT_POSITIONS,
  STANDALONE_LT_THEMES,
  getFormatMeta,
} from '../../constants/lowerThirdFormats';
import { StandaloneLowerThirdPreview, WingLowerThirdPreview } from '../OutputMonitors';
import PanelSplitter from '../PanelSplitter';
import { DEFAULT_PLAYOUT_LAYOUT, PLAYOUT_LAYOUT_BOUNDS } from '../../utils/playoutLayout';
import LowerThirdFormatFields from './LowerThirdFormatFields';

/**
 * Memoized Lower-Thirds Studio Deck with Safe PVW / Live Sync Staging (#1),
 * amber UNPUSHED badge, UPDATE PGM, Pull From PGM, Save to Playlist, and Roster autofill.
 */
const StudioLowerThirdDeck = React.memo(function StudioLowerThirdDeck({
  gameState,
  awayName,
  homeName,
  awayColor,
  homeColor,
  pvwHeight,
  safeGuides,
  stagingMode,
  isDirtyAgainstPgm,
  isCurrentCueOnAir,
  isStandaloneDestination,
  cueFormat,
  cueDestination,
  cueTheme,
  cuePosition,
  cueReplaceBug,
  cueAutoHide,
  destDisplayName,
  studioTakeLabel,
  activeDraftPayload,
  pvwStandaloneConfig,
  pvwWingConfig,
  countdownSec,
  roster,
  onSetStagingMode,
  onUpdatePgmFromPvw,
  onPullFromPgm,
  onSaveCueToPlaylist,
  onResetSample,
  onTakeCue,
  onHoldTimer,
  onSelectFormat,
  onSelectDestination,
  onUpdateCueMeta,
  onUpdateDraft,
  onUploadHeadshot,
  onOpenRoster,
  onStartPvwResize,
  onDeltaPvwResize,
  onEndResize,
  onKeyboardPvwResize,
  onResetPvwHeight,
}) {
  const preferredSide =
    cueDestination === 'left_wing'
      ? 'away'
      : cueDestination === 'right_wing'
        ? 'home'
        : cueTheme === 'away' || cueTheme === 'home'
          ? cueTheme
          : 'all';

  return (
    <div className="po-standalone-inspector">
      {/* Live PVW Stage with Safe PVW / Live Sync controls */}
      <div
        className={`po-pvw-box ${isCurrentCueOnAir ? 'is-live' : ''} ${isDirtyAgainstPgm ? 'is-unpushed' : ''}`}
        style={{ '--po-pvw-h': `${pvwHeight}px` }}
      >
        <div className="po-pvw-bar">
          <div className="po-pvw-id">
            <span className={`po-pvw-tag ${isCurrentCueOnAir ? 'is-pgm' : 'is-pvw'}`}>
              {isCurrentCueOnAir ? `● PGM · ${destDisplayName}` : `PVW · ${destDisplayName}`}
            </span>
            {isDirtyAgainstPgm && (
              <span className="po-pvw-tag is-dirty" title="Edits in PVW have not been pushed live yet">
                ● UNPUSHED
              </span>
            )}
            <strong>{getFormatMeta(cueFormat).label}</strong>
          </div>

          <div className="po-pvw-actions">
            {countdownSec > 0 && (
              <button
                type="button"
                className="po-countdown-btn"
                onClick={onHoldTimer}
                title="Hold / Pin active cue on air (cancel auto-hide)"
              >
                {countdownSec}s 📌
              </button>
            )}

            {/* Safe PVW vs Live Sync Mode Toggle */}
            <div className="mv-seg" role="group" aria-label="Preview staging mode">
              <button
                type="button"
                aria-pressed={stagingMode === 'safe'}
                className={stagingMode === 'safe' ? 'is-active' : ''}
                onClick={() => onSetStagingMode('safe')}
                title="Safe PVW: edits stay in preview until you click UPDATE PGM"
              >
                Safe PVW
              </button>
              <button
                type="button"
                aria-pressed={stagingMode === 'live'}
                className={stagingMode === 'live' ? 'is-active' : ''}
                onClick={() => onSetStagingMode('live')}
                title="Live Sync: edits push immediately to live air graphics"
              >
                Live Sync
              </button>
            </div>

            {isCurrentCueOnAir && (
              <button
                type="button"
                className="po-btn po-btn-xs"
                onClick={onPullFromPgm}
                title="Load live on-air graphic values back into PVW"
              >
                ↓ Pull PGM
              </button>
            )}

            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={onSaveCueToPlaylist}
              title="Save this cue to the Saved Playlist"
            >
              ★ Save
            </button>

            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={onResetSample}
            >
              ↺ Sample
            </button>

            {isDirtyAgainstPgm && (
              <button
                type="button"
                className="po-btn po-btn-sm po-btn-amber"
                onClick={onUpdatePgmFromPvw}
                title="Push staged PVW edits live atomically (Shift+F8)"
              >
                ▶ UPDATE PGM
              </button>
            )}

            <button
              type="button"
              className={`po-btn po-btn-sm ${
                isCurrentCueOnAir ? 'po-btn-danger' : 'po-btn-primary'
              }`}
              onClick={onTakeCue}
              title="Take or Take Off active Studio Cue (F8)"
            >
              {studioTakeLabel}
            </button>
          </div>
        </div>

        {isStandaloneDestination ? (
          <StandaloneLowerThirdPreview
            gameState={gameState}
            config={pvwStandaloneConfig}
            safeGuides={safeGuides}
          />
        ) : (
          <WingLowerThirdPreview
            gameState={gameState}
            side={cueDestination === 'right_wing' ? 'right' : 'left'}
            wingConfig={pvwWingConfig}
            safeGuides={safeGuides}
          />
        )}

        <PanelSplitter
          orientation="horizontal"
          className="po-splitter-pvw"
          label="Resize Live Preview stage height"
          value={pvwHeight}
          min={PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min}
          max={PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max}
          onDragStart={onStartPvwResize}
          onDragDelta={onDeltaPvwResize}
          onDragEnd={onEndResize}
          onKeyboardDelta={onKeyboardPvwResize}
          onReset={() => onResetPvwHeight(DEFAULT_PLAYOUT_LAYOUT.pvwHeight)}
        />
      </div>

      {/* Unified Format + Multi-Output Destination Routing Bar */}
      <div className="po-routing-bar">
        <div className="po-route-group">
          <span className="po-route-label">FORMAT</span>
          <div className="po-pill-group" role="group" aria-label="Lower-third format">
            {STANDALONE_LT_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                aria-pressed={cueFormat === fmt.id}
                className={`po-pill-btn ${cueFormat === fmt.id ? 'is-active' : ''}`}
                onClick={() => onSelectFormat(fmt.id)}
              >
                {fmt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="po-route-group">
          <span className="po-route-label">DESTINATION</span>
          <div className="po-pill-group po-pill-wrap" role="group" aria-label="Output destination">
            {LOWER_THIRD_DESTINATIONS.map((dest) => {
              const isActive = cueDestination === dest.id;
              const label =
                dest.id === 'left_wing'
                  ? `◀ ${awayName} Wing`
                  : dest.id === 'right_wing'
                    ? `${homeName} Wing ▶`
                    : dest.label;
              const dotColor =
                dest.id === 'left_wing'
                  ? awayColor
                  : dest.id === 'right_wing'
                    ? homeColor
                    : null;
              return (
                <button
                  key={dest.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`po-pill-btn po-pill-dest ${isActive ? 'is-active' : ''}`}
                  onClick={() => onSelectDestination(dest.id)}
                >
                  {dotColor && <i className="po-pill-dot" style={{ background: dotColor }} />}
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {isStandaloneDestination ? (
          <>
            <div className="po-route-group">
              <span className="po-route-label">THEME</span>
              <div className="po-pill-group" role="group" aria-label="Standalone theme">
                {STANDALONE_LT_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={cueTheme === t.id}
                    className={`po-pill-btn ${cueTheme === t.id ? 'is-active' : ''}`}
                    onClick={() => {
                      if (t.id === 'neutral') {
                        onUpdateCueMeta({ theme: 'neutral', position: 'center' });
                      } else {
                        onUpdateCueMeta({ theme: t.id });
                      }
                    }}
                  >
                    {t.id === 'away' ? awayName : t.id === 'home' ? homeName : 'Neutral'}
                  </button>
                ))}
              </div>
            </div>

            <div className="po-route-group">
              <span className="po-route-label">POSITION</span>
              <div className="po-pill-group" role="group" aria-label="Standalone position">
                {STANDALONE_LT_POSITIONS.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    aria-pressed={cuePosition === pos.id}
                    className={`po-pill-btn ${cuePosition === pos.id ? 'is-active' : ''}`}
                    onClick={() => onUpdateCueMeta({ position: pos.id })}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="po-route-group">
              <span className="po-route-label">SCOREBUG</span>
              <button
                type="button"
                aria-pressed={cueReplaceBug}
                className={`po-pill-btn ${cueReplaceBug ? 'is-active' : ''}`}
                onClick={() => onUpdateCueMeta({ replaceScorebug: !cueReplaceBug })}
                title="Fade out scorebug automatically while this lower-third is on air"
              >
                {cueReplaceBug ? '✓ Replace Bug' : 'Stack Above Bug'}
              </button>
            </div>
          </>
        ) : (
          <div className="po-route-group">
            <span className="po-route-label">WING BINDING</span>
            <span className="po-wing-bind-badge">
              Integrated Scorebug Wing ·{' '}
              {cueDestination === 'left_wing' ? `${awayName} Colors` : `${homeName} Colors`}
            </span>
          </div>
        )}

        <div className="po-route-group">
          <span className="po-route-label">AUTO-HIDE</span>
          <select
            className="po-input po-input-compact"
            value={cueAutoHide}
            onChange={(e) => onUpdateCueMeta({ autoHideSec: Number(e.target.value) })}
          >
            <option value={0}>Manual</option>
            <option value={6}>6s</option>
            <option value={8}>8s</option>
            <option value={12}>12s</option>
            <option value={18}>18s</option>
          </select>
        </div>
      </div>

      {/* Active Format Content Fields */}
      <div className="po-fields-panel">
        <LowerThirdFormatFields
          format={cueFormat}
          payload={activeDraftPayload}
          onUpdate={onUpdateDraft}
          onUploadHeadshot={onUploadHeadshot}
          awayName={awayName}
          homeName={homeName}
          roster={roster}
          preferredSide={preferredSide}
          onOpenRoster={onOpenRoster}
          isWingMode={!isStandaloneDestination}
        />
      </div>
    </div>
  );
});

export default StudioLowerThirdDeck;
