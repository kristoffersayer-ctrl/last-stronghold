// Bullets and the brass they leave behind. A bullet is a solid jacketed round
// (brass body, copper nose, dark outline) with a thin streak fading out behind
// it, and no glow (Kris's pick). Drawn once per angle and then reused.
import { makeCanvas } from '../art.js';
import { shade } from './core.js';

const DARK = '#1a1220', STEPS = 32;
const LOOKS = {
  own: { body: '#e0a840', tip: '#c8683a', line: '#ffc858' },
  foe: { body: '#e8584a', tip: '#8a1e2a', line: '#ff5a4a' }, // incoming fire is always red
  fmj: { body: '#fff0b0', tip: '#58b8e8', line: '#a8ecff' },
};
const SIZES = [[1.1, 1.05, 5], [2.5, 1.05, 13], [3.5, 1.05, 18]]; // half length, half width, streak: pellet, round, rifle round
const made = new Map();
function art(who, size, step) {
  const key = `${who}${size},${step}`;
  let c = made.get(key), x;
  if (c) return c;
  const k = LOOKS[who], [len, r, tail] = SIZES[size], m = Math.ceil(len + tail) + 2, n = m * 2 + 1;
  const a = (step / STEPS) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), up = ca < 0 ? -1 : 1; // the highlight stays on top
  [c, x] = makeCanvas(n, n);
  const put = (i, j, col, al = 1) => { x.globalAlpha = al; x.fillStyle = col; x.fillRect(i, j, 1, 1); };
  const body = (i, j) => { // u runs from tail to nose, v across
    const u = (i - m) * ca + (j - m) * sa, v = (-(i - m) * sa + (j - m) * ca) * up + 0.5; // (half a pixel over: an even two pixels thick)
    if (u < -len || u > len || Math.abs(v) > (u > len - 1.2 ? 0.55 : r)) return null;
    return shade(u > len - 2.1 ? k.tip : k.body, v < 0 ? 0.35 : -0.12);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = body(i, j), u = (i - m) * ca + (j - m) * sa, v = (-(i - m) * sa + (j - m) * ca) * up + 0.5, f = 1 + (u + len) / tail; // f: 0 at the streak's end, 1 at the bullet
    if (q) put(i, j, q);
    else if (u < -len && f > 0 && v <= (f > 0.65 ? 0.6 : 0) && v > -1) put(i, j, k.line, 0.08 + f * 0.72);
    else if (body(i - 1, j) || body(i + 1, j) || body(i, j - 1) || body(i, j + 1)) put(i, j, DARK);
  }
  made.set(key, c);
  return c;
}
export function drawBullet(ctx, b) {
  const step = Math.round((Math.atan2(b.vy, b.vx) / (Math.PI * 2)) * STEPS) & (STEPS - 1);
  const c = art(b.friendly ? (b.fmj ? 'fmj' : 'own') : 'foe', b.small ? 0 : b.pierce ? 2 : 1, step);
  ctx.drawImage(c, Math.round(b.x) - (c.width >> 1), Math.round(b.y) - (c.height >> 1));
}

// ---------------------------------------------------------------- spent cases
// Every shot throws its empty case up and back out of the gun. It tumbles,
// bounces once or twice, lies there a moment and is gone.
const CASE_LIFE = 1.8, MAX_CASES = 48;
export function eject(list, x, y, face, cls) {
  if (list.length >= MAX_CASES) list.shift();
  list.push({ x, y, vx: -face * (35 + Math.random() * 45), vy: -130 - Math.random() * 50, t: CASE_LIFE, spin: Math.random() * 4, shell: cls === 'shotgun', long: cls === 'rifle' || cls === 'heavy' });
}
export function updateCases(list, dt, floorAt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    if ((c.t -= dt) <= 0) { list.splice(i, 1); continue; }
    if (c.rest) { if (!floorAt(c.x, c.y + 2, c.y)) c.rest = false; else continue; }
    c.vy += 620 * dt;
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    if (floorAt(nx, c.y, c.y)) c.vx *= -0.4; else c.x = nx;
    if (floorAt(c.x, ny + (c.vy > 0 ? 1 : 0), c.y)) {
      if (c.vy > 0) { c.y = Math.floor((ny + 1) / 16) * 16 - 1; if (c.vy < 60) { c.rest = true; c.spin = 0; } }
      c.vy *= -0.38; c.vx *= 0.55;
    } else c.y = ny;
    if (!c.rest) c.spin += dt * 22;
  }
}
export function drawCases(ctx, list) {
  for (const c of list) {
    const n = c.shell || c.long ? 5 : 4, f = Math.floor(c.spin) % 4, x = Math.round(c.x), y = Math.round(c.y), a = c.shell ? '#d84a3a' : '#f0c050', b = c.shell ? '#f0c050' : '#a8702a';
    ctx.globalAlpha = Math.min(1, c.t * 4);
    const put = (i, col) => { // lying, leaning, upright, leaning the other way
      ctx.fillStyle = col;
      const o = i - (n >> 1);
      if (f === 0) ctx.fillRect(x + o, y - 1, 1, 2);
      else if (f === 2) ctx.fillRect(x - 1, y + o, 2, 1);
      else ctx.fillRect(x + o, y + (f === 1 ? o : -o), 1, 2);
    };
    for (let i = 0; i < n; i++) put(i, i ? a : b);
  }
  ctx.globalAlpha = 1;
}
