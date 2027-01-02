// Guns and loot. No rarity tiers: every gun is a specific model with its own
// magazine, and each gun has its own ammo, carried up to its class limit.

import { EXTENDED_MAG } from './prices.js';
import { fullSet, SET_EXTRA } from './armor.js';

export const CLASSES = {
  pistol: { label: 'Pistol', maxAmmo: 45, rarity: 'Common', odds: 72 },
  shotgun: { label: 'Shotgun', maxAmmo: 60, rarity: 'Uncommon', odds: 8 },
  smg: { label: 'SMG', maxAmmo: 300, rarity: 'Uncommon', odds: 5 },
  rifle: { label: 'Rifle', maxAmmo: 250, rarity: 'Uncommon', odds: 13 },
  heavy: { label: 'Heavy', maxAmmo: 1000, rarity: 'Rare', odds: 2 },
};

// The four gun slots (keys 5-8): Sidearm (pistols and shotguns), SMG,
// Assault (rifles) and Heavy. The sidearm slot is never empty. Every gun you
// pick up is kept; click a slot to choose which of your guns sits in it.
export const SLOT_CLASSES = ['side', 'smg', 'rifle', 'heavy'];
export const SLOT_LABELS = { side: 'Sidearm', smg: 'SMG', rifle: 'Assault', heavy: 'Heavy' };
const SLOT_OF_CLASS = { pistol: 'side', shotgun: 'side', smg: 'smg', rifle: 'rifle', heavy: 'heavy' };
export const slotOf = (id) => SLOT_CLASSES.indexOf(SLOT_OF_CLASS[GUN[id].cls]);
export const slotLabel = (id) => SLOT_LABELS[SLOT_CLASSES[slotOf(id)]];
const CLASS_ORDER = ['pistol', 'shotgun', 'smg', 'rifle', 'heavy']; // roughly weakest to strongest

// dmg per bullet; rate = seconds between shots; reload in seconds; spread in radians.
// ext = magazine size with an extended magazine fitted (bought from hostages for scrap).
// fire: 'semi' (one shot per press, or repeats at its rate while held), 'auto', or 'burst'.
// tap: one shot for every press, never more while you hold it down.
export const GUNS = [
  { id: 'revolver', name: 'Revolver', cls: 'pistol', mag: 6, ext: 8, dmg: 2.4, rate: 0.36, reload: 1.6, speed: 340, spread: 0.02, fire: 'semi', color: '#e8c27a', weight: 24 },
  { id: 'nine', name: '9mm Pistol', cls: 'pistol', mag: 9, ext: 15, dmg: 1.2, rate: 0.2, reload: 1.0, speed: 330, spread: 0.03, fire: 'semi', tap: true, color: '#d8dde6', weight: 30 },
  { id: 'fortyfive', name: '.45 Pistol', cls: 'pistol', mag: 9, ext: 13, dmg: 1.7, rate: 0.27, reload: 1.1, speed: 330, spread: 0.03, fire: 'semi', color: '#9cc8ff', weight: 24 },
  // Shotguns (sidearm slot): a spread of pellets that only carries a short way.
  // The pump holds more; the double-barrel fires its two shells faster.
  { id: 'pump', name: 'Pump Shotgun', short: 'Pump', cls: 'shotgun', mag: 5, ext: 8, dmg: 0.6, pellets: 6, life: 0.45, rate: 0.75, reload: 2.2, speed: 300, spread: 0.22, fire: 'semi', color: '#c0583a', weight: 5 },
  { id: 'double', name: 'Double-Barrel Shotgun', short: 'Double-Barrel', cls: 'shotgun', mag: 2, ext: 4, dmg: 0.65, pellets: 7, life: 0.4, rate: 0.3, reload: 1.7, speed: 290, spread: 0.28, fire: 'semi', color: '#a8783a', weight: 4 },
  // SMGs: fire faster than the full-auto assault rifle, but the bullets are
  // slower and weaker. The MPK is a slightly better Tommy Gun, and rarer.
  { id: 'tommy', name: 'Tommy Gun', cls: 'smg', mag: 30, ext: 50, dmg: 0.7, rate: 0.075, reload: 2.0, speed: 290, spread: 0.1, fire: 'auto', color: '#c8884a', weight: 6 },
  { id: 'mpk', name: 'MPK', cls: 'smg', mag: 30, ext: 40, dmg: 0.75, rate: 0.07, reload: 1.6, speed: 310, spread: 0.09, fire: 'auto', color: '#a0a8b8', weight: 4 },
  { id: 'hunting', name: 'Hunting Rifle', cls: 'rifle', mag: 6, ext: 10, dmg: 4.5, rate: 0.85, reload: 2.0, speed: 500, spread: 0, fire: 'semi', pierce: true, color: '#d49a5a', weight: 14 },
  { id: 'arburst', name: 'Assault Rifle (semi/burst)', short: 'AR semi/burst', cls: 'rifle', mag: 15, ext: 25, dmg: 1.5, rate: 0.3, burstGap: 0.07, reload: 1.7, speed: 400, spread: 0.04, fire: 'burst', color: '#6fdc6f', weight: 12 },
  { id: 'arauto', name: 'Assault Rifle (full-auto)', short: 'AR full-auto', cls: 'rifle', mag: 20, ext: 30, dmg: 0.95, rate: 0.1, reload: 1.8, speed: 400, spread: 0.08, fire: 'auto', color: '#b6f07a', weight: 4 },
  { id: 'rockets', name: 'Rocket Lawnchair', short: 'Lawnchair', cls: 'heavy', mag: 3, ext: 5, dmg: 6, rate: 0.8, reload: 2.4, speed: 210, spread: 0, fire: 'semi', splash: 30, max: 15, color: '#ffb030', weight: 4 },
  { id: 'mg', name: 'Machine Gun', cls: 'heavy', mag: 100, ext: 150, dmg: 0.85, rate: 0.075, reload: 3.4, speed: 380, spread: 0.12, fire: 'auto', color: '#ff7a5a', weight: 2 },
];
export const GUN = Object.fromEntries(GUNS.map((g) => [g.id, g]));
export const STARTER = 'nine';

export const maxAmmo = (id) => GUN[id].max ?? CLASSES[GUN[id].cls].maxAmmo;
// Standard Issue full set: magazines hold 50% more.
export const magSize = (run, id) => {
  const base = run.guns[id]?.ext ? GUN[id].ext : GUN[id].mag;
  return fullSet(run.worn) === 'standard' ? Math.round(base * SET_EXTRA.standard.mag) : base;
};
export const shortName = (id) => GUN[id].short || GUN[id].name;
export const dps = (g) => ((g.dmg * (g.pellets || 1) * (g.fire === 'burst' ? 3 : 1)) / (g.fire === 'burst' ? g.rate + g.burstGap * 2 : g.rate)).toFixed(1);
export const extCost = (id) => EXTENDED_MAG[GUN[id].cls]; // prices live in src/prices.js

// Rounds in one ammo pickup for a gun.
export function ammoPack(id) {
  const g = GUN[id];
  return g.cls === 'heavy' ? (id === 'rockets' ? 2 : 50) : g.cls === 'rifle' ? (id === 'hunting' ? 6 : 15) : g.cls === 'smg' ? 20 : g.cls === 'shotgun' ? 6 : g.mag;
}

export const GUN_SLOTS = SLOT_CLASSES.length; // sidearm, SMG, assault, heavy (keys 5-8)

export function newArsenal() {
  return { gun: STARTER, guns: { [STARTER]: { mag: GUN[STARTER].mag, ext: false } }, slots: [STARTER, null, null, null], ammo: { [STARTER]: 27 }, fireMode: 'burst' };
}

// Make sure run.slots holds one owned gun per slot (older saves had any
// guns in any slot), with a sidearm always there.
export function fixSlots(run) {
  for (const id of Object.keys(run.guns)) if (!GUN[id]) delete run.guns[id];
  if (!Object.keys(run.guns).some((id) => slotOf(id) === 0)) {
    run.guns[STARTER] = { mag: GUN[STARTER].mag, ext: false };
    run.ammo[STARTER] = Math.max(run.ammo[STARTER] || 0, 18);
  }
  const old = run.slots || [];
  run.slots = SLOT_CLASSES.map((_, i) => {
    const mine = Object.keys(run.guns).filter((id) => slotOf(id) === i);
    return [run.gun, ...old].find((id) => mine.includes(id)) || mine[0] || null;
  });
  if (!run.slots.includes(run.gun)) run.gun = run.slots[0];
}

// Gunsmith attachments on a gun: scope = more damage, grip = faster and steadier.
// Blueprints (for building a gun at the sandbox workbench) are rare finds.
export const BLUEPRINT_DROP = { enemy: 0.004, chest: 0.04, cache: 0.15 };

export const SCOPE_DAMAGE = 1.2;
export const FMJ_DAMAGE = 2; // one FMJ round doubles a full magazine's worth of shots, with any gun (Kris)
export const FMJ_BOSS = 1.5; // but only 1.5x against bosses (Kris)
export const GRIP_RATE = 1.15;
export const GRIP_SPREAD = 0.6;

const rand = Math.random;

// Pistols are common, rifles uncommon and heavy guns rare. Within a class the
// full-auto guns are the hardest to find. Deeper levels and luck nudge the odds
// up a little, but heavy guns stay rare.
export function rollGun({ level = 1, luck = 0, minClass = 'pistol' } = {}) {
  const order = CLASS_ORDER;
  const nudge = 1 + Math.min(0.4, 0.03 * (level - 1) + 0.08 * luck);
  const cw = order.map((c, i) => (i < order.indexOf(minClass) ? 0 : CLASSES[c].odds * (i ? nudge : 1)));
  let r = rand() * cw.reduce((a, b) => a + b, 0), cls = order[0];
  for (let i = 0; i < order.length; i++) if ((r -= cw[i]) < 0) { cls = order[i]; break; }
  const pool = GUNS.filter((g) => g.cls === cls);
  r = rand() * pool.reduce((a, g) => a + g.weight, 0);
  for (const g of pool) if ((r -= g.weight) < 0) return g.id;
  return pool[0].id;
}

const pickOwned = (run) => {
  const ids = run.slots.filter(Boolean); // ammo for the guns in your slots
  // favour the gun in hand, then whichever is lowest on ammo
  if (rand() < 0.5) return run.gun;
  return ids[Math.floor(rand() * ids.length)];
};

// What a defeated human leaves behind.
// rank: 1 for a guard, up to 4 for a general; tougher enemies carry more.
export function guardDrops(run, luck, level, rank = 1) {
  const out = [{ kind: 'scrap', amount: rank + Math.floor(rand() * 2) + (luck >= 2 ? 1 : 0) }];
  if (rank >= 2 || rand() < 0.6 + 0.05 * luck) out.push({ kind: 'ammo', gun: pickOwned(run) });
  if (rand() < 0.03 + 0.025 * rank + 0.02 * luck) out.push({ kind: 'gun', gun: rollGun({ level: level + rank - 1, luck }) });
  if (rand() < 0.12) out.push({ kind: 'heart' });
  if (rand() < 0.012 + 0.006 * rank) out.push({ kind: 'fmj', amount: 1 }); // very rare
  return out;
}

export function turretDrops(run, luck, level) {
  const out = [{ kind: 'scrap', amount: 2 + Math.floor(rand() * 2) }, { kind: 'ammo', gun: pickOwned(run) }];
  if (rand() < 0.12) out.push({ kind: 'gun', gun: rollGun({ level, luck }) });
  return out;
}

// Plain chests hold a gun or two ammo boxes; hidden clay caches always hold an SMG or heavier.
export function chestDrops(run, luck, level, cache = false) {
  const out = [{ kind: 'scrap', amount: 3 + Math.floor(rand() * 4) + luck }, { kind: 'ammo', gun: pickOwned(run) }];
  if (cache || rand() < 0.4) out.push({ kind: 'gun', gun: rollGun({ level, luck, minClass: cache ? 'smg' : 'pistol' }) });
  else out.push({ kind: 'ammo', gun: pickOwned(run) });
  return out;
}
