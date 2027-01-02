import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYOUT_LAYOUT,
  DEFAULT_PLAYOUT_PREFS,
  PLAYOUT_LAYOUT_BOUNDS,
  clampNumber,
  isDefaultPlayoutLayout,
  isMobileBroadcastViewport,
  resizeAdjacentWeights,
  sanitizePlayoutLayout,
  sanitizePlayoutPrefs,
} from '../src/utils/playoutLayout.js';

test('clampNumber handles invalid values and bounds safely', () => {
  assert.equal(clampNumber(100, 50, 200), 100);
  assert.equal(clampNumber(10, 50, 200), 50);
  assert.equal(clampNumber(999, 50, 200), 200);
  assert.equal(clampNumber('bad', 50, 200), 50);
  assert.equal(clampNumber(100, 200, 50), 200);
});

test('sanitizePlayoutLayout returns defaults for empty/corrupt inputs and clamps extremes', () => {
  assert.deepEqual(sanitizePlayoutLayout(null), {
    multiviewerHeight: DEFAULT_PLAYOUT_LAYOUT.multiviewerHeight,
    mvWeights: [...DEFAULT_PLAYOUT_LAYOUT.mvWeights],
    programSplit: DEFAULT_PLAYOUT_LAYOUT.programSplit,
    rundownWidth: DEFAULT_PLAYOUT_LAYOUT.rundownWidth,
    pvwHeight: DEFAULT_PLAYOUT_LAYOUT.pvwHeight,
    wingsSplit: DEFAULT_PLAYOUT_LAYOUT.wingsSplit,
  });

  const clamped = sanitizePlayoutLayout({
    multiviewerHeight: 9999,
    mvWeights: [0.05, 1.5, 1.2, 99],
    programSplit: 95,
    rundownWidth: 10,
    pvwHeight: -50,
    wingsSplit: 95,
  });

  assert.equal(clamped.multiviewerHeight, PLAYOUT_LAYOUT_BOUNDS.multiviewerHeight.max);
  assert.equal(clamped.mvWeights[0], DEFAULT_PLAYOUT_LAYOUT.mvWeights[0]);
  assert.equal(clamped.mvWeights[1], 1.5);
  assert.equal(clamped.mvWeights[2], 1.2);
  assert.equal(clamped.mvWeights[3], DEFAULT_PLAYOUT_LAYOUT.mvWeights[3]);
  assert.equal(clamped.programSplit, PLAYOUT_LAYOUT_BOUNDS.programSplit.max);
  assert.equal(clamped.rundownWidth, PLAYOUT_LAYOUT_BOUNDS.rundownWidth.min);
  assert.equal(clamped.pvwHeight, PLAYOUT_LAYOUT_BOUNDS.pvwHeight.min);
  assert.equal(clamped.wingsSplit, PLAYOUT_LAYOUT_BOUNDS.wingsSplit.max);
});

test('resizeAdjacentWeights preserves pair sum, clamps minWeight, and leaves other panes untouched', () => {
  const start = [2.15, 1, 1, 1];
  const resized = resizeAdjacentWeights(start, 0, 120, 1200);

  // Pair sum preserved (within floating-point rounding)
  assert.ok(Math.abs(resized[0] + resized[1] - (start[0] + start[1])) < 0.002);
  assert.ok(resized[0] > start[0]);
  assert.ok(resized[1] < start[1]);
  // Non-adjacent monitors completely unchanged
  assert.equal(resized[2], start[2]);
  assert.equal(resized[3], start[3]);

  // Extreme drag right clamps right neighbor to mvMinWeight
  const extremeRight = resizeAdjacentWeights(start, 0, 9999, 1200);
  assert.equal(extremeRight[1], PLAYOUT_LAYOUT_BOUNDS.mvMinWeight);
  assert.ok(Math.abs(extremeRight[0] + extremeRight[1] - (start[0] + start[1])) < 0.002);

  // Extreme drag left clamps left neighbor to mvMinWeight
  const extremeLeft = resizeAdjacentWeights(start, 1, -9999, 1200);
  assert.equal(extremeLeft[1], PLAYOUT_LAYOUT_BOUNDS.mvMinWeight);
  assert.equal(extremeLeft[0], start[0]);
  assert.equal(extremeLeft[3], start[3]);
});

test('isDefaultPlayoutLayout detects default vs customized panel layouts', () => {
  const base = sanitizePlayoutLayout(DEFAULT_PLAYOUT_LAYOUT);
  assert.equal(isDefaultPlayoutLayout(base), true);
  assert.equal(isDefaultPlayoutLayout({ ...base, multiviewerHeight: 300 }), false);
  assert.equal(isDefaultPlayoutLayout({ ...base, programSplit: 64 }), false);
  assert.equal(isDefaultPlayoutLayout({ ...base, rundownWidth: 380 }), false);
  assert.equal(isDefaultPlayoutLayout({ ...base, pvwHeight: 200 }), false);
  assert.equal(isDefaultPlayoutLayout({ ...base, wingsSplit: 60 }), false);
  assert.equal(isDefaultPlayoutLayout({ ...base, mvWeights: [2.5, 0.65, 1, 1] }), false);
});

test('sanitizePlayoutPrefs defaults to program view, maps legacy focus, and validates programSlot', () => {
  assert.deepEqual(sanitizePlayoutPrefs(null), { ...DEFAULT_PLAYOUT_PREFS });
  assert.equal(sanitizePlayoutPrefs({ wallPreset: 'focus' }).wallPreset, 'program');
  assert.equal(sanitizePlayoutPrefs({ wallPreset: 'quad' }).wallPreset, 'quad');
  assert.equal(sanitizePlayoutPrefs({ wallPreset: 'single' }).wallPreset, 'single');
  assert.equal(sanitizePlayoutPrefs({ wallPreset: 'unknown' }).wallPreset, 'program');
  assert.equal(sanitizePlayoutPrefs({ programSlot: 'overlay2' }).programSlot, 'overlay2');
  assert.equal(sanitizePlayoutPrefs({ programSlot: 'tv' }).programSlot, 'tv');
  assert.equal(sanitizePlayoutPrefs({ programSlot: 'bogus' }).programSlot, 'main');
});

test('isMobileBroadcastViewport flags phones, portrait tablets, and narrow touch screens only', () => {
  const fine = () => ({ matches: false });
  const coarse = () => ({ matches: true });

  // Portrait phone
  assert.equal(isMobileBroadcastViewport({ innerWidth: 390, innerHeight: 844, matchMedia: coarse }), true);
  // Landscape phone
  assert.equal(isMobileBroadcastViewport({ innerWidth: 844, innerHeight: 390, matchMedia: coarse }), true);
  // Portrait tablet
  assert.equal(isMobileBroadcastViewport({ innerWidth: 820, innerHeight: 1180, matchMedia: coarse }), true);
  // Small landscape touch tablet (1024x600)
  assert.equal(isMobileBroadcastViewport({ innerWidth: 1024, innerHeight: 600, matchMedia: coarse }), true);
  // Large landscape tablet (1180x820) — allowed
  assert.equal(isMobileBroadcastViewport({ innerWidth: 1180, innerHeight: 820, matchMedia: coarse }), false);
  // Desktop laptop (1366x768) & workstation (1440x900) — allowed
  assert.equal(isMobileBroadcastViewport({ innerWidth: 1366, innerHeight: 768, matchMedia: fine }), false);
  assert.equal(isMobileBroadcastViewport({ innerWidth: 1440, innerHeight: 900, matchMedia: fine }), false);
});
