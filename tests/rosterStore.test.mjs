import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlayerAutofillPatch,
  formatPlayerDisplayName,
  mergeRosters,
  parseRosterImport,
  removeRosterPlayer,
  upsertRosterPlayer,
} from '../src/utils/rosterStore.js';

test('parseRosterImport parses CSV (with or without headers) and JSON formats', () => {
  const csv = [
    'side,number,pos,firstName,lastName',
    'away,7,F,Juan,Santos',
    'home,11,G,Marco,Reyes',
  ].join('\n');
  const parsed = parseRosterImport(csv);
  assert.equal(parsed.away.length, 1);
  assert.equal(parsed.away[0].number, '7');
  assert.equal(parsed.away[0].lastName, 'Santos');
  assert.equal(parsed.home.length, 1);
  assert.equal(parsed.home[0].position, 'G');

  const shortCsv = '23,PG,Carlos Dela Cruz\n34,C,Miguel Torres';
  const shortParsed = parseRosterImport(shortCsv, 'home');
  assert.equal(shortParsed.home.length, 2);
  assert.equal(shortParsed.home[0].firstName, 'Carlos Dela');
  assert.equal(shortParsed.home[0].lastName, 'Cruz');

  const jsonImport = parseRosterImport(
    JSON.stringify({ away: [{ number: '4', pos: 'SG', name: 'Leo Tan' }], home: [] }),
  );
  assert.equal(jsonImport.away.length, 1);
  assert.equal(jsonImport.away[0].firstName, 'Leo');
  assert.equal(jsonImport.away[0].lastName, 'Tan');
});

test('upsert, merge, remove, display formatting, and 1-click player autofill patches work cleanly', () => {
  let roster = { away: [], home: [] };
  roster = upsertRosterPlayer(roster, 'away', {
    id: 'p1',
    number: '7',
    position: 'f',
    firstName: 'Juan',
    lastName: 'Santos',
  });
  assert.equal(roster.away.length, 1);
  assert.equal(formatPlayerDisplayName(roster.away[0]), '#7 Juan Santos · F');

  const merged = mergeRosters(roster, {
    away: [{ number: '7', position: 'SF', firstName: 'Juan', lastName: 'Santos' }],
    home: [{ number: '11', position: 'G', firstName: 'Marco', lastName: 'Reyes' }],
  });
  assert.equal(merged.away.length, 1); // deduplicated & updated
  assert.equal(merged.away[0].position, 'SF');
  assert.equal(merged.home.length, 1);

  const cardPatch = buildPlayerAutofillPatch('player_card', merged.away[0]);
  assert.equal(cardPatch.playerNumber, '7');
  assert.equal(cardPatch.position, 'SF');
  assert.equal(cardPatch.firstName, 'Juan');
  assert.equal(cardPatch.lastName, 'Santos');

  const h2hRight = buildPlayerAutofillPatch('head_to_head', merged.home[0], 'right');
  assert.equal(h2hRight.rightNumber, '11');
  assert.equal(h2hRight.rightName, 'MARCO REYES');

  const removed = removeRosterPlayer(merged, 'away', merged.away[0].id);
  assert.equal(removed.away.length, 0);
});
