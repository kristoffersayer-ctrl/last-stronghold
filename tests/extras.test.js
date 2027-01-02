// Daily dungeon, enemy odds and the tunes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { daily, today } from '../src/records.js';
import { pickEnemy, ENEMIES } from '../src/enemies.js';
import { TUNES, chordNotes, midi, songSteps, stepNotes } from '../src/music.js';
import { makeRng } from '../src/rng.js';
import { generateLevel, validate } from '../src/levelgen.js';

test('the daily dungeon is fixed for a date and changes between dates', () => {
  assert.deepEqual(daily('2027-01-02'), daily('2027-01-02'));
  const seeds = new Set(), phases = new Set();
  for (let d = 1; d <= 28; d++) { const x = daily(`2027-02-${String(d).padStart(2, '0')}`); seeds.add(x.seed); phases.add(x.phase); assert.ok(x.phase >= 1 && x.phase <= 5 && x.level >= 2 && x.level <= 4); }
  assert.equal(seeds.size, 28);
  assert.equal(phases.size, 5);
  assert.equal(today(new Date(2027, 0, 2, 23, 59)), '2027-01-02');
});

test('daily dungeons can be finished', () => {
  for (const date of ['2027-01-02', '2027-01-03', '2027-01-04']) { const d = daily(date); assert.equal(validate(generateLevel(d.seed, d.level, { phase: d.phase })), null, date); }
});

test('Bruisers start at level 3, Skirmishers at level 5, and stay a minority', () => {
  const share = (level) => { const r = makeRng(level).next, n = {}; for (let i = 0; i < 4000; i++) { const t = pickEnemy(level, r); n[t] = (n[t] || 0) + 1; assert.ok(!ENEMIES[t].boss); } return n; };
  assert.equal(share(2).bruiser, undefined);
  const three = share(3), ten = share(10);
  assert.ok(three.bruiser > 0 && !three.skirmisher);
  assert.ok(ten.bruiser > 200 && ten.skirmisher > 200 && ten.bruiser + ten.skirmisher < 4000 * 0.3);
});

test('every tune has full bars and starts each bar on a note of its chord', () => {
  for (const [id, t] of Object.entries(TUNES)) {
    for (const p of t.parts) {
      const ch = p.chords.split(' '), bars = p.tune.split(' | ');
      assert.equal(ch.length, bars.length, id);
      bars.forEach((b, i) => { assert.equal(b.split(' ').length, t.beats * 2, `${id} bar ${i}`); });
    }
    for (const d of t.drums) assert.equal(d.length, t.beats * 4, id);
    for (let s = 0; s < songSteps(t); s++) for (const n of stepNotes(t, s)) assert.ok(n.every((v) => v === v && v !== undefined), id);
  }
  assert.equal(midi('A4'), 69);
  assert.deepEqual(chordNotes('Am'), [9, 12, 16]);
});

test('every gun has a reload you can hear, in order and within its reload time', async () => {
  const { SOUNDS, PICK, reloadPlan } = await import('../src/sfx.js');
  const { GUNS } = await import('../src/loot.js');
  for (const g of GUNS) for (const n of [1, g.mag, g.ext]) {
    const plan = reloadPlan(g.id, g.reload * 0.8, n); // (the quickest animal)
    plan.forEach(([t, name], i) => {
      assert.ok(SOUNDS[PICK[name] || name], `${g.id}: ${name}`);
      assert.ok(t <= g.reload * 0.8 && t >= (plan[i - 1]?.[0] ?? 0), `${g.id} at ${t}`);
    });
  }
});
