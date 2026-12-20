// Level generator for Last Stronghold.
//
// A level is a grid of characters, 17 rows tall, built left to right out of
// segments. Most segments are random; two rooms are hand-made and always the
// same (the hostage cell block and the gatehouse at the end).
//
// "One possible solution": every level contains forks where the route splits
// into an upper and a lower corridor. Only one corridor leads on; the other is
// a dead end (sometimes holding the key that opens a locked gate on the right
// corridor). A movement solver checks that the exit is reachable, and that it
// becomes unreachable if the correct corridor of any fork is blocked or a key
// is missing. Levels that fail the check are regenerated.
//
// This file has no Phaser dependency so it can be tested with plain Node.
//
// Tiles:     .  empty     #  ground     =  platform     X  stronghold wall
//            L  locked gate              B  metal block / crate
// Entities:  P  player start   E  exit door   G  guard   T  turret
//            C  chest          K  key         H  hostage F  checkpoint flag

import { makeRng } from './rng.js';

export const H = 17;
export const TILE = 16;
const SOLID_CHARS = new Set(['#', '=', 'X', 'L', 'B']);
const ENTITY_CHARS = new Set(['P', 'E', 'G', 'T', 'C', 'K', 'H', 'F']);

// Movement limits used by the solver. They are deliberately a little more
// conservative than the real physics of the weakest animal (see animals.js),
// so anything the solver can do, every animal can do.
export const MOVE = { maxClimb: 3, maxJumpLevel: 4, maxJumpUp2: 4, maxJumpUp3: 3, maxJumpDown: 5 };

// Hand-made rooms. Ground surface is row 14 in both.
export const HOSTAGE_ROOM = [
  '........................',
  '........................',
  '........................',
  '..XXXXXXXXXXXXXXXXXXXX..',
  '..X..................X..',
  '..X..................X..',
  '..X..................X..',
  '..X..................X..',
  '..X..................X..',
  '..X.............C....X..',
  '..X...........=====..X..',
  '........................',
  '............BB..........',
  '....F..H....BB.....G....',
  '########################',
  '########################',
  '########################',
];

export const GATEHOUSE = [
  '................',
  '................',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '.............XXX',
  '....BB..G..E.XXX',
  '################',
  '################',
  '################',
];

class Builder {
  constructor(rng, level) {
    this.rng = rng;
    this.level = level;
    this.w = 900;
    this.grid = Array.from({ length: H }, () => Array(this.w).fill('.'));
    this.x = 0;
    this.g = 14; // current ground surface row
    this.forks = [];
    this.gateCells = new Map(); // "x,y" -> fork id
    this.keyIds = new Map(); // "x,y" -> fork id
  }
  set(x, y, c) {
    if (x >= 0 && x < this.w && y >= 0 && y < H) this.grid[y][x] = c;
  }
  col(x, top) {
    for (let y = top; y < H; y++) this.set(x, y, '#');
  }
  flat(n = this.rng.int(4, 7), opts = { enemy: this.rng.chance(0.4) }) {
    const x0 = this.x;
    for (let i = 0; i < n; i++) this.col(x0 + i, this.g);
    const used = new Set();
    if (opts.enemy && n >= 5) {
      const gx = x0 + this.rng.int(2, n - 2);
      this.set(gx, this.g - 1, 'G');
      used.add(gx);
    }
    if (opts.chest && n >= 3) {
      const cx = x0 + this.rng.int(1, n - 2);
      if (!used.has(cx)) this.set(cx, this.g - 1, 'C');
    }
    this.x += n;
  }
  spacer() {
    this.flat(this.rng.int(3, 5), {
      enemy: this.rng.chance(0.3 + 0.05 * this.level),
      chest: this.rng.chance(0.08),
    });
  }
  pit() {
    this.x += this.rng.int(2, 3);
    this.flat(this.rng.int(3, 4));
  }
  steps() {
    const dir = this.g >= 13 ? -1 : this.g <= 10 ? 1 : this.rng.pick([-1, 1]);
    const count = this.rng.int(2, 3);
    for (let i = 0; i < count; i++) {
      this.g = Math.max(10, Math.min(14, this.g + dir * this.rng.int(1, 2)));
      this.flat(this.rng.int(2, 3));
    }
    this.flat(2);
  }
  platforms() {
    const k = this.rng.int(2, 3);
    let prev = this.g;
    for (let i = 0; i < k; i++) {
      this.x += this.rng.int(2, 3);
      const top = Math.max(this.g - 2, Math.min(this.g + 1, prev + this.rng.int(-1, 1)));
      for (let j = 0; j < 3; j++) this.set(this.x + j, top, '=');
      this.x += 3;
      prev = top;
    }
    this.x += 2;
    this.flat(3);
  }
  turret() {
    this.flat(3);
    const x = this.x;
    this.col(x, this.g);
    this.col(x + 1, this.g);
    for (const dx of [0, 1]) for (const dy of [1, 2]) this.set(x + dx, this.g - dy, 'B');
    this.set(x, this.g - 3, 'T');
    this.x += 2;
    this.flat(4);
  }
  fork(kind) {
    const id = this.forks.length;
    const s = this.x;
    const L = this.rng.int(16, 20);
    const e = s + L - 1;
    const g = this.g;
    const d = g - 5; // divider row between the corridors
    for (let c = s; c <= e; c++) this.col(c, g);
    this.set(s + 1, g - 3, '=');
    this.set(s + 2, g - 3, '=');
    for (let c = s + 4; c <= e - 1; c++) this.set(c, d, 'X');
    const upperCorrect = this.rng.chance(0.5);
    if (upperCorrect) for (let y = d; y <= g - 1; y++) this.set(e, y, 'X');
    else for (let y = 0; y <= d - 1; y++) this.set(e, y, 'X');

    // Something waits at the dead end: the key, or a consolation chest.
    const deadFeet = upperCorrect ? g - 1 : d - 1;
    const fork = { id, kind, upperCorrect, x0: s, x1: e, divider: d, ground: g, block: [] };
    if (kind === 'key') {
      this.set(e - 2, deadFeet, 'K');
      this.keyIds.set(`${e - 2},${deadFeet}`, id);
      const gx = e - 4;
      const [y0, y1] = upperCorrect ? [0, d - 1] : [d + 1, g - 1];
      fork.gate = { x: gx, y0, y1 };
      for (let y = y0; y <= y1; y++) {
        this.set(gx, y, 'L');
        this.gateCells.set(`${gx},${y}`, id);
      }
    } else if (this.rng.chance(0.75)) {
      this.set(e - 2, deadFeet, 'C');
    }
    if (this.rng.chance(0.5 + 0.05 * this.level)) this.set(s + 8, g - 1, 'G');

    // Cells that cut off the correct corridor (used by the uniqueness check).
    const [b0, b1] = upperCorrect ? [0, d - 1] : [d + 1, g - 1];
    for (let y = b0; y <= b1; y++) fork.block.push([e - 1, y]);
    this.forks.push(fork);
    this.x = e + 1;
    this.flat(this.rng.int(3, 4));
  }
  rampTo(target) {
    while (this.g !== target) {
      const step = Math.min(2, Math.abs(target - this.g)) * Math.sign(target - this.g);
      this.g += step;
      this.flat(2);
    }
    this.flat(3);
  }
  stamp(room) {
    for (let y = 0; y < H; y++)
      for (let i = 0; i < room[y].length; i++) if (room[y][i] !== '.') this.set(this.x + i, y, room[y][i]);
    const x0 = this.x;
    this.x += room[0].length;
    this.g = 14;
    return x0;
  }
}

function segmentPlan(rng, level) {
  const n = Math.min(6 + level * 2, 18);
  const forkCount = Math.min(1 + Math.floor((level - 1) / 2), 3);
  const keyForks = level >= 4 ? Math.min(2, forkCount) : level >= 2 ? 1 : 0;
  const weights =
    level === 1
      ? { flat: 4, pit: 3, steps: 3, platforms: 1, turret: 0 }
      : { flat: 3, pit: 3, steps: 3, platforms: 2 + Math.min(level, 4), turret: 1 + Math.min(level, 3) };
  const names = Object.keys(weights);
  const plan = [];
  for (let i = 0; i < n; i++) plan.push(names[rng.weighted(names.map((k) => weights[k]))]);
  // Spread the forks out over the level (not first, not directly back to back).
  const slots = [];
  for (let f = 0; f < forkCount; f++) slots.push(1 + Math.floor(((f + 0.5) * (n - 1)) / forkCount));
  slots.forEach((slot, f) => (plan[slot] = f < keyForks ? 'fork-key' : 'fork'));
  return plan;
}

export function build(seed, level) {
  const rng = makeRng(seed);
  const b = new Builder(rng, level);
  b.flat(7);
  b.set(2, b.g - 1, 'P');
  const plan = segmentPlan(rng, level);
  const hostageAt = Math.floor(plan.length / 2);
  let hostageX = 0;
  plan.forEach((seg, i) => {
    if (i === hostageAt) {
      b.rampTo(14);
      hostageX = b.stamp(HOSTAGE_ROOM);
      b.flat(3);
    }
    if (seg === 'fork') b.fork('choice');
    else if (seg === 'fork-key') b.fork('key');
    else b[seg]();
    b.spacer();
  });
  b.rampTo(14);
  b.flat(3);
  const gateX = b.stamp(GATEHOUSE);
  const width = b.x;

  const tiles = [];
  const entities = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < width; x++) {
      const c = b.grid[y][x];
      if (c === 'G' && x < 18) row += '.'; // keep the start area safe
      else if (ENTITY_CHARS.has(c)) {
        const ent = { type: c, x, y };
        if (c === 'K') ent.id = b.keyIds.get(`${x},${y}`);
        entities.push(ent);
        row += '.';
      } else row += c;
    }
    tiles.push(row);
  }
  const gates = b.forks.filter((f) => f.gate).map((f) => ({ id: f.id, ...f.gate }));
  return {
    seed,
    level,
    width,
    height: H,
    tiles,
    entities,
    gates,
    forks: b.forks,
    rooms: { hostage: hostageX, gatehouse: gateX },
    gateCells: b.gateCells,
  };
}

// ---------------------------------------------------------------- solver ----

function makeSolid(lvl, open, extra) {
  const { tiles, width, gateCells } = lvl;
  return (x, y) => {
    if (y < 0 || x < 0 || x >= width) return true;
    if (y >= H) return false;
    if (extra && extra.has(`${x},${y}`)) return true;
    const c = tiles[y][x];
    if (c === 'L') return !open.has(gateCells.get(`${x},${y}`));
    return SOLID_CHARS.has(c);
  };
}

// Breadth-first search over "standing cells" (x, feet row). The player is
// treated as 2 tiles tall. Returns the set of reachable "x,y" keys.
export function reach(lvl, open = new Set(), extra = null) {
  const solid = makeSolid(lvl, open, extra);
  const clear = (x, y0, y1) => {
    for (let y = y0; y <= y1; y++) if (solid(x, y)) return false;
    return true;
  };
  const stand = (x, r) => r + 1 < H && !solid(x, r) && !solid(x, r - 1) && solid(x, r + 1);
  const start = lvl.entities.find((e) => e.type === 'P');
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [[start.x, start.y]];
  while (queue.length) {
    const [x, r] = queue.shift();
    for (let dx = -MOVE.maxJumpDown; dx <= MOVE.maxJumpDown; dx++) {
      if (dx === 0) continue;
      const x2 = x + dx;
      const adx = Math.abs(dx);
      const step = Math.sign(dx);
      for (let r2 = r - MOVE.maxClimb; r2 < H - 1; r2++) {
        if (!stand(x2, r2)) continue;
        const key = `${x2},${r2}`;
        if (seen.has(key)) continue;
        const up = r - r2;
        let ok = false;
        if (adx === 1 && up <= 0) {
          // walk, or walk off a ledge and fall
          ok = clear(x2, r - 1, r2);
        } else {
          const limit = up <= 0 ? (up <= -2 ? MOVE.maxJumpDown : MOVE.maxJumpLevel)
            : up === 3 ? MOVE.maxJumpUp3 : MOVE.maxJumpUp2;
          if (adx > limit) continue;
          const top = Math.min(r, r2);
          ok = clear(x, top - 2, r) && clear(x2, top - 2, r2);
          for (let c = x + step; ok && c !== x2; c += step) ok = clear(c, top - 2, top);
        }
        if (ok) {
          seen.add(key);
          queue.push([x2, r2]);
        }
      }
    }
  }
  return seen;
}

// Plays the level the way a player would: explore, pick up any reachable keys,
// open their gates, repeat. Returns whether the exit can be reached.
export function solve(lvl, extra = null, skipKey = null) {
  const open = new Set();
  const exit = lvl.entities.find((e) => e.type === 'E');
  for (;;) {
    const r = reach(lvl, open, extra);
    if (r.has(`${exit.x},${exit.y}`)) return { ok: true, reach: r, open };
    let progressed = false;
    for (const k of lvl.entities.filter((e) => e.type === 'K')) {
      if (k.id === skipKey || open.has(k.id)) continue;
      if (r.has(`${k.x},${k.y}`)) {
        open.add(k.id);
        progressed = true;
      }
    }
    if (!progressed) return { ok: false, reach: r, open };
  }
}

export function validate(lvl) {
  const res = solve(lvl);
  if (!res.ok) return 'exit unreachable';
  const hostage = lvl.entities.find((e) => e.type === 'H');
  if (!res.reach.has(`${hostage.x},${hostage.y}`)) return 'hostage unreachable';
  for (const f of lvl.forks) {
    const blocked = new Set(f.block.map(([x, y]) => `${x},${y}`));
    if (solve(lvl, blocked).ok) return `fork ${f.id} has a second route`;
    if (f.kind === 'key' && solve(lvl, null, f.id).ok) return `fork ${f.id} gate can be bypassed`;
  }
  return null;
}

export function generateLevel(seed, level) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const lvl = build((seed + attempt * 7919) >>> 0, level);
    const problem = validate(lvl);
    if (!problem) {
      lvl.attempts = attempt + 1;
      return lvl;
    }
  }
  throw new Error(`Could not generate a valid level for seed ${seed}`);
}
