// Arcana: gather nature ingredients in the levels, then brew potions and cook
// food from them (Z anywhere, or the cauldron in the sandbox). What you make
// goes in the four Arcana slots (keys 1-4, or click them in the Pack tab).
// Ingredients only count up; they don't take a slot.

export const INGREDIENTS = [
  { id: 'herb', name: 'Wild Herb', color: '#5ad24a' },
  { id: 'berry', name: 'Berries', color: '#ff4057' },
  { id: 'mushroom', name: 'Mushroom', color: '#d0703a' },
  { id: 'flower', name: 'Flower', color: '#ff8ac0' },
  { id: 'root', name: 'Root', color: '#c8986a' },
  { id: 'moss', name: 'Glow Moss', color: '#7fe0c8' },
  // rare (Kris): every teleport draught needs one
  { id: 'moonpetal', name: 'Moonpetal', color: '#d8c8ff', rare: true },
];
export const INGREDIENT = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

// What grows where: weights per phase (Meadow, Market, Courtyard, Castle, Dungeon).
export const FORAGE = [
  { herb: 4, berry: 4, flower: 3, mushroom: 1, root: 1, moonpetal: 0.25 },
  { herb: 3, berry: 3, mushroom: 2, flower: 2, root: 1, moonpetal: 0.25 },
  { flower: 4, herb: 3, berry: 2, mushroom: 1, root: 1, moss: 0.5, moonpetal: 0.25 },
  { mushroom: 3, root: 2, herb: 2, moss: 2, berry: 1, moonpetal: 0.25 },
  { moss: 4, mushroom: 3, root: 3, herb: 1, moonpetal: 0.25 },
];
export const ROOT_FROM_DIRT = 0.06; // chance a dug dirt tile turns up a root
export const CHEST_INGREDIENT = 0.35; // chance a chest also holds 1-2 ingredients
// Moonpetal is rare: about 2% of forage, plus this chance in chests (hidden caches more often)
export const MOONPETAL_CHEST = { chest: 0.05, cache: 0.4 };

// lvl: Arcana level needed. heal: hearts restored (99 = all). buff: stat
// changes for `time` seconds (speed, damage, fireRate and sight multiply;
// armor adds). Higher Arcana makes buffs last longer.
export const RECIPES = [
  { id: 'snack', name: 'Berry Snack', kind: 'food', lvl: 1, needs: { berry: 2 }, heal: 1, xp: 12, color: '#ff4057', text: 'Heals 1 heart' },
  { id: 'stew', name: 'Mushroom Stew', kind: 'food', lvl: 5, needs: { mushroom: 2, herb: 1 }, heal: 2, xp: 25, color: '#d0703a', text: 'Heals 2 hearts' },
  // warp (Kris): teleports instead of a buff. Replaced Swiftfoot Tonic and Shadow Elixir.
  // Every teleport draught needs a Moonpetal (Kris).
  { id: 'seek', name: 'Keyseeker Draught', kind: 'potion', lvl: 8, needs: { flower: 2, berry: 1, moonpetal: 1 }, warp: 'key', xp: 35, color: '#ffb030', text: "Teleports you to the level's key" },
  { id: 'heal', name: 'Healing Draught', kind: 'potion', lvl: 10, needs: { herb: 2, flower: 1, moss: 1 }, heal: 99, xp: 45, color: '#ff6b81', text: 'Heals every heart' },
  { id: 'checkpoint', name: 'Checkpoint Draught', kind: 'potion', lvl: 12, needs: { herb: 1, root: 1, moonpetal: 1 }, warp: 'checkpoint', xp: 50, color: '#9cf0a0', text: "Teleports you to the level's checkpoint" },
  { id: 'bark', name: 'Ironbark Brew', kind: 'potion', lvl: 14, needs: { root: 2, herb: 1 }, buff: { armor: 2 }, time: 30, xp: 55, color: '#c8986a', text: '+2 armour for 30 s' },
  { id: 'fury', name: 'Fury Potion', kind: 'potion', lvl: 18, needs: { mushroom: 2, root: 1, berry: 1 }, buff: { damage: 1.3 }, time: 30, xp: 70, color: '#ff6a1a', text: '+30% damage for 30 s' },
  { id: 'home', name: 'Homeward Elixir', kind: 'potion', lvl: 22, needs: { moss: 2, mushroom: 1, moonpetal: 1 }, warp: 'exit', xp: 85, color: '#7fd8ff', text: 'Teleports you to the exit door' },
  { id: 'feast', name: 'Hearty Feast', kind: 'food', lvl: 28, needs: { berry: 2, mushroom: 2, root: 2, herb: 2 }, heal: 99, buff: { fireRate: 1.2, speed: 1.1 }, time: 40, xp: 120, color: '#ffd23f', text: 'All hearts, faster shooting and running for 40 s' },
];
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
export const ARCANA_SLOTS = 4;
export const STACK = 5; // how many of one thing fit in a slot

export const GATHER_XP = 6;

export const needsText = (r) => Object.entries(r.needs).map(([id, n]) => `${n} ${INGREDIENT[id].name.toLowerCase()}`).join(', ');
export const canBrew = (run, r) => Object.entries(r.needs).every(([id, n]) => (run.ingr?.[id] || 0) >= n);

// Pick an ingredient for this phase.
export function rollIngredient(phase, r = Math.random) {
  const w = FORAGE[Math.max(0, Math.min(4, phase - 1))];
  let x = r() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [id, v] of Object.entries(w)) if ((x -= v) < 0) return id;
  return 'herb';
}

// Put a brewed thing into the Arcana slots: on its own stack, else the first empty slot.
export function stash(run, id) {
  run.arcana ??= Array(ARCANA_SLOTS).fill(null);
  const same = run.arcana.findIndex((s) => s && s.id === id && s.n < STACK);
  if (same >= 0) { run.arcana[same].n++; return same; }
  const free = run.arcana.findIndex((s) => !s);
  if (free < 0) return -1;
  run.arcana[free] = { id, n: 1 };
  return free;
}

// Active timed buffs folded into one set of stat changes.
export function buffStats(buffs = []) {
  const out = { speed: 1, damage: 1, fireRate: 1, sight: 1, armor: 0 };
  for (const b of buffs) for (const [k, v] of Object.entries(b.mods)) out[k] = k === 'armor' ? out[k] + v : out[k] * v;
  return out;
}
