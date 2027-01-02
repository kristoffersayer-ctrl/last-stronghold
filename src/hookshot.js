// The hookshot (Kris): click the mouse wheel and a hook flies at the pointer, grabs
// the first surface it meets and pulls you there. Built at the workbench from its
// own blueprint. Jump, roll or click again to let go early; keep the wheel pressed
// to hang on once you're there. Not in puzzle rooms: it would skip the puzzle.
//
// p.hook is { mode: 'out' | 'pull' | 'back', x, y (the hook), dx, dy (its way), ... }
import { TILE, T, isSolid } from './levelgen.js';
import { input, mouse } from './input.js';
import { split } from './keys.js';
import { sfx } from './sfx.js';

export const HOOK = {
  level: 15, // Engineering needed to build it (Kris)
  range: TILE * 10, // how far the hook reaches
  fly: 560, // how fast the hook goes, pixels per second
  pull: 300, // how fast it pulls you
  rest: 0.3, // seconds before the next shot
};
export const HOOK_NAME = 'Hookshot';
// how often a chest also holds the blueprint, until you have it
export const HOOK_DROP = { chest: 0.06, cache: 0.25 };
export const wantsHook = (run) => !run.hookshot && !run.blueprints?.includes('hookshot');

const mid = (p) => [p.x + p.w / 2, p.y + p.h / 2];
const grabs = (c) => isSolid(c) || c === T.PLAT;

// What the hook touches at a point: a wall, floor or ceiling, or the board of a ledge.
function touch(g, x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), c = g.tile(tx, ty);
  if (isSolid(c)) return { tx, ty };
  return c === T.PLAT && y - ty * TILE < 4 ? { tx, ty, plat: true } : null;
}

export function dropHook(p) {
  if (!p.hook) return;
  p.hook = null;
  p.hookCd = HOOK.rest;
}

function fire(g) {
  const p = g.player;
  if (!g.run.hookshot) return g.warnOnce('hook', `The mouse wheel fires a hookshot, once you have one. Find its blueprint in a chest and build it at the workbench (Engineering ${HOOK.level}).`);
  if (g.lvl.puzzle) return g.popup('No hookshot in puzzle rooms', p.x + 5, p.y - 12, '#c9ced8');
  const [x, y] = mid(p);
  const a = mouse.active ? Math.atan2(mouse.y + g.camY - y, mouse.x + g.camX - x) : g.aim ?? (p.face > 0 ? 0 : Math.PI);
  p.hook = { mode: 'out', x, y, dx: Math.cos(a), dy: Math.sin(a), far: 0 };
  sfx('hookFire');
}

// Runs before you move. True: the hook is pulling you, so nothing else moves you.
export function updateHook(g, dt, stunned) {
  const p = g.player;
  p.hookCd = Math.max(0, (p.hookCd || 0) - dt);
  if (g.run.noclip || p.down || stunned) { dropHook(p); return false; }
  const click = input.hit('hook');
  let h = p.hook;
  if (!h) {
    if (!click || p.hookCd > 0) return false;
    fire(g);
    h = p.hook;
    if (!h) return false;
  } else if (click) { dropHook(p); return false; }

  const [cx, cy] = mid(p);
  if (h.mode === 'out') {
    for (let left = HOOK.fly * dt; left > 0; left -= 2) {
      h.x += h.dx * 2;
      h.y += h.dy * 2;
      h.far += 2;
      const on = touch(g, h.x, h.y);
      if (on) {
        Object.assign(h, { mode: 'pull', on, stuck: 0 });
        // coming from below, a ledge pulls you up onto it
        h.onto = !!on.plat && p.y + p.h > on.ty * TILE + 2;
        // the top block of a wall, hit from the side: aim for its edge, so you end up on top
        const { tx, ty } = on, side = Math.floor((h.x - h.dx * 2) / TILE) !== tx;
        if (!on.plat && side && !g.solid(tx, ty - 1) && !g.solid(tx, ty - 2)) h.edge = ty * TILE;
        g.burst(h.x, h.y, '#c9ced8', 4, 50);
        sfx('hookGrab');
        Object.assign(p, { climb: false, hang: null, drop: false, dodgeT: 0, slide: 0, cling: false, dashed: false, dig: null, jumpBuf: 0, coyote: 0 });
        g.unduck();
        break;
      }
      if (h.far >= HOOK.range) { h.mode = 'back'; break; }
    }
    if (h.mode !== 'pull') return false;
  }
  if (h.mode === 'back') {
    // met nothing: it reels back in
    const dx = cx - h.x, dy = cy - h.y, d = Math.hypot(dx, dy), step = HOOK.fly * 1.5 * dt;
    if (d <= step) { dropHook(p); return false; }
    h.x += (dx / d) * step;
    h.y += (dy / d) * step;
    return false;
  }

  // ---- pulling
  if (!grabs(g.tile(h.on.tx, h.on.ty))) { dropHook(p); return false; } // dug away or opened
  const jump = input.hit('jump') || input.hit(split() ? 'leap' : 'up');
  if (jump || input.hit('dodge')) {
    dropHook(p);
    if (!jump) return false; // the roll starts as usual
    p.vy = -g.animal.jump * g.items.jump * 0.8;
    p.onGround = false;
    sfx('jump');
    return false;
  }
  const gx = h.x, gy = h.onto ? h.on.ty * TILE - p.h / 2 - 0.5 : h.edge !== undefined ? h.edge + p.h / 2 : h.y;
  const dx = gx - cx, dy = gy - cy, d = Math.hypot(dx, dy), v = Math.min(HOOK.pull, d / dt);
  let there = h.there || d < 1.5;
  if (!there) {
    const x0 = p.x, y0 = p.y;
    p.vx = (dx / d) * v;
    p.vy = (dy / d) * v;
    if (Math.abs(dx) > 3) p.face = dx > 0 ? 1 : -1;
    g.moveBody(p, dt);
    // up against the surface, or something in the way
    h.stuck = Math.hypot(p.x - x0, p.y - y0) < HOOK.pull * dt * 0.25 ? h.stuck + dt : 0;
    there = h.stuck > 0.05;
  }
  if (!there) return true;
  h.there = true;
  p.vx = 0;
  p.vy = 0;
  if (h.onto && d < 3) { p.onGround = true; dropHook(p); return true; }
  // the top of the wall is right there: up you go
  const dir = h.dx > 0 ? 1 : -1, ledge = !p.onGround && g.ledgeAt(dir);
  if (ledge) { p.hang = { ...ledge, dir, t: 0.22 }; dropHook(p); return true; }
  if (!input.down('hook') || p.onGround) dropHook(p);
  return true;
}

// The chain and its claw, for you and for your teammates (h: {x, y} of the hook).
export function drawHook(ctx, x, y, h) {
  const dx = h.x - x, dy = h.y - y, d = Math.hypot(dx, dy);
  if (d < 2) return;
  const ux = dx / d, uy = dy / d;
  for (let i = 3; i < d - 2; i++) {
    ctx.fillStyle = Math.floor(i / 2) % 2 ? '#8d96a8' : '#4a5064';
    ctx.fillRect(Math.round(x + ux * i), Math.round(y + uy * i), 1, 1);
  }
  const put = (f, s, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(h.x + ux * f - uy * s), Math.round(h.y + uy * f + ux * s), 1, 1); };
  for (const [f, s, c] of [[-3, 0, '#c9ced8'], [-2, 0, '#c9ced8'], [-2, -1, '#8d96a8'], [-2, 1, '#8d96a8'], [-1, -2, '#c9ced8'], [-1, 2, '#c9ced8'], [0, -2, '#f2f4f8'], [0, 2, '#f2f4f8'], [-1, 0, '#8d96a8']]) put(f, s, c);
}
