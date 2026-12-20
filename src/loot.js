// Tiered loot. Weapons are semi-realistic: pistol, SMG, rifle, assault rifle
// and rocket launcher, each of which can drop in any of the five tiers.

export const TIERS = [
  { name: 'Common', color: '#d8dde6' },
  { name: 'Uncommon', color: '#5fd35f' },
  { name: 'Rare', color: '#4fa3ff' },
  { name: 'Epic', color: '#c46bff' },
  { name: 'Legendary', color: '#ffb030' },
];

// dmg per bullet, rate = seconds between shots, spread in radians.
export const WEAPON_TYPES = {
  pistol: { label: 'Pistol', dmg: 1.4, rate: 0.3, speed: 320, spread: 0.02, auto: false, weight: 30,
    names: ['Service Pistol', 'Compact Pistol', 'Match Pistol', 'Hand Cannon', 'Golden Eagle'] },
  smg: { label: 'SMG', dmg: 0.7, rate: 0.09, speed: 300, spread: 0.12, auto: true, weight: 25,
    names: ['Scrap SMG', 'Compact SMG', 'Tactical SMG', 'Vector SMG', 'Hornet SMG'] },
  ar: { label: 'Assault rifle', dmg: 1.2, rate: 0.15, speed: 380, spread: 0.05, auto: true, weight: 20,
    names: ['Old Carbine', 'Field Carbine', 'Assault Rifle', 'Battle Rifle', 'Warden AR'] },
  rifle: { label: 'Rifle', dmg: 3.5, rate: 0.8, speed: 480, spread: 0, auto: false, pierce: true, weight: 15,
    names: ['Hunting Rifle', 'Lever Rifle', 'Marksman Rifle', 'Scout Rifle', 'Longclaw Rifle'] },
  rocket: { label: 'Rocket launcher', dmg: 5, rate: 1.3, speed: 200, spread: 0, auto: false, splash: 26, weight: 10,
    names: ['Pipe Launcher', 'Rocket Launcher', 'Heavy Launcher', 'Siege Launcher', 'Sunburst Launcher'] },
};

export const INVENTORY_SIZE = 16;
const BASE_WEIGHTS = [60, 26, 10, 3.5, 0.5];
const rand = Math.random;

export function rollTier({ luck = 0, level = 1, minTier = 0 } = {}) {
  const w = BASE_WEIGHTS.map((b, i) => (i < minTier ? 0 : b * (1 + 0.35 * luck + 0.08 * (level - 1)) ** i));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return w.length - 1;
}

function rollType() {
  const keys = Object.keys(WEAPON_TYPES);
  let r = rand() * keys.reduce((s, k) => s + WEAPON_TYPES[k].weight, 0);
  for (const k of keys) if ((r -= WEAPON_TYPES[k].weight) < 0) return k;
  return 'pistol';
}

export function makeWeapon(tier, type = rollType()) {
  const b = WEAPON_TYPES[type];
  const v = () => 0.9 + rand() * 0.2;
  return {
    type,
    tier,
    name: b.names[tier],
    dmg: Math.round(b.dmg * (1 + 0.3 * tier) * v() * 10) / 10,
    rate: Math.round(b.rate * (1 - 0.07 * tier) * v() * 100) / 100,
    speed: b.speed,
    spread: b.spread,
    auto: b.auto,
    pierce: !!b.pierce || tier === 4,
    splash: b.splash ? Math.round(b.splash * (1 + 0.15 * tier)) : 0,
  };
}

export const starterWeapon = () => ({ ...makeWeapon(0, 'pistol'), dmg: 1.4, rate: 0.3 });

export const weaponScore = (w) => (w.dmg / w.rate) * (w.splash ? 1.4 : 1) * (w.pierce ? 1.2 : 1);
export const salvageValue = (w) => 2 + w.tier * 2;
export const dps = (w) => (w.dmg / w.rate).toFixed(1);

// What a defeated guard leaves behind.
export function guardDrops(luck, level) {
  const out = [{ kind: 'scrap', amount: 1 + Math.floor(rand() * 2) + (luck >= 2 ? 1 : 0) }];
  if (rand() < 0.2 + 0.04 * luck) out.push({ kind: 'weapon', weapon: makeWeapon(rollTier({ luck, level })) });
  if (rand() < 0.12) out.push({ kind: 'heart' });
  return out;
}

export function chestDrops(luck, level, minTier = 1) {
  return [
    { kind: 'weapon', weapon: makeWeapon(rollTier({ luck, level, minTier })) },
    { kind: 'scrap', amount: 3 + Math.floor(rand() * 4) + luck },
  ];
}
