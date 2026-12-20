import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, validate, solve, HOSTAGE_ROOM, GATEHOUSE } from '../src/levelgen.js';

test('levels 1-10 generate and pass validation across many seeds', () => {
  for (let level = 1; level <= 10; level++)
    for (let seed = 1; seed <= 30; seed++) {
      const lvl = generateLevel(seed * 1013 + level, level);
      assert.equal(validate(lvl), null);
    }
});

test('same seed gives the same level', () => {
  assert.deepEqual(generateLevel(1234, 3).tiles, generateLevel(1234, 3).tiles);
});

test('every fork has exactly one way on: blocking the right corridor makes the exit unreachable', () => {
  const lvl = generateLevel(77, 5);
  assert.ok(lvl.forks.length >= 2);
  assert.ok(solve(lvl).ok);
  for (const f of lvl.forks) {
    const blocked = new Set(f.block.map(([x, y]) => `${x},${y}`));
    assert.equal(solve(lvl, blocked).ok, false);
  }
});

test('key gates cannot be passed without their key', () => {
  const lvl = generateLevel(5, 4);
  const keyForks = lvl.forks.filter((f) => f.kind === 'key');
  assert.ok(keyForks.length >= 1);
  for (const f of keyForks) assert.equal(solve(lvl, null, f.id).ok, false);
});

test('the hand-made rooms appear unchanged in every level', () => {
  for (const seed of [1, 2, 3]) {
    const lvl = generateLevel(seed, 2);
    const strip = (room, x0) => room.map((_, y) => lvl.tiles[y].slice(x0, x0 + room[0].length));
    const clean = (room) => room.map((r) => r.replace(/[PEGTCKHF]/g, '.'));
    assert.deepEqual(strip(HOSTAGE_ROOM, lvl.rooms.hostage), clean(HOSTAGE_ROOM));
    assert.deepEqual(strip(GATEHOUSE, lvl.rooms.gatehouse), clean(GATEHOUSE));
  }
});
