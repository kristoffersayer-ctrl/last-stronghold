// Playable animals. Every one of them can clear every level: the level solver
// (levelgen.js MOVE) assumes a jump of 3 tiles and gaps of 4, which the
// weakest stats here (jump 330, speed 95) comfortably beat.

export const ANIMALS = [
  {
    id: 'cat', name: 'Cat', speed: 110, jump: 330, luck: 0, skills: { attack: 6, defense: 4, agility: 8, engineering: 4, stealth: 8, arcana: 5 },
    rate: 1, dig: { dirt: 0.6 },
    ability: 'Double jump in mid-air.',
    guide: {
      style: 'Nimble scout. Hard to pin down, but fragile.',
      good: ['Double jump in mid-air: reach ledges others need to build to', 'Quick on its feet (high Agility)', 'Sneaky: guards spot it late, sneak attacks hit harder'],
      weak: ['Low Defense: gets hurt more easily', 'Slow digger, cannot break clay until Engineering 10'],
      tip: 'Jump over trouble and pick fights on your terms.',
    },
    look: { fur: '#f29a3a', dark: '#b8611c', belly: '#ffe0b8', ear: 'pointy', snout: 'short', tail: 'thin', stripes: true },
  },
  {
    // Kris's dog Maz, a brindle bullmastiff (Kris, 2027-01-02)
    id: 'dog', name: 'Maz', breed: 'Bullmastiff', speed: 100, jump: 330, luck: 0, skills: { attack: 7, defense: 7, agility: 5, engineering: 6, stealth: 5, arcana: 5 },
    rate: 1, dig: { dirt: 0.2, clay: 0.5 }, hookshot: true, // Maz starts with the hookshot (Kris)
    ability: 'Tough, best digger, breaks hard clay. Starts with a hookshot.',
    guide: {
      style: 'Brindle bullmastiff. Sturdy all-rounder that tunnels through anything.',
      good: ['Starts with a hookshot (click the mouse wheel)', 'Best digger: fastest through dirt', 'Breaks hard clay from the start', 'Tough: good Attack and Defense'],
      weak: ['Average speed and jump', 'Easy for guards to notice (low Stealth)'],
      tip: 'When the way is blocked, dig a new one.',
    },
    look: { fur: '#7a5434', dark: '#241a14', belly: '#8e6642', ear: 'rose', snout: 'mastiff', tail: 'taper', brindle: '#3a2618', wrinkles: '#4a3220', eye: '#8e4e1c', maskColor: '#17110e' },
  },
  {
    id: 'raccoon', name: 'Raccoon', speed: 100, jump: 330, luck: 2, skills: { attack: 5, defense: 5, agility: 6, engineering: 8, stealth: 6, arcana: 5 },
    rate: 1, dig: { dirt: 0.45 }, wallClimb: true,
    ability: 'Climbs walls. Scavenger: better loot, more scrap.',
    guide: {
      style: 'Clever scavenger that goes where others cannot.',
      good: ['Climbs walls: hold toward a wall and {up} to climb', 'Lucky: better loot drops and more scrap', 'Best Engineering: digs and opens chests well'],
      weak: ['Middle-of-the-road in a fight', 'Cannot break clay until Engineering 10'],
      tip: 'Climb, loot everything, and buy your way out of trouble.',
    },
    look: { fur: '#8e8f9a', dark: '#3c3d46', belly: '#d6d6dc', ear: 'round', snout: 'short', tail: 'ringed', mask: true },
  },
  {
    id: 'kangaroo', name: 'Kangaroo', speed: 95, jump: 400, luck: 0, skills: { attack: 7, defense: 7, agility: 8, engineering: 4, stealth: 4, arcana: 5 },
    rate: 1, dig: { dirt: 0.6 },
    ability: 'Huge jump.',
    guide: {
      style: 'Big-jumping bruiser.',
      good: ['Huge jump: clears ledges and gaps others cannot', 'Strong in a fight: good Attack and Defense', 'High Agility'],
      weak: ['Slowest runner', 'Loud: guards spot it early (lowest Stealth)', 'Slow digger, cannot break clay until Engineering 10'],
      tip: 'Go over the maze instead of through it.',
    },
    look: { fur: '#c47a45', dark: '#7d4524', belly: '#efc9a0', ear: 'tall', snout: 'long', tail: 'thick', bigFeet: true },
  },
  {
    id: 'fox', name: 'Fox', speed: 125, jump: 335, luck: 0, skills: { attack: 5, defense: 4, agility: 7, engineering: 6, stealth: 8, arcana: 5 },
    rate: 0.85, dig: { dirt: 0.3, clay: 0.75 },
    ability: 'Fast, rolls farther, digs well. Breaks clay.',
    guide: {
      style: 'Fast, sly gunslinger.',
      good: ['Fastest runner, and its roll goes farther', 'Shoots and reloads 15% faster', 'Digs well and breaks clay; very sneaky'],
      weak: ['Low Defense: gets hurt more easily', 'Low Attack to begin with'],
      tip: 'Keep moving, roll through fire and strike first.',
    },
    look: { fur: '#ff6a2a', dark: '#a8380f', belly: '#fff1e0', ear: 'bigpointy', snout: 'long', tail: 'bushy' },
  },
];

// Animals held hostage by the humans inside the stronghold.
export const HOSTAGES = [
  {
    id: 'badger', name: 'Old Brum', kind: 'Badger',
    look: { fur: '#6f7078', dark: '#26262c', belly: '#c9c9cf', ear: 'round', snout: 'long', tail: 'none', stripe: true },
    lines: [
      'They caught me in the first winter of the war. Fifty years I have heard their boots in these halls.',
      'The humans built this place to keep us out. Now it only keeps them in.',
      'Mind the exit door. It has a key, and the humans never hide a key where it is easy.',
    ],
  },
  {
    id: 'rabbit', name: 'Pip', kind: 'Rabbit',
    look: { fur: '#eae6f0', dark: '#a39fb0', belly: '#ffffff', ear: 'long', snout: 'short', tail: 'puff' },
    lines: [
      'You came! I counted every day on the wall. Three thousand and something.',
      'The guards talk about a machine in the keep. They say it will end the war.',
      'Some paths here go nowhere. The humans like it that way. Look for the one that does.',
    ],
  },
  {
    id: 'bear', name: 'Ursa', kind: 'Bear',
    look: { fur: '#7a5236', dark: '#43291a', belly: '#b88a63', ear: 'round', snout: 'muzzle', tail: 'none', big: true },
    lines: [
      'I led the northern packs before they chained me here. I will lead again.',
      'Scrap is the only coin that matters now. The humans melt it into bullets.',
      'The deeper you go, the darker it gets. They burn everything as they retreat.',
    ],
  },
];

// The trader who runs the shop stop on each phase's map.
export const SHOPKEEPER = {
  id: 'shopkeeper', name: 'Barty', kind: 'Beaver',
  look: { fur: '#8a5a32', dark: '#4a2a14', belly: '#c8a070', ear: 'round', snout: 'muzzle', tail: 'none' },
};
