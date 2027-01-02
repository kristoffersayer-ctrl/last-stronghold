// Puzzle rooms, built fresh every time you walk into one.
//
// A puzzle is a chain of 2-4 chambers ending in a small vault with the prize
// chest and the exit door. Every chamber is one obstacle that needs placed
// dirt (a high shelf, a gap, lava, a key out of reach...), drawn from STAGES
// with random sizes, mirrored when the route doubles back, and joined to the
// next by a doorway or a ladder up or down. The chambers are strung in a line
// through solid rock, so each one has to be solved in turn: one way through.
//
// Each chamber brings its own soil and a worked answer (`plan`: where dirt
// goes). checkPuzzle() plays that answer on the tile solver from levelgen.js
// and rejects any puzzle that could be unfair, so a room you get is always
// solvable by the weakest jumper, starting with an empty dirt pouch.
//
// No browser APIs here, so it can be tested with plain Node.

import { T, CW, CH, solve, reach, isSolid } from './levelgen.js';
import { makeRng } from './rng.js';

export const POUCH = 10; // no chamber's answer may need more dirt than one pouch
const SPARE = 3; // extra soil in every chamber

// ---- chambers ------------------------------------------------------------
// Local coordinates: x runs 0..w-1 from the way in to the way out, y is the row
// your feet are in (0 = the floor you come in on, negative = higher up). Row 1
// is that floor. Each maker returns:
//   w, top, out (feet row at the way out), set [[x, y, tile]], soil [[x, y]],
//   plan [[x, y]] in building order, key [x, y] (then the way out is gated),
//   guards (spots for a human in the later phases), name, hint

const fill = (x0, x1, y0, y1, t) => {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y, t]);
  return out;
};
const soilWidth = (need) => Math.ceil(Math.max(8, need + SPARE) / 2);
// Soil two deep: heaped on the floor, or a bed sunk into it.
const soilAt = (rng, x, wide, floor = 0, bed = rng.chance(0.5)) => fill(x, x + wide - 1, floor + (bed ? 1 : -1), floor + (bed ? 2 : 0), 0).map(([a, b]) => [a, b]);
// Two columns of dirt that get you up a wall `h` tiles high beside column x.
const columns = (x, side, h, floor = 0) => {
  const out = [];
  for (let i = 0; i < h - 6; i++) out.push([x + side, floor - i]);
  for (let i = 0; i < h - 3; i++) out.push([x, floor - i]);
  return out;
};

const STAGES = {
  // The way out is on a high shelf.
  ledge(rng, phase) {
    const h = phase === 1 ? rng.int(7, 8) : rng.int(8, 9);
    const wide = soilWidth(h * 2 - 9), x = rng.int(3, 4), run = x + wide + rng.int(5, 7), w = run + rng.int(4, 6);
    return {
      w, top: -h - 4, out: -h, set: fill(run, w - 1, -h + 1, 0, T.ROCK), soil: soilAt(rng, x, wide), plan: columns(run - 1, -1, h),
      guards: [[run - 3, 0], [w - 2, -h]],
      name: 'the high shelf', hint: 'The way on is up on a high shelf: dig dirt and place it as steps.',
    };
  },
  // Two shelves, one above the other, on opposite walls.
  climb(rng) {
    const d = 7, a = rng.int(4, 5), b = rng.int(4, 5), gap = 2, soil = 7, w = Math.max(a + gap + b, soil + 5);
    const inner = w - b - gap; // the left shelf ends here
    return {
      w, top: -2 * d - 4, out: -2 * d,
      set: [...fill(0, inner - 1, -d + 1, -d + 1, T.BRICK), ...fill(w - b, w - 1, -2 * d + 1, -2 * d + 1, T.BRICK)],
      soil: soilAt(rng, rng.int(2, 3), soil, 0, true),
      plan: [[w - b + 1, -1], [w - b, -3], [inner - 1, -d - 1], [inner - 1, -d - 3]],
      guards: [[w - 2, -2 * d]],
      name: 'the climb', hint: 'Two shelves, each too high to jump. Dirt stays where you put it, even in mid-air, so build your way up.',
    };
  },
  // A gap too wide to jump, with a ladder back out of the pit. Kris's version
  // (phase 2) buries the key in the dirt at the bottom and sets the gate high.
  gap(rng, phase, { key = rng.chance(0.5), high = false } = {}) {
    const g = rng.int(12, 15), depth = rng.int(5, 6), rise = high ? rng.int(6, 7) : 0, up = high ? 0 : rng.pick([0, 0, 1, 2]);
    const plan = [];
    const inPit = key || rng.chance(0.4);
    const wide = soilWidth(4 + (high ? rise * 2 - 9 : 0));
    const a = inPit ? rng.int(5, 7) : 3 + wide + rng.int(2, 3);
    for (let x = a + 3; x < a + g; x += 3) { plan.push([x, 1]); if (a + g - x <= 3) break; }
    const b = high ? rng.int(5, 7) : rng.int(4, 6), w = a + g + b;
    if (high) plan.push(...columns(w - 1, -1, rise));
    const sx = a + rng.int(3, g - wide - 1);
    const soil = inPit ? soilAt(rng, sx, wide, depth, false) : soilAt(rng, 3, wide);
    return {
      w, top: -Math.max(5, rise + 4), out: -rise - up,
      set: [...fill(a, a + g - 1, 1, depth, T.AIR), ...fill(a, a, 1, depth, T.LADDER), ...fill(a + g, w - 1, 1 - up, 0, T.ROCK)],
      soil, plan, key: key ? [sx + rng.int(1, wide - 2), depth] : null, buried: key,
      guards: [[a + g + 2, -up], [inPit ? a + 2 : a + 4, inPit ? depth : depth]],
      name: key ? 'the buried key' : 'the wide gap',
      hint: (key ? 'The gate key is buried in the dirt down in the pit. Dig it out, then place dirt to cross the gap' : inPit ? 'The dirt is down in the pit. Dig it up, climb back out and place it to cross the gap' : 'The gap is too wide to jump. Place dirt to cross it') + (high ? ' and to build up to the gate.' : '.'),
    };
  },
  // A bridge with pieces missing.
  bridge(rng) {
    const n = rng.int(5, 6), a = 3 + 4 + rng.int(3, 4), depth = rng.int(5, 6), g = n * 3 + rng.int(1, 3);
    const spots = Array.from({ length: n }, (_, i) => [a + 3 + i * 3, 1]);
    const gone = new Set();
    while (gone.size < rng.int(2, 3)) gone.add(rng.int(0, n - 1));
    const w = a + g + rng.int(4, 6);
    return {
      w, top: -rng.int(5, 7), out: 0,
      set: [...fill(a, a + g - 1, 1, depth, T.AIR), ...fill(a, a, 1, depth, T.LADDER), ...spots.filter((_, i) => !gone.has(i)).map(([x, y]) => [x, y, T.BRICK])],
      soil: soilAt(rng, 3, 4), plan: spots.filter((_, i) => gone.has(i)),
      guards: [[a + g + 2, 0], [a + 5, depth]],
      name: 'the broken bridge', hint: 'The old bridge has lost some stones. Fill the holes with dirt to get across.',
    };
  },
  // A strip of lava, sometimes with a few old stones left in it (phase 3 on).
  lava(rng) {
    const wide = 4, a = 3 + wide + rng.int(3, 4), g = rng.int(8, 13), w = a + g + rng.int(4, 6);
    const spots = [];
    for (let x = a + 2; ; x += 3) { spots.push([x, 0]); if (a + g - x <= 3) break; }
    const old = spots.length > 3 && rng.chance(0.6) ? rng.int(1, spots.length - 2) : -1;
    return {
      w, top: -rng.int(5, 7), out: 0, lava: true,
      set: [...fill(a, a + g - 1, 1, 1, T.LAVA), ...spots.filter((_, i) => i === old).map(([x, y]) => [x, y, T.BRICK])],
      soil: soilAt(rng, 3, wide), plan: spots.filter((_, i) => i !== old), guards: [],
      name: 'the lava', hint: 'Lava! Place dirt on it as stepping stones and hop across.',
    };
  },
  // The gate key sits on a floating shelf.
  highkey(rng, phase) {
    const h = phase === 1 ? 8 : rng.int(8, 9), wide = soilWidth(h * 2 - 9), len = rng.int(3, 5);
    const x = rng.int(3, 4), s = x + wide + rng.int(5, 6), w = s + len + rng.int(3, 4);
    const flip = rng.chance(0.5), fx = (v) => (flip ? w - 1 - v : v);
    return {
      w, top: -h - 4, out: 0,
      set: fill(s, s + len - 1, -h + 1, -h + 1, T.BRICK).map(([a, b, t]) => [fx(a), b, t]),
      soil: soilAt(rng, x, wide).map(([a, b]) => [fx(a), b]), plan: columns(s - 1, -1, h).map(([a, b]) => [fx(a), b]),
      key: [fx(s + 1), -h], guards: [[fx(s + 1), 0]],
      name: 'the high key', hint: 'The gate key is up on a high shelf. Build up to it with dirt, then open the gate.',
    };
  },
  // A dry well: the key is at the bottom and there is no ladder.
  well(rng) {
    const depth = rng.int(7, 8), need = depth * 2 - 9, wide = soilWidth(need), a = rng.int(4, 6), g = wide + rng.int(5, 6), w = a + g + rng.int(4, 6);
    return {
      w, top: -5, out: 0, set: fill(a, a + g - 1, 1, depth, T.AIR),
      soil: soilAt(rng, a + 1, wide, depth, false), plan: columns(a + g - 1, -1, depth, depth),
      key: [a + 2 + rng.int(0, wide - 3), depth], buried: true, guards: [[w - 3, 0]],
      name: 'the dry well', hint: 'The gate key is buried at the bottom of the well and there is no ladder. Dig it out and build your way up the far side.',
    };
  },
};

const ALL = ['ledge', 'climb', 'gap', 'bridge', 'highkey', 'well'];
// What each phase can ask for. `must` is always one of the chambers.
const RECIPES = [
  { n: [2, 2], pool: ['ledge', 'climb', 'gap', 'bridge', 'highkey'] },
  { n: [2, 3], pool: ALL, must: ['gap', { key: true, high: true }] }, // the Market's buried key and high gate (Kris)
  { n: [3, 3], pool: ALL, must: ['lava'] }, // the Courtyard's lava (Kris)
  { n: [3, 3], pool: [...ALL, 'lava'], guards: true },
  { n: [3, 4], pool: [...ALL, 'lava'], guards: true },
];

// ---- putting the chambers together ----------------------------------------

function assemble(seed, phase, level) {
  const rng = makeRng(seed);
  const rec = RECIPES[Math.max(0, Math.min(4, phase - 1))];
  const pool = rec.pool.filter((k) => k !== rec.must?.[0]);
  const kinds = [];
  for (let n = rng.int(...rec.n) - (rec.must ? 1 : 0); n > 0; n--) kinds.push([pool.splice(rng.int(0, pool.length - 1), 1)[0]]);
  if (rec.must) kinds.splice(rng.int(0, kinds.length), 0, rec.must);

  const cells = new Map(); // "x,y" -> tile; anything not set is rock
  const boxes = []; // the open space of every chamber and shaft
  const put = (x, y, t) => cells.set(`${x},${y}`, t);
  const open = (x0, x1, y0, y1) => fill(Math.min(x0, x1), Math.max(x0, x1), y0, y1, T.AIR).forEach((c) => put(...c));
  // at least one tile of rock has to stay between any two open spaces
  const fits = (b) => boxes.every((o) => b.x1 + 1 < o.x0 || b.x0 - 1 > o.x1 || b.y1 + 1 < o.y0 || b.y0 - 1 > o.y1);
  const boxOf = (s, x, y, dir) => {
    const far = x + dir * (s.w - 1), low = Math.max(0, ...s.set.map((c) => c[1]), ...s.soil.map((c) => c[1]));
    return { x0: Math.min(x, far), x1: Math.max(x, far), y0: y + s.top, y1: y + low };
  };

  const entities = [], gateCells = [], stages = [];
  let x = 0, y = 0, dir = rng.chance(0.5) ? 1 : -1, gate = null;
  const last = kinds.length;
  for (let i = 0; i <= last; i++) {
    const vault = i === last;
    const s = vault ? { w: rng.int(8, 10), top: -rng.int(4, 6), out: 0, set: [], soil: [], plan: [], guards: [[4, 0]] } : STAGES[kinds[i][0]](rng, phase, kinds[i][1]);
    if (i) {
      // from the last chamber's way out (wall column x) into this one
      const turns = [];
      for (const v of [1, -1]) for (let d = 6; d <= 34; d++) {
        const hall = { x0: Math.min(x + dir, x + dir * 3), x1: Math.max(x + dir, x + dir * 3), y0: y - 2 + (v < 0 ? -d : 0), y1: y + (v > 0 ? d : 0) };
        const ny = y + v * d;
        if (fits(hall) && fits(boxOf(s, x - dir, ny, -dir))) { turns.push({ v, d, hall, ny }); break; }
      }
      const straight = fits(boxOf(s, x + dir, y, dir));
      const turn = turns.length && (!straight || rng.chance(0.5)) ? rng.pick(turns) : null;
      if (!straight && !turn) return null;
      fill(x, x, y - 2, y, 0).forEach(([a, b]) => { put(a, b, gate === null ? T.AIR : T.GATE); if (gate !== null) gateCells.push({ x: a, y: b, id: gate }); });
      if (turn) {
        const { v, ny, hall } = turn, hi = v > 0 ? y : ny, lo = v > 0 ? ny : y;
        open(hall.x0, hall.x1, y - 2, y);
        open(hall.x0, hall.x1, ny - 2, ny);
        for (let r = hi + 1; r <= lo; r++) put(x + dir * 2, r, T.LADDER);
        boxes.push(hall);
        open(x, x, ny - 2, ny);
        y = ny;
        dir = -dir;
      }
      x += dir;
    }
    const at = ([a, b]) => ({ x: x + dir * a, y: y + b });
    const box = boxOf(s, x, y, dir);
    boxes.push(box);
    open(x, x + dir * (s.w - 1), y + s.top, y);
    for (const c of s.set) { const p = at(c); put(p.x, p.y, c[2]); }
    for (const c of s.soil) { const p = at(c); put(p.x, p.y, T.DIRT); }
    if (!i) entities.push({ type: 'start', ...at([1, 0]) });
    gate = null;
    if (s.key) { gate = i; entities.push({ type: 'key', ...at(s.key), id: i }); }
    if (vault) entities.push({ type: 'chest', ...at([s.w - 5, 0]), tier: 2, cache: true }, { type: 'exit', ...at([s.w - 3, 0]) });
    else stages.push({ kind: kinds[i][0], name: s.name, hint: s.hint, box, soil: s.soil.map(at), plan: s.plan.map(at), need: s.plan.length, key: s.key ? i : null });
    if (rec.guards && i && s.guards.length) entities.push({ type: 'guard', ...at(rng.pick(s.guards)) });
    x += dir * s.w;
    y += s.out;
  }

  // crop to the chambers, with a border of rock (and never smaller than the screen)
  let x0 = Math.min(...boxes.map((b) => b.x0)) - 2, x1 = Math.max(...boxes.map((b) => b.x1)) + 2;
  let y0 = Math.min(...boxes.map((b) => b.y0)) - 2, y1 = Math.max(...boxes.map((b) => b.y1)) + 2;
  while (x1 - x0 + 1 < 46) { x0--; x1++; }
  while (y1 - y0 + 1 < 16) { y0--; y1++; }
  const width = x1 - x0 + 1, height = y1 - y0 + 1, tiles = new Uint8Array(width * height).fill(T.ROCK);
  for (const [k, t] of cells) { const [a, b] = k.split(',').map(Number); tiles[(b - y0) * width + a - x0] = t; }
  const shift = (p) => { p.x -= x0; p.y -= y0; };
  entities.forEach(shift);
  gateCells.forEach(shift);
  for (const s of stages) {
    s.soil.forEach(shift);
    s.plan.forEach(shift);
    s.box = { x0: s.box.x0 - x0, x1: s.box.x1 - x0, y0: s.box.y0 - y0, y1: s.box.y1 - y0 };
  }
  const cols = Math.ceil(width / CW), rows = Math.ceil(height / CH);
  const cellOf = (p) => Math.floor(p.y / CH) * cols + Math.floor(p.x / CW);
  const find = (type) => entities.find((e) => e.type === type), start = find('start');
  const names = stages.map((s) => s.name);
  const name = (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]).replace(/^t/, 'T');
  return {
    seed, level, width, height, cols, rows, tiles, entities, fixed: true,
    start: { x: start.x, y: start.y }, startCell: cellOf(start), exitCell: cellOf(find('exit')), hostageCell: -1,
    gates: entities.filter((e) => e.type === 'key').map((k) => ({ id: k.id, keyCell: cellOf(k) })), gateCells, passages: [], path: [],
    stages, puzzle: { name, hint: stages.map((s, i) => `${i + 1}. ${s.hint}`).join(' ') },
  };
}

// ---- proof ----------------------------------------------------------------

const idx = (l, p) => p.y * l.width + p.x;
const near4 = (l, p) => [idx(l, p), idx(l, p) - 1, idx(l, p) + 1, idx(l, p) - l.width, idx(l, p) + l.width];
// the level with some of its soil dug out
const dug = (l, stages) => {
  const c = { ...l, tiles: l.tiles.slice() };
  for (const s of stages) for (const p of s.soil) c.tiles[idx(l, p)] = T.AIR;
  return c;
};
// Somewhere to stand, among the tiles in r, from which a block can be placed at p
// (right click: within 4 tiles; kept to 3.5 here).
export function placeSpot(l, r, p) {
  let best = null;
  for (let y = Math.max(1, p.y - 4); y <= Math.min(l.height - 1, p.y + 4); y++)
    for (let x = Math.max(0, p.x - 4); x <= Math.min(l.width - 1, p.x + 4); x++) {
      const d = Math.hypot(x - p.x, y - p.y - 0.2);
      if (x === p.x && (y === p.y || y - 1 === p.y)) continue; // you'd be standing in it
      if (d <= 3.5 && r.has(y * l.width + x) && (!best || d < best.d)) best = { x, y, d };
    }
  return best;
}

// Returns what is wrong with a puzzle, or null if it is fair. `thorough` adds
// the slow check that no spot you can get into leaves you stranded.
export function checkPuzzle(l, { thorough = false } = {}) {
  const exit = l.entities.find((e) => e.type === 'exit'), chest = l.entities.find((e) => e.type === 'chest');
  const all = l.stages.flatMap((s) => s.plan.map((p) => idx(l, p)));
  const bare = dug(l, l.stages); // the worst case: every bit of soil already gone
  for (const v of [l, bare]) {
    const won = solve(v, all);
    if (!won.ok) return 'the answer does not reach the exit';
    if (!won.reach.has(idx(l, chest))) return 'chest out of reach';
    for (const s of l.stages) {
      const own = new Set(s.plan.map((p) => idx(l, p)));
      if (solve(v, all.filter((k) => !own.has(k))).ok) return `${s.name} can be skipped`;
    }
  }
  const done = [];
  for (let i = 0; i < l.stages.length; i++) {
    const s = l.stages[i];
    if (s.need < 1 || s.need > POUCH) return `${s.name} needs ${s.need} dirt`;
    if (s.soil.length < s.need + 2) return `${s.name} is short of dirt`;
    for (const p of s.plan) if (l.tiles[idx(l, p)] !== T.AIR) return `${s.name}: no room for a block`;
    // the soil can be reached before anything is built here...
    const before = solve(dug(l, l.stages.slice(0, i)), [...done]).reach;
    if (!s.soil.every((p) => near4(l, p).some((k) => before.has(k)))) return `${s.name}: soil out of reach`;
    // ...and then each block in turn can be placed from somewhere you can stand
    const now = dug(l, l.stages.slice(0, i + 1));
    for (const p of s.plan) {
      if (!placeSpot(l, solve(now, [...done]).reach, p)) return `${s.name}: nowhere to place a block from`;
      done.push(idx(l, p));
    }
    if (!thorough) continue;
    // however you wander, you can get back to this chamber's soil (or on ahead)
    const prior = done.slice(0, done.length - s.need);
    for (const v of [l, now]) {
      const r = solve(v, prior), goal = new Set(s.soil.flatMap((p) => near4(l, p)));
      for (const t of l.stages.slice(i + 1)) for (const p of t.soil) goal.add(idx(l, p));
      for (let k = 0; k < l.tiles.length; k++) {
        if (!r.reach.has(k)) continue;
        const back = reach({ ...v, start: { x: k % l.width, y: Math.floor(k / l.width) } }, r.open, prior);
        if (![...goal].some((g) => back.has(g))) return `${s.name}: stranded at ${k % l.width},${Math.floor(k / l.width)}`;
      }
    }
  }
  for (const e of l.entities) {
    if (e.type !== 'guard') continue;
    if (isSolid(l.tiles[idx(l, e)]) || isSolid(l.tiles[idx(l, e) - l.width]) || !isSolid(l.tiles[idx(l, e) + l.width])) return 'guard in a wall';
    if (Math.hypot(e.x - l.start.x, e.y - l.start.y) < 8) return 'guard too close to the start';
  }
  return exit ? null : 'no exit';
}

// A fresh puzzle for this seed. The same seed always gives the same puzzle.
export function generatePuzzle(seed, phase, level) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const l = assemble((seed + attempt * 7919) >>> 0, phase, level);
    if (l && !checkPuzzle(l)) {
      l.attempts = attempt + 1;
      return l;
    }
  }
  return null; // has never happened (tests/puzzlegen.test.js); rooms.js then uses a hand-made room
}

// ---- while you play ---------------------------------------------------------

// Dirt can be lost for good (shot to bits, blown up, left out of reach). If the
// chamber around tile (tx, ty) no longer has enough within reach, counting your
// pouch, returns the soil tiles that should grow back.
export function lostSoil(l, grid, tx, ty, pouch, openGates, blocked = () => false) {
  const s = l.stages?.find(({ box: b }) => tx >= b.x0 && tx <= b.x1 && ty >= b.y0 && ty <= b.y1);
  if (!s || pouch >= s.need) return [];
  const view = { ...l, tiles: grid, start: { x: tx, y: ty } };
  const r = reach(view, openGates);
  let have = pouch;
  const { x0, x1, y0, y1 } = s.box;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (grid[y * l.width + x] === T.DIRT && near4(l, { x, y }).some((k) => r.has(k))) have++;
  const out = [];
  // lowest first, so new soil never hangs in the air
  for (const p of [...s.soil].sort((a, b) => b.y - a.y)) {
    if (have + out.length >= s.need) break;
    const k = idx(l, p);
    if (grid[k] !== T.AIR || blocked(p.x, p.y) || !near4(l, p).some((n) => r.has(n))) continue;
    if (!isSolid(grid[k + l.width]) && !out.some((o) => o.x === p.x && o.y === p.y + 1)) continue;
    out.push(p);
  }
  return out;
}
