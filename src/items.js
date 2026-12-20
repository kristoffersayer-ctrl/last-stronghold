// Golden-chest Items: one golden chest per dungeon level holds a random Item.
// Items last for the whole run and stack. Each one changes a stat (some up,
// some down, some both) or does something once when you pick it up.
//
// Stat keys (multipliers start at 1, the rest at 0):
//   damage, speed, jump, bulletSpeed, fireRate, dig (dig time; lower is faster),
//   sight (how far guards see you; lower is sneakier), light (darkness; lower is brighter)
//   armor (+10% less damage per point), hearts, luck, airJumps, thorns (damage to
//   humans who bump into you), dirt (extra pouch space)
// once: 'grenades' (+1 of every grenade), 'ammo' (fill every gun), 'scrap' (+30 scrap),
//   'heal' (full hearts)

export const ITEMS = [
  { id: 'cheetah', name: 'Cheetah Paws', text: 'Speed up', mods: { speed: 1.2 }, color: '#ffd23f' },
  { id: 'tortoise', name: 'Tortoise Shell', text: '+1 armour, speed down', mods: { armor: 1, speed: 0.9 }, color: '#8fa05a' },
  { id: 'hawk', name: 'Hawk Eye', text: 'Bullet speed up', mods: { bulletSpeed: 1.35 }, color: '#c9a060' },
  { id: 'snail', name: 'Snail Slime', text: 'Bullet speed down, damage up', mods: { bulletSpeed: 0.75, damage: 1.3 }, color: '#b8d870' },
  { id: 'hummingbird', name: 'Hummingbird Heart', text: 'Fire rate up', mods: { fireRate: 1.2 }, color: '#5fd3a0' },
  { id: 'sloth', name: 'Sloth Claw', text: 'Fire rate down, damage up', mods: { fireRate: 0.8, damage: 1.4 }, color: '#a08060' },
  { id: 'bull', name: 'Bull Horn', text: 'Damage up', mods: { damage: 1.25 }, color: '#e0d0b0' },
  { id: 'mouse', name: 'Mouse Whisker', text: 'Speed up, damage down', mods: { speed: 1.15, damage: 0.85 }, color: '#c9ced8' },
  { id: 'frog', name: 'Frog Legs', text: 'Jump up', mods: { jump: 1.15 }, color: '#6fc05a' },
  { id: 'bat', name: 'Bat Wing', text: 'One more jump in mid-air', mods: { airJumps: 1 }, color: '#6a5a7a' },
  { id: 'bear', name: 'Bear Hide', text: '+1 heart', mods: { hearts: 1 }, color: '#8a5a3a' },
  { id: 'porcupine', name: 'Porcupine Quills', text: 'Humans who bump into you get hurt', mods: { thorns: 2 }, color: '#d8c8a0' },
  { id: 'owl', name: 'Owl Feather', text: 'See farther in the dark', mods: { light: 0.55 }, color: '#c8a878' },
  { id: 'beaver', name: 'Beaver Teeth', text: 'Dig speed up', mods: { dig: 0.65 }, color: '#ff9a3e' },
  { id: 'chameleon', name: 'Chameleon Skin', text: 'Guards spot you later', mods: { sight: 0.7 }, color: '#5fd38a' },
  { id: 'ant', name: 'Ant Strength', text: '+5 dirt pouch space', mods: { dirt: 5 }, color: '#b5523b' },
  { id: 'rabbit', name: "Rabbit's Foot", text: 'Luck up: better loot', mods: { luck: 2 }, color: '#f2f4f8' },
  { id: 'squirrel', name: 'Squirrel Stash', text: '+1 of every grenade', once: 'grenades', color: '#c98d4b' },
  { id: 'magpie', name: "Magpie's Hoard", text: 'Full ammo on all guns', once: 'ammo', color: '#7fd8ff' },
  { id: 'koi', name: 'Lucky Koi Coin', text: '+30 scrap', once: 'scrap', color: '#ffb030' },
  { id: 'cat', name: 'Ninth Life', text: 'Full hearts, +1 heart', mods: { hearts: 1 }, once: 'heal', color: '#ff6b81' },
  { id: 'possum', name: 'Sleepy Possum', text: 'Speed down, fire rate down (a dud)', mods: { speed: 0.9, fireRate: 0.9 }, color: '#9a93a8' },
  { id: 'skunk', name: 'Skunk Musk', text: 'Guards spot you sooner, damage up', mods: { sight: 1.25, damage: 1.2 }, color: '#2b2e36' },
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

const MULT = ['damage', 'speed', 'jump', 'bulletSpeed', 'fireRate', 'dig', 'sight', 'light'];
const ADD = ['armor', 'hearts', 'luck', 'airJumps', 'thorns', 'dirt'];

// Combined effect of every Item you carry.
export function itemStats(ids = []) {
  const out = {};
  for (const k of MULT) out[k] = 1;
  for (const k of ADD) out[k] = 0;
  for (const id of ids) {
    const m = ITEM[id]?.mods;
    if (!m) continue;
    for (const k of MULT) if (m[k]) out[k] *= m[k];
    for (const k of ADD) if (m[k]) out[k] += m[k];
  }
  return out;
}

// A random Item, preferring ones you don't have yet.
export function rollItem(have = [], r = Math.random) {
  const fresh = ITEMS.filter((i) => !have.includes(i.id));
  const pool = fresh.length ? fresh : ITEMS;
  return pool[Math.floor(r() * pool.length)].id;
}
