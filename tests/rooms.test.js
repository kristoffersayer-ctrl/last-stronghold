import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPuzzle, buildThrone } from '../src/rooms.js';
import { reach, T } from '../src/levelgen.js';
import { canVisit, neighbours, NODES } from '../src/worldmap.js';

const at = (l, type) => l.entities.find((e) => e.type === type);
const has = (r, l, e) => r.has(e.y * l.width + e.x);
const place = (l, pts) => { for (const [x, y] of pts) l.tiles[y * l.width + x] = T.DIRT; };
const stack = (x, y, h) => Array.from({ length: h }, (_, i) => [x, y - i]);

test('puzzle rooms need placed dirt, and placed dirt solves them', () => {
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
  assert.ok(has(reach(l, new Set([0])), l, at(l, 'exit')), 'bridge');
  l = buildPuzzle(3, 3);
  assert.ok(has(reach(l, new Set([0])), l, at(l, 'exit')), 'tower exit once the gate is open');
  place(l, [...stack(10, 11, 2), ...stack(9, 11, 5)]);
  assert.ok(has(reach(l), l, at(l, 'key')), 'tower key');
});

test('throne room holds the king', () => {
  assert.ok(at(buildThrone(15), 'king'));
});

test('map paths fork and unlock in order', () => {
  assert.deepEqual(neighbours('d1').sort(), ['d2', 'pz', 'start']);
  assert.ok(canVisit('d1', []));
  assert.ok(!canVisit('pz', []));
  assert.ok(canVisit('pz', ['d1']) && canVisit('d2', ['d1']));
  assert.ok(!canVisit('d3', ['d1']), 'the gate dungeon needs the puzzle room or dungeon 2 first');
  // the shop never blocks the way: after the puzzle room or dungeon 2 you can walk past it
  assert.ok(canVisit('sh', ['d1', 'pz']) && canVisit('d3', ['d1', 'pz']) && canVisit('d3', ['d1', 'd2']));
  assert.equal(Object.values(NODES).filter((n) => n.kind === 'dungeon').length, 3);
});
