// Bullets and the brass they leave behind. Bullets are solid little shapes with
// a dark outline, no glow; each look is drawn once per angle and then reused.
import { makeCanvas } from '../art.js';
import { shade } from './core.js';

export const BULLET_NAMES = ['Brass round', 'Tracer', 'Big slug', 'Round shot'];
export const rounds = { style: 0 };
const DARK = '#1a1220', BRASS = '#e0a840', COPPER = '#c8683a', STEEL = '#aab2c2';

// Each look gives the colour at (u, v): u runs along the flight from tail to
// nose, v across it; k.len and k.r are half the length and half the width.
const SHAPES = [
  { // a jacketed round: brass case end, copper nose
    box: [5, 2], at(u, v, k) {
      const r = u > k.len - 2.6 ? (k.len - u) * 0.62 : k.r;
      if (u < -k.len || u > k.len || Math.abs(v) > r) return null;
      const c = u > k.len - 3.2 ? k.tip : k.body;
      return shade(c, v < -0.4 ? 0.4 : v > 0.6 ? -0.3 : 0.08);
    },
  },
  { // a hot line that thins out behind
    box: [11, 1.2], trail: true, at(u, v, k) {
      const q = (u + k.len) / (2 * k.len); // 0 tail, 1 nose
      if (q < 0 || q > 1 || Math.abs(v) > 0.35 + q * 0.75) return null;
      return [q > 0.72 ? '#fff4d0' : k.line, q > 0.72 ? 1 : 0.12 + q];
    },
  },
  { // a fat cartoon slug
    box: [6, 3], at(u, v, k) {
      const r = u > k.len - 4 ? Math.sqrt(Math.max(0, 1 - ((u - k.len + 4) / 4) ** 2)) * k.r : k.r;
      if (u < -k.len || u > k.len || Math.abs(v) > r) return null;
      if (u < -k.len + 2) return shade(k.band, v < 0 ? 0.25 : -0.2);
      return v < -k.r * 0.35 && v > -k.r * 0.8 && u < k.len - 2 ? '#ffffff' : shade(k.metal, v < 0 ? 0.15 : -0.28);
    },
  },
  { // a plain round shot
    box: [2, 2], at(u, v, k) {
      if (Math.hypot(u, v) > k.r) return null;
      return u * 0 + v < -0.2 ? shade(k.ball, 0.5) : k.ball;
    },
  },
];
const LOOKS = {
  own: { body: BRASS, tip: COPPER, line: '#ffc858', metal: STEEL, band: BRASS, ball: '#f0c050' },
  foe: { body: '#e8584a', tip: '#8a1e2a', line: '#ff5a4a', metal: '#d84a48', band: '#6a1a2a', ball: '#ff5a4a' }, // incoming fire is always red
  fmj: { body: '#fff0b0', tip: '#58b8e8', line: '#a8ecff', metal: '#f0d070', band: '#58b8e8', ball: '#a8ecff' },
};
const SIZES = [ // [half length, half width] for pellets, normal rounds, rifle rounds
  [[1.6, 1.3], [3.6, 1.6], [4.9, 1.6]],
  [[4, 1], [8, 1], [11, 1]],
  [[2.6, 2.1], [4.6, 2.7], [6, 2.7]],
  [[1, 1.5], [1, 2.3], [1, 2.9]],
];
const made = new Map();
function art(style, who, size, step) {
  const key = (((style * 3 + size) * 3 + ['own', 'foe', 'fmj'].indexOf(who)) << 5) | step;
  let c = made.get(key), x;
  if (c) return c;
  const s = SHAPES[style], [len, r] = SIZES[style][size], k = { ...LOOKS[who], len, r }, n = Math.ceil(len + 3) * 2 + 1, m = n >> 1;
  const a = (step / 32) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), flip = ca < 0 ? -1 : 1; // keep the highlight on top
  [c, x] = makeCanvas(n, n);
  const at = (i, j) => s.at((i - m) * ca + (j - m) * sa, (-(i - m) * sa + (j - m) * ca) * flip, k);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = at(i, j);
    if (q) { x.globalAlpha = Array.isArray(q) ? Math.min(1, q[1]) : 1; x.fillStyle = Array.isArray(q) ? q[0] : q; }
    else if (!s.trail && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) { x.globalAlpha = 1; x.fillStyle = DARK; }
    else continue;
    x.fillRect(i, j, 1, 1);
  }
  made.set(key, c);
  return c;
}
export function drawBullet(ctx, b, style = rounds.style) {
  const step = Math.round((Math.atan2(b.vy, b.vx) / (Math.PI * 2)) * 32) & 31;
  const c = art(style, b.friendly ? (b.fmj ? 'fmj' : 'own') : 'foe', b.small ? 0 : b.pierce ? 2 : 1, step);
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
