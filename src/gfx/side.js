// Enhanced graphics for the side-on levels (levels 1-4; 0 is the original
// look, drawn in game.js). Solid tiles, their edges and the still decoration
// are baked into 128 px chunks that rebuild themselves when a tile changes.
//   1 Light   textured tiles with real edges, soft corner shading, a cleaner sky
//   2 Medium  + room backdrops with windows, decoration, lamps, shaded sprites
//   3 High    + coloured light, sunbeams, more parallax, things that move
//   4 Ultra   + walls that cast shadows, lit relief, fog, reflections, bloom
import { makeCanvas, painter } from '../art.js';
import { T, TILE, CW, CH, isSolid } from '../levelgen.js';
import { gfx, hash, mix, shade, rgba, rgb, vnoise, polish, addGlow, flicker, LightMap, bloom } from './core.js';

const RW = CW * TILE, RH = CH * TILE; // one room in pixels
const N = 8, CP = N * TILE; // chunk size in tiles and pixels
const TAU = Math.PI * 2;

// Per phase, by the theme's backStyle: lamp type and light colours.
const MOOD = {
  sky: { amb: '#e4ecf8', sun: '#fff0b0', beam: '#fff2b8', mote: '#fffbe0' },
  awning: { amb: '#dcc8b8', sun: '#ffd890', beam: '#ffe0a0', mote: '#fff0c8', lamp: 'lantern', lampCol: '#ffb454' },
  stone: { amb: '#a898b8', sun: '#ffb878', beam: '#ffb070', mote: '#ffd8b0', lamp: 'lamp', lampCol: '#ffb860' },
  brick: { amb: '#6a70a8', sun: '#a8b8ff', beam: '#90a8f0', mote: '#b8c4f0', lamp: 'sconce', lampCol: '#ff9a48' },
  dungeon: { amb: '#5c5660', sun: '#ffb060', beam: '#7fb0a0', mote: '#ffc890', lamp: 'sconce', lampCol: '#ff8c38' },
};

// ---------------------------------------------------------------- surfaces
// Gentle per-pixel grain plus broad light and dark patches over a texture.
function grain(c, x, amt, broad, seed = 0) {
  const w = c.width, h = c.height, id = x.getImageData(0, 0, w, h), a = id.data;
  for (let y = 0; y < h; y++)
    for (let q = 0; q < w; q++) {
      const i = (y * w + q) * 4;
      if (!a[i + 3]) continue;
      const k = 1 + (hash(q, y, seed) - 0.5) * amt + (vnoise(q / 16, y / 16, w / 16, seed + 1) - 0.5) * broad;
      a[i] *= k; a[i + 1] *= k; a[i + 2] *= k;
    }
  x.putImageData(id, 0, 0);
}

// Courses of cut stone (or brick). Repeats across the canvas width.
function courses(x, W, H, heights, wMin, wMax, col, L, seed, soft = 1) {
  const R = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); if (a + w > W) x.fillRect(a - W, b, w, h); };
  let y = 0;
  for (let r = 0; y < H; r++) {
    const h = Math.min(heights[r % heights.length], H - y);
    const start = Math.floor(hash(r, 1, seed) * wMax);
    let q = 0;
    while (q < W) {
      let w = wMin + Math.floor(hash(q, r, seed + 2) * (wMax - wMin + 1));
      if (W - q - w < wMin) w = W - q;
      const k = hash(q, r, seed + 3) - 0.5, tone = k < 0 ? mix(col.base, col.dk, -k * 0.7 * soft) : mix(col.base, col.hi, k * 0.6 * soft);
      const a = (start + q) % W;
      R(a, y, w, h, tone);
      R(a, y, w - 1, 1, mix(tone, col.hi, 0.5 * soft)); // lit top edge
      R(a, y, 1, h - 1, mix(tone, col.hi, 0.25 * soft));
      R(a + w - 1, y, 1, h, mix(tone, col.dk, 0.75 * soft)); // joints
      R(a, y + h - 1, w, 1, mix(tone, col.dk, 0.9 * soft));
      if (L > 1 && h > 4) {
        R(a + 1, y + h - 2, w - 2, 1, mix(tone, col.dk, 0.35 * soft));
        const z = hash(q, r, seed + 4);
        if (z < 0.2 && w > 7) { const cx = a + 2 + Math.floor(z * 20); R(cx, y + 1, 1, 2, mix(tone, col.dk, 0.7 * soft)); R(cx + 1, y + 3, 1, Math.min(2, h - 4), mix(tone, col.dk, 0.7 * soft)); }
        else if (z > 0.8) R(a + 1 + Math.floor((z - 0.8) * 20), y + 2, 2, 1, mix(tone, col.dk, 0.45 * soft));
        else if (z > 0.66 && col.moss) { R(a, y, 3, 1, col.moss); R(a + 1, y + 1, 1, 1, col.moss); }
      }
      q += w;
    }
    y += h;
  }
}

// 64 x 64 repeating textures, one per solid material.
function surface(kind, th, L) {
  const [c, x] = makeCanvas(64, 64);
  const { R, D } = painter(x);
  const col = { base: th.rock, dk: th.rockDk, hi: th.rockHi };
  let g = 0.06 + L * 0.015, b = 0.14;
  switch (kind) {
    case 'hedge': {
      R(0, 0, 64, 64, mix(th.rockDk, th.rock, 0.25));
      const leaf = (i, dx, dy, tone) => { // a small leaf clump, drawn across the seams
        const px = Math.floor(hash(i, 1, 7) * 64), py = Math.floor(hash(i, 2, 7) * 64), w = 2 + Math.floor(hash(i, 3, 7) * 3);
        for (const ox of [0, -64]) for (const oy of [0, -64]) R(px + dx + ox, py + dy + oy, w, 2, tone);
      };
      for (let i = 0; i < 230; i++) leaf(i, 0, 0, mix(th.rockDk, th.rock, 0.5 + hash(i, 4) * 0.5));
      for (let i = 230; i < 400; i++) { leaf(i, 0, 1, mix(th.rockDk, th.rock, 0.3)); leaf(i, 0, 0, mix(th.rock, th.rockHi, 0.25 + hash(i, 5) * 0.75)); }
      if (L > 1) for (let i = 400; i < 440; i++) leaf(i, 0, 0, mix(th.rockHi, '#e8f890', 0.4));
      if (L > 2) for (let i = 0; i < 7; i++) { const px = 3 + Math.floor(hash(i, 8) * 58), py = 3 + Math.floor(hash(i, 9) * 58); R(px - 1, py, 3, 1, '#f4f0ff'); R(px, py - 1, 1, 3, '#f4f0ff'); R(px, py, 1, 1, '#ffd23f'); }
      b = 0.22;
      break;
    }
    case 'crate':
      for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) { // sixteen different crates
        const px = tx * 16, py = ty * 16, v = hash(tx, ty, 3), base = v < 0.5 ? mix(th.rock, th.rockDk, v * 0.5) : mix(th.rock, th.rockHi, (v - 0.5) * 0.6);
        for (let i = 0; i < 4; i++) {
          const t = shade(base, (hash(tx * 4 + i, ty, 5) - 0.5) * 0.16);
          R(px, py + i * 4, 16, 4, t); R(px, py + i * 4, 16, 1, mix(t, th.rockHi, 0.35)); R(px, py + i * 4 + 3, 16, 1, mix(t, th.rockDk, 0.75));
          for (let k = 0; k < L + 1; k++) R(px + Math.floor(hash(i, k, tx * 9 + ty) * 12), py + i * 4 + 1 + (k & 1), 3, 1, mix(t, th.rockDk, 0.35)); // wood grain
        }
        const kind2 = Math.floor(v * 97) % 4, br = mix(base, th.rockHi, 0.3), bd = mix(base, th.rockDk, 0.85);
        if (kind2 < 2) for (let i = 1; i < 15; i++) { const yy = kind2 ? 15 - i : i; R(px + i, py + yy - 1, 1, 2, br); R(px + i, py + yy + 1, 1, 1, bd); }
        else if (kind2 === 2) { R(px + 6, py, 4, 16, br); R(px + 10, py, 1, 16, bd); }
        R(px, py, 16, 2, br); R(px, py + 14, 16, 2, mix(base, th.rockDk, 0.5)); R(px, py, 2, 16, br); R(px + 14, py, 2, 16, mix(base, th.rockDk, 0.4));
        R(px, py + 15, 16, 1, th.rockDk); R(px + 15, py, 1, 16, th.rockDk);
        if (L > 1) { for (const [a, e] of [[0, 0], [13, 0], [0, 13], [13, 13]]) { R(px + a, py + e, 3, 3, '#6a5c50'); R(px + a, py + e, 3, 1, '#9a8a78'); R(px + a + 1, py + e + 1, 1, 1, '#3a302a'); } } // iron corners
        if (L > 2 && kind2 === 3) { D(px + 8, py + 8, 2, mix(base, th.rockDk, 0.6)); R(px + 6, py + 5, 1, 1, bd); R(px + 8, py + 4, 1, 1, bd); R(px + 10, py + 5, 1, 1, bd); } // a paw stamp
      }
      break;
    case 'stone': courses(x, 64, 64, [8, 9, 7, 8], 9, 17, col, L, 11); break;
    case 'block': courses(x, 64, 64, [8], 14, 18, { ...col, hi: mix(th.rockHi, '#8a8ab0', 0.3) }, L, 21); break;
    case 'rough': courses(x, 64, 64, [7, 5, 8, 6, 6], 7, 15, { ...col, moss: th.moss }, L, 31, 1.15); g += 0.05; break;
    case 'brick': courses(x, 64, 64, [4], 8, 8, { base: th.brick, dk: th.brickDk, hi: mix(th.brick, '#fff0d0', 0.45) }, L, 41); break;
    case 'dirt':
      R(0, 0, 64, 64, th.dirt);
      for (let i = 0; i < 90; i++) { const px = Math.floor(hash(i, 1, 51) * 64), py = Math.floor(hash(i, 2, 51) * 64), w = 2 + Math.floor(hash(i, 3, 51) * 3); R(px, py, w, 1, mix(th.dirt, th.dirtDk, 0.5 + hash(i, 4) * 0.5)); if (i % 3 === 0) R(px, py - 1, w, 1, shade(th.dirt, 0.12)); }
      for (let i = 0; i < 10 + L * 5; i++) { const px = 1 + Math.floor(hash(i, 5, 51) * 60), py = 1 + Math.floor(hash(i, 6, 51) * 60), s = mix(th.dirt, '#b8b0a8', 0.45); R(px, py, 3, 2, s); R(px, py, 2, 1, shade(s, 0.3)); R(px, py + 2, 3, 1, th.dirtDk); } // pebbles
      b = 0.24;
      break;
    case 'clay':
      for (let y = 0; y < 64; y += 4) { const t = mix(th.clay, th.clayDk, hash(y, 1, 61) * 0.45); R(0, y, 64, 4, t); R(0, y, 64, 1, shade(t, 0.14)); R(0, y + 3, 64, 1, mix(t, th.clayDk, 0.8)); }
      for (let i = 0; i < 14; i++) { const px = Math.floor(hash(i, 2, 61) * 60), py = Math.floor(hash(i, 3, 61) * 56); R(px, py, 1, 4, th.clayDk); R(px + 1, py + 4, 1, 3, th.clayDk); }
      break;
    case 'concrete':
      R(0, 0, 64, 64, '#7c7c84');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const px = i * 16, py = j * 16; R(px, py, 16, 1, '#a4a4ac'); R(px, py, 1, 16, '#96969e'); R(px, py + 15, 16, 1, '#55555d'); R(px + 15, py, 1, 16, '#55555d'); R(px + 3, py + 12, 2, 2, '#5a4026'); R(px + 11, py + 3, 2, 2, '#5a4026'); const k = Math.floor(hash(i, j, 71) * 5); R(px + 4 + k, py + 5, 1, 2, '#4c4c54'); R(px + 5 + k, py + 7, 2, 1, '#4c4c54'); R(px + 7 + k, py + 8, 1, 2, '#4c4c54'); }
      b = 0.2;
      break;
  }
  grain(c, x, g, b, kind.length);
  return c;
}

// ---------------------------------------------------------------- backdrops
// Each room gets one of a few back walls. Windows are real holes: what shows
// through them is the sky or the tunnel beyond, which moves more slowly.
function arch(x, cx, top, w, bottom, hole = true) {
  const r = w / 2;
  const row = (y, half) => (hole ? x.clearRect(cx - half, y, half * 2, 1) : x.fillRect(cx - half, y, half * 2, 1));
  for (let y = 0; y < r; y++) row(top + y, Math.round(Math.sqrt(r * r - (r - y) * (r - y))));
  for (let y = top + r; y < bottom; y++) row(y, r);
}
function frame(x, cx, top, w, bottom, col, hi, dk) { // an arch with a dressed stone surround
  x.fillStyle = dk; arch(x, cx, top - 5, w + 10, bottom + 3, false);
  x.fillStyle = col; arch(x, cx, top - 4, w + 8, bottom + 2, false);
  x.fillStyle = hi; x.fillRect(cx - w / 2 - 4, top + w / 2, 1, bottom - top - w / 2);
  for (let y = top + w / 2; y < bottom; y += 6) { x.fillStyle = dk; x.fillRect(cx - w / 2 - 4, y, 4, 1); x.fillRect(cx + w / 2, y, 4, 1); }
  x.fillStyle = hi; x.fillRect(cx - w / 2 - 6, bottom, w + 12, 2);
  x.fillStyle = dk; x.fillRect(cx - w / 2 - 6, bottom + 2, w + 12, 1);
  arch(x, cx, top, w, bottom);
}

function rooms(th, L) {
  const st = th.backStyle, out = [];
  const nv = L > 1 ? 4 : 2;
  for (let v = 0; v < nv; v++) {
    const [c, x] = makeCanvas(RW, RH);
    const { R, D } = painter(x);
    const back = th.back, dk = th.backDk, md = th.backMid || mix(back, dk, 0.4), hi = shade(back, 0.16);
    const open = []; // windows, for the light that falls through them
    const win = (cx, top, w, bottom) => { frame(x, cx, top, w, bottom, mix(back, dk, 0.45), hi, shade(dk, -0.3)); open.push([cx, top, w, bottom]); };
    if (st === 'sky') {
      if (L > 1) { // things standing in the meadow behind each room, hazy with distance
        const hz = (q, k = 0.42) => mix(q, '#b8e0f0', k);
        if (v === 1 || v === 3) { // a tree
          const tx = v === 1 ? 62 : 138;
          R(tx - 4, 88, 8, 72, hz('#7a5636')); R(tx - 4, 88, 2, 72, hz('#a07a50')); R(tx + 2, 100, 9, 3, hz('#7a5636'));
          for (let i = 0; i < 46; i++) { const a = hash(i, v) * TAU, q = Math.sqrt(hash(i, v, 2)) * 34, lx = tx + Math.cos(a) * q * 1.25, ly = 66 + Math.sin(a) * q * 0.85; D(Math.round(lx), Math.round(ly), 7, hz(mix('#3f8a3a', '#8fd070', hash(i, 3) * 0.5 + (66 - ly) / 90 + 0.1))); }
          if (L > 2) for (let i = 0; i < 60; i++) { const a = hash(i, v, 9) * TAU, q = Math.sqrt(hash(i, v, 8)) * 36; R(Math.round(tx + Math.cos(a) * q * 1.3), Math.round(62 + Math.sin(a) * q * 0.85), 2, 1, hz('#b8e880', 0.3)); }
        }
        if (v !== 1) { // a fence
          for (let px = 20; px < 190; px += 22) { R(px, 138, 4, 22, hz('#c8a070', 0.5)); R(px, 138, 1, 22, hz('#f0d0a0', 0.5)); }
          R(16, 143, 176, 3, hz('#c8a070', 0.5)); R(16, 151, 176, 3, hz('#b08858', 0.5));
        }
        for (let i = 0; i < 9; i++) { const bx = 24 + Math.floor(hash(i, v, 4) * 160), r = 5 + Math.floor(hash(i, v, 5) * 7); D(bx, 160, r, hz('#4f9a48')); D(bx - 1, 158, r - 3, hz('#7cc064')); } // bushes
      }
    } else if (st === 'awning') {
      // heavy canvas: broad soft folds, never a fine grid
      for (let px = 0; px < RW; px++) { const k = 0.5 + 0.5 * Math.sin((px / RW) * TAU * 6 + Math.sin((px / RW) * TAU * 2) * 0.8); R(px, 0, 1, RH, mix(back, dk, k * (L > 1 ? 0.62 : 0.45))); }
      if (L > 1) {
        if (v === 1 || v === 2) { win(v === 1 ? 104 : 60, 44, 44, 104); if (v === 2) win(146, 44, 44, 104); }
        if (v === 3 || v === 0) { // shelves of wares
          for (const sy of [84, 116]) { const sx = v ? 34 : 96; R(sx, sy, 64, 3, mix(back, '#8a5a30', 0.5)); R(sx, sy + 3, 64, 1, mix(dk, '#5a3a20', 0.5)); for (let i = 0; i < 7; i++) { const z = hash(i, sy, v), q = ['#c86a50', '#7a9a6a', '#d8b060', '#7a8ab8'][Math.floor(z * 4)]; const hh = 5 + Math.floor(z * 7); R(sx + 3 + i * 9, sy - hh, 6, hh, mix(back, q, 0.5)); R(sx + 3 + i * 9, sy - hh, 2, hh, mix(back, q, 0.3)); R(sx + 4 + i * 9, sy - hh - 2, 4, 2, mix(back, q, 0.6)); } }
        }
      }
    } else {
      const col = { base: back, dk, hi };
      if (st === 'stone') courses(x, RW, RH, [10, 11, 9, 10], 14, 26, col, L, 101 + v, 0.8);
      else if (st === 'brick') courses(x, RW, RH, [8], 14, 20, { ...col, hi: mix(back, '#8088b8', 0.35) }, L, 111 + v, 0.85);
      else courses(x, RW, RH, [9, 7, 10, 8, 6], 9, 20, { ...col, moss: th.moss }, L, 121 + v, 0.85);
      if (L > 1 && st === 'stone') {
        for (const px of [20, 180]) { R(px - 5, 16, 11, 144, mix(back, dk, 0.5)); R(px - 5, 16, 3, 144, hi); R(px + 4, 16, 2, 144, shade(dk, -0.15)); R(px - 8, 16, 17, 6, hi); R(px - 8, 22, 17, 2, shade(dk, -0.15)); R(px - 8, 152, 17, 8, mix(back, dk, 0.3)); } // columns
        if (v === 1) win(100, 44, 48, 124); else if (v === 2) { win(66, 52, 32, 116); win(134, 52, 32, 116); }
        else if (v === 3) { R(70, 60, 60, 60, shade(dk, -0.25)); R(72, 62, 56, 56, mix(back, dk, 0.7)); D(100, 88, 20, mix(back, dk, 0.3)); D(100, 88, 16, mix(back, dk, 0.75)); for (let i = 0; i < 8; i++) D(100 + Math.round(Math.cos(i * TAU / 8) * 12), 88 + Math.round(Math.sin(i * TAU / 8) * 12), 2, hi); D(100, 88, 4, hi); } // a carved rosette
        if (L > 2 || v === 0) for (let k = 0; k < 2; k++) { const px = k ? 168 : 34; for (let i = 0; i < 90; i++) { const ly = 18 + i * 1.2, lx = Math.round(px + Math.sin(i * 0.17 + k + v) * 4); R(lx, Math.round(ly), 1, 2, mix('#4a5a38', back, 0.3)); if (hash(i, k, v) < 0.85 - i * 0.006) { const o = i % 2 ? -3 : 1; R(lx + o, Math.round(ly), 3, 2, mix('#3f7038', back, 0.22)); R(lx + o, Math.round(ly), 2, 1, mix('#7aa858', back, 0.2)); } } } // ivy
      } else if (L > 1 && st === 'brick') {
        for (const px of [22, 178]) { R(px - 7, 16, 14, 144, mix(back, dk, 0.35)); R(px - 7, 16, 3, 144, shade(back, 0.14)); R(px + 5, 16, 2, 144, shade(dk, -0.25)); R(px - 10, 16, 20, 7, shade(back, 0.1)); R(px - 10, 23, 20, 2, shade(dk, -0.3)); R(px - 10, 150, 20, 10, mix(back, dk, 0.2)); R(px - 10, 150, 20, 1, shade(back, 0.2)); }
        if (v === 1) win(100, 40, 38, 122); else if (v === 2) { win(66, 48, 24, 112); win(100, 40, 24, 112); win(134, 48, 24, 112); }
        if (v === 0 || v === 3) for (const bx of v ? [56, 124] : [88]) { // a royal banner
          R(bx - 2, 36, 28, 2, '#8a7440'); for (let i = 0; i < 24; i++) { const len = 62 + (i < 12 ? i : 24 - i) * 0.8; R(bx + i, 38, 1, Math.round(len), mix('#6a1c34', i % 8 < 3 ? '#8a2a44' : '#441024', 0.5)); } R(bx, 42, 24, 1, '#a88a48'); D(bx + 12, 66, 5, '#a88a48'); R(bx + 9, 57, 2, 4, '#a88a48'); R(bx + 12, 56, 2, 4, '#a88a48'); R(bx + 15, 57, 2, 4, '#a88a48');
        }
      } else if (L > 1) {
        if (v === 1) { win(100, 56, 56, 158); } else if (v === 2) { win(62, 70, 36, 158); win(140, 70, 36, 158); } // tunnel mouths
        if (v === 2 || v === 3) for (const [cx, w] of v === 2 ? [[62, 36], [140, 36]] : [[100, 64]]) { // cell bars
          if (v === 3) { R(cx - 36, 62, 72, 98, shade(dk, -0.35)); R(cx - 32, 66, 64, 94, '#120d0a'); }
          for (let i = -w / 2 + 3; i < w / 2; i += 7) { R(cx + i, v === 3 ? 66 : 72, 2, 92, '#3a342c'); R(cx + i, v === 3 ? 66 : 72, 1, 92, '#5a5246'); } R(cx - w / 2, 110, w, 3, '#3a342c'); R(cx - w / 2, 110, w, 1, '#5a5246');
        }
        for (let k = 0; k < 3; k++) { const px = 24 + Math.floor(hash(k, v, 6) * 140); for (let i = 0; i < 40; i++) if (hash(i, k, v) < 0.5 - i * 0.01) R(px + (i % 3), 18 + i, 2, 1, mix(th.moss, back, 0.35)); } // damp streaks
      }
    }
    if (st !== 'sky') {
      grain(c, x, L > 2 ? 0.07 : 0.05, 0.1, 9);
    }
    out.push({ c, open });
  }
  return out;
}

// Under a real ceiling the wall falls into shade (and the Market hangs a
// valance). Tall halls skip it halfway up.
function trim(th, L) {
  const [c, x] = makeCanvas(RW, 64), { R } = painter(x), d = 0.1 + L * 0.03;
  const back = th.back, dk = th.backDk;
  if (th.backStyle === 'awning' && L > 1) {
        for (let i = 0; i < 12; i++) { const px = i * 16; for (let y = 0; y < 12; y++) { const w = y < 8 ? 16 : 16 - (y - 7) * 3; R(px + (16 - w) / 2, 16 + y, w, 1, i % 2 ? mix(back, '#fff4dc', 0.4) : mix(back, th.accent, 0.42)); } } // a scalloped valance
        R(0, 16, RW, 2, mix(dk, '#8a3a2a', 0.5));
  }
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, `rgba(14,8,30,${d * 1.5})`);
  g.addColorStop(1, 'rgba(14,8,30,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, RW, 64);
  return c;
}

// The far layers, 384 wide and seamless. f is how fast each one moves.
function layers(th, L) {
  const W = 384, H = 264, st = th.backStyle, out = [];
  const make = (f, fn, drift = 0) => { const [c, x] = makeCanvas(W, H); fn(painter(x), x); out.push({ c, f, drift }); };
  const ridge = (x, base, amp, k, col, hi, s) => { for (let px = 0; px < W; px++) { const q = (px / W) * TAU, h = Math.round(base - amp * (Math.sin(q * k + s) * 0.6 + Math.sin(q * (k * 2 + 1) + s * 3) * 0.3 + Math.sin(q * 11 + s) * 0.1)); x.fillStyle = col; x.fillRect(px, h, 1, H - h); x.fillStyle = hi; x.fillRect(px, h, 1, 2); } };
  const cloud = (D, R, cx, cy, w, c1, c2) => { // puffs on a flat base
    for (const o of [0, -W]) { for (const [c, dy] of [[c2, 2], [c1, 0]]) for (let i = 0; i < 8; i++) { const u = i / 7, q = Math.round((0.35 + Math.sin(u * Math.PI) * (0.5 + hash(i, cx) * 0.5)) * w * 0.17); D(Math.round(cx + o + u * w), cy - Math.round(q * 0.6) + dy, q, c); } }
  };
  if (st === 'dungeon') {
    if (L > 1) make(0.35, ({ R, D }) => { // the next tunnel: pillars, and far torches
      R(0, 0, W, H, '#14100c');
      for (let i = 0; i < 6; i++) { const px = i * 64; R(px, 0, 18, H, '#241c15'); R(px, 0, 3, H, '#34291e'); R(px + 15, 0, 3, H, '#1a140e'); for (let y = 6; y < H; y += 12) R(px, y, 18, 1, '#1a140e'); if (L > 2) { const ty = 90 + (i % 2) * 70; for (const [r, a] of [[16, 0.1], [10, 0.16], [5, 0.3]]) D(px + 40, ty, r, rgba('#ff9a3e', a)); R(px + 39, ty - 2, 3, 4, '#ffc860'); R(px + 40, ty + 2, 1, 5, '#3a2a1a'); } }
    });
    return out;
  }
  const night = st === 'brick';
  make(0, ({ R }, x) => { // the sky itself
    const g = x.createLinearGradient(0, 0, 0, 216);
    const top = night ? '#10143a' : st === 'stone' ? '#4a5490' : th.skyTop, bot = night ? '#54447c' : st === 'awning' ? '#ffe6c0' : st === 'sky' ? '#dff4ff' : th.skyBot;
    g.addColorStop(0, top); if (st === 'stone') g.addColorStop(0.55, '#c07a90'); g.addColorStop(1, bot);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (night) for (let i = 0; i < 90; i++) R(Math.floor(hash(i, 1, 81) * W), Math.floor(hash(i, 2, 81) * 150), 1, 1, hash(i, 3) > 0.75 ? '#ffffff' : '#8a90c8');
  });
  if (st === 'sky' || L > 2) make(0.06, ({ R, D }, x) => { // clouds
    const a = night ? ['#2c2c58', '#242450'] : st === 'stone' ? ['#f0b090', '#b87888'] : ['#ffffff', '#dceef8'];
    for (const [cx, cy, w] of [[20, 62, 78], [150, 96, 54], [236, 48, 92], [340, 84, 46]]) { cloud(D, R, cx, cy, w, ...a); for (const o of [0, -W]) x.clearRect(cx + o - 30, cy + 4, w + 60, 30); }
  }, 3);
  if (L > 1) make(0.12, (p, x) => {
    const c1 = st === 'sky' ? mix(th.far, '#a8dcf0', 0.35) : night ? '#262452' : st === 'stone' ? '#8a6a90' : mix(th.far, '#ffe8c8', 0.35);
    ridge(x, 158, 22, 2, c1, shade(c1, 0.2), 1);
    if (st !== 'sky') for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { // roofs stepping down the hill
      const px = i * 43 + Math.floor(hash(i, k, 92) * 16), w = 20 + Math.floor(hash(i, k, 93) * 14), top = 168 + k * 30 + Math.floor(hash(i, k, 94) * 14), c = shade(c1, -0.07 - k * 0.07);
      p.R(px, top, w, H - top, c); for (let q = 0; q < w / 2; q++) p.R(px - 2 + q, top - Math.round(q * 0.6), w + 4 - q * 2, 1, night ? shade(c, 0.08) : mix(c, '#b85a48', 0.3)); p.R(px + 6, top + 6, 3, 4, night || st === 'stone' ? '#ffc870' : shade(c, -0.25)); p.R(px + w - 8, top + 6, 3, 4, shade(c, -0.25));
    }
  });
  if (L > 2) make(0.2, ({ R, D }, x) => {
    const c1 = st === 'sky' ? mix(th.mid, '#a8dcb0', 0.45) : night ? '#1c1a40' : st === 'stone' ? '#5c4a70' : mix(th.mid, '#f0c898', 0.5), h1 = shade(c1, 0.16);
    if (st === 'sky') ridge(x, 192, 12, 3, c1, h1, 2);
    if (st === 'sky') { // a distant farm
      for (let i = 0; i < 26; i++) { const px = Math.floor(hash(i, 1, 91) * W), r = 4 + Math.floor(hash(i, 2, 91) * 6); D(px, 190, r, mix(c1, '#4f9a5a', 0.35)); D(px - 1, 188, r - 3, h1); }
      R(210, 166, 34, 24, '#c07868'); for (let i = 0; i < 12; i++) R(208 + i, 166 - i, 38 - i * 2, 1, '#98605c'); R(222, 176, 10, 14, '#8a5450'); R(250, 158, 10, 32, '#d8d8d0'); D(255, 158, 5, '#a8b0b8');
    } else for (let i = 0; i < 7; i++) { // rooftops and towers
      const px = i * 55 + Math.floor(hash(i, 4, 91) * 18), w = 16 + Math.floor(hash(i, 5, 91) * 18), top = 118 + Math.floor(hash(i, 6, 91) * 46);
      R(px, top, w, H - top, c1); R(px, top, 2, H - top, h1);
      if (st === 'awning') for (let k = 0; k < w / 2; k++) R(px - 2 + k, top - k, w + 4 - k * 2, 1, mix(c1, '#b86a58', 0.5)); else for (let k = 0; k < w; k += 6) R(px + k, top - 4, 4, 4, c1);
      for (let wy = top + 10; wy < 190; wy += 16) R(px + 5 + (wy % 7), wy, 3, 5, st === 'awning' ? '#8a6a5a' : '#ffc060');
    }
  });
  return out;
}

// ---------------------------------------------------------------- everything for one theme
let art = null;
function artFor(th) {
  const L = gfx.level, key = `${th.backStyle}|${L}`;
  if (art?.key === key) return art;
  const mats = {};
  for (const k of [th.rockStyle, 'dirt', 'clay', 'brick']) mats[k] = surface(k, th, L);
  if (th.t > 0.5) mats.concrete = surface('concrete', th, L);
  art = { key, mats, rooms: rooms(th, L), trim: trim(th, L), layers: layers(th, L), chunks: new Map(), mood: MOOD[th.backStyle] };
  return art;
}

// ---------------------------------------------------------------- tiles
// Secret rooms must look exactly like blank rock until one is opened, so the
// whole renderer reads the grid through here.
function reader(g) {
  const lvl = g.lvl, W = lvl.width, H = lvl.height, grid = g.grid, shut = new Set();
  for (const sc of lvl.secrets || []) {
    if (!sc.open && sc.door.some(([x, y]) => g.tile(x, y) !== T.SECRET)) sc.open = true;
    if (!sc.open) shut.add(sc.cell);
  }
  return (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return T.VOID;
    if (shut.size && x % CW && y % CH && shut.has(Math.floor(y / CH) * lvl.cols + Math.floor(x / CW))) return T.VOID;
    return grid[y * W + x];
  };
}
const SOLID_LOOK = (c) => isSolid(c) && c !== T.LAVA;

// What grows, hangs or lies at an open tile (the same every time).
function decorAt(at, x, y, st, L) {
  if (at(x, y) !== T.AIR) return null;
  const z = hash(x, y, 301), dens = [0, 0.25, 0.5, 0.68, 0.85][L], under = at(x, y + 1), over = at(x, y - 1);
  if ((under === T.ROCK || under === T.DIRT || under === T.BRICK) && z < dens) return { floor: true, v: hash(x, y, 302), dirt: under === T.DIRT };
  if (L > 1 && (over === T.ROCK || over === T.BRICK) && z < dens * 0.62) return { floor: false, v: hash(x, y, 303), left: SOLID_LOOK(at(x - 1, y)), right: SOLID_LOOK(at(x + 1, y)) };
  return null;
}

function drawDecor(R, D, d, px, py, st, th, L, t) {
  const v = d.v, b = py + 16, sw = (k, ph = 0) => (L > 2 ? Math.round(Math.sin(t * 1.3 + px * 0.05 + ph) * k) : 0), i8 = Math.floor(v * 8);
  const tuft = (n, hi, lo, hh) => { for (let i = 0; i < n; i++) { const q = Math.floor(hash(i, px, py) * 14), h = 2 + Math.floor(hash(i, px, py + 1) * hh); R(px + q, b - h, 1, h, lo); R(px + q + sw(1, i), b - h - 1, 1, 2, hi); } };
  if (d.floor) {
    if (st === 'sky' || st === 'stone' || d.dirt) {
      const g1 = st === 'sky' ? '#8ce06a' : th.grass, g2 = st === 'sky' ? '#3a9a3e' : th.grassDk;
      if (st === 'sky' || d.dirt || v < 0.4) tuft(3 + L * 2, g1, g2, 2 + L);
      if (st === 'sky' && L > 1 && v > 0.45) for (let i = 0; i < 1 + (i8 & 1); i++) { const q = px + 3 + i * 7, h = 5 + ((i8 + i) % 3); R(q, b - h, 1, h, g2); R(q - 1 + sw(1, i), b - h - 1, 3, 1, v > 0.75 ? '#ffffff' : '#ffb0d0'); R(q + sw(1, i), b - h - 2, 1, 3, v > 0.75 ? '#ffffff' : '#ffb0d0'); R(q + sw(1, i), b - h - 1, 1, 1, '#ffd23f'); }
    }
    if (st === 'awning' && !d.dirt) { if (v < 0.35) for (let i = 0; i < 5; i++) R(px + i * 3, b - 1 - (i % 2), 4, 1, i % 2 ? '#e0c060' : '#b8943c'); else if (L > 1 && v < 0.55) { R(px + 4, b - 8, 8, 8, '#a8583a'); R(px + 4, b - 8, 2, 8, '#c8744e'); R(px + 3, b - 9, 10, 2, '#c8744e'); if (v < 0.45) { for (let i = 0; i < 5; i++) D(px + 4 + i * 2 + sw(1, i), b - 12 - (i % 2) * 2, 2, i % 2 ? '#5aa04a' : '#3f8038'); } } else if (L > 1 && v < 0.7) { D(px + 5, b - 4, 4, '#cdbb88'); D(px + 10, b - 3, 3, '#b8a674'); R(px + 4, b - 9, 2, 2, '#8a7a50'); } }
    if (st === 'stone' && !d.dirt && v >= 0.4) { if (v < 0.6) for (let i = 0; i < 4; i++) R(px + Math.floor(hash(i, px, 5) * 14), b - 1 - (i === 2 ? 1 : 0), 2, 1, ['#c8703a', '#d89a4a', '#a85038'][i % 3]); else if (L > 1 && v < 0.75) { R(px + 5, b - 3, 6, 3, '#8a8690'); R(px + 4, b - 9, 8, 6, '#a8a4ac'); R(px + 4, b - 9, 2, 6, '#c4c0c6'); R(px + 3, b - 10, 10, 2, '#c4c0c6'); for (let i = 0; i < 5; i++) { D(px + 4 + i * 2 + sw(1, i), b - 12 - (i % 2), 1, '#4f8a44'); if (i % 2) R(px + 4 + i * 2 + sw(1, i), b - 14, 2, 2, '#e88aa8'); } } }
    if ((st === 'brick' || st === 'dungeon') && !d.dirt) {
      if (v < 0.35) for (let i = 0; i < 3 + L; i++) { const q = px + Math.floor(hash(i, px, 7) * 13), h = 1 + Math.floor(hash(i, py, 8) * 2); R(q, b - h, 3, h, mix(th.rock, th.rockHi, hash(i, 9) * 0.6)); R(q, b - h, 2, 1, th.rockHi); }
else if (L > 1 && v < 0.5) for (const [q, h] of [[4, 6], [9, 4]]) { R(px + q - 1, b - 1, 4, 1, '#b8b098'); R(px + q, b - h, 2, h, '#d8d0b8'); R(px + q, b - h, 1, h, '#f0e8d0'); R(px + q, b - h - 2, 1, 2, '#ffc050'); R(px + q, b - h - 3, 1, 1, '#ff8a3a'); } // candles
      else if (L > 1 && v < 0.66 && st === 'dungeon') { R(px + 4, b - 6, 6, 4, '#b8ad94'); R(px + 5, b - 2, 4, 2, '#a89d84'); R(px + 4, b - 6, 5, 1, '#d8cdb4'); R(px + 5, b - 4, 1, 2, '#1a1220'); R(px + 8, b - 4, 1, 2, '#1a1220'); } // a skull
      else if (v < 0.8 && st === 'dungeon') for (let i = 0; i < 6; i++) R(px + i * 3 - 1, b - 1 - (i % 3 === 1 ? 1 : 0), 3, 2, i % 2 ? th.moss : shade(th.moss, 0.12));
    }
    return;
  }
  // hanging from the ceiling
  const strand = (q, len, col, hi, wob) => { for (let i = 0; i < len; i++) { const o = sw(wob * i / len, q * 0.3); R(px + q + o, py + i, 1, 1, col); if (i % 3 === 1) R(px + q + o + (i % 2 ? 1 : -1), py + i, 1, 1, hi); } };
  if (st === 'sky' || st === 'stone') for (let i = 0; i < 1 + L; i++) strand(1 + ((i8 * 3 + i * 5) % 14), 5 + ((i8 + i * 7) % (4 + L * 3)), st === 'sky' ? '#3f8f3a' : '#3a6a38', st === 'sky' ? '#8cd868' : '#6a9a50', 2);
  else if (st === 'awning') { if (v < 0.6) for (let i = 0; i < 16; i++) { const y = py + Math.round(Math.sin((i / 16) * Math.PI) * 4); R(px + i, y, 1, 1, '#7a5a3a'); if (i % 5 < 3) R(px + i, y + 1, 1, 5 - Math.abs((i % 5) - 1) * 2 + sw(0.6, i), ['#c8604a', '#e0b050', '#5a8ab0', '#6a9a5a'][(Math.floor(i / 5) + i8) % 4]); } else for (let i = 0; i < 3; i++) { R(px + 3 + i * 5, py, 1, 3, '#7a5a3a'); D(px + 3 + i * 5 + sw(1, i), py + 5, 2, ['#c8a04a', '#a85a40', '#d8c8a0'][i]); } }
  else if (d.left || d.right) { // cobwebs fill the corners
    for (let i = 0; i < 11; i++) { const w = 11 - i, q = d.left ? px : px + 16 - w; if (i % 3 === 0) R(q, py + i, w, 1, 'rgba(220,216,230,0.28)'); R(d.left ? px + w : px + 15 - w, py + i, 1, 1, 'rgba(220,216,230,0.4)'); }
  } else if (v < 0.5) { const q = px + 4 + i8, len = 8 + i8 * 2; for (let i = 0; i < len; i += 3) { const o = sw(2 * i / len); R(q + o, py + i, 2, 2, '#6a6672'); R(q + o + (i % 2), py + i + 2, 1, 1, '#3a3844'); } if (v < 0.2) { const o = sw(2); R(q - 2 + o, py + len, 6, 2, '#5a5662'); R(q - 2 + o, py + len, 1, 5, '#5a5662'); R(q + 3 + o, py + len, 1, 5, '#5a5662'); } }
  else if (L > 2) for (let i = 0; i < 4; i++) { const h = 2 + Math.floor(hash(i, px, 3) * 6); R(px + 1 + i * 4, py, 3, 1, th.rockDk); R(px + 2 + i * 4, py, 1, h, th.rock); }
}

// Edges: a lit top, shaded sides and underside, rounded corners, and grass,
// leaves or chips that spill over the edge, by material.
function drawSolid(x, R, a, at, c, tx, ty, px, py, th, L) {
  const mat = c === T.ROCK || c === T.SECRET ? a.mats[th.rockStyle] : c === T.DIRT ? a.mats.dirt : c === T.CLAY ? a.mats.clay : c === T.BRICK ? a.mats.brick : c === T.CONCRETE ? a.mats.concrete : null;
  if (!mat) return false;
  x.drawImage(mat, (((tx % 4) + 4) % 4) * 16, (((ty % 4) + 4) % 4) * 16, 16, 16, px, py, 16, 16);
  const same = (q) => SOLID_LOOK(q);
  const u = !same(at(tx, ty - 1)), d = !same(at(tx, ty + 1)), l = !same(at(tx - 1, ty)), r = !same(at(tx + 1, ty));
  const hedge = th.rockStyle === 'hedge' && (c === T.ROCK || c === T.SECRET), dirt = c === T.DIRT;
  const w = L > 1 ? 3 : 2, dark = (q) => `rgba(12,6,26,${q})`, lite = (q) => `rgba(255,244,214,${q})`;
  if (d) for (let i = 0; i < w; i++) R(px, py + 15 - i, 16, 1, dark(0.34 - i * 0.1));
  if (r) for (let i = 0; i < w - 1; i++) R(px + 15 - i, py, 1, 16, dark(0.28 - i * 0.11));
  if (l) R(px, py, 1, 16, lite(0.16));
  if (u && !dirt) { R(px, py, 16, 1, lite(hedge ? 0.3 : 0.34)); if (L > 1) R(px, py + 1, 16, 1, lite(0.13)); }
  if (c === T.SECRET) { // still a little off: a bevelled edge and a hairline seam
    R(px, py, 16, 1, th.rockHi); R(px, py, 1, 16, th.rockHi); R(px, py + 15, 16, 1, th.rockDk); R(px + 15, py, 1, 16, th.rockDk);
    R(px + 4, py + 3, 1, 3, th.rockDk); R(px + 5, py + 6, 1, 2, th.rockDk); R(px + 6, py + 8, 2, 1, th.rockDk); R(px + 8, py + 9, 1, 3, th.rockDk); R(px + 11, py + 4, 2, 1, th.rockHi);
    return true;
  }
  if (hedge) { // leaves break up the outline
    for (let i = 0; i < 6; i++) {
      const q = Math.floor(hash(i, tx, ty) * 14), t1 = mix(th.rock, th.rockHi, 0.3 + hash(i, ty, tx) * 0.7), t2 = mix(th.rockDk, th.rock, 0.3);
      if (u) { R(px + q, py - 1 - (i % 2), 3, 2, t1); if (L > 1 && i < 3) R(px + q + 1, py - 2 - (i % 2), 1, 1, th.rockHi); }
      if (l && i % 2) R(px - 1, py + q, 2, 2, t1);
      if (r && i % 2) R(px + 15, py + q, 2, 2, t2);
      if (d) R(px + q, py + 15, 2, 1 + (i % 2), t2);
    }
  } else if (c !== T.BRICK && c !== T.CONCRETE && !dirt) { // worn corners
    for (const [on, qx] of [[l, 0], [r, 15]]) if (on) { if (u) x.clearRect(px + qx, py, 1, 1); if (d) x.clearRect(px + qx, py + 15, 1, 1); }
    if (L > 1 && u && hash(tx, ty, 8) < 0.5) { const q = 2 + Math.floor(hash(tx, ty, 9) * 10); R(px + q, py, 2, 1, dark(0.3)); }
    if (L > 1 && u && (th.backStyle === 'stone' || th.backStyle === 'dungeon') && hash(tx, ty, 12) < 0.45) { const m = th.moss || th.grass; for (let i = 0; i < 9; i++) R(px + i + 3, py, 1, 1 + Math.floor(hash(i, tx, ty) * 3), i % 2 ? m : shade(m, 0.15)); }
  }
  if (dirt && at(tx, ty - 1) === T.AIR) { // turf
    for (let i = 0; i < 16; i++) { const h = 3 + Math.floor(hash(i, tx, ty) * (L > 1 ? 4 : 3)); R(px + i, py, 1, h, i % 3 ? th.grass : mix(th.grass, th.grassDk, 0.4)); R(px + i, py + h, 1, 1, th.grassDk); }
    R(px, py, 16, 1, shade(th.grass, 0.28));
    if (L > 1) for (let i = 0; i < 5; i++) R(px + Math.floor(hash(i, ty, tx) * 16), py - 1, 1, 1, th.grass);
  }
  return true;
}

function plank(R, px, py, tx, ty, at, th, L) { // one-way ledge
  const t = shade(th.plank, (hash(tx, ty, 2) - 0.5) * 0.14), hi = shade(t, 0.3), end = (q) => at(q, ty) !== T.PLAT;
  R(px, py, 16, 5, t); R(px, py, 16, 1, hi); R(px, py + 3, 16, 1, mix(t, th.plankDk, 0.5)); R(px, py + 4, 16, 1, th.plankDk);
  for (let i = 0; i < 3; i++) R(px + 1 + Math.floor(hash(i, tx, ty) * 11), py + 1 + (i % 2), 3, 1, mix(t, th.plankDk, 0.4));
  R(px + 7 + Math.floor(hash(tx, ty, 4) * 3), py, 1, 5, th.plankDk);
  R(px + 2, py + 1, 1, 1, '#d8d4cc'); R(px + 13, py + 1, 1, 1, '#d8d4cc');
  for (const [on, q] of [[end(tx - 1), 2], [end(tx + 1), 11]]) if (on || L < 2) { R(px + q, py + 5, 3, 3, th.plankDk); if (L > 1) { R(px + q, py + 5, 1, 5, mix(t, th.plankDk, 0.5)); R(px + q + 1, py + 8, 1, 1, th.plankDk); } }
  R(px, py + 5, 16, 1, 'rgba(12,6,26,0.25)'); if (L > 1) R(px, py + 6, 16, 2, 'rgba(12,6,26,0.12)');
}

function ladder(R, px, py, tx, ty, th, L) {
  const hi = shade(th.plank, 0.25);
  R(px + 4, py, 1, 16, 'rgba(12,6,26,0.22)'); R(px + 14, py, 1, 16, 'rgba(12,6,26,0.22)');
  for (const q of [2, 12]) { R(px + q, py, 2, 16, th.plank); R(px + q, py, 1, 16, hi); R(px + q + 1, py, 1, 16, mix(th.plank, th.plankDk, 0.5)); }
  for (let y = 2; y < 16; y += 5) { R(px + 4, py + y, 8, 1, hi); R(px + 4, py + y + 1, 8, 1, th.plank); R(px + 4, py + y + 2, 8, 1, 'rgba(12,6,26,0.4)'); if (L > 1) { R(px + 3, py + y, 1, 2, '#d8d0c0'); R(px + 12, py + y, 1, 2, '#d8d0c0'); } }
}

function lampAt(at, x, y, m) { // the same spots the dungeon torches have always used
  if (!m.lamp || y < 1 || ((x * 31 + y * 17) % 23 !== 0 && (gfx.level < 3 || (x * 13 + y * 29) % 37 !== 0))) return false;
  return at(x, y) === T.AIR && at(x, y + 1) === T.AIR && SOLID_LOOK(at(x, y + 2));
}

function lampBase(R, px, py, kind) {
  if (kind === 'sconce') { R(px + 6, py + 11, 4, 2, '#2a2520'); R(px + 7, py + 13, 2, 3, '#2a2520'); R(px + 7, py + 8, 2, 4, '#6a4a2c'); R(px + 7, py + 8, 1, 4, '#8a6a40'); }
  else { const c = kind === 'lamp' ? '#3a3844' : '#5a4030'; R(px + 7, py + (kind === 'lamp' ? 12 : -4), 2, kind === 'lamp' ? 4 : 7, c); R(px + 4, py + 2, 8, 2, c); R(px + 4, py + 11, 8, 2, c); R(px + 4, py + 2, 1, 10, c); R(px + 11, py + 2, 1, 10, c); R(px + 5, py + 4, 6, 7, '#ffd890'); R(px + 6, py + 5, 4, 5, '#fff2c8'); }
}

// One baked chunk. Every material shares the same corner shading on the wall
// behind it, so rooms look set into the rock.
function bake(g, a, at, cx, cy) {
  const th = g.theme, L = gfx.level, st = th.backStyle;
  const c = document.createElement('canvas');
  c.width = c.height = CP;
  const x = c.getContext('2d', { willReadFrequently: L > 3 }); // Ultra reads it back for the relief
  const { R, D } = painter(x);
  const x0 = cx * N, y0 = cy * N;
  const each = (fn) => { for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) fn(x0 + i, y0 + j, i * 16, j * 16, at(x0 + i, y0 + j)); };
  if (st !== 'sky') each((tx, ty, px, py, q) => {
    if (isSolid(q)) return;
    const s = (dx, dy) => SOLID_LOOK(at(tx + dx, ty + dy)), n = L > 2 ? 9 : L > 1 ? 7 : 5, k = 0.1 + 0.035 * L;
    for (let i = 0; i < n; i++) {
      const f = k * (1 - i / n);
      if (s(0, -1)) R(px, py + i, 16, 1, `rgba(12,6,26,${f * 1.5})`);
      if (s(-1, 0)) R(px + i, py, 1, 16, `rgba(12,6,26,${f * 1.1})`);
      if (s(1, 0) && i < n - 2) R(px + 15 - i, py, 1, 16, `rgba(12,6,26,${f * 0.7})`);
      if (s(0, 1) && i < 4) R(px, py + 15 - i, 16, 1, `rgba(12,6,26,${f * 0.8})`);
    }
  });
  const m = a.mood;
  if (L > 1) each((tx, ty, px, py) => { if (lampAt(at, tx, ty, m)) lampBase(R, px, py, m.lamp); });
  if (L < 3) each((tx, ty, px, py) => { const d = decorAt(at, tx, ty, st, L); if (d) drawDecor(R, D, d, px, py, st, th, L, 0); });
  let solidOnly = null;
  each((tx, ty, px, py, q) => {
    if (q === T.VOID) R(px, py, 16, 16, th.rockDk);
    else if (q === T.PLAT) plank(R, px, py, tx, ty, at, th, L);
    else if (q === T.LADDER) ladder(R, px, py, tx, ty, th, L);
    else if (q === T.AIR || q === T.LAVA) return;
    else if (!drawSolid(x, R, a, at, q, tx, ty, px, py, th, L)) x.drawImage(polish(g.tiles[q]), px, py);
  });
  if (L > 3) { // relief: where the surface turns toward the light, for lamps to catch
    const id = x.getImageData(0, 0, CP, CP), s = id.data, W4 = CP * 4;
    const [rc, rx] = makeCanvas(CP, CP), o = rx.createImageData(CP, CP), q = o.data;
    const lum = (i) => s[i] * 0.3 + s[i + 1] * 0.59 + s[i + 2] * 0.11;
    for (let y = 1; y < CP - 1; y++) for (let p = 1; p < CP - 1; p++) {
      const i = y * W4 + p * 4;
      if (s[i + 3] < 250) continue;
      const k = (lum(i) - lum(i + W4)) + (lum(i) - lum(i + 4)) * 0.6;
      if (k > 9 && SOLID_LOOK(at(x0 + (p >> 4), y0 + (y >> 4)))) { const v = Math.min(0.55, k / 120); q[i] = s[i] + (255 - s[i]) * 0.3; q[i + 1] = s[i + 1] + (255 - s[i + 1]) * 0.3; q[i + 2] = s[i + 2] + (255 - s[i + 2]) * 0.3; q[i + 3] = 255 * v; }
    }
    rx.putImageData(o, 0, 0);
    solidOnly = rc;
  }
  return { c, relief: solidOnly };
}

function chunkAt(g, a, at, cx, cy) {
  const key = cx * 4096 + cy;
  let h = 7;
  for (let j = -2; j <= N + 1; j++) for (let i = -2; i <= N + 1; i++) h = (Math.imul(h, 31) + at(cx * N + i, cy * N + j)) | 0;
  let q = a.chunks.get(key);
  if (!q || q.h !== h) q = Object.assign(bake(g, a, at, cx, cy), { h });
  a.chunks.delete(key); // newest last
  a.chunks.set(key, q);
  if (a.chunks.size > 30) a.chunks.delete(a.chunks.keys().next().value);
  return q;
}

const roomLook = (a, rx, ry) => a.rooms[Math.floor(hash(rx, ry, 401) * 0.9999 * a.rooms.length)];

// ---------------------------------------------------------------- the frame
// Everything behind the characters. ctx is already moved to world space.
export function drawBack(g, ctx, camX, camY, W, H) {
  const th = g.theme, L = gfx.level, a = artFor(th), at = (a.at = reader(g)), t = g.t, st = th.backStyle, m = a.mood;
  if (a.lvl !== g.lvl) { a.lvl = g.lvl; a.chunks.clear(); }
  ctx.save();
  ctx.translate(camX, camY);
  const spanY = Math.max(1, g.lvl.height * TILE - H);
  for (const q of a.layers) {
    const w = q.c.width, o = (((camX * q.f - (L > 2 ? t * q.drift : 0)) % w) + w) % w, oy = -Math.round((camY / spanY) * 40 * Math.min(1, q.f * 5));
    for (let x = -Math.round(o); x < W; x += w) ctx.drawImage(q.c, x, oy);
  }
  if (st === 'sky' || (L > 1 && st !== 'dungeon')) { // sun or moon
    const sx = Math.round(W * 0.74), sy = st === 'stone' ? 130 : 58, n = L > 1 ? 1 : 0.6;
    if (st !== 'awning') { addGlow(ctx, sx, sy, 70 * n, m.sun, 0.55); ctx.fillStyle = st === 'brick' ? '#e8ecff' : '#fff8d8'; ctx.beginPath(); ctx.arc(sx, sy, st === 'brick' ? 9 : 11, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  if (L > 3 && st === 'sky') for (let i = 0; i < 4; i++) { const bx = camX + ((t * (9 + i) + i * 97) % (W + 40)) - 20, by = camY + 44 + i * 13 + Math.sin(t + i) * 4, f = Math.round(Math.sin(t * 5 + i * 2)); ctx.fillStyle = '#4a6a80'; ctx.fillRect(Math.round(bx) - 3, Math.round(by) - f, 3, 1); ctx.fillRect(Math.round(bx), Math.round(by), 1, 1); ctx.fillRect(Math.round(bx) + 1, Math.round(by) - f, 3, 1); }

  const rx0 = Math.floor(camX / RW), rx1 = Math.floor((camX + W) / RW), ry0 = Math.floor(camY / RH), ry1 = Math.floor((camY + H) / RH);
  for (let ry = ry0; ry <= ry1; ry++) for (let rx = rx0; rx <= rx1; rx++) {
    ctx.drawImage(roomLook(a, rx, ry).c, rx * RW, ry * RH);
    if (st === 'sky') continue;
    const shut = (y) => isSolid(at(rx * CW + 3, y)) || isSolid(at(rx * CW + 8, y));
    if (shut(ry * CH)) ctx.drawImage(a.trim, rx * RW, ry * RH);
  }
  if (L > 2) { // light falling in through the windows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ry = ry0; ry <= ry1; ry++) for (let rx = rx0; rx <= rx1; rx++) for (const [wx, top, w] of st === 'dungeon' ? [] : roomLook(a, rx, ry).open) {
      const px = rx * RW + wx - w / 2, py = ry * RH + top + w / 3, hh = RH - top - w / 3, sl = hh * 0.55, al = (st === 'brick' ? 0.42 : 0.26) * (1 + Math.sin(t * 0.5 + rx * 2 + ry) * 0.12);
      const gr = ctx.createLinearGradient(0, py, 0, py + hh);
      gr.addColorStop(0, rgba(m.beam, 0)); gr.addColorStop(0.16, rgba(m.beam, al)); gr.addColorStop(1, rgba(m.beam, 0));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + w, py); ctx.lineTo(px + w + sl + 10, py + hh); ctx.lineTo(px + sl - 6, py + hh); ctx.fill();
    }
    ctx.restore();
  }
  if (L > 3 && th.t > 0.4) { // low fog along the floors, behind the walls
    const f = fog(st === 'brick' ? '#98a4d8' : st === 'stone' ? '#e8c0b0' : '#9aa89a');
    ctx.globalAlpha = 0.55;
    for (let ry = ry0; ry <= ry1; ry++) for (let k = 0; k < 2; k++) { const o = (t * (k ? 5 : -3) + k * 90 + ry * 50) % 256; for (let x = Math.floor((camX - o) / 256) * 256 + o; x < camX + W; x += 256) ctx.drawImage(f, Math.round(x), (ry + 1) * RH - 44 + k * 8); }
    ctx.globalAlpha = 1;
  }
  const c0 = Math.floor(camX / CP), c1 = Math.floor((camX + W) / CP), r0 = Math.floor(camY / CP), r1 = Math.floor((camY + H) / CP);
  a.view = [];
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const q = chunkAt(g, a, at, cx, cy); a.view.push([q, cx * CP, cy * CP]); ctx.drawImage(q.c, cx * CP, cy * CP); }

  const { R, D } = painter(ctx), tx0 = Math.floor(camX / TILE) - 1, tx1 = tx0 + Math.ceil(W / TILE) + 2, ty0 = Math.floor(camY / TILE) - 1, ty1 = ty0 + Math.ceil(H / TILE) + 2;
  a.lamps = [];
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const q = at(x, y);
    if (q === T.LAVA) g.drawLava(x * TILE, y * TILE, x, at(x, y - 1) !== T.LAVA);
    if (q !== T.AIR) continue;
    if (L > 1 && lampAt(at, x, y, m)) a.lamps.push([x * TILE + 8, y * TILE + 7, x * 1.7 + y]);
    if (L > 2) { const d = decorAt(at, x, y, st, L); if (d) drawDecor(R, D, d, x * TILE, y * TILE, st, th, L, t); }
  }
  // characters and things throw a soft shadow on the wall behind them
  g.wallShadow = L > 1 && st !== 'sky' ? [L > 2 ? 4 : 3, L > 2 ? 3 : 2, L > 2 ? 0.34 : 0.24] : null;
  // and a contact shadow where they stand
  const foot = (x, y, w) => { R(Math.round(x - w / 2), y - 1, w, 1, 'rgba(10,5,24,0.3)'); R(Math.round(x - w / 2) - 1, y, w + 2, 1, 'rgba(10,5,24,0.42)'); R(Math.round(x - w / 2), y + 1, w, 1, 'rgba(10,5,24,0.25)'); };
  const on = (b) => { const fy = Math.round(b.y + b.h); return SOLID_LOOK(at(Math.floor((b.x + b.w / 2) / TILE), Math.floor((fy + 1) / TILE))) ? fy : null; };
  const near = (b) => b.x > camX - 30 && b.x < camX + W + 30 && b.y > camY - 40 && b.y < camY + H + 20;
  for (const e of [g.player, ...g.guards]) if (near(e) && e.act !== 'hidden') { const fy = on(e); if (fy != null) foot(e.x + e.w / 2, fy, e.w + 4); }
  for (const c of g.chests) if (near(c)) foot(c.x + 7, c.y + 14, 16);
}

const fogs = new Map();
function fog(col) {
  if (fogs.has(col)) return fogs.get(col);
  const [c, x] = makeCanvas(256, 44), id = x.createImageData(256, 44), [r, gg, b] = rgb(col);
  for (let y = 0; y < 44; y++) for (let q = 0; q < 256; q++) {
    const n = vnoise(q / 32, y / 14, 8, 5) * 0.65 + vnoise(q / 16, y / 8, 16, 6) * 0.35, i = (y * 256 + q) * 4, e = Math.sin((y / 44) * Math.PI);
    id.data[i] = r; id.data[i + 1] = gg; id.data[i + 2] = b; id.data[i + 3] = Math.max(0, n - 0.34) * 210 * e;
  }
  x.putImageData(id, 0, 0);
  fogs.set(col, c);
  return c;
}

// In front of the characters: short grass at their feet, motes, reflections.
export function drawFront(g, ctx, camX, camY, W, H) {
  const L = gfx.level, a = art, t = g.t, th = g.theme, st = th.backStyle, at = a.at;
  g.wallShadow = null;
  if (L < 3) return;
  const { R } = painter(ctx);
  const tx0 = Math.floor(camX / TILE), ty0 = Math.floor(camY / TILE);
  if (st === 'sky' || st === 'stone') for (let y = ty0; y <= ty0 + H / TILE + 1; y++) for (let x = tx0; x <= tx0 + W / TILE + 1; x++) {
    if (at(x, y) !== T.AIR) continue;
    const u = at(x, y + 1);
    if (u !== T.DIRT && !(u === T.ROCK && st === 'sky')) continue;
    for (let i = 0; i < 5; i++) { const q = Math.floor(hash(i, x, y) * 16), h = 1 + Math.floor(hash(i, y, x) * 3); R(x * 16 + q + (h > 2 ? Math.round(Math.sin(t * 1.5 + x + i)) : 0), y * 16 + 16 - h, 1, h + 1, i % 2 ? th.grass : shade(th.grass, 0.2)); }
  }
  // drifting motes: pollen, dust or sparks, fixed to the world
  const n = L > 3 ? 46 : 26;
  for (let i = 0; i < n; i++) {
    const sp = 4 + hash(i, 1, 501) * 7, px = camX + ((((hash(i, 2, 501) * 900 + t * sp - camX) % (W + 20)) + W + 20) % (W + 20)) - 10, py = camY + ((((hash(i, 3, 501) * 700 + Math.sin(t * 0.6 + i) * 9 + t * (st === 'dungeon' ? -5 : 2) - camY) % (H + 20)) + H + 20) % (H + 20)) - 10;
    if (at(Math.floor(px / 16), Math.floor(py / 16)) !== T.AIR) continue;
    ctx.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 2));
    R(Math.round(px), Math.round(py), 1, 1, a.mood.mote);
  }
  ctx.globalAlpha = 1;
  if (L > 3 && st === 'sky') for (let i = 0; i < 7; i++) { // butterflies and drifting leaves
    const leaf = i > 3, ax = camX + ((((hash(i, 4, 501) * 900 + t * (leaf ? 14 : 6) - camX) % (W + 40)) + W + 40) % (W + 40)) - 20, ay = camY + 60 + ((((hash(i, 5, 501) * 400 + (leaf ? t * 11 : Math.sin(t + i) * 14) - camY) % 150) + 150) % 150);
    const px = Math.round(ax + Math.sin(t * 1.4 + i) * 6), py = Math.round(ay), w = leaf ? 2 : 1 + Math.round(Math.abs(Math.sin(t * 5 + i)) * 2);
    if (at(px >> 4, py >> 4) !== T.AIR) continue;
    if (leaf) R(px, py, 2 + (Math.sin(t * 2 + i) > 0 ? 1 : 0), 1, '#e8d060'); else { const c = ['#ffb040', '#ffffff', '#a8c8ff', '#ff90b0'][i]; R(px - w, py - 1, w, 3, c); R(px + 1, py - 1, w, 3, c); R(px, py - 1, 1, 3, '#3a2a30'); }
  }
}

// The area a light can see, by stepping rays across the grid (Ultra).
function reach(at, x, y, r, out = 7) {
  const n = 96, poly = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, dx = Math.cos(a), dy = Math.sin(a);
    let d = 4;
    while (d < r && !SOLID_LOOK(at(Math.floor((x + dx * d) / TILE), Math.floor((y + dy * d) / TILE)))) d += 5;
    d = Math.min(r, d + out); // spill a little onto the wall itself
    poly[i * 2] = x + dx * d; poly[i * 2 + 1] = y + dy * d;
  }
  return poly;
}

const map = new LightMap();
let rel = null;
// Light and dark over the finished picture; screen space. light: how dark this level is (0-0.85).
export function drawLight(g, ctx, camX, camY, W, H, light) {
  const L = gfx.level, a = art, m = a.mood, t = g.t, th = g.theme, st = th.backStyle, p = g.player, at = a.at;
  const px = p.x + 5 - camX, py = p.y + 7 - camY;
  const shadows = L > 3 && st !== 'sky';
  if (shadows && st !== 'awning') reflect(ctx, at, camX, camY, W, H);
  const at2 = (x, y, r) => { if (!shadows) return null; const q = reach(at, x + camX, y + camY, r); for (let i = 0; i < q.length; i += 2) { q[i] -= camX; q[i + 1] -= camY; } return q; };
  const grey = Math.round(255 * (1 - light * 0.9));
  let amb = `#${grey.toString(16).padStart(2, '0').repeat(3)}`;
  if (L > 2) amb = mix(amb, m.amb, light > 0.05 ? 0.5 : 0.75);
  map.begin(W, H, amb);
  if (light > 0) { // the player carries a soft light; half of it ignores walls, so nobody is hidden
    map.add(px, py, 320, L > 2 ? '#ffe4c0' : '#ffffff', light * (shadows ? 0.62 : 0.98));
    if (shadows) map.add(px, py, 210, '#ffdcb0', light * 0.75, at2(px, py, 200));
  }
  for (const [lx, ly, ph] of a.lamps) {
    const x = lx - camX, y = ly - camY, f = flicker(t, ph), r = (L > 2 ? 104 : 84) * f;
    map.add(x, y, r, L > 2 ? m.lampCol : mix(m.lampCol, '#ffffff', 0.35), (L > 2 ? 0.95 : 0.7) * (th.t < 0.6 ? 0.55 : 1), at2(x, y, r));
  }
  const spot = (o, dx, dy, r, c, k) => map.add(o.x + dx - camX, o.y + dy - camY, r, c, k);
  if (g.door) spot(g.door, 8, 18, 70, '#ffd060', 0.7);
  for (const c of g.chests) if (c.special && !c.open && at(Math.floor((c.x + 7) / 16), Math.floor((c.y + 7) / 16)) !== T.VOID) spot(c, 7, 6, 46, c.special === 'map' ? '#7fd8ff' : '#ffd860', 0.6);
  if (L > 2) {
    for (const k of g.keys) if (!k.taken && !g.solidAt(k.x + 5, k.y + 6) && at(Math.floor((k.x + 5) / 16), Math.floor((k.y + 6) / 16)) !== T.VOID) spot(k, 5, 4, 40, '#ffd860', 0.6);
    for (const b of g.bullets) spot(b, 0, 0, 26, b.friendly ? '#ffe0a0' : '#ff7050', 0.55);
  }
  map.apply(ctx);

  if (L > 3) {
    // relief: take the lights alone, and let every edge facing them shine
    if (!rel || rel[0].width !== W) rel = makeCanvas(W, H);
    const [rc, rx] = rel;
    rx.globalCompositeOperation = 'source-over';
    rx.clearRect(0, 0, W, H);
    for (const [q, x, y] of a.view) rx.drawImage(q.relief, x - camX, y - camY);
    rx.globalCompositeOperation = 'multiply';
    rx.drawImage(map.c, 0, 0);
    rx.globalCompositeOperation = 'destination-in';
    rx.drawImage(reliefMask(a, camX, camY, W, H), 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = th.t < 0.3 ? 0.35 : 0.75;
    ctx.drawImage(rc, 0, 0);
    ctx.restore();
  }
  // flames, and a warm halo on top of the dark
  const { R } = painter(ctx);
  const halo = (L > 2 ? 0.34 : 0.26) * (th.t < 0.3 ? 0.2 : th.t < 0.6 ? 0.4 : 1); // gentler in daylight
  for (const [lx, ly, ph] of a.lamps) {
    const x = Math.round(lx - camX), y = Math.round(ly - camY), f = Math.sin(t * 6 + ph);
    addGlow(ctx, x, y, L > 2 ? 46 : 34, m.lampCol, halo * flicker(t, ph));
    if (m.lamp === 'sconce') { R(x - 2, y - 2, 4, 4, '#ff7a1e'); R(x - 1, y - 4 + (f > 0 ? 0 : 1), 2, 3, '#ff9a3e'); R(x - 1, y - 1, 2, 2, '#ffe07a'); }
    else R(x - 2, y - 1, 4, 4, '#fff6d8');
  }
  if (L > 2) for (const b of g.bullets) if (!b.kind) addGlow(ctx, b.x - camX, b.y - camY, 9, b.friendly ? '#ffd890' : '#ff6a50', 0.5);
  if (L > 2 && st === 'sky') { // broad sunbeams, leaning down from the sun
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (L > 3 ? 5 : 3); i++) {
      const x = W * 0.9 - i * 74 - ((camX * 0.15) % 74), w = 16 + (i % 3) * 12, gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, rgba(m.beam, 0.17 + 0.05 * Math.sin(t * 0.4 + i * 2))); gr.addColorStop(1, rgba(m.beam, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w - 110, H); ctx.lineTo(x - 140, H); ctx.fill();
    }
    ctx.restore();
  }
  if (L > 3) {
    bloom(ctx, W, H, th.t < 0.3 ? 0.1 : th.t < 0.6 ? 0.2 : 0.5);
    foreground(ctx, camX, W, H, th);
  }
}

// Ultra: damp or polished floors mirror whatever stands on them.
let mir = null;
function reflect(ctx, at, camX, camY, W, H) {
  if (!mir || mir[0].width !== W) mir = makeCanvas(W, H);
  mir[1].drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.scale(1, -1);
  for (let y = Math.floor(camY / 16) + 1; y * 16 < camY + H; y++) for (let x = Math.floor(camX / 16); x * 16 < camX + W; x++) {
    if (at(x, y) !== T.ROCK || at(x, y - 1) !== T.AIR) continue;
    const sx = Math.max(0, x * 16 - camX), w = Math.min(16, W - sx), fy = y * 16 - camY;
    for (const [o, h, al] of [[1, 3, 0.4], [4, 3, 0.25], [7, 4, 0.12]]) if (fy - o - h >= 0) { ctx.globalAlpha = al; ctx.drawImage(mir[0], sx, fy - o - h, w, h, sx, -(fy + o + h), w, h); }
  }
  ctx.restore();
}

// Ultra: the alpha of the relief, kept apart because multiply fills it in.
let msk = null;
function reliefMask(a, camX, camY, W, H) {
  if (!msk || msk[0].width !== W) msk = makeCanvas(W, H);
  const [c, x] = msk;
  x.clearRect(0, 0, W, H);
  for (const [q, px, py] of a.view) x.drawImage(q.relief, px - camX, py - camY);
  return c;
}

// Ultra: dark shapes close to the camera along the bottom edge, moving a little faster.
let fg = null;
function foreground(ctx, camX, W, H, th) {
  const st = th.backStyle;
  if (!fg || fg.st !== st) {
    const [c, x] = makeCanvas(480, 30), { R, D } = painter(x), k = st === 'sky' ? '#1d4a24' : st === 'awning' ? '#4a2c1a' : st === 'stone' ? '#1e2a24' : '#0c0a12';
    for (const [x0, w] of [[10, 110], [300, 90]]) for (let i = 0; i < w; i += 3) {
      const h = Math.sin((i / w) * Math.PI) * (st === 'awning' ? 9 : 12), z = hash(i, x0, 7);
      if (st === 'sky' || st === 'stone') { const n = Math.round(h * (0.5 + z * 0.8)), ln = (z - 0.5) * 9; for (let q = 0; q < n; q++) R(Math.round(x0 + i + ln * (q / n) ** 2), 30 - q, q < n * 0.35 ? 3 : q < n * 0.7 ? 2 : 1, 1, k); } else D(x0 + i, 32, Math.round(h * (0.5 + z * 0.5)), k);
    }
    const [c2, y2] = makeCanvas(480, 18), p2 = painter(y2); // and hanging from the top, just under the score bar
    for (const [x0, w] of [[150, 120], [400, 60]]) for (let i = 0; i < w; i += st === 'awning' ? 1 : 3) {
      const z = hash(i, x0, 8), h = Math.sin((i / w) * Math.PI);
      if (st === 'awning') p2.R(x0 + i, 0, 1, 6 + Math.round(Math.abs(Math.sin((i / 15) * Math.PI)) * 6), Math.floor(i / 15) % 2 ? '#7a3428' : '#a89878');
      else if (st === 'sky' || st === 'stone') { for (let q = 0; q < h * 3 * (0.4 + z); q++) { const a = Math.floor(hash(i, q, 9) * 5); p2.R(x0 + i + a, q * 5, 5, 3, q % 2 ? k : shade(k, 0.1)); p2.R(x0 + i + a + 1, q * 5 - 1, 3, 5, k); } }
      else if (i % 15 === 0) for (let q = 0; q < 5 + z * 12; q += 5) { p2.R(x0 + i, q, 3, 4, k); p2.R(x0 + i + 1, q + 1, 1, 2, '#2a2430'); p2.R(x0 + i + 1, q + 4, 1, 1, k); }
    }
    fg = { c, c2, st };
  }
  const o = (((camX * 1.35) % 480) + 480) % 480;
  ctx.globalAlpha = 0.88;
  for (let x = -Math.round(o); x < W; x += 480) { ctx.drawImage(fg.c, x, H - 30); ctx.drawImage(fg.c2, x, 26); }
  ctx.globalAlpha = 1;
}
