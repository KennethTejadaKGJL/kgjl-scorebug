import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultGameState } from '../src/constants/defaultState.js';
import { areScoreboardDisplayEqual } from '../src/utils/displayCompare.js';

test('areScoreboardDisplayEqual skips sub-second ticks above 1:00 and >10s shot clock', () => {
  const prev = {
    gameState: {
      ...createDefaultGameState(),
      gameTimeMs: 594_900, // 9:55
      shotClockMs: 23_900, // 24
    },
  };
  const next = {
    gameState: {
      ...prev.gameState,
      gameTimeMs: 594_200, // still 9:55
      shotClockMs: 23_200, // still 24
    },
  };
  assert.equal(areScoreboardDisplayEqual(prev, next), true);
});

test('areScoreboardDisplayEqual detects whole-second flip, <1:00 tenths, and 5s warning transition', () => {
  const base = createDefaultGameState();

  // Whole-second flip above 1:00
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: { ...base, gameTimeMs: 594_100 } }, // 9:55
      { gameState: { ...base, gameTimeMs: 593_900 } }, // 9:54
    ),
    false,
  );

  // Tenths under 1:00
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: { ...base, gameTimeMs: 59_800 } }, // 59.8
      { gameState: { ...base, gameTimeMs: 59_700 } }, // 59.7
    ),
    false,
  );

  // Shot clock warning transition (5.1s -> 5.0s)
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: { ...base, shotClockMs: 5_100 } },
      { gameState: { ...base, shotClockMs: 5_000 } },
    ),
    false,
  );

  // Team score change
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base },
      { gameState: { ...base, leftTeam: { ...base.leftTeam, score: 2 } } },
    ),
    false,
  );
});

test('areScoreboardDisplayEqual detects scorebugVisible toggle and standaloneLowerThird changes', () => {
  const base = createDefaultGameState();

  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base },
      {
        gameState: {
          ...base,
          broadcastGraphics: { ...base.broadcastGraphics, scorebugVisible: false },
        },
      },
    ),
    false,
  );

  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base },
      {
        gameState: {
          ...base,
          broadcastGraphics: {
            ...base.broadcastGraphics,
            standaloneLowerThird: {
              ...base.broadcastGraphics.standaloneLowerThird,
              visible: true,
              format: 'scoring_run',
              theme: 'neutral',
            },
          },
        },
      },
    ),
    false,
  );
});
