import React, { useRef } from 'react';
import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  STANDALONE_LT_FORMATS,
  buildWingPatchFromFormat,
  extractWingFormatPayload,
  getFormatPayload,
} from '../../constants/lowerThirdFormats';
import {
  DEFAULT_PLAYOUT_LAYOUT,
  PLAYOUT_LAYOUT_BOUNDS,
  clampNumber,
} from '../../utils/playoutLayout';
import PanelSplitter from '../PanelSplitter';
import LowerThirdFormatFields from './LowerThirdFormatFields';

/**
 * Memoized Dual Wings Deck (Away & Home side-by-side integrated wings with
 * OBS-style splitter, countdown + Hold, Quick Roster autofill, and drag-and-drop portraits).
 */
const DualWingsDeck = React.memo(function DualWingsDeck({
  leftLt,
  rightLt,
  awayName,
  homeName,
  awayColor,
  homeColor,
  wingsSplit,
  formatDrafts,
  roster,
  timersRemaining,
  onPatchLowerThird,
  onToggleSideAir,
  onLoadWingIntoStudio,
  onUploadWingHeadshot,
  onHoldTimer,
  onOpenRoster,
  onStartResize,
  onSetWingsSplit,
  onEndResize,
}) {
  const wingsRef = useRef(null);

  const renderDualWingCard = (key, lt, sideLabel, teamName, teamColor, flexWeight) => {
    const isRight = key === 'rightLowerThird';
    const currentFmt = lt.format || 'player_card';
    const extractedPayload = extractWingFormatPayload(lt);
    const remSec = timersRemaining?.[key] ?? null;

    const handleWingFormatChange = (nextFmt) => {
      const nextPayload =
        nextFmt === currentFmt
          ? extractedPayload
          : formatDrafts[nextFmt] || DEFAULT_PAYLOAD_BY_FORMAT[nextFmt];
      onPatchLowerThird(key, buildWingPatchFromFormat(nextFmt, nextPayload));
    };

    const handleWingFieldUpdate = (partial) => {
      const nextPayload = { ...extractedPayload, ...partial };
      onPatchLowerThird(key, buildWingPatchFromFormat(currentFmt, nextPayload));
    };

    const handleWingSample = () => {
      const sample = getFormatPayload(currentFmt, DEFAULT_PAYLOAD_BY_FORMAT[currentFmt]);
      onPatchLowerThird(key, buildWingPatchFromFormat(currentFmt, sample));
    };

    return (
      <div
        className="po-wing-card"
        style={{
          '--po-team-accent': teamColor || '#1d4ed8',
          flex: `${flexWeight} 1 0`,
        }}
      >
        <div className="po-wing-head">
          <div className="po-wing-title">
            <span className="po-swatch" />
            <strong>
              {sideLabel} · {teamName || sideLabel} Wing
            </strong>
            <span className={`po-tally-chip ${lt.visible ? 'is-live' : ''}`}>
              {lt.visible ? '● ON AIR' : 'OFF'}
            </span>
          </div>
          <div className="po-toolbar-actions">
            {remSec > 0 && (
              <button
                type="button"
                className="po-countdown-btn"
                onClick={() => onHoldTimer(key)}
                title="Hold / Pin wing on air"
              >
                {remSec}s 📌
              </button>
            )}
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={() => onLoadWingIntoStudio(isRight ? 'right' : 'left')}
              title="Open this wing in the Lower-Thirds Studio PVW"
            >
              ✎ Studio
            </button>
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={handleWingSample}
              title="Load sample data for this format"
            >
              ↺ Sample
            </button>
            <button
              type="button"
              className={`po-btn po-btn-sm ${lt.visible ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => onToggleSideAir(key, lt)}
            >
              {lt.visible ? '■ Slide Out' : '▶ Slide In'}
            </button>
          </div>
        </div>

        {/* Format Picker + Auto-Hide inside each wing card */}
        <div className="po-wing-fmt-bar">
          <div className="po-pill-group po-pill-wrap" role="group" aria-label={`${sideLabel} wing format`}>
            {STANDALONE_LT_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                aria-pressed={currentFmt === fmt.id}
                className={`po-pill-btn ${currentFmt === fmt.id ? 'is-active' : ''}`}
                onClick={() => handleWingFormatChange(fmt.id)}
              >
                {fmt.shortLabel}
              </button>
            ))}
          </div>
          <label className="po-wing-autohide">
            <span>Auto</span>
            <select
              className="po-input po-input-compact"
              value={lt.autoHideSec || 0}
              onChange={(e) => onPatchLowerThird(key, { autoHideSec: Number(e.target.value) })}
            >
              <option value={0}>Manual</option>
              <option value={6}>6s</option>
              <option value={8}>8s</option>
              <option value={12}>12s</option>
              <option value={18}>18s</option>
            </select>
          </label>
        </div>

        <LowerThirdFormatFields
          format={currentFmt}
          payload={extractedPayload}
          onUpdate={handleWingFieldUpdate}
          onUploadHeadshot={(file) => onUploadWingHeadshot(key, lt, file)}
          awayName={awayName}
          homeName={homeName}
          roster={roster}
          preferredSide={isRight ? 'home' : 'away'}
          onOpenRoster={onOpenRoster}
          isWingMode
          compact
        />
      </div>
    );
  };

  return (
    <div ref={wingsRef} className="po-wings-grid">
      {renderDualWingCard('leftLowerThird', leftLt, 'Away', awayName, awayColor, wingsSplit)}
      <PanelSplitter
        orientation="vertical"
        label="Resize Away and Home Wing Deck split"
        value={wingsSplit}
        min={PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min}
        max={PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max}
        step={2}
        onDragStart={() => {
          onStartResize('col');
          return {
            split: wingsSplit,
            trackPx: Math.max(300, (wingsRef.current?.clientWidth || 900) - 10),
          };
        }}
        onDragDelta={(delta, snap) => {
          const nextSplit =
            Math.round(
              clampNumber(
                snap.split + (delta / snap.trackPx) * 100,
                PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min,
                PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max,
              ) * 10,
            ) / 10;
          onSetWingsSplit(nextSplit);
        }}
        onDragEnd={onEndResize}
        onKeyboardDelta={(delta) => {
          onSetWingsSplit(
            Math.round(
              clampNumber(
                wingsSplit + delta,
                PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min,
                PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max,
              ) * 10,
            ) / 10,
          );
        }}
        onReset={() => onSetWingsSplit(DEFAULT_PLAYOUT_LAYOUT.wingsSplit)}
      />
      {renderDualWingCard('rightLowerThird', rightLt, 'Home', homeName, homeColor, 100 - wingsSplit)}
    </div>
  );
});

export default DualWingsDeck;
