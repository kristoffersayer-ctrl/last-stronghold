// Six trainable skills, levels 1-50 on the Old School RuneScape XP curve.
export const SKILLS = [
  { id: 'attack', name: 'Attack', color: '#ff6b5a', does: 'More weapon damage.' },
  { id: 'defense', name: 'Defense', color: '#6fb6ff', does: 'More hearts. Sometimes blocks a hit.' },
  { id: 'agility', name: 'Agility', color: '#9cf0a0', does: 'Faster running, higher jumps.' },
  { id: 'engineering', name: 'Engineering', color: '#ffb030', does: 'Faster digging. Breaks clay from level 10. Gunsmithing at the sandbox workbench: build guns from blueprints (pistols 5, rifles 15, heavy 25), scope 10, grip 8.' },
  { id: 'stealth', name: 'Stealth', color: '#c46bff', does: 'Guards spot you from closer. Bonus damage on unaware guards.' },
  { id: 'arcana', name: 'Arcana', color: '#5ad2c0', does: 'Brew potions and food from gathered ingredients. Higher levels unlock recipes, make potions last longer and sometimes find a second ingredient.' },
];
export const MAX_LEVEL = 50;
// XP multiplier on every action (was 2; Kris found that far too fast).
export const XP_RATE = 0.4;
// Extra multiplier for single skills, on top of XP_RATE (Kris: Engineering x3).
export const SKILL_XP = { engineering: 3 };

// Total XP needed to reach each level (OSRS formula).
export const XP_TABLE = [0, 0];
{
  let points = 0;
  for (let l = 1; l < MAX_LEVEL; l++) {
    points += Math.floor(l + 300 * 2 ** (l / 7));
    XP_TABLE[l + 1] = Math.floor(points / 4);
  }
}

export function levelFor(xp) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= XP_TABLE[l + 1]) l++;
  return l;
}

export function startingXp(levels) {
  const xp = {};
  for (const s of SKILLS) xp[s.id] = XP_TABLE[levels[s.id] || 1];
  return xp;
}

// Turn skill levels into gameplay numbers.
export function effects(levels, animal) {
  const lv = (id) => levels[id];
  return {
    damage: 1 + (lv('attack') - 1) * 0.03,
    hearts: Math.min(12, 3 + Math.floor(lv('defense') / 3)),
    block: Math.min(0.3, lv('defense') * 0.006),
    move: 1 + (lv('agility') - animal.skills.agility) * 0.006,
    digTime: 1 / (1 + (lv('engineering') - 1) * 0.04),
    clay: !!animal.dig.clay || lv('engineering') >= 10,
    sight: 170 * (1 - Math.min(0.5, lv('stealth') * 0.012)),
    sneak: 1.5 + lv('stealth') * 0.02,
    brewTime: 1 + (lv('arcana') - 1) * 0.02, // potions last 2% longer per level
    forage: Math.min(0.4, lv('arcana') * 0.01), // chance of a second ingredient
    gunsmith: lv('engineering'),
  };
}
