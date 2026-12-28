/**
 * Shared basketball clock formatting, time parsing, and period lifecycle utilities.
 * Uses ceiling-to-tenths convention (e.g. 2810ms -> "2.9", 0ms -> "0.0").
 */

export const formatGameClock = (ms) => {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const ceiledTenths = Math.ceil(safeMs / 100);
  if (ceiledTenths < 600) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(safeMs / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const formatShotClock = (ms, tenthsMode = 'under10') => {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const ceiledTenths = Math.ceil(ms / 100);
  if (tenthsMode === 'always') {
    return (ceiledTenths / 10).toFixed(1);
  }
  const thresholdTenths = tenthsMode === 'under5' ? 50 : 100;
  if (ceiledTenths < thresholdTenths) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(ms / 1000);
  return seconds.toString();
};

export const formatGameClockCP = (ms) => {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const totalTenths = Math.ceil(safeMs / 100);
  const m = Math.floor(totalTenths / 600);
  const s = Math.floor((totalTenths % 600) / 10);
  const t = totalTenths % 10;
  return `${m}:${s.toString().padStart(2, '0')}.${t}`;
};

export const formatShotClockCP = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return 'OFF';
  const tenths = Math.ceil(ms / 100) / 10;
  return tenths.toFixed(1);
};

export const formatTimeoutClock = (ms) => {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const seconds = Math.ceil(safeMs / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const parseTimeInput = (val) => {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':');
    if (parts.length !== 2) return null;
    if (!/^\d+$/.test(parts[0]) || !/^\d+(\.\d+)?$/.test(parts[1])) return null;
    const m = parseInt(parts[0], 10);
    const s = parseFloat(parts[1]);
    if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0) return null;
    return Math.round((m * 60 + s) * 1000);
  }

  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const s = parseFloat(trimmed);
  if (!Number.isFinite(s) || s < 0) return null;
  return Math.round(s * 1000);
};

export const getPeriodDisplayState = (gameState) => {
  const periodFormat = gameState?.periodFormat || '4quarters';
  const currentPeriodStr = (gameState?.period || '').toString().toUpperCase();
  const isEndOfRegulation =
    (periodFormat === '4quarters' && currentPeriodStr === '4TH') ||
    (periodFormat === '2halves' && currentPeriodStr === '2ND') ||
    (periodFormat === '1period' && currentPeriodStr === '1ST');

  const isOvertime = currentPeriodStr.includes('OT');
  const hidePeriod = periodFormat === '1period' && !isOvertime;
  const isTied = (gameState?.leftTeam?.score ?? 0) === (gameState?.rightTeam?.score ?? 0);

  let finalStr = 'FINAL';
  if (isOvertime) {
    finalStr = currentPeriodStr === 'OT' ? 'FINAL/OT' : `FINAL/${currentPeriodStr}`;
  }

  let endOfPeriodStr = `END OF ${currentPeriodStr}`;
  let shortEndOfPeriodStr = `END ${currentPeriodStr}`;
  if (isEndOfRegulation) {
    endOfPeriodStr = 'END OF REG';
    shortEndOfPeriodStr = 'END REG';
  } else if (periodFormat === '4quarters' && currentPeriodStr === '2ND') {
    endOfPeriodStr = 'HALFTIME';
    shortEndOfPeriodStr = 'HALFTIME';
  }

  const isFinalScenario =
    (isEndOfRegulation || isOvertime) && !isTied && (gameState?.gameTimeMs ?? 0) === 0;

  let endButtonText = `End of ${gameState?.period || '1ST'}`;
  if (isFinalScenario) {
    endButtonText = finalStr;
  } else if (isEndOfRegulation) {
    endButtonText = 'End of Reg';
  } else if (periodFormat === '4quarters' && currentPeriodStr === '2ND') {
    endButtonText = 'Halftime';
  }

  return {
    periodFormat,
    currentPeriodStr,
    isEndOfRegulation,
    isOvertime,
    hidePeriod,
    isTied,
    finalStr,
    endOfPeriodStr,
    shortEndOfPeriodStr,
    isFinalScenario,
    endButtonText,
  };
};

export const getNextPeriodInfo = (gameState) => {
  const periodFormat = gameState?.periodFormat || '4quarters';
  const current = (gameState?.period || '1ST').toString().toUpperCase();

  let next = '1ST';
  if (periodFormat === '4quarters') {
    if (current === '1ST') next = '2ND';
    else if (current === '2ND') next = '3RD';
    else if (current === '3RD') next = '4TH';
    else if (current === '4TH') next = 'OT';
    else if (current === 'OT') next = '2OT';
    else if (current.includes('OT')) {
      const match = current.match(/^(\d+)OT$/);
      next = match ? `${parseInt(match[1], 10) + 1}OT` : 'OT';
    } else next = current;
  } else if (periodFormat === '2halves') {
    if (current === '1ST') next = '2ND';
    else if (current === '2ND') next = 'OT';
    else if (current === 'OT') next = '2OT';
    else if (current.includes('OT')) {
      const match = current.match(/^(\d+)OT$/);
      next = match ? `${parseInt(match[1], 10) + 1}OT` : 'OT';
    } else next = current;
  } else {
    if (current === '1ST') next = 'OT';
    else if (current === 'OT') next = '2OT';
    else if (current.includes('OT')) {
      const match = current.match(/^(\d+)OT$/);
      next = match ? `${parseInt(match[1], 10) + 1}OT` : 'OT';
    } else next = current;
  }

  let shouldResetTimeouts = false;
  let newTimeoutCount = gameState?.timeoutsFirstHalf ?? 2;

  if (periodFormat === '4quarters') {
    if (next === '3RD') {
      shouldResetTimeouts = true;
      newTimeoutCount = gameState?.timeoutsSecondHalf ?? 3;
    } else if (next.includes('OT')) {
      shouldResetTimeouts = true;
      newTimeoutCount = gameState?.timeoutsOT ?? 1;
    }
  } else if (periodFormat === '2halves') {
    if (next === '2ND') {
      shouldResetTimeouts = true;
      newTimeoutCount = gameState?.timeoutsSecondHalf ?? 3;
    } else if (next.includes('OT')) {
      shouldResetTimeouts = true;
      newTimeoutCount = gameState?.timeoutsOT ?? 1;
    }
  } else if (next.includes('OT')) {
    shouldResetTimeouts = true;
    newTimeoutCount = gameState?.timeoutsOT ?? 1;
  }

  return {
    nextPeriod: next,
    shouldResetTimeouts,
    newTimeoutCount,
  };
};
