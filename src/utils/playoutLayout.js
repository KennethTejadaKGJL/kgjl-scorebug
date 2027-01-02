export const PLAYOUT_LAYOUT_STORAGE_KEY = 'kgjl.playoutLayout.v1';

export const DEFAULT_PLAYOUT_LAYOUT = Object.freeze({
  multiviewerHeight: 276,
  mvWeights: Object.freeze([1.85, 1, 1, 1]),
  programSplit: 58,
  rundownWidth: 286,
  pvwHeight: 118,
  wingsSplit: 50,
});

export const PLAYOUT_LAYOUT_BOUNDS = Object.freeze({
  multiviewerHeight: { min: 168, max: 540 },
  mvMinWeight: 0.64,
  programSplit: { min: 36, max: 74 },
  rundownWidth: { min: 224, max: 560 },
  pvwHeight: { min: 86, max: 360 },
  wingsSplit: { min: 28, max: 72 },
});

export function clampNumber(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  if (max < min) return min;
  return Math.min(max, Math.max(min, num));
}

export function sanitizePlayoutLayout(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mvRaw = Array.isArray(src.mvWeights) && src.mvWeights.length === 4
    ? src.mvWeights
    : DEFAULT_PLAYOUT_LAYOUT.mvWeights;

  const mvWeights = mvRaw.map((w, idx) => {
    const num = Number(w);
    return Number.isFinite(num) && num >= PLAYOUT_LAYOUT_BOUNDS.mvMinWeight && num <= 6
      ? Math.round(num * 1000) / 1000
      : DEFAULT_PLAYOUT_LAYOUT.mvWeights[idx];
  });

  return {
    multiviewerHeight: Math.round(
      clampNumber(
        src.multiviewerHeight ?? DEFAULT_PLAYOUT_LAYOUT.multiviewerHeight,
        PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.min,
        PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max,
      ),
    ),
    mvWeights,
    programSplit:
      Math.round(
        clampNumber(
          src.programSplit ?? DEFAULT_PLAYOUT_LAYOUT.programSplit,
          PLAYOUT_LAYOUT_BOUNDS.programSplit.min,
          PLAYOUT_LAYOUT_BOUNDS.programSplit.max,
        ) * 10,
      ) / 10,
    rundownWidth: Math.round(
      clampNumber(
        src.rundownWidth ?? DEFAULT_PLAYOUT_LAYOUT.rundownWidth,
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min,
        PLAYOUT_LAYOUT_BOUNDS.rundownWidth.max,
      ),
    ),
    pvwHeight: Math.round(
      clampNumber(
        src.pvwHeight ?? DEFAULT_PLAYOUT_LAYOUT.pvwHeight,
        PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min,
        PLAYOUT_LAYOUT_BOUNDS.pvwHeight.max,
      ),
    ),
    wingsSplit:
      Math.round(
        clampNumber(
          src.wingsSplit ?? DEFAULT_PLAYOUT_LAYOUT.wingsSplit,
          PLAYOUT_LAYOUT_BOUNDS.wingsSplit.min,
          PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max,
        ) * 10,
      ) / 10,
  };
}

/**
 * Adjusts two adjacent flex weights (`leftIndex` and `leftIndex + 1`) by a pixel delta
 * while keeping their combined weight constant so non-adjacent panels remain stationary.
 */
export function resizeAdjacentWeights(
  weights,
  leftIndex,
  deltaPx,
  totalTrackPx,
  minWeight = PLAYOUT_LAYOUT_BOUNDS.mvMinWeight,
) {
  if (!Array.isArray(weights) || leftIndex < 0 || leftIndex >= weights.length - 1) {
    return weights;
  }
  const safeTrack = Math.max(200, Number(totalTrackPx) || 0);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0) return weights;

  const weightDelta = (deltaPx / safeTrack) * totalWeight;
  const pairSum = weights[leftIndex] + weights[leftIndex + 1];
  const minBound = Math.min(minWeight, pairSum / 2);
  const maxLeft = pairSum - minBound;

  const nextLeft = clampNumber(weights[leftIndex] + weightDelta, minBound, maxLeft);
  const nextRight = pairSum - nextLeft;

  const next = [...weights];
  next[leftIndex] = Math.round(nextLeft * 1000) / 1000;
  next[leftIndex + 1] = Math.round(nextRight * 1000) / 1000;
  return next;
}

export function isDefaultPlayoutLayout(layout) {
  if (!layout) return true;
  if (
    Math.abs(layout.multiviewerHeight - DEFAULT_PLAYOUT_LAYOUT.multiviewerHeight) > 1 ||
    Math.abs((layout.programSplit ?? DEFAULT_PLAYOUT_LAYOUT.programSplit) - DEFAULT_PLAYOUT_LAYOUT.programSplit) > 0.2 ||
    Math.abs(layout.rundownWidth - DEFAULT_PLAYOUT_LAYOUT.rundownWidth) > 1 ||
    Math.abs(layout.pvwHeight - DEFAULT_PLAYOUT_LAYOUT.pvwHeight) > 1 ||
    Math.abs(layout.wingsSplit - DEFAULT_PLAYOUT_LAYOUT.wingsSplit) > 0.2
  ) {
    return false;
  }
  const w = layout.mvWeights || [];
  return DEFAULT_PLAYOUT_LAYOUT.mvWeights.every((def, i) => Math.abs((w[i] ?? def) - def) <= 0.01);
}

export function loadPlayoutLayout() {
  try {
    const raw = window.localStorage.getItem(PLAYOUT_LAYOUT_STORAGE_KEY);
    if (!raw) return sanitizePlayoutLayout(DEFAULT_PLAYOUT_LAYOUT);
    return sanitizePlayoutLayout(JSON.parse(raw));
  } catch {
    return sanitizePlayoutLayout(DEFAULT_PLAYOUT_LAYOUT);
  }
}

export function savePlayoutLayout(layout) {
  try {
    window.localStorage.setItem(PLAYOUT_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export const PLAYOUT_PREFS_STORAGE_KEY = 'kgjl.playoutPrefs.v2';
const LEGACY_PLAYOUT_PREFS_KEY = 'kgjl.playoutPrefs.v1';

export const DEFAULT_PLAYOUT_PREFS = Object.freeze({
  wallPreset: 'program', // 'program' | '4up' | 'quad' | 'single' | 'hidden'
  programSlot: 'main', // 'main' | 'overlay2' | 'overlay3' | 'tv'
  safeGuides: false,
  backdrop: 'dark', // 'dark' | 'checker' | 'arena' | 'chroma'
  lowCpuMode: false,
  stagingMode: 'safe', // 'safe' | 'live'
  hotkeysEnabled: false,
  safeClearGuard: true,
});

const VALID_WALL_PRESETS = new Set(['program', '4up', 'quad', 'single', 'hidden']);
const VALID_PROGRAM_SLOTS = new Set(['main', 'overlay2', 'overlay3', 'tv']);
const VALID_BACKDROPS = new Set(['dark', 'checker', 'arena', 'chroma']);

export function sanitizePlayoutPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mappedPreset = src.wallPreset === 'focus' ? 'program' : src.wallPreset;
  return {
    wallPreset: VALID_WALL_PRESETS.has(mappedPreset)
      ? mappedPreset
      : DEFAULT_PLAYOUT_PREFS.wallPreset,
    programSlot: VALID_PROGRAM_SLOTS.has(src.programSlot)
      ? src.programSlot
      : DEFAULT_PLAYOUT_PREFS.programSlot,
    safeGuides: Boolean(src.safeGuides),
    backdrop: VALID_BACKDROPS.has(src.backdrop)
      ? src.backdrop
      : DEFAULT_PLAYOUT_PREFS.backdrop,
    lowCpuMode: Boolean(src.lowCpuMode),
    stagingMode: src.stagingMode === 'live' ? 'live' : 'safe',
    hotkeysEnabled: Boolean(src.hotkeysEnabled),
    safeClearGuard: src.safeClearGuard !== false,
  };
}

export function loadPlayoutPrefs() {
  try {
    const raw = window.localStorage.getItem(PLAYOUT_PREFS_STORAGE_KEY);
    if (raw) return sanitizePlayoutPrefs(JSON.parse(raw));
    const legacyRaw = window.localStorage.getItem(LEGACY_PLAYOUT_PREFS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      // Migrate operator settings from v1 while adopting the new 'program' default view
      return sanitizePlayoutPrefs({ ...legacy, wallPreset: DEFAULT_PLAYOUT_PREFS.wallPreset });
    }
    return { ...DEFAULT_PLAYOUT_PREFS };
  } catch {
    return { ...DEFAULT_PLAYOUT_PREFS };
  }
}

export function savePlayoutPrefs(prefs) {
  try {
    window.localStorage.setItem(
      PLAYOUT_PREFS_STORAGE_KEY,
      JSON.stringify(sanitizePlayoutPrefs(prefs)),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export const MOBILE_WARN_DISMISSED_KEY = 'kgjl.bpMobileWarnDismissed.v1';
export const BROADCAST_MIN_DESKTOP_WIDTH = 1024;

/**
 * Returns true when the current viewport is a phone, portrait tablet, or narrow
 * touch/desktop screen below the desktop Broadcast Playout threshold.
 */
export function isMobileBroadcastViewport(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const w = Number(win.innerWidth) || 0;
  const h = Number(win.innerHeight) || 0;
  if (w > 0 && w < BROADCAST_MIN_DESKTOP_WIDTH) return true;
  try {
    const isCoarse = Boolean(win.matchMedia?.('(pointer: coarse)')?.matches);
    if (isCoarse && Math.min(w, h) < 768) return true;
  } catch {
    // Ignore unsupported matchMedia
  }
  return false;
}

export function loadMobileWarningDismissed() {
  try {
    return window.sessionStorage.getItem(MOBILE_WARN_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMobileWarningDismissed() {
  try {
    window.sessionStorage.setItem(MOBILE_WARN_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}


