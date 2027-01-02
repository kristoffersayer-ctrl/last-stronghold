// The humans defending the stronghold, in three tiers. In each tier one
// type is fast and chips away at you (half a heart per hit) and one is slow
// and hits hard.
//
// hp is at level 1 and grows each level; speed is the patrol speed (chasing
// is faster); cd = seconds between attacks; dmg in hearts.
// shot: 'bullet' (straight), 'pellets' (3-way spread), 'bag' (lobbed, bursts
// where it lands) or 'shell' (lobbed, explodes).

export const ENEMIES = {
  guard: {
    name: 'Guard', tier: 1, role: 'fast', hp: 2.5, speed: 40, chase: 55, range: 100, sight: 1,
    cd: 0.9, burst: 1, dmg: 0.5, shot: 'bullet', shotSpeed: 160, w: 10, h: 16,
    look: { skin: '#e0b088', skinDk: '#c99470', shirt: '#5d6b82', shirtHi: '#7f8fa8', pants: '#3a4152', hat: 'cap', hatColor: '#4a5568', badge: '#ff4040', gun: 'rifle' },
  },
  garbage: {
    name: 'Garbage Man', tier: 1, role: 'heavy', hp: 6, speed: 20, chase: 24, range: 150, sight: 0.9,
    cd: 2.2, burst: 1, dmg: 1.5, shot: 'bag', w: 14, h: 20,
    look: { big: true, skin: '#d8a070', skinDk: '#b88050', shirt: '#e07a20', shirtHi: '#f09a40', pants: '#3a4a5a', hat: 'beanie', hatColor: '#2a5a3a', stripe: '#e8f050', extra: 'bag' },
  },
  cop: {
    name: 'Cop', tier: 2, role: 'fast', hp: 4, speed: 50, chase: 75, range: 90, sight: 1.1,
    cd: 0.75, burst: 2, dmg: 0.5, shot: 'bullet', shotSpeed: 190, w: 10, h: 16,
    look: { skin: '#c89070', skinDk: '#a87050', shirt: '#26346a', shirtHi: '#3a4a8a', pants: '#1a2248', hat: 'cap', hatColor: '#1a2248', badge: '#ffd23f', gun: 'pistol' },
  },
  riot: {
    name: 'Riot Cop', tier: 2, role: 'heavy', hp: 10, speed: 22, chase: 30, range: 80, sight: 1,
    cd: 1.9, burst: 1, dmg: 1, shot: 'pellets', shotSpeed: 170, w: 14, h: 20, shield: 0.35,
    look: { big: true, skin: '#e0b088', skinDk: '#c99470', shirt: '#2b2e36', shirtHi: '#454a56', pants: '#20232c', hat: 'helmet', hatColor: '#30343c', extra: 'shield', gun: 'shotgun' },
  },
  agent: {
    name: 'Agent', tier: 3, role: 'fast', hp: 6, speed: 60, chase: 95, range: 110, sight: 1.3,
    cd: 0.5, burst: 2, dmg: 0.5, shot: 'bullet', shotSpeed: 230, w: 10, h: 16, nimble: true,
    look: { skin: '#e8c0a0', skinDk: '#c8a080', shirt: '#1c1c24', shirtHi: '#2c2c38', pants: '#16161c', hat: 'hair', hatColor: '#141414', extra: 'tie', gun: 'pistol' },
  },
  general: {
    name: 'General', tier: 3, role: 'heavy', hp: 18, speed: 16, chase: 20, range: 200, sight: 1.2,
    cd: 2.6, burst: 1, dmg: 2, shot: 'shell', w: 14, h: 20,
    look: { big: true, skin: '#e0b088', skinDk: '#c99470', shirt: '#4f5a32', shirtHi: '#66733f', pants: '#3e4728', hat: 'peaked', hatColor: '#4f5a32', extra: 'medals', gun: 'launcher' },
  },
  // Two troublemakers (special: picked by their own odds in pickEnemy). The
  // Bruiser has no gun: he runs you down and lunges. The Skirmisher leaps over
  // you to shoot you in the back. AI in updateRusher / updateFlanker (game.js).
  bruiser: {
    name: 'Bruiser', tier: 2, role: 'fast', hp: 7, speed: 34, chase: 128, range: 20, sight: 1.1, special: true, rush: true, lungeSpeed: 235,
    cd: 1, burst: 1, dmg: 1.5, shot: 'none', w: 14, h: 20,
    look: { big: true, skin: '#d8a070', skinDk: '#b88050', shirt: '#a83a30', shirtHi: '#d8a070', pants: '#3a3440', hat: 'band', hatColor: '#f2e6c8', extra: 'bat' },
  },
  skirmisher: {
    name: 'Skirmisher', tier: 2, role: 'fast', hp: 4.5, speed: 50, chase: 105, range: 95, sight: 1.2, special: true, flank: true,
    cd: 0.85, burst: 2, dmg: 0.5, shot: 'bullet', shotSpeed: 200, w: 10, h: 16,
    look: { skin: '#c89070', skinDk: '#a87050', shirt: '#3f6a52', shirtHi: '#56886a', pants: '#2a3a34', hat: 'hood', hatColor: '#2f5240', extra: 'scarf', gun: 'pistol' },
  },
  // Phase bosses, one in the boss room at the end of each phase's last level.
  // fight: fan = bullets per fan (calm, angry), lobs = lobbed shots per volley,
  // lob = what they lob, minions = who they call in, cd = seconds between moves.
  groundskeeper: {
    name: 'The Head Groundskeeper', tier: 4, role: 'heavy', hp: 70, speed: 16, chase: 16, range: 400, sight: 4,
    cd: 1.6, burst: 1, dmg: 1, shot: 'boss', w: 18, h: 30, boss: true, scale: 1.45,
    fight: { fan: [3, 5], lobs: [2, 3], lob: 'bag', minions: ['guard', 'garbage'], cd: [1.7, 1.25] },
    look: { big: true, skin: '#d8a070', skinDk: '#b88050', shirt: '#3f7a3a', shirtHi: '#5a9a4a', pants: '#5a4030', hat: 'beanie', hatColor: '#c98d4b', stripe: '#e8f050', extra: 'bag' },
  },
  warden: {
    name: 'The Market Warden', tier: 4, role: 'heavy', hp: 100, speed: 16, chase: 16, range: 400, sight: 4,
    cd: 1.5, burst: 1, dmg: 1, shot: 'boss', w: 18, h: 30, boss: true, scale: 1.5,
    fight: { fan: [5, 7], lobs: [2, 3], lob: 'bag', minions: ['guard', 'cop'], cd: [1.6, 1.15] },
    // Two phases (Kris): on his truck he shoots and tries to ram you; at half
    // health the truck is wrecked and he fights on foot with a close-range
    // shotgun, calling in help now and then. Numbers in updateWarden (game.js).
    truck: true,
    look: { big: true, skin: '#c89070', skinDk: '#a87050', shirt: '#8a4a2a', shirtHi: '#a8643a', pants: '#3a2a20', hat: 'cap', hatColor: '#d0503a', badge: '#ffd23f', gun: 'shotgun' },
  },
  captain: {
    name: 'The Captain of the Guard', tier: 4, role: 'heavy', hp: 90, speed: 15, chase: 15, range: 400, sight: 4,
    cd: 1.4, burst: 1, dmg: 1, shot: 'boss', w: 18, h: 32, boss: true, scale: 1.55, shield: 0.5,
    fight: { fan: [5, 7], lobs: [3, 3], lob: 'shell', minions: ['cop', 'riot'], cd: [1.5, 1.05] },
    // Fast and agile (Kris): sprints, dodges your shots with hops, leaps over
    // you to land behind; the riot shield only guards while he's planted.
    // Calls one helper now and then (rarer than other bosses). Numbers in
    // CAPTAIN / updateCaptain (game.js).
    agile: true,
    look: { big: true, skin: '#e0b088', skinDk: '#c99470', shirt: '#2a3a6a', shirtHi: '#3a4e8a', pants: '#1a2248', hat: 'helmet', hatColor: '#8d96a8', extra: 'shield', gun: 'shotgun' },
  },
  marshal: {
    name: 'The Lord Marshal', tier: 4, role: 'heavy', hp: 120, speed: 14, chase: 14, range: 400, sight: 4,
    cd: 1.35, burst: 1, dmg: 1, shot: 'boss', w: 20, h: 34, boss: true, scale: 1.6,
    fight: { fan: [7, 9], lobs: [3, 4], lob: 'shell', minions: ['riot', 'agent'], cd: [1.45, 0.95] },
    // Hit and run (Kris): drops from the ceiling on a rope, shoots (SMG or
    // assault rifle) or throws a grenade, climbs back up. After each retreat a
    // 1-in-3 chance he sneaks in from the side of the screen with a sniper
    // shot instead (1.5 hearts; he takes double damage then). Numbers in
    // MARSHAL / updateMarshal (game.js).
    rope: true,
    look: { big: true, skin: '#e0b088', skinDk: '#c99470', shirt: '#3a2a4a', shirtHi: '#54406a', pants: '#24182e', hat: 'peaked', hatColor: '#3a2a4a', extra: 'medals', gun: 'rifle' },
  },
  king: {
    name: 'The Human King', tier: 4, role: 'heavy', hp: 300, speed: 14, chase: 14, range: 400, sight: 4,
    cd: 1.3, burst: 1, dmg: 1, shot: 'boss', w: 20, h: 34, boss: true, scale: 1.6,
    fight: { minions: ['cop', 'agent'] },
    // Three styles taken from the other bosses (Kris): a war throne that rams,
    // then a shield and leaps, then rope ambushes. Numbers in KING / updateKing
    // (game.js).
    king: true,
    look: { big: true, skin: '#f0c8a0', skinDk: '#d0a880', shirt: '#7a1a2a', shirtHi: '#a02a3a', pants: '#3a1020', hat: 'crown', hatColor: '#ffd23f', extra: 'cape', gun: 'launcher' },
  },
};

// The boss waiting at the end of each phase (1-5).
export const PHASE_BOSS = ['groundskeeper', 'warden', 'captain', 'marshal', 'king'];

export const ENEMY_IDS = Object.keys(ENEMIES).filter((id) => !ENEMIES[id].boss && !ENEMIES[id].special);

// Which enemy stands in a guard spot. Level 1-2: low tier only. Mid tier
// joins from level 3, high tier from level 6, and both grow more common.
// Bruisers turn up from level 3 and Skirmishers from level 5: 12% of spots at
// first, up to 24%.
export function pickEnemy(level, r = Math.random) {
  if (level >= 3 && r() < Math.min(0.24, 0.06 + 0.02 * level)) return level >= 5 && r() < 0.5 ? 'skirmisher' : 'bruiser';
  const mid = Math.min(0.45, Math.max(0, (level - 2) * 0.12));
  const high = Math.min(0.4, Math.max(0, (level - 5) * 0.1));
  const x = r();
  const tier = x < high ? 3 : x < high + mid ? 2 : 1;
  const heavy = r() < 0.38;
  return ENEMY_IDS.find((id) => ENEMIES[id].tier === tier && (ENEMIES[id].role === 'heavy') === heavy);
}

// ---------------------------------------------------------------------------
// GUN-BATTLE DIFFICULTY: how hard the humans fight on each level.
// The game uses the last row whose `from` is at or below the current level
// (Dungeon 1-1 is level 1; each world-map stop adds 1, up to about 15).
// Edit the numbers to tune it. Nothing else needs changing.
//   fireRate  how often they shoot: 1 = normal, 2 = twice as often
//   burst     extra shots added to every burst (guards fire 1, cops 2...)
//   accuracy  0 to 1: how tight their aim is (1 = dead on)
//   sight     how far they spot you: 1 = normal
//   cover     0 to 1: chance a human who spots you drops a dirt block and fights from behind it
//   peek      seconds they stay ducked behind cover before popping up to shoot
//   blocks    how many cover blocks each human can place in a fight
// ---------------------------------------------------------------------------
export const DIFFICULTY = [
  { from: 1, fireRate: 1.0, burst: 0, accuracy: 0.6, sight: 1.0, cover: 0, peek: 1.4, blocks: 0 },
  { from: 2, fireRate: 1.1, burst: 0, accuracy: 0.65, sight: 1.05, cover: 0.2, peek: 1.3, blocks: 1 },
  { from: 4, fireRate: 1.25, burst: 0, accuracy: 0.72, sight: 1.1, cover: 0.4, peek: 1.1, blocks: 2 },
  { from: 7, fireRate: 1.45, burst: 1, accuracy: 0.8, sight: 1.2, cover: 0.6, peek: 0.9, blocks: 2 },
  { from: 10, fireRate: 1.65, burst: 1, accuracy: 0.88, sight: 1.3, cover: 0.75, peek: 0.8, blocks: 3 },
  { from: 13, fireRate: 1.85, burst: 2, accuracy: 0.94, sight: 1.4, cover: 0.85, peek: 0.7, blocks: 3 },
];

export function difficultyFor(level) {
  let row = DIFFICULTY[0];
  for (const r of DIFFICULTY) if (r.from <= level) row = r;
  return row;
}
