// Tiered loot: Common, Uncommon, Rare, Epic, Legendary.

export const TIERS = [
  { name: 'Common', color: '#d8dde6' },
  { name: 'Uncommon', color: '#5fd35f' },
  { name: 'Rare', color: '#4fa3ff' },
  { name: 'Epic', color: '#c46bff' },
  { name: 'Legendary', color: '#ffb030' },
];

const BASE_WEIGHTS = [60, 26, 10, 3.5, 0.5];
const NAMES = ['Pebble Blaster', 'Acorn Repeater', 'Twin Thorn', 'Hornet Swarm', 'Sunfang'];
const PREFIX = ['Rusty', 'Trusty', 'Scrappy', 'Keen', 'Wild', 'Howling', 'Feral', 'Ancient'];

const rand = Math.random;

export function rollTier({ luck = 0, level = 1, minTier = 0 } = {}) {
  const w = BASE_WEIGHTS.map((b, i) => (i < minTier ? 0 : b * (1 + 0.35 * luck + 0.08 * (level - 1)) ** i));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return w.length - 1;
}

export function makeWeapon(tier) {
  const v = () => 0.85 + rand() * 0.3;
  return {
    tier,
    name: (tier > 0 && tier < 4 ? PREFIX[Math.floor(rand() * PREFIX.length)] + ' ' : '') + NAMES[tier],
    dmg: Math.round((1 + tier * 0.5) * v() * 10) / 10,
    rate: Math.round((0.32 - tier * 0.03) * v() * 100) / 100, // seconds between shots
    shots: [1, 1, 2, 3, 3][tier],
    speed: 260 + tier * 25,
    pierce: tier === 4,
  };
}

export const starterWeapon = () => ({ tier: 0, name: 'Pebble Blaster', dmg: 1, rate: 0.32, shots: 1, speed: 260, pierce: false });

export const INVENTORY_SIZE = 16;
export const salvageValue = (w) => 2 + w.tier * 2;

export const weaponScore = (w) => (w.dmg * w.shots * (w.pierce ? 1.5 : 1)) / w.rate;

// What a defeated guard leaves behind.
export function guardDrops(luck, level) {
  const out = [{ kind: 'scrap', amount: 1 + Math.floor(rand() * 2) + (luck >= 2 ? 1 : 0) }];
  if (rand() < 0.2 + 0.04 * luck) out.push({ kind: 'weapon', weapon: makeWeapon(rollTier({ luck, level })) });
  if (rand() < 0.12) out.push({ kind: 'heart' });
  return out;
}

export function chestDrops(luck, level) {
  return [
    { kind: 'weapon', weapon: makeWeapon(rollTier({ luck, level, minTier: 1 })) },
    { kind: 'scrap', amount: 3 + Math.floor(rand() * 4) + luck },
  ];
}
