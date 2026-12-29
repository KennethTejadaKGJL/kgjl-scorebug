import { formatGameClock, formatShotClock } from './clock.js';

function areTeamsDisplayEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.name === b.name &&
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

/**
 * Compares only the visual fields rendered by `ScoreboardUI` (OBS 4K Overlay,
 * Control Panel preview, Settings preview, and Launcher preview) so 10Hz clock
 * ticks above 1:00 / >10s skip DOM reconciliation whenever display text and
 * threshold flags are identical.
 */
export function areScoreboardDisplayEqual(prev, next) {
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
    a.bonusFoulThreshold !== b.bonusFoulThreshold ||
    a.timeoutsFirstHalf !== b.timeoutsFirstHalf ||
    a.timeoutsSecondHalf !== b.timeoutsSecondHalf ||
    a.timeoutsOT !== b.timeoutsOT ||
    !areTeamsDisplayEqual(a.leftTeam, b.leftTeam) ||
    !areTeamsDisplayEqual(a.rightTeam, b.rightTeam)
  ) {
    return false;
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
