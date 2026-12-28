import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  GameEngine,
  sanitizeLoadedState,
  formatGameLogText,
} = require('../server/gameEngine.cjs');

test('GameEngine starts inactive and preserves pre-game edits without logging', () => {
  const engine = new GameEngine();
  assert.equal(engine.getState().isGameActive, false);

  const res = engine.applyPatch({ leftTeam: { name: 'LIONS' } });
  assert.equal(res.changed, true);
  assert.equal(engine.getState().leftTeam.name, 'LIONS');
  assert.equal(engine.getState().leftTeam.colorMain, '#73110a'); // deep merged
  assert.equal(engine.getState().logEntries.length, 0);
});

test('GameEngine logs Away/Home labels accurately and handles simultaneous score patches', () => {
  const engine = new GameEngine();
  engine.startGame({
    leftTeam: { name: 'EAGLES' },
    rightTeam: { name: 'TIGERS' },
  });

  assert.equal(engine.getState().isGameActive, true);
  assert.equal(engine.getState().logEntries[0].event, 'GAME STARTED');

  engine.applyPatch({
    leftTeam: { score: 2 },
    rightTeam: { score: 3 },
  });

  const events = engine.getState().logEntries.map((e) => e.event);
  assert.ok(events.includes('EAGLES Score Changed: 0 -> 2'));
  assert.ok(events.includes('TIGERS Score Changed: 0 -> 3'));

  const logText = formatGameLogText(engine.getState());
  assert.match(logText, /Away Team: EAGLES \(Score: 2\)/);
  assert.match(logText, /Home Team: TIGERS \(Score: 3\)/);
  assert.match(logText, /FINAL SCORE: EAGLES 2 - 3 TIGERS/);
});

test('GameEngine monotonic tick stops both clocks at 0 and throttles broadcasts to tenths', () => {
  const engine = new GameEngine();
  engine.startGame();
  engine.applyPatch({ gameTimeMs: 250, shotClockMs: 5000 });
  engine.applyPatch({ clockRunning: true, shotClockRunning: true }, 1000);

  // Small 20ms tick inside the same tenth (250 -> 230, both ceil to 3 tenths): should NOT broadcast
  const t1 = engine.tick(1020);
  assert.equal(t1.changed, true);
  assert.equal(t1.shouldBroadcast, false);

  // Tick across tenth boundary (230 -> 190, ceil drops from 3 to 2 tenths): SHOULD broadcast
  const t2 = engine.tick(1060);
  assert.equal(t2.shouldBroadcast, true);
  assert.equal(t2.syncPayload.clock, '0.2');

  // Tick past 0:00 -> both game clock and shot clock stop
  const t3 = engine.tick(1300);
  assert.equal(t3.shouldBroadcast, true);
  assert.equal(t3.forceSave, true);
  assert.equal(engine.getState().gameTimeMs, 0);
  assert.equal(engine.getState().clockRunning, false);
  assert.equal(engine.getState().shotClockRunning, false);
});

test('GameEngine turns shot clock OFF (-1) when it expires with <= 24s left on game clock', () => {
  const engine = new GameEngine();
  engine.applyPatch({ gameTimeMs: 20000, shotClockMs: 100 });
  engine.applyPatch({ clockRunning: true, shotClockRunning: true }, 2000);

  engine.tick(2150);
  assert.equal(engine.getState().shotClockMs, -1);
  assert.equal(engine.getState().shotClock, '');
  assert.equal(engine.getState().shotClockRunning, false);
  assert.equal(engine.getState().clockRunning, true);
});

test('GameEngine updates shotClock formatting when shotClockTenthsMode toggles', () => {
  const engine = new GameEngine();
  assert.equal(engine.getState().shotClock, '24');

  engine.applyPatch({ shotClockTenthsMode: 'always' });
  assert.equal(engine.getState().shotClock, '24.0');

  engine.applyPatch({ shotClockMs: 7500, shotClockTenthsMode: 'under5' });
  assert.equal(engine.getState().shotClock, '8');

  engine.applyPatch({ shotClockTenthsMode: 'under10' });
  assert.equal(engine.getState().shotClock, '7.5');
});

test('sanitizeLoadedState strips stale Vite hashed asset URLs and pauses running clocks', () => {
  const loaded = sanitizeLoadedState({
    leftTeam: { name: 'AWAY', score: 12, logo: '/assets/left-team-logo-DCtpf8Ga.png' },
    rightTeam: { name: 'HOME', score: 15, logo: 'data:image/png;base64,AAA' },
    mainLogo: '/assets/logo-js0bdjpb.png',
    clockRunning: true,
    shotClockRunning: true,
    gameTimeMs: 120000,
  });

  assert.equal(loaded.leftTeam.logo, null);
  assert.equal(loaded.rightTeam.logo, 'data:image/png;base64,AAA');
  assert.equal(loaded.mainLogo, null);
  assert.equal(loaded.clockRunning, false);
  assert.equal(loaded.shotClockRunning, false);
  assert.equal(loaded.isGameActive, true);
});

test('GameEngine ignores invalid/NaN values and resets cleanly on resetGame', () => {
  const engine = new GameEngine();
  engine.startGame();
  engine.applyPatch({
    leftTeam: { score: -50 },
    gameTimeMs: Number.NaN,
    shotClockTenthsMode: 'invalid-mode',
  });

  assert.equal(engine.getState().leftTeam.score, 0);
  assert.equal(engine.getState().gameTimeMs, 600000);
  assert.equal(engine.getState().shotClockTenthsMode, 'under10');

  const { state, logText } = engine.resetGame();
  assert.equal(state.isGameActive, false);
  assert.ok(logText && logText.includes('GAME ENDED'));
});
