// Hand-made levels: the boss rooms and the practice room, plus the original
// puzzle rooms. Puzzles are now generated (src/puzzlegen.js); the old designs
// only step in if the generator ever came up empty. Each is drawn in ASCII and turned into the same shape of
// level object the generator makes, so the game can play it the same way.
//
//   # rock   B brick   d dirt   c clay   = platform   H ladder   X metal block
//   L lava (burns)   g gate   k gate key   q gate key buried in dirt   C chest (good loot)   W chest with a random gun   P start   E exit door
//   G enemy   T turret   K the boss   . air
// Entities stand in the tile they are drawn in (feet at its bottom).

import { T, CW, CH } from './levelgen.js';
import { generatePuzzle } from './puzzlegen.js';

const TILES = { '#': T.ROCK, B: T.BRICK, d: T.DIRT, q: T.DIRT, L: T.LAVA, c: T.CLAY, '=': T.PLAT, H: T.LADDER, X: T.BLOCK, g: T.GATE };

// Build the stairs: the exit sits on a shelf 8 tiles up. Dig the dirt,
// then place it as steps (right click).
const STEPS = [
  '################################',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#..............................#',
  '#......................C...E...#',
  '#......................#########',
  '#......................#########',
  '#......................#########',
  '#......................#########',
  '#......................#########',
  '#..dddddd..............#########',
  '#..dddddd..............#########',
  '#..dddddd....P.........#########',
  '################################',
  '################################',
];

// Bridge the gap: the key is buried in the dirt at the bottom of a pit too
// wide to jump (Kris: dig it out). Take that dirt, build a way across, then
// build up to the gate, which only fills two tiles high up the wall.
const BRIDGE = [
  '##########################################',
  '#.................................#......#',
  '#.................................#......#',
  '#.................................g......#',
  '#.................................g......#',
  '#.................................#......#',
  '#.................................#......#',
  '#.................................#......#',
  '#.................................#......#',
  '#.................................#......#',
  '#...P.............................#..C.E.#',
  '#############H..............##############',
  '#############H..............##############',
  '#############H..............##############',
  '#############H..............##############',
  '#############H........ddddd.##############',
  '#############H........ddqdd.##############',
  '##########################################',
];

// Key on a high shelf, gate down below: build up to the key, take the
// ladder down, open the gate.
const TOWER = [
  '##############################',
  '#............................#',
  '#............................#',
  '#.....k......................#',
  '#...#####....................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#..dddd......................#',
  '#..dddd.......P..............#',
  '#H############################',
  '#H.................#.........#',
  '#H.................#.........#',
  '#H.................#.........#',
  '#H.................g.........#',
  '#H.................g.........#',
  '#H.................g...C..E..#',
  '##############################',
];

// Phase 3 (Kris): the same tower, but the lower floor is a strip of lava.
// Build stepping stones across it (dig the tower back down for the dirt).
const TOWER_LAVA = [
  '##############################',
  '#............................#',
  '#............................#',
  '#.....k......................#',
  '#...#####....................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#..dddd......................#',
  '#..dddd.......P..............#',
  '#H############################',
  '#H.................#.........#',
  '#H.................#.........#',
  '#H.................#.........#',
  '#H.................g.........#',
  '#H.................g.........#',
  '#H.................g...C..E..#',
  '##########LLLLLLL#############',
];

// The boss room at the end of every phase. Platforms to dodge on; the boss holds the dais.
const THRONE = [
  '############################################',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#.............====........====.............#',
  '#..........................................#',
  '#....................K.....................#',
  '#.......====.....BBBBBBBBBB.....====.......#',
  '#................BBBBBBBBBB................#',
  '#..P.............BBBBBBBBBB................#',
  '############################################',
  '############################################',
];

// The Human King: open floor for his war throne to ram across, with two low
// ledges to hop onto.
const KING_ROOM = [
  '############################################',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#........====..................====........#',
  '#..........................................#',
  '#..P............................K..........#',
  '############################################',
  '############################################',
];

// The Market Warden (Kris): no platforms to camp on and no dais, just open
// floor for his truck to ram across.
const WARDEN_ROOM = [
  '############################################',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..........................................#',
  '#..P................................K......#',
  '############################################',
  '############################################',
];

// The original puzzle of each phase (now the fallback).
const PUZZLES = [
  { map: STEPS, name: 'Build the stairs', hint: 'The exit is on a high shelf. Dig the dirt, then right click to place it as steps.' },
  { map: BRIDGE, name: 'Bridge the gap', hint: 'The key is buried in the dirt down in the pit. Dig it out, then build a way across and up to the gate.' },
  { map: TOWER_LAVA, name: 'The high key', hint: 'The key sits on a high shelf. Build up to it, take the ladder down, and build a way over the lava to the gate.' },
  { map: BRIDGE, name: 'Bridge the gap, guarded', hint: 'The key is buried in the pit, the gate is high, and the guards are awake.', guards: [[8, 10], [30, 10], [17, 16]] },
  { map: TOWER, name: 'The high key, guarded', hint: 'Build up to the key and fight your way to the gate.', guards: [[22, 11], [10, 18], [25, 18]] },
];

function build(rows, level, extra = []) {
  const width = Math.max(...rows.map((r) => r.length)), height = rows.length;
  const tiles = new Uint8Array(width * height).fill(T.ROCK);
  const entities = [], gateCells = [];
  let start = { x: 1, y: 1 }, keyAt = null, exitAt = null;
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? '#';
      tiles[y * width + x] = TILES[ch] ?? T.AIR;
      if (ch === 'g') gateCells.push({ x, y, id: 0 });
      else if (ch === 'k' || ch === 'q') { entities.push({ type: 'key', x, y, id: 0 }); keyAt = { x, y }; }
      else if (ch === 'C') entities.push({ type: 'chest', x, y, tier: 2, cache: true });
      else if (ch === 'W') entities.push({ type: 'chest', x, y, tier: 2, gun: true }); // practice: a random gun
      else if (ch === 'P') { start = { x, y }; entities.push({ type: 'start', x, y }); }
      else if (ch === 'E') { entities.push({ type: 'exit', x, y }); exitAt = { x, y }; }
      else if (ch === 'G') entities.push({ type: 'guard', x, y });
      else if (ch === 'T') entities.push({ type: 'turret', x, y });
      else if (ch === 'K') entities.push({ type: 'boss', x, y });
    }
  });
  for (const [x, y] of extra) entities.push({ type: 'guard', x, y });
  const cols = Math.ceil(width / CW), rowsN = Math.ceil(height / CH);
  const cellOf = (p) => (p ? Math.floor(p.y / CH) * cols + Math.floor(p.x / CW) : -1);
  return {
    seed: 0, level, width, height, cols, rows: rowsN, tiles, entities, fixed: true,
    start, startCell: cellOf(start), exitCell: cellOf(exitAt), hostageCell: -1,
    gates: keyAt ? [{ id: 0, keyCell: cellOf(keyAt) }] : [], gateCells, passages: [], path: [],
  };
}

// A new puzzle for every seed; the game rolls a seed each time you walk in.
export function buildPuzzle(phase, level, seed = 1) {
  return generatePuzzle(seed, phase, level) || buildFixedPuzzle(phase, level);
}

export function buildFixedPuzzle(phase, level) {
  const pz = PUZZLES[Math.max(0, Math.min(4, phase - 1))];
  return { ...build(pz.map, level, pz.guards), puzzle: pz };
}

export function buildBossRoom(level, phase = 1) {
  return { ...build(phase === 2 ? WARDEN_ROOM : phase === 5 ? KING_ROOM : THRONE, level), boss: true };
}
export const buildThrone = buildBossRoom;

// Practice room (double-tap S on the animal picker): 2x2 rooms to try an
// animal out. Jump the ledges to the key (top right), dig through the dirt
// (bottom left), get past a guard and open the gate to the exit door.
// The chest on the first ledge always holds a random gun.
const PRACTICE = [
  '########################',
  '#..........#...........#',
  '#..........#...........#',
  '#..........#.......k...#',
  '#..........#....======.#',
  '#.....W................#',
  '#....===.......===.....#',
  '#......................#',
  '#....P.................#',
  '##H#####################',
  '#.H........#...........#',
  '#.H........#...........#',
  '#.H........#...........#',
  '#.H........#...........#',
  '#.H...dd...#...........#',
  '#.H...dd...g...........#',
  '#.H...dd...g...........#',
  '#.H...dd...g...........#',
  '#.H...dd.G.g.......E...#',
  '########################',
];

export function buildPractice() {
  return { ...build(PRACTICE, 1), practice: true };
}

export const ROOM_MAPS = { STEPS, BRIDGE, TOWER, THRONE, WARDEN_ROOM, KING_ROOM, PRACTICE };
