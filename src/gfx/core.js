// Shared parts of the enhanced graphics (src/gfx/): the level in use, colour
// and noise helpers, sprite shading, cast shadows and the light map.
// Level 0 is the original look; the game never calls in here at level 0.
import { makeCanvas } from '../art.js';

export const GFX_NAMES = ['Today', 'Light', 'Medium', 'High', 'Ultra'];
export const gfx = { level: 3 };

// ---------------------------------------------------------------- colour and noise
export const hash = (a, b, s = 0) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const rgbCache = new Map();
export function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); rgbCache.set(hex, (c = [n >> 16, (n >> 8) & 255, n & 255])); }
  return c;
}
const hx = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => hx(v + (q[i] - v) * k)).join(''); };
export const shade = (c, k) => (k < 0 ? mix(c, '#0c0818', -k) : mix(c, '#fff6d8', k)); // shadows lean cool, highlights warm
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;

// Smooth value noise that repeats every `per` cells.
export function vnoise(x, y, per, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const m = (v) => ((v % per) + per) % per, s = (t) => t * t * (3 - 2 * t);
  const a = hash(m(xi), m(yi), seed), b = hash(m(xi + 1), m(yi), seed), c = hash(m(xi), m(yi + 1), seed), d = hash(m(xi + 1), m(yi + 1), seed);
  const u = s(fx), v = s(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ---------------------------------------------------------------- sprites
// Shades a flat sprite from its own outline: lit from the top left, darker
// underneath, and softened corners on the outline.
const polished = [null, null, new WeakMap(), new WeakMap(), new WeakMap()];
export function polish(img, level = gfx.level) {
  if (level < 2 || !img.getContext) return img;
  const cache = polished[level];
  let out = cache.get(img);
  if (out) return out;
  const w = img.width, h = img.height;
  const [c, x] = makeCanvas(w, h);
  x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, w, h), a = id.data, src = a.slice();
  const solid = (px, py) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return 0;
    const i = (py * w + px) * 4;
    return src[i + 3] > 200 && !(src[i] === 26 && src[i + 1] === 18 && src[i + 2] === 32) ? 1 : 0;
  };
  const opaque = (px, py) => px >= 0 && py >= 0 && px < w && py < h && src[(py * w + px) * 4 + 3] > 200;
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4;
      if (solid(px, py)) {
        let k = (0.5 - py / h) * 0.1;
        if (!solid(px, py - 1)) k += 0.2; else if (level > 2 && !solid(px, py - 2)) k += 0.09;
        if (!solid(px - 1, py)) k += 0.06;
        if (!solid(px, py + 1)) k -= 0.24; else if (level > 2 && !solid(px, py + 2)) k -= 0.11;
        if (!solid(px + 1, py)) k -= 0.1;
        if (level > 3) k += (hash(px, py, 5) - 0.5) * 0.07;
        const t = k > 0 ? [255, 246, 216] : [20, 12, 44];
        k = Math.min(0.5, Math.abs(k));
        for (let q = 0; q < 3; q++) a[i + q] = src[i + q] + (t[q] - src[i + q]) * k;
      } else if (level > 2 && !opaque(px, py) && src[i + 3] === 0) {
        // smooth the staircase: a faint pixel in each inner corner of the outline
        const n = opaque(px - 1, py) || opaque(px + 1, py), v = opaque(px, py - 1) || opaque(px, py + 1);
        if (n && v) { a[i] = 26; a[i + 1] = 18; a[i + 2] = 32; a[i + 3] = 110; }
      }
    }
  x.putImageData(id, 0, 0);
  cache.set(img, c);
  cache.set(c, c); // never shade twice
  return c;
}

// A sprite's solid silhouette in one colour (for cast shadows and reflections).
const sil = new WeakMap();
export function silhouette(img, color = '#0a0618') {
  let c = sil.get(img);
  if (c) return c;
  let x;
  [c, x] = makeCanvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  sil.set(img, c);
  return c;
}

// ---------------------------------------------------------------- light
// A soft round glow in one colour, drawn once per colour and stretched to size.
const glows = new Map();
export function glow(color) {
  let c = glows.get(color);
  if (c) return c;
  let x;
  [c, x] = makeCanvas(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [s, a] of [[0, 1], [0.18, 0.78], [0.4, 0.4], [0.65, 0.14], [0.85, 0.03], [1, 0]]) g.addColorStop(s, rgba(color, a));
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  glows.set(color, c);
  return c;
}
// Add a glow straight onto the picture.
export function addGlow(ctx, x, y, r, color, a) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Slow, small, smooth flicker: never a flash (about +-5%).
export const flicker = (t, ph) => 1 + Math.sin(t * 3.1 + ph) * 0.03 + Math.sin(t * 5.3 + ph * 2.7) * 0.02;

// Light map: start from an ambient colour, add coloured lights, then multiply
// the whole picture by it. `lit` holds the lights alone (Ultra uses it for
// relief and bloom).
export class LightMap {
  begin(W, H, ambient) {
    if (!this.c || this.c.width !== W || this.c.height !== H) [this.c, this.x] = makeCanvas(W, H);
    const x = this.x;
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    x.fillStyle = ambient;
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    x.imageSmoothingEnabled = true;
  }
  // poly: optional outline of the area the light can reach (Ultra's wall shadows)
  add(px, py, r, color, a = 1, poly = null) {
    const x = this.x;
    if (px < -r || py < -r || px > this.c.width + r || py > this.c.height + r) return;
    x.globalAlpha = Math.min(1, a);
    if (poly) {
      x.save();
      x.beginPath();
      for (let i = 0; i < poly.length; i += 2) x.lineTo(poly[i], poly[i + 1]);
      x.clip();
    }
    x.drawImage(glow(color), px - r, py - r, r * 2, r * 2);
    if (poly) x.restore();
  }
  apply(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.c, 0, 0);
    ctx.restore();
  }
}

// Soft bloom: the picture's bright parts, shrunk and stretched back, added on top.
let bl = null;
export function bloom(ctx, W, H, amount = 0.35) {
  const w = W >> 2, h = H >> 2;
  if (!bl || bl[0].width !== w || bl[0].height !== h) bl = makeCanvas(w, h);
  const [c, x] = bl;
  x.globalCompositeOperation = 'source-over';
  x.imageSmoothingEnabled = true;
  x.drawImage(ctx.canvas, 0, 0, w, h);
  x.globalCompositeOperation = 'multiply'; // squaring twice leaves only the bright parts
  x.drawImage(c, 0, 0);
  x.drawImage(c, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = amount;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, 0, 0, w, h, 0, 0, W, H);
  ctx.restore();
}
