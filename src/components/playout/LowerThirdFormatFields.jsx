import React from 'react';
import { DEFAULT_PAYLOAD_BY_FORMAT, getFormatPayload } from '../../constants/lowerThirdFormats';
import { buildPlayerAutofillPatch, formatPlayerDisplayName } from '../../utils/rosterStore';
import AssetDropzone from './AssetDropzone';

function PlayerPickerBar({
  format,
  roster,
  awayName,
  homeName,
  preferredSide = 'all',
  h2hSide = 'left',
  onPick,
  onOpenRoster,
}) {
  const awayList = roster?.away || [];
  const homeList = roster?.home || [];
  const showAway = preferredSide === 'all' || preferredSide === 'away';
  const showHome = preferredSide === 'all' || preferredSide === 'home';
  const total = (showAway ? awayList.length : 0) + (showHome ? homeList.length : 0);

  const handleSelect = (e) => {
    const val = e.target.value;
    e.target.value = '';
    if (!val) return;
    const [sideKey, id] = val.split(':');
    const pool = sideKey === 'home' ? homeList : awayList;
    const player = pool.find((p) => p.id === id);
    if (player) {
      onPick(buildPlayerAutofillPatch(format, player, h2hSide));
    }
  };

  return (
    <div className="po-roster-pick-bar">
      <select
        className="po-input po-input-compact po-roster-select"
        aria-label="Pick player from quick roster"
        defaultValue=""
        onChange={handleSelect}
        disabled={total === 0}
      >
        <option value="">
          {total > 0 ? '⚡ Pick Player from Roster ▾' : 'Roster empty — add players →'}
        </option>
        {showAway && awayList.length > 0 && (
          <optgroup label={`Away · ${awayName}`}>
            {awayList.map((pl) => (
              <option key={pl.id} value={`away:${pl.id}`}>
                {formatPlayerDisplayName(pl)}
              </option>
            ))}
          </optgroup>
        )}
        {showHome && homeList.length > 0 && (
          <optgroup label={`Home · ${homeName}`}>
            {homeList.map((pl) => (
              <option key={pl.id} value={`home:${pl.id}`}>
                {formatPlayerDisplayName(pl)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      {onOpenRoster && (
        <button
          type="button"
          className="po-btn po-btn-xs"
          onClick={onOpenRoster}
          title="Open Quick Team Roster Manager"
        >
          👥 Edit Roster
        </button>
      )}
    </div>
  );
}

/**
 * Memoized field editor for all 6 broadcast lower-third formats.
 * Includes 1-click Quick Team Roster autofill and drag-and-drop headshot uploads.
 */
const LowerThirdFormatFields = React.memo(function LowerThirdFormatFields({
  format,
  payload,
  onUpdate,
  onUploadHeadshot,
  awayName = 'AWAY',
  homeName = 'HOME',
  roster = null,
  preferredSide = 'all',
  onOpenRoster = null,
  isWingMode = false,
  compact = false,
}) {
  const p = getFormatPayload(format, payload);

  const renderWingTickerInput = () =>
    isWingMode ? (
      <label className="po-field">
        <span>Wing Bottom Ticker Note (→ Optional)</span>
        <input
          className="po-input"
          maxLength={110}
          placeholder="Optional note displayed along the bottom ticker wing"
          value={p.tickerNote || ''}
          onChange={(e) => onUpdate({ tickerNote: e.target.value })}
        />
      </label>
    ) : null;

  if (format === 'player_card') {
    const stats =
      Array.isArray(p.stats) && p.stats.length >= 4
        ? p.stats.slice(0, 4)
        : DEFAULT_PAYLOAD_BY_FORMAT.player_card.stats;
    const updateStat = (i, field, val) => {
      const next = stats.map((st, idx) => (idx === i ? { ...st, [field]: val } : { ...st }));
      onUpdate({ stats: next });
    };

    return (
      <div className="po-form-stack">
        <PlayerPickerBar
          format="player_card"
          roster={roster}
          awayName={awayName}
          homeName={homeName}
          preferredSide={preferredSide}
          onPick={onUpdate}
          onOpenRoster={onOpenRoster}
        />

        <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
          <label className="po-field">
            <span>Pos</span>
            <input
              className="po-input"
              maxLength={6}
              value={p.position || ''}
              onChange={(e) => onUpdate({ position: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>#</span>
            <input
              className="po-input"
              maxLength={6}
              value={p.playerNumber || ''}
              onChange={(e) => onUpdate({ playerNumber: e.target.value })}
            />
          </label>
          <label className={`po-field ${compact ? '' : 'po-span-2'}`}>
            <span>First Name</span>
            <input
              className="po-input"
              maxLength={28}
              value={p.firstName || ''}
              onChange={(e) => onUpdate({ firstName: e.target.value, playerName: '' })}
            />
          </label>
          <label className={`po-field ${compact ? '' : 'po-span-2'}`}>
            <span>Last Name</span>
            <input
              className="po-input"
              maxLength={28}
              value={p.lastName || ''}
              onChange={(e) => onUpdate({ lastName: e.target.value, playerName: '' })}
            />
          </label>
        </div>

        <div className="po-stats-4">
          {stats.map((st, idx) => (
            <div key={idx} className={`po-stat-cell ${idx === 0 ? 'is-primary' : ''}`}>
              <input
                className="po-input po-stat-lbl"
                aria-label={`Stat ${idx + 1} label`}
                value={st.label || ''}
                onChange={(e) => updateStat(idx, 'label', e.target.value)}
              />
              <input
                className="po-input po-stat-val"
                aria-label={`Stat ${idx + 1} value`}
                value={st.value || ''}
                onChange={(e) => updateStat(idx, 'value', e.target.value)}
              />
            </div>
          ))}
        </div>

        <div className="po-grid-4">
          {isWingMode && (
            <label className="po-field">
              <span>Wing Tab Tag</span>
              <input
                className="po-input"
                maxLength={28}
                placeholder="TONIGHT"
                value={p.headerTag ?? 'TONIGHT'}
                onChange={(e) => onUpdate({ headerTag: e.target.value })}
              />
            </label>
          )}
          <label className={`po-field ${isWingMode ? 'po-span-2' : 'po-span-2'}`}>
            <span>Bottom Arrow Ticker Note (→)</span>
            <input
              className="po-input"
              maxLength={110}
              value={p.tickerNote || ''}
              onChange={(e) => onUpdate({ tickerNote: e.target.value })}
            />
          </label>
          <div className={`po-field ${isWingMode ? '' : 'po-span-2'}`}>
            <span>Portrait PNG (Drag &amp; Drop)</span>
            <AssetDropzone
              compact
              label="Portrait"
              accept="image/*"
              previewSrc={p.headshot}
              previewAlt="Player headshot"
              clearLabel="✕"
              onFile={(file) => onUploadHeadshot(file)}
              onClear={() => onUpdate({ headshot: null })}
            />
          </div>
        </div>
      </div>
    );
  }

  if (format === 'player_splits') {
    const colHeaders = Array.isArray(p.colHeaders)
      ? p.colHeaders.slice(0, 3)
      : ['PTS', '3-PT FG', 'AST'];
    const row1Values = Array.isArray(p.row1Values) ? p.row1Values.slice(0, 3) : ['6', '1-4', '2'];
    const row2Values = Array.isArray(p.row2Values) ? p.row2Values.slice(0, 3) : ['22', '4-5', '7'];
    const updateArr = (field, arr, i, val) => {
      const next = [...arr];
      next[i] = val;
      onUpdate({ [field]: next });
    };

    return (
      <div className="po-form-stack">
        <PlayerPickerBar
          format="player_splits"
          roster={roster}
          awayName={awayName}
          homeName={homeName}
          preferredSide={preferredSide}
          onPick={onUpdate}
          onOpenRoster={onOpenRoster}
        />

        <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
          <label className="po-field">
            <span>Tab Tag</span>
            <input
              className="po-input"
              value={p.headerTag || ''}
              onChange={(e) => onUpdate({ headerTag: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Pos / #</span>
            <div className="po-inline-pair">
              <input
                className="po-input"
                value={p.position || ''}
                placeholder="G"
                onChange={(e) => onUpdate({ position: e.target.value })}
              />
              <input
                className="po-input"
                value={p.playerNumber || ''}
                placeholder="11"
                onChange={(e) => onUpdate({ playerNumber: e.target.value })}
              />
            </div>
          </label>
          <label className="po-field">
            <span>First Name</span>
            <input
              className="po-input"
              value={p.firstName || ''}
              onChange={(e) => onUpdate({ firstName: e.target.value })}
            />
          </label>
          <label className={`po-field ${compact ? '' : 'po-span-2'}`}>
            <span>Last Name</span>
            <input
              className="po-input"
              value={p.lastName || ''}
              onChange={(e) => onUpdate({ lastName: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Sponsor Tag</span>
            <input
              className="po-input"
              placeholder="(blank hides)"
              value={p.sponsorText ?? ''}
              onChange={(e) => onUpdate({ sponsorText: e.target.value })}
            />
          </label>
        </div>

        <div className="po-splits-matrix">
          <div className="po-matrix-head">
            <span>Row Label</span>
            {colHeaders.map((h, i) => (
              <input
                key={i}
                className="po-input po-matrix-hdr"
                aria-label={`Column ${i + 1} header`}
                value={h}
                onChange={(e) => updateArr('colHeaders', colHeaders, i, e.target.value)}
              />
            ))}
          </div>
          <div className="po-matrix-row">
            <input
              className="po-input"
              value={p.row1Label || ''}
              onChange={(e) => onUpdate({ row1Label: e.target.value })}
            />
            {row1Values.map((v, i) => (
              <input
                key={i}
                className="po-input po-matrix-val"
                value={v}
                onChange={(e) => updateArr('row1Values', row1Values, i, e.target.value)}
              />
            ))}
          </div>
          <div className="po-matrix-row">
            <input
              className="po-input"
              value={p.row2Label || ''}
              onChange={(e) => onUpdate({ row2Label: e.target.value })}
            />
            {row2Values.map((v, i) => (
              <input
                key={i}
                className="po-input po-matrix-val"
                value={v}
                onChange={(e) => updateArr('row2Values', row2Values, i, e.target.value)}
              />
            ))}
          </div>
        </div>
        {renderWingTickerInput()}
      </div>
    );
  }

  if (format === 'player_note') {
    return (
      <div className="po-form-stack">
        <PlayerPickerBar
          format="player_note"
          roster={roster}
          awayName={awayName}
          homeName={homeName}
          preferredSide={preferredSide}
          onPick={onUpdate}
          onOpenRoster={onOpenRoster}
        />

        <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
          <label className="po-field">
            <span>Pos</span>
            <input
              className="po-input"
              value={p.position || ''}
              onChange={(e) => onUpdate({ position: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>#</span>
            <input
              className="po-input"
              value={p.playerNumber || ''}
              onChange={(e) => onUpdate({ playerNumber: e.target.value })}
            />
          </label>
          <label className={`po-field ${compact ? '' : 'po-span-2'}`}>
            <span>First Name</span>
            <input
              className="po-input"
              value={p.firstName || ''}
              onChange={(e) => onUpdate({ firstName: e.target.value })}
            />
          </label>
          <label className={`po-field ${compact ? '' : 'po-span-2'}`}>
            <span>Last Name</span>
            <input
              className="po-input"
              value={p.lastName || ''}
              onChange={(e) => onUpdate({ lastName: e.target.value })}
            />
          </label>
        </div>

        <div className="po-grid-4">
          <label className={`po-field ${isWingMode ? 'po-span-3' : 'po-span-4'}`}>
            <span>Note Line 1</span>
            <input
              className="po-input"
              value={p.line1 || ''}
              onChange={(e) => onUpdate({ line1: e.target.value })}
            />
          </label>
          {isWingMode && (
            <label className="po-field">
              <span>Top Tab (Optional)</span>
              <input
                className="po-input"
                placeholder="(blank hides)"
                maxLength={28}
                value={p.headerTag || ''}
                onChange={(e) => onUpdate({ headerTag: e.target.value })}
              />
            </label>
          )}
          <label className="po-field po-span-2">
            <span>Note Line 2 (Main Text)</span>
            <input
              className="po-input"
              value={p.line2 || ''}
              onChange={(e) => onUpdate({ line2: e.target.value })}
            />
          </label>
          <label className="po-field po-span-2">
            <span>Line 2 Accent Callout</span>
            <input
              className="po-input"
              value={p.line2Accent || ''}
              onChange={(e) => onUpdate({ line2Accent: e.target.value })}
            />
          </label>
        </div>
        {renderWingTickerInput()}
      </div>
    );
  }

  if (format === 'head_to_head') {
    const leftStats = Array.isArray(p.leftStats)
      ? p.leftStats.slice(0, 3)
      : DEFAULT_PAYLOAD_BY_FORMAT.head_to_head.leftStats;
    const rightStats = Array.isArray(p.rightStats)
      ? p.rightStats.slice(0, 3)
      : DEFAULT_PAYLOAD_BY_FORMAT.head_to_head.rightStats;
    const updateH2hStat = (sideKey, list, i, field, val) => {
      const next = list.map((s, idx) => (idx === i ? { ...s, [field]: val } : { ...s }));
      onUpdate({ [sideKey]: next });
    };

    return (
      <div className="po-form-stack">
        <label className="po-field">
          <span>Header Tag</span>
          <input
            className="po-input"
            value={p.headerTag || ''}
            onChange={(e) => onUpdate({ headerTag: e.target.value })}
          />
        </label>
        <div className={compact ? 'po-form-stack' : 'po-h2h-cols'}>
          <div className="po-subpanel">
            <div className="po-subpanel-title">Left Player ({awayName})</div>
            <PlayerPickerBar
              format="head_to_head"
              roster={roster}
              awayName={awayName}
              homeName={homeName}
              preferredSide="away"
              h2hSide="left"
              onPick={onUpdate}
            />
            <div className="po-grid-4">
              <input
                className="po-input"
                placeholder="Pos"
                value={p.leftPos || ''}
                onChange={(e) => onUpdate({ leftPos: e.target.value })}
              />
              <input
                className="po-input"
                placeholder="#"
                value={p.leftNumber || ''}
                onChange={(e) => onUpdate({ leftNumber: e.target.value })}
              />
              <input
                className="po-input po-span-2"
                placeholder="Player Name"
                value={p.leftName || ''}
                onChange={(e) => onUpdate({ leftName: e.target.value })}
              />
            </div>
            <div className="po-stats-3">
              {leftStats.map((st, i) => (
                <div key={i} className="po-stat-cell">
                  <input
                    className="po-input po-stat-lbl"
                    value={st.label || ''}
                    onChange={(e) =>
                      updateH2hStat('leftStats', leftStats, i, 'label', e.target.value)
                    }
                  />
                  <input
                    className="po-input po-stat-val"
                    value={st.value || ''}
                    onChange={(e) =>
                      updateH2hStat('leftStats', leftStats, i, 'value', e.target.value)
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="po-subpanel">
            <div className="po-subpanel-title">Right Player ({homeName})</div>
            <PlayerPickerBar
              format="head_to_head"
              roster={roster}
              awayName={awayName}
              homeName={homeName}
              preferredSide="home"
              h2hSide="right"
              onPick={onUpdate}
            />
            <div className="po-grid-4">
              <input
                className="po-input"
                placeholder="Pos"
                value={p.rightPos || ''}
                onChange={(e) => onUpdate({ rightPos: e.target.value })}
              />
              <input
                className="po-input"
                placeholder="#"
                value={p.rightNumber || ''}
                onChange={(e) => onUpdate({ rightNumber: e.target.value })}
              />
              <input
                className="po-input po-span-2"
                placeholder="Player Name"
                value={p.rightName || ''}
                onChange={(e) => onUpdate({ rightName: e.target.value })}
              />
            </div>
            <div className="po-stats-3">
              {rightStats.map((st, i) => (
                <div key={i} className="po-stat-cell">
                  <input
                    className="po-input po-stat-lbl"
                    value={st.label || ''}
                    onChange={(e) =>
                      updateH2hStat('rightStats', rightStats, i, 'label', e.target.value)
                    }
                  />
                  <input
                    className="po-input po-stat-val"
                    value={st.value || ''}
                    onChange={(e) =>
                      updateH2hStat('rightStats', rightStats, i, 'value', e.target.value)
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        {renderWingTickerInput()}
      </div>
    );
  }

  if (format === 'scoring_run') {
    const splits = Array.isArray(p.splits)
      ? p.splits.slice(0, 3)
      : DEFAULT_PAYLOAD_BY_FORMAT.scoring_run.splits;
    const updateSplit = (i, field, val) => {
      const next = splits.map((s, idx) => (idx === i ? { ...s, [field]: val } : { ...s }));
      onUpdate({ splits: next });
    };

    return (
      <div className="po-form-stack">
        <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
          <label className="po-field po-span-2">
            <span>Top Tab Tag</span>
            <input
              className="po-input"
              value={p.headerTag || ''}
              onChange={(e) => onUpdate({ headerTag: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Time Span</span>
            <input
              className="po-input"
              value={p.spanTag || ''}
              onChange={(e) => onUpdate({ spanTag: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Run Score</span>
            <input
              className="po-input"
              value={p.runScore || ''}
              onChange={(e) => onUpdate({ runScore: e.target.value })}
            />
          </label>
          <label className="po-field po-span-2">
            <span>Badge Sub-Label</span>
            <input
              className="po-input"
              value={p.runLabel || ''}
              onChange={(e) => onUpdate({ runLabel: e.target.value })}
            />
          </label>
        </div>
        <label className="po-field">
          <span>Run Headline</span>
          <input
            className="po-input"
            value={p.headline || ''}
            onChange={(e) => onUpdate({ headline: e.target.value })}
          />
        </label>
        <div className="po-stats-3">
          {splits.map((sp, i) => (
            <div key={i} className="po-stat-cell">
              <input
                className="po-input po-stat-lbl"
                value={sp.label || ''}
                onChange={(e) => updateSplit(i, 'label', e.target.value)}
              />
              <input
                className="po-input po-stat-val"
                value={sp.value || ''}
                onChange={(e) => updateSplit(i, 'value', e.target.value)}
              />
            </div>
          ))}
        </div>
        {renderWingTickerInput()}
      </div>
    );
  }

  // coach_official
  return (
    <div className="po-form-stack">
      <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
        <label className="po-field po-span-2">
          <span>Category Tag (Tab)</span>
          <input
            className="po-input"
            placeholder="HEAD COACH / INJURY UPDATE / UP NEXT"
            value={p.categoryTag || ''}
            onChange={(e) => onUpdate({ categoryTag: e.target.value })}
          />
        </label>
        <label className={`po-field ${compact ? 'po-span-2' : 'po-span-4'}`}>
          <span>Main Title / Name</span>
          <input
            className="po-input"
            value={p.title || ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
          />
        </label>
      </div>
      <div className={compact ? 'po-grid-4' : 'po-grid-6'}>
        <label className={`po-field ${compact ? 'po-span-2' : 'po-span-4'}`}>
          <span>Subtitle / Role / Details</span>
          <input
            className="po-input"
            value={p.subtitle || ''}
            onChange={(e) => onUpdate({ subtitle: e.target.value })}
          />
        </label>
        <label className="po-field">
          <span>Right Badge Value</span>
          <input
            className="po-input"
            placeholder="18-4"
            value={p.badgeValue || ''}
            onChange={(e) => onUpdate({ badgeValue: e.target.value })}
          />
        </label>
        <label className="po-field">
          <span>Right Badge Label</span>
          <input
            className="po-input"
            placeholder="SEASON"
            value={p.badgeLabel || ''}
            onChange={(e) => onUpdate({ badgeLabel: e.target.value })}
          />
        </label>
      </div>
      {renderWingTickerInput()}
    </div>
  );
});

export default LowerThirdFormatFields;
