import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import { compressLogoFile } from './utils/image';
import { formatGameClock, formatShotClock } from './utils/clock';
import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  LOWER_THIRD_DESTINATIONS,
  OVERLAY_OUTPUT_SLOTS,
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
  CenterTickerPreview,
  OverlayOutputMonitor,
  StandaloneLowerThirdPreview,
  TvOutputMonitor,
  WingLowerThirdPreview,
} from './components/OutputMonitors';
import { getOverlaySlotView } from './utils/displayCompare';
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

const INSPECTOR_TABS = [
  { id: 'studio', label: 'Lower-Thirds Studio' },
  { id: 'wings', label: 'Dual Wings Deck' },
  { id: 'ticker', label: 'Bottom Ticker' },
  { id: 'routing', label: 'Overlay Routing (O1–O3)' },
];

const STANDALONE_SLOT_IDS = new Set(['main', 'overlay2', 'overlay3']);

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
  const mainView = getOverlaySlotView(bg, 'main');
  const ov2View = getOverlaySlotView(bg, 'overlay2');
  const ov3View = getOverlaySlotView(bg, 'overlay3');

  const scorebugVisible = mainView.scorebugVisible;
  const leftLt = bg.leftLowerThird || {};
  const rightLt = bg.rightLowerThird || {};
  const centerTicker = bg.centerTicker || {};
  const isCenterTickerLive = Boolean(centerTicker.active);

  const [activeTab, setActiveTab] = useState('studio');
  const [monitorModes, setMonitorModes] = useState({
    main: 'crop',
    overlay2: 'crop',
    overlay3: 'crop',
  });
  const [copiedKey, setCopiedKey] = useState(null);

  // Unified Studio cue state — any of the 6 formats can target O1/O2/O3 Standalone OR Away/Home Wing
  const [cueFormat, setCueFormat] = useState(() => mainView.standaloneLowerThird?.format || 'player_card');
  const [cueDestination, setCueDestination] = useState('main'); // 'main' | 'overlay2' | 'overlay3' | 'left_wing' | 'right_wing'
  const [cueTheme, setCueTheme] = useState(() => mainView.standaloneLowerThird?.theme || 'away');
  const [cuePosition, setCuePosition] = useState(() => mainView.standaloneLowerThird?.position || 'center');
  const [cueReplaceBug, setCueReplaceBug] = useState(
    () => mainView.standaloneLowerThird?.replaceScorebug !== false,
  );
  const [cueAutoHide, setCueAutoHide] = useState(() => mainView.standaloneLowerThird?.autoHideSec || 0);
  const [formatDrafts, setFormatDrafts] = useState(() => {
    const initial = {};
    const mainSlt = mainView.standaloneLowerThird || {};
    for (const fmt of STANDALONE_LT_FORMATS) {
      initial[fmt.id] = getFormatPayload(
        fmt.id,
        fmt.id === mainSlt.format ? mainSlt.payload : null,
      );
    }
    return initial;
  });

  // Center Bottom Ticker draft state (syncs cleanly when server pushes updates)
  const serverTickerSig = `${centerTicker.theme || 'away'}|${centerTicker.label ?? ''}|${centerTicker.text || ''}|${centerTicker.gradientSweep !== false}|${centerTicker.autoHideSec || 0}|${centerTicker.pulseKey || 0}`;
  const [tickerDraft, setTickerDraft] = useState(() => ({
    theme: centerTicker.theme || 'away',
    label: centerTicker.label ?? 'STAT ALERT',
    text: centerTicker.text || '',
    gradientSweep: centerTicker.gradientSweep !== false,
    autoHideSec: centerTicker.autoHideSec || 0,
    prevServerSig: serverTickerSig,
  }));
  const [tickerPvwPulse, setTickerPvwPulse] = useState(0);

  if (serverTickerSig !== tickerDraft.prevServerSig) {
    setTickerDraft({
      theme: centerTicker.theme || 'away',
      label: centerTicker.label ?? 'STAT ALERT',
      text: centerTicker.text || '',
      gradientSweep: centerTicker.gradientSweep !== false,
      autoHideSec: centerTicker.autoHideSec || 0,
      prevServerSig: serverTickerSig,
    });
  }

  const tabRefs = useRef([]);
  const autoHideTimersRef = useRef({
    leftLowerThird: null,
    rightLowerThird: null,
    standalone_main: null,
    standalone_overlay2: null,
    standalone_overlay3: null,
    centerTicker: null,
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

  const getSlotView = (slot) => {
    if (slot === 'overlay2') return ov2View;
    if (slot === 'overlay3') return ov3View;
    return mainView;
  };

  const patchLowerThird = (key, partial, extraBg = null) => {
    sendPatch({
      broadcastGraphics: {
        ...(extraBg || {}),
        [key]: partial,
      },
    });
  };

  const patchSlotScorebug = (slot, nextVisible) => {
    if (slot === 'main') {
      sendPatch({ broadcastGraphics: { scorebugVisible: nextVisible } });
    } else {
      sendPatch({ broadcastGraphics: { [slot]: { scorebugVisible: nextVisible } } });
    }
  };

  const patchSlotStandalone = (slot, partial) => {
    if (slot === 'main') {
      sendPatch({ broadcastGraphics: { standaloneLowerThird: partial } });
    } else {
      sendPatch({ broadcastGraphics: { [slot]: { standaloneLowerThird: partial } } });
    }
  };

  const clearSingleOutput = (slot) => {
    clearTimer(`standalone_${slot}`);
    if (slot === 'main') {
      sendPatch({
        broadcastGraphics: {
          scorebugVisible: false,
          standaloneLowerThird: { visible: false },
        },
      });
    } else {
      sendPatch({
        broadcastGraphics: {
          [slot]: {
            scorebugVisible: false,
            standaloneLowerThird: { visible: false },
          },
        },
      });
    }
  };

  const toggleScorebugOnSlot = (slot) => {
    const view = getSlotView(slot);
    patchSlotScorebug(slot, !view.scorebugVisible);
  };

  const isMainStandaloneLive = Boolean(mainView.standaloneLowerThird?.visible);
  const isOv2StandaloneLive = Boolean(ov2View.standaloneLowerThird?.visible);
  const isOv3StandaloneLive = Boolean(ov3View.standaloneLowerThird?.visible);

  const isMainSuperseded =
    scorebugVisible &&
    isMainStandaloneLive &&
    mainView.standaloneLowerThird?.replaceScorebug !== false;

  const isAnyScorebugVisible = Boolean(
    scorebugVisible || ov2View.scorebugVisible || ov3View.scorebugVisible,
  );

  const toggleSideAir = (key, current) => {
    clearTimer(key);
    const nextVisible = !current.visible;
    const extraBg =
      nextVisible && isMainSuperseded
        ? { standaloneLowerThird: { visible: false } }
        : nextVisible && !isAnyScorebugVisible
          ? { scorebugVisible: true }
          : null;
    if (extraBg?.standaloneLowerThird) clearTimer('standalone_main');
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
    if (nextVisible && isMainSuperseded) {
      clearTimer('standalone_main');
      patchBg.standaloneLowerThird = { visible: false };
    } else if (nextVisible && !isAnyScorebugVisible) {
      patchBg.scorebugVisible = true;
    }
    sendPatch({ broadcastGraphics: patchBg });
  };

  // Unified TAKE / OUT router: fire any of the 6 formats to O1, O2, O3, Away Wing, or Home Wing
  const takeFormatToDestination = (formatId, destination, forceOnAir = false) => {
    const draftPayload = formatDrafts[formatId] || getFormatPayload(formatId, null);

    if (STANDALONE_SLOT_IDS.has(destination)) {
      const timerKey = `standalone_${destination}`;
      clearTimer(timerKey);
      const currentSlt = getSlotView(destination).standaloneLowerThird || {};
      const isSameLive = Boolean(currentSlt.visible && currentSlt.format === formatId);
      const nextVisible = forceOnAir ? true : !isSameLive;

      patchSlotStandalone(destination, {
        visible: nextVisible,
        format: formatId,
        theme: cueTheme,
        position: cuePosition,
        replaceScorebug: cueReplaceBug,
        autoHideSec: cueAutoHide,
        payload: draftPayload,
      });

      if (nextVisible && cueAutoHide > 0) {
        autoHideTimersRef.current[timerKey] = setTimeout(() => {
          patchSlotStandalone(destination, { visible: false });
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
    if (isMainSuperseded) {
      clearTimer('standalone_main');
      extraBg.standaloneLowerThird = { visible: false };
    }
    if (!isAnyScorebugVisible) {
      extraBg.scorebugVisible = true;
    }

    patchLowerThird(key, wingPatch, Object.keys(extraBg).length > 0 ? extraBg : null);

    if (cueAutoHide > 0) {
      autoHideTimersRef.current[key] = setTimeout(() => {
        patchLowerThird(key, { visible: false });
      }, cueAutoHide * 1000);
    }
  };

  const takeStandaloneOffAir = (slot = 'main') => {
    clearTimer(`standalone_${slot}`);
    patchSlotStandalone(slot, { visible: false });
  };

  const updateActiveDraft = (partial) => {
    const nextPayload = {
      ...(formatDrafts[cueFormat] || getFormatPayload(cueFormat, null)),
      ...partial,
    };
    setFormatDrafts((prev) => ({ ...prev, [cueFormat]: nextPayload }));

    if (STANDALONE_SLOT_IDS.has(cueDestination)) {
      const slt = getSlotView(cueDestination).standaloneLowerThird || {};
      if (slt.visible && slt.format === cueFormat) {
        patchSlotStandalone(cueDestination, { payload: nextPayload });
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

    if (STANDALONE_SLOT_IDS.has(cueDestination)) {
      const slt = getSlotView(cueDestination).standaloneLowerThird || {};
      if (slt.visible && slt.format === cueFormat) {
        patchSlotStandalone(cueDestination, meta);
      }
    } else if (meta.autoHideSec !== undefined) {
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
    if (STANDALONE_SLOT_IDS.has(cueDestination)) {
      const slt = getSlotView(cueDestination).standaloneLowerThird || {};
      if (slt.visible && slt.format === cueFormat) {
        patchSlotStandalone(cueDestination, { payload: sample });
      }
    } else {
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

  const loadSlotStandaloneIntoStudio = (slot) => {
    const slt = getSlotView(slot).standaloneLowerThird || {};
    const fmt = slt.format || cueFormat;
    if (slt.payload && Object.keys(slt.payload).length > 0) {
      setFormatDrafts((prev) => ({ ...prev, [fmt]: getFormatPayload(fmt, slt.payload) }));
    }
    setCueFormat(fmt);
    setCueDestination(slot);
    if (slt.theme) setCueTheme(slt.theme);
    if (slt.position) setCuePosition(slt.position);
    if (slt.replaceScorebug !== undefined) setCueReplaceBug(slt.replaceScorebug !== false);
    if (slt.autoHideSec !== undefined) setCueAutoHide(slt.autoHideSec || 0);
    setActiveTab('studio');
  };

  // Center Bottom Ticker actions
  const pushCenterTicker = (nextActive, overrideDraft = null) => {
    clearTimer('centerTicker');
    const draft = overrideDraft ? { ...tickerDraft, ...overrideDraft } : tickerDraft;
    const nextPulseKey = nextActive ? (centerTicker.pulseKey || 0) + 1 : centerTicker.pulseKey || 0;

    setTickerPvwPulse((n) => n + 1);
    sendPatch({
      broadcastGraphics: {
        centerTicker: {
          active: nextActive,
          theme: draft.theme,
          label: draft.label,
          text: draft.text,
          gradientSweep: draft.gradientSweep,
          autoHideSec: draft.autoHideSec,
          pulseKey: nextPulseKey,
        },
      },
    });

    if (nextActive && draft.autoHideSec > 0) {
      autoHideTimersRef.current.centerTicker = setTimeout(() => {
        sendPatch({ broadcastGraphics: { centerTicker: { active: false } } });
      }, draft.autoHideSec * 1000);
    }
  };

  const updateTickerDraft = (partial, pushLiveIfActive = false) => {
    const nextDraft = { ...tickerDraft, ...partial };
    setTickerDraft(nextDraft);
    if (partial.theme !== undefined || partial.gradientSweep !== undefined) {
      setTickerPvwPulse((n) => n + 1);
    }
    if (pushLiveIfActive && isCenterTickerLive) {
      pushCenterTicker(true, nextDraft);
    }
  };

  const triggerTickerSweep = () => {
    setTickerPvwPulse((n) => n + 1);
    if (isCenterTickerLive) {
      pushCenterTicker(true);
    }
  };

  const clearAllGraphics = () => {
    clearTimer('leftLowerThird');
    clearTimer('rightLowerThird');
    clearTimer('standalone_main');
    clearTimer('standalone_overlay2');
    clearTimer('standalone_overlay3');
    clearTimer('centerTicker');
    sendPatch({
      broadcastGraphics: {
        centerTicker: { active: false },
        leftLowerThird: { visible: false },
        rightLowerThird: { visible: false },
        standaloneLowerThird: { visible: false },
        overlay2: { standaloneLowerThird: { visible: false } },
        overlay3: { standaloneLowerThird: { visible: false } },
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
    leftLt.visible ||
      rightLt.visible ||
      isCenterTickerLive ||
      isMainStandaloneLive ||
      isOv2StandaloneLive ||
      isOv3StandaloneLive,
  );

  const isMainOutputActive = Boolean(scorebugVisible || isMainStandaloneLive);
  const isOv2OutputActive = Boolean(ov2View.scorebugVisible || isOv2StandaloneLive);
  const isOv3OutputActive = Boolean(ov3View.scorebugVisible || isOv3StandaloneLive);

  const activeDraftPayload = useMemo(
    () => formatDrafts[cueFormat] || getFormatPayload(cueFormat, null),
    [formatDrafts, cueFormat],
  );

  const isStandaloneDestination = STANDALONE_SLOT_IDS.has(cueDestination);
  const isWingDestination = !isStandaloneDestination;
  const activeWingState = cueDestination === 'right_wing' ? rightLt : leftLt;
  const activeWingFormat = activeWingState.format || 'player_card';
  const activeDestStandalone = isStandaloneDestination
    ? getSlotView(cueDestination).standaloneLowerThird || {}
    : null;

  const isCurrentCueOnAir = isStandaloneDestination
    ? Boolean(activeDestStandalone?.visible && activeDestStandalone?.format === cueFormat)
    : Boolean(activeWingState.visible && activeWingFormat === cueFormat);

  const isDestinationBusyWithOther = isStandaloneDestination
    ? Boolean(activeDestStandalone?.visible && activeDestStandalone?.format !== cueFormat)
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

  const pvwTickerConfig = useMemo(
    () => ({
      active: true,
      theme: tickerDraft.theme,
      label: tickerDraft.label,
      text: tickerDraft.text,
      gradientSweep: tickerDraft.gradientSweep,
      pulseKey: tickerPvwPulse,
    }),
    [
      tickerDraft.theme,
      tickerDraft.label,
      tickerDraft.text,
      tickerDraft.gradientSweep,
      tickerPvwPulse,
    ],
  );

  const awayName = gameState.leftTeam?.name || 'AWAY';
  const homeName = gameState.rightTeam?.name || 'HOME';
  const awayScore = gameState.leftTeam?.score ?? 0;
  const homeScore = gameState.rightTeam?.score ?? 0;
  const leftWingFormatShort = getFormatMeta(leftLt.format).shortLabel.toUpperCase();
  const rightWingFormatShort = getFormatMeta(rightLt.format).shortLabel.toUpperCase();

  const destDisplayName = (() => {
    if (cueDestination === 'main') return 'O1 /MainOverlay';
    if (cueDestination === 'overlay2') return 'O2 /Overlay2';
    if (cueDestination === 'overlay3') return 'O3 /Overlay3';
    if (cueDestination === 'left_wing') return 'AWAY WING';
    return 'HOME WING';
  })();

  const studioTakeLabel = (() => {
    if (isStandaloneDestination) {
      const tag =
        cueDestination === 'main' ? 'O1' : cueDestination === 'overlay2' ? 'O2' : 'O3';
      if (isCurrentCueOnAir) return `■ TAKE ${tag} L3 OFF`;
      if (isDestinationBusyWithOther) return `⇄ SWITCH ${tag} L3`;
      return `▶ TAKE L3 TO ${tag}`;
    }
    const label = cueDestination === 'left_wing' ? 'AWAY WING' : 'HOME WING';
    if (isCurrentCueOnAir) return `■ SLIDE ${label} OUT`;
    if (isDestinationBusyWithOther) return `⇄ SWITCH ${label}`;
    return `▶ SLIDE ${label} IN`;
  })();

  const getOutputStatusText = (slot) => {
    const view = getSlotView(slot);
    const slt = view.standaloneLowerThird || {};
    const sltLive = Boolean(slt.visible);
    const bugLive = Boolean(view.scorebugVisible);
    const replaced = bugLive && sltLive && slt.replaceScorebug !== false;

    if (sltLive && !bugLive) {
      return `L3: ${getFormatMeta(slt.format).shortLabel.toUpperCase()} (${(slt.theme || 'away').toUpperCase()})`;
    }
    if (sltLive && replaced) {
      return `L3 ON AIR: ${getFormatMeta(slt.format).shortLabel.toUpperCase()} (${(slt.theme || 'away').toUpperCase()})`;
    }
    if (sltLive && bugLive) {
      return `BUG + L3: ${getFormatMeta(slt.format).shortLabel.toUpperCase()}`;
    }
    if (!bugLive) {
      return slot === 'main' ? 'SCOREBUG OFF AIR' : 'STANDBY · TRANSPARENT';
    }
    const parts = [];
    if (bothWingsOpen) parts.push(`BUG + L:${leftWingFormatShort} · R:${rightWingFormatShort}`);
    else if (leftLt.visible) parts.push(`BUG + AWAY WING: ${leftWingFormatShort}`);
    else if (rightLt.visible) parts.push(`BUG + HOME WING: ${rightWingFormatShort}`);
    else parts.push('SCOREBUG ON AIR');
    if (isCenterTickerLive) parts.push(`TICKER (${(centerTicker.theme || 'away').toUpperCase()})`);
    return parts.join(' · ');
  };

  // Dynamic live-game presets for the Center Bottom Ticker
  const tickerPresets = useMemo(() => {
    const leader =
      awayScore > homeScore
        ? { name: awayName, theme: 'away', diff: awayScore - homeScore }
        : homeScore > awayScore
          ? { name: homeName, theme: 'home', diff: homeScore - awayScore }
          : null;
    const bonusThreshold = gameState.bonusFoulThreshold ?? 4;
    const awayInBonus = (gameState.rightTeam?.fouls ?? 0) >= bonusThreshold;
    const homeInBonus = (gameState.leftTeam?.fouls ?? 0) >= bonusThreshold;

    const list = [
      leader
        ? {
            theme: leader.theme,
            label: 'SCORE UPDATE',
            text: `${leader.name} LEADS BY ${leader.diff} (${awayName} ${awayScore} - ${homeScore} ${homeName})`,
          }
        : {
            theme: 'neutral',
            label: 'TIED GAME',
            text: `ALL TIED AT ${awayScore} IN THE ${gameState.period}`,
          },
      {
        theme: 'away',
        label: 'STAT ALERT',
        text: `${awayName} SHOOTING 58% FROM THE FIELD THIS HALF`,
      },
      {
        theme: 'home',
        label: 'HOT HAND',
        text: `${homeName} ON A 10-2 RUN OVER THE LAST 3 MINUTES`,
      },
      {
        theme: 'neutral',
        label: 'MILESTONE',
        text: 'DOUBLE-DOUBLE WATCH · 18 PTS, 9 REB, 6 AST TONIGHT',
      },
    ];

    if (awayInBonus) {
      list.push({
        theme: 'away',
        label: 'BONUS WATCH',
        text: `${awayName} IN THE BONUS FOR THE REST OF THE ${gameState.period}`,
      });
    } else if (homeInBonus) {
      list.push({
        theme: 'home',
        label: 'BONUS WATCH',
        text: `${homeName} IN THE BONUS FOR THE REST OF THE ${gameState.period}`,
      });
    }
    return list;
  }, [
    awayName,
    homeName,
    awayScore,
    homeScore,
    gameState.period,
    gameState.bonusFoulThreshold,
    gameState.leftTeam?.fouls,
    gameState.rightTeam?.fouls,
  ]);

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

  const renderPgmMonitor = (slotMeta, weightIdx) => {
    const slot = slotMeta.id;
    const view = getSlotView(slot);
    const isLive = Boolean(view.scorebugVisible || view.standaloneLowerThird?.visible);
    const isTargetedInStudio = activeTab === 'studio' && cueDestination === slot;
    const mode = monitorModes[slot] || 'crop';
    const isPrimary = slot === 'main';

    return (
      <article
        className={`mv-card ${isPrimary ? 'mv-card-hero' : ''} ${isLive ? 'is-on-air' : ''} ${isTargetedInStudio ? 'is-studio-target' : ''}`}
        style={{ flex: `${layout.mvWeights[weightIdx]} 1 0` }}
        onClick={() => {
          setCueDestination(slot);
          if (activeTab !== 'routing') setActiveTab('studio');
        }}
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
                aria-pressed={mode === 'crop'}
                className={mode === 'crop' ? 'is-active' : ''}
                onClick={() => setMonitorModes((prev) => ({ ...prev, [slot]: 'crop' }))}
              >
                {isPrimary ? 'L3 Crop' : 'Crop'}
              </button>
              <button
                type="button"
                aria-pressed={mode === 'full'}
                className={mode === 'full' ? 'is-active' : ''}
                onClick={() => setMonitorModes((prev) => ({ ...prev, [slot]: 'full' }))}
              >
                16:9
              </button>
            </div>
            <button
              type="button"
              className="mv-mini-btn"
              onClick={() => copyUrl(slot, slotMeta.route)}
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
        />
        <div className="mv-bezel-foot" onClick={(e) => e.stopPropagation()}>
          <span className="mv-status-txt">{getOutputStatusText(slot)}</span>
          <div className="mv-foot-btns">
            {isPrimary && leftLt.visible && (
              <button
                type="button"
                className="po-btn po-btn-xs po-btn-danger"
                onClick={() => toggleSideAir('leftLowerThird', leftLt)}
              >
                L-Wing OUT
              </button>
            )}
            {isPrimary && rightLt.visible && (
              <button
                type="button"
                className="po-btn po-btn-xs po-btn-danger"
                onClick={() => toggleSideAir('rightLowerThird', rightLt)}
              >
                R-Wing OUT
              </button>
            )}
            {view.standaloneLowerThird?.visible && (
              <button
                type="button"
                className="po-btn po-btn-xs po-btn-danger"
                onClick={() => takeStandaloneOffAir(slot)}
              >
                L3 OUT
              </button>
            )}
            <button
              type="button"
              className={`po-btn po-btn-xs ${view.scorebugVisible ? 'po-btn-danger' : 'po-btn-primary'}`}
              onClick={() => toggleScorebugOnSlot(slot)}
            >
              {view.scorebugVisible ? 'Bug OUT' : 'Bug IN'}
            </button>
          </div>
        </div>
      </article>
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
              {awayName} <strong>{awayScore}</strong>
            </span>
            <span className="po-tel-sep">—</span>
            <span className="po-tel-team">
              <strong>{homeScore}</strong> {homeName}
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
            className={`po-lamp ${isMainSuperseded ? 'is-amber' : isMainOutputActive ? 'is-live' : ''}`}
            title="PGM 1 (/MainOverlay)"
          >
            O1
          </span>
          <span
            className={`po-lamp ${isOv2OutputActive ? 'is-live' : ''}`}
            title="PGM 2 (/Overlay2)"
          >
            O2
          </span>
          <span
            className={`po-lamp ${isOv3OutputActive ? 'is-live' : ''}`}
            title="PGM 3 (/Overlay3)"
          >
            O3
          </span>
          <span className={`po-lamp ${leftLt.visible ? 'is-live' : ''}`}>L-WING</span>
          <span className={`po-lamp ${rightLt.visible ? 'is-live' : ''}`}>R-WING</span>
          <span className={`po-lamp ${isCenterTickerLive ? 'is-live' : ''}`}>TICKER</span>
        </div>

        <div className="po-topbar-right">
          <button
            type="button"
            className={`po-btn po-btn-master ${scorebugVisible ? 'is-on' : 'is-off'}`}
            onClick={() => toggleScorebugOnSlot('main')}
          >
            <span className="po-led" />
            {scorebugVisible ? 'O1 BUG: ON AIR' : 'O1 BUG: OFF AIR'}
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
            title="Take all lower-thirds, wings, and stat ticker off air across all outputs"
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
        {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[0], 0)}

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

        {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[1], 1)}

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

        {renderPgmMonitor(OVERLAY_OUTPUT_SLOTS[2], 2)}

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
        {/* Left Playout Rundown Stack (1-Click Multi-Output Broadcast Triggers) */}
        <aside
          className="po-rundown"
          style={{ width: `${layout.rundownWidth}px` }}
          aria-label="Playout Cue Stack"
        >
          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">SCOREBUG &amp; LIVE WINGS</span>
              <span className="po-group-hint">O1 · O2 · O3</span>
            </div>
            <div className={`po-cue-row ${isAnyScorebugVisible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => setActiveTab('routing')}
                title="Open Overlay Routing Matrix"
              >
                <span className="po-cue-name">Scorebug Outputs</span>
                <span className="po-cue-meta">
                  {[
                    scorebugVisible ? 'O1' : '',
                    ov2View.scorebugVisible ? 'O2' : '',
                    ov3View.scorebugVisible ? 'O3' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'All Outputs OFF'}
                </span>
              </button>
              <div className="po-dest-triggers">
                {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                  const isOn = getSlotView(slotMeta.id).scorebugVisible;
                  return (
                    <button
                      key={slotMeta.id}
                      type="button"
                      aria-pressed={isOn}
                      className={`po-dest-btn is-ov ${isOn ? 'is-out' : ''}`}
                      title={`Toggle Scorebug on ${slotMeta.route}`}
                      onClick={() => toggleScorebugOnSlot(slotMeta.id)}
                    >
                      {slotMeta.short}
                    </button>
                  );
                })}
              </div>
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
            <div className="po-group-label">CENTER BOTTOM TICKER</div>
            <div
              className={`po-cue-row ${isCenterTickerLive ? 'is-live' : ''} ${activeTab === 'ticker' ? 'is-selected' : ''}`}
            >
              <button
                type="button"
                className="po-cue-info"
                onClick={() => setActiveTab('ticker')}
                title="Edit Center Bottom Ticker & Idle Banner"
              >
                <span className="po-cue-name">
                  {isCenterTickerLive
                    ? `${centerTicker.label ? `[${centerTicker.label}] ` : ''}${centerTicker.text || gameState.banner || 'LIVE TICKER'}`
                    : 'Stat Alert / Bottom Ticker'}
                </span>
                <span className="po-cue-meta">
                  {isCenterTickerLive
                    ? `ON AIR · ${(centerTicker.theme || 'away').toUpperCase()} THEME`
                    : `Banner: ${gameState.banner || '(empty)'}`}
                </span>
              </button>
              <div className="po-dest-triggers">
                {isCenterTickerLive && (
                  <button
                    type="button"
                    className="po-dest-btn is-sweep"
                    title="Trigger Gradient Sweep Now"
                    onClick={triggerTickerSweep}
                  >
                    ✦
                  </button>
                )}
                <button
                  type="button"
                  className={`po-take-btn ${isCenterTickerLive ? 'is-out' : 'is-in'}`}
                  onClick={() => pushCenterTicker(!isCenterTickerLive)}
                >
                  {isCenterTickerLive ? 'OUT' : 'TAKE'}
                </button>
              </div>
            </div>
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">LOWER-THIRDS (6)</span>
              <span className="po-group-hint">L·R | O1·O2·O3</span>
            </div>
            {STANDALONE_LT_FORMATS.map((fmt) => {
              const isLiveLeft = Boolean(
                leftLt.visible && (leftLt.format || 'player_card') === fmt.id,
              );
              const isLiveRight = Boolean(
                rightLt.visible && (rightLt.format || 'player_card') === fmt.id,
              );
              const isLiveO1 = Boolean(
                isMainStandaloneLive && mainView.standaloneLowerThird?.format === fmt.id,
              );
              const isLiveO2 = Boolean(
                isOv2StandaloneLive && ov2View.standaloneLowerThird?.format === fmt.id,
              );
              const isLiveO3 = Boolean(
                isOv3StandaloneLive && ov3View.standaloneLowerThird?.format === fmt.id,
              );
              const isAnyLive = isLiveLeft || isLiveRight || isLiveO1 || isLiveO2 || isLiveO3;
              const isSelected = activeTab === 'studio' && cueFormat === fmt.id;

              const liveBadges = [
                isLiveLeft ? 'L' : '',
                isLiveRight ? 'R' : '',
                isLiveO1 ? 'O1' : '',
                isLiveO2 ? 'O2' : '',
                isLiveO3 ? 'O3' : '',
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
                        : `Cue · ${destDisplayName}`}
                    </span>
                  </button>
                  <div className="po-dest-triggers">
                    <button
                      type="button"
                      className={`po-dest-btn ${isLiveLeft ? 'is-out' : ''}`}
                      title={
                        isLiveLeft
                          ? `Slide ${fmt.shortLabel} out of Away Wing`
                          : `Send ${fmt.shortLabel} to Away Wing`
                      }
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
                      className={`po-dest-btn ${isLiveRight ? 'is-out' : ''}`}
                      title={
                        isLiveRight
                          ? `Slide ${fmt.shortLabel} out of Home Wing`
                          : `Send ${fmt.shortLabel} to Home Wing`
                      }
                      onClick={() => {
                        setCueFormat(fmt.id);
                        setCueDestination('right_wing');
                        takeFormatToDestination(fmt.id, 'right_wing');
                      }}
                    >
                      R
                    </button>
                    <span className="po-dest-sep" aria-hidden="true" />
                    {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                      const isSlotLive =
                        slotMeta.id === 'main'
                          ? isLiveO1
                          : slotMeta.id === 'overlay2'
                            ? isLiveO2
                            : isLiveO3;
                      return (
                        <button
                          key={slotMeta.id}
                          type="button"
                          className={`po-dest-btn is-ov ${isSlotLive ? 'is-out' : ''}`}
                          title={
                            isSlotLive
                              ? `Take ${fmt.shortLabel} OFF ${slotMeta.route}`
                              : `Take ${fmt.shortLabel} to ${slotMeta.route}`
                          }
                          onClick={() => {
                            setCueFormat(fmt.id);
                            setCueDestination(slotMeta.id);
                            takeFormatToDestination(fmt.id, slotMeta.id);
                          }}
                        >
                          {slotMeta.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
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
                        {isCurrentCueOnAir ? `● PGM · ${destDisplayName}` : `PVW · ${destDisplayName}`}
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
                  {isStandaloneDestination ? (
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
                          onClick={() => setCueFormat(fmt.id)}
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

            {activeTab === 'ticker' && (
              <div className="po-ticker-deck">
                {/* Live WYSIWYG Center Bottom Ticker Preview */}
                <div className={`po-pvw-box ${isCenterTickerLive ? 'is-live' : ''}`}>
                  <div className="po-pvw-bar">
                    <div className="po-pvw-id">
                      <span className={`po-pvw-tag ${isCenterTickerLive ? 'is-pgm' : 'is-pvw'}`}>
                        {isCenterTickerLive ? '● ON AIR · CENTER TICKER' : 'PVW · CENTER TICKER'}
                      </span>
                      <strong>Broadcast Gradient Bar</strong>
                      <span className="po-pvw-desc">
                        Morphs center &amp; wing bottom ticker seamlessly to selected team color
                      </span>
                    </div>
                    <div className="po-pvw-actions">
                      <button
                        type="button"
                        className="po-btn po-btn-xs"
                        onClick={triggerTickerSweep}
                        title="Replay luminous gradient sweep animation"
                      >
                        ✦ Re-Sweep
                      </button>
                      {isCenterTickerLive && (
                        <button
                          type="button"
                          className="po-btn po-btn-sm po-btn-primary"
                          onClick={() => pushCenterTicker(true)}
                          title="Push edited text live and trigger sweep"
                        >
                          ↻ Update &amp; Sweep
                        </button>
                      )}
                      <button
                        type="button"
                        className={`po-btn po-btn-sm ${isCenterTickerLive ? 'po-btn-danger' : 'po-btn-primary'}`}
                        onClick={() => pushCenterTicker(!isCenterTickerLive)}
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
                            {
                              id: 'away',
                              label: awayName,
                              dot: gameState.leftTeam?.colorMain || '#73110a',
                            },
                            {
                              id: 'home',
                              label: homeName,
                              dot: gameState.rightTeam?.colorSecondary || '#0a285b',
                            },
                            { id: 'neutral', label: 'Neutral Studio', dot: '#f0cb69' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={tickerDraft.theme === opt.id}
                              className={`po-pill-btn po-pill-dest ${tickerDraft.theme === opt.id ? 'is-active' : ''}`}
                              onClick={() => updateTickerDraft({ theme: opt.id }, true)}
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
                            updateTickerDraft({ gradientSweep: !tickerDraft.gradientSweep }, true)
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
                            updateTickerDraft({ autoHideSec: Number(e.target.value) }, false)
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
                          onChange={(e) => updateTickerDraft({ label: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') pushCenterTicker(true);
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
                          onChange={(e) => updateTickerDraft({ text: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') pushCenterTicker(true);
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
                            onClick={() => {
                              const next = {
                                ...tickerDraft,
                                theme: preset.theme,
                                label: preset.label,
                                text: preset.text,
                              };
                              setTickerDraft(next);
                              setTickerPvwPulse((n) => n + 1);
                              if (isCenterTickerLive) {
                                pushCenterTicker(true, next);
                              }
                            }}
                          >
                            <span className="po-preset-tag">{preset.label}</span>
                            <span>{preset.text}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Static Idle Bottom Banner Text (moved from Main Control Panel) */}
                  <div className="po-ticker-card">
                    <div className="po-ticker-card-head">
                      <strong>Idle Bottom Banner Text</strong>
                      <span className="po-tally-chip">DEFAULT BAR</span>
                    </div>
                    <p className="po-ticker-hint">
                      Displayed in the center of the bottom ticker whenever the Live Stat/Alert
                      Ticker is off air (moved here from the Main Control Panel).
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
                          onChange={(e) => sendPatch({ banner: e.target.value })}
                        />
                        <button
                          type="button"
                          className="po-btn po-btn-sm"
                          disabled={!gameState.banner}
                          onClick={() => sendPatch({ banner: '' })}
                        >
                          Clear
                        </button>
                      </div>
                    </label>
                    <p className="po-ticker-hint">
                      Tip: When wings are open, the wing bottom ticker bars automatically match the
                      center bar color for a seamless edge-to-edge broadcast graphic.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'routing' && (
              <div className="po-routing-matrix">
                {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                  const slot = slotMeta.id;
                  const view = getSlotView(slot);
                  const slt = view.standaloneLowerThird || {};
                  const isSltLive = Boolean(slt.visible);
                  const isBugLive = Boolean(view.scorebugVisible);
                  const isAnyLive = isBugLive || isSltLive;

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
                            onClick={() => copyUrl(`route-${slot}`, slotMeta.route)}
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
                            onClick={() => toggleScorebugOnSlot(slot)}
                          >
                            {isBugLive ? '■ Scorebug OUT' : '▶ Scorebug IN'}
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
                            onClick={() => {
                              setCueDestination(slot);
                              takeFormatToDestination(cueFormat, slot, true);
                            }}
                          >
                            ▶ Push Studio Cue ({getFormatMeta(cueFormat).shortLabel})
                          </button>
                          <button
                            type="button"
                            className="po-btn po-btn-xs"
                            onClick={() => loadSlotStandaloneIntoStudio(slot)}
                          >
                            ✎ Edit in Studio
                          </button>
                          {isSltLive && (
                            <button
                              type="button"
                              className="po-btn po-btn-xs po-btn-danger"
                              onClick={() => takeStandaloneOffAir(slot)}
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
                        onClick={() => clearSingleOutput(slot)}
                      >
                        ✕ Clear {slotMeta.route} (Transparent Standby)
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
