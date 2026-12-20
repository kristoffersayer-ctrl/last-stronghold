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
  assert.ok(n.heavy / 20000 < 0.08);
});

test('a new run starts with a loaded 9mm', () => {
  const a = newArsenal();
  assert.equal(a.gun, 'nine');
  assert.equal(a.guns.nine.mag, 9);
  assert.ok(a.ammo.nine > 0 && a.ammo.nine <= 45);
});
