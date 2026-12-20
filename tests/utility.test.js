import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blastArea, UTILITY, rollUtility, UTIL_IDS } from '../src/utility.js';

const has = (tiles, x, y) => tiles.some(([a, b]) => a === x && b === y);

test('blast areas match each grenade', () => {
  const open = () => false;
  assert.equal(blastArea(5, 5, UTILITY.frag.rx, UTILITY.frag.ry, open).length, 9); // 3x3
  assert.equal(blastArea(5, 5, UTILITY.stun.rx, UTILITY.stun.ry, open).length, 15); // 5x3
  assert.equal(blastArea(5, 5, UTILITY.gas.rx, UTILITY.gas.ry, open).length, 15);
});

test('blasts do not pass through walls', () => {
  // a wall column at x = 6 from y = 3 to 7
  const wall = (x, y) => x === 6 && y >= 3 && y <= 7;
  const t = blastArea(5, 5, 2, 1, wall);
  assert.ok(has(t, 4, 5) && has(t, 3, 5));
  assert.ok(!has(t, 6, 5) && !has(t, 7, 5), 'nothing on the far side of the wall');
});

test('every roll is a known grenade', () => {
  for (let i = 0; i < 50; i++) assert.ok(UTIL_IDS.includes(rollUtility()));
});
