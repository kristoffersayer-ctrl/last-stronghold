// Enhanced graphics for the open worlds (the top-down phase sandboxes).
// sandbox.js calls in here only when gfx.level is 1 or more.
//   1 Light  textured ground, soft path edges, better contact shadows
//   2 Medium shaded props and people, cast shadows, richer ground, water, glows
//   3 High   coloured light, swaying plants, clouds, beams, drifting leaves
//   4 Ultra  shadows thrown by fires, bloom, foreground, fog, reflections
import { makeCanvas } from '../art.js';
import { gfx, hash, rgb, shade, rgba, vnoise, polish, silhouette, addGlow, flicker, LightMap, bloom } from './core.js';

const ST = 16, CT = 4, CP = ST * CT; // chunks are 4 x 4 tiles
const PATH = 1, WATER = 2, WALL = 3, PLAZA = 4;
const FL = ['#ffffff', '#ffd23f', '#ff7fa8', '#b48cff', '#ff6a4a'];

// Per phase: sun shadow strength, ambient light and lamp colours, floating bits, fog.
const MOOD = [
  { sun: 0.26, amb: '#fffaf0', warm: '#ffe9a0', cloud: 0.2, beam: '#fff0b0', bits: ['#fff6c0', '#ffffff', '#f8c8d8'], n: 16 },
  { sun: 0.28, amb: '#fff0da', warm: '#ffcc78', cloud: 0.2, beam: '#ffe0a0', bits: ['#f8e8c0', '#ffffff'], n: 14 },
  { sun: 0.26, amb: '#b6a4c2', warm: '#ffa070', cloud: 0.1, beam: '#ffa868', bits: ['#ffb8d0', '#ffd8e4', '#ffe27a'], n: 20, fog: '#e0b8c8', fa: 0.08 },
  { sun: 0.3, amb: '#64628e', beam: '#8a9cf0', bits: ['#a8a8c8', '#c8c0e0'], n: 16, fog: '#8c90c8', fa: 0.2 },
  { sun: 0.3, amb: '#504858', bits: ['#7ad8a0', '#c89a60'], n: 18, fog: '#8a9a80', fa: 0.2 },
];

// ---------------------------------------------------------------- ground
// Uneven courses of cut stone: which stone a pixel is in, and how far from its edges.
const cut = { id: 0, e: 0, lit: 0 };
function ashlar(x, y, w, h, s) {
  const r = Math.floor(y / h), off = (r & 1) * (w >> 1);
  const j = (c) => c * w + off + Math.floor(hash(c, r, s) * w * 0.45);
  let c = Math.floor((x - off) / w);
  if (x < j(c)) c--;
  const a = x - j(c), b = j(c + 1) - 1 - x, t = y - r * h, u = h - 1 - t;
  cut.id = hash(c, r, s + 1);
  cut.e = Math.min(a, b, t, u);
  cut.lit = b === 0 || u === 0 ? -1 : t === 1 || a === 1 ? 1 : u === 1 || b === 1 ? -0.5 : 0;
  return cut;
}
// Rounded stones or leaves: nearest of the jittered cell centres.
function cells(x, y, w, h, s) {
  const cx = Math.floor(x / w), cy = Math.floor(y / h);
  let d1 = 99, d2 = 99, dx = 0, dy = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const a = (x - (cx + i + 0.15 + hash(cx + i, cy + j, s) * 0.7) * w) / w, b = (y - (cy + j + 0.15 + hash(cx + i, cy + j, s + 1) * 0.7) * h) / h;
      const d = Math.sqrt(a * a + b * b);
      if (d < d1) { d2 = d1; d1 = d; dx = a; dy = b; cut.id = hash(cx + i, cy + j, s + 2); } else if (d < d2) d2 = d;
    }
  cut.e = d2 - d1;
  cut.lit = cut.e < 0.13 ? -1 : -(dx + dy * 1.4);
  return cut;
}
const fbm = (x, y, s) => vnoise(x / 26, y / 26, 512, s) * 0.6 + vnoise(x / 9, y / 9, 512, s + 1) * 0.4 - 0.5;

function bake(S, cx, cy, L) {
  const [c, x] = makeCanvas(CP, CP), P = S.P, ph = S.phase, X0 = cx * CP, Y0 = cy * CP;
  const at = (tx, ty) => (S.inside(tx, ty) ? S.ground[ty * S.cols + tx] : WALL);
  const M = 9, N = CP + M * 2, type = new Uint8Array(N * N); // ground kind per pixel, with a margin
  const wob = ph === 4 ? 0 : ph === 1 ? 5 : 3;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const wx = X0 + i - M, wy = Y0 + j - M, k0 = at(Math.floor(wx / ST), Math.floor(wy / ST));
      if (k0 === WALL || !wob) { type[j * N + i] = k0; continue; }
      const ex = (vnoise(wx / 7, wy / 7, 512, 3) - 0.5) * wob * 2 + (hash(wx, wy, 1) - 0.5) * (wob > 4 ? 2 : 0), ey = (vnoise(wx / 7, wy / 7, 512, 4) - 0.5) * wob * 2;
      const k = at(Math.floor((wx + ex) / ST), Math.floor((wy + ey) / ST));
      type[j * N + i] = k === WALL ? k0 : k;
    }
  const img = x.createImageData(CP, CP), d = img.data;
  const C = {};
  for (const k in P) if (typeof P[k] === 'string' && P[k][0] === '#') C[k] = rgb(P[k]);
  const gold = rgb('#d8a830'), sand = rgb('#d8c080'), green = [110, 200, 90], weed = [122, 136, 78];
  const T = (i, j) => type[(j + M) * N + i + M];
  for (let j = 0; j < CP; j++)
    for (let i = 0; i < CP; i++) {
      const wx = X0 + i, wy = Y0 + j, k = T(i, j), n = fbm(wx, wy, ph * 7), g = hash(wx, wy, 2) - 0.5;
      let col, v = 0, to = null, tk = 0; // v: lighter / darker
      if (k === WALL) {
        const tx = wx >> 4, ty = wy >> 4, face = at(tx, ty + 1) !== WALL, fy = wy & 15, lip = 3 + (ph === 1 || ph === 3 ? Math.round(vnoise(wx / 4, 1, 512, 9) * 5) : 0);
        const top = !face || fy < lip;
        if (ph === 1 || ph === 3) {
          const q = cells(wx, wy, 5, 5, 11);
          col = top ? C.wt : C.wf;
          v = (q.lit === -1 ? -0.35 : q.lit) * (L > 1 ? 0.26 : 0.17) + (q.id - 0.5) * 0.24 + n * 0.3 + (top ? 0.03 : 0.1 - (fy / 16) * 0.4);
          if (top && q.id > 0.72) { to = C.wd; tk = 0.6; }
        } else if (ph === 2) {
          if (top) { // roof tiles in soft, uneven rows
            const q = ashlar(wx, wy, 8, 6, 21);
            col = C.wt; v = (q.id - 0.5) * 0.16 + q.lit * 0.1 + n * 0.2;
          } else { col = C.wf; v = n * 0.2 + g * 0.04 - (fy > 12 ? 0.16 : 0) - (fy < lip + 2 ? 0.28 : 0); }
        } else if (ph === 4) {
          const q = top ? ashlar(wx, wy, 20, 12, 22) : ashlar(wx, wy, 11, 5, 23);
          col = top ? C.wt : C.wf; v = (q.id - 0.5) * 0.18 + q.lit * (top ? 0.09 : 0.17) + n * 0.15 + (top ? 0 : 0.06 - fy * 0.012);
        } else {
          const q = cells(wx, wy, top ? 12 : 9, top ? 10 : 6, 24);
          col = top ? C.wt : C.wf; v = (q.id - 0.5) * 0.2 + q.lit * 0.24 + n * 0.3 + (top ? 0 : 0.06);
          if (q.id > 0.75 && n > 0.02) { to = C.wd; tk = 0.5; }
        }
        if (face && fy === lip - 1) v += 0.2;
        if (face && fy === lip && ph !== 1) v -= 0.25;
      } else if (k === WATER) {
        col = C.w1; v = n * 0.16;
        let sh = 0;
        for (const r of [2, 5, 8]) if (T(i - r, j) !== WATER || T(i + r, j) !== WATER || T(i, j - r) !== WATER || T(i, j + r) !== WATER) sh++;
        to = C.w2; tk = L > 1 ? sh * 0.2 : sh === 3 ? 0.45 : 0;
        if (T(i, j - 4) !== WATER) v -= L > 1 ? 0.3 : 0.18; // the bank's shadow
        if (sh < 1) v -= 0.1;
      } else {
        const soft = k === PATH || k === PLAZA;
        if (ph === 1 && soft) { // trodden earth with pebbles
          const q = cells(wx, wy, 9, 7, 31);
          col = k === PATH ? C.p1 : C.f1; v = n * 0.34 + g * 0.08;
          if (q.id > 0.8 && q.e > 0.5) v += q.lit * 0.5 + 0.12;
        } else if (ph === 4 && k === PATH) { // carpet: fine weave, a faint lozenge pattern, gold trim
          col = C.p1; v = n * 0.14 + ((wx + wy) & 1 ? 0.03 : -0.03) + g * 0.06;
          const a = Math.abs(((wx + 1600) % 24) - 12), b = Math.abs(((wy + 1600) % 24) - 12);
          if (a + b === 9) v += 0.12; else if (a + b < 3) { to = gold; tk = 0.28; }
          const e = (r) => T(i - r, j) !== PATH || T(i + r, j) !== PATH || T(i, j - r) !== PATH || T(i, j + r) !== PATH;
          if (e(1)) { to = gold; tk = 0.45; v -= 0.15; } else if (e(3) && !e(2)) { to = gold; tk = 0.9; }
        } else if (ph === 2 || (ph === 3 && k === PLAZA)) { // rounded cobbles, low contrast
          const q = soft ? cells(wx, wy, 11, 8, 41) : cells(wx, wy, 9, 7, 42);
          col = k === PATH ? C.p1 : soft ? C.f1 : C.g1; v = (q.id - 0.5) * 0.17 + q.lit * (q.lit === -1 ? 0.17 : 0.13) + n * 0.2;
          if (L > 1 && q.e < 0.24 && n > 0.07) { to = C.wd; if (ph === 2) to = weed; tk = Math.min(0.34, n * 2); } // weeds between the cobbles
        } else if (soft || ph === 4) { // flagstones
          const q = ashlar(wx, wy, ph === 4 ? 26 : 20, ph === 4 ? 18 : 13, 51);
          col = k === PATH ? C.p1 : soft ? C.f1 : C.g1; v = (q.id - 0.5) * 0.2 + q.lit * 0.13 + n * 0.22 + g * 0.04;
          if (ph !== 4 && q.lit === -1 && n > 0) { to = C.wd; tk = 0.45; } // moss in the joints
        } else if (ph === 5) { // damp packed earth and grit
          const q = cells(wx, wy, 13, 10, 61);
          col = C.g1; v = n * 0.5 + g * 0.1 + (q.e < 0.07 ? -0.2 : q.lit * 0.1);
          if (n > 0.16) { to = C.wd; tk = Math.min(0.5, (n - 0.16) * 3); }
        } else { // grass: patches plus blades
          col = C.g1; v = n * 0.42 + g * 0.07;
          const bx = Math.floor(wx / 3), by = Math.floor((wy + hash(bx, 0, 6) * 9) / 5), b = hash(bx, by, 7);
          if (b > (L > 1 ? 0.55 : 0.68) && wx - bx * 3 === 1) v += (wy + Math.floor(hash(bx, 0, 6) * 9)) % 5 < 3 ? 0.13 : -0.14;
          if (L > 1 && n < -0.2) { to = C.p1; tk = Math.min(0.35, (-0.2 - n) * 3); }
          if (L > 1 && n > 0.14) { to = green; tk = 0.18; }
        }
        // edges between grounds: a lip on the higher one, a shadow on the lower
        const low = ph === 4 ? k === 0 : soft;
        const up = T(i, j - 1), dn = T(i, j + 1);
        const diff = (q) => q !== k && q !== WALL && !(q === PATH && k === PLAZA) && !(q === PLAZA && k === PATH);
        if (diff(up) || diff(T(i - 1, j))) v += low ? -0.26 : 0.12;
        else if (low && (diff(T(i, j - 2)) || diff(T(i, j - 3)))) v -= 0.12;
        if (diff(dn) || diff(T(i + 1, j))) v += low ? 0.05 : -0.2;
        // wet bank round water, and the shade at the foot of walls
        if (T(i, j + 2) === WATER || T(i, j - 2) === WATER || T(i - 2, j) === WATER || T(i + 2, j) === WATER) { to = sand; tk = L > 1 ? 0.6 : 0.25; v -= 0.12; }
        for (let r = 1; r < (L > 1 ? 9 : 5); r++) if (T(i, j - r) === WALL) { v -= (L > 1 ? 0.36 : 0.24) * (1 - r / (L > 1 ? 9 : 5)); break; }
        if (L > 1) for (let r = 1; r < 6; r++) if (T(i - r, j) === WALL || T(i + r, j) === WALL) { v -= 0.2 * (1 - r / 6); break; }
      }
      const o = (j * CP + i) * 4, m = v < 0 ? [14, 8, 34] : [255, 244, 210], a = Math.min(0.75, Math.abs(v));
      for (let q = 0; q < 3; q++) { let b = to ? col[q] + (to[q] - col[q]) * tk : col[q]; d[o + q] = b + (m[q] - b) * a; }
      d[o + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  // painted details, tile by tile (one tile over the edge so nothing is cut off)
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a - X0, b - Y0, w, h); };
  for (let ty = cy * CT - 1; ty <= cy * CT + CT; ty++)
    for (let tx = cx * CT - 1; tx <= cx * CT + CT; tx++) if (S.inside(tx, ty)) details(S, R, tx, ty, L);
  return c;
}

const tuft = (R, x, y, P, n, s, sway = 0) => {
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5, h = 3 + Math.round((1 - Math.abs(u) * 1.6) * n * 0.5 + hash(i, s, 1) * 2), bx = Math.round(x + u * n * 1.4), lean = Math.round(u * 4 + sway);
    R(bx, y - h + 2, 1, h, P.gd); R(bx + lean, y - h, 1, Math.ceil(h / 2) + 1, i % 3 ? shade(P.g1, 0.2) : shade(P.g1, 0.38));
  }
};
const bloomAt = (R, x, y, col, P) => { R(x, y + 1, 1, 3, P.gd); R(x - 1, y, 3, 1, col); R(x, y - 1, 1, 3, col); R(x, y, 1, 1, col === FL[1] ? '#a86a10' : '#ffe27a'); };
const clump = (S, tx, ty) => S.phase % 2 && S.phase < 4 && !S.ground[S.idx(tx, ty)] && !S.solid[S.idx(tx, ty)] && hash(tx, ty, 70) < (gfx.level > 2 ? 0.2 : 0.11);

function details(S, R, tx, ty, L) {
  const P = S.P, ph = S.phase, i = S.idx(tx, ty), k = S.ground[i], x = tx * ST, y = ty * ST, v = Math.floor(hash(tx, ty, 71) * 7), h = hash(tx, ty, 72);
  if (k === WALL) {
    if (ty + 1 >= S.rows || S.ground[i + S.cols] === WALL) { if (L > 1 && ph === 1 && h < 0.16) { R(x + v, y + 6, 2, 2, FL[v % 5]); } return; }
    if (ph === 1) R(x + 4 + (v % 5), y + 9, 3, 7, '#3a281a');
    if (ph === 2) {
      if (tx % 4 === 1) { R(x + 2, y + 5, 12, 9, P.wd); R(x + 3, y + 6, 10, 7, '#3a4a6a'); R(x + 3, y + 6, 4, 3, '#7a94b8'); R(x + 7, y + 6, 1, 7, P.wd); R(x + 1, y + 13, 14, 2, '#a8784a'); if (L > 1) for (let b = 0; b < 5; b++) R(x + 2 + b * 3, y + 11 - (b % 2), 2, 2, b % 2 ? '#ff6a6a' : '#5aa84a'); } else if (tx % 2) { R(x, y + 4, 2, 12, P.wd); R(x, y + 4, 1, 12, '#9a7a5a'); }
    }
    if (ph === 4 && L > 1 && tx % 6 === 1) { R(x + 5, y + 5, 6, 9, '#1a1a2c'); R(x + 6, y + 6, 4, 8, '#3a4a7a'); R(x + 7, y + 5, 1, 9, '#1a1a2c'); R(x + 4, y + 14, 8, 1, shade(P.wf, 0.2)); }
    if (L > 1 && (ph === 5 || ph === 3) && h < 0.5) for (let b = 0; b < 4; b++) { const l = 3 + Math.floor(hash(b, tx, 73) * 9); R(x + b * 4 + (v % 3), y + 3, 1, l, P.wd); R(x + b * 4 + 1 + (v % 3), y + 1 + l, 1, 2, shade(P.wd, 0.15)); if (ph === 3 && b === v % 4) R(x + b * 4, y + l, 2, 2, '#ff9ac0'); }
    return;
  }
  const dec = S.decor[i];
  if (k === WATER) {
    if (dec === 11) { R(x + 4, y + 9, 9, 3, shade(P.w1, -0.4)); R(x + 3, y + 6, 9, 4, '#2f7a34'); R(x + 4, y + 5, 7, 5, '#4aa844'); R(x + 5, y + 6, 3, 1, '#8ad070'); R(x + 8, y + 7, 4, 1, P.w1); if (v % 2) { R(x + 5, y + 3, 4, 3, '#ff8ac0'); R(x + 6, y + 2, 2, 3, '#ffd0e4'); } }
    return;
  }
  switch (dec) {
    case 1: for (let b = 0; b < (L > 1 ? 4 : 2); b++) bloomAt(R, x + 3 + ((v + b * 5) % 11), y + 4 + ((v * 3 + b * 4) % 9), FL[(v + b * 2) % 5], P); break;
    case 2: tuft(R, x + 8, y + 11, P, 4, v); break;
    case 3: R(x + 3 + v, y + 11, 6, 1, 'rgba(0,0,0,0.25)'); R(x + 3 + v, y + 8, 5, 3, P.s1); R(x + 3 + v, y + 8, 3, 1, P.s2); R(x + 9 + v, y + 10, 2, 2, P.s1); break;
    case 4: R(x + 4, y + 11, 8, 1, 'rgba(0,0,0,0.25)'); R(x + 7, y + 8, 2, 3, '#e8e0d0'); R(x + 5, y + 6, 6, 3, v % 2 ? '#c03838' : '#b88c60'); R(x + 6, y + 5, 4, 2, v % 2 ? '#e85a50' : '#d8ac80'); R(x + 6, y + 6, 1, 1, '#ffffff'); R(x + 9, y + 7, 1, 1, '#ffffff'); break;
    case 5: puddle(R, x + 7 + (v % 3), y + 8, ph === 5 ? P.w1 : '#7c94a8', P); break;
    case 6: R(x + 2, y + 11, 11, 1, 'rgba(0,0,0,0.3)'); R(x + 3, y + 8, 8, 2, '#c8c0b0'); R(x + 3, y + 8, 8, 1, '#e8e2d4'); R(x + 2, y + 7, 2, 4, '#e0d8c8'); R(x + 10, y + 7, 2, 4, '#c8c0b0'); break;
    case 7: R(x + v, y + 4, 7, 3, P.wd); R(x + v + 1, y + 4, 4, 1, shade(P.wd, 0.2)); R(x + 3 + v, y + 9, 6, 3, P.wd); R(x + v, y + 7, 2, 2, P.wd); break;
    case 8: R(x + 6, y + 8, 2, 3, '#c8f8d0'); R(x + 4, y + 6, 6, 2, '#48b890'); R(x + 5, y + 5, 4, 1, '#9cf0c8'); R(x + 11, y + 10, 1, 2, '#c8f8d0'); R(x + 10, y + 9, 3, 1, '#5ad2a0'); break;
    case 9: R(x + 3 + v, y + 4, 1, 4, P.gd); R(x + 4 + v, y + 7, 3, 1, P.gd); R(x + 6 + v, y + 8, 1, 3, P.gd); R(x + 4 + v, y + 8, 3, 1, shade(P.g1, 0.12)); break;
    case 10: for (let b = 0; b < 6; b++) R(x + 2 + ((v + b * 5) % 11), y + 5 + ((b * 7 + v) % 8), 3, 1, b % 2 ? '#d8b850' : '#a88830'); break;
    case 12: for (let b = 0; b < (L > 1 ? 7 : 5); b++) { const a = x + 2 + ((b * 7 + v) % 13), e = y + 3 + ((b * 5 + v * 2) % 11); R(a - 1, e + 1, 3, 2, '#2a6428'); bloomAt(R, a, e, FL[(v + tx + b) % 5], P); } break;
  }
  if (L < 2) { if (!k && !dec && ph % 2 && ph < 4 && h < 0.1) tuft(R, x + 8, y + 11, P, 3, v); return; }
  if (S.solid[i] || (ph === 4 && k === PATH)) return;
  // extra ground dressing, more of it at each level
  const q = hash(tx, ty, 74), den = [0, 0, 0.3, 0.42, 0.52][L];
  if (clump(S, tx, ty) && L === 2) tuft(R, x + 8, y + 12, P, 7, v);
  if (q > den || dec) return;
  const o = q / den, a = x + 2 + v, b = y + 4 + (v * 3) % 8;
  if (ph === 1 || ph === 3) {
    if (k) { if (o < 0.4) { R(a, b, 2, 1, ph === 1 ? '#8a9a50' : '#e89ab0'); R(a + 6, b + 3, 1, 1, ph === 1 ? '#6a7a3a' : '#ffc8d8'); } else if (o < 0.6) { R(a, b + 2, 4, 1, 'rgba(0,0,0,0.2)'); R(a, b, 4, 2, P.s1); R(a, b, 2, 1, P.s2); } }
    else if (o < 0.45) for (let f = 0; f < 3; f++) bloomAt(R, a + f * 4 - 2, b + (f % 2) * 4, FL[(v + (f === 2)) % 5], P);
    else if (o < 0.6) { R(a, b, 8, 4, shade(P.gd, 0.08)); R(a + 1, b - 1, 5, 2, P.g1); R(a + 2, b, 2, 1, shade(P.g1, 0.25)); R(a + 5, b + 1, 2, 1, shade(P.g1, 0.25)); }
    else if (o < 0.75) for (let f = 0; f < 4; f++) R(a + ((f * 5) % 9), b + ((f * 3) % 7), 2, 1, ['#c8903a', '#a86a2a', '#e0b050', '#8a5a2a'][f]);
  } else if (ph === 2) {
    if (o < 0.25) for (let f = 0; f < 5; f++) R(a + ((f * 4) % 9), b + ((f * 3) % 6), 3, 1, f % 2 ? '#c8a860' : '#98783e');
    else if (o < 0.42) { R(a, b, 4, 2, '#7a9a4a'); R(a + 1, b - 1, 2, 1, '#9ac060'); R(a + 6, b + 3, 2, 1, '#7a9a4a'); }
    else if (o < 0.52) { R(a, b + 3, 6, 1, 'rgba(0,0,0,0.2)'); R(a, b, 3, 3, '#d86a3a'); R(a + 4, b + 1, 2, 2, '#5a9a3a'); }
    else if (o < 0.6 && !k) { R(a, b, 6, 4, '#ece0c4'); R(a + 1, b + 1, 4, 1, '#a89878'); R(a, b + 4, 6, 1, 'rgba(0,0,0,0.18)'); }
  } else if (o < 0.4) { for (let f = 0; f < 4; f++) { const s = 1 + ((f + v) % 3), e = a + ((f * 5) % 9), t = b + ((f * 4) % 7); R(e, t + s, s + 1, 1, 'rgba(0,0,0,0.3)'); R(e, t, s + 1, s, P.s1); R(e, t, s, 1, P.s2); } }
  else if (o < 0.6 && !k) { R(a, b, 1, 5, P.gd); R(a + 1, b + 4, 4, 1, P.gd); R(a + 4, b + 5, 1, 3, P.gd); R(a + 1, b + 5, 3, 1, P.s1); }
  else if (o < 0.7 && ph === 5) { R(a, b, 7, 3, P.wd); R(a + 1, b, 3, 1, shade(P.wd, 0.2)); R(a + 3, b + 3, 5, 1, P.wd); }
  else if (o < 0.8 && ph === 5 && !k) puddle(R, x + 8, y + 8, P.w1, P);
}
function puddle(R, x, y, c, P) {
  for (let j = -3; j <= 3; j++) { const w = Math.round(7 * Math.sqrt(1 - (j * j) / 12)); R(x - w, y + j, w * 2, 1, j === -3 ? shade(c, -0.4) : j > 1 ? shade(c, 0.12) : c); }
  R(x - 4, y - 1, 4, 1, P.w2); R(x + 1, y + 1, 3, 1, P.w2);
}
const isPuddle = (S, tx, ty) => S.decor[S.idx(tx, ty)] === 5;

const chunks = new Map();
let owner = null;
function chunk(S, cx, cy) {
  const L = Math.min(gfx.level, 4);
  let h = L + 17 * S.phase;
  for (let y = cy * CT - 1; y <= cy * CT + CT; y++) for (let x = cx * CT - 1; x <= cx * CT + CT; x++) if (S.inside(x, y)) { const i = S.idx(x, y); h = (Math.imul(h, 31) + S.ground[i] * 64 + S.decor[i] * 2 + S.solid[i]) | 0; }
  const key = `${cx},${cy}`;
  let e = chunks.get(key);
  if (e) chunks.delete(key);
  if (!e || e.h !== h) e = { h, c: bake(S, cx, cy, L) };
  chunks.set(key, e);
  if (chunks.size > 140) chunks.delete(chunks.keys().next().value);
  return e.c;
}

// ---------------------------------------------------------------- props
// Gives flat sprites a surface by colour: leaves on greens, grain on browns, grit on greys.
const skins = [0, 1, 2, 3, 4].map(() => new WeakMap());
function skin(src, L = gfx.level) {
  let c = skins[L].get(src), x;
  if (c) return c;
  const img = polish(src, L), w = img.width, h = img.height, k = [0, 0.6, 1, 1.15, 1.3][L];
  [c, x] = makeCanvas(w, h);
  x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, r = d[o], g = d[o + 1], b = d[o + 2];
      if (d[o + 3] < 200 || r + g + b < 100) continue;
      let v;
      if (g > r * 1.15 && g > b * 1.15) { const q = cells(i, j, 4, 4, 81); v = Math.max(-0.7, Math.min(0.9, q.lit === -1 ? 0 : q.lit)) * 0.24 + (q.id > 0.7 ? 0.14 : q.id < 0.25 ? -0.14 : 0) + (0.5 - j / h) * 0.16 + (0.5 - i / w) * 0.14; }
      else if (r > b * 1.25) v = (hash(i >> 2, j, 82) - 0.5) * 0.16 + (hash(i, j, 83) - 0.5) * 0.05;
      else { v = (hash(i, j, 84) - 0.5) * 0.1 + (vnoise(i / 5, j / 5, 64, 85) - 0.5) * 0.2; }
      if (L > 1 && w > 12) v += (0.5 - i / w) * 0.14;
      v *= k;
      const t = v < 0 ? [14, 8, 34] : [255, 246, 216], a = Math.min(0.5, Math.abs(v));
      d[o] = r + (t[0] - r) * a; d[o + 1] = g + (t[1] - g) * a; d[o + 2] = b + (t[2] - b) * a;
    }
  x.putImageData(id, 0, 0);
  skins[L].set(src, c);
  return c;
}

const SWAY = { tree: 1.6, oak: 1.6, topiary: 1, planter: 1, bush: 0.8, banner: 1.2 };
export function prop(S, ctx, q, src, ox, oy, dx, dy, w, h) {
  const L = gfx.level, img = skin(src), x = Math.round(dx + ox), y = Math.round(dy + oy), am = SWAY[q.type];
  if (!q.wall) blob(ctx, q.tx * ST + (w * ST) / 2 + ox, (q.ty + h) * ST - 2 + oy, w * 8 + 1, L > 1 ? 4 : 3, 0.3);
  if (L < 3 || !am) { ctx.drawImage(img, x, y); return; }
  // the crown drifts a pixel or two in the breeze, the trunk stays put
  const ph = S.t * 1.1 + q.tx * 0.9 + q.ty * 0.5, hang = q.type === 'banner';
  for (let j = 0; j < img.height; j += 7) {
    const up = hang ? j / img.height : 1 - j / (img.height * 0.75);
    ctx.drawImage(img, 0, j, img.width, 7, x + (up > 0 ? Math.round(Math.sin(ph + j * 0.05) * am * up) : 0), y + j, img.width, 7);
  }
}
function blob(ctx, x, y, rx, ry, a) {
  ctx.fillStyle = `rgba(10,6,24,${a})`;
  for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry + 1))); ctx.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); }
}
// A person's shadow on the ground, and their shaded sprite.
export const contact = (ctx, x, y) => blob(ctx, x, y, 7, 2, 0.3);
export const person = (img) => polish(img);

// Shadows thrown over the ground. The sun comes from the front left, so they
// fall behind and to the right; near a fire (Ultra) they also point away from it.
let sh = null;
function shadows(S, ctx, casters, ox, oy, W, H) {
  const L = gfx.level, m = MOOD[S.phase - 1];
  if (!sh || sh[0].width !== W || sh[0].height !== H) sh = makeCanvas(W, H);
  const [c, x] = sh;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  const len = S.phase === 3 ? 1.1 : 0.7, rise = 0.32;
  for (const k of casters) { x.setTransform(1, 0, -len, rise, Math.round(k.x + ox), Math.round(k.y + oy)); x.drawImage(silhouette(k.img), -k.img.width >> 1, -k.img.height + 1); }
  ctx.globalAlpha = m.sun;
  ctx.drawImage(c, 0, 0);
  if (L > 3) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    for (const k of casters) {
      if (k.img.width > 50) continue;
      let best = null, bd = 95;
      for (const l of S.lights) if (l.flicker > 0.09 || l.r === 40) { const d = Math.hypot(l.x - k.x, l.y + 10 - k.y); if (d < bd && d > 12) { bd = d; best = l; } }
      if (!best) continue;
      const dx = (k.x - best.x) / bd, dy = (k.y - best.y - 10) / bd, s = 0.5 + bd / 110, f = dy < 0 ? -1 : 1;
      x.globalAlpha = 1 - bd / 95;
      x.setTransform(Math.max(0.35, Math.abs(dy)), -dx * 0.5 * f, -dx * s, -dy * s * 0.7, Math.round(k.x + ox), Math.round(k.y + oy));
      x.drawImage(silhouette(k.img), -k.img.width >> 1, -k.img.height + 1);
    }
    x.globalAlpha = 1;
    ctx.globalAlpha = S.phase < 3 ? 0.18 : 0.5;
    ctx.drawImage(c, 0, 0);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- ground pass
// propImg(q) gives [image, x, y, w, h] for a prop: its art, place and footprint.
export function ground(S, ctx, cx, cy, W, H, ox, oy, propImg, playerImg) {
  const L = gfx.level, t = S.t, P = S.P;
  if (owner !== S) { chunks.clear(); owner = S; }
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + ox), Math.round(y + oy), w, h); };
  for (let y = Math.max(0, Math.floor(cy / CP)); y * CP < cy + H && y * CT < S.rows; y++)
    for (let x = Math.max(0, Math.floor(cx / CP)); x * CP < cx + W && x * CT < S.cols; x++) ctx.drawImage(chunk(S, x, y), x * CP + ox, y * CP + oy);
  // bake one chunk just off screen per frame, so walking never has to wait for one
  ahead: for (let y = Math.max(0, Math.floor(cy / CP) - 1); (y - 1) * CP < cy + H && y * CT < S.rows; y++)
    for (let x = Math.max(0, Math.floor(cx / CP) - 1); (x - 1) * CP < cx + W && x * CT < S.cols; x++) if (!chunks.has(`${x},${y}`)) { chunk(S, x, y); break ahead; }
  const people = [...S.npcs.map((n) => ({ x: n.x, y: n.y, flip: n.flip, img: n.moving ? n.frames.walk[Math.floor(n.anim * 8) % 2] : n.frames.idle })), { x: S.player.x, y: S.player.y, flip: S.player.flip, img: playerImg }]
    .filter((n) => n.x > cx - 40 && n.x < cx + W + 20 && n.y > cy - 20 && n.y < cy + H + 50);
  // live water, puddles and swaying clumps
  const r1 = Math.min(S.rows - 1, Math.floor((cy + H) / ST) + 1), c1 = Math.min(S.cols - 1, Math.floor((cx + W) / ST));
  for (let ty = Math.max(0, Math.floor(cy / ST)); ty <= r1; ty++)
    for (let tx = Math.max(0, Math.floor(cx / ST)); tx <= c1; tx++) {
      const x = tx * ST, y = ty * ST;
      if (S.ground[S.idx(tx, ty)] === WATER) {
        for (let b = 0; b < (L > 1 ? 3 : 1); b++) {
          const a = Math.sin(t * 1.3 + tx * 1.7 + ty * 2.3 + b * 2.1), e = Math.floor(hash(tx, ty, 90 + b) * 11);
          if (a > 0.1) R(x + e + Math.round(a * 2), y + ((e * 5 + b * 6) % 15), Math.round(2 + a * 4), 1, b === 1 ? '#ffffff' : P.w2);
        }
        if (L > 2 && Math.sin(t * 1.9 + tx * 5 + ty * 3) > 0.9) { R(x + 7, y + 6, 3, 1, '#ffffff'); R(x + 8, y + 5, 1, 3, '#ffffff'); }
        if (L > 3 && Math.sin(t * 0.5 + tx * 2 - ty) > 0.3) { ctx.globalAlpha = 0.18; R(x, y + 3, 16, 2, '#ffffff'); R(x + 3, y + 9, 12, 1, '#ffffff'); ctx.globalAlpha = 1; }
      } else if (L > 2 && clump(S, tx, ty)) tuft(R, x + 8, y + 12, P, L > 3 ? 9 : 7, tx + ty, Math.sin(t * 1.4 + tx * 0.7) * 1.3);
      else if (L > 3 && isPuddle(S, tx, ty)) { // whoever stands by a puddle shows in it, upside down
        const px = x + 7 + (Math.floor(hash(tx, ty, 71) * 7) % 3), py = y + 8;
        ctx.save();
        ctx.beginPath(); ctx.ellipse(px + ox, py + oy, 7, 3, 0, 0, 7); ctx.clip();
        ctx.globalAlpha = 0.55;
        for (const n of people) if (Math.abs(n.x - px) < 18 && n.y <= py + 2 && n.y > py - 16) { ctx.setTransform(1, 0, 0, -0.6, Math.round(n.x + ox), Math.round(Math.max(n.y, py - 3) + oy)); ctx.drawImage(n.img, -n.img.width >> 1, -n.img.height); ctx.setTransform(1, 0, 0, 1, 0, 0); }
        ctx.restore();
        R(px - 4 + Math.round(Math.sin(t + tx) * 2), py, 3, 1, '#ffffff');
      }
    }
  if (L < 2) return;
  const cast = people.slice();
  for (const q of S.props) {
    if (q.wall || q.type === 'cell' || q.type === 'bars' || q.type === 'grate') continue;
    const [img, dx, dy, w, h] = propImg(q);
    if (dx > cx + W || dx + img.width + 50 < cx || dy > cy + H || dy + img.height < cy) continue;
    cast.push({ x: dx + img.width / 2, y: (q.ty + h) * ST - 2, img });
    void w;
  }
  shadows(S, ctx, cast, ox, oy, W, H);
}

// ---------------------------------------------------------------- light and air
const map = new LightMap();
const fireish = (l) => l.flicker >= 0.15;
const lampColor = (l) => (fireish(l) ? '#ff9c4a' : l.r === 18 || l.r === 30 ? '#58e0a8' : l.r === 40 && l.flicker > 0.1 ? '#80b8d0' : '#ffd490');

// Tiling soft noise, used for cloud shadows and fog.
const clouds = new Map();
function cloud(color, cut0) {
  const key = color + cut0;
  if (clouds.has(key)) return clouds.get(key);
  const [c, x] = makeCanvas(128, 128), id = x.createImageData(128, 128), q = rgb(color);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const n = vnoise(i / 32, j / 32, 4, 5) * 0.6 + vnoise(i / 16, j / 16, 8, 6) * 0.28 + vnoise(i / 8, j / 8, 16, 7) * 0.12;
    const o = (j * 128 + i) * 4; id.data[o] = q[0]; id.data[o + 1] = q[1]; id.data[o + 2] = q[2];
    id.data[o + 3] = Math.max(0, Math.min(1, (n - cut0) * 4)) * 255;
  }
  x.putImageData(id, 0, 0);
  clouds.set(key, c);
  return c;
}
function drift(ctx, img, x, y, sx, sy, W, H, a) {
  const w = 128 * sx, h = 128 * sy;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.imageSmoothingEnabled = true;
  for (let j = (((y % h) + h) % h) - h; j < H; j += h) for (let i = (((x % w) + w) % w) - w; i < W; i += w) ctx.drawImage(img, i, j, w, h);
  ctx.restore();
}

let beamC = new Map();
function beams(ctx, S, W, H, m) {
  let c = beamC.get(m.beam), x;
  if (!c) {
    [c, x] = makeCanvas(260, 240);
    const g = x.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, rgba(m.beam, 0.55)); g.addColorStop(0.6, rgba(m.beam, 0.22)); g.addColorStop(1, rgba(m.beam, 0));
    x.fillStyle = g;
    for (let [a, w] of [[10, 20], [44, 8], [64, 30], [112, 12]]) for (let n = 0; n < 3; n++, a += 2, w -= 4) { x.globalAlpha = 0.4; if (w < 2) break; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + w, 0); x.lineTo(a + w * 1.6 + 110, 240); x.lineTo(a + 105, 240); x.fill(); }
    beamC.set(m.beam, c);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gap = 430, off = S.cam.x * 0.8;
  for (let k = Math.floor((off - 260) / gap); k * gap < off + W; k++) { ctx.globalAlpha = 0.3 + 0.07 * Math.sin(S.t * 0.4 + k * 2); ctx.drawImage(c, Math.round(k * gap + 60 + hash(k, 1) * 80 - off), 0, 260, H); }
  ctx.restore();
}

// Everything over the scene: darkness, glows, weather, foreground.
export function light(S, ctx, W, H, ox, oy) {
  const L = gfx.level, P = S.P, t = S.t, m = MOOD[S.phase - 1], dark = P.dark, pl = S.player;
  const near = (l, r) => l.x + ox > -r && l.x + ox < W + r && l.y + oy > -r && l.y + oy < H + r;
  if (L < 3) {
    if (P.tint) { ctx.fillStyle = P.tint; ctx.fillRect(0, 0, W, H); }
    if (dark) S.drawDark(ctx, W, H, ox, oy);
    if (L > 1) for (const l of S.lights) if (near(l, l.r)) addGlow(ctx, l.x + ox, l.y + oy, l.r * (fireish(l) ? 1.1 : 0.8), lampColor(l), (fireish(l) ? 0.34 : 0.26) * (dark ? 1 : 0.7) * flicker(t, l.ph));
    return;
  }
  if (m.cloud) drift(ctx, cloud('#1a2250', 0.5), ox + t * 7, oy + t * 3, 3, 2.4, W, H, m.cloud);
  map.begin(W, H, m.amb);
  if (S.phase > 2) map.add(pl.x + ox, pl.y - 10 + oy, 120, '#fff4e4', S.phase === 3 ? 0.35 : 0.85);
  for (const l of S.lights) if (near(l, l.r * 2)) map.add(l.x + ox, l.y + oy, l.r * (S.phase === 4 ? 1.35 : fireish(l) ? 1.9 : 1.5) * flicker(t, l.ph), lampColor(l), S.phase === 4 ? 0.7 : dark > 0.3 ? 0.95 : dark ? 0.6 : 0.3);
  for (const c of S.critters) if (c.type === 'firefly') map.add(c.x + ox, c.y - (c.z || 0) + oy, 18, '#f0e070', 0.3 + 0.3 * Math.sin(t * 1.3 + c.hx));
  map.apply(ctx);
  if (m.warm) { // low sun from the top left
    const g = ctx.createLinearGradient(0, 0, W * 0.8, H);
    g.addColorStop(0, rgba(m.warm, 0.2)); g.addColorStop(0.6, rgba(m.warm, 0.05)); g.addColorStop(1, 'rgba(40,40,120,0.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  for (const l of S.lights) if (near(l, l.r)) addGlow(ctx, l.x + ox, l.y + oy, l.r * (fireish(l) ? 1.3 : 0.8), lampColor(l), (fireish(l) ? 0.42 : 0.3) * (S.phase === 5 ? 1 : 0.6) * flicker(t, l.ph));
  garlands(S, ctx, W, H, ox, oy);
  if (m.beam) beams(ctx, S, W, H, m);
  // drifting pollen, petals, dust or spores; they hang in the world as you walk
  const wrap = (v, n) => ((v % n) + n) % n;
  for (let i = 0; i < m.n * (L > 3 ? 1.6 : 1); i++) {
    const d = 0.8 + hash(i, 3) * 0.5, x = wrap(hash(i, 1) * 900 + t * (S.phase > 3 ? 2 : 9) * d + ox * d + Math.sin(t * 0.8 + i) * 6, W + 20) - 10, y = wrap(hash(i, 2) * 700 + t * (S.phase > 3 ? -2 : 6) * d + oy * d + Math.sin(t * 1.1 + i * 2) * 3, H + 20) - 10;
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 0.7 + i * 1.9);
    ctx.fillStyle = m.bits[i % m.bits.length];
    ctx.fillRect(Math.round(x), Math.round(y), S.phase < 4 && i % 3 === 0 ? 2 : 1, 1);
    if (S.phase === 5 && i % 2 === 0) addGlow(ctx, x, y, 6, '#50d090', 0.3);
  }
  ctx.globalAlpha = 1;
  if (L < 4) return;
  if (m.fog) { drift(ctx, cloud(m.fog, 0.46), ox + t * 5, oy + 20, 3, 1.3, W, H, m.fa); drift(ctx, cloud(m.fog, 0.5), ox * 1.1 - t * 4, oy * 1.1, 2, 0.9, W, H, m.fa * 0.7); }
  bloom(ctx, W, H, dark > 0.3 ? 0.5 : dark ? 0.34 : 0.2);
  front(S, ctx, W, H);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, W * 0.66);
  g.addColorStop(0, 'rgba(10,6,24,0)'); g.addColorStop(1, 'rgba(10,6,24,0.3)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// Strings of pennants and little lanterns between neighbouring lamp posts.
const PENNANT = ['#d8604a', '#e8c060', '#5a9a8a', '#e8dcc0'];
function garlands(S, ctx, W, H, ox, oy) {
  if (S.phase !== 2 && S.phase !== 3) return;
  const g = (S.strings ||= (() => {
    const posts = S.props.filter((q) => q.type === 'lamp'), used = new Set(), out = [];
    posts.forEach((a, i) => posts.forEach((b, j) => {
      const d = Math.abs(b.tx - a.tx);
      if (j === i || b.tx <= a.tx || d < 5 || d > 20 || Math.abs(b.ty - a.ty) > 6 || used.has(i) || used.has(-j - 1)) return;
      used.add(i); used.add(-j - 1);
      out.push([a.tx * ST + 8, a.ty * ST - 16, b.tx * ST + 8, b.ty * ST - 16]);
    }));
    return out;
  })());
  for (const [x0, y0, x1, y1] of g) {
    if (x1 + ox < 0 || x0 + ox > W || Math.max(y0, y1) + oy < -30 || Math.min(y0, y1) + oy > H) continue;
    for (let x = x0; x <= x1; x++) {
      const u = (x - x0) / (x1 - x0), y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (16 + Math.sin(S.t * 0.9 + x0)), k = x - x0, X = Math.round(x + ox), Y = Math.round(y + oy);
      ctx.fillStyle = '#3a2a28'; ctx.fillRect(X, Y, 1, 1);
      if (k % 32 === 24 && k < x1 - x0 - 6) { addGlow(ctx, X, Y + 4, 20, '#ffc860', 0.35); ctx.fillStyle = '#8a4a2a'; ctx.fillRect(X - 1, Y + 1, 4, 1); ctx.fillStyle = '#ffe49a'; ctx.fillRect(X - 1, Y + 2, 4, 4); ctx.fillStyle = '#ffb850'; ctx.fillRect(X - 1, Y + 5, 4, 1); }
      const f = k % 8;
      if (f < 4 && k % 32 < 20) { ctx.fillStyle = PENNANT[(k >> 3) % 4]; ctx.fillRect(X, Y + 1, 1, f === 0 || f === 3 ? 2 : 4); }
    }
  }
}

// Ultra's foreground: dark shapes close to the camera, hugging the two upper
// corners, sliding a little faster than the ground.
const fronts = new Map();
function front(S, ctx, W, H) {
  const ph = S.phase;
  let c = fronts.get(ph), x;
  if (!c) {
    [c, x] = makeCanvas(120, 200);
    const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), w, h); };
    if (ph === 1 || ph === 3) { // a leafy bough
      for (let i = 0; i < 84; i++) R(i, 20 + Math.sin(i / 14) * 5 - i * 0.08, 1, Math.max(1, 5 - i / 18), '#2a1c18');
      for (let i = 0; i < 150; i++) {
        const u = hash(i, 1, 95), a = u * u * 104, b = 4 + hash(i, 2, 95) * (54 - a * 0.42), s = 3 + (hash(i, 3, 95) * 3 | 0), col = ['#12301c', '#1a4424', '#245a2c'][i % 3];
        R(a, b, s + 2, s - 1, col); R(a + 1, b - 1, s, s + 1, col); R(a + 1, b - 1, 2, 1, '#3c7a38');
        if (ph === 3 && i % 6 === 0) { R(a + 1, b + 1, 3, 3, '#b85878'); R(a + 1, b + 1, 2, 1, '#e890a8'); }
      }
    } else if (ph === 2) { // the edge of an awning with its fringe, and a lantern
      for (let i = 0; i < 108; i++) { const d = 30 - i * 0.2, s = (i >> 3) % 2, e = [0, 2, 3, 4, 4, 3, 2, 0][i % 8]; R(i, 0, 1, d, s ? '#6e2c28' : '#8a7a64'); R(i, d, 1, e, s ? '#561f20' : '#6e6050'); R(i, d - 3, 1, 1, s ? '#8a3c34' : '#a8987e'); }
      R(22, 26, 1, 16, '#2a1c18'); R(17, 42, 11, 13, '#2a1c18'); R(19, 44, 7, 9, '#ffcf70'); R(21, 45, 3, 7, '#fff0b8');
    } else if (ph === 4) { // a pillar, a drape and its tassel
      for (let i = 0; i < 16; i++) R(i, 0, 1, 200, ['#23233a', '#2c2c46', '#363654', '#2a2a42', '#1c1c30'][Math.min(4, i >> 1)]);
      for (let i = 16; i < 76; i++) { const k = (i - 16) / 60, d = 34 * (1 - k) * (1 - k) + 18; R(i, 0, 1, d, (i >> 2) % 3 ? '#4a1420' : '#601a2a'); R(i, d, 1, 2, '#9a7a28'); }
    } else { // hanging chains and teeth of rock
      for (let i = 0; i < 100; i++) { const d = 24 + 22 * hash(i >> 3, 7, 95) * (1 - i / 110) * (1 - Math.abs((i % 8) - 4) / 5); R(i, 0, 1, d, i % 8 < 3 ? '#241c18' : '#1a1410'); }
      for (const [a, n] of [[14, 9], [46, 6], [70, 4]]) for (let i = 0; i < n; i++) { const y = 18 + i * 7; R(a, y, 4, 7, '#3c3640'); R(a + 1, y + 2, 2, 3, '#14100e'); R(a, y, 1, 6, '#57505c'); }
    }
    fronts.set(ph, c);
  }
  const s = Math.round(Math.sin(S.t * 0.6) * (ph === 1 || ph === 3 ? 1.5 : 0.6)), k = Math.min(1, W / 347);
  const p = Math.max(0, Math.min(1, S.cam.x / Math.max(1, S.cols * ST - W)));
  const y = 18 - Math.round(Math.max(0, S.cam.y) * 0.04);
  ctx.drawImage(c, Math.round(-8 - p * 34 * k) + s, y);
  ctx.save();
  ctx.translate(W + Math.round(8 + (1 - p) * 34 * k) - s, y);
  ctx.scale(-1, 1);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  void H;
}
