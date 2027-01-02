import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { useSettingsActions } from './hooks/useSettingsActions';
import SettingsModal from './components/SettingsModal';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import { compressLogoFile, processBroadcastGraphicFile } from './utils/image';
import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  STANDALONE_LT_FORMATS,
  buildWingPatchFromFormat,
  extractWingFormatPayload,
  getFormatMeta,
  getFormatPayload,
  getWingCueSummary,
} from './constants/lowerThirdFormats';
import { getOverlaySlotView } from './utils/displayCompare';
import PanelSplitter from './components/PanelSplitter';
import {
  DEFAULT_PLAYOUT_LAYOUT,
  PLAYOUT_LAYOUT_BOUNDS,
  clampNumber,
  isDefaultPlayoutLayout,
  isMobileBroadcastViewport,
  loadMobileWarningDismissed,
  loadPlayoutLayout,
  loadPlayoutPrefs,
  resizeAdjacentWeights,
  saveMobileWarningDismissed,
  savePlayoutLayout,
  savePlayoutPrefs,
} from './utils/playoutLayout';
import {
  createSavedCue,
  duplicateCue,
  exportGamePack,
  getNextCueId,
  loadCueBank,
  loadSlabProfiles,
  parseGamePack,
  reorderCue,
  sanitizeSideSlabConfig,
  saveCueBank,
  saveSlabProfiles,
} from './utils/savedCues';
import { loadRoster, mergeRosters, saveRoster } from './utils/rosterStore';
import {
  createMomentTracker,
  detectLiveMoments,
  updateMomentTracker,
} from './utils/liveMoments';
import PlayoutTopbar from './components/playout/PlayoutTopbar';
import MultiViewerWall from './components/playout/MultiViewerWall';
import ActiveLayersBar from './components/playout/ActiveLayersBar';
import LiveMomentsBar from './components/playout/LiveMomentsBar';
import RundownRail from './components/playout/RundownRail';
import StudioLowerThirdDeck from './components/playout/StudioLowerThirdDeck';
import DualWingsDeck from './components/playout/DualWingsDeck';
import SideSlabDeck from './components/playout/SideSlabDeck';
import BottomTickerDeck from './components/playout/BottomTickerDeck';
import OverlayRoutingDeck from './components/playout/OverlayRoutingDeck';
import RosterManagerModal from './components/playout/RosterManagerModal';
import MobileWarningDialog from './components/playout/MobileWarningDialog';
import './BroadcastPanel.css';

const INSPECTOR_TABS = [
  { id: 'studio', label: 'Lower-Thirds Studio' },
  { id: 'wings', label: 'Dual Wings Deck' },
  { id: 'sideslab', label: 'Side Slab' },
  { id: 'ticker', label: 'Bottom Ticker' },
  { id: 'routing', label: 'Overlay Routing (O1–O3)' },
];

const STANDALONE_SLOT_IDS = new Set(['main', 'overlay2', 'overlay3']);

const isEditableElement = (el) => {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

function formatNowShort() {
  try {
    return new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function BroadcastPanel() {
  useOperatorSurface();
  const { gameState, gameStateRef, connectionStatus, sendPatch } = useScorebugSync({
    role: 'Broadcast Panel',
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);
  const handleCloseRoster = useCallback(() => setRosterOpen(false), []);

  const {
    handleFieldChange,
    handleSwapTeams,
    handleShotClockTenthsModeChange,
    handleLogoUpload,
    handleLogoReset,
  } = useSettingsActions(gameStateRef, sendPatch);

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
  const sideSlab = bg.sideSlab || {};
  const isMainSideSlabLive = Boolean(mainView.sideSlabVisible);
  const isOv2SideSlabLive = Boolean(ov2View.sideSlabVisible);
  const isOv3SideSlabLive = Boolean(ov3View.sideSlabVisible);
  const isAnySideSlabLive = Boolean(
    isMainSideSlabLive || isOv2SideSlabLive || isOv3SideSlabLive,
  );
  const leftLt = bg.leftLowerThird || {};
  const rightLt = bg.rightLowerThird || {};
  const centerTicker = bg.centerTicker || {};
  const isCenterTickerLive = Boolean(centerTicker.active);

  const [activeTab, setActiveTab] = useState('studio');
  const [slabUploadError, setSlabUploadError] = useState(null);
  const [slabReplayKey, setSlabReplayKey] = useState(0);
  const [monitorModes, setMonitorModes] = useState({
    main: 'full',
    overlay2: 'full',
    overlay3: 'full',
  });
  const [copiedKey, setCopiedKey] = useState(null);

  // Persisted Playout Preferences (#1 Safe PVW, #8 Safe Clear, #9 Hotkeys, #10 Wall Tools)
  const [prefs, setPrefs] = useState(loadPlayoutPrefs);
  useEffect(() => {
    savePlayoutPrefs(prefs);
  }, [prefs]);
  const updatePrefs = useCallback((partial) => {
    setPrefs((prev) => ({ ...prev, ...partial }));
  }, []);

  // Persistent Saved Cue Bank & Sequential Playlist (#2)
  const [savedCues, setSavedCues] = useState(loadCueBank);
  const [upNextCueId, setUpNextCueId] = useState(() => loadCueBank()[0]?.id || null);
  useEffect(() => {
    saveCueBank(savedCues);
  }, [savedCues]);

  // Persistent Side Slab Break Profiles (#4)
  const [slabProfiles, setSlabProfiles] = useState(loadSlabProfiles);
  useEffect(() => {
    saveSlabProfiles(slabProfiles);
  }, [slabProfiles]);

  // Persistent Quick Team Roster (#3)
  const [roster, setRoster] = useState(loadRoster);
  useEffect(() => {
    saveRoster(roster);
  }, [roster]);
  const rosterCount = (roster.away?.length || 0) + (roster.home?.length || 0);

  // Recent Fired History (#8, last 10)
  const [firedHistory, setFiredHistory] = useState([]);
  const recordFiredHistory = useCallback((entry) => {
    setFiredHistory((prev) => [
      {
        ...entry,
        id: `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        timeLabel: formatNowShort(),
      },
      ...prev.slice(0, 9),
    ]);
  }, []);

  // Smart Live Moments Tracker (#7 — render-phase deterministic update, never auto-fires)
  const [momentState, setMomentState] = useState(() => ({
    tracker: createMomentTracker(gameState),
    sig: `${gameState.leftTeam?.score ?? 0}|${gameState.rightTeam?.score ?? 0}|${gameState.period}`,
  }));
  const [dismissedMoments, setDismissedMoments] = useState(() => new Set());
  const currentMomentSig = `${gameState.leftTeam?.score ?? 0}|${gameState.rightTeam?.score ?? 0}|${gameState.period}`;
  if (currentMomentSig !== momentState.sig) {
    setMomentState({
      tracker: updateMomentTracker(momentState.tracker, gameState),
      sig: currentMomentSig,
    });
  }
  const liveMoments = useMemo(
    () => detectLiveMoments(momentState.tracker, gameState, dismissedMoments),
    [momentState.tracker, gameState, dismissedMoments],
  );

  // Unified Studio cue state — any of the 6 formats can target O1/O2/O3 Standalone OR Away/Home Wing
  const [cueFormat, setCueFormat] = useState(
    () => mainView.standaloneLowerThird?.format || 'player_card',
  );
  const [cueDestination, setCueDestination] = useState('main');
  const [cueTheme, setCueTheme] = useState(() => mainView.standaloneLowerThird?.theme || 'away');
  const [cuePosition, setCuePosition] = useState(
    () => mainView.standaloneLowerThird?.position || 'center',
  );
  const [cueReplaceBug, setCueReplaceBug] = useState(
    () => mainView.standaloneLowerThird?.replaceScorebug !== false,
  );
  const [cueAutoHide, setCueAutoHide] = useState(
    () => mainView.standaloneLowerThird?.autoHideSec || 0,
  );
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

  // Center Bottom Ticker draft state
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

  // Live Auto-Hide Timers + Real-Time Countdown Pills (#6)
  const tabRefs = useRef([]);
  const autoHideTimersRef = useRef({
    leftLowerThird: null,
    rightLowerThird: null,
    standalone_main: null,
    standalone_overlay2: null,
    standalone_overlay3: null,
    centerTicker: null,
  });
  const [timerDeadlines, setTimerDeadlines] = useState({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  const hasActiveTimers = Object.keys(timerDeadlines).length > 0;

  useEffect(() => {
    if (!hasActiveTimers) return undefined;
    const iv = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(iv);
  }, [hasActiveTimers]);

  const timersRemaining = useMemo(() => {
    const out = {};
    for (const [key, info] of Object.entries(timerDeadlines)) {
      const rem = Math.max(0, Math.ceil((info.endsAt - nowTick) / 1000));
      if (rem > 0) out[key] = rem;
    }
    return out;
  }, [timerDeadlines, nowTick]);

  useEffect(() => {
    const timers = autoHideTimersRef.current;
    return () => {
      for (const k of Object.keys(timers)) {
        if (timers[k]) clearTimeout(timers[k]);
      }
    };
  }, []);

  const clearTimer = useCallback((key) => {
    if (autoHideTimersRef.current[key]) {
      clearTimeout(autoHideTimersRef.current[key]);
      autoHideTimersRef.current[key] = null;
    }
    setTimerDeadlines((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const scheduleAutoHide = useCallback(
    (key, seconds, onExpire) => {
      clearTimer(key);
      if (!seconds || seconds <= 0) return;
      const endsAt = Date.now() + seconds * 1000;
      setNowTick(Date.now());
      setTimerDeadlines((prev) => ({ ...prev, [key]: { endsAt, totalSec: seconds } }));
      autoHideTimersRef.current[key] = setTimeout(() => {
        autoHideTimersRef.current[key] = null;
        setTimerDeadlines((prev) => {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
        onExpire();
      }, seconds * 1000);
    },
    [clearTimer],
  );

  // OBS-style resizable panel layout
  const [layout, setLayout] = useState(loadPlayoutLayout);
  const [resizingAxis, setResizingAxis] = useState(null);
  const [mobileWarnDismissed, setMobileWarnDismissed] = useState(loadMobileWarningDismissed);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
    isMobile: isMobileBroadcastViewport(),
  }));
  const mvRef = useRef(null);
  const workspaceRef = useRef(null);
  const rightStageRef = useRef(null);

  const showMobileWarning = viewportSize.isMobile && !mobileWarnDismissed;
  const handleDismissMobileWarning = useCallback(() => {
    saveMobileWarningDismissed();
    setMobileWarnDismissed(true);
  }, []);

  useEffect(() => {
    savePlayoutLayout(layout);
  }, [layout]);

  useEffect(() => {
    const clampToViewport = () => {
      setViewportSize((prev) => {
        const nextW = window.innerWidth;
        const nextH = window.innerHeight;
        const nextMob = isMobileBroadcastViewport(window);
        if (prev.width === nextW && prev.height === nextH && prev.isMobile === nextMob) {
          return prev;
        }
        return { width: nextW, height: nextH, isMobile: nextMob };
      });
      const stageH = rightStageRef.current?.clientHeight || window.innerHeight - 96;
      const maxMvH = Math.min(
        PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max,
        Math.max(190, stageH - 290),
      );
      const wsWidth = workspaceRef.current?.clientWidth || window.innerWidth;
      const maxRundownW = Math.min(
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max,
        Math.max(260, wsWidth - 660),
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
    window.addEventListener('orientationchange', clampToViewport);
    return () => {
      window.removeEventListener('resize', clampToViewport);
      window.removeEventListener('orientationchange', clampToViewport);
    };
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
    () => Math.max(240, (mvRef.current?.clientWidth || 1040) - 44),
    [],
  );

  const getMaxMvHeight = useCallback(() => {
    const stageH = rightStageRef.current?.clientHeight || window.innerHeight - 96;
    return Math.min(
      PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max,
      Math.max(190, stageH - 290),
    );
  }, []);

  const getMaxRundownWidth = useCallback(
    () =>
      Math.min(
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max,
        Math.max(260, (workspaceRef.current?.clientWidth || window.innerWidth) - 660),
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

  const getSlotView = useCallback(
    (slot) => getOverlaySlotView(gameStateRef.current?.broadcastGraphics, slot),
    [gameStateRef],
  );

  const patchLowerThird = useCallback(
    (key, partial, extraBg = null) => {
      sendPatch({
        broadcastGraphics: {
          ...(extraBg || {}),
          [key]: partial,
        },
      });
    },
    [sendPatch],
  );

  const patchSlotScorebug = useCallback(
    (slot, nextVisible) => {
      if (slot === 'main') {
        sendPatch({ broadcastGraphics: { scorebugVisible: nextVisible } });
      } else {
        sendPatch({ broadcastGraphics: { [slot]: { scorebugVisible: nextVisible } } });
      }
    },
    [sendPatch],
  );

  const patchSlotStandalone = useCallback(
    (slot, partial) => {
      if (slot === 'main') {
        sendPatch({ broadcastGraphics: { standaloneLowerThird: partial } });
      } else {
        sendPatch({ broadcastGraphics: { [slot]: { standaloneLowerThird: partial } } });
      }
    },
    [sendPatch],
  );

  const patchSideSlab = useCallback(
    (partial) => {
      sendPatch({ broadcastGraphics: { sideSlab: partial } });
    },
    [sendPatch],
  );

  const patchSlotSideSlab = useCallback(
    (slot, visible) => {
      if (visible) {
        setMonitorModes((prev) => (prev[slot] === 'full' ? prev : { ...prev, [slot]: 'full' }));
        const curSlab = gameStateRef.current?.broadcastGraphics?.sideSlab || {};
        recordFiredHistory({
          kind: 'side_slab',
          slot,
          sideSlab: sanitizeSideSlabConfig(curSlab),
          label:
            curSlab.titleImage
              ? 'Side Slab · Custom Artwork'
              : `Side Slab · ${curSlab.titleLine1 || 'GAME NIGHT'} ${curSlab.titleLine2 || ''}`.trim(),
          targetLabel: slot === 'main' ? 'O1' : slot === 'overlay2' ? 'O2' : 'O3',
        });
      }
      if (slot === 'main') {
        sendPatch({ broadcastGraphics: { sideSlabVisible: visible } });
      } else {
        sendPatch({ broadcastGraphics: { [slot]: { sideSlabVisible: visible } } });
      }
    },
    [sendPatch, gameStateRef, recordFiredHistory],
  );

  const toggleSideSlabOnSlot = useCallback(
    (slot) => {
      const view = getSlotView(slot);
      patchSlotSideSlab(slot, !view.sideSlabVisible);
    },
    [getSlotView, patchSlotSideSlab],
  );

  const handleReplaySideSlab = useCallback(() => {
    setSlabReplayKey((k) => k + 1);
    const curBg = gameStateRef.current?.broadcastGraphics || {};
    const liveSlots = ['main', 'overlay2', 'overlay3'].filter(
      (slot) => getOverlaySlotView(curBg, slot).sideSlabVisible,
    );
    if (liveSlots.length === 0) return;

    const offBg = {};
    const onBg = {};
    for (const slot of liveSlots) {
      if (slot === 'main') {
        offBg.sideSlabVisible = false;
        onBg.sideSlabVisible = true;
      } else {
        offBg[slot] = { sideSlabVisible: false };
        onBg[slot] = { sideSlabVisible: true };
      }
    }
    sendPatch({ broadcastGraphics: offBg });
    setTimeout(() => {
      sendPatch({ broadcastGraphics: onBg });
    }, 140);
  }, [gameStateRef, sendPatch]);

  const handleSideSlabAssetFile = useCallback(
    async (field, file) => {
      if (!file) return;
      setSlabUploadError(null);
      try {
        const dataUrl = await processBroadcastGraphicFile(file, 1024);
        if (dataUrl) {
          patchSideSlab({ [field]: dataUrl });
        }
      } catch (err) {
        setSlabUploadError(err?.message || 'Could not process uploaded PNG/SVG file.');
      }
    },
    [patchSideSlab],
  );

  const clearSingleOutput = useCallback(
    (slot) => {
      clearTimer(`standalone_${slot}`);
      if (slot === 'main') {
        sendPatch({
          broadcastGraphics: {
            scorebugVisible: false,
            sideSlabVisible: false,
            standaloneLowerThird: { visible: false },
          },
        });
      } else {
        sendPatch({
          broadcastGraphics: {
            [slot]: {
              scorebugVisible: false,
              sideSlabVisible: false,
              standaloneLowerThird: { visible: false },
            },
          },
        });
      }
    },
    [clearTimer, sendPatch],
  );

  const toggleScorebugOnSlot = useCallback(
    (slot) => {
      const view = getSlotView(slot);
      patchSlotScorebug(slot, !view.scorebugVisible);
    },
    [getSlotView, patchSlotScorebug],
  );

  const isMainStandaloneLive = Boolean(mainView.standaloneLowerThird?.visible);
  const isOv2StandaloneLive = Boolean(ov2View.standaloneLowerThird?.visible);
  const isOv3StandaloneLive = Boolean(ov3View.standaloneLowerThird?.visible);

  const isMainSuperseded =
    scorebugVisible &&
    ((isMainStandaloneLive && mainView.standaloneLowerThird?.replaceScorebug !== false) ||
      (isMainSideSlabLive && sideSlab.replaceScorebug !== false));

  const isAnyScorebugVisible = Boolean(
    scorebugVisible || ov2View.scorebugVisible || ov3View.scorebugVisible,
  );

  const toggleSideAir = useCallback(
    (key, current) => {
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
      if (nextVisible) {
        const dest = key === 'rightLowerThird' ? 'right_wing' : 'left_wing';
        recordFiredHistory({
          kind: 'lower_third',
          format: current.format || 'player_card',
          destination: dest,
          payload: extractWingFormatPayload(current),
          autoHideSec: current.autoHideSec || 0,
          label: `${getFormatMeta(current.format).shortLabel} · ${getWingCueSummary(current)}`,
          targetLabel: dest === 'right_wing' ? 'HOME WING' : 'AWAY WING',
        });
        if (current.autoHideSec > 0) {
          scheduleAutoHide(key, current.autoHideSec, () =>
            patchLowerThird(key, { visible: false }),
          );
        }
      }
    },
    [
      clearTimer,
      isMainSuperseded,
      isAnyScorebugVisible,
      patchLowerThird,
      recordFiredHistory,
      scheduleAutoHide,
    ],
  );

  const toggleBothWings = useCallback(() => {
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
  }, [leftLt.visible, rightLt.visible, clearTimer, isMainSuperseded, isAnyScorebugVisible, sendPatch]);

  // Unified TAKE / OUT router
  const takeFormatToDestination = useCallback(
    (formatId, destination, forceOnAir = false, overrideConfig = null) => {
      const draftPayload =
        overrideConfig?.payload || formatDrafts[formatId] || getFormatPayload(formatId, null);
      const effTheme = overrideConfig?.theme ?? cueTheme;
      const effPosition = overrideConfig?.position ?? cuePosition;
      const effReplace =
        overrideConfig?.replaceScorebug !== undefined
          ? overrideConfig.replaceScorebug
          : cueReplaceBug;
      const effAutoHide =
        overrideConfig?.autoHideSec !== undefined ? overrideConfig.autoHideSec : cueAutoHide;

      if (STANDALONE_SLOT_IDS.has(destination)) {
        const timerKey = `standalone_${destination}`;
        clearTimer(timerKey);
        const currentSlt = getSlotView(destination).standaloneLowerThird || {};
        const isSameLive = Boolean(currentSlt.visible && currentSlt.format === formatId);
        const nextVisible = forceOnAir ? true : !isSameLive;

        patchSlotStandalone(destination, {
          visible: nextVisible,
          format: formatId,
          theme: effTheme,
          position: effPosition,
          replaceScorebug: effReplace,
          autoHideSec: effAutoHide,
          payload: draftPayload,
        });

        if (nextVisible) {
          recordFiredHistory({
            kind: 'lower_third',
            format: formatId,
            destination,
            theme: effTheme,
            position: effPosition,
            replaceScorebug: effReplace,
            autoHideSec: effAutoHide,
            payload: draftPayload,
            label: `${getFormatMeta(formatId).shortLabel} · ${draftPayload.lastName || draftPayload.title || draftPayload.runScore || draftPayload.headline || getFormatMeta(formatId).label}`,
            targetLabel:
              destination === 'main' ? 'O1' : destination === 'overlay2' ? 'O2' : 'O3',
          });
          if (effAutoHide > 0) {
            scheduleAutoHide(timerKey, effAutoHide, () =>
              patchSlotStandalone(destination, { visible: false }),
            );
          }
        }
        return;
      }

      // Integrated Wing Destination
      const key = destination === 'right_wing' ? 'rightLowerThird' : 'leftLowerThird';
      const curBg = gameStateRef.current?.broadcastGraphics || {};
      const currentWing = destination === 'right_wing' ? curBg.rightLowerThird || {} : curBg.leftLowerThird || {};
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
        autoHideSec: effAutoHide,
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
      recordFiredHistory({
        kind: 'lower_third',
        format: formatId,
        destination,
        autoHideSec: effAutoHide,
        payload: draftPayload,
        label: `${getFormatMeta(formatId).shortLabel} · ${draftPayload.lastName || draftPayload.title || draftPayload.runScore || getFormatMeta(formatId).label}`,
        targetLabel: destination === 'right_wing' ? 'HOME WING' : 'AWAY WING',
      });

      if (effAutoHide > 0) {
        scheduleAutoHide(key, effAutoHide, () => patchLowerThird(key, { visible: false }));
      }
    },
    [
      formatDrafts,
      cueTheme,
      cuePosition,
      cueReplaceBug,
      cueAutoHide,
      clearTimer,
      getSlotView,
      patchSlotStandalone,
      recordFiredHistory,
      scheduleAutoHide,
      gameStateRef,
      patchLowerThird,
      isMainSuperseded,
      isAnyScorebugVisible,
    ],
  );

  const takeStandaloneOffAir = useCallback(
    (slot = 'main') => {
      clearTimer(`standalone_${slot}`);
      patchSlotStandalone(slot, { visible: false });
    },
    [clearTimer, patchSlotStandalone],
  );

  // Safe PVW vs Live Sync edit handler (#1)
  const updateActiveDraft = useCallback(
    (partial) => {
      const nextPayload = {
        ...(formatDrafts[cueFormat] || getFormatPayload(cueFormat, null)),
        ...partial,
      };
      setFormatDrafts((prev) => ({ ...prev, [cueFormat]: nextPayload }));

      if (prefs.stagingMode !== 'live') return;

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
    },
    [
      formatDrafts,
      cueFormat,
      prefs.stagingMode,
      cueDestination,
      getSlotView,
      patchSlotStandalone,
      rightLt,
      leftLt,
      patchLowerThird,
    ],
  );

  const updateCueMeta = useCallback(
    (meta) => {
      if (meta.theme !== undefined) setCueTheme(meta.theme);
      if (meta.position !== undefined) setCuePosition(meta.position);
      if (meta.replaceScorebug !== undefined) setCueReplaceBug(meta.replaceScorebug);
      if (meta.autoHideSec !== undefined) setCueAutoHide(meta.autoHideSec);

      if (prefs.stagingMode !== 'live') return;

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
    },
    [
      prefs.stagingMode,
      cueDestination,
      getSlotView,
      cueFormat,
      patchSlotStandalone,
      rightLt,
      leftLt,
      patchLowerThird,
    ],
  );

  const resetActiveDraftSample = useCallback(() => {
    const sample = getFormatPayload(cueFormat, DEFAULT_PAYLOAD_BY_FORMAT[cueFormat]);
    setFormatDrafts((prev) => ({ ...prev, [cueFormat]: sample }));
    if (prefs.stagingMode !== 'live') return;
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
  }, [
    cueFormat,
    prefs.stagingMode,
    cueDestination,
    getSlotView,
    patchSlotStandalone,
    rightLt,
    leftLt,
    patchLowerThird,
  ]);

  const loadWingIntoStudio = useCallback(
    (side) => {
      const wing = side === 'right' ? rightLt : leftLt;
      const fmt = wing.format || 'player_card';
      const extracted = extractWingFormatPayload(wing);
      setFormatDrafts((prev) => ({ ...prev, [fmt]: extracted }));
      setCueFormat(fmt);
      setCueDestination(side === 'right' ? 'right_wing' : 'left_wing');
      setCueAutoHide(wing.autoHideSec || 0);
      setActiveTab('studio');
    },
    [rightLt, leftLt],
  );

  const loadSlotStandaloneIntoStudio = useCallback(
    (slot) => {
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
    },
    [getSlotView, cueFormat],
  );

  // Pull Live PGM back into Safe PVW (#1)
  const pullFromPgm = useCallback(() => {
    if (STANDALONE_SLOT_IDS.has(cueDestination)) {
      loadSlotStandaloneIntoStudio(cueDestination);
    } else {
      loadWingIntoStudio(cueDestination === 'right_wing' ? 'right' : 'left');
    }
  }, [cueDestination, loadSlotStandaloneIntoStudio, loadWingIntoStudio]);

  // Push staged Safe PVW edits atomically to PGM (#1)
  const updatePgmFromPvw = useCallback(() => {
    takeFormatToDestination(cueFormat, cueDestination, true);
  }, [takeFormatToDestination, cueFormat, cueDestination]);

  // Center Bottom Ticker actions
  const pushCenterTicker = useCallback(
    (nextActive, overrideDraft = null) => {
      clearTimer('centerTicker');
      const draft = overrideDraft ? { ...tickerDraft, ...overrideDraft } : tickerDraft;
      const curCt = gameStateRef.current?.broadcastGraphics?.centerTicker || {};
      const nextPulseKey = nextActive ? (curCt.pulseKey || 0) + 1 : curCt.pulseKey || 0;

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

      if (nextActive) {
        recordFiredHistory({
          kind: 'ticker',
          theme: draft.theme,
          label: draft.label || 'TICKER',
          text: draft.text,
          gradientSweep: draft.gradientSweep,
          autoHideSec: draft.autoHideSec,
          targetLabel: `TICKER (${(draft.theme || 'away').toUpperCase()})`,
        });
        if (draft.autoHideSec > 0) {
          scheduleAutoHide('centerTicker', draft.autoHideSec, () =>
            sendPatch({ broadcastGraphics: { centerTicker: { active: false } } }),
          );
        }
      }
    },
    [clearTimer, tickerDraft, gameStateRef, sendPatch, recordFiredHistory, scheduleAutoHide],
  );

  const updateTickerDraft = useCallback(
    (partial, pushLiveIfActive = false) => {
      const nextDraft = { ...tickerDraft, ...partial };
      setTickerDraft(nextDraft);
      if (partial.theme !== undefined || partial.gradientSweep !== undefined) {
        setTickerPvwPulse((n) => n + 1);
      }
      if (pushLiveIfActive && isCenterTickerLive) {
        pushCenterTicker(true, nextDraft);
      }
    },
    [tickerDraft, isCenterTickerLive, pushCenterTicker],
  );

  const triggerTickerSweep = useCallback(() => {
    setTickerPvwPulse((n) => n + 1);
    if (isCenterTickerLive) {
      pushCenterTicker(true);
    }
  }, [isCenterTickerLive, pushCenterTicker]);

  const clearAllGraphics = useCallback(() => {
    clearTimer('leftLowerThird');
    clearTimer('rightLowerThird');
    clearTimer('standalone_main');
    clearTimer('standalone_overlay2');
    clearTimer('standalone_overlay3');
    clearTimer('centerTicker');
    sendPatch({
      broadcastGraphics: {
        sideSlabVisible: false,
        centerTicker: { active: false },
        leftLowerThird: { visible: false },
        rightLowerThird: { visible: false },
        standaloneLowerThird: { visible: false },
        overlay2: { sideSlabVisible: false, standaloneLowerThird: { visible: false } },
        overlay3: { sideSlabVisible: false, standaloneLowerThird: { visible: false } },
      },
    });
  }, [clearTimer, sendPatch]);

  const handleStudioHeadshotUpload = useCallback(
    (file) => {
      if (!file) return;
      compressLogoFile(file, 360)
        .then((dataUrl) => updateActiveDraft({ headshot: dataUrl }))
        .catch(() => {});
    },
    [updateActiveDraft],
  );

  const handleWingCardHeadshotUpload = useCallback(
    (key, wingState, file) => {
      if (!file) return;
      compressLogoFile(file, 360)
        .then((dataUrl) => {
          const fmt = wingState.format || 'player_card';
          const nextPayload = { ...extractWingFormatPayload(wingState), headshot: dataUrl };
          patchLowerThird(key, buildWingPatchFromFormat(fmt, nextPayload));
        })
        .catch(() => {});
    },
    [patchLowerThird],
  );

  const copyUrl = useCallback(async (key, path) => {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 2000);
    } catch {
      window.prompt('Copy URL:', url);
    }
  }, []);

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

  // Saved Cue Bank & Playlist Actions (#2)
  const saveCurrentCue = useCallback(
    (folder = 'Custom', explicitType = null) => {
      const targetType =
        explicitType ||
        (activeTab === 'ticker'
          ? 'ticker'
          : activeTab === 'sideslab'
            ? 'side_slab'
            : 'lower_third');

      let cue = null;
      if (targetType === 'ticker') {
        cue = createSavedCue({
          name: tickerDraft.text?.trim() || tickerDraft.label?.trim() || 'Center Ticker Cue',
          folder,
          type: 'ticker',
          theme: tickerDraft.theme,
          label: tickerDraft.label,
          text: tickerDraft.text,
          gradientSweep: tickerDraft.gradientSweep,
          autoHideSec: tickerDraft.autoHideSec,
        });
      } else if (targetType === 'side_slab') {
        const cleanSlab = sanitizeSideSlabConfig(sideSlab);
        cue = createSavedCue({
          name:
            `${cleanSlab.titleLine1} ${cleanSlab.titleLine2}`.trim() || 'Broadcast Side Slab',
          folder: folder === 'Custom' ? 'Halftime' : folder,
          type: 'side_slab',
          slot: 'main',
          sideSlab: cleanSlab,
        });
      } else {
        const draft = formatDrafts[cueFormat] || getFormatPayload(cueFormat, null);
        const labelHint =
          draft.lastName ||
          draft.title ||
          draft.runScore ||
          draft.headline ||
          getFormatMeta(cueFormat).shortLabel;
        const smartFolder =
          folder !== 'Custom'
            ? folder
            : cueDestination === 'left_wing' || cueTheme === 'away'
              ? 'Away'
              : cueDestination === 'right_wing' || cueTheme === 'home'
                ? 'Home'
                : 'Custom';
        cue = createSavedCue({
          name: `${getFormatMeta(cueFormat).shortLabel}: ${labelHint}`,
          folder: smartFolder,
          type: 'lower_third',
          format: cueFormat,
          destination: cueDestination,
          theme: cueTheme,
          position: cuePosition,
          replaceScorebug: cueReplaceBug,
          autoHideSec: cueAutoHide,
          payload: draft,
        });
      }
      if (!cue) return;
      setSavedCues((prev) => {
        const next = [...prev, cue];
        if (!upNextCueId) setUpNextCueId(cue.id);
        return next;
      });
    },
    [
      activeTab,
      tickerDraft,
      sideSlab,
      formatDrafts,
      cueFormat,
      cueDestination,
      cueTheme,
      cuePosition,
      cueReplaceBug,
      cueAutoHide,
      upNextCueId,
    ],
  );

  const loadSavedCueToPvw = useCallback(
    (cue) => {
      if (!cue) return;
      if (cue.type === 'ticker') {
        setTickerDraft((prev) => ({
          ...prev,
          theme: cue.theme,
          label: cue.label,
          text: cue.text,
          gradientSweep: cue.gradientSweep,
          autoHideSec: cue.autoHideSec,
        }));
        setTickerPvwPulse((n) => n + 1);
        setActiveTab('ticker');
        return;
      }
      if (cue.type === 'side_slab') {
        patchSideSlab(cue.sideSlab);
        setActiveTab('sideslab');
        return;
      }
      setFormatDrafts((prev) => ({
        ...prev,
        [cue.format]: getFormatPayload(cue.format, cue.payload),
      }));
      setCueFormat(cue.format);
      setCueDestination(cue.destination);
      setCueTheme(cue.theme);
      setCuePosition(cue.position);
      setCueReplaceBug(cue.replaceScorebug !== false);
      setCueAutoHide(cue.autoHideSec || 0);
      setActiveTab('studio');
    },
    [patchSideSlab],
  );

  const fireSavedCue = useCallback(
    (cue) => {
      if (!cue) return;
      if (cue.type === 'ticker') {
        const nextDraft = {
          theme: cue.theme,
          label: cue.label,
          text: cue.text,
          gradientSweep: cue.gradientSweep,
          autoHideSec: cue.autoHideSec,
        };
        setTickerDraft((prev) => ({ ...prev, ...nextDraft }));
        pushCenterTicker(true, nextDraft);
      } else if (cue.type === 'side_slab') {
        patchSideSlab(cue.sideSlab);
        patchSlotSideSlab(cue.slot || 'main', true);
      } else {
        setFormatDrafts((prev) => ({
          ...prev,
          [cue.format]: getFormatPayload(cue.format, cue.payload),
        }));
        setCueFormat(cue.format);
        setCueDestination(cue.destination);
        setCueTheme(cue.theme);
        setCuePosition(cue.position);
        setCueReplaceBug(cue.replaceScorebug !== false);
        setCueAutoHide(cue.autoHideSec || 0);
        takeFormatToDestination(cue.format, cue.destination, true, cue);
      }
      setUpNextCueId((prev) => getNextCueId(savedCues, cue.id || prev));
    },
    [pushCenterTicker, patchSideSlab, patchSlotSideSlab, takeFormatToDestination, savedCues],
  );

  const fireNextPlaylistCue = useCallback(() => {
    if (savedCues.length === 0) return;
    const target = savedCues.find((c) => c.id === upNextCueId) || savedCues[0];
    if (target) fireSavedCue(target);
  }, [savedCues, upNextCueId, fireSavedCue]);

  const handleExportGamePack = useCallback(() => {
    const json = exportGamePack({
      cues: savedCues,
      slabProfiles,
      roster,
      meta: {
        awayName: gameState.leftTeam?.name,
        homeName: gameState.rightTeam?.name,
        gameTitle: gameState.gameTitle,
      },
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kgjl-game-pack-${(gameState.leftTeam?.name || 'away')}-vs-${(gameState.rightTeam?.name || 'home')}.json`
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-');
    a.click();
    URL.revokeObjectURL(url);
  }, [savedCues, slabProfiles, roster, gameState.leftTeam?.name, gameState.rightTeam?.name, gameState.gameTitle]);

  const handleImportGamePack = useCallback((jsonText) => {
    const pack = parseGamePack(jsonText);
    if (pack.cues.length > 0) {
      setSavedCues((prev) => {
        const merged = [...prev];
        for (const c of pack.cues) {
          if (!merged.some((existing) => existing.id === c.id)) {
            merged.push(c);
          }
        }
        return merged.slice(0, 250);
      });
    }
    if (pack.slabProfiles) {
      setSlabProfiles(pack.slabProfiles);
    }
    if (pack.roster) {
      setRoster((prev) => mergeRosters(prev, pack.roster));
    }
  }, []);

  // Recall from Recent Fired History (#8)
  const recallHistoryItem = useCallback(
    (item) => {
      if (!item) return;
      if (item.kind === 'ticker') {
        pushCenterTicker(true, {
          theme: item.theme,
          label: item.label,
          text: item.text,
          gradientSweep: item.gradientSweep,
          autoHideSec: item.autoHideSec,
        });
      } else if (item.kind === 'side_slab') {
        if (item.sideSlab) patchSideSlab(item.sideSlab);
        patchSlotSideSlab(item.slot || 'main', true);
      } else if (item.kind === 'lower_third') {
        takeFormatToDestination(item.format, item.destination, true, item);
      }
    },
    [pushCenterTicker, patchSideSlab, patchSlotSideSlab, takeFormatToDestination],
  );

  // Derived states & active layers strip (#5)
  const awayName = gameState.leftTeam?.name || 'AWAY';
  const homeName = gameState.rightTeam?.name || 'HOME';
  const awayScore = gameState.leftTeam?.score ?? 0;
  const homeScore = gameState.rightTeam?.score ?? 0;
  const awayColor = gameState.leftTeam?.colorMain || '#73110a';
  const homeColor = gameState.rightTeam?.colorSecondary || '#0a285b';
  const bothWingsOpen = Boolean(leftLt.visible && rightLt.visible);
  const leftWingFormatShort = getFormatMeta(leftLt.format).shortLabel.toUpperCase();
  const rightWingFormatShort = getFormatMeta(rightLt.format).shortLabel.toUpperCase();

  const anyGraphicsLive = Boolean(
    isAnySideSlabLive ||
      leftLt.visible ||
      rightLt.visible ||
      isCenterTickerLive ||
      isMainStandaloneLive ||
      isOv2StandaloneLive ||
      isOv3StandaloneLive,
  );

  const isMainOutputActive = Boolean(scorebugVisible || isMainStandaloneLive || isMainSideSlabLive);
  const isOv2OutputActive = Boolean(
    ov2View.scorebugVisible || isOv2StandaloneLive || isOv2SideSlabLive,
  );
  const isOv3OutputActive = Boolean(
    ov3View.scorebugVisible || isOv3StandaloneLive || isOv3SideSlabLive,
  );

  const activeDraftPayload = useMemo(
    () => formatDrafts[cueFormat] || getFormatPayload(cueFormat, null),
    [formatDrafts, cueFormat],
  );

  const isStandaloneDestination = STANDALONE_SLOT_IDS.has(cueDestination);
  const activeWingState = cueDestination === 'right_wing' ? rightLt : leftLt;
  const activeWingFormat = activeWingState.format || 'player_card';
  const activeDestStandalone = isStandaloneDestination
    ? getOverlaySlotView(bg, cueDestination).standaloneLowerThird || {}
    : null;

  const isCurrentCueOnAir = isStandaloneDestination
    ? Boolean(activeDestStandalone?.visible && activeDestStandalone?.format === cueFormat)
    : Boolean(activeWingState.visible && activeWingFormat === cueFormat);

  const isDestinationBusyWithOther = isStandaloneDestination
    ? Boolean(activeDestStandalone?.visible && activeDestStandalone?.format !== cueFormat)
    : Boolean(activeWingState.visible && activeWingFormat !== cueFormat);

  // Detect Safe PVW divergence against Live PGM (#1)
  const isDirtyAgainstPgm = useMemo(() => {
    if (prefs.stagingMode !== 'safe' || !isCurrentCueOnAir) return false;
    try {
      if (isStandaloneDestination) {
        const liveP = getFormatPayload(cueFormat, activeDestStandalone?.payload);
        return (
          JSON.stringify(liveP) !== JSON.stringify(activeDraftPayload) ||
          (activeDestStandalone?.theme || 'away') !== cueTheme ||
          (activeDestStandalone?.position || 'center') !== cuePosition ||
          (activeDestStandalone?.replaceScorebug !== false) !== cueReplaceBug
        );
      }
      const liveWingP = extractWingFormatPayload(activeWingState);
      return JSON.stringify(liveWingP) !== JSON.stringify(activeDraftPayload);
    } catch {
      return false;
    }
  }, [
    prefs.stagingMode,
    isCurrentCueOnAir,
    isStandaloneDestination,
    cueFormat,
    activeDestStandalone,
    activeDraftPayload,
    cueTheme,
    cuePosition,
    cueReplaceBug,
    activeWingState,
  ]);

  const activeStudioTimerKey = isStandaloneDestination
    ? `standalone_${cueDestination}`
    : cueDestination === 'right_wing'
      ? 'rightLowerThird'
      : 'leftLowerThird';

  const activeLayers = useMemo(() => {
    const list = [];
    for (const slot of ['main', 'overlay2', 'overlay3']) {
      const slotTag = slot === 'main' ? 'O1' : slot === 'overlay2' ? 'O2' : 'O3';
      const view = getOverlaySlotView(bg, slot);
      if (view.sideSlabVisible) {
        list.push({
          id: `slab-${slot}`,
          kind: 'side_slab',
          slot,
          slotTag,
          label: sideSlab.titleImage
            ? 'SIDE SLAB · ART'
            : `SIDE SLAB · ${sideSlab.titleLine1 || 'LIVE'}`,
          accent: 'amber',
          remainingSec: null,
          totalSec: 0,
        });
      }
      if (view.standaloneLowerThird?.visible) {
        const slt = view.standaloneLowerThird;
        const tKey = `standalone_${slot}`;
        list.push({
          id: `slt-${slot}`,
          kind: 'standalone',
          slot,
          slotTag,
          label: `L3 · ${getFormatMeta(slt.format).shortLabel}`,
          accent: 'red',
          timerKey: tKey,
          remainingSec: timersRemaining[tKey] ?? null,
          totalSec: timerDeadlines[tKey]?.totalSec || 0,
        });
      }
    }
    if (leftLt.visible) {
      list.push({
        id: 'wing-left',
        kind: 'wing',
        key: 'leftLowerThird',
        side: 'left',
        slotTag: 'L-WING',
        label: getWingCueSummary(leftLt),
        accent: 'red',
        timerKey: 'leftLowerThird',
        remainingSec: timersRemaining.leftLowerThird ?? null,
        totalSec: timerDeadlines.leftLowerThird?.totalSec || 0,
      });
    }
    if (rightLt.visible) {
      list.push({
        id: 'wing-right',
        kind: 'wing',
        key: 'rightLowerThird',
        side: 'right',
        slotTag: 'R-WING',
        label: getWingCueSummary(rightLt),
        accent: 'red',
        timerKey: 'rightLowerThird',
        remainingSec: timersRemaining.rightLowerThird ?? null,
        totalSec: timerDeadlines.rightLowerThird?.totalSec || 0,
      });
    }
    if (isCenterTickerLive) {
      list.push({
        id: 'center-ticker',
        kind: 'ticker',
        slotTag: 'TICKER',
        label: centerTicker.label || centerTicker.text || 'LIVE TICKER',
        accent: 'purple',
        timerKey: 'centerTicker',
        remainingSec: timersRemaining.centerTicker ?? null,
        totalSec: timerDeadlines.centerTicker?.totalSec || 0,
      });
    }
    return list;
  }, [bg, sideSlab, leftLt, rightLt, isCenterTickerLive, centerTicker, timersRemaining, timerDeadlines]);

  // Inspector Tab Live Tally Dots (#11)
  const tabTallies = useMemo(
    () => ({
      studio: Boolean(isMainStandaloneLive || isOv2StandaloneLive || isOv3StandaloneLive),
      wings: Boolean(leftLt.visible || rightLt.visible),
      sideslab: isAnySideSlabLive,
      ticker: isCenterTickerLive,
      routing: Boolean(isMainOutputActive || isOv2OutputActive || isOv3OutputActive),
    }),
    [
      isMainStandaloneLive,
      isOv2StandaloneLive,
      isOv3StandaloneLive,
      leftLt.visible,
      rightLt.visible,
      isAnySideSlabLive,
      isCenterTickerLive,
      isMainOutputActive,
      isOv2OutputActive,
      isOv3OutputActive,
    ],
  );

  // Broadcast Keyboard Hotkeys (#9)
  useEffect(() => {
    if (!prefs.hotkeysEnabled || settingsOpen || rosterOpen) return undefined;
    const onKeyDown = (e) => {
      if (isEditableElement(document.activeElement)) return;
      if (e.key === 'F1') {
        e.preventDefault();
        toggleScorebugOnSlot('main');
      } else if (e.key === 'F2') {
        e.preventDefault();
        toggleScorebugOnSlot('overlay2');
      } else if (e.key === 'F3') {
        e.preventDefault();
        toggleScorebugOnSlot('overlay3');
      } else if (e.key === 'F4') {
        e.preventDefault();
        toggleSideSlabOnSlot('main');
      } else if (e.key === 'F5') {
        e.preventDefault();
        toggleSideAir('leftLowerThird', leftLt);
      } else if (e.key === 'F6') {
        e.preventDefault();
        toggleSideAir('rightLowerThird', rightLt);
      } else if (e.key === 'F7') {
        e.preventDefault();
        if (e.shiftKey) triggerTickerSweep();
        else pushCenterTicker(!isCenterTickerLive);
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (e.shiftKey) updatePgmFromPvw();
        else takeFormatToDestination(cueFormat, cueDestination);
      } else if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        fireNextPlaylistCue();
      } else if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        clearAllGraphics();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    prefs.hotkeysEnabled,
    settingsOpen,
    rosterOpen,
    toggleScorebugOnSlot,
    toggleSideSlabOnSlot,
    toggleSideAir,
    leftLt,
    rightLt,
    triggerTickerSweep,
    pushCenterTicker,
    isCenterTickerLive,
    updatePgmFromPvw,
    takeFormatToDestination,
    cueFormat,
    cueDestination,
    fireNextPlaylistCue,
    clearAllGraphics,
  ]);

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

  const destDisplayName = useMemo(() => {
    if (cueDestination === 'main') return 'O1 /MainOverlay';
    if (cueDestination === 'overlay2') return 'O2 /Overlay2';
    if (cueDestination === 'overlay3') return 'O3 /Overlay3';
    if (cueDestination === 'left_wing') return 'AWAY WING';
    return 'HOME WING';
  }, [cueDestination]);

  const studioTakeLabel = useMemo(() => {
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
  }, [isStandaloneDestination, cueDestination, isCurrentCueOnAir, isDestinationBusyWithOther]);

  const getOutputStatusText = useCallback(
    (slot) => {
      const view = getOverlaySlotView(bg, slot);
      const slt = view.standaloneLowerThird || {};
      const sltLive = Boolean(slt.visible);
      const slabLive = Boolean(view.sideSlabVisible);
      const bugLive = Boolean(view.scorebugVisible);
      const replacedBySlt = bugLive && sltLive && slt.replaceScorebug !== false;
      const replacedBySlab = bugLive && slabLive && sideSlab.replaceScorebug !== false;

      if (slabLive && (!bugLive || replacedBySlab) && !sltLive) {
        return `SIDE SLAB ON AIR (${(sideSlab.position || 'left').toUpperCase()})`;
      }
      if (sltLive && !bugLive) {
        return `${slabLive ? 'SLAB + ' : ''}L3: ${getFormatMeta(slt.format).shortLabel.toUpperCase()} (${(slt.theme || 'away').toUpperCase()})`;
      }
      if (sltLive && replacedBySlt) {
        return `${slabLive ? 'SLAB + ' : ''}L3 ON AIR: ${getFormatMeta(slt.format).shortLabel.toUpperCase()} (${(slt.theme || 'away').toUpperCase()})`;
      }
      if (sltLive && bugLive) {
        return `${slabLive ? 'SLAB + ' : ''}BUG + L3: ${getFormatMeta(slt.format).shortLabel.toUpperCase()}`;
      }
      if (!bugLive) {
        return slot === 'main' ? 'SCOREBUG OFF AIR' : 'STANDBY · TRANSPARENT';
      }
      const parts = [];
      if (slabLive) parts.push('SIDE SLAB');
      if (bothWingsOpen) parts.push(`BUG + L:${leftWingFormatShort} · R:${rightWingFormatShort}`);
      else if (leftLt.visible) parts.push(`BUG + AWAY WING: ${leftWingFormatShort}`);
      else if (rightLt.visible) parts.push(`BUG + HOME WING: ${rightWingFormatShort}`);
      else parts.push('SCOREBUG ON AIR');
      if (isCenterTickerLive) parts.push(`TICKER (${(centerTicker.theme || 'away').toUpperCase()})`);
      return parts.join(' · ');
    },
    [
      bg,
      sideSlab,
      bothWingsOpen,
      leftWingFormatShort,
      rightWingFormatShort,
      leftLt.visible,
      rightLt.visible,
      isCenterTickerLive,
      centerTicker.theme,
    ],
  );

  // Dynamic live-game presets for Center Bottom Ticker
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

  const topbarTallies = useMemo(
    () => ({
      isMainSuperseded,
      isMainActive: isMainOutputActive,
      isOv2Active: isOv2OutputActive,
      isOv3Active: isOv3OutputActive,
      leftWing: Boolean(leftLt.visible),
      rightWing: Boolean(rightLt.visible),
      sideSlab: isAnySideSlabLive,
      centerTicker: isCenterTickerLive,
    }),
    [
      isMainSuperseded,
      isMainOutputActive,
      isOv2OutputActive,
      isOv3OutputActive,
      leftLt.visible,
      rightLt.visible,
      isAnySideSlabLive,
      isCenterTickerLive,
    ],
  );

  const handleFocusActiveLayer = useCallback(
    (layer) => {
      if (layer.kind === 'side_slab') setActiveTab('sideslab');
      else if (layer.kind === 'ticker') setActiveTab('ticker');
      else if (layer.kind === 'wing') loadWingIntoStudio(layer.side);
      else if (layer.kind === 'standalone') loadSlotStandaloneIntoStudio(layer.slot);
    },
    [loadWingIntoStudio, loadSlotStandaloneIntoStudio],
  );

  const handleTakeOffActiveLayer = useCallback(
    (layer) => {
      if (layer.kind === 'side_slab') patchSlotSideSlab(layer.slot, false);
      else if (layer.kind === 'ticker') pushCenterTicker(false);
      else if (layer.kind === 'wing') {
        clearTimer(layer.key);
        patchLowerThird(layer.key, { visible: false });
      } else if (layer.kind === 'standalone') {
        takeStandaloneOffAir(layer.slot);
      }
    },
    [patchSlotSideSlab, pushCenterTicker, clearTimer, patchLowerThird, takeStandaloneOffAir],
  );

  return (
    <div
      className={`po-desk ${showMobileWarning ? 'is-mobile-warn' : ''}`}
      data-resizing={resizingAxis || undefined}
      data-mv-backdrop={prefs.backdrop}
    >
      {/* Master Broadcast Playout Transport Bar */}
      <PlayoutTopbar
        awayName={awayName}
        homeName={homeName}
        awayScore={awayScore}
        homeScore={homeScore}
        awayColor={awayColor}
        homeColor={homeColor}
        period={gameState.period}
        gameTimeMs={gameState.gameTimeMs}
        shotClockMs={gameState.shotClockMs}
        shotClockTenthsMode={gameState.shotClockTenthsMode}
        tallies={topbarTallies}
        scorebugVisible={scorebugVisible}
        connectionStatus={connectionStatus}
        safeClearGuard={prefs.safeClearGuard}
        anyGraphicsLive={anyGraphicsLive}
        rosterCount={rosterCount}
        onToggleO1Scorebug={() => toggleScorebugOnSlot('main')}
        onJumpTab={setActiveTab}
        onOpenRoster={() => setRosterOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onClearAllGraphics={clearAllGraphics}
      />

      {/* Full-Height Split Workspace: Left Top-to-Bottom Rundown Rail | Right Stage (Multi-Viewer + Inspector) */}
      <div ref={workspaceRef} className="po-workspace">
        <RundownRail
          width={layout.rundownWidth}
          gameState={gameState}
          activeTab={activeTab}
          cueFormat={cueFormat}
          destDisplayName={destDisplayName}
          timersRemaining={timersRemaining}
          savedCues={savedCues}
          upNextCueId={upNextCueId}
          firedHistory={firedHistory}
          onSelectTab={setActiveTab}
          onSelectStudioFormat={(fmtId) => {
            setActiveTab('studio');
            setCueFormat(fmtId);
          }}
          onToggleScorebugOnSlot={toggleScorebugOnSlot}
          onToggleSideAir={toggleSideAir}
          onToggleBothWings={toggleBothWings}
          onLoadWingIntoStudio={loadWingIntoStudio}
          onToggleSideSlabOnSlot={toggleSideSlabOnSlot}
          onPushCenterTicker={pushCenterTicker}
          onTriggerTickerSweep={triggerTickerSweep}
          onTakeFormatToDestination={(fmtId, dest) => {
            setCueFormat(fmtId);
            setCueDestination(dest);
            takeFormatToDestination(fmtId, dest);
          }}
          onHoldTimer={clearTimer}
          onSaveCurrentToPlaylist={(folder) => saveCurrentCue(folder)}
          onFireSavedCue={fireSavedCue}
          onFireNextCue={fireNextPlaylistCue}
          onLoadSavedCue={loadSavedCueToPvw}
          onSetUpNextCue={setUpNextCueId}
          onReorderSavedCue={(id, dir) => setSavedCues((prev) => reorderCue(prev, id, dir))}
          onDuplicateSavedCue={(id) => setSavedCues((prev) => duplicateCue(prev, id))}
          onDeleteSavedCue={(id) =>
            setSavedCues((prev) => prev.filter((c) => c.id !== id))
          }
          onExportGamePack={handleExportGamePack}
          onImportGamePack={handleImportGamePack}
          onRecallHistoryItem={recallHistoryItem}
          onClearHistory={() => setFiredHistory([])}
        />

        {/* Full-Height Vertical Divider between Cue Rundown Rail and Right Playout Stage */}
        <PanelSplitter
          orientation="vertical"
          label="Resize Cue Rundown sidebar and Main Stage widths"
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

        {/* Right Main Playout Stage: Multi-Viewer Wall (Top) + Graphic Inspector (Bottom) */}
        <div ref={rightStageRef} className="po-main-stage">
          <MultiViewerWall
            mvRef={mvRef}
            gameState={gameState}
            layout={layout}
            mvTotalWeight={mvTotalWeight}
            prefs={prefs}
            monitorModes={monitorModes}
            copiedKey={copiedKey}
            activeTab={activeTab}
            cueDestination={cueDestination}
            timersRemaining={timersRemaining}
            onUpdatePrefs={updatePrefs}
            onSetMonitorMode={(slot, mode) =>
              setMonitorModes((prev) => ({ ...prev, [slot]: mode }))
            }
            onCopyUrl={copyUrl}
            onSelectMonitorSlot={(slot) => {
              setCueDestination(slot);
              if (activeTab !== 'routing') setActiveTab('studio');
            }}
            onToggleScorebugOnSlot={toggleScorebugOnSlot}
            onToggleSideAir={toggleSideAir}
            onPatchSlotSideSlab={patchSlotSideSlab}
            onTakeStandaloneOffAir={takeStandaloneOffAir}
            onHoldTimer={clearTimer}
            onMvCardResizeStart={handleMvCardResizeStart}
            onMvCardResizeDelta={handleMvCardResizeDelta}
            onMvCardKeyboardDelta={handleMvCardKeyboardDelta}
            onStartProgramResize={() => setResizingAxis('col')}
            onSetProgramSplit={(nextPct) =>
              setLayout((prev) =>
                prev.programSplit === nextPct ? prev : { ...prev, programSplit: nextPct },
              )
            }
            onResizeEnd={handleResizeEnd}
            onResetMvWeights={resetMvWeights}
            getOutputStatusText={getOutputStatusText}
          />

          {/* Horizontal Divider between Multi-Viewer Wall and Graphic Inspector */}
          {prefs.wallPreset !== 'hidden' && (
            <PanelSplitter
              orientation="horizontal"
              className="po-splitter-wall"
              label="Resize Multi-Viewer wall and Graphic Inspector heights"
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
          )}

          {/* Lower-Right Playout Graphic Inspector */}
          <section className="po-inspector" aria-label="Graphic Inspector">
          <div className="po-tablist" role="tablist" aria-label="Broadcast graphic decks">
            {INSPECTOR_TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              const isLiveTab = Boolean(tabTallies[tab.id]);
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
                  {isLiveTab && <span className="po-tab-live-dot" aria-hidden="true" />}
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
              <StudioLowerThirdDeck
                gameState={gameState}
                awayName={awayName}
                homeName={homeName}
                awayColor={awayColor}
                homeColor={homeColor}
                pvwHeight={layout.pvwHeight}
                safeGuides={prefs.safeGuides}
                stagingMode={prefs.stagingMode}
                isDirtyAgainstPgm={isDirtyAgainstPgm}
                isCurrentCueOnAir={isCurrentCueOnAir}
                isStandaloneDestination={isStandaloneDestination}
                cueFormat={cueFormat}
                cueDestination={cueDestination}
                cueTheme={cueTheme}
                cuePosition={cuePosition}
                cueReplaceBug={cueReplaceBug}
                cueAutoHide={cueAutoHide}
                destDisplayName={destDisplayName}
                studioTakeLabel={studioTakeLabel}
                activeDraftPayload={activeDraftPayload}
                pvwStandaloneConfig={pvwStandaloneConfig}
                pvwWingConfig={pvwWingConfig}
                countdownSec={timersRemaining[activeStudioTimerKey] ?? null}
                roster={roster}
                onSetStagingMode={(mode) => updatePrefs({ stagingMode: mode })}
                onUpdatePgmFromPvw={updatePgmFromPvw}
                onPullFromPgm={pullFromPgm}
                onSaveCueToPlaylist={() => saveCurrentCue('Custom', 'lower_third')}
                onResetSample={resetActiveDraftSample}
                onTakeCue={() => takeFormatToDestination(cueFormat, cueDestination)}
                onHoldTimer={() => clearTimer(activeStudioTimerKey)}
                onSelectFormat={setCueFormat}
                onSelectDestination={setCueDestination}
                onUpdateCueMeta={updateCueMeta}
                onUpdateDraft={updateActiveDraft}
                onUploadHeadshot={handleStudioHeadshotUpload}
                onOpenRoster={() => setRosterOpen(true)}
                onStartPvwResize={() => {
                  setResizingAxis('row');
                  return layout.pvwHeight;
                }}
                onDeltaPvwResize={(delta, startH) => {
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
                onEndResize={handleResizeEnd}
                onKeyboardPvwResize={(delta) =>
                  setLayout((prev) => ({
                    ...prev,
                    pvwHeight: Math.round(
                      clampNumber(
                        prev.pvwHeight + delta,
                        PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min,
                        PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max,
                      ),
                    ),
                  }))
                }
                onResetPvwHeight={(h) => setLayout((prev) => ({ ...prev, pvwHeight: h }))}
              />
            )}

            {activeTab === 'wings' && (
              <DualWingsDeck
                leftLt={leftLt}
                rightLt={rightLt}
                awayName={awayName}
                homeName={homeName}
                awayColor={awayColor}
                homeColor={homeColor}
                wingsSplit={layout.wingsSplit}
                formatDrafts={formatDrafts}
                roster={roster}
                timersRemaining={timersRemaining}
                onPatchLowerThird={patchLowerThird}
                onToggleSideAir={toggleSideAir}
                onLoadWingIntoStudio={loadWingIntoStudio}
                onUploadWingHeadshot={handleWingCardHeadshotUpload}
                onHoldTimer={clearTimer}
                onOpenRoster={() => setRosterOpen(true)}
                onStartResize={setResizingAxis}
                onSetWingsSplit={(nextSplit) =>
                  setLayout((prev) =>
                    prev.wingsSplit === nextSplit ? prev : { ...prev, wingsSplit: nextSplit },
                  )
                }
                onEndResize={handleResizeEnd}
              />
            )}

            {activeTab === 'sideslab' && (
              <SideSlabDeck
                gameState={gameState}
                sideSlab={sideSlab}
                slabProfiles={slabProfiles}
                slabUploadError={slabUploadError}
                safeGuides={prefs.safeGuides}
                replayKey={slabReplayKey}
                onPatchSideSlab={patchSideSlab}
                onToggleSideSlabOnSlot={toggleSideSlabOnSlot}
                onReplaySideSlab={handleReplaySideSlab}
                onUploadSideSlabAsset={handleSideSlabAssetFile}
                onApplyProfile={(prof) => patchSideSlab(prof.sideSlab)}
                onSaveProfile={(name) => {
                  const id = `custom-${Date.now().toString(36)}`;
                  setSlabProfiles((prev) => [
                    ...prev,
                    { id, name, sideSlab: sanitizeSideSlabConfig(sideSlab) },
                  ]);
                }}
                onDeleteProfile={(id) =>
                  setSlabProfiles((prev) => prev.filter((p) => p.id !== id))
                }
                onSaveToPlaylist={() => saveCurrentCue('Halftime', 'side_slab')}
              />
            )}

            {activeTab === 'ticker' && (
              <BottomTickerDeck
                gameState={gameState}
                awayName={awayName}
                homeName={homeName}
                awayColor={awayColor}
                homeColor={homeColor}
                isCenterTickerLive={isCenterTickerLive}
                tickerDraft={tickerDraft}
                pvwTickerConfig={pvwTickerConfig}
                tickerPresets={tickerPresets}
                countdownSec={timersRemaining.centerTicker ?? null}
                onTriggerSweep={triggerTickerSweep}
                onPushCenterTicker={pushCenterTicker}
                onUpdateTickerDraft={updateTickerDraft}
                onApplyPreset={(preset) => {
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
                onHoldTimer={() => clearTimer('centerTicker')}
                onSaveToPlaylist={() => saveCurrentCue('Custom', 'ticker')}
                onUpdateBanner={(val) => sendPatch({ banner: val })}
                onToggleTimeoutsAndFouls={(checked) =>
                  sendPatch({ showTimeoutsAndFouls: checked })
                }
              />
            )}

            {activeTab === 'routing' && (
              <OverlayRoutingDeck
                gameState={gameState}
                cueFormat={cueFormat}
                copiedKey={copiedKey}
                onCopyUrl={copyUrl}
                onToggleScorebugOnSlot={toggleScorebugOnSlot}
                onToggleSideSlabOnSlot={toggleSideSlabOnSlot}
                onPushStudioCueToSlot={(slot) => {
                  setCueDestination(slot);
                  takeFormatToDestination(cueFormat, slot, true);
                }}
                onLoadSlotStandaloneIntoStudio={loadSlotStandaloneIntoStudio}
                onTakeStandaloneOffAir={takeStandaloneOffAir}
                onClearSingleOutput={clearSingleOutput}
                onOpenSideSlabTab={() => setActiveTab('sideslab')}
                onPatchScorebugFlag={sendPatch}
              />
            )}
          </div>
          </section>
        </div>
      </div>

      {/* Smart Live Moments Operator-Confirmed Cue Suggestions (#7) */}
      <LiveMomentsBar
        moments={liveMoments}
        onLoadTicker={(act) => {
          setTickerDraft((prev) => ({
            ...prev,
            theme: act.theme,
            label: act.label,
            text: act.text,
          }));
          setTickerPvwPulse((n) => n + 1);
          setActiveTab('ticker');
        }}
        onLoadStudio={(act) => {
          setFormatDrafts((prev) => ({
            ...prev,
            [act.format]: getFormatPayload(act.format, act.payload),
          }));
          setCueFormat(act.format);
          if (act.theme) setCueTheme(act.theme);
          setActiveTab('studio');
        }}
        onLoadSlab={(act) => {
          patchSideSlab({
            titleImage: null,
            titleLine1: act.titleLine1,
            titleLine2: act.titleLine2,
          });
          setActiveTab('sideslab');
        }}
        onDismiss={(id) =>
          setDismissedMoments((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          })
        }
      />

      {/* Permanent Bottom Broadcast Status, Active On-Air Layers & Quick Utility Dock */}
      <ActiveLayersBar
        layers={activeLayers}
        isAnyScorebugVisible={isAnyScorebugVisible}
        lastFiredItem={firedHistory[0] || null}
        upNextCue={savedCues.find((c) => c.id === upNextCueId) || savedCues[0] || null}
        showTimeoutsAndFouls={gameState.showTimeoutsAndFouls !== false}
        showTeamRecords={Boolean(gameState.showTeamRecords)}
        hotkeysEnabled={prefs.hotkeysEnabled}
        safeClearGuard={prefs.safeClearGuard}
        isLayoutModified={isLayoutModified}
        onFocusLayer={handleFocusActiveLayer}
        onTakeOffLayer={handleTakeOffActiveLayer}
        onHoldTimer={clearTimer}
        onRecallLast={recallHistoryItem}
        onFireNextCue={fireNextPlaylistCue}
        onPatchScorebugFlag={sendPatch}
        onToggleHotkeys={(v) => updatePrefs({ hotkeysEnabled: v })}
        onToggleSafeClearGuard={(v) => updatePrefs({ safeClearGuard: v })}
        onResetLayout={resetAllLayout}
      />

      <RosterManagerModal
        open={rosterOpen}
        onClose={handleCloseRoster}
        roster={roster}
        onChangeRoster={setRoster}
        awayName={awayName}
        homeName={homeName}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={handleCloseSettings}
        gameState={gameState}
        onFieldChange={handleFieldChange}
        onPatch={sendPatch}
        onSwapTeams={handleSwapTeams}
        onShotClockTenthsModeChange={handleShotClockTenthsModeChange}
        onLogoUpload={handleLogoUpload}
        onLogoReset={handleLogoReset}
      />

      <MobileWarningDialog
        open={showMobileWarning}
        viewportWidth={viewportSize.width}
        viewportHeight={viewportSize.height}
        onContinueAnyway={handleDismissMobileWarning}
      />
    </div>
  );
}
