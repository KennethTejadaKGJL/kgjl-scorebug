import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import { compressLogoFile } from './utils/image';
import { formatGameClock, formatShotClock } from './utils/clock';
import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  LOWER_THIRD_DESTINATIONS,
  STANDALONE_LT_FORMATS,
  STANDALONE_LT_POSITIONS,
  STANDALONE_LT_THEMES,
  buildWingPatchFromFormat,
  extractWingFormatPayload,
  getFormatMeta,
  getFormatPayload,
  getWingCueSummary,
} from './constants/lowerThirdFormats';
import {
  MainOverlayMonitor,
  SecondaryOutputMonitor,
  StandaloneLowerThirdPreview,
  TvOutputMonitor,
  WingLowerThirdPreview,
} from './components/OutputMonitors';
import PanelSplitter from './components/PanelSplitter';
import {
  DEFAULT_PLAYOUT_LAYOUT,
  PLAYOUT_LAYOUT_BOUNDS,
  clampNumber,
  isDefaultPlayoutLayout,
  loadPlayoutLayout,
  resizeAdjacentWeights,
  savePlayoutLayout,
} from './utils/playoutLayout';
import mainLogoAsset from './assets/logo.webp';
import './BroadcastPanel.css';

const OVERLAY_TEMPLATES = [
  { id: 'lineups', label: 'Starting Lineups' },
  { id: 'team_stats', label: 'Team Comparison' },
  { id: 'shot_chart', label: 'Shot Chart' },
  { id: 'player_card', label: 'Player Spotlight' },
];

const INSPECTOR_TABS = [
  { id: 'studio', label: 'Lower-Thirds Studio' },
  { id: 'wings', label: 'Dual Wings Deck' },
  { id: 'overlay2', label: 'Overlay 2 (/Overlay2)' },
  { id: 'overlay3', label: 'Overlay 3 (/Overlay3)' },
];

/**
 * Reusable field editor for all 6 broadcast lower-third formats.
 * Shared by Lower-Thirds Studio (Standalone / Away Wing / Home Wing) and Dual Wings Deck.
 */
function LowerThirdFormatFields({
  format,
  payload,
  onUpdate,
  onUploadHeadshot,
  gameState,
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
          <label className={`po-field ${isWingMode ? 'po-span-2' : 'po-span-3'}`}>
            <span>Bottom Arrow Ticker Note (→)</span>
            <input
              className="po-input"
              maxLength={110}
              value={p.tickerNote || ''}
              onChange={(e) => onUpdate({ tickerNote: e.target.value })}
            />
          </label>
          <div className="po-field">
            <span>Portrait PNG</span>
            <div className="po-upload-row">
              <label className="po-btn po-btn-sm po-upload-btn">
                {p.headshot ? '✓ Change' : '↑ Upload'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    onUploadHeadshot(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {p.headshot && (
                <button
                  type="button"
                  className="po-btn po-btn-sm"
                  onClick={() => onUpdate({ headshot: null })}
                  title="Reset to Silhouette"
                >
                  ✕
                </button>
              )}
            </div>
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
            <div className="po-subpanel-title">
              Left Player ({gameState.leftTeam?.name || 'AWAY'})
            </div>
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
                    onChange={(e) => updateH2hStat('leftStats', leftStats, i, 'label', e.target.value)}
                  />
                  <input
                    className="po-input po-stat-val"
                    value={st.value || ''}
                    onChange={(e) => updateH2hStat('leftStats', leftStats, i, 'value', e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="po-subpanel">
            <div className="po-subpanel-title">
              Right Player ({gameState.rightTeam?.name || 'HOME'})
            </div>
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
                    onChange={(e) => updateH2hStat('rightStats', rightStats, i, 'label', e.target.value)}
                  />
                  <input
                    className="po-input po-stat-val"
                    value={st.value || ''}
                    onChange={(e) => updateH2hStat('rightStats', rightStats, i, 'value', e.target.value)}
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
          <label className={`po-field ${compact ? 'po-span-2' : 'po-span-2'}`}>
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
          <label className={`po-field ${compact ? 'po-span-2' : 'po-span-2'}`}>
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
        <label className={`po-field ${compact ? 'po-span-2' : 'po-span-2'}`}>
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
}

export default function BroadcastPanel() {
  useOperatorSurface();
  const { gameState, connectionStatus, sendPatch } = useScorebugSync({
    role: 'Broadcast Panel',
  });

  useEffect(() => {
    document.body.classList.add('control-panel-mode');
    return () => {
      document.body.classList.remove('control-panel-mode');
    };
  }, []);

  useEffect(() => {
    syncUiPreferencesFromServer(gameState.uiTheme, gameState.uiStyle);
  }, [gameState.uiTheme, gameState.uiStyle]);

  const bg = gameState.broadcastGraphics || {};
  const scorebugVisible = bg.scorebugVisible !== false;
  const leftLt = bg.leftLowerThird || {};
  const rightLt = bg.rightLowerThird || {};
  const standaloneLt = bg.standaloneLowerThird || {};
  const ov2 = bg.overlay2 || {};
  const ov3 = bg.overlay3 || {};

  const [activeTab, setActiveTab] = useState('studio');
  const [mainMonitorMode, setMainMonitorMode] = useState('crop'); // 'crop' | 'full'
  const [ov2PvwPeek, setOv2PvwPeek] = useState(true);
  const [ov3PvwPeek, setOv3PvwPeek] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);

  // Unified Studio cue state — any of the 6 formats can target Standalone, Away Wing, or Home Wing
  const [cueFormat, setCueFormat] = useState(() => standaloneLt.format || 'player_card');
  const [cueDestination, setCueDestination] = useState('standalone'); // 'standalone' | 'left_wing' | 'right_wing'
  const [cueTheme, setCueTheme] = useState(() => standaloneLt.theme || 'away');
  const [cuePosition, setCuePosition] = useState(() => standaloneLt.position || 'center');
  const [cueReplaceBug, setCueReplaceBug] = useState(() => standaloneLt.replaceScorebug !== false);
  const [cueAutoHide, setCueAutoHide] = useState(() => standaloneLt.autoHideSec || 0);
  const [formatDrafts, setFormatDrafts] = useState(() => {
    const initial = {};
    for (const fmt of STANDALONE_LT_FORMATS) {
      initial[fmt.id] = getFormatPayload(
        fmt.id,
        fmt.id === standaloneLt.format ? standaloneLt.payload : null,
      );
    }
    return initial;
  });

  const tabRefs = useRef([]);
  const autoHideTimersRef = useRef({
    leftLowerThird: null,
    rightLowerThird: null,
    standaloneLowerThird: null,
  });

  // OBS-style resizable panel layout (persisted in localStorage)
  const [layout, setLayout] = useState(loadPlayoutLayout);
  const [resizingAxis, setResizingAxis] = useState(null); // null | 'col' | 'row'
  const mvRef = useRef(null);
  const workspaceRef = useRef(null);
  const wingsRef = useRef(null);

  useEffect(() => {
    savePlayoutLayout(layout);
  }, [layout]);

  useEffect(() => {
    const clampToViewport = () => {
      const maxMvH = Math.min(
        PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max,
        Math.max(220, window.innerHeight - 280),
      );
      const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth;
      const maxRundownW = Math.min(
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max,
        Math.max(260, wsWidth - 520),
      );
      setLayout((prev) => {
        const nextMvH = Math.round(
          clampNumber(prev.multiviewerHeight, PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.min, maxMvH),
        );
        const nextRundownW = Math.round(
          clampNumber(prev.rundownWidth, PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min, maxRundownW),
        );
        if (nextMvH === prev.multiviewerHeight && nextRundownW === prev.rundownWidth) {
          return prev;
        }
        return { ...prev, multiviewerHeight: nextMvH, rundownWidth: nextRundownW };
      });
    };
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  const isLayoutModified = useMemo(() => !isDefaultPlayoutLayout(layout), [layout]);
  const mvTotalWeight = useMemo(
    () => layout.mvWeights.reduce((sum, w) => sum + w, 0) || 1,
    [layout.mvWeights],
  );

  const resetAllLayout = useCallback(() => {
    setLayout({
      ...DEFAULT_PLAYOUT_LAYOUT,
      mvWeights: [...DEFAULT_PLAYOUT_LAYOUT.mvWeights],
    });
  }, []);

  const handleResizeEnd = useCallback(() => setResizingAxis(null), []);

  const getMvTrackWidth = useCallback(
    () => Math.max(240, (mvRef.current?.clientWidth || 1200) - 58),
    [],
  );

  const getMaxMvHeight = useCallback(
    () =>
      Math.min(
        PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max,
        Math.max(220, window.innerHeight - 280),
      ),
    [],
  );

  const getMaxRundownWidth = useCallback(
    () =>
      Math.min(
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max,
        Math.max(260, (workspaceRef.current?.clientWidth || window.innerWidth) - 520),
      ),
    [],
  );

  const handleMvCardResizeStart = useCallback(() => {
    setResizingAxis('col');
    return { weights: layout.mvWeights, trackPx: getMvTrackWidth() };
  }, [layout.mvWeights, getMvTrackWidth]);

  const handleMvCardResizeDelta = useCallback((leftIdx, deltaPx, snap) => {
    setLayout((prev) => ({
      ...prev,
      mvWeights: resizeAdjacentWeights(snap.weights, leftIdx, deltaPx, snap.trackPx),
    }));
  }, []);

  const handleMvCardKeyboardDelta = useCallback(
    (leftIdx, deltaPx) => {
      const trackPx = getMvTrackWidth();
      setLayout((prev) => ({
        ...prev,
        mvWeights: resizeAdjacentWeights(prev.mvWeights, leftIdx, deltaPx, trackPx),
      }));
    },
    [getMvTrackWidth],
  );

  const resetMvWeights = useCallback(() => {
    setLayout((prev) => ({
      ...prev,
      mvWeights: [...DEFAULT_PLAYOUT_LAYOUT.mvWeights],
    }));
  }, []);

  useEffect(() => {
    const timers = autoHideTimersRef.current;
    return () => {
      for (const k of Object.keys(timers)) {
        if (timers[k]) clearTimeout(timers[k]);
      }
    };
  }, []);

  const clearTimer = (key) => {
    if (autoHideTimersRef.current[key]) {
      clearTimeout(autoHideTimersRef.current[key]);
      autoHideTimersRef.current[key] = null;
    }
  };

  const patchLowerThird = (key, partial, extraBg = null) => {
    sendPatch({
      broadcastGraphics: {
        ...(extraBg || {}),
        [key]: partial,
      },
    });
  };

  const patchStandalone = (partial) => {
    sendPatch({ broadcastGraphics: { standaloneLowerThird: partial } });
  };

  const patchOverlay = (slot, partial) => {
    sendPatch({ broadcastGraphics: { [slot]: partial } });
  };

  const toggleScorebugMaster = () => {
    sendPatch({ broadcastGraphics: { scorebugVisible: !scorebugVisible } });
  };

  const isStandaloneLive = Boolean(standaloneLt.visible);
  const isScorebugSuperseded =
    scorebugVisible && isStandaloneLive && standaloneLt.replaceScorebug !== false;

  const toggleSideAir = (key, current) => {
    clearTimer(key);
    const nextVisible = !current.visible;
    const extraBg =
      nextVisible && isScorebugSuperseded
        ? { standaloneLowerThird: { visible: false } }
        : nextVisible && !scorebugVisible
          ? { scorebugVisible: true }
          : null;
    if (extraBg?.standaloneLowerThird) clearTimer('standaloneLowerThird');
    patchLowerThird(key, { visible: nextVisible }, extraBg);
    if (nextVisible && current.autoHideSec > 0) {
      autoHideTimersRef.current[key] = setTimeout(() => {
        patchLowerThird(key, { visible: false });
      }, current.autoHideSec * 1000);
    }
  };

  const toggleBothWings = () => {
    const bothOpen = Boolean(leftLt.visible && rightLt.visible);
    const nextVisible = !bothOpen;
    clearTimer('leftLowerThird');
    clearTimer('rightLowerThird');
    const patchBg = {
      leftLowerThird: { visible: nextVisible },
      rightLowerThird: { visible: nextVisible },
    };
    if (nextVisible && isScorebugSuperseded) {
      clearTimer('standaloneLowerThird');
      patchBg.standaloneLowerThird = { visible: false };
    } else if (nextVisible && !scorebugVisible) {
      patchBg.scorebugVisible = true;
    }
    sendPatch({ broadcastGraphics: patchBg });
  };

  // Unified TAKE / OUT router: fire any of the 6 formats to Standalone, Away Wing, or Home Wing
  const takeFormatToDestination = (formatId, destination, forceOnAir = false) => {
    const draftPayload = formatDrafts[formatId] || getFormatPayload(formatId, null);

    if (destination === 'standalone') {
      clearTimer('standaloneLowerThird');
      const isSameLive = Boolean(standaloneLt.visible && standaloneLt.format === formatId);
      const nextVisible = forceOnAir ? true : !isSameLive;

      patchStandalone({
        visible: nextVisible,
        format: formatId,
        theme: cueTheme,
        position: cuePosition,
        replaceScorebug: cueReplaceBug,
        autoHideSec: cueAutoHide,
        payload: draftPayload,
      });

      if (nextVisible && cueAutoHide > 0) {
        autoHideTimersRef.current.standaloneLowerThird = setTimeout(() => {
          patchStandalone({ visible: false });
        }, cueAutoHide * 1000);
      }
      return;
    }

    // Integrated Wing Destination ('left_wing' | 'right_wing')
    const key = destination === 'right_wing' ? 'rightLowerThird' : 'leftLowerThird';
    const currentWing = destination === 'right_wing' ? rightLt : leftLt;
    const currentWingFormat = currentWing.format || 'player_card';
    clearTimer(key);

    const isSameWingLive = Boolean(currentWing.visible && currentWingFormat === formatId);
    const nextVisible = forceOnAir ? true : !isSameWingLive;

    if (!nextVisible) {
      patchLowerThird(key, { visible: false });
      return;
    }

    const wingPatch = buildWingPatchFromFormat(formatId, draftPayload, {
      visible: true,
      autoHideSec: cueAutoHide,
    });
    const extraBg = {};
    if (isStandaloneLive && standaloneLt.replaceScorebug !== false) {
      clearTimer('standaloneLowerThird');
      extraBg.standaloneLowerThird = { visible: false };
    }
    if (!scorebugVisible) {
      extraBg.scorebugVisible = true;
    }

    patchLowerThird(key, wingPatch, Object.keys(extraBg).length > 0 ? extraBg : null);

    if (cueAutoHide > 0) {
      autoHideTimersRef.current[key] = setTimeout(() => {
        patchLowerThird(key, { visible: false });
      }, cueAutoHide * 1000);
    }
  };

  const takeStandaloneOffAir = () => {
    clearTimer('standaloneLowerThird');
    patchStandalone({ visible: false });
  };

  const updateActiveDraft = (partial) => {
    const nextPayload = {
      ...(formatDrafts[cueFormat] || getFormatPayload(cueFormat, null)),
      ...partial,
    };
    setFormatDrafts((prev) => ({ ...prev, [cueFormat]: nextPayload }));

    if (cueDestination === 'standalone') {
      if (standaloneLt.visible && standaloneLt.format === cueFormat) {
        patchStandalone({ payload: nextPayload });
      }
    } else {
      const key = cueDestination === 'right_wing' ? 'rightLowerThird' : 'leftLowerThird';
      const currentWing = cueDestination === 'right_wing' ? rightLt : leftLt;
      if (currentWing.visible && (currentWing.format || 'player_card') === cueFormat) {
        patchLowerThird(key, buildWingPatchFromFormat(cueFormat, nextPayload));
      }
    }
  };

  const updateCueMeta = (meta) => {
    if (meta.theme !== undefined) setCueTheme(meta.theme);
    if (meta.position !== undefined) setCuePosition(meta.position);
    if (meta.replaceScorebug !== undefined) setCueReplaceBug(meta.replaceScorebug);
    if (meta.autoHideSec !== undefined) setCueAutoHide(meta.autoHideSec);

    if (cueDestination === 'standalone' && standaloneLt.visible && standaloneLt.format === cueFormat) {
      patchStandalone(meta);
    } else if (meta.autoHideSec !== undefined && cueDestination !== 'standalone') {
      const key = cueDestination === 'right_wing' ? 'rightLowerThird' : 'leftLowerThird';
      const currentWing = cueDestination === 'right_wing' ? rightLt : leftLt;
      if (currentWing.visible && (currentWing.format || 'player_card') === cueFormat) {
        patchLowerThird(key, { autoHideSec: meta.autoHideSec });
      }
    }
  };

  const resetActiveDraftSample = () => {
    const sample = getFormatPayload(cueFormat, DEFAULT_PAYLOAD_BY_FORMAT[cueFormat]);
    setFormatDrafts((prev) => ({ ...prev, [cueFormat]: sample }));
    if (cueDestination === 'standalone' && standaloneLt.visible && standaloneLt.format === cueFormat) {
      patchStandalone({ payload: sample });
    } else if (cueDestination !== 'standalone') {
      const key = cueDestination === 'right_wing' ? 'rightLowerThird' : 'leftLowerThird';
      const currentWing = cueDestination === 'right_wing' ? rightLt : leftLt;
      if (currentWing.visible && (currentWing.format || 'player_card') === cueFormat) {
        patchLowerThird(key, buildWingPatchFromFormat(cueFormat, sample));
      }
    }
  };

  const loadWingIntoStudio = (side) => {
    const wing = side === 'right' ? rightLt : leftLt;
    const fmt = wing.format || 'player_card';
    const extracted = extractWingFormatPayload(wing);
    setFormatDrafts((prev) => ({ ...prev, [fmt]: extracted }));
    setCueFormat(fmt);
    setCueDestination(side === 'right' ? 'right_wing' : 'left_wing');
    setCueAutoHide(wing.autoHideSec || 0);
    setActiveTab('studio');
  };

  const clearAllGraphics = () => {
    clearTimer('leftLowerThird');
    clearTimer('rightLowerThird');
    clearTimer('standaloneLowerThird');
    sendPatch({
      broadcastGraphics: {
        leftLowerThird: { visible: false },
        rightLowerThird: { visible: false },
        standaloneLowerThird: { visible: false },
        overlay2: { visible: false },
        overlay3: { visible: false },
      },
    });
  };

  const handleStudioHeadshotUpload = (file) => {
    if (!file) return;
    compressLogoFile(file, 360)
      .then((dataUrl) => updateActiveDraft({ headshot: dataUrl }))
      .catch(() => {});
  };

  const handleWingCardHeadshotUpload = (key, wingState, file) => {
    if (!file) return;
    compressLogoFile(file, 360)
      .then((dataUrl) => {
        const fmt = wingState.format || 'player_card';
        const nextPayload = { ...extractWingFormatPayload(wingState), headshot: dataUrl };
        patchLowerThird(key, buildWingPatchFromFormat(fmt, nextPayload));
      })
      .catch(() => {});
  };

  const copyUrl = async (key, path) => {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 2000);
    } catch {
      window.prompt('Copy URL:', url);
    }
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % INSPECTOR_TABS.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + INSPECTOR_TABS.length) % INSPECTOR_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = INSPECTOR_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(INSPECTOR_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const bothWingsOpen = Boolean(leftLt.visible && rightLt.visible);
  const anyGraphicsLive = Boolean(
    leftLt.visible || rightLt.visible || isStandaloneLive || ov2.visible || ov3.visible,
  );
  const isMainOutputActive = Boolean(scorebugVisible || isStandaloneLive);

  const activeDraftPayload = useMemo(
    () => formatDrafts[cueFormat] || getFormatPayload(cueFormat, null),
    [formatDrafts, cueFormat],
  );

  const isWingDestination = cueDestination === 'left_wing' || cueDestination === 'right_wing';
  const activeWingState = cueDestination === 'right_wing' ? rightLt : leftLt;
  const activeWingFormat = activeWingState.format || 'player_card';

  const isCurrentCueOnAir =
    cueDestination === 'standalone'
      ? Boolean(isStandaloneLive && standaloneLt.format === cueFormat)
      : Boolean(activeWingState.visible && activeWingFormat === cueFormat);

  const isDestinationBusyWithOther =
    cueDestination === 'standalone'
      ? Boolean(isStandaloneLive && standaloneLt.format !== cueFormat)
      : Boolean(activeWingState.visible && activeWingFormat !== cueFormat);

  const pvwStandaloneConfig = useMemo(
    () => ({
      visible: true,
      format: cueFormat,
      theme: cueTheme,
      position: cuePosition,
      replaceScorebug: cueReplaceBug,
      payload: activeDraftPayload,
    }),
    [cueFormat, cueTheme, cuePosition, cueReplaceBug, activeDraftPayload],
  );

  const pvwWingConfig = useMemo(
    () => buildWingPatchFromFormat(cueFormat, activeDraftPayload, { visible: true }),
    [cueFormat, activeDraftPayload],
  );

  const awayName = gameState.leftTeam?.name || 'AWAY';
  const homeName = gameState.rightTeam?.name || 'HOME';
  const leftWingFormatShort = getFormatMeta(leftLt.format).shortLabel.toUpperCase();
  const rightWingFormatShort = getFormatMeta(rightLt.format).shortLabel.toUpperCase();

  const studioTakeLabel = (() => {
    if (cueDestination === 'standalone') {
      if (isCurrentCueOnAir) return '■ TAKE L3 OFF AIR';
      if (isDestinationBusyWithOther) return '⇄ SWITCH L3 ON AIR';
      return '▶ TAKE L3 ON AIR';
    }
    const label = cueDestination === 'left_wing' ? 'AWAY WING' : 'HOME WING';
    if (isCurrentCueOnAir) return `■ SLIDE ${label} OUT`;
    if (isDestinationBusyWithOther) return `⇄ SWITCH ${label}`;
    return `▶ SLIDE ${label} IN`;
  })();

  const renderDualWingCard = (key, lt, sideLabel, teamData, flexWeight = 50) => {
    const isRight = key === 'rightLowerThird';
    const currentFmt = lt.format || 'player_card';
    const extractedPayload = extractWingFormatPayload(lt);

    const handleWingFormatChange = (nextFmt) => {
      const nextPayload =
        nextFmt === currentFmt
          ? extractedPayload
          : formatDrafts[nextFmt] || DEFAULT_PAYLOAD_BY_FORMAT[nextFmt];
      patchLowerThird(key, buildWingPatchFromFormat(nextFmt, nextPayload));
    };

    const handleWingFieldUpdate = (partial) => {
      const nextPayload = { ...extractedPayload, ...partial };
      patchLowerThird(key, buildWingPatchFromFormat(currentFmt, nextPayload));
    };

    const handleWingSample = () => {
      const sample = getFormatPayload(currentFmt, DEFAULT_PAYLOAD_BY_FORMAT[currentFmt]);
      patchLowerThird(key, buildWingPatchFromFormat(currentFmt, sample));
    };

    return (
      <div
        className="po-wing-card"
        style={{
          '--po-team-accent': teamData?.colorMain || '#1d4ed8',
          flex: `${flexWeight} 1 0`,
        }}
      >
        <div className="po-wing-head">
          <div className="po-wing-title">
            <span className="po-swatch" />
            <strong>
              {sideLabel} · {teamData?.name || sideLabel} Wing
            </strong>
            <span className={`po-tally-chip ${lt.visible ? 'is-live' : ''}`}>
              {lt.visible ? '● ON AIR' : 'OFF'}
            </span>
          </div>
          <div className="po-toolbar-actions">
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={() => loadWingIntoStudio(isRight ? 'right' : 'left')}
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
              onClick={() => toggleSideAir(key, lt)}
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
              onChange={(e) => patchLowerThird(key, { autoHideSec: Number(e.target.value) })}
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
          onUploadHeadshot={(file) => handleWingCardHeadshotUpload(key, lt, file)}
          gameState={gameState}
          isWingMode
          compact
        />
      </div>
    );
  };

  const renderOverlayEditor = (slot, slotState, label, routePath) => {
    const payload = slotState.payload || {};
    const updatePayload = (partial) =>
      patchOverlay(slot, { payload: { ...payload, ...partial } });

    return (
      <div className="po-ov-editor">
        <div className="po-ov-toolbar">
          <div className="po-wing-title">
            <strong>{label}</strong>
            <span className={`po-tally-chip ${slotState.visible ? 'is-live' : ''}`}>
              {slotState.visible ? '● ON AIR' : 'STANDBY'}
            </span>
          </div>
          <div className="po-toolbar-actions">
            <button
              type="button"
              className="po-btn po-btn-sm"
              onClick={() => copyUrl(slot, routePath)}
            >
              {copiedKey === slot ? '✓ Copied' : `⎘ ${routePath}`}
            </button>
            <a href={routePath} target="_blank" rel="noopener noreferrer" className="po-btn po-btn-sm">
              ↗ Open
            </a>
            <button
              type="button"
              className={`po-btn po-btn-sm ${slotState.visible ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => patchOverlay(slot, { visible: !slotState.visible })}
            >
              {slotState.visible ? '■ TAKE OFF AIR' : '▶ TAKE ON AIR'}
            </button>
          </div>
        </div>

        <div className="po-grid-4">
          <label className="po-field po-span-2">
            <span>Graphic Template</span>
            <select
              className="po-input"
              value={slotState.template || 'lineups'}
              onChange={(e) => patchOverlay(slot, { template: e.target.value })}
            >
              {OVERLAY_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="po-field po-span-2">
            <span>Header Title</span>
            <input
              className="po-input"
              value={slotState.title || ''}
              placeholder="e.g. STARTING LINEUPS"
              onChange={(e) => patchOverlay(slot, { title: e.target.value })}
            />
          </label>
        </div>

        {slotState.template === 'lineups' && (
          <div className="po-grid-2">
            <label className="po-field">
              <span>{awayName} Lineup (1 per line)</span>
              <textarea
                className="po-input po-textarea"
                rows={5}
                value={payload.awayLineup || ''}
                placeholder={'#0 J. SANTOS\n#7 M. REYES\n#11 C. CRUZ\n#23 D. GARCIA\n#34 R. MENDOZA'}
                onChange={(e) => updatePayload({ awayLineup: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>{homeName} Lineup (1 per line)</span>
              <textarea
                className="po-input po-textarea"
                rows={5}
                value={payload.homeLineup || ''}
                placeholder={'#1 A. LIM\n#5 K. TAN\n#10 L. AQUINO\n#15 P. BAUTISTA\n#24 T. VILLANUEVA'}
                onChange={(e) => updatePayload({ homeLineup: e.target.value })}
              />
            </label>
          </div>
        )}

        {slotState.template === 'team_stats' && (
          <div className="po-grid-6">
            <label className="po-field po-span-2">
              <span>{awayName} FG%</span>
              <input
                className="po-input"
                value={payload.awayFg || ''}
                placeholder="48% (24/50)"
                onChange={(e) => updatePayload({ awayFg: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{awayName} 3PT%</span>
              <input
                className="po-input"
                value={payload.away3pt || ''}
                placeholder="36% (8/22)"
                onChange={(e) => updatePayload({ away3pt: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{awayName} REB</span>
              <input
                className="po-input"
                value={payload.awayReb || ''}
                placeholder="34"
                onChange={(e) => updatePayload({ awayReb: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{homeName} FG%</span>
              <input
                className="po-input"
                value={payload.homeFg || ''}
                placeholder="51% (26/51)"
                onChange={(e) => updatePayload({ homeFg: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{homeName} 3PT%</span>
              <input
                className="po-input"
                value={payload.home3pt || ''}
                placeholder="40% (10/25)"
                onChange={(e) => updatePayload({ home3pt: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{homeName} REB</span>
              <input
                className="po-input"
                value={payload.homeReb || ''}
                placeholder="31"
                onChange={(e) => updatePayload({ homeReb: e.target.value })}
              />
            </label>
          </div>
        )}

        {slotState.template === 'shot_chart' && (
          <div className="po-grid-2">
            <label className="po-field">
              <span>Team Focus</span>
              <select
                className="po-input"
                value={payload.team || 'left'}
                onChange={(e) => updatePayload({ team: e.target.value })}
              >
                <option value="left">{awayName}</option>
                <option value="right">{homeName}</option>
              </select>
            </label>
            <label className="po-field">
              <span>Caption / Note</span>
              <input
                className="po-input"
                value={payload.caption || ''}
                placeholder="e.g. 1st Half Shooting"
                onChange={(e) => updatePayload({ caption: e.target.value })}
              />
            </label>
          </div>
        )}

        {slotState.template === 'player_card' && (
          <>
            <div className="po-grid-6">
              <label className="po-field po-span-2">
                <span>Team</span>
                <select
                  className="po-input"
                  value={payload.team || 'left'}
                  onChange={(e) => updatePayload({ team: e.target.value })}
                >
                  <option value="left">{awayName}</option>
                  <option value="right">{homeName}</option>
                </select>
              </label>
              <label className="po-field">
                <span>Jersey #</span>
                <input
                  className="po-input"
                  value={payload.playerNumber || ''}
                  placeholder="23"
                  onChange={(e) => updatePayload({ playerNumber: e.target.value })}
                />
              </label>
              <label className="po-field po-span-3">
                <span>Player Name</span>
                <input
                  className="po-input"
                  value={payload.playerName || ''}
                  placeholder="J. SANTOS"
                  onChange={(e) => updatePayload({ playerName: e.target.value })}
                />
              </label>
            </div>
            <div className="po-grid-4">
              {['pts', 'reb', 'ast', 'fg'].map((k) => (
                <label key={k} className="po-field">
                  <span>{k.toUpperCase()}</span>
                  <input
                    className="po-input"
                    value={payload[k] || ''}
                    onChange={(e) => updatePayload({ [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="po-desk" data-resizing={resizingAxis || undefined}>
      {/* Master Broadcast Playout Transport Bar */}
      <header className="po-topbar">
        <div className="po-brand">
          <img src={mainLogoAsset} alt="KGJL Logo" className="po-logo" />
          <div className="po-brand-text">
            <h1 className="po-title">KGJL PLAYOUT</h1>
            <span className="po-subtitle">BROADCAST GRAPHICS &amp; MULTIVIEWER</span>
          </div>
          <div className="po-telemetry-strip" aria-label="Live game status">
            <span className="po-tel-team">
              <i style={{ background: gameState.leftTeam?.colorMain || '#73110a' }} />
              {awayName} <strong>{gameState.leftTeam?.score ?? 0}</strong>
            </span>
            <span className="po-tel-sep">—</span>
            <span className="po-tel-team">
              <strong>{gameState.rightTeam?.score ?? 0}</strong> {homeName}
              <i style={{ background: gameState.rightTeam?.colorSecondary || '#0a285b' }} />
            </span>
            <span className="po-tel-clock">
              {gameState.period} · {formatGameClock(gameState.gameTimeMs)}
              {gameState.shotClockMs >= 0
                ? ` · SC ${formatShotClock(gameState.shotClockMs, gameState.shotClockTenthsMode)}`
                : ''}
            </span>
          </div>
        </div>

        {/* Live Broadcast Tally Lamp Rack */}
        <div className="po-tally-rack" aria-label="Live channel tallies">
          <span
            className={`po-lamp ${
              isScorebugSuperseded ? 'is-amber' : scorebugVisible ? 'is-live' : ''
            }`}
            title={
              isScorebugSuperseded
                ? 'Scorebug temporarily replaced by Standalone Lower-Third'
                : scorebugVisible
                  ? 'Scorebug ON AIR'
                  : 'Scorebug OFF AIR'
            }
          >
            BUG
          </span>
          <span className={`po-lamp ${leftLt.visible ? 'is-live' : ''}`}>L-WING</span>
          <span className={`po-lamp ${rightLt.visible ? 'is-live' : ''}`}>R-WING</span>
          <span className={`po-lamp ${isStandaloneLive ? 'is-live' : ''}`}>L3</span>
          <span className={`po-lamp ${ov2.visible ? 'is-live' : ''}`}>OV2</span>
          <span className={`po-lamp ${ov3.visible ? 'is-live' : ''}`}>OV3</span>
        </div>

        <div className="po-topbar-right">
          <button
            type="button"
            className={`po-btn po-btn-master ${scorebugVisible ? 'is-on' : 'is-off'}`}
            onClick={toggleScorebugMaster}
          >
            <span className="po-led" />
            {scorebugVisible ? 'SCOREBUG: ON AIR' : 'SCOREBUG: OFF AIR'}
          </button>
          <span className={`po-conn-pill is-${connectionStatus}`}>
            {connectionStatus === 'connected' ? '● SYNC' : connectionStatus}
          </span>
          <button
            type="button"
            className="po-btn po-btn-sm"
            onClick={resetAllLayout}
            disabled={!isLayoutModified}
            title="Reset all panel sizes to default (or double-click any divider)"
          >
            ↺ Layout
          </button>
          <a href="/" className="po-btn po-btn-sm">
            ← Scorekeeper
          </a>
          <button
            type="button"
            className="po-btn po-btn-sm po-btn-panic"
            onClick={clearAllGraphics}
            disabled={!anyGraphicsLive}
            title="Take all lower-thirds & secondary overlays off air"
          >
            ✕ CLEAR GFX
          </button>
        </div>
      </header>

      {/* Upper Multi-Viewer Output Wall (ALL 4 Broadcast Outputs Live, OBS-Resizable) */}
      <section
        ref={mvRef}
        className="po-multiviewer"
        style={{ height: `${layout.multiviewerHeight}px` }}
        aria-label="Live Multi-Viewer Outputs"
      >
        {/* PGM 1: /MainOverlay (4K Scorebug + Wings + Standalone L3) */}
        <article
          className={`mv-card mv-card-hero ${isMainOutputActive ? 'is-on-air' : ''}`}
          style={{ flex: `${layout.mvWeights[0]} 1 0` }}
        >
          <div className="mv-bezel-top">
            <div className="mv-id">
              <span className={`mv-tally-dot ${isMainOutputActive ? 'is-live' : ''}`} />
              <strong>PGM 1</strong>
              <span className="mv-route">/MainOverlay · 4K</span>
            </div>
            <div className="mv-bezel-tools">
              <div className="mv-seg">
                <button
                  type="button"
                  aria-pressed={mainMonitorMode === 'crop'}
                  className={mainMonitorMode === 'crop' ? 'is-active' : ''}
                  onClick={() => setMainMonitorMode('crop')}
                >
                  L3 Crop
                </button>
                <button
                  type="button"
                  aria-pressed={mainMonitorMode === 'full'}
                  className={mainMonitorMode === 'full' ? 'is-active' : ''}
                  onClick={() => setMainMonitorMode('full')}
                >
                  16:9 Full
                </button>
              </div>
              <button
                type="button"
                className="mv-mini-btn"
                onClick={() => copyUrl('main', '/MainOverlay')}
              >
                {copiedKey === 'main' ? '✓' : '⎘'}
              </button>
              <a
                href="/MainOverlay"
                target="_blank"
                rel="noopener noreferrer"
                className="mv-mini-btn"
                title="Open /MainOverlay"
              >
                ↗
              </a>
            </div>
          </div>
          <MainOverlayMonitor gameState={gameState} cropMode={mainMonitorMode} />
          <div className="mv-bezel-foot">
            <span className="mv-status-txt">
              {isStandaloneLive
                ? `L3 ON AIR: ${getFormatMeta(standaloneLt.format).shortLabel.toUpperCase()} (${(standaloneLt.theme || 'away').toUpperCase()} · ${(standaloneLt.position || 'center').toUpperCase()})`
                : !scorebugVisible
                  ? 'SCOREBUG OFF AIR'
                  : bothWingsOpen
                    ? `BUG + L: ${leftWingFormatShort} · R: ${rightWingFormatShort}`
                    : leftLt.visible
                      ? `BUG + AWAY WING: ${leftWingFormatShort}`
                      : rightLt.visible
                        ? `BUG + HOME WING: ${rightWingFormatShort}`
                        : 'COMPACT SCOREBUG ON AIR'}
            </span>
            <div className="mv-foot-btns">
              {leftLt.visible && (
                <button
                  type="button"
                  className="po-btn po-btn-xs po-btn-danger"
                  onClick={() => toggleSideAir('leftLowerThird', leftLt)}
                >
                  L-Wing OUT
                </button>
              )}
              {rightLt.visible && (
                <button
                  type="button"
                  className="po-btn po-btn-xs po-btn-danger"
                  onClick={() => toggleSideAir('rightLowerThird', rightLt)}
                >
                  R-Wing OUT
                </button>
              )}
              {isStandaloneLive && (
                <button
                  type="button"
                  className="po-btn po-btn-xs po-btn-danger"
                  onClick={takeStandaloneOffAir}
                >
                  L3 OUT
                </button>
              )}
              <button
                type="button"
                className={`po-btn po-btn-xs ${scorebugVisible ? 'po-btn-danger' : 'po-btn-primary'}`}
                onClick={toggleScorebugMaster}
              >
                {scorebugVisible ? 'Bug OUT' : 'Bug IN'}
              </button>
            </div>
          </div>
        </article>

        <PanelSplitter
          orientation="vertical"
          label="Resize PGM 1 and PGM 2 monitor widths"
          value={Math.round((layout.mvWeights[0] / mvTotalWeight) * 100)}
          min={10}
          max={80}
          onDragStart={handleMvCardResizeStart}
          onDragDelta={(delta, snap) => handleMvCardResizeDelta(0, delta, snap)}
          onDragEnd={handleResizeEnd}
          onKeyboardDelta={(delta) => handleMvCardKeyboardDelta(0, delta)}
          onReset={resetMvWeights}
        />

        {/* PGM 2: /Overlay2 */}
        <article
          className={`mv-card ${ov2.visible ? 'is-on-air' : ''}`}
          style={{ flex: `${layout.mvWeights[1]} 1 0` }}
          onClick={() => setActiveTab('overlay2')}
        >
          <div className="mv-bezel-top">
            <div className="mv-id">
              <span className={`mv-tally-dot ${ov2.visible ? 'is-live' : ''}`} />
              <strong>PGM 2</strong>
              <span className="mv-route">/Overlay2</span>
            </div>
            <div className="mv-bezel-tools" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                aria-pressed={ov2PvwPeek}
                className={`mv-mini-btn ${ov2PvwPeek ? 'is-active' : ''}`}
                onClick={() => setOv2PvwPeek((v) => !v)}
                title="Toggle Standby Graphic Preview"
              >
                PVW
              </button>
              <button
                type="button"
                className="mv-mini-btn"
                onClick={() => copyUrl('overlay2', '/Overlay2')}
              >
                {copiedKey === 'overlay2' ? '✓' : '⎘'}
              </button>
              <a
                href="/Overlay2"
                target="_blank"
                rel="noopener noreferrer"
                className="mv-mini-btn"
              >
                ↗
              </a>
            </div>
          </div>
          <SecondaryOutputMonitor gameState={gameState} slot="overlay2" showPvw={ov2PvwPeek} />
          <div className="mv-bezel-foot" onClick={(e) => e.stopPropagation()}>
            <span className="mv-status-txt">
              {OVERLAY_TEMPLATES.find((t) => t.id === ov2.template)?.label || 'Lineups'}
            </span>
            <button
              type="button"
              className={`po-btn po-btn-xs ${ov2.visible ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => patchOverlay('overlay2', { visible: !ov2.visible })}
            >
              {ov2.visible ? '■ OUT' : '▶ TAKE'}
            </button>
          </div>
        </article>

        <PanelSplitter
          orientation="vertical"
          label="Resize PGM 2 and PGM 3 monitor widths"
          value={Math.round((layout.mvWeights[1] / mvTotalWeight) * 100)}
          min={10}
          max={80}
          onDragStart={handleMvCardResizeStart}
          onDragDelta={(delta, snap) => handleMvCardResizeDelta(1, delta, snap)}
          onDragEnd={handleResizeEnd}
          onKeyboardDelta={(delta) => handleMvCardKeyboardDelta(1, delta)}
          onReset={resetMvWeights}
        />

        {/* PGM 3: /Overlay3 */}
        <article
          className={`mv-card ${ov3.visible ? 'is-on-air' : ''}`}
          style={{ flex: `${layout.mvWeights[2]} 1 0` }}
          onClick={() => setActiveTab('overlay3')}
        >
          <div className="mv-bezel-top">
            <div className="mv-id">
              <span className={`mv-tally-dot ${ov3.visible ? 'is-live' : ''}`} />
              <strong>PGM 3</strong>
              <span className="mv-route">/Overlay3</span>
            </div>
            <div className="mv-bezel-tools" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                aria-pressed={ov3PvwPeek}
                className={`mv-mini-btn ${ov3PvwPeek ? 'is-active' : ''}`}
                onClick={() => setOv3PvwPeek((v) => !v)}
                title="Toggle Standby Graphic Preview"
              >
                PVW
              </button>
              <button
                type="button"
                className="mv-mini-btn"
                onClick={() => copyUrl('overlay3', '/Overlay3')}
              >
                {copiedKey === 'overlay3' ? '✓' : '⎘'}
              </button>
              <a
                href="/Overlay3"
                target="_blank"
                rel="noopener noreferrer"
                className="mv-mini-btn"
              >
                ↗
              </a>
            </div>
          </div>
          <SecondaryOutputMonitor gameState={gameState} slot="overlay3" showPvw={ov3PvwPeek} />
          <div className="mv-bezel-foot" onClick={(e) => e.stopPropagation()}>
            <span className="mv-status-txt">
              {OVERLAY_TEMPLATES.find((t) => t.id === ov3.template)?.label || 'Shot Chart'}
            </span>
            <button
              type="button"
              className={`po-btn po-btn-xs ${ov3.visible ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => patchOverlay('overlay3', { visible: !ov3.visible })}
            >
              {ov3.visible ? '■ OUT' : '▶ TAKE'}
            </button>
          </div>
        </article>

        <PanelSplitter
          orientation="vertical"
          label="Resize PGM 3 and AUX monitor widths"
          value={Math.round((layout.mvWeights[2] / mvTotalWeight) * 100)}
          min={10}
          max={80}
          onDragStart={handleMvCardResizeStart}
          onDragDelta={(delta, snap) => handleMvCardResizeDelta(2, delta, snap)}
          onDragEnd={handleResizeEnd}
          onKeyboardDelta={(delta) => handleMvCardKeyboardDelta(2, delta)}
          onReset={resetMvWeights}
        />

        {/* AUX: /TVScoreboard */}
        <article
          className="mv-card mv-card-aux"
          style={{ flex: `${layout.mvWeights[3]} 1 0` }}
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
                onClick={() => copyUrl('tv', '/TVScoreboard')}
              >
                {copiedKey === 'tv' ? '✓' : '⎘'}
              </button>
              <a
                href="/TVScoreboard"
                target="_blank"
                rel="noopener noreferrer"
                className="mv-mini-btn"
              >
                ↗
              </a>
            </div>
          </div>
          <TvOutputMonitor gameState={gameState} />
          <div className="mv-bezel-foot">
            <span className="mv-status-txt">ARENA LED / HDMI DISPLAY</span>
            <span className="mv-aux-pill">LIVE</span>
          </div>
        </article>
      </section>

      {/* OBS-Style Horizontal Divider between Multi-Viewer Wall and Workspace */}
      <PanelSplitter
        orientation="horizontal"
        className="po-splitter-wall"
        label="Resize Multi-Viewer wall height"
        value={layout.multiviewerHeight}
        min={PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.min}
        max={PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max}
        onDragStart={() => {
          setResizingAxis('row');
          return layout.multiviewerHeight;
        }}
        onDragDelta={(delta, startH) => {
          const nextH = Math.round(
            clampNumber(
              startH + delta,
              PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.min,
              getMaxMvHeight(),
            ),
          );
          setLayout((prev) =>
            prev.multiviewerHeight === nextH ? prev : { ...prev, multiviewerHeight: nextH },
          );
        }}
        onDragEnd={handleResizeEnd}
        onKeyboardDelta={(delta) => {
          const maxH = getMaxMvHeight();
          setLayout((prev) => ({
            ...prev,
            multiviewerHeight: Math.round(
              clampNumber(
                prev.multiviewerHeight + delta,
                PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.min,
                maxH,
              ),
            ),
          }));
        }}
        onReset={() =>
          setLayout((prev) => ({
            ...prev,
            multiviewerHeight: DEFAULT_PLAYOUT_LAYOUT.multiviewerHeight,
          }))
        }
      />

      {/* Lower Playout Control Area: Left Rundown Cue Rail + Splitter + Right Tabbed Inspector */}
      <div ref={workspaceRef} className="po-workspace">
        {/* Left Playout Rundown Stack (1-Click Broadcast Triggers) */}
        <aside
          className="po-rundown"
          style={{ width: `${layout.rundownWidth}px` }}
          aria-label="Playout Cue Stack"
        >
          <div className="po-rundown-group">
            <div className="po-group-label">SCOREBUG &amp; LIVE WINGS</div>
            <div className={`po-cue-row ${scorebugVisible && !isScorebugSuperseded ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => setActiveTab('wings')}
              >
                <span className="po-cue-name">Master Scorebug</span>
                <span className="po-cue-meta">
                  {isScorebugSuperseded
                    ? 'Faded out (L3 active)'
                    : scorebugVisible
                      ? 'Animated IN · All states'
                      : 'Animated OUT'}
                </span>
              </button>
              <button
                type="button"
                className={`po-take-btn ${scorebugVisible ? 'is-out' : 'is-in'}`}
                onClick={toggleScorebugMaster}
              >
                {scorebugVisible ? 'OUT' : 'IN'}
              </button>
            </div>

            <div className={`po-cue-row ${leftLt.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => loadWingIntoStudio('left')}
                title="Load Away Wing into Studio PVW"
              >
                <span className="po-cue-name">Away Wing ({awayName})</span>
                <span className="po-cue-meta">{getWingCueSummary(leftLt)}</span>
              </button>
              <button
                type="button"
                className={`po-take-btn ${leftLt.visible ? 'is-out' : 'is-in'}`}
                onClick={() => toggleSideAir('leftLowerThird', leftLt)}
              >
                {leftLt.visible ? 'OUT' : 'TAKE'}
              </button>
            </div>

            <div className={`po-cue-row ${rightLt.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => loadWingIntoStudio('right')}
                title="Load Home Wing into Studio PVW"
              >
                <span className="po-cue-name">Home Wing ({homeName})</span>
                <span className="po-cue-meta">{getWingCueSummary(rightLt)}</span>
              </button>
              <button
                type="button"
                className={`po-take-btn ${rightLt.visible ? 'is-out' : 'is-in'}`}
                onClick={() => toggleSideAir('rightLowerThird', rightLt)}
              >
                {rightLt.visible ? 'OUT' : 'TAKE'}
              </button>
            </div>

            <button
              type="button"
              className="po-btn po-btn-sm po-btn-full"
              onClick={toggleBothWings}
            >
              {bothWingsOpen ? '■ Slide Both Wings Out' : '⇄ Slide Both Wings In'}
            </button>
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">LOWER-THIRD FORMATS (6)</span>
              <span className="po-group-hint">L · L3 · R</span>
            </div>
            {STANDALONE_LT_FORMATS.map((fmt) => {
              const isLiveL3 = Boolean(isStandaloneLive && standaloneLt.format === fmt.id);
              const isLiveLeft = Boolean(leftLt.visible && (leftLt.format || 'player_card') === fmt.id);
              const isLiveRight = Boolean(rightLt.visible && (rightLt.format || 'player_card') === fmt.id);
              const isAnyLive = isLiveL3 || isLiveLeft || isLiveRight;
              const isSelected = activeTab === 'studio' && cueFormat === fmt.id;

              const liveBadges = [
                isLiveLeft ? 'L-WING' : '',
                isLiveL3 ? 'L3' : '',
                isLiveRight ? 'R-WING' : '',
              ].filter(Boolean);

              return (
                <div
                  key={fmt.id}
                  className={`po-cue-row ${isAnyLive ? 'is-live' : ''} ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="po-cue-info"
                    onClick={() => {
                      setActiveTab('studio');
                      setCueFormat(fmt.id);
                    }}
                  >
                    <span className="po-cue-name">{fmt.label}</span>
                    <span className="po-cue-meta">
                      {liveBadges.length > 0
                        ? `ON AIR · ${liveBadges.join(' + ')}`
                        : `Cue · ${
                            cueDestination === 'standalone'
                              ? `L3 (${cueTheme.toUpperCase()})`
                              : cueDestination === 'left_wing'
                                ? `${awayName} Wing`
                                : `${homeName} Wing`
                          }`}
                    </span>
                  </button>
                  <div className="po-dest-triggers">
                    <button
                      type="button"
                      className={`po-dest-btn ${isLiveLeft ? 'is-out' : ''}`}
                      title={isLiveLeft ? `Slide ${fmt.shortLabel} out of Away Wing` : `Send ${fmt.shortLabel} to Away Wing`}
                      onClick={() => {
                        setCueFormat(fmt.id);
                        setCueDestination('left_wing');
                        takeFormatToDestination(fmt.id, 'left_wing');
                      }}
                    >
                      L
                    </button>
                    <button
                      type="button"
                      className={`po-dest-btn is-mid ${isLiveL3 ? 'is-out' : ''}`}
                      title={isLiveL3 ? `Take ${fmt.shortLabel} Standalone OFF AIR` : `Take ${fmt.shortLabel} as Standalone L3`}
                      onClick={() => {
                        setCueFormat(fmt.id);
                        setCueDestination('standalone');
                        takeFormatToDestination(fmt.id, 'standalone');
                      }}
                    >
                      L3
                    </button>
                    <button
                      type="button"
                      className={`po-dest-btn ${isLiveRight ? 'is-out' : ''}`}
                      title={isLiveRight ? `Slide ${fmt.shortLabel} out of Home Wing` : `Send ${fmt.shortLabel} to Home Wing`}
                      onClick={() => {
                        setCueFormat(fmt.id);
                        setCueDestination('right_wing');
                        takeFormatToDestination(fmt.id, 'right_wing');
                      }}
                    >
                      R
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label">SECONDARY OVERLAYS</div>
            <div className={`po-cue-row ${ov2.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => setActiveTab('overlay2')}
              >
                <span className="po-cue-name">Overlay 2 (/Overlay2)</span>
                <span className="po-cue-meta">
                  {OVERLAY_TEMPLATES.find((t) => t.id === ov2.template)?.label || ov2.template}
                </span>
              </button>
              <button
                type="button"
                className={`po-take-btn ${ov2.visible ? 'is-out' : 'is-in'}`}
                onClick={() => patchOverlay('overlay2', { visible: !ov2.visible })}
              >
                {ov2.visible ? 'OUT' : 'TAKE'}
              </button>
            </div>

            <div className={`po-cue-row ${ov3.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => setActiveTab('overlay3')}
              >
                <span className="po-cue-name">Overlay 3 (/Overlay3)</span>
                <span className="po-cue-meta">
                  {OVERLAY_TEMPLATES.find((t) => t.id === ov3.template)?.label || ov3.template}
                </span>
              </button>
              <button
                type="button"
                className={`po-take-btn ${ov3.visible ? 'is-out' : 'is-in'}`}
                onClick={() => patchOverlay('overlay3', { visible: !ov3.visible })}
              >
                {ov3.visible ? 'OUT' : 'TAKE'}
              </button>
            </div>
          </div>
        </aside>

        {/* OBS-Style Vertical Divider between Cue Rundown Rail and Graphic Inspector */}
        <PanelSplitter
          orientation="vertical"
          label="Resize Cue Rundown and Graphic Inspector widths"
          value={layout.rundownWidth}
          min={PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min}
          max={PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max}
          onDragStart={() => {
            setResizingAxis('col');
            return layout.rundownWidth;
          }}
          onDragDelta={(delta, startW) => {
            const nextW = Math.round(
              clampNumber(
                startW + delta,
                PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min,
                getMaxRundownWidth(),
              ),
            );
            setLayout((prev) =>
              prev.rundownWidth === nextW ? prev : { ...prev, rundownWidth: nextW },
            );
          }}
          onDragEnd={handleResizeEnd}
          onKeyboardDelta={(delta) => {
            const maxW = getMaxRundownWidth();
            setLayout((prev) => ({
              ...prev,
              rundownWidth: Math.round(
                clampNumber(
                  prev.rundownWidth + delta,
                  PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min,
                  maxW,
                ),
              ),
            }));
          }}
          onReset={() =>
            setLayout((prev) => ({
              ...prev,
              rundownWidth: DEFAULT_PLAYOUT_LAYOUT.rundownWidth,
            }))
          }
        />

        {/* Right Playout Graphic Inspector */}
        <section className="po-inspector" aria-label="Graphic Inspector">
          <div className="po-tablist" role="tablist" aria-label="Broadcast graphic decks">
            {INSPECTOR_TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`po-tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  className="po-tab"
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            className="po-tabpanel"
            role="tabpanel"
            aria-labelledby={`po-tab-${activeTab}`}
          >
            {activeTab === 'studio' && (
              <div className="po-standalone-inspector">
                {/* Live PVW Stage — dynamically shows Standalone L3 OR Integrated Scorebug Wing */}
                <div
                  className={`po-pvw-box ${isCurrentCueOnAir ? 'is-live' : ''}`}
                  style={{ '--po-pvw-h': `${layout.pvwHeight}px` }}
                >
                  <div className="po-pvw-bar">
                    <div className="po-pvw-id">
                      <span className={`po-pvw-tag ${isCurrentCueOnAir ? 'is-pgm' : 'is-pvw'}`}>
                        {isCurrentCueOnAir
                          ? `● PGM · ${
                              cueDestination === 'standalone'
                                ? 'STANDALONE'
                                : cueDestination === 'left_wing'
                                  ? 'AWAY WING'
                                  : 'HOME WING'
                            }`
                          : `PVW · ${
                              cueDestination === 'standalone'
                                ? 'STANDALONE'
                                : cueDestination === 'left_wing'
                                  ? 'AWAY WING'
                                  : 'HOME WING'
                            }`}
                      </span>
                      <strong>{getFormatMeta(cueFormat).label}</strong>
                      <span className="po-pvw-desc">{getFormatMeta(cueFormat).description}</span>
                    </div>
                    <div className="po-pvw-actions">
                      <button
                        type="button"
                        className="po-btn po-btn-xs"
                        onClick={resetActiveDraftSample}
                      >
                        ↺ Sample Data
                      </button>
                      <button
                        type="button"
                        className={`po-btn po-btn-sm ${
                          isCurrentCueOnAir ? 'po-btn-danger' : 'po-btn-primary'
                        }`}
                        onClick={() => takeFormatToDestination(cueFormat, cueDestination)}
                      >
                        {studioTakeLabel}
                      </button>
                    </div>
                  </div>
                  {cueDestination === 'standalone' ? (
                    <StandaloneLowerThirdPreview gameState={gameState} config={pvwStandaloneConfig} />
                  ) : (
                    <WingLowerThirdPreview
                      gameState={gameState}
                      side={cueDestination === 'right_wing' ? 'right' : 'left'}
                      wingConfig={pvwWingConfig}
                    />
                  )}
                  <PanelSplitter
                    orientation="horizontal"
                    className="po-splitter-pvw"
                    label="Resize Live Preview stage height"
                    value={layout.pvwHeight}
                    min={PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min}
                    max={PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max}
                    onDragStart={() => {
                      setResizingAxis('row');
                      return layout.pvwHeight;
                    }}
                    onDragDelta={(delta, startH) => {
                      const nextH = Math.round(
                        clampNumber(
                          startH + delta,
                          PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min,
                          PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max,
                        ),
                      );
                      setLayout((prev) =>
                        prev.pvwHeight === nextH ? prev : { ...prev, pvwHeight: nextH },
                      );
                    }}
                    onDragEnd={handleResizeEnd}
                    onKeyboardDelta={(delta) => {
                      setLayout((prev) => ({
                        ...prev,
                        pvwHeight: Math.round(
                          clampNumber(
                            prev.pvwHeight + delta,
                            PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min,
                            PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max,
                          ),
                        ),
                      }));
                    }}
                    onReset={() =>
                      setLayout((prev) => ({
                        ...prev,
                        pvwHeight: DEFAULT_PLAYOUT_LAYOUT.pvwHeight,
                      }))
                    }
                  />
                </div>

                {/* Unified Format + Output Mode (Standalone / Away Wing / Home Wing) Routing Bar */}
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
                          onClick={() => setCueFormat(fmt.id)}
                        >
                          {fmt.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="po-route-group">
                    <span className="po-route-label">OUTPUT MODE</span>
                    <div className="po-pill-group" role="group" aria-label="Lower-third output mode">
                      {LOWER_THIRD_DESTINATIONS.map((dest) => {
                        const isActive = cueDestination === dest.id;
                        const label =
                          dest.id === 'left_wing'
                            ? `◀ ${awayName} Wing`
                            : dest.id === 'right_wing'
                              ? `${homeName} Wing ▶`
                              : 'Standalone L3';
                        const dotColor =
                          dest.id === 'left_wing'
                            ? gameState.leftTeam?.colorMain || '#73110a'
                            : dest.id === 'right_wing'
                              ? gameState.rightTeam?.colorSecondary || '#0a285b'
                              : null;
                        return (
                          <button
                            key={dest.id}
                            type="button"
                            aria-pressed={isActive}
                            className={`po-pill-btn po-pill-dest ${isActive ? 'is-active' : ''}`}
                            onClick={() => setCueDestination(dest.id)}
                          >
                            {dotColor && <i className="po-pill-dot" style={{ background: dotColor }} />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {cueDestination === 'standalone' ? (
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
                                  updateCueMeta({ theme: 'neutral', position: 'center' });
                                } else {
                                  updateCueMeta({ theme: t.id });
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
                              onClick={() => updateCueMeta({ position: pos.id })}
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
                          onClick={() => updateCueMeta({ replaceScorebug: !cueReplaceBug })}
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
                      onChange={(e) => updateCueMeta({ autoHideSec: Number(e.target.value) })}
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
                    onUpdate={updateActiveDraft}
                    onUploadHeadshot={handleStudioHeadshotUpload}
                    gameState={gameState}
                    isWingMode={isWingDestination}
                  />
                </div>
              </div>
            )}

            {activeTab === 'wings' && (
              <div ref={wingsRef} className="po-wings-grid">
                {renderDualWingCard(
                  'leftLowerThird',
                  leftLt,
                  'Away',
                  gameState.leftTeam,
                  layout.wingsSplit,
                )}
                <PanelSplitter
                  orientation="vertical"
                  label="Resize Away and Home Wing Deck split"
                  value={layout.wingsSplit}
                  min={PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min}
                  max={PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max}
                  step={2}
                  onDragStart={() => {
                    setResizingAxis('col');
                    return {
                      split: layout.wingsSplit,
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
                    setLayout((prev) =>
                      prev.wingsSplit === nextSplit ? prev : { ...prev, wingsSplit: nextSplit },
                    );
                  }}
                  onDragEnd={handleResizeEnd}
                  onKeyboardDelta={(delta) => {
                    setLayout((prev) => ({
                      ...prev,
                      wingsSplit:
                        Math.round(
                          clampNumber(
                            prev.wingsSplit + delta,
                            PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min,
                            PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max,
                          ) * 10,
                        ) / 10,
                    }));
                  }}
                  onReset={() =>
                    setLayout((prev) => ({
                      ...prev,
                      wingsSplit: DEFAULT_PLAYOUT_LAYOUT.wingsSplit,
                    }))
                  }
                />
                {renderDualWingCard(
                  'rightLowerThird',
                  rightLt,
                  'Home',
                  gameState.rightTeam,
                  100 - layout.wingsSplit,
                )}
              </div>
            )}

            {activeTab === 'overlay2' &&
              renderOverlayEditor('overlay2', ov2, 'Overlay Output 2 (Lineups / Stats)', '/Overlay2')}

            {activeTab === 'overlay3' &&
              renderOverlayEditor(
                'overlay3',
                ov3,
                'Overlay Output 3 (Shot Chart / Spotlight)',
                '/Overlay3',
              )}
          </div>
        </section>
      </div>
    </div>
  );
}
