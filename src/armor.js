// Armour: four slots (head, body, legs, feet) and three sets. Each piece
// helps a little on its own; wearing all four of one set adds its set bonus.
//   armour: each point takes 10% off every hit (at most 60%)
//   damage: each point adds 10% to your weapon damage

export const SLOTS = ['head', 'body', 'legs', 'feet'];
export const SLOT_NAMES = { head: 'Head', body: 'Body', legs: 'Legs', feet: 'Boots' };

export const SETS = {
  heavy: {
    name: 'Heavy', color: '#9aa2b4', dark: '#4a505e', accent: '#c9ced8',
    pieces: { head: 'Heavy Helmet', body: 'Heavy Plate', legs: 'Heavy Greaves', feet: 'Heavy Boots' },
    piece: { armor: 0.5, damage: 0 }, bonus: { armor: 2, damage: 0 }, bonusText: '+2 armour, carry 1 more grenade of each kind',
  },
  standard: {
    name: 'Standard Issue', color: '#8fa05a', dark: '#4a5a2a', accent: '#d8d0a0',
    pieces: { head: 'Standard Issue Cap', body: 'Standard Issue Jacket', legs: 'Standard Issue Trousers', feet: 'Standard Issue Boots' },
    piece: { armor: 0.25, damage: 0.25 }, bonus: { armor: 1, damage: 1 }, bonusText: '+1 armour, +1 damage, bigger magazines (+50%) and 15% faster fire',
  },
  tactical: {
    name: 'Tactical', color: '#5fd38a', dark: '#22262e', accent: '#5fd38a',
    pieces: { head: 'Tactical Helmet', body: 'Tactical Vest', legs: 'Tactical Pants', feet: 'Tactical Boots' },
    piece: { armor: 0, damage: 0.5 }, bonus: { armor: 0, damage: 2 }, bonusText: '+2 damage, stick to walls (pistols only while on a wall)',
  },
};
export const SET_IDS = Object.keys(SETS);
export const SPARE_MAX = 8;

export const pieceName = (set, slot) => SETS[set].pieces[slot];

// Full-set extras (besides armour/damage), used in game.js and loot.js:
//   heavy: +1 grenade of each kind carried; standard: magazines x1.5 and fire
//   rate x1.15; tactical: stick to walls in mid-air (pistols only while stuck).
export const SET_EXTRA = { heavy: { grenades: 1 }, standard: { mag: 1.5, fireRate: 1.15 }, tactical: { wallStick: true } };

export function fullSet(worn = {}) {
  const first = worn[SLOTS[0]];
  return first && SLOTS.every((slot) => worn[slot] === first) ? first : null;
}

// Totals for what you are wearing, including a full-set bonus.
export function gearStats(worn = {}) {
  let armor = 0, damage = 0;
  for (const slot of SLOTS) {
    const s = worn[slot];
    if (s) { armor += SETS[s].piece.armor; damage += SETS[s].piece.damage; }
  }
  const first = worn[SLOTS[0]];
  const full = first && SLOTS.every((slot) => worn[slot] === first) ? first : null;
  if (full) { armor += SETS[full].bonus.armor; damage += SETS[full].bonus.damage; }
  return { armor, damage, full, hurt: Math.max(0.4, 1 - 0.1 * armor), dmg: 1 + 0.1 * damage };
}

export const randomPiece = (set = SET_IDS[Math.floor(Math.random() * SET_IDS.length)]) => ({ set, slot: SLOTS[Math.floor(Math.random() * SLOTS.length)] });
