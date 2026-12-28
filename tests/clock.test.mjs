import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGameClock,
  formatShotClock,
  formatGameClockCP,
  formatShotClockCP,
  formatTimeoutClock,
  parseTimeInput,
  getPeriodDisplayState,
  getNextPeriodInfo,
} from '../src/utils/clock.js';
import { hexToHsv, hsvToHex } from '../src/utils/color.js';

test('formatGameClock follows basketball ceiling convention and tenths under 60s', () => {
  assert.equal(formatGameClock(600000), '10:00');
  assert.equal(formatGameClock(60000), '1:00');
  assert.equal(formatGameClock(59950), '1:00');
  assert.equal(formatGameClock(59900), '59.9');
  assert.equal(formatGameClock(2810), '2.9');
  assert.equal(formatGameClock(1), '0.1');
  assert.equal(formatGameClock(0), '0.0');
  assert.equal(formatGameClock(-500), '0.0');
});

test('formatShotClock supports under10 (default), under5, always, and OFF (-1)', () => {
  // Default: under10
  assert.equal(formatShotClock(24000), '24');
  assert.equal(formatShotClock(10000), '10');
  assert.equal(formatShotClock(9950), '10');
  assert.equal(formatShotClock(9900), '9.9');
  assert.equal(formatShotClock(4910), '5.0');
  assert.equal(formatShotClock(0), '0.0');
  assert.equal(formatShotClock(-1), '');

  // under5 (FIBA / NBA)
  assert.equal(formatShotClock(9900, 'under5'), '10');
  assert.equal(formatShotClock(5000, 'under5'), '5');
  assert.equal(formatShotClock(4900, 'under5'), '4.9');
  assert.equal(formatShotClock(0, 'under5'), '0.0');
  assert.equal(formatShotClock(-1, 'under5'), '');

  // always (full shot clock duration)
  assert.equal(formatShotClock(24000, 'always'), '24.0');
  assert.equal(formatShotClock(14000, 'always'), '14.0');
  assert.equal(formatShotClock(13910, 'always'), '14.0');
  assert.equal(formatShotClock(13890, 'always'), '13.9');
  assert.equal(formatShotClock(0, 'always'), '0.0');
  assert.equal(formatShotClock(-1, 'always'), '');
});

test('Control Panel clock formatters handle OFF, tenths precision, and timeout clock', () => {
  assert.equal(formatGameClockCP(600000), '10:00.0');
  assert.equal(formatGameClockCP(5910), '0:06.0');
  assert.equal(formatGameClockCP(5890), '0:05.9');
  assert.equal(formatGameClockCP(0), '0:00.0');

  assert.equal(formatShotClockCP(24000), '24.0');
  assert.equal(formatShotClockCP(0), '0.0');
  assert.equal(formatShotClockCP(-1), 'OFF');

  assert.equal(formatTimeoutClock(60000), '1:00');
  assert.equal(formatTimeoutClock(59100), '1:00');
  assert.equal(formatTimeoutClock(59000), '0:59');
  assert.equal(formatTimeoutClock(900000), '15:00');
  assert.equal(formatTimeoutClock(0), '0:00');
  assert.equal(formatTimeoutClock(-100), '0:00');
});

test('parseTimeInput parses mm:ss, seconds, decimals, and rejects invalid inputs', () => {
  assert.equal(parseTimeInput('10:00'), 600000);
  assert.equal(parseTimeInput(' 1:05.5 '), 65500);
  assert.equal(parseTimeInput('9.9'), 9900);
  assert.equal(parseTimeInput('24'), 24000);
  assert.equal(parseTimeInput('0'), 0);

  assert.equal(parseTimeInput(''), null);
  assert.equal(parseTimeInput('abc'), null);
  assert.equal(parseTimeInput('-5'), null);
  assert.equal(parseTimeInput('10:xx'), null);
  assert.equal(parseTimeInput('1:2:3'), null);
});

test('getPeriodDisplayState handles 4quarters, 2halves, 1period, halftime, OT, and FINAL', () => {
  const q2 = getPeriodDisplayState({
    periodFormat: '4quarters',
    period: '2ND',
    gameTimeMs: 0,
    leftTeam: { score: 40 },
    rightTeam: { score: 38 },
  });
  assert.equal(q2.endOfPeriodStr, 'HALFTIME');
  assert.equal(q2.endButtonText, 'Halftime');
  assert.equal(q2.isFinalScenario, false);

  const q4Lead = getPeriodDisplayState({
    periodFormat: '4quarters',
    period: '4TH',
    gameTimeMs: 0,
    leftTeam: { score: 85 },
    rightTeam: { score: 80 },
  });
  assert.equal(q4Lead.isEndOfRegulation, true);
  assert.equal(q4Lead.isFinalScenario, true);
  assert.equal(q4Lead.finalStr, 'FINAL');
  assert.equal(q4Lead.endButtonText, 'FINAL');

  const q4Tied = getPeriodDisplayState({
    periodFormat: '4quarters',
    period: '4TH',
    gameTimeMs: 0,
    leftTeam: { score: 80 },
    rightTeam: { score: 80 },
  });
  assert.equal(q4Tied.isFinalScenario, false);
  assert.equal(q4Tied.endOfPeriodStr, 'END OF REG');
  assert.equal(q4Tied.endButtonText, 'End of Reg');

  const otWin = getPeriodDisplayState({
    periodFormat: '4quarters',
    period: '2OT',
    gameTimeMs: 0,
    leftTeam: { score: 99 },
    rightTeam: { score: 97 },
  });
  assert.equal(otWin.isOvertime, true);
  assert.equal(otWin.isFinalScenario, true);
  assert.equal(otWin.finalStr, 'FINAL/2OT');

  const singlePeriod = getPeriodDisplayState({
    periodFormat: '1period',
    period: '1ST',
    gameTimeMs: 120000,
    leftTeam: { score: 10 },
    rightTeam: { score: 12 },
  });
  assert.equal(singlePeriod.hidePeriod, true);
});

test('getNextPeriodInfo advances periods and resets timeouts on 2nd half and OT', () => {
  const base = {
    periodFormat: '4quarters',
    timeoutsFirstHalf: 2,
    timeoutsSecondHalf: 3,
    timeoutsOT: 1,
  };

  assert.deepEqual(getNextPeriodInfo({ ...base, period: '1ST' }), {
    nextPeriod: '2ND',
    shouldResetTimeouts: false,
    newTimeoutCount: 2,
  });

  assert.deepEqual(getNextPeriodInfo({ ...base, period: '2ND' }), {
    nextPeriod: '3RD',
    shouldResetTimeouts: true,
    newTimeoutCount: 3,
  });

  assert.deepEqual(getNextPeriodInfo({ ...base, period: '4TH' }), {
    nextPeriod: 'OT',
    shouldResetTimeouts: true,
    newTimeoutCount: 1,
  });

  assert.deepEqual(getNextPeriodInfo({ ...base, period: 'OT' }), {
    nextPeriod: '2OT',
    shouldResetTimeouts: true,
    newTimeoutCount: 1,
  });

  assert.deepEqual(getNextPeriodInfo({ ...base, periodFormat: '2halves', period: '1ST' }), {
    nextPeriod: '2ND',
    shouldResetTimeouts: true,
    newTimeoutCount: 3,
  });

  assert.deepEqual(getNextPeriodInfo({ ...base, periodFormat: '1period', period: '1ST' }), {
    nextPeriod: 'OT',
    shouldResetTimeouts: true,
    newTimeoutCount: 1,
  });
});

test('hexToHsv and hsvToHex round-trip standard colors accurately', () => {
  for (const hex of ['#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000', '#73110A', '#0A285B']) {
    const { h, s, v } = hexToHsv(hex);
    assert.equal(hsvToHex(h, s, v), hex);
  }
});
