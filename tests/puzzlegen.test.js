import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePuzzle, checkPuzzle, lostSoil, POUCH } from '../src/puzzlegen.js';
import { T } from '../src/levelgen.js';

const seeds = (n, k = 104729) => Array.from({ length: n }, (_, i) => (i * k + 11) >>> 0);
const level = (ph) => (ph - 1) * 3 + 2;

test('every puzzle can be solved, in one way, with one pouch of dirt per chamber', () => {
  for (let ph = 1; ph <= 5; ph++)
    for (const seed of seeds(120)) {
      const l = generatePuzzle(seed, ph, level(ph));
      assert.ok(l, `phase ${ph} seed ${seed}: generated`);
      assert.equal(checkPuzzle(l), null);
      assert.ok(l.stages.length >= 2 && l.stages.every((s) => s.need <= POUCH));
    }
});

test('no spot in a puzzle leaves you stranded', () => {
  for (let ph = 1; ph <= 5; ph++)
    for (const seed of seeds(12, 7907)) assert.equal(checkPuzzle(generatePuzzle(seed, ph, level(ph)), { thorough: true }), null, `phase ${ph} seed ${seed}`);
});

test('puzzles differ between seeds, and a seed always gives the same one', () => {
  for (let ph = 1; ph <= 5; ph++) {
    const looks = new Set(seeds(200).map((s) => generatePuzzle(s, ph, level(ph)).tiles.join('')));
    assert.ok(looks.size >= 199, `phase ${ph}: ${looks.size} of 200 rooms are different`);
  }
  assert.deepEqual(generatePuzzle(5, 3, 8).tiles, generatePuzzle(5, 3, 8).tiles);
});

test('phase rules: lava from phase 3, humans from phase 4, a buried key in the Market', () => {
  for (const seed of seeds(60)) {
    const [a, b, c, d] = [1, 2, 3, 4].map((ph) => generatePuzzle(seed, ph, level(ph)));
    assert.ok(![...a.tiles, ...b.tiles].includes(T.LAVA));
    assert.ok([...c.tiles].includes(T.LAVA));
    assert.ok(b.stages.some((s) => s.kind === 'gap' && s.key !== null));
    for (const l of [a, b, c]) assert.ok(!l.entities.some((e) => e.type === 'guard'));
    assert.ok(d.entities.some((e) => e.type === 'guard'));
  }
});

test('lost dirt grows back, but only when it is really gone', () => {
  for (let ph = 1; ph <= 5; ph++)
    for (const seed of seeds(40)) {
      const l = generatePuzzle(seed, ph, level(ph)), s = l.stages[0], grid = l.tiles.slice();
      assert.equal(lostSoil(l, grid, l.start.x, l.start.y, 0, new Set()).length, 0);
      for (const p of s.soil) grid[p.y * l.width + p.x] = T.AIR;
      assert.equal(lostSoil(l, grid, l.start.x, l.start.y, s.need, new Set()).length, 0, 'enough in the pouch');
      assert.equal(lostSoil(l, grid, l.start.x, l.start.y, 1, new Set()).length, s.need - 1, `phase ${ph} seed ${seed}`);
    }
});
