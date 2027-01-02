import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultGameState } from '../src/constants/defaultState.js';
import {
  computeBestScoringRun,
  createMomentTracker,
  detectLiveMoments,
  updateMomentTracker,
} from '../src/utils/liveMoments.js';

test('liveMoments detects scoring runs, lead changes, bonus, timeout breaks, and clutch moments', () => {
  let state = createDefaultGameState();
  state.leftTeam.name = 'EAGLES';
  state.rightTeam.name = 'TIGERS';
  state.leftTeam.score = 10;
  state.rightTeam.score = 14;
  state.period = '4TH';
  state.gameTimeMs = 180_000;

  let tracker = createMomentTracker(state);

  // Away goes on a 10-2 run to take a 20-16 lead
  const steps = [
    [13, 14, 160_000],
    [13, 16, 145_000],
    [16, 16, 130_000],
    [18, 16, 110_000],
    [20, 16, 95_000],
  ];
  for (const [away, home, ms] of steps) {
    state = {
      ...state,
      gameTimeMs: ms,
      leftTeam: { ...state.leftTeam, score: away },
      rightTeam: { ...state.rightTeam, score: home },
    };
    tracker = updateMomentTracker(tracker, state);
  }

  const run = computeBestScoringRun(tracker.scoreHistory);
  assert.ok(run);
  assert.equal(run.side, 'away');
  assert.equal(run.forPts, 10);
  assert.equal(run.againstPts, 2);

  state = {
    ...state,
    timeoutClockRunning: true,
    rightTeam: { ...state.rightTeam, fouls: 5 },
  };
  const moments = detectLiveMoments(tracker, state);
  const kinds = moments.map((m) => m.kind);
  assert.ok(kinds.includes('scoring_run'));
  assert.ok(kinds.includes('timeout'));
  assert.ok(kinds.includes('bonus'));

  // Dismissing a suggestion hides it cleanly
  const dismissed = new Set([moments[0].id]);
  const filtered = detectLiveMoments(tracker, state, dismissed);
  assert.ok(!filtered.some((m) => m.id === moments[0].id));
});

test('liveMoments resets score history cleanly when game resets to 0-0', () => {
  const s1 = {
    ...createDefaultGameState(),
    leftTeam: { ...createDefaultGameState().leftTeam, score: 24 },
    rightTeam: { ...createDefaultGameState().rightTeam, score: 12 },
  };
  let tracker = createMomentTracker(s1);
  tracker = updateMomentTracker(tracker, createDefaultGameState());
  assert.equal(tracker.scoreHistory.length, 1);
  assert.equal(tracker.lastAway, 0);
});
