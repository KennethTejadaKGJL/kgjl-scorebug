import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultGameState } from '../src/constants/defaultState.js';
import {
  areScoreboardDisplayEqual,
  hasControlPanelStateChange,
} from '../src/utils/displayCompare.js';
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

test('areScoreboardDisplayEqual tracks centerTicker updates and isolates overlay2/overlay3 outputSlots', () => {
  const base = createDefaultGameState();

  // Center Bottom Ticker activation & pulseKey re-sweep invalidate display equality
  const withTicker = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      centerTicker: {
        ...base.broadcastGraphics.centerTicker,
        active: true,
        theme: 'home',
        label: 'HOT HAND',
        text: 'REYES 22 PTS',
        pulseKey: 1,
      },
    },
  };
  assert.equal(
    areScoreboardDisplayEqual({ gameState: base, outputSlot: 'main' }, { gameState: withTicker, outputSlot: 'main' }),
    false,
  );
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: withTicker, outputSlot: 'main' },
      {
        gameState: {
          ...withTicker,
          broadcastGraphics: {
            ...withTicker.broadcastGraphics,
            centerTicker: { ...withTicker.broadcastGraphics.centerTicker, pulseKey: 2 },
          },
        },
        outputSlot: 'main',
      },
    ),
    false,
  );

  // Changes on overlay2 do not trigger main overlay re-renders, while overlay2 detects them
  const withOv2Scorebug = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      overlay2: {
        ...base.broadcastGraphics.overlay2,
        scorebugVisible: true,
      },
    },
  };
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'main' },
      { gameState: withOv2Scorebug, outputSlot: 'main' },
    ),
    true,
  );
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'overlay2' },
      { gameState: withOv2Scorebug, outputSlot: 'overlay2' },
    ),
    false,
  );

  // Standalone L3 on overlay3 is tracked independently from main and overlay2
  const withOv3L3 = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      overlay3: {
        ...base.broadcastGraphics.overlay3,
        standaloneLowerThird: {
          ...base.broadcastGraphics.overlay3.standaloneLowerThird,
          visible: true,
          format: 'head_to_head',
          theme: 'neutral',
        },
      },
    },
  };
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'overlay2' },
      { gameState: withOv3L3, outputSlot: 'overlay2' },
    ),
    true,
  );
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'overlay3' },
      { gameState: withOv3L3, outputSlot: 'overlay3' },
    ),
    false,
  );
});

test('areScoreboardDisplayEqual in scorebugOnly mode ignores broadcast graphics toggles while tracking core scorebug changes', () => {
  const base = createDefaultGameState();
  const withAllBroadcastGraphics = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      scorebugVisible: false,
      leftLowerThird: {
        ...base.broadcastGraphics.leftLowerThird,
        visible: true,
        playerName: 'J. DELA CRUZ',
      },
      rightLowerThird: {
        ...base.broadcastGraphics.rightLowerThird,
        visible: true,
        playerName: 'M. REYES',
      },
      standaloneLowerThird: {
        ...base.broadcastGraphics.standaloneLowerThird,
        visible: true,
        format: 'scoring_run',
        replaceScorebug: true,
      },
      centerTicker: {
        ...base.broadcastGraphics.centerTicker,
        active: true,
        theme: 'away',
        label: 'RUN',
        text: '12-0 RUN OVER LAST 3:10',
        pulseKey: 4,
      },
    },
  };

  // Operator previews (Control Panel, Settings Modal, Launcher) ignore all broadcast graphics changes
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, scorebugOnly: true },
      { gameState: withAllBroadcastGraphics, scorebugOnly: true },
    ),
    true,
  );

  // Full overlay/Broadcast Panel previews still detect those exact changes
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, scorebugOnly: false },
      { gameState: withAllBroadcastGraphics, scorebugOnly: false },
    ),
    false,
  );

  // Core scorebug changes (score, banner, period, colors) still trigger re-renders in scorebugOnly mode
  const withScoreChange = {
    ...withAllBroadcastGraphics,
    leftTeam: { ...withAllBroadcastGraphics.leftTeam, score: 3 },
  };
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: withAllBroadcastGraphics, scorebugOnly: true },
      { gameState: withScoreChange, scorebugOnly: true },
    ),
    false,
  );
});

test('hasControlPanelStateChange ignores all broadcastGraphics updates while detecting clock and score changes', () => {
  const base = createDefaultGameState();
  const withHeavyGraphics = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      scorebugVisible: false,
      leftLowerThird: { ...base.broadcastGraphics.leftLowerThird, visible: true, headshot: 'data:image/webp;base64,AAAA' },
      rightLowerThird: { ...base.broadcastGraphics.rightLowerThird, visible: true },
      standaloneLowerThird: { ...base.broadcastGraphics.standaloneLowerThird, visible: true },
      centerTicker: { ...base.broadcastGraphics.centerTicker, active: true, pulseKey: 9 },
      overlay2: { ...base.broadcastGraphics.overlay2, scorebugVisible: true },
    },
  };

  assert.equal(hasControlPanelStateChange(base, withHeavyGraphics), false);

  // Clock ticks and score updates always commit immediately
  assert.equal(
    hasControlPanelStateChange(withHeavyGraphics, {
      ...withHeavyGraphics,
      gameTimeMs: withHeavyGraphics.gameTimeMs - 100,
    }),
    true,
  );
  assert.equal(
    hasControlPanelStateChange(withHeavyGraphics, {
      ...withHeavyGraphics,
      rightTeam: { ...withHeavyGraphics.rightTeam, score: 3 },
    }),
    true,
  );
});

test('areScoreboardDisplayEqual tracks sideSlab per outputSlot and stays ignored in scorebugOnly mode', async () => {
  const { getSideSlabTeamPalette } = await import('../src/utils/color.js');
  const base = createDefaultGameState();

  const withMainSlab = {
    ...base,
    broadcastGraphics: {
      ...base.broadcastGraphics,
      sideSlabVisible: true,
      sideSlab: {
        ...base.broadcastGraphics.sideSlab,
        titleLine1: 'PLAYOFF',
        titleLine2: 'BASKETBALL',
        glassOpacity: 0.72,
      },
    },
  };

  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'main' },
      { gameState: withMainSlab, outputSlot: 'main' },
    ),
    false,
  );
  // overlay2 stays unaffected when only main Side Slab toggles
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, outputSlot: 'overlay2' },
      { gameState: withMainSlab, outputSlot: 'overlay2' },
    ),
    true,
  );
  // Control Panel / Settings / Launcher scorebugOnly previews ignore Side Slab completely
  assert.equal(
    areScoreboardDisplayEqual(
      { gameState: base, scorebugOnly: true },
      { gameState: withMainSlab, scorebugOnly: true },
    ),
    true,
  );

  // Light primary team colors automatically pick darker secondary color for badge & silver-card score ink
  const homePalette = getSideSlabTeamPalette({
    colorMain: '#e9e9e9',
    colorSecondary: '#0a285b',
    colorTertiary: '#0a285b',
    colorQuaternary: '#0a285b',
  });
  assert.equal(homePalette.badgeBg, '#0a285b');
  assert.equal(homePalette.scoreInk, '#0a285b');
});

test('areScoreboardDisplayEqual and hasControlPanelStateChange track showTimeoutsAndFouls, showTeamRecords, and team records', () => {
  const base = createDefaultGameState();

  const hiddenTf = { ...base, showTimeoutsAndFouls: false };
  assert.equal(areScoreboardDisplayEqual({ gameState: base }, { gameState: hiddenTf }), false);
  assert.equal(hasControlPanelStateChange(base, hiddenTf), true);

  const withRecords = { ...base, showTeamRecords: true };
  assert.equal(areScoreboardDisplayEqual({ gameState: base }, { gameState: withRecords }), false);
  assert.equal(hasControlPanelStateChange(base, withRecords), true);

  const updatedRecord = {
    ...withRecords,
    leftTeam: { ...withRecords.leftTeam, record: '12-4' },
  };
  assert.equal(
    areScoreboardDisplayEqual({ gameState: withRecords }, { gameState: updatedRecord }),
    false,
  );
  assert.equal(hasControlPanelStateChange(withRecords, updatedRecord), true);
});

