// Free-roam level generator for Last Stronghold.
//
// A level is a 2D fortress carved out of solid rock. It is laid out as a grid
// of rooms ("cells", 12x10 tiles each). Rooms are joined by passages that form
// a spanning tree (a "perfect maze"), so there is exactly one route between
// any two rooms. Rock can't be dug, so the route from the start (0,0) to the
// exit is the level's one and only solution, wherever the exit ends up.
//
// Passages can be open, plugged with dirt (dig through) or vertical shafts
// with ladders (climb). The exit door is locked and its key sits in a side
// branch. Some rooms are blank (solid), a few of them secret. Side rooms
// hold chests, high ledges (easier for jumpers and climbers) and clay caches
// (only diggers can break clay). Two rooms are hand-made and never change:
// the hostage cell block and the exit gatehouse.
//
// No browser APIs here, so it can be tested with plain Node.

import { makeRng } from './rng.js';

// VOID fills blank rooms (not part of the maze); SECRET bricks hide a secret
// room's doorway and break when shot. 9 is only art (dirt with a mossy top).
export const T = { AIR: 0, ROCK: 1, DIRT: 2, CLAY: 3, BRICK: 4, PLAT: 5, LADDER: 6, GATE: 7, BLOCK: 8, CONCRETE: 10, VOID: 11, SECRET: 12, LAVA: 13 };
export const TILE = 16;
export const CW = 12; // room width in tiles (including one wall)
export const CH = 10; // room height in tiles (including one wall)

const SOLID = [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1]; // 13 lava: solid, but burns
export const isSolid = (c) => SOLID[c] === 1;

// Level size is set by play time: about 3-4 minutes a level in phase 1
// (levels 1-3), and roughly a minute more each phase after that. ROOMS_*
// is the total number of rooms; you usually see about half of them.
export const ROOMS_AT_LEVEL_1 = 36;
export const ROOMS_PER_LEVEL = 5;
export function levelSize(level) {
  const rooms = Math.min(1600, ROOMS_AT_LEVEL_1 + ROOMS_PER_LEVEL * (level - 1));
  const cx = Math.min(166, Math.round(Math.sqrt(rooms * 1.4)));
  return { cx, cy: Math.max(4, Math.min(200, Math.round(rooms / cx))) };
}

// Hand-made room interiors (11 x 9, rows 1..9 of a room). Columns 5-6 stay
// clear because a ladder shaft may run through them.
//   . air   = platform   C chest   H hostage   E exit   G guard   # brick
const HOSTAGE_ROOM = [
  '...........',
  '.#.......#.',
  '.#.......#.',
  '.#.......#.',
  '...........',
  '.C.........',
  '===........',
  '...........',
  '........H..',
];
const GATEHOUSE = [
  '...........',
  '.#.......#.',
  '.#.......#.',
  '.#.......#.',
  '.#.......#.',
  '...........',
  '...........',
  '...........',
  '.....E...G.', // the exit door in the middle of the room (Kris), stations either side in the Gate dungeon
];
export const FIXED_ROOMS = { HOSTAGE_ROOM, GATEHOUSE };

// Blank rooms (Kris): some single rooms are left out of the maze entirely and
// filled solid, so the maze can have a shape (dead ends, corridors, secrets)
// instead of using every room. Two blank rooms never touch, and every other
// room stays reachable.
export const BLANK_SHARE = 0.2; // about this share of rooms is blank
export const SECRET_CHANCE = 0.35; // a blank room next to 2+ rooms may be a secret room
export const SECRET_HITS = 4; // bullets to break one secret brick (a frag grenade or rocket breaks it outright)
export const SHORTCUT_CHANCE = 0.6; // a secret room between two side rooms opens into both

function pickBlanks(rng, cx, cy, start) {
  const N = cx * cy, blank = new Uint8Array(N);
  const nbs = (c) => {
    const x = c % cx, y = Math.floor(c / cx), out = [];
    if (x > 0) out.push(c - 1);
    if (x < cx - 1) out.push(c + 1);
    if (y > 0) out.push(c - cx);
    if (y < cy - 1) out.push(c + cx);
    return out;
  };
  const connected = (count) => {
    const seen = new Uint8Array(N), q = [start];
    seen[start] = 1;
    for (let h = 0; h < q.length; h++) for (const n of nbs(q[h])) if (!seen[n] && !blank[n]) { seen[n] = 1; q.push(n); }
    return q.length === count;
  };
  const order = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = rng.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
  let n = 0;
  const want = Math.round(N * BLANK_SHARE);
  for (const c of order) {
    if (n >= want) break;
    if (c === start || nbs(c).some((k) => blank[k] || k === start)) continue;
    blank[c] = 1;
    if (connected(N - n - 1)) n++;
    else blank[c] = 0;
  }
  return { blank, nbs };
}

function buildMaze(rng, cx, cy, start, blank) {
  const N = cx * cy;
  const adj = Array.from({ length: N }, () => []);
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (blank[i]) seen[i] = 1; // never part of the maze
  const stack = [start];
  seen[start] = 1;
  while (stack.length) {
    // "Growing tree": mostly continue the newest branch (long corridors),
    // sometimes branch from an older room (side areas and dead ends).
    const i = rng.chance(0.65) ? stack.length - 1 : rng.int(0, stack.length - 1);
    const c = stack[i];
    const x = c % cx, y = Math.floor(c / cx);
    const nbs = [];
    if (x > 0 && !seen[c - 1]) nbs.push(c - 1);
    if (x < cx - 1 && !seen[c + 1]) nbs.push(c + 1);
    if (y > 0 && !seen[c - cx]) nbs.push(c - cx);
    if (y < cy - 1 && !seen[c + cx]) nbs.push(c + cx);
    if (!nbs.length) {
      stack.splice(i, 1);
      continue;
    }
    const n = rng.pick(nbs);
    adj[c].push(n);
    adj[n].push(c);
    seen[n] = 1;
    stack.push(n);
  }
  return { adj };
}

const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

// Distances and parents over the room tree, optionally not crossing some edges.
function walk(adj, start, blocked = null) {
  const dist = new Int32Array(adj.length).fill(-1);
  const parent = new Int32Array(adj.length).fill(-1);
  dist[start] = 0;
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    for (const n of adj[c])
      if (dist[n] < 0 && !(blocked && blocked.has(edgeKey(c, n)))) {
        dist[n] = dist[c] + 1;
        parent[n] = c;
        q.push(n);
      }
  }
  return { dist, parent };
}

export function buildLevel(seed, level, phase = 1) {
  const rng = makeRng(seed);
  const { cx, cy } = levelSize(level);
  const W = cx * CW + 1, H = cy * CH + 1;
  const tiles = new Uint8Array(W * H).fill(T.ROCK);
  const set = (x, y, v) => { tiles[y * W + x] = v; };
  const get = (x, y) => tiles[y * W + x];
  const start = Math.floor(cy / 2) * cx + Math.floor(cx / 2);
  const { blank, nbs } = pickBlanks(rng, cx, cy, start);
  const { adj } = buildMaze(rng, cx, cy, start, blank);
  const { dist, parent } = walk(adj, start);

  // Exit (Kris): the dead end farthest from the start.
  let maxD = 0;
  for (let i = 0; i < dist.length; i++) if (adj[i].length === 1 && i !== start) maxD = Math.max(maxD, dist[i]);
  const far = [];
  for (let i = 0; i < dist.length; i++) if (adj[i].length === 1 && i !== start && dist[i] === maxD) far.push(i);
  const exit = rng.pick(far);
  const path = [];
  for (let c = exit; c !== -1; c = parent[c]) path.unshift(c);
  const onPath = new Set(path);

  // The exit door is locked (Kris): its key sits in a side room (a dead end if
  // possible) on the opposite side of the start from the exit, so finding it
  // means exploring the other half of the dungeon. Farthest such room wins.
  // No more gates in dungeons.
  const gates = [];
  const used = new Set([start, exit]);
  const scx = start % cx, scy = Math.floor(start / cx), ex = exit % cx - scx, ey = Math.floor(exit / cx) - scy;
  const away = (i) => { const kx = i % cx - scx, ky = Math.floor(i / cx) - scy, n = Math.hypot(kx, ky) * Math.hypot(ex, ey); return n ? (kx * ex + ky * ey) / n : 1; };
  let keyCell = -1;
  for (const leafOnly of [true, false]) {
    const side = [];
    for (let i = 0; i < dist.length; i++) if (dist[i] > 0 && !onPath.has(i) && !used.has(i) && (!leafOnly || adj[i].length === 1)) side.push(i);
    if (!side.length) continue;
    const opposite = side.filter((i) => away(i) < -0.1);
    const pool = opposite.length ? opposite : side;
    // opposite rooms: the farthest; otherwise the one pointing most away
    keyCell = pool.reduce((b, i) => (opposite.length ? dist[i] > dist[b] : away(i) < away(b) - 1e-9 || (Math.abs(away(i) - away(b)) < 1e-9 && dist[i] > dist[b])) ? i : b);
    break;
  }
  if (keyCell < 0) keyCell = path[Math.max(1, Math.floor(path.length / 2))] ?? start; // tiny level: on the way
  used.add(keyCell);
  const gateEdges = new Map(gates.map((g) => [edgeKey(g.a, g.b), g]));

  // Hostage room: a dead end off the main path, not too close to the start.
  const early = dist;
  const leaves = [];
  for (let i = 0; i < adj.length; i++) if (adj[i].length === 1 && !onPath.has(i) && !used.has(i)) leaves.push(i);
  const earlyLeaves = leaves.filter((i) => early[i] >= 2);
  const hostageCell = earlyLeaves.length ? rng.pick(earlyLeaves) : leaves.length ? rng.pick(leaves) : -1;
  if (hostageCell >= 0) used.add(hostageCell);

  // Special chests: one holds the level map, another the compass, and a
  // golden chest holds a random Item.
  const specials = [];
  for (const kind of ['map', 'compass', 'golden']) {
    const pool = [];
    for (let i = 0; i < adj.length; i++) if (!onPath.has(i) && !used.has(i) && !blank[i]) pool.push(i);
    const prefer = pool.filter((i) => adj[i].length === 1 && dist[i] >= 2);
    const cell = prefer.length ? rng.pick(prefer) : pool.length ? rng.pick(pool) : -1;
    if (cell < 0) continue;
    used.add(cell);
    specials.push({ kind, cell });
  }

  // Big rooms: a few 2x2 and 2x1 rooms, made by knocking down the walls
  // between cells the maze already joins, so there is still only one route.
  // A 2x2 room keeps its middle floor as a one-way platform deck (with the
  // ladder), which makes a two-storey hall to fight across.
  const groupOf = new Int32Array(adj.length).fill(-1);
  const groups = [];
  const linked = (a, b) => adj[a].includes(b) && !gateEdges.has(edgeKey(a, b));
  const freeCell = (c) => groupOf[c] < 0 && c !== exit && c !== hostageCell && !blank[c];
  const wantBig = Math.max(1, Math.round(adj.length / 16));
  for (let tries = 0; tries < adj.length * 2 && groups.length < wantBig; tries++) {
    const c = rng.int(0, adj.length - 1), x = c % cx, y = Math.floor(c / cx);
    if (x + 1 >= cx) continue;
    let cells = null;
    if (y + 1 < cy && rng.chance(0.45)) {
      const q = [c, c + 1, c + cx, c + cx + 1];
      const inner = [[q[0], q[1]], [q[2], q[3]], [q[0], q[2]], [q[1], q[3]]].filter(([a, b]) => linked(a, b)).length;
      if (q.every(freeCell) && inner === 3) cells = q;
    }
    if (!cells && freeCell(c) && freeCell(c + 1) && linked(c, c + 1)) cells = [c, c + 1];
    if (!cells) continue;
    for (const k of cells) groupOf[k] = groups.length;
    groups.push(cells);
  }
  const sameRoom = (a, b) => groupOf[a] >= 0 && groupOf[a] === groupOf[b];

  // Carve rooms (blank rooms stay solid).
  for (let c = 0; c < adj.length; c++) {
    if (blank[c]) continue;
    const x0 = (c % cx) * CW, y0 = Math.floor(c / cx) * CH;
    for (let y = y0 + 1; y < y0 + CH; y++) for (let x = x0 + 1; x < x0 + CW; x++) set(x, y, T.AIR);
  }

  // Carve passages.
  // Some side-by-side doorways sit high up the wall instead of at floor level
  // ("build walls"): too high to jump, so you stack dirt to climb up to them.
  // The room you approach from gets a pile of dirt to dig and no ledges.
  const gateCells = [];
  const passages = [];
  const buildRooms = new Map(); // approach room -> side of the high doorway (1 right, -1 left)
  const builds = []; // tiles where placed dirt makes a way up (for the solver)
  // Two more doorway styles between side-by-side rooms:
  //   crawl:  only the bottom tile is open, so you crouch (S) under the wall
  //   window: a gap halfway up the wall that you jump through
  const crawlAir = []; // tiles the solver treats as open above crawl gaps (you crouch through)
  for (let a = 0; a < adj.length; a++)
    for (const b of adj[a]) {
      if (b < a) continue;
      const ax = (a % cx) * CW, ay = Math.floor(a / cx) * CH;
      const gate = gateEdges.get(edgeKey(a, b));
      const plug = !gate && rng.chance(0.22 + 0.02 * Math.min(level, 8));
      const fill = gate ? T.GATE : plug ? T.DIRT : T.AIR;
      const cells = [];
      const near = dist[a] <= dist[b] ? a : b; // the side you come from
      const farRoom = near === a ? b : a;
      const high = b === a + 1 && !gate && !plug && !used.has(near) && groupOf[a] < 0 && groupOf[b] < 0 && near !== hostageCell && !buildRooms.has(near)
        && farRoom !== exit && farRoom !== hostageCell
        && buildRooms.size < 2 + level && rng.chance(onPath.has(a) && onPath.has(b) ? 0.45 : 0.06);
      if (high) {
        const side = near === a ? 1 : -1;
        buildRooms.set(near, side);
        for (let y = ay + 1; y <= ay + 3; y++) cells.push([ax + CW, y]);
        // three stacked blocks against the wall are enough to jump up from
        const tx = ax + CW - side;
        for (let y = ay + CH - 3; y < ay + CH; y++) builds.push(y * W + tx);
      } else if (b === a + 1) {
        const big = groupOf[a] >= 0 && groupOf[a] === groupOf[b];
        const style = gate || plug || big ? 0 : rng.weighted([70, 15, 15]); // floor door, crawl, window
        if (style === 1) {
          cells.push([ax + CW, ay + CH - 1]);
          crawlAir.push((ay + CH - 2) * W + ax + CW);
        } else if (style === 2) {
          for (let y = ay + CH - 6; y <= ay + CH - 4; y++) cells.push([ax + CW, y]);
        } else for (let y = ay + CH - 3; y < ay + CH; y++) cells.push([ax + CW, y]);
      } else {
        const hy = ay + CH;
        cells.push([ax + 5, hy], [ax + 6, hy]);
        for (let y = hy + 1; y < hy + CH; y++) set(ax + 5, y, T.LADDER);
      }
      for (const [x, y] of cells) {
        set(x, y, fill === T.AIR && b !== a + 1 && x === ax + 5 ? T.LADDER : fill);
        if (gate) gateCells.push({ x, y, id: gate.id });
      }
      const ia = path.indexOf(a), ib = path.indexOf(b);
      passages.push({ a, b, cells, main: ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1 });
    }

  // Knock down the walls inside big rooms.
  for (const g of groups) {
    for (const a of g)
      for (const b of g) {
        if (b <= a || !adj[a].includes(b)) continue;
        const ax = (a % cx) * CW, ay = Math.floor(a / cx) * CH;
        if (b === a + 1) for (let y = ay + 1; y < ay + CH; y++) set(ax + CW, y, T.AIR);
        else for (let x = ax + 1; x < ax + CW; x++) if (get(x, ay + CH) !== T.LADDER) set(x, ay + CH, T.PLAT);
      }
    if (g.length === 4) {
      // the wall between the two halves on the row without a doorway, and the middle post
      const [c0, c1, c2, c3] = g, x0 = (c0 % cx) * CW, y0 = Math.floor(c0 / cx) * CH;
      for (let y = y0 + 1; y < y0 + 2 * CH; y++) if (get(x0 + CW, y) === T.ROCK || get(x0 + CW, y) === T.DIRT) set(x0 + CW, y, y === y0 + CH ? T.PLAT : T.AIR);
      for (let x = x0 + 1; x < x0 + 2 * CW; x++) if (get(x, y0 + CH) === T.ROCK || get(x, y0 + CH) === T.DIRT) set(x, y0 + CH, T.PLAT);
      void c1; void c2; void c3;
    }
  }
  for (const p of passages) if (sameRoom(p.a, p.b)) p.main = false;

  // Furnish rooms.
  const entities = [];
  const put = (type, x, y, extra = {}) => entities.push({ type, x, y, ...extra });
  const stamp = (c, room) => {
    const x0 = (c % cx) * CW, y0 = Math.floor(c / cx) * CH;
    room.forEach((row, r) =>
      [...row].forEach((ch, i) => {
        const x = x0 + 1 + i, y = y0 + 1 + r;
        if (get(x, y) === T.LADDER) return;
        if (ch === '#') set(x, y, T.BRICK);
        else if (ch === '=') set(x, y, T.PLAT);
        else if (ch !== '.') put(ch === 'C' ? 'chest' : ch === 'F' ? 'flag' : ch === 'H' ? 'hostage' : ch === 'E' ? 'exit' : 'guard', x, y);
      }),
    );
  };
  const sx = (start % cx) * CW, sy = Math.floor(start / cx) * CH;
  stamp(exit, GATEHOUSE);
  {
    // the door stands in the middle of the room (Kris); if the way in is a hole in
    // this floor, the half under the door is filled and the ladder side stays open
    const d = entities.find((e) => e.type === 'exit'), below = (d.y + 1) * W + d.x;
    if (tiles[below] !== T.ROCK) {
      tiles[below] = T.ROCK;
      for (const ps of passages) ps.cells = ps.cells.filter(([x, y]) => x !== d.x || y !== d.y + 1);
    }
  }
  if (hostageCell >= 0) stamp(hostageCell, HOSTAGE_ROOM);
  {
    const kx = (keyCell % cx) * CW, ky = Math.floor(keyCell / cx) * CH;
    put('key', kx + 9, ky + CH - 1, { id: 0, exitKey: true });
  }
  for (const sp of specials) {
    const sx2 = (sp.cell % cx) * CW, sy2 = Math.floor(sp.cell / cx) * CH;
    put('chest', sx2 + 3, sy2 + CH - 1, { special: sp.kind });
  }

  // Secret rooms (Kris): a blank room next to two or more rooms may be
  // hollowed out, its doorway into a side-by-side neighbour sealed by two
  // SECRET bricks that look a little off. Shoot them to get in. With rooms on
  // both sides it can be a shortcut (Kris: fine, since the exit needs its key).
  const secretSide = new Set(); // "cell,dx": that room has a secret doorway on that side
  const secrets = [];
  for (let c = 0; c < adj.length; c++) {
    if (!blank[c]) continue;
    const open = nbs(c).filter((k) => !blank[k]);
    const side = open.filter((k) => Math.floor(k / cx) === Math.floor(c / cx) && k !== exit && k !== hostageCell && !buildRooms.has(k) && groupOf[k] < 0);
    if (open.length < 2 || !side.length || !rng.chance(SECRET_CHANCE)) continue;
    // with rooms on both sides it is often a shortcut: sealed doorways into both
    const both = side.length === 2 && rng.chance(SHORTCUT_CHANCE);
    const into = both ? side : [rng.pick(side)];
    const x0 = (c % cx) * CW, y0 = Math.floor(c / cx) * CH;
    for (let y = y0 + 1; y < y0 + CH; y++) for (let x = x0 + 1; x < x0 + CW; x++) set(x, y, T.AIR);
    const door = [];
    for (const nb of into) {
      const dx = nb > c ? 1 : -1, wx = dx > 0 ? x0 + CW : x0;
      for (const y of [y0 + CH - 2, y0 + CH - 1]) { set(wx, y, T.SECRET); door.push([wx, y]); }
      secretSide.add(`${nb},${-dx}`);
    }
    blank[c] = 2; // 2 = secret room (carved), 1 = blank (solid)
    secrets.push({ cell: c, from: into[0], into, door, shortcut: both });
    put('chest', x0 + 6, y0 + CH - 1, { tier: 2, cache: true, secret: true });
  }
  // the rest of the blank rooms: solid fill in the background colour
  for (let c = 0; c < adj.length; c++) {
    if (blank[c] !== 1) continue;
    const x0 = (c % cx) * CW, y0 = Math.floor(c / cx) * CH;
    for (let y = y0 + 1; y < y0 + CH; y++) for (let x = x0 + 1; x < x0 + CW; x++) set(x, y, T.VOID);
  }

  const hasSide = (c, dx) => (adj[c].includes(c + dx) && Math.floor((c + dx) / cx) === Math.floor(c / cx)) || secretSide.has(`${c},${dx}`);
  for (let c = 0; c < adj.length; c++) {
    if (c === exit || c === hostageCell || blank[c]) continue;
    const plain = !used.has(c); // keep key rooms free of clutter
    const x0 = (c % cx) * CW, y0 = Math.floor(c / cx) * CH;
    const floor = y0 + CH - 1; // feet row
    const nearStart = dist[c] <= 1;
    const deadEnd = adj[c].length === 1 && c !== start;
    const buildSide = buildRooms.get(c);
    if (buildSide) {
      // a pile of dirt in the far corner: dig it, then stack it by the wall
      const fx = buildSide > 0 ? x0 + 1 : x0 + CW - 4;
      for (let i = 0; i < 3; i++) set(fx + i, floor, T.DIRT);
      for (let i = buildSide > 0 ? 0 : 1; i < (buildSide > 0 ? 2 : 3); i++) set(fx + i, floor - 1, T.DIRT);
      if (!nearStart && rng.chance(0.5)) put('guard', x0 + 6, floor);
      continue;
    }
    if (!nearStart && rng.chance(0.55 + 0.04 * Math.min(level, 8))) {
      put('guard', x0 + 8, floor);
      if (plain && rng.chance(0.2 + 0.03 * Math.min(level, 10))) put('guard', x0 + 4, floor); // sometimes a pair
    }
    if (plain && !nearStart && level >= 2 && rng.chance(0.08 + 0.03 * Math.min(level, 8))) {
      set(x0 + 10, floor, T.BLOCK);
      put('turret', x0 + 10, floor - 1);
    }
    // Ledges, 3 tiles above the floor (every animal can jump that). A high
    // ledge gets a stepping ledge below it, so it is reachable too.
    if (rng.chance(0.4)) {
      const high = rng.chance(0.45);
      const left = rng.chance(0.5);
      const lx = left ? x0 + 1 : x0 + 8;
      const plat = (x, row) => { if (get(x, row) === T.AIR) set(x, row, T.PLAT); };
      for (let i = 0; i < 3; i++) plat(lx + i, high ? y0 + 4 : y0 + 7);
      if (high) for (let i = 0; i < 3; i++) plat(left ? lx + 2 + i : lx - 2 + i, y0 + 7);
      if (rng.chance(high ? 0.8 : 0.35)) put('chest', lx + 1, (high ? y0 + 4 : y0 + 7) - 1, { tier: high ? 2 : 1 });
    }
    // A dirt mound to hop over or dig through.
    if (plain && rng.chance(0.25) && c !== start) {
      set(x0 + 8, floor, T.DIRT);
      set(x0 + 9, floor, T.DIRT);
      if (rng.chance(0.5)) set(x0 + 9, floor - 1, T.DIRT);
    }
    // Clay cache: only diggers (dog, fox) can break clay. In the Castle and
    // the Dungeon (phases 4-5) about half are concrete instead, which only
    // Engineering 20 breaks. Caches are never on the way to the exit.
    if (plain && !onPath.has(c) && c !== start && rng.chance(phase >= 4 ? 0.2 : 0.15)) {
      const left = !hasSide(c, -1);
      const right = !hasSide(c, 1);
      if (left || right) {
        const bx = left ? x0 + 1 : x0 + 9;
        const concrete = phase >= 4 && rng.chance(0.5);
        for (let x = bx; x < bx + 3; x++) for (let y = floor - 2; y <= floor; y++) set(x, y, concrete ? T.CONCRETE : T.CLAY);
        set(bx + 1, floor, T.AIR);
        put('chest', bx + 1, floor, { tier: 2, cache: true, concrete });
      }
    }
    if (deadEnd && !used.has(c) && rng.chance(0.6)) put('chest', x0 + 3, floor);
  }
  // Checkpoint (Kris): on the main route, about halfway to the exit.
  {
    const j = Math.floor(path.length / 2);
    const order = [j, j + 1, j - 1, j + 2, j - 2].filter((k) => k > 0 && k < path.length - 1 && path[k] !== hostageCell);
    let placed = false;
    for (const k of order) {
      const c = path[k], x0 = (c % cx) * CW, floor = Math.floor(c / cx) * CH + CH - 1;
      for (const dx of [3, 8, 2, 9, 4, 7]) {
        const x = x0 + dx;
        if (get(x, floor) === T.AIR && get(x, floor - 1) === T.AIR && isSolid(get(x, floor + 1))) { put('flag', x, floor); placed = true; break; }
      }
      if (placed) break;
    }
  }
  // Nothing may sit on a ladder shaft or inside dirt, clay or blocks.
  const clean = entities.filter((e) => e.cache || (get(e.x, e.y) !== T.LADDER && !isSolid(get(e.x, e.y))));
  clean.unshift({ type: 'start', x: sx + 3, y: sy + CH - 1 });

  return {
    seed, level, width: W, height: H, cols: cx, rows: cy, tiles, entities: clean,
    start: { x: sx + 3, y: sy + CH - 1 }, startCell: start, exitCell: exit, hostageCell,
    gates, gateCells, passages, path, adj, builds, crawlAir, groups: groups.map((g) => [...g]),
    blank: [...blank.keys()].filter((i) => blank[i] === 1), secrets, exitKey: { id: 0, keyCell },
  };
}

// ---------------------------------------------------------------- solver ----
// Tile-level reachability for a 2-tile-tall player who can walk, jump 3 tiles
// up and 4 across, fall, climb ladders and dig dirt (but not clay, concrete or rock).

export const MOVE = { maxClimb: 3, maxJumpLevel: 4, maxJumpUp2: 4, maxJumpUp3: 3, maxJumpDown: 5 };

export function reach(lvl, open = new Set(), extraSolid = null) {
  const { width: W, height: H, tiles } = lvl;
  const N = W * H;
  // Per-tile flags: 1 blocked, 2 gives support, 4 ladder.
  const f = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const c = tiles[i];
    if (c === T.ROCK || c === T.CLAY || c === T.BRICK || c === T.BLOCK || c === T.CONCRETE || c === T.VOID || c === T.SECRET) f[i] = 3;
    else if (c === T.DIRT || c === T.PLAT) f[i] = 2; // dirt can be dug, so it never blocks
    else if (c === T.LADDER) f[i] = 6;
    else if (c === T.LAVA) f[i] = 1; // lava: never stand on it
  }
  for (const g of lvl.gateCells) f[g.y * W + g.x] = open.has(g.id) ? 0 : 3;
  // a one-tile crawl gap: crouching gets you through, so treat the tile above as open
  if (lvl.crawlAir) for (const i of lvl.crawlAir) f[i] = 0;
  if (extraSolid) for (const i of extraSolid) f[i] = 3;
  const B = (x, y) => x < 0 || y < 0 || x >= W || y >= H || (f[y * W + x] & 1) === 1;
  const ladder = (x, y) => y >= 0 && y < H && (f[y * W + x] & 4) === 4;
  const stand = (x, r) => {
    if (B(x, r) || B(x, r - 1)) return false;
    return r + 1 >= H || (f[(r + 1) * W + x] & 2) === 2 || ladder(x, r);
  };
  const clear = (x, y0, y1) => {
    for (let y = y0; y <= y1; y++) if (B(x, y)) return false;
    return true;
  };
  const seen = new Uint8Array(N);
  const q = new Int32Array(N);
  let qt = 0;
  const add = (x, r) => {
    const k = r * W + x;
    if (!seen[k]) { seen[k] = 1; q[qt++] = k; }
  };
  add(lvl.start.x, lvl.start.y);
  for (let h = 0; h < qt; h++) {
    const x = q[h] % W, r = (q[h] - x) / W;
    if ((ladder(x, r) || ladder(x, r - 1)) && stand(x, r - 1)) add(x, r - 1);
    if (ladder(x, r + 1) && stand(x, r + 1)) add(x, r + 1);
    // dig straight down through dirt, or drop down a ladder shaft
    if (r + 1 < H && (tiles[(r + 1) * W + x] === T.DIRT || ladder(x, r + 1)))
      for (let y = r + 1; y < H && !B(x, y); y++) if (stand(x, y)) { add(x, y); break; }
    for (let dx = -MOVE.maxJumpDown; dx <= MOVE.maxJumpDown; dx++) {
      if (!dx) continue;
      const x2 = x + dx, adx = dx < 0 ? -dx : dx, step = dx < 0 ? -1 : 1;
      if (x2 < 0 || x2 >= W) continue;
      const rEnd = Math.min(r + 12, H - 2);
      for (let r2 = Math.max(1, r - MOVE.maxClimb); r2 <= rEnd; r2++) {
        if (seen[r2 * W + x2] || !stand(x2, r2)) continue;
        const up = r - r2;
        let ok;
        if (adx === 1 && up <= 0) ok = clear(x2, r - 1, r2);
        else {
          const limit = up <= 0 ? (up <= -2 ? MOVE.maxJumpDown : MOVE.maxJumpLevel) : up === 3 ? MOVE.maxJumpUp3 : MOVE.maxJumpUp2;
          if (adx > limit) continue;
          const top = Math.min(r, r2);
          ok = clear(x, top - 2, r) && clear(x2, top - 2, r2);
          for (let c = x + step; ok && c !== x2; c += step) ok = clear(c, top - 2, top);
        }
        if (ok) add(x2, r2);
      }
    }
  }
  return { has: (k) => seen[k] === 1 };
}

// Explore, pick up reachable keys, open their gates, repeat.
export function solve(lvl, extraSolid = null) {
  const open = new Set();
  // dirt the player stacks below high doorways counts as solid ground
  if (lvl.builds && lvl.builds.length) extraSolid = [...lvl.builds, ...(extraSolid || [])];
  const exit = lvl.entities.find((e) => e.type === 'exit');
  const keys = lvl.entities.filter((e) => e.type === 'key');
  const W = lvl.width;
  for (;;) {
    const r = reach(lvl, open, extraSolid);
    const exitKey = keys.find((k) => k.exitKey);
    if (r.has(exit.y * W + exit.x) && (!exitKey || r.has(exitKey.y * W + exitKey.x))) return { ok: true, reach: r, open };
    let progressed = false;
    for (const k of keys)
      if (!open.has(k.id) && r.has(k.y * W + k.x)) {
        open.add(k.id);
        progressed = true;
      }
    if (!progressed) return { ok: false, reach: r, open };
  }
}

export function validate(lvl, { thorough = true } = {}) {
  const res = solve(lvl);
  if (!res.ok) return 'exit unreachable';
  const W = lvl.width;
  for (const e of lvl.entities)
    if ((e.type === 'hostage' || e.type === 'key' || e.special) && !res.reach.has(e.y * W + e.x)) return `${e.special || e.type} unreachable`;
  if (!thorough) return null;
  // One solution: cutting any passage of the main route must strand the exit.
  for (const p of lvl.passages.filter((q) => q.main)) {
    const cut = new Set(p.cells.map(([x, y]) => y * W + x));
    if (solve(lvl, cut).ok) return `second route around passage ${p.a}-${p.b}`;
  }
  return null;
}

// Levels are correct by construction (rock walls + a room tree); the solver
// double-checks the smaller ones at load time.
export function generateLevel(seed, level, { check, phase = 1 } = {}) {
  const { cx, cy } = levelSize(level);
  const doCheck = check ?? cx * cy <= 600;
  for (let attempt = 0; attempt < 20; attempt++) {
    const lvl = buildLevel((seed + attempt * 7919) >>> 0, level, phase);
    if (!doCheck || !validate(lvl, { thorough: false })) {
      lvl.attempts = attempt + 1;
      return lvl;
    }
  }
  throw new Error(`Could not generate a valid level for seed ${seed}`);
}
