import { formatGameClock } from './clock.js';

/**
 * Pure, deterministic Live Moments detector for Broadcast Panel.
 * Watches score, foul, timeout, period, and clock transitions and produces
 * operator-confirmed 1-click cue suggestions (NEVER auto-fires anything).
 */

export function createMomentTracker(initialState = null) {
  const away = initialState?.leftTeam?.score ?? 0;
  const home = initialState?.rightTeam?.score ?? 0;
  const leadSide = away > home ? 'away' : home > away ? 'home' : 'tied';
  return {
    scoreHistory: [
      {
        away,
        home,
        period: initialState?.period || '1ST',
        gameTimeMs: initialState?.gameTimeMs ?? 600000,
      },
    ],
    lastAway: away,
    lastHome: home,
    lastLeadSide: leadSide,
    leadChangeEvent: null,
    lastPeriod: initialState?.period || '1ST',
  };
}

export function updateMomentTracker(tracker, state) {
  if (!state) return tracker;
  const away = state.leftTeam?.score ?? 0;
  const home = state.rightTeam?.score ?? 0;
  const period = state.period || '1ST';
  const gameTimeMs = state.gameTimeMs ?? 0;

  // Game reset detection
  if (away === 0 && home === 0 && (tracker.lastAway > 0 || tracker.lastHome > 0)) {
    return createMomentTracker(state);
  }

  let scoreHistory = tracker.scoreHistory;
  let lastLeadSide = tracker.lastLeadSide;
  let leadChangeEvent = tracker.leadChangeEvent;

  if (away !== tracker.lastAway || home !== tracker.lastHome) {
    // Score correction / decrease: keep history sane
    if (away < tracker.lastAway || home < tracker.lastHome) {
      scoreHistory = [{ away, home, period, gameTimeMs }];
    } else {
      scoreHistory = [...scoreHistory.slice(-29), { away, home, period, gameTimeMs }];
    }

    const nextLead = away > home ? 'away' : home > away ? 'home' : 'tied';
    if (
      nextLead !== 'tied' &&
      tracker.lastLeadSide !== 'tied' &&
      nextLead !== tracker.lastLeadSide
    ) {
      leadChangeEvent = {
        side: nextLead,
        away,
        home,
        period,
      };
    } else if (nextLead !== 'tied') {
      lastLeadSide = nextLead;
    }
    if (nextLead !== 'tied') {
      lastLeadSide = nextLead;
    }
  }

  if (period !== tracker.lastPeriod) {
    // Clear stale lead change alert across period breaks
    leadChangeEvent = null;
  }

  return {
    scoreHistory,
    lastAway: away,
    lastHome: home,
    lastLeadSide,
    leadChangeEvent,
    lastPeriod: period,
  };
}

/**
 * Finds the strongest recent scoring run from scoreHistory where one team
 * outscored the other by at least 6 points (and scored at least 6 points).
 */
export function computeBestScoringRun(scoreHistory) {
  if (!Array.isArray(scoreHistory) || scoreHistory.length < 2) return null;
  const latest = scoreHistory[scoreHistory.length - 1];
  let best = null;

  for (let i = scoreHistory.length - 2; i >= 0; i -= 1) {
    const snap = scoreHistory[i];
    const dAway = latest.away - snap.away;
    const dHome = latest.home - snap.home;
    if (dAway < 0 || dHome < 0) continue;

    if (dAway >= 6 && dAway - dHome >= 6 && dHome <= Math.floor(dAway * 0.45)) {
      const margin = dAway - dHome;
      if (!best || margin > best.margin || (margin === best.margin && dAway > best.forPts)) {
        best = {
          side: 'away',
          forPts: dAway,
          againstPts: dHome,
          margin,
          spanPeriod: snap.period,
          startMs: snap.gameTimeMs,
          endMs: latest.gameTimeMs,
        };
      }
    } else if (dHome >= 6 && dHome - dAway >= 6 && dAway <= Math.floor(dHome * 0.45)) {
      const margin = dHome - dAway;
      if (!best || margin > best.margin || (margin === best.margin && dHome > best.forPts)) {
        best = {
          side: 'home',
          forPts: dHome,
          againstPts: dAway,
          margin,
          spanPeriod: snap.period,
          startMs: snap.gameTimeMs,
          endMs: latest.gameTimeMs,
        };
      }
    }
  }
  return best;
}

export function detectLiveMoments(tracker, gameState, dismissedIds = new Set()) {
  if (!gameState) return [];
  const awayName = gameState.leftTeam?.name || 'AWAY';
  const homeName = gameState.rightTeam?.name || 'HOME';
  const awayScore = gameState.leftTeam?.score ?? 0;
  const homeScore = gameState.rightTeam?.score ?? 0;
  const awayFouls = gameState.leftTeam?.fouls ?? 0;
  const homeFouls = gameState.rightTeam?.fouls ?? 0;
  const bonusThreshold = gameState.bonusFoulThreshold ?? 4;
  const period = gameState.period || '1ST';
  const gameTimeMs = gameState.gameTimeMs ?? 0;

  const moments = [];

  // 1. Scoring Run
  const run = computeBestScoringRun(tracker?.scoreHistory);
  if (run) {
    const teamName = run.side === 'away' ? awayName : homeName;
    const id = `run:${run.side}:${run.forPts}-${run.againstPts}`;
    const runScore = `${run.forPts}-${run.againstPts}`;
    const isUnanswered = run.againstPts === 0;
    const spanTag =
      run.spanPeriod === period && run.startMs > run.endMs
        ? `LAST ${formatGameClock(run.startMs - run.endMs)}`
        : `${period} SURGE`;
    moments.push({
      id,
      kind: 'scoring_run',
      severity: 'hot',
      theme: run.side,
      badge: `${runScore} RUN`,
      title: `${teamName} ${isUnanswered ? 'UNANSWERED ' : ''}${runScore} RUN`,
      tickerAction: {
        theme: run.side,
        label: 'SCORING RUN',
        text: `${teamName} ON A ${runScore} RUN (${awayName} ${awayScore} - ${homeScore} ${homeName})`,
      },
      studioAction: {
        format: 'scoring_run',
        theme: run.side,
        payload: {
          headerTag: 'SCORING RUN',
          spanTag,
          runScore,
          runLabel: isUnanswered ? 'UNANSWERED' : 'RUN',
          headline: `${teamName} TAKING CONTROL`,
          splits: [
            { label: awayName, value: String(awayScore) },
            { label: homeName, value: String(homeScore) },
            { label: 'RUN', value: runScore },
          ],
        },
      },
    });
  }

  // 2. Timeout Break -> Suggest Side Slab
  if (gameState.timeoutClockRunning) {
    const id = `timeout:${period}:${Math.round((gameState.timeoutClockMs || 0) / 10000)}`;
    moments.push({
      id,
      kind: 'timeout',
      severity: 'warn',
      theme: 'neutral',
      badge: 'TIMEOUT',
      title: `Timeout (${gameState.timeoutClock || '1:00'}) · Ready Side Slab`,
      slabAction: {
        titleLine1: 'TIMEOUT',
        titleLine2: 'ON THE FLOOR',
      },
      tickerAction: {
        theme: 'neutral',
        label: 'TIMEOUT',
        text: `TIMEOUT ON THE FLOOR · ${awayName} ${awayScore} - ${homeScore} ${homeName} (${period})`,
      },
    });
  }

  // 3. Bonus Alert
  if (homeFouls >= bonusThreshold) {
    moments.push({
      id: `bonus:away:${period}`,
      kind: 'bonus',
      severity: 'warn',
      theme: 'away',
      badge: 'BONUS',
      title: `${awayName} in the Bonus`,
      tickerAction: {
        theme: 'away',
        label: 'BONUS',
        text: `${awayName} NOW IN THE BONUS FOR THE REST OF THE ${period}`,
      },
    });
  }
  if (awayFouls >= bonusThreshold) {
    moments.push({
      id: `bonus:home:${period}`,
      kind: 'bonus',
      severity: 'warn',
      theme: 'home',
      badge: 'BONUS',
      title: `${homeName} in the Bonus`,
      tickerAction: {
        theme: 'home',
        label: 'BONUS',
        text: `${homeName} NOW IN THE BONUS FOR THE REST OF THE ${period}`,
      },
    });
  }

  // 4. End of Period / Halftime / Final -> Suggest Side Slab
  if (gameState.isFinal) {
    moments.push({
      id: `final:${awayScore}-${homeScore}`,
      kind: 'period_end',
      severity: 'hot',
      theme: 'neutral',
      badge: 'FINAL',
      title: `Final Score Slab (${awayName} ${awayScore} - ${homeScore} ${homeName})`,
      slabAction: {
        titleLine1: 'FINAL',
        titleLine2: 'SCORE',
      },
      tickerAction: {
        theme: 'neutral',
        label: 'FINAL',
        text: `FINAL SCORE · ${awayName} ${awayScore} - ${homeScore} ${homeName}`,
      },
    });
  } else if (gameState.isEndOfPeriod) {
    const isHalftime =
      (gameState.periodFormat === '4quarters' && period === '2ND') ||
      (gameState.periodFormat === '2halves' && period === '1ST');
    moments.push({
      id: `eop:${period}`,
      kind: 'period_end',
      severity: 'info',
      theme: 'neutral',
      badge: isHalftime ? 'HALFTIME' : `END ${period}`,
      title: isHalftime ? 'Halftime Report Side Slab' : `End of ${period} Break Slab`,
      slabAction: {
        titleLine1: isHalftime ? 'HALFTIME' : `END OF ${period}`,
        titleLine2: isHalftime ? 'REPORT' : 'BREAK',
      },
      tickerAction: {
        theme: 'neutral',
        label: isHalftime ? 'HALFTIME' : `END OF ${period}`,
        text: `${awayName} ${awayScore} - ${homeScore} ${homeName}`,
      },
    });
  }

  // 5. Lead Change
  if (tracker?.leadChangeEvent) {
    const lc = tracker.leadChangeEvent;
    const leaderName = lc.side === 'away' ? awayName : homeName;
    moments.push({
      id: `lead:${lc.side}:${lc.away}-${lc.home}`,
      kind: 'lead_change',
      severity: 'hot',
      theme: lc.side,
      badge: 'LEAD CHANGE',
      title: `${leaderName} takes lead (${awayScore}-${homeScore})`,
      tickerAction: {
        theme: lc.side,
        label: 'LEAD CHANGE',
        text: `${leaderName} TAKES THE LEAD · ${awayName} ${awayScore} - ${homeScore} ${homeName}`,
      },
    });
  }

  // 6. Clutch Time (< 2:00 in 4TH/2ND/OT & margin <= 5)
  const isLatePeriod =
    period === '4TH' ||
    (gameState.periodFormat === '2halves' && period === '2ND') ||
    period.includes('OT');
  const margin = Math.abs(awayScore - homeScore);
  if (isLatePeriod && gameTimeMs > 0 && gameTimeMs <= 120_000 && margin <= 5 && (awayScore > 0 || homeScore > 0)) {
    moments.push({
      id: `clutch:${period}`,
      kind: 'clutch',
      severity: 'hot',
      theme: 'neutral',
      badge: 'CLUTCH TIME',
      title: margin === 0 ? `Tied ${awayScore}-${homeScore} under 2:00` : `${margin}-pt game under 2:00`,
      tickerAction: {
        theme: 'neutral',
        label: 'CLUTCH TIME',
        text:
          margin === 0
            ? `ALL TIED AT ${awayScore} WITH ${formatGameClock(gameTimeMs)} LEFT IN ${period}`
            : `${awayScore > homeScore ? awayName : homeName} BY ${margin} WITH ${formatGameClock(gameTimeMs)} REMAINING`,
      },
    });
  } else if (awayScore > 0 && awayScore === homeScore) {
    moments.push({
      id: `tied:${awayScore}`,
      kind: 'tied',
      severity: 'info',
      theme: 'neutral',
      badge: 'TIED',
      title: `All Tied at ${awayScore}`,
      tickerAction: {
        theme: 'neutral',
        label: 'TIED GAME',
        text: `ALL TIED AT ${awayScore} IN THE ${period}`,
      },
    });
  }

  return moments.filter((m) => !dismissedIds.has(m.id)).slice(0, 4);
}
