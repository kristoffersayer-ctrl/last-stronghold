// Freed prisoners you can call in (H): one call per level, and each friend
// has their own trick. They show up, do it, and hop off again.
import { TILE, T } from './levelgen.js';
import { sfx } from './sfx.js';

export const HELP = {
  badger: { does: 'digs a tunnel the way you face, through dirt, clay, concrete and loose bricks', call: 'Mind your paws. Brum is digging.', color: '#c9c9cf' },
  rabbit: { does: 'brings you hearts, ammo and a grenade', call: 'Pip to the rescue! I ran the whole way.', color: '#ffc8d8' },
  bear: { does: 'charges the way you face and flattens every human in her path', call: 'OUT. OF. MY. WAY.', color: '#e0a070' },
};
const DIGS = new Set([T.DIRT, T.CLAY, T.CONCRETE, T.SECRET]);
const TUNNEL = 8; // tiles Brum digs
const BEAR = { speed: 250, time: 1.7, dmg: 14, perLevel: 1.5, boss: 12 };

// Is there something for Brum to dig within a few steps of you?
function digAhead(g, dir) {
  const p = g.player, tx = Math.floor((p.x + p.w / 2) / TILE), ty = Math.floor((p.y + p.h - 1) / TILE);
  for (let i = 1; i <= 5; i++) for (const y of [ty, ty - 1]) {
    const c = g.tile(tx + dir * i, y);
    if (DIGS.has(c)) return true;
  }
  return false;
}

export function callFriend(g, id) {
  const p = g.player, run = g.run, dir = p.face || 1;
  if (id === 'badger' && !digAhead(g, dir)) return g.log('Old Brum sees nothing to dig that way. Face some dirt, clay, concrete or loose bricks and call again.', HELP.badger.color);
  g.helpUsed = true;
  const big = id === 'bear';
  g.helper = { id, x: p.x - dir * (big ? 26 : 14), y: p.y + p.h - 20, w: big ? 16 : 10, h: 18, vx: 0, vy: 0, dir, t: 0, left: TUNNEL, hit: new Set(), face: dir };
  const h = g.helper;
  if (g.solidAt(h.x + 2, h.y + 4) || g.solidAt(h.x + h.w - 2, h.y + 4)) h.x = p.x; // no room behind you
  g.popup(HELP[id].call, p.x + 5, p.y - 16, HELP[id].color);
  g.burst(h.x + h.w / 2, h.y + h.h, '#ffffff', 10, 60);
  sfx('rare');
  if (id === 'rabbit') {
    const gun = g.gun, before = run.ammo[run.gun] || 0;
    p.hp = Math.min(g.maxHp, p.hp + 2);
    run.ammo[run.gun] = Math.max(before, g.maxAmmoOf(run.gun));
    g.addGrenade(['frag', 'stun', 'gas'][Math.floor(Math.random() * 3)]);
    g.log(`Pip brings 2 hearts, a grenade and all the ${gun.name} ammo you can carry.`, HELP.rabbit.color);
  }
  g.changed();
}

export function updateHelper(g, dt) {
  const h = g.helper;
  if (!h) return;
  h.t += dt;
  const leave = () => { g.burst(h.x + h.w / 2, h.y + h.h / 2, '#ffffff', 10, 60); g.helper = null; };
  h.vy = Math.min(400, h.vy + 900 * dt);
  if (h.id === 'rabbit') {
    // hops on the spot, pleased with herself
    if (h.onGround && h.t < 1.6) h.vy = -170;
    g.moveBody(h, dt);
    if (h.t > 2) leave();
    return;
  }
  if (h.id === 'bear') {
    h.vx = h.dir * BEAR.speed;
    if (h.onGround && Math.floor(h.t * 8) !== Math.floor((h.t - dt) * 8)) { g.shake = Math.max(g.shake, 0.08); g.burst(h.x + 8, h.y + h.h, g.theme.dirt, 3, 40); }
    g.moveBody(h, dt);
    const box = { x: h.x - 4, y: h.y - 4, w: h.w + 8, h: h.h + 8 };
    for (const e of [...g.guards]) {
      if (h.hit.has(e) || e.act === 'hidden' || box.x > e.x + e.w || box.x + box.w < e.x || box.y > e.y + e.h || box.y + box.h < e.y) continue;
      h.hit.add(e);
      e.alerted = true;
      e.stun = Math.max(e.stun || 0, 1.5);
      g.damage(e, e.d.boss ? BEAR.boss : BEAR.dmg + BEAR.perLevel * g.run.level, true, 0, false, true);
    }
    if (h.hitWall || h.t > BEAR.time) leave();
    return;
  }
  // Brum: clear the two tiles in front, step in, repeat
  h.vx = h.dir * 120;
  const ty = Math.floor((h.y + h.h - 1) / TILE), tx = Math.floor((h.dir > 0 ? h.x + h.w + 3 : h.x - 3) / TILE);
  for (const y of [ty, ty - 1]) {
    const c = g.tile(tx, y);
    if (h.left <= 0 || !DIGS.has(c)) continue;
    if (c === T.SECRET) g.breakSecret(tx, y);
    else {
      g.setTile(tx, y, T.AIR);
      g.placed.delete(y * g.lvl.width + tx);
      g.dirtHp?.delete(y * g.lvl.width + tx);
      g.burst(tx * TILE + 8, y * TILE + 8, g.digColor(c), 8, 80);
    }
    h.dug = tx;
    sfx('hit');
  }
  const col = Math.floor((h.x + h.w / 2) / TILE);
  if (h.dug != null && col !== h.col) { h.col = col; h.left--; }
  g.moveBody(h, dt);
  if (h.left <= 0 || h.hitWall || h.t > 2.6) leave();
}
