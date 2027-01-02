// Six trainable skills, levels 1-30 on the Old School RuneScape XP curve.
export const SKILLS = [
  { id: 'attack', name: 'Attack', color: '#ff6b5a', does: 'More weapon damage.',
    perk: 'every kill loads a fifth of a magazine for free',
    train: ['Damage enemies (more damage, more XP)', 'Throw grenades'] },
  { id: 'defense', name: 'Defense', color: '#6fb6ff', does: 'More hearts. Sometimes blocks a hit.',
    perk: 'second wind, once per level a knockout leaves you standing with one heart',
    train: ['Take hits', 'Block hits', 'Land shots on enemies'] },
  { id: 'agility', name: 'Agility', color: '#9cf0a0', does: 'Faster running, higher jumps.',
    perk: '{dodge} in the air is a dash, straight ahead without falling',
    train: ['Run and climb', 'Jump, double-jump, wall-jump', 'Roll and pull up onto ledges'] },
  { id: 'engineering', name: 'Engineering', color: '#ffb030', does: 'Faster digging. Breaks clay and secret-room bricks from level 10, concrete (Castle and Dungeon) from 20. Gunsmithing at the sandbox workbench: guns from blueprints (pistols 5, shotguns 8, SMGs 10, rifles 15, heavy 25), hookshot 15, scope 10, grip 8.',
    perk: 'press {talk} next to a turret to hack it, and it fights for you',
    train: ['Dig dirt, clay, concrete and secret bricks', 'Open chests and pick locks', 'Unlock the exit door', 'Gunsmith at the workbench', 'Hack turrets (level 20)'] },
  { id: 'stealth', name: 'Stealth', color: '#c46bff', does: 'Guards spot you from closer. Bonus damage on unaware guards.',
    perk: 'press {talk} next to a human who hasn\'t noticed you to take them out',
    train: ['Sneak attacks on unaware guards', 'Stay off the ground: walls, ladders, mid-air'] },
  { id: 'arcana', name: 'Arcana', color: '#5ad2c0', does: 'Brew potions and food from gathered ingredients. Higher levels unlock recipes, make potions last longer and sometimes find a second ingredient.',
    perk: 'one brew in three makes two',
    train: ['Gather ingredients', 'Brew potions and food (Z)'] },
];
// At this level every skill gives its own perk.
export const PERK = 20;
export const MAX_LEVEL = 30; // was 50 (Kris)
// XP multiplier on every action (was 2; Kris found that far too fast).
export const XP_RATE = 0.4;
// Extra multiplier for single skills, on top of XP_RATE (Kris: Engineering x3).
// Concrete (Castle and Dungeon caches only) needs this much Engineering.
export const CONCRETE_ENG = 20;
// Hacking a turret with E needs this much too (Kris).
export const HACK_ENG = PERK;

// Rebalanced 2026-12-24 so end-of-run levels come out even: agility x1.75,
// stealth x5, arcana x2.5 (was x4).
export const SKILL_XP = { engineering: 3, arcana: 2.5, agility: 1.75, stealth: 5 };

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
  // The per-level bonuses were sized for a level 50 cap; with the cap at 30
  // each level counts 5/3 as much, so level 30 gives what level 50 used to.
  const K = 50 / MAX_LEVEL;
  return {
    damage: 1 + (lv('attack') - 1) * 0.03 * K,
    hearts: Math.min(12, 3 + Math.floor(lv('defense') / 3)),
    block: Math.min(0.3, lv('defense') * 0.006 * K),
    move: 1 + (lv('agility') - animal.skills.agility) * 0.006 * K,
    digTime: 1 / (1 + (lv('engineering') - 1) * 0.04 * K),
    clay: !!animal.dig.clay || lv('engineering') >= 10,
    concrete: lv('engineering') >= CONCRETE_ENG, // no animal breaks concrete without it
    sight: 170 * (1 - Math.min(0.5, lv('stealth') * 0.012 * K)),
    sneak: 1.5 + lv('stealth') * 0.02 * K,
    brewTime: 1 + (lv('arcana') - 1) * 0.02 * K, // potions last longer per level
    forage: Math.min(0.4, lv('arcana') * 0.01 * K), // chance of a second ingredient
    gunsmith: lv('engineering'),
  };
}
