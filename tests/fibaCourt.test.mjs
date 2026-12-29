import test from 'node:test';
import assert from 'node:assert/strict';
import { FIBA_COURT, isFibaThreePoint } from '../src/utils/fibaCourt.js';

test('FIBA_COURT defines exact official 28m × 15m FIBA dimensions', () => {
  assert.equal(FIBA_COURT.lengthCm, 2800);
  assert.equal(FIBA_COURT.widthCm, 1500);
  assert.equal(FIBA_COURT.paintLength, 580);
  assert.equal(FIBA_COURT.paintWidth, 490);
  assert.equal(FIBA_COURT.threePointRadius, 675);
  assert.equal(FIBA_COURT.threeCornerInset, 90);
  assert.ok(Math.abs(FIBA_COURT.threeCornerEndX - 299.01) < 0.02);
});

test('isFibaThreePoint classifies 2PT paint/mid-range vs 3PT corner/arc accurately', () => {
  // 2-pointers
  assert.equal(isFibaThreePoint((157.5 / 2800) * 100, 50), false); // At left rim
  assert.equal(isFibaThreePoint((580 / 2800) * 100, 50), false);   // Free-throw line
  assert.equal(isFibaThreePoint((807.5 / 2800) * 100, 50), false); // Inside top of arc
  assert.equal(isFibaThreePoint((200 / 2800) * 100, (120 / 1500) * 100), false); // Inside corner line

  // 3-pointers
  assert.equal(isFibaThreePoint((200 / 2800) * 100, (45 / 1500) * 100), true);   // Left corner 3
  assert.equal(isFibaThreePoint((2600 / 2800) * 100, (1455 / 1500) * 100), true); // Right corner 3
  assert.equal(isFibaThreePoint((857.5 / 2800) * 100, 50), true);  // Top of left arc 3
  assert.equal(isFibaThreePoint((1942.5 / 2800) * 100, 50), true); // Top of right arc 3
  assert.equal(isFibaThreePoint(50, 50), true);                    // Half-court
});
