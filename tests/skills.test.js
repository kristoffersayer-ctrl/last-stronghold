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

test('every animal starts with a balanced 4-8 in each skill, 30 points in total', () => {
  for (const a of ANIMALS) {
    const total = SKILLS.reduce((t, s) => t + a.skills[s.id], 0);
    assert.equal(total, 30, a.id);
    for (const s of SKILLS) assert.ok(a.skills[s.id] >= 4 && a.skills[s.id] <= 8);
    const xp = startingXp(a.skills);
    for (const s of SKILLS) assert.equal(levelFor(xp[s.id]), a.skills[s.id]);
  }
});
