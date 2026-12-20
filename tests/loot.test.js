import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUNS, GUN, maxAmmo, rollGun, newArsenal } from '../src/loot.js';

test('gun roster matches the design', () => {
  const mags = Object.fromEntries(GUNS.map((g) => [g.id, g.mag]));
  assert.deepEqual(mags, { revolver: 6, nine: 9, fortyfive: 9, hunting: 6, arburst: 15, arauto: 20, rockets: 3, mg: 100 });
  assert.equal(maxAmmo('nine'), 45);
  assert.equal(maxAmmo('hunting'), 250);
  assert.equal(maxAmmo('mg'), 1000);
  for (const g of GUNS) assert.ok(g.ext > g.mag, `${g.id} extended mag is bigger`);
  assert.equal(GUN.rockets.fire, 'semi');
  assert.equal(GUN.mg.fire, 'auto');
});

test('pistols common, rifles uncommon, heavy rare', () => {
  const n = { pistol: 0, rifle: 0, heavy: 0 };
  for (let i = 0; i < 20000; i++) n[GUN[rollGun({ level: 1 })].cls]++;
  assert.ok(n.pistol > n.rifle * 2 && n.rifle > n.heavy * 3, JSON.stringify(n));
  assert.ok(n.heavy / 20000 < 0.04);
  // full-auto guns are the rarest of their class
  const auto = { arauto: 0, mg: 0 };
  for (let i = 0; i < 20000; i++) { const id = rollGun({ level: 1 }); if (id in auto) auto[id]++; }
  assert.ok(auto.arauto / 20000 < 0.04 && auto.mg / 20000 < 0.01, JSON.stringify(auto));
});

test('a new run starts with a loaded 9mm', () => {
  const a = newArsenal();
  assert.equal(a.gun, 'nine');
  assert.equal(a.guns.nine.mag, 9);
  assert.ok(a.ammo.nine > 0 && a.ammo.nine <= 45);
});

import { gearStats } from '../src/armor.js';
test('armour sets add their bonus only when complete', () => {
  const all = (s) => ({ head: s, body: s, legs: s, feet: s });
  assert.deepEqual([gearStats(all('heavy')).armor, gearStats(all('heavy')).damage], [4, 0]);
  assert.deepEqual([gearStats(all('standard')).armor, gearStats(all('standard')).damage], [2, 2]);
  assert.deepEqual([gearStats(all('tactical')).armor, gearStats(all('tactical')).damage], [0, 4]);
  const mixed = gearStats({ head: 'heavy', body: 'heavy', legs: 'heavy', feet: 'tactical' });
  assert.equal(mixed.full, null);
  assert.equal(mixed.armor, 1.5);
});

test('old saves with more than four guns keep four, including the one in hand', async () => {
  const { fixSlots, GUN_SLOTS } = await import('../src/loot.js');
  const run = { gun: 'mg', guns: Object.fromEntries(['revolver', 'nine', 'fortyfive', 'hunting', 'arburst', 'mg'].map((id) => [id, { mag: 1 }])) };
  fixSlots(run);
  assert.equal(run.slots.length, GUN_SLOTS);
  assert.ok(run.slots.includes('mg'));
  assert.equal(Object.keys(run.guns).length, 4);
});
