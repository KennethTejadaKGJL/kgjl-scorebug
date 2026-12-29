import React, { useEffect, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import { compressLogoFile } from './utils/image';
import { formatGameClock, formatShotClock } from './utils/clock';
import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  STANDALONE_LT_FORMATS,
  STANDALONE_LT_POSITIONS,
  STANDALONE_LT_THEMES,
  getFormatPayload,
} from './constants/lowerThirdFormats';
import {
  MainOverlayMonitor,
  SecondaryOutputMonitor,
  StandaloneLowerThirdPreview,
  TvOutputMonitor,
} from './components/OutputMonitors';
import mainLogoAsset from './assets/logo.webp';
import './BroadcastPanel.css';

const OVERLAY_TEMPLATES = [
  { id: 'lineups', label: 'Starting Lineups' },
  { id: 'team_stats', label: 'Team Comparison' },
  { id: 'shot_chart', label: 'Shot Chart' },
  { id: 'player_card', label: 'Player Spotlight' },
];

const DEFAULT_WING_STATS = [
  { label: 'PTS', value: '0' },
  { label: '3-PT FG', value: '0-0' },
  { label: 'AST', value: '0' },
  { label: 'REB', value: '0' },
];

const INSPECTOR_TABS = [
  { id: 'standalone', label: 'Standalone Lower-Thirds' },
  { id: 'wings', label: 'Scorebug Side Wings' },
  { id: 'overlay2', label: 'Overlay 2 (/Overlay2)' },
  { id: 'overlay3', label: 'Overlay 3 (/Overlay3)' },
];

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

  const [activeTab, setActiveTab] = useState('standalone');
  const [mainMonitorMode, setMainMonitorMode] = useState('crop'); // 'crop' | 'full'
  const [ov2PvwPeek, setOv2PvwPeek] = useState(true);
  const [ov3PvwPeek, setOv3PvwPeek] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);

  // Per-format cue drafts so the operator can prep all 6 lower-third formats without overwriting each other
  const [cueFormat, setCueFormat] = useState(() => standaloneLt.format || 'player_card');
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

  const patchLowerThird = (key, partial) => {
    sendPatch({ broadcastGraphics: { [key]: partial } });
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

  const toggleSideAir = (key, current) => {
    clearTimer(key);
    const nextVisible = !current.visible;
    patchLowerThird(key, { visible: nextVisible });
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
    sendPatch({
      broadcastGraphics: {
        leftLowerThird: { visible: nextVisible },
        rightLowerThird: { visible: nextVisible },
      },
    });
  };

  // Take any specific standalone lower-third format ON AIR (or OFF AIR if already live with that format)
  const takeStandaloneFormat = (formatId, forceOnAir = false) => {
    clearTimer('standaloneLowerThird');
    const isSameLive = Boolean(standaloneLt.visible && standaloneLt.format === formatId);
    const nextVisible = forceOnAir ? true : !isSameLive;

    setCueFormat(formatId);
    const draftPayload = formatDrafts[formatId] || getFormatPayload(formatId, null);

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
    if (standaloneLt.visible && standaloneLt.format === cueFormat) {
      patchStandalone({ payload: nextPayload });
    }
  };

  const updateCueMeta = (meta) => {
    if (meta.theme !== undefined) setCueTheme(meta.theme);
    if (meta.position !== undefined) setCuePosition(meta.position);
    if (meta.replaceScorebug !== undefined) setCueReplaceBug(meta.replaceScorebug);
    if (meta.autoHideSec !== undefined) setCueAutoHide(meta.autoHideSec);
    if (standaloneLt.visible && standaloneLt.format === cueFormat) {
      patchStandalone(meta);
    }
  };

  const resetActiveDraftSample = () => {
    const sample = getFormatPayload(cueFormat, DEFAULT_PAYLOAD_BY_FORMAT[cueFormat]);
    setFormatDrafts((prev) => ({ ...prev, [cueFormat]: sample }));
    if (standaloneLt.visible && standaloneLt.format === cueFormat) {
      patchStandalone({ payload: sample });
    }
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

  const handleWingHeadshotUpload = (key, file) => {
    if (!file) return;
    compressLogoFile(file, 360)
      .then((dataUrl) => patchLowerThird(key, { headshot: dataUrl }))
      .catch(() => {});
  };

  const handleStandaloneHeadshotUpload = (file) => {
    if (!file) return;
    compressLogoFile(file, 360)
      .then((dataUrl) => updateActiveDraft({ headshot: dataUrl }))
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

  const isStandaloneLive = Boolean(standaloneLt.visible);
  const isScorebugSuperseded =
    scorebugVisible && isStandaloneLive && standaloneLt.replaceScorebug !== false;
  const bothWingsOpen = Boolean(leftLt.visible && rightLt.visible);
  const anyGraphicsLive = Boolean(
    leftLt.visible || rightLt.visible || isStandaloneLive || ov2.visible || ov3.visible,
  );
  const isMainOutputActive = Boolean(scorebugVisible || isStandaloneLive);

  const activeDraftPayload = formatDrafts[cueFormat] || getFormatPayload(cueFormat, null);
  const isCurrentFormatOnAir = Boolean(isStandaloneLive && standaloneLt.format === cueFormat);

  const pvwConfig = {
    visible: true,
    format: cueFormat,
    theme: cueTheme,
    position: cuePosition,
    replaceScorebug: cueReplaceBug,
    payload: activeDraftPayload,
  };

  const renderStandaloneFields = () => {
    const p = activeDraftPayload;

    if (cueFormat === 'player_card') {
      const stats =
        Array.isArray(p.stats) && p.stats.length >= 4
          ? p.stats.slice(0, 4)
          : DEFAULT_PAYLOAD_BY_FORMAT.player_card.stats;
      const updateStat = (i, field, val) => {
        const next = stats.map((st, idx) => (idx === i ? { ...st, [field]: val } : { ...st }));
        updateActiveDraft({ stats: next });
      };

      return (
        <div className="po-form-stack">
          <div className="po-grid-6">
            <label className="po-field">
              <span>Pos</span>
              <input
                className="po-input"
                maxLength={6}
                value={p.position || ''}
                onChange={(e) => updateActiveDraft({ position: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>#</span>
              <input
                className="po-input"
                maxLength={6}
                value={p.playerNumber || ''}
                onChange={(e) => updateActiveDraft({ playerNumber: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>First Name</span>
              <input
                className="po-input"
                maxLength={28}
                value={p.firstName || ''}
                onChange={(e) => updateActiveDraft({ firstName: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Last Name</span>
              <input
                className="po-input"
                maxLength={28}
                value={p.lastName || ''}
                onChange={(e) => updateActiveDraft({ lastName: e.target.value })}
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
            <label className="po-field po-span-3">
              <span>Bottom Arrow Ticker Note (→)</span>
              <input
                className="po-input"
                maxLength={120}
                value={p.tickerNote || ''}
                onChange={(e) => updateActiveDraft({ tickerNote: e.target.value })}
              />
            </label>
            <div className="po-field">
              <span>Portrait Cutout PNG</span>
              <div className="po-upload-row">
                <label className="po-btn po-btn-sm po-upload-btn">
                  {p.headshot ? '✓ Change' : '↑ Upload PNG'}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      handleStandaloneHeadshotUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {p.headshot && (
                  <button
                    type="button"
                    className="po-btn po-btn-sm"
                    onClick={() => updateActiveDraft({ headshot: null })}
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

    if (cueFormat === 'player_splits') {
      const colHeaders = Array.isArray(p.colHeaders) ? p.colHeaders.slice(0, 3) : ['PTS', '3-PT FG', 'AST'];
      const row1Values = Array.isArray(p.row1Values) ? p.row1Values.slice(0, 3) : ['4', '0-4', '2'];
      const row2Values = Array.isArray(p.row2Values) ? p.row2Values.slice(0, 3) : ['28', '5-5', '8'];
      const updateArr = (field, arr, i, val) => {
        const next = [...arr];
        next[i] = val;
        updateActiveDraft({ [field]: next });
      };

      return (
        <div className="po-form-stack">
          <div className="po-grid-6">
            <label className="po-field">
              <span>Tab Tag</span>
              <input
                className="po-input"
                value={p.headerTag || ''}
                onChange={(e) => updateActiveDraft({ headerTag: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Pos / #</span>
              <div className="po-inline-pair">
                <input
                  className="po-input"
                  value={p.position || ''}
                  placeholder="G"
                  onChange={(e) => updateActiveDraft({ position: e.target.value })}
                />
                <input
                  className="po-input"
                  value={p.playerNumber || ''}
                  placeholder="11"
                  onChange={(e) => updateActiveDraft({ playerNumber: e.target.value })}
                />
              </div>
            </label>
            <label className="po-field">
              <span>First Name</span>
              <input
                className="po-input"
                value={p.firstName || ''}
                onChange={(e) => updateActiveDraft({ firstName: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Last Name</span>
              <input
                className="po-input"
                value={p.lastName || ''}
                onChange={(e) => updateActiveDraft({ lastName: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Sponsor Tag</span>
              <input
                className="po-input"
                placeholder="(blank hides)"
                value={p.sponsorText ?? ''}
                onChange={(e) => updateActiveDraft({ sponsorText: e.target.value })}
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
                onChange={(e) => updateActiveDraft({ row1Label: e.target.value })}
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
                onChange={(e) => updateActiveDraft({ row2Label: e.target.value })}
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
        </div>
      );
    }

    if (cueFormat === 'player_note') {
      return (
        <div className="po-form-stack">
          <div className="po-grid-6">
            <label className="po-field">
              <span>Pos</span>
              <input
                className="po-input"
                value={p.position || ''}
                onChange={(e) => updateActiveDraft({ position: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>#</span>
              <input
                className="po-input"
                value={p.playerNumber || ''}
                onChange={(e) => updateActiveDraft({ playerNumber: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>First Name</span>
              <input
                className="po-input"
                value={p.firstName || ''}
                onChange={(e) => updateActiveDraft({ firstName: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Last Name</span>
              <input
                className="po-input"
                value={p.lastName || ''}
                onChange={(e) => updateActiveDraft({ lastName: e.target.value })}
              />
            </label>
          </div>
          <div className="po-grid-4">
            <label className="po-field po-span-4">
              <span>Note Line 1</span>
              <input
                className="po-input"
                value={p.line1 || ''}
                onChange={(e) => updateActiveDraft({ line1: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Note Line 2 (Main Text)</span>
              <input
                className="po-input"
                value={p.line2 || ''}
                onChange={(e) => updateActiveDraft({ line2: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Line 2 Accent Callout (Gold / Team Accent)</span>
              <input
                className="po-input"
                value={p.line2Accent || ''}
                onChange={(e) => updateActiveDraft({ line2Accent: e.target.value })}
              />
            </label>
          </div>
        </div>
      );
    }

    if (cueFormat === 'head_to_head') {
      const leftStats = Array.isArray(p.leftStats)
        ? p.leftStats.slice(0, 3)
        : DEFAULT_PAYLOAD_BY_FORMAT.head_to_head.leftStats;
      const rightStats = Array.isArray(p.rightStats)
        ? p.rightStats.slice(0, 3)
        : DEFAULT_PAYLOAD_BY_FORMAT.head_to_head.rightStats;
      const updateH2hStat = (sideKey, list, i, field, val) => {
        const next = list.map((s, idx) => (idx === i ? { ...s, [field]: val } : { ...s }));
        updateActiveDraft({ [sideKey]: next });
      };

      return (
        <div className="po-form-stack">
          <label className="po-field">
            <span>Center Header Tag</span>
            <input
              className="po-input"
              value={p.headerTag || ''}
              onChange={(e) => updateActiveDraft({ headerTag: e.target.value })}
            />
          </label>
          <div className="po-h2h-cols">
            <div className="po-subpanel">
              <div className="po-subpanel-title">Left Player ({gameState.leftTeam?.name || 'AWAY'})</div>
              <div className="po-grid-4">
                <input
                  className="po-input"
                  placeholder="Pos"
                  value={p.leftPos || ''}
                  onChange={(e) => updateActiveDraft({ leftPos: e.target.value })}
                />
                <input
                  className="po-input"
                  placeholder="#"
                  value={p.leftNumber || ''}
                  onChange={(e) => updateActiveDraft({ leftNumber: e.target.value })}
                />
                <input
                  className="po-input po-span-2"
                  placeholder="Player Name"
                  value={p.leftName || ''}
                  onChange={(e) => updateActiveDraft({ leftName: e.target.value })}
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
              <div className="po-subpanel-title">Right Player ({gameState.rightTeam?.name || 'HOME'})</div>
              <div className="po-grid-4">
                <input
                  className="po-input"
                  placeholder="Pos"
                  value={p.rightPos || ''}
                  onChange={(e) => updateActiveDraft({ rightPos: e.target.value })}
                />
                <input
                  className="po-input"
                  placeholder="#"
                  value={p.rightNumber || ''}
                  onChange={(e) => updateActiveDraft({ rightNumber: e.target.value })}
                />
                <input
                  className="po-input po-span-2"
                  placeholder="Player Name"
                  value={p.rightName || ''}
                  onChange={(e) => updateActiveDraft({ rightName: e.target.value })}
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
        </div>
      );
    }

    if (cueFormat === 'scoring_run') {
      const splits = Array.isArray(p.splits)
        ? p.splits.slice(0, 3)
        : DEFAULT_PAYLOAD_BY_FORMAT.scoring_run.splits;
      const updateSplit = (i, field, val) => {
        const next = splits.map((s, idx) => (idx === i ? { ...s, [field]: val } : { ...s }));
        updateActiveDraft({ splits: next });
      };

      return (
        <div className="po-form-stack">
          <div className="po-grid-6">
            <label className="po-field po-span-2">
              <span>Top Tab Tag</span>
              <input
                className="po-input"
                value={p.headerTag || ''}
                onChange={(e) => updateActiveDraft({ headerTag: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Time Span</span>
              <input
                className="po-input"
                value={p.spanTag || ''}
                onChange={(e) => updateActiveDraft({ spanTag: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Run Score</span>
              <input
                className="po-input"
                value={p.runScore || ''}
                onChange={(e) => updateActiveDraft({ runScore: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>Badge Sub-Label</span>
              <input
                className="po-input"
                value={p.runLabel || ''}
                onChange={(e) => updateActiveDraft({ runLabel: e.target.value })}
              />
            </label>
          </div>
          <label className="po-field">
            <span>Run Headline</span>
            <input
              className="po-input"
              value={p.headline || ''}
              onChange={(e) => updateActiveDraft({ headline: e.target.value })}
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
        </div>
      );
    }

    // coach_official
    return (
      <div className="po-form-stack">
        <div className="po-grid-6">
          <label className="po-field po-span-2">
            <span>Category Tag (Tab)</span>
            <input
              className="po-input"
              placeholder="HEAD COACH / INJURY UPDATE / UP NEXT"
              value={p.categoryTag || ''}
              onChange={(e) => updateActiveDraft({ categoryTag: e.target.value })}
            />
          </label>
          <label className="po-field po-span-4">
            <span>Main Title / Name</span>
            <input
              className="po-input"
              value={p.title || ''}
              onChange={(e) => updateActiveDraft({ title: e.target.value })}
            />
          </label>
        </div>
        <div className="po-grid-6">
          <label className="po-field po-span-4">
            <span>Subtitle / Role / Details</span>
            <input
              className="po-input"
              value={p.subtitle || ''}
              onChange={(e) => updateActiveDraft({ subtitle: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Right Badge Value</span>
            <input
              className="po-input"
              placeholder="58-24"
              value={p.badgeValue || ''}
              onChange={(e) => updateActiveDraft({ badgeValue: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Right Badge Label</span>
            <input
              className="po-input"
              placeholder="SEASON"
              value={p.badgeLabel || ''}
              onChange={(e) => updateActiveDraft({ badgeLabel: e.target.value })}
            />
          </label>
        </div>
      </div>
    );
  };

  const renderWingDeck = (key, lt, sideLabel, teamData) => {
    const stats =
      Array.isArray(lt.stats) && lt.stats.length >= 4
        ? lt.stats.slice(0, 4)
        : DEFAULT_WING_STATS.map((def, idx) => lt.stats?.[idx] || def);

    const updateStat = (idx, field, val) => {
      const next = stats.map((s, i) => (i === idx ? { ...s, [field]: val } : { ...s }));
      patchLowerThird(key, { stats: next });
    };

    return (
      <div
        className="po-wing-card"
        style={{ '--po-team-accent': teamData?.colorMain || '#1d4ed8' }}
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
          <button
            type="button"
            className={`po-btn po-btn-sm ${lt.visible ? 'po-btn-danger' : 'po-btn-primary'}`}
            onClick={() => toggleSideAir(key, lt)}
          >
            {lt.visible ? '■ Slide Out' : '▶ Slide In'}
          </button>
        </div>

        <div className="po-grid-6">
          <label className="po-field">
            <span>Pos</span>
            <input
              className="po-input"
              maxLength={6}
              value={lt.position || ''}
              onChange={(e) => patchLowerThird(key, { position: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>#</span>
            <input
              className="po-input"
              maxLength={6}
              value={lt.playerNumber || ''}
              onChange={(e) => patchLowerThird(key, { playerNumber: e.target.value })}
            />
          </label>
          <label className="po-field po-span-2">
            <span>Player Name</span>
            <input
              className="po-input"
              maxLength={48}
              value={lt.playerName || ''}
              placeholder={key === 'leftLowerThird' ? 'JUAN SANTOS' : 'MARCO REYES'}
              onChange={(e) => patchLowerThird(key, { playerName: e.target.value })}
            />
          </label>
          <label className="po-field po-span-2">
            <span>Header Tag</span>
            <input
              className="po-input"
              maxLength={28}
              value={lt.headerTag ?? 'TONIGHT'}
              onChange={(e) => patchLowerThird(key, { headerTag: e.target.value })}
            />
          </label>
        </div>

        <div className="po-stats-4">
          {stats.map((st, idx) => (
            <div key={idx} className={`po-stat-cell ${idx === 0 ? 'is-primary' : ''}`}>
              <input
                className="po-input po-stat-lbl"
                aria-label={`${sideLabel} Stat ${idx + 1} Label`}
                value={st.label || ''}
                onChange={(e) => updateStat(idx, 'label', e.target.value)}
              />
              <input
                className="po-input po-stat-val"
                aria-label={`${sideLabel} Stat ${idx + 1} Value`}
                value={st.value || ''}
                onChange={(e) => updateStat(idx, 'value', e.target.value)}
              />
            </div>
          ))}
        </div>

        <div className="po-grid-4">
          <label className="po-field po-span-2">
            <span>Bottom Ticker Note (→)</span>
            <input
              className="po-input"
              maxLength={110}
              value={lt.tickerNote || ''}
              onChange={(e) => patchLowerThird(key, { tickerNote: e.target.value })}
            />
          </label>
          <label className="po-field">
            <span>Auto-Hide</span>
            <select
              className="po-input"
              value={lt.autoHideSec || 0}
              onChange={(e) => patchLowerThird(key, { autoHideSec: Number(e.target.value) })}
            >
              <option value={0}>Manual</option>
              <option value={6}>6s</option>
              <option value={8}>8s</option>
              <option value={12}>12s</option>
            </select>
          </label>
          <div className="po-field">
            <span>Portrait PNG</span>
            <div className="po-upload-row">
              <label className="po-btn po-btn-sm po-upload-btn">
                {lt.headshot ? '✓ Change' : '↑ Upload'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    handleWingHeadshotUpload(key, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {lt.headshot && (
                <button
                  type="button"
                  className="po-btn po-btn-sm"
                  onClick={() => patchLowerThird(key, { headshot: null })}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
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
              <span>{gameState.leftTeam?.name || 'Away'} Lineup (1 per line)</span>
              <textarea
                className="po-input po-textarea"
                rows={5}
                value={payload.awayLineup || ''}
                placeholder={'#0 J. SANTOS\n#7 M. REYES\n#11 C. CRUZ\n#23 D. GARCIA\n#34 R. MENDOZA'}
                onChange={(e) => updatePayload({ awayLineup: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>{gameState.rightTeam?.name || 'Home'} Lineup (1 per line)</span>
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
              <span>{gameState.leftTeam?.name || 'Away'} FG%</span>
              <input
                className="po-input"
                value={payload.awayFg || ''}
                placeholder="48% (24/50)"
                onChange={(e) => updatePayload({ awayFg: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{gameState.leftTeam?.name || 'Away'} 3PT%</span>
              <input
                className="po-input"
                value={payload.away3pt || ''}
                placeholder="36% (8/22)"
                onChange={(e) => updatePayload({ away3pt: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{gameState.leftTeam?.name || 'Away'} REB</span>
              <input
                className="po-input"
                value={payload.awayReb || ''}
                placeholder="34"
                onChange={(e) => updatePayload({ awayReb: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{gameState.rightTeam?.name || 'Home'} FG%</span>
              <input
                className="po-input"
                value={payload.homeFg || ''}
                placeholder="51% (26/51)"
                onChange={(e) => updatePayload({ homeFg: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{gameState.rightTeam?.name || 'Home'} 3PT%</span>
              <input
                className="po-input"
                value={payload.home3pt || ''}
                placeholder="40% (10/25)"
                onChange={(e) => updatePayload({ home3pt: e.target.value })}
              />
            </label>
            <label className="po-field po-span-2">
              <span>{gameState.rightTeam?.name || 'Home'} REB</span>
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
                <option value="left">{gameState.leftTeam?.name || 'Away'}</option>
                <option value="right">{gameState.rightTeam?.name || 'Home'}</option>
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
                  <option value="left">{gameState.leftTeam?.name || 'Away'}</option>
                  <option value="right">{gameState.rightTeam?.name || 'Home'}</option>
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
    <div className="po-desk">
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
              {gameState.leftTeam?.name || 'AWAY'} <strong>{gameState.leftTeam?.score ?? 0}</strong>
            </span>
            <span className="po-tel-sep">—</span>
            <span className="po-tel-team">
              <strong>{gameState.rightTeam?.score ?? 0}</strong> {gameState.rightTeam?.name || 'HOME'}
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

      {/* Upper Multi-Viewer Output Wall (ALL 4 Broadcast Outputs Live) */}
      <section className="po-multiviewer" aria-label="Live Multi-Viewer Outputs">
        {/* PGM 1: /MainOverlay (4K Scorebug + Wings + Standalone L3) */}
        <article className={`mv-card mv-card-hero ${isMainOutputActive ? 'is-on-air' : ''}`}>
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
                  className={mainMonitorMode === 'crop' ? 'is-active' : ''}
                  onClick={() => setMainMonitorMode('crop')}
                >
                  L3 Crop
                </button>
                <button
                  type="button"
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
                ? `L3 ON AIR: ${
                    STANDALONE_LT_FORMATS.find((f) => f.id === standaloneLt.format)?.shortLabel ||
                    standaloneLt.format
                  } (${(standaloneLt.theme || 'away').toUpperCase()} · ${(standaloneLt.position || 'center').toUpperCase()})`
                : !scorebugVisible
                  ? 'SCOREBUG OFF AIR'
                  : bothWingsOpen
                    ? 'SCOREBUG + BOTH WINGS LIVE'
                    : leftLt.visible
                      ? 'SCOREBUG + AWAY WING LIVE'
                      : rightLt.visible
                        ? 'SCOREBUG + HOME WING LIVE'
                        : 'COMPACT SCOREBUG ON AIR'}
            </span>
            <div className="mv-foot-btns">
              <button
                type="button"
                className={`po-btn po-btn-xs ${scorebugVisible ? 'po-btn-danger' : 'po-btn-primary'}`}
                onClick={toggleScorebugMaster}
              >
                {scorebugVisible ? 'Bug OUT' : 'Bug IN'}
              </button>
              {isStandaloneLive && (
                <button
                  type="button"
                  className="po-btn po-btn-xs po-btn-danger"
                  onClick={takeStandaloneOffAir}
                >
                  L3 OUT
                </button>
              )}
            </div>
          </div>
        </article>

        {/* PGM 2: /Overlay2 */}
        <article
          className={`mv-card ${ov2.visible ? 'is-on-air' : ''}`}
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

        {/* PGM 3: /Overlay3 */}
        <article
          className={`mv-card ${ov3.visible ? 'is-on-air' : ''}`}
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

        {/* AUX: /TVScoreboard */}
        <article className="mv-card mv-card-aux">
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

      {/* Lower Playout Control Area: Left Rundown Cue Rail + Right Tabbed Inspector */}
      <div className="po-workspace">
        {/* Left Playout Rundown Stack (1-Click Broadcast Triggers) */}
        <aside className="po-rundown" aria-label="Playout Cue Stack">
          <div className="po-rundown-group">
            <div className="po-group-label">SCOREBUG &amp; WINGS</div>
            <div className={`po-cue-row ${scorebugVisible && !isScorebugSuperseded ? 'is-live' : ''}`}>
              <div className="po-cue-info" onClick={() => setActiveTab('wings')}>
                <span className="po-cue-name">Master Scorebug</span>
                <span className="po-cue-meta">
                  {isScorebugSuperseded
                    ? 'Faded out (L3 active)'
                    : scorebugVisible
                      ? 'Animated IN · All states'
                      : 'Animated OUT'}
                </span>
              </div>
              <button
                type="button"
                className={`po-take-btn ${scorebugVisible ? 'is-out' : 'is-in'}`}
                onClick={toggleScorebugMaster}
              >
                {scorebugVisible ? 'OUT' : 'IN'}
              </button>
            </div>

            <div className={`po-cue-row ${leftLt.visible ? 'is-live' : ''}`}>
              <div className="po-cue-info" onClick={() => setActiveTab('wings')}>
                <span className="po-cue-name">Away Wing ({gameState.leftTeam?.name || 'AWAY'})</span>
                <span className="po-cue-meta">{leftLt.playerName || 'Integrated player wing'}</span>
              </div>
              <button
                type="button"
                className={`po-take-btn ${leftLt.visible ? 'is-out' : 'is-in'}`}
                onClick={() => toggleSideAir('leftLowerThird', leftLt)}
              >
                {leftLt.visible ? 'OUT' : 'TAKE'}
              </button>
            </div>

            <div className={`po-cue-row ${rightLt.visible ? 'is-live' : ''}`}>
              <div className="po-cue-info" onClick={() => setActiveTab('wings')}>
                <span className="po-cue-name">Home Wing ({gameState.rightTeam?.name || 'HOME'})</span>
                <span className="po-cue-meta">{rightLt.playerName || 'Integrated player wing'}</span>
              </div>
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
            <div className="po-group-label">STANDALONE LOWER-THIRDS (6)</div>
            {STANDALONE_LT_FORMATS.map((fmt) => {
              const isFmtLive = Boolean(isStandaloneLive && standaloneLt.format === fmt.id);
              const isSelected = activeTab === 'standalone' && cueFormat === fmt.id;
              return (
                <div
                  key={fmt.id}
                  className={`po-cue-row ${isFmtLive ? 'is-live' : ''} ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="po-cue-info"
                    onClick={() => {
                      setActiveTab('standalone');
                      setCueFormat(fmt.id);
                    }}
                  >
                    <span className="po-cue-name">{fmt.label}</span>
                    <span className="po-cue-meta">
                      {isFmtLive
                        ? `ON AIR · ${(standaloneLt.theme || 'away').toUpperCase()} / ${(standaloneLt.position || 'center').toUpperCase()}`
                        : `Cue · ${cueTheme.toUpperCase()} / ${cuePosition.toUpperCase()}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`po-take-btn ${isFmtLive ? 'is-out' : 'is-in'}`}
                    onClick={() => takeStandaloneFormat(fmt.id)}
                  >
                    {isFmtLive ? 'OUT' : 'TAKE'}
                  </button>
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
            {activeTab === 'standalone' && (
              <div className="po-standalone-inspector">
                {/* Live PVW Strip showing the exact graphic before taking to Program */}
                <div className={`po-pvw-box ${isCurrentFormatOnAir ? 'is-live' : ''}`}>
                  <div className="po-pvw-bar">
                    <div className="po-pvw-id">
                      <span className={`po-pvw-tag ${isCurrentFormatOnAir ? 'is-pgm' : 'is-pvw'}`}>
                        {isCurrentFormatOnAir ? '● PGM · ON AIR' : 'PVW · CUED'}
                      </span>
                      <strong>
                        {STANDALONE_LT_FORMATS.find((f) => f.id === cueFormat)?.label}
                      </strong>
                      <span className="po-pvw-desc">
                        {STANDALONE_LT_FORMATS.find((f) => f.id === cueFormat)?.description}
                      </span>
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
                          isCurrentFormatOnAir ? 'po-btn-danger' : 'po-btn-primary'
                        }`}
                        onClick={() => takeStandaloneFormat(cueFormat)}
                      >
                        {isCurrentFormatOnAir ? '■ TAKE OFF AIR' : '▶ TAKE ON AIR'}
                      </button>
                    </div>
                  </div>
                  <StandaloneLowerThirdPreview gameState={gameState} config={pvwConfig} />
                </div>

                {/* Format + Theme + Position + Replace Scorebug Routing Controls */}
                <div className="po-routing-bar">
                  <div className="po-route-group">
                    <span className="po-route-label">FORMAT</span>
                    <div className="po-pill-group">
                      {STANDALONE_LT_FORMATS.map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          className={`po-pill-btn ${cueFormat === fmt.id ? 'is-active' : ''}`}
                          onClick={() => setCueFormat(fmt.id)}
                        >
                          {fmt.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="po-route-group">
                    <span className="po-route-label">THEME MODE</span>
                    <div className="po-pill-group">
                      {STANDALONE_LT_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`po-pill-btn ${cueTheme === t.id ? 'is-active' : ''}`}
                          onClick={() => {
                            if (t.id === 'neutral') {
                              updateCueMeta({ theme: 'neutral', position: 'center' });
                            } else {
                              updateCueMeta({ theme: t.id });
                            }
                          }}
                        >
                          {t.id === 'away'
                            ? gameState.leftTeam?.name || 'Away'
                            : t.id === 'home'
                              ? gameState.rightTeam?.name || 'Home'
                              : 'Neutral'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="po-route-group">
                    <span className="po-route-label">POSITION</span>
                    <div className="po-pill-group">
                      {STANDALONE_LT_POSITIONS.map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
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
                      className={`po-pill-btn ${cueReplaceBug ? 'is-active' : ''}`}
                      onClick={() => updateCueMeta({ replaceScorebug: !cueReplaceBug })}
                      title="Fade out scorebug automatically while this lower-third is on air"
                    >
                      {cueReplaceBug ? '✓ Replace Bug' : 'Stack Above Bug'}
                    </button>
                  </div>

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
                <div className="po-fields-panel">{renderStandaloneFields()}</div>
              </div>
            )}

            {activeTab === 'wings' && (
              <div className="po-wings-grid">
                {renderWingDeck('leftLowerThird', leftLt, 'Away', gameState.leftTeam)}
                {renderWingDeck('rightLowerThird', rightLt, 'Home', gameState.rightTeam)}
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
