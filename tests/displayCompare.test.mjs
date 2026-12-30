import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultGameState } from '../src/constants/defaultState.js';
import { areScoreboardDisplayEqual } from '../src/utils/displayCompare.js';
import {
  buildWingPatchFromFormat,
  extractWingFormatPayload,
  getWingCueSummary,
  getWingHeaderMeta,
} from '../src/constants/lowerThirdFormats.js';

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

test('areScoreboardDisplayEqual detects multi-format wing format and payload updates', () => {
  const base = createDefaultGameState();
  const withSplits = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      leftLowerThird: {
        ...base.broadcastGraphics.leftLowerThird,
        visible: true,
        format: 'player_splits',
        payload: { firstName: 'MARCO', lastName: 'REYES' },
      },
    },
  };
  assert.equal(areScoreboardDisplayEqual({ gameState: base }, { gameState: withSplits }), false);

  const updatedPayload = {
    ...withSplits,
    broadcastGraphics: {
      ...withSplits.broadcastGraphics,
      leftLowerThird: {
        ...withSplits.broadcastGraphics.leftLowerThird,
        payload: { firstName: 'MARCO', lastName: 'SANTOS' },
      },
    },
  };
  assert.equal(
    areScoreboardDisplayEqual({ gameState: withSplits }, { gameState: updatedPayload }),
    false,
  );
});

test('wing format helpers sync legacy player_card fields and all 6 wing formats', () => {
  const cardPatch = buildWingPatchFromFormat('player_card', {
    firstName: 'JUAN',
    lastName: 'SANTOS',
    position: 'F',
    playerNumber: '7',
    headerTag: '3RD QTR',
    tickerNote: '6 straight 20-pt games',
  });
  assert.equal(cardPatch.format, 'player_card');
  assert.equal(cardPatch.playerName, 'JUAN SANTOS');
  assert.equal(cardPatch.headerTag, '3RD QTR');
  assert.equal(cardPatch.tickerNote, '6 straight 20-pt games');

  // Legacy player_card wing without payload extracts cleanly
  const legacyExtracted = extractWingFormatPayload({
    position: 'G',
    playerNumber: '11',
    playerName: 'CARLOS CRUZ',
    headerTag: 'TONIGHT',
    stats: [{ label: 'PTS', value: '19' }],
    tickerNote: '4-4 FT',
  });
  assert.equal(legacyExtracted.firstName, 'CARLOS');
  assert.equal(legacyExtracted.lastName, 'CRUZ');
  assert.equal(legacyExtracted.playerName, 'CARLOS CRUZ');

  // player_note hides top tab when headerTag is blank, shows when filled
  assert.equal(
    getWingHeaderMeta({ format: 'player_note', payload: { headerTag: '' } }).showTab,
    false,
  );
  assert.equal(
    getWingHeaderMeta({ format: 'player_note', payload: { headerTag: 'MILESTONE' } }).showTab,
    true,
  );

  // Cue summaries format cleanly
  assert.equal(
    getWingCueSummary({
      format: 'scoring_run',
      payload: { runScore: '14-2', runLabel: 'RUN' },
    }),
    'Scoring Run · 14-2 RUN',
  );
});
