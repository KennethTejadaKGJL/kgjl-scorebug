import { formatGameClock, formatShotClock } from './clock.js';

function areTeamsDisplayEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.name === b.name &&
    (a.record || '') === (b.record || '') &&
    a.score === b.score &&
    a.fouls === b.fouls &&
    a.timeouts === b.timeouts &&
    a.possession === b.possession &&
    a.colorMain === b.colorMain &&
    a.colorSecondary === b.colorSecondary &&
    a.colorTertiary === b.colorTertiary &&
    a.colorQuaternary === b.colorQuaternary &&
    a.logo === b.logo
  );
}

function areLowerThirdEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.visible !== b.visible ||
    (a.format || 'player_card') !== (b.format || 'player_card') ||
    a.position !== b.position ||
    a.playerNumber !== b.playerNumber ||
    a.playerName !== b.playerName ||
    a.headerTag !== b.headerTag ||
    a.headshot !== b.headshot ||
    a.tickerNote !== b.tickerNote
  ) {
    return false;
  }
  const sa = Array.isArray(a.stats) ? a.stats : [];
  const sb = Array.isArray(b.stats) ? b.stats : [];
  if (sa.length !== sb.length) return false;
  for (let i = 0; i < sa.length; i += 1) {
    if (sa[i]?.label !== sb[i]?.label || sa[i]?.value !== sb[i]?.value) {
      return false;
    }
  }
  if (a.payload === b.payload) return true;
  try {
    return JSON.stringify(a.payload || {}) === JSON.stringify(b.payload || {});
  } catch {
    return false;
  }
}

function areStandaloneLowerThirdEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.visible !== b.visible ||
    a.format !== b.format ||
    a.theme !== b.theme ||
    a.position !== b.position ||
    a.replaceScorebug !== b.replaceScorebug
  ) {
    return false;
  }
  if (a.payload === b.payload) return true;
  try {
    return JSON.stringify(a.payload || {}) === JSON.stringify(b.payload || {});
  } catch {
    return false;
  }
}

function areCenterTickerEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Boolean(a.active) === Boolean(b.active) &&
    (a.theme || 'away') === (b.theme || 'away') &&
    (a.label || '') === (b.label || '') &&
    (a.text || '') === (b.text || '') &&
    (a.gradientSweep !== false) === (b.gradientSweep !== false) &&
    (a.pulseKey || 0) === (b.pulseKey || 0)
  );
}

function areSideSlabEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    (a.titleLine1 || '') === (b.titleLine1 || '') &&
    (a.titleLine2 || '') === (b.titleLine2 || '') &&
    (a.titleImage || null) === (b.titleImage || null) &&
    (a.showLeagueLogo !== false) === (b.showLeagueLogo !== false) &&
    (a.presenterLabel || '') === (b.presenterLabel || '') &&
    (a.sponsorText || '') === (b.sponsorText || '') &&
    (a.sponsorImage || null) === (b.sponsorImage || null) &&
    (a.position || 'left') === (b.position || 'left') &&
    (a.replaceScorebug !== false) === (b.replaceScorebug !== false) &&
    Math.round((a.glassOpacity ?? 0.78) * 100) === Math.round((b.glassOpacity ?? 0.78) * 100)
  );
}

export function getOverlaySlotView(bg, outputSlot) {
  if (outputSlot === 'overlay2' || outputSlot === 'overlay3') {
    const out = bg?.[outputSlot];
    return {
      scorebugVisible: Boolean(out?.scorebugVisible),
      sideSlabVisible: Boolean(out?.sideSlabVisible),
      standaloneLowerThird: out?.standaloneLowerThird,
    };
  }
  return {
    scorebugVisible: bg?.scorebugVisible !== false,
    sideSlabVisible: Boolean(bg?.sideSlabVisible),
    standaloneLowerThird: bg?.standaloneLowerThird,
  };
}

/**
 * Compares only the visual fields rendered by `ScoreboardUI` (OBS 4K Overlays
 * `/MainOverlay`, `/Overlay2`, `/Overlay3`, Control Panel preview, Settings
 * preview, and Launcher preview) so 10Hz clock ticks above 1:00 / >10s skip
 * DOM reconciliation whenever display text and threshold flags are identical.
 */
export function areScoreboardDisplayEqual(prev, next) {
  const prevScorebugOnly = Boolean(prev?.scorebugOnly);
  const nextScorebugOnly = Boolean(next?.scorebugOnly);
  if (prevScorebugOnly !== nextScorebugOnly) return false;

  const prevSlot = prev?.outputSlot || 'main';
  const nextSlot = next?.outputSlot || 'main';
  if (!prevScorebugOnly && prevSlot !== nextSlot) return false;

  const a = prev?.gameState;
  const b = next?.gameState;
  if (a === b) return true;
  if (!a || !b) return false;

  if (
    a.mainLogo !== b.mainLogo ||
    a.banner !== b.banner ||
    a.period !== b.period ||
    a.periodFormat !== b.periodFormat ||
    a.isEndOfPeriod !== b.isEndOfPeriod ||
    a.isFinal !== b.isFinal ||
    a.showPossessionArrows !== b.showPossessionArrows ||
    (a.showTimeoutsAndFouls !== false) !== (b.showTimeoutsAndFouls !== false) ||
    Boolean(a.showTeamRecords) !== Boolean(b.showTeamRecords) ||
    a.bonusFoulThreshold !== b.bonusFoulThreshold ||
    a.timeoutsFirstHalf !== b.timeoutsFirstHalf ||
    a.timeoutsSecondHalf !== b.timeoutsSecondHalf ||
    a.timeoutsOT !== b.timeoutsOT ||
    !areTeamsDisplayEqual(a.leftTeam, b.leftTeam) ||
    !areTeamsDisplayEqual(a.rightTeam, b.rightTeam)
  ) {
    return false;
  }

  if (!prevScorebugOnly) {
    const aView = getOverlaySlotView(a.broadcastGraphics, prevSlot);
    const bView = getOverlaySlotView(b.broadcastGraphics, nextSlot);

    if (
      aView.scorebugVisible !== bView.scorebugVisible ||
      aView.sideSlabVisible !== bView.sideSlabVisible ||
      (aView.sideSlabVisible &&
        !areSideSlabEqual(a.broadcastGraphics?.sideSlab, b.broadcastGraphics?.sideSlab)) ||
      !areCenterTickerEqual(
        a.broadcastGraphics?.centerTicker,
        b.broadcastGraphics?.centerTicker,
      ) ||
      !areLowerThirdEqual(
        a.broadcastGraphics?.leftLowerThird,
        b.broadcastGraphics?.leftLowerThird,
      ) ||
      !areLowerThirdEqual(
        a.broadcastGraphics?.rightLowerThird,
        b.broadcastGraphics?.rightLowerThird,
      ) ||
      !areStandaloneLowerThirdEqual(aView.standaloneLowerThird, bView.standaloneLowerThird)
    ) {
      return false;
    }
  }

  if (
    (a.gameTimeMs === 0) !== (b.gameTimeMs === 0) ||
    (a.shotClockMs < 0) !== (b.shotClockMs < 0) ||
    (a.shotClockMs === 0) !== (b.shotClockMs === 0) ||
    (a.shotClockMs > 0 && a.shotClockMs <= 5000) !==
      (b.shotClockMs > 0 && b.shotClockMs <= 5000)
  ) {
    return false;
  }

  return (
    formatGameClock(a.gameTimeMs) === formatGameClock(b.gameTimeMs) &&
    formatShotClock(a.shotClockMs, a.shotClockTenthsMode) ===
      formatShotClock(b.shotClockMs, b.shotClockTenthsMode)
  );
}

/**
 * Commit filter for Control Panel (`useScorebugSync`): returns `false` for
 * `broadcastGraphics`-only updates (lower-thirds, wings, center ticker, O1-O3
 * routing) so graphics traffic can never force Control Panel re-renders or
 * add latency to live scoring and clock controls.
 */
export function hasControlPanelStateChange(prev, next) {
  if (prev === next) return false;
  if (!prev || !next) return true;
  if (
    prev.gameTimeMs !== next.gameTimeMs ||
    prev.shotClockMs !== next.shotClockMs ||
    prev.timeoutClockMs !== next.timeoutClockMs ||
    prev.clock !== next.clock ||
    prev.shotClock !== next.shotClock ||
    prev.timeoutClock !== next.timeoutClock ||
    prev.clockRunning !== next.clockRunning ||
    prev.shotClockRunning !== next.shotClockRunning ||
    prev.timeoutClockRunning !== next.timeoutClockRunning ||
    prev.period !== next.period ||
    prev.periodFormat !== next.periodFormat ||
    prev.defaultPeriodTimeMs !== next.defaultPeriodTimeMs ||
    prev.isEndOfPeriod !== next.isEndOfPeriod ||
    prev.isFinal !== next.isFinal ||
    prev.isGameActive !== next.isGameActive ||
    prev.gameTitle !== next.gameTitle ||
    prev.banner !== next.banner ||
    prev.mainLogo !== next.mainLogo ||
    prev.uiTheme !== next.uiTheme ||
    prev.uiStyle !== next.uiStyle ||
    prev.shotClockTenthsMode !== next.shotClockTenthsMode ||
    prev.fullShotClockMs !== next.fullShotClockMs ||
    prev.shortShotClockMs !== next.shortShotClockMs ||
    prev.teamTimeoutDurationMs !== next.teamTimeoutDurationMs ||
    prev.officialTimeoutDurationMs !== next.officialTimeoutDurationMs ||
    prev.broadcastTimeoutDurationMs !== next.broadcastTimeoutDurationMs ||
    prev.timeoutsFirstHalf !== next.timeoutsFirstHalf ||
    prev.timeoutsSecondHalf !== next.timeoutsSecondHalf ||
    prev.timeoutsOT !== next.timeoutsOT ||
    prev.lastTwoMinTimeoutCap !== next.lastTwoMinTimeoutCap ||
    prev.bonusFoulThreshold !== next.bonusFoulThreshold ||
    prev.showPossessionArrows !== next.showPossessionArrows ||
    (prev.showTimeoutsAndFouls !== false) !== (next.showTimeoutsAndFouls !== false) ||
    Boolean(prev.showTeamRecords) !== Boolean(next.showTeamRecords) ||
    prev.showTvSponsors !== next.showTvSponsors ||
    prev.tvSponsorLeft !== next.tvSponsorLeft ||
    prev.tvSponsorRight !== next.tvSponsorRight ||
    !areTeamsDisplayEqual(prev.leftTeam, next.leftTeam) ||
    !areTeamsDisplayEqual(prev.rightTeam, next.rightTeam)
  ) {
    return true;
  }
  return false;
}
