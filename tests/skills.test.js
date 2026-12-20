import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XP_TABLE, levelFor, startingXp, SKILLS } from '../src/skills.js';
import { ANIMALS } from '../src/animals.js';

test('XP curve matches Old School RuneScape', () => {
  assert.equal(XP_TABLE[2], 83);
  assert.equal(XP_TABLE[10], 1154);
  assert.equal(XP_TABLE[50], 101333);
  assert.equal(levelFor(82), 1);
  assert.equal(levelFor(83), 2);
  assert.equal(levelFor(1e9), 50);
});

test('every animal starts with a balanced 4-8 in each skill, 35 points in total (30 + Arcana 5)', () => {
  for (const a of ANIMALS) {
    const total = SKILLS.reduce((t, s) => t + a.skills[s.id], 0);
    assert.equal(total, 35, a.id);
    for (const s of SKILLS) assert.ok(a.skills[s.id] >= 4 && a.skills[s.id] <= 8);
    const xp = startingXp(a.skills);
    for (const s of SKILLS) assert.equal(levelFor(xp[s.id]), a.skills[s.id]);
  }
});

test('arcana: brewing uses ingredients and stacks in four slots', async () => {
  const { RECIPES, stash, canBrew, buffStats, ARCANA_SLOTS, STACK } = await import('../src/arcana.js');
  const run = { ingr: { berry: 2 }, arcana: Array(ARCANA_SLOTS).fill(null) };
  assert.ok(canBrew(run, RECIPES[0]));
  for (let i = 0; i < STACK; i++) assert.equal(stash(run, 'snack'), 0);
  assert.equal(stash(run, 'snack'), 1); // a full stack spills into the next slot
  for (const id of ['stew', 'swift']) stash(run, id);
  assert.equal(stash(run, 'fury'), -1); // all four slots taken
  const b = buffStats([{ mods: { speed: 1.25 } }, { mods: { armor: 2 } }]);
  assert.equal(b.speed, 1.25);
  assert.equal(b.armor, 2);
});
