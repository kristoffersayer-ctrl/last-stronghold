import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFixedPuzzle as buildPuzzle, buildBossRoom, buildPractice } from '../src/rooms.js';
import { reach, T } from '../src/levelgen.js';
import { canVisit, neighbours, NODES } from '../src/worldmap.js';

const at = (l, type) => l.entities.find((e) => e.type === type);
const has = (r, l, e) => r.has(e.y * l.width + e.x);
const place = (l, pts) => { for (const [x, y] of pts) l.tiles[y * l.width + x] = T.DIRT; };
const stack = (x, y, h) => Array.from({ length: h }, (_, i) => [x, y - i]);

test('hand-made puzzle rooms (the fallback) need placed dirt, and placed dirt solves them', () => {
  for (let ph = 1; ph <= 5; ph++) {
    const l = buildPuzzle(ph, 3);
    assert.equal(has(reach(l), l, at(l, 'exit')), false, `phase ${ph} exit is not free`);
  }
  let l = buildPuzzle(1, 3);
  place(l, [...stack(21, 13, 2), ...stack(22, 13, 5)]);
  assert.ok(has(reach(l), l, at(l, 'exit')), 'stairs');
  l = buildPuzzle(2, 3);
  assert.ok(has(reach(l), l, at(l, 'key')), 'pit key reachable');
  place(l, [[17, 11], [21, 11], [25, 11]]);
  assert.equal(l.tiles[16 * l.width + 24], T.DIRT, 'key buried in dirt');
  place(l, [...stack(31, 10, 2), ...stack(32, 10, 4), ...stack(33, 10, 6)]); // stairs up to the high gate
  assert.ok(has(reach(l, new Set([0])), l, at(l, 'exit')), 'bridge');
  l = buildPuzzle(3, 3);
  assert.ok(!has(reach(l, new Set([0])), l, at(l, 'exit')), 'phase 3: lava blocks the way to the gate');
  const lavaL = structuredClone(l);
  place(lavaL, [[12, 18], [15, 18]]); // stepping stones over the lava
  assert.ok(has(reach(lavaL, new Set([0])), lavaL, at(lavaL, 'exit')), 'tower exit over the stepping stones once the gate is open');
  place(l, [...stack(10, 11, 2), ...stack(9, 11, 5)]);
  assert.ok(has(reach(l), l, at(l, 'key')), 'tower key');
});

test('boss room holds a boss and a way out only after the fight', () => {
  const l = buildBossRoom(15);
  assert.ok(at(l, 'boss'));
  assert.ok(!at(l, 'exit'));
});

test('map paths fork and unlock in order', () => {
  assert.deepEqual(neighbours('d1').sort(), ['d2', 'pz', 'start']);
  assert.ok(canVisit('d1', []));
  assert.ok(!canVisit('pz', []));
  assert.ok(canVisit('pz', ['d1']) && canVisit('d2', ['d1']));
  // the shop (and the gate dungeon past it) opens only after BOTH the puzzle room and dungeon 2
  assert.ok(!canVisit('sh', ['d1', 'pz']) && !canVisit('sh', ['d1', 'd2']));
  assert.ok(!canVisit('d3', ['d1', 'pz']) && !canVisit('d3', ['d1', 'd2']));
  assert.ok(canVisit('sh', ['d1', 'pz', 'd2']) && canVisit('d3', ['d1', 'pz', 'd2']), 'then you can walk past the shop');
  assert.equal(Object.values(NODES).filter((n) => n.kind === 'dungeon').length, 3);
});

test('practice room: 2x2 rooms, key reachable, exit behind the gate', () => {
  const l = buildPractice();
  assert.equal(l.cols, 2);
  assert.equal(l.rows, 2);
  assert.ok(has(reach(l), l, at(l, 'key')), 'key reachable');
  assert.ok(!has(reach(l), l, at(l, 'exit')), 'exit locked');
  assert.ok(has(reach(l, new Set([0])), l, at(l, 'exit')), 'exit once the gate opens');
});
