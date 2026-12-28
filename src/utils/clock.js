/**
 * Shared basketball clock formatting and parsing utilities.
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
