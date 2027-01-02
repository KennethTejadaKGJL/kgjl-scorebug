import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSavedCue,
  duplicateCue,
  exportGamePack,
  filterCues,
  getNextCueId,
  parseGamePack,
  reorderCue,
  sanitizeCueBank,
  sanitizeSlabProfiles,
} from '../src/utils/savedCues.js';

test('createSavedCue and sanitizeCueBank handle lower_third, ticker, and side_slab cues safely', () => {
  const l3 = createSavedCue({
    name: 'Santos Scorer Card',
    folder: 'Away',
    type: 'lower_third',
    format: 'player_card',
    destination: 'left_wing',
    theme: 'away',
    payload: { firstName: 'JUAN', lastName: 'SANTOS', playerNumber: '7' },
  });
  const ticker = createSavedCue({
    name: 'Sponsor Read',
    folder: 'Sponsors',
    type: 'ticker',
    theme: 'neutral',
    label: 'PARTNER',
    text: 'PRESENTED BY KGJL ATHLETICS',
    autoHideSec: 99, // clamped to 60
  });
  const slab = createSavedCue({
    name: 'Halftime Break',
    folder: 'Halftime',
    type: 'side_slab',
    slot: 'overlay2',
    sideSlab: { titleLine1: 'HALFTIME', titleLine2: 'REPORT', glassOpacity: 1.5 },
  });

  assert.equal(l3.destination, 'left_wing');
  assert.equal(l3.payload.lastName, 'SANTOS');
  assert.equal(ticker.autoHideSec, 60);
  assert.equal(slab.slot, 'overlay2');
  assert.equal(slab.sideSlab.glassOpacity, 0.95);

  // Deduplicates IDs and drops invalid entries
  const clean = sanitizeCueBank([l3, l3, ticker, slab, null, 'bad']);
  assert.equal(clean.length, 3);
});

test('reorderCue, duplicateCue, filterCues, and getNextCueId support sequential show playlist', () => {
  const c1 = createSavedCue({ id: 'c1', name: 'Intro', folder: 'Pregame', type: 'side_slab' });
  const c2 = createSavedCue({ id: 'c2', name: 'Away Star', folder: 'Away', type: 'lower_third', format: 'player_card' });
  const c3 = createSavedCue({ id: 'c3', name: 'Sponsor Note', folder: 'Sponsors', type: 'ticker', text: 'KGJL' });

  const reordered = reorderCue([c1, c2, c3], 'c3', 'up');
  assert.deepEqual(reordered.map((c) => c.id), ['c1', 'c3', 'c2']);

  const duped = duplicateCue(reordered, 'c1');
  assert.equal(duped.length, 4);
  assert.equal(duped[1].name, 'Intro (Copy)');
  assert.notEqual(duped[0].id, duped[1].id);

  assert.equal(filterCues(reordered, { type: 'ticker' }).length, 1);
  assert.equal(filterCues(reordered, { folder: 'Away' }).length, 1);
  assert.equal(filterCues(reordered, { query: 'sponsor' }).length, 1);

  assert.equal(getNextCueId(reordered, 'c1'), 'c3');
  assert.equal(getNextCueId(reordered, 'c2'), 'c1'); // wraps cleanly
});

test('exportGamePack and parseGamePack round-trip cues, slabProfiles, and roster', () => {
  const cues = [
    createSavedCue({ id: 'k1', name: 'Hot Hand', folder: 'Home', type: 'ticker', text: 'REYES 20 PTS' }),
  ];
  const profiles = sanitizeSlabProfiles(null);
  const packJson = exportGamePack({
    cues,
    slabProfiles: profiles,
    roster: { away: [{ id: 'p1', number: '7', position: 'F', firstName: 'Juan', lastName: 'Santos' }], home: [] },
    meta: { awayName: 'EAGLES', homeName: 'TIGERS' },
  });

  const imported = parseGamePack(packJson);
  assert.equal(imported.cues.length, 1);
  assert.equal(imported.cues[0].name, 'Hot Hand');
  assert.ok(imported.slabProfiles.length >= 4);
  assert.equal(imported.roster.away.length, 1);
});
