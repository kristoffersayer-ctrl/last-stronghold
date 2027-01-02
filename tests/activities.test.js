import { test } from 'node:test';
import assert from 'node:assert/strict';

// just enough browser for the sandbox to build itself
const ctx = new Proxy({}, { get: (_, k) => (k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });
globalThis.addEventListener = () => {};
globalThis.document = { createElement: () => ({ getContext: () => ctx, toDataURL: () => '' }) };
const { Sandbox } = await import('../src/sandbox.js');
const { ACTIVITIES, KEEPSAKES } = await import('../src/activities.js');
const { GAMES } = await import('../src/minigames.js');
const { CAST } = await import('../src/npcs.js');

test('every activity has a game and a host from its own phase', () => {
  ACTIVITIES.forEach((list, i) => {
    assert.equal(list.length, 3);
    assert.equal(KEEPSAKES[i].length, 3);
    for (const a of list) {
      assert.ok(GAMES[a.id], a.id);
      assert.ok(CAST[i].some((c) => c.id === a.host), `${a.id} host ${a.host}`);
    }
  });
});

test('on any layout everything is placed, reachable and clear of the doors', () => {
  for (let phase = 1; phase <= 5; phase++)
    for (let s = 1; s <= 25; s++) {
      const sb = new Sandbox({ run: { seed: s * 7919, phase, cleared: [], fun: {} }, log() {} }, phase), f = sb.fun, at = `phase ${phase} seed ${s}`;
      const ok = (o) => f.reach[sb.idx(...f.tileOf(o))] >= 0;
      assert.equal(f.spots.length, 4, at);
      for (const q of f.spots) assert.ok(ok(q), `${at} ${q.def?.id || 'board'}`);
      for (const o of Object.values(sb.stops)) {
        assert.ok(ok(o.spawn), `${at} stop ${o.id}`);
        if (o.p) for (const q of f.spots) assert.ok(Math.abs(q.x - o.door.x) > 30 || Math.abs(q.y - o.door.y) > 26, `${at} ${o.id} door is clear`);
      }
      assert.equal(f.keeps.length, 3, at);
      assert.ok(f.keeps.every(ok) && ok({ x: f.ball.x0, y: f.ball.y0 }), at);
      assert.equal(f.braziers.length, phase === 4 ? 5 : 0, at);
      assert.equal(f.hatches.length, phase === 5 ? 3 : 0, at);
      for (const q of [...f.braziers, ...f.hatches]) assert.ok(ok({ x: q.x, y: q.y + 8 }), at);
    }
});
