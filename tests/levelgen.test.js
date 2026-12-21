import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, buildLevel, validate, solve, levelSize, T, CW, CH } from '../src/levelgen.js';

test('levels are solvable and have exactly one route (main passages are all required)', () => {
  for (let level = 1; level <= 4; level++)
    for (let seed = 1; seed <= 4; seed++) assert.equal(validate(buildLevel(seed * 977 + level, level)), null, `level ${level} seed ${seed}`);
});

test('same seed gives the same level', () => {
  assert.deepEqual(generateLevel(1234, 3).tiles, generateLevel(1234, 3).tiles);
});

test('levels grow with depth and stay within the 2000-tile range', () => {
  const a = levelSize(1), b = levelSize(6), z = levelSize(99);
  assert.ok(b.cx * b.cy > a.cx * a.cy);
  assert.ok(z.cx * CW <= 2001 && z.cy * CH <= 2001);
});

test('the exit door needs its key, which sits off the main route', () => {
  for (let s = 1; s <= 10; s++) {
    const lvl = buildLevel(s * 97 + 5, 4);
    assert.equal(lvl.gates.length, 0, 'no gates in dungeons any more');
    const key = lvl.entities.find((e) => e.type === 'key' && e.exitKey);
    assert.ok(key && lvl.exitKey);
    assert.ok(!lvl.path.includes(lvl.exitKey.keyCell), 'key is in a side room');
    // without the key the level can't be finished
    const noKeys = { ...lvl, entities: lvl.entities.filter((e) => e.type !== 'key') };
    assert.equal(solve(noKeys).ok, true, 'solver ignores a missing key entity');
    const keyBehindRock = { ...lvl, tiles: lvl.tiles.slice() };
    keyBehindRock.tiles[key.y * lvl.width + key.x] = T.ROCK;
    assert.equal(solve(keyBehindRock).ok, false, 'an unreachable key means no way out');
    assert.equal(solve(lvl).ok, true);
  }
});

test('hand-made rooms are present: hostage cell block and exit gatehouse', () => {
  const lvl = buildLevel(42, 2);
  const types = lvl.entities.map((e) => e.type);
  for (const t of ['start', 'exit', 'hostage', 'flag']) assert.ok(types.includes(t), t);
  assert.ok(lvl.tiles.includes(T.BRICK));
});

test('the exit is not always in the same direction', () => {
  const dirs = new Set();
  for (let s = 1; s <= 20; s++) {
    const l = buildLevel(s, 1);
    const sx = l.startCell % l.cols, sy = Math.floor(l.startCell / l.cols);
    const ex = l.exitCell % l.cols, ey = Math.floor(l.exitCell / l.cols);
    dirs.add(`${Math.sign(ex - sx)},${Math.sign(ey - sy)}`);
  }
  assert.ok(dirs.size >= 3);
});

test('high doorways need stacked dirt: many levels are unsolvable without building, all are with it', () => {
  let needBuild = 0;
  for (let s = 1; s <= 12; s++) {
    const lvl = buildLevel(s * 131 + 1, 1);
    assert.equal(validate(lvl, { thorough: false }), null, `seed ${s}`);
    assert.ok(lvl.builds.length % 3 === 0);
    if (!solve({ ...lvl, builds: [] }).ok) needBuild++;
  }
  assert.ok(needBuild >= 5, `only ${needBuild}/12 levels needed building`);
});

test('concrete only shows up in phases 4-5, and never blocks the way to the exit', () => {
  let found = 0;
  for (let s = 1; s <= 30; s++) {
    for (const phase of [1, 2, 3]) assert.ok(!generateLevel(s * 31, 8, { phase }).tiles.includes(T.CONCRETE), `phase ${phase} seed ${s}`);
    for (const phase of [4, 5]) {
      const lvl = generateLevel(s * 31, 10 + phase, { phase });
      if (lvl.tiles.includes(T.CONCRETE)) found++;
      assert.equal(validate(lvl), null, `phase ${phase} seed ${s}`);
    }
  }
  assert.ok(found > 10, `concrete in ${found} of 60 late levels`);
});

test('blank rooms: single rooms only, never touching; exit at the farthest dead end; checkpoint on the route', () => {
  for (let s = 1; s <= 20; s++) {
    const lvl = buildLevel(s * 389 + 7, 1 + (s % 8));
    const { cols, adj, path } = lvl;
    const B = new Set([...lvl.blank, ...lvl.secrets.map((x) => x.cell)]);
    assert.ok(B.size > 0, `seed ${s} has blank rooms`);
    for (const c of B) {
      assert.equal(adj[c].length, 0, 'blank rooms are not part of the maze');
      if ((c + 1) % cols) assert.ok(!B.has(c + 1), `blank rooms ${c} and ${c + 1} touch`);
      assert.ok(!B.has(c + cols), `blank rooms ${c} and ${c + cols} touch`);
    }
    for (const c of lvl.blank) assert.equal(lvl.tiles[(Math.floor(c / cols) * CH + 4) * lvl.width + (c % cols) * CW + 4], T.VOID);
    // exit: a dead end, and no dead end is farther from the start
    const far = path.length - 1;
    assert.equal(adj[lvl.exitCell].length, 1);
    const dist = new Map([[lvl.startCell, 0]]), q = [lvl.startCell];
    for (let h = 0; h < q.length; h++) for (const n of adj[q[h]]) if (!dist.has(n)) { dist.set(n, dist.get(q[h]) + 1); q.push(n); }
    for (const [c, d] of dist) if (adj[c].length === 1) assert.ok(d <= far, `dead end ${c} is farther than the exit`);
    const flag = lvl.entities.find((e) => e.type === 'flag');
    assert.ok(flag && path.includes(Math.floor(flag.y / CH) * cols + Math.floor(flag.x / CW)), 'checkpoint on the main route');
  }
});

test('secret rooms open up when their two bricks are shot out; some are shortcuts', () => {
  let n = 0, shortcuts = 0;
  for (let s = 1; s <= 20; s++) {
    const lvl = buildLevel(s * 613 + 3, 3);
    assert.equal(validate(lvl, { thorough: false }), null);
    for (const sc of lvl.secrets) {
      n++;
      assert.equal(sc.door.length, 2 * sc.into.length, 'two bricks per doorway');
      if (sc.shortcut) shortcuts++;
      for (const [x, y] of sc.door) assert.equal(lvl.tiles[y * lvl.width + x], T.SECRET);
      const chest = lvl.entities.find((e) => e.secret && Math.floor(e.y / CH) * lvl.cols + Math.floor(e.x / CW) === sc.cell);
      const shut = solve(lvl);
      assert.ok(!shut.reach.has(chest.y * lvl.width + chest.x), 'sealed until the bricks break');
      const tiles = lvl.tiles.slice();
      for (const [x, y] of sc.door) tiles[y * lvl.width + x] = T.AIR;
      assert.ok(solve({ ...lvl, tiles }).reach.has(chest.y * lvl.width + chest.x), 'reachable once open');
    }
  }
  assert.ok(n >= 10, `${n} secret rooms`);
  assert.ok(shortcuts >= 2, `${shortcuts} shortcuts`);
});
