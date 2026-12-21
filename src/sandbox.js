// The phase sandbox: the walk-around map between levels, seen top down at an
// angle. Each phase gets its own themed area with the five stops (three
// dungeons, the puzzle room and Barty's shop) spread out over it, and it is
// full of animals going about their day, humans doing the chores, and
// critters. Walk with WASD (or the arrows), press E (or Enter) at a door to go
// in, or next to someone to talk.
//
// Size: never bigger than the smallest level of the phase (its first
// dungeon); every phase uses the same size (SANDBOX_COLS/ROWS below).
import { makeRng } from './rng.js';
import { NODES, canVisit, nodeTitle, difficulty } from './worldmap.js';
import { levelSize, CW, CH } from './levelgen.js';
import { drawText, textWidth } from './font.js';
import { makeCanvas, painter, outline, drawCritter, drawHuman } from './art.js';
import { CAST, CROWD, BARKS, CROWD_NAMES, CROWD_LINES, SPECIES, HUMANS } from './npcs.js';
import { SHOPKEEPER } from './animals.js';
import { input } from './input.js';
import { sfx } from './sfx.js';

export const ST = 16; // sandbox tile size in pixels

// Every phase's sandbox is the same size (Kris: phase 2's size suits them all,
// no need to scale up). Still capped by the phase's first dungeon.
export const SANDBOX_COLS = 58, SANDBOX_ROWS = 36;
export function sandboxSize(phase) {
  const d1 = levelSize(difficulty(phase, 'd1'));
  return { cols: Math.min(d1.cx * CW, SANDBOX_COLS), rows: Math.min(d1.cy * CH, SANDBOX_ROWS) };
}

// Ground: 0 grass/floor, 1 path, 2 water, 3 wall, 4 plaza floor
const G = { BASE: 0, PATH: 1, WATER: 2, WALL: 3, PLAZA: 4 };

// Colours per phase.
const PAL = [
  { g1: '#6cc458', g2: '#63bb50', gd: '#4f9e40', p1: '#c8a070', p2: '#bd9566', pe: '#9a7448', f1: '#d0ac7c', f2: '#c4a070', w1: '#4f9ee0', w2: '#8fd0f8',
    wt: '#3f8a3a', wf: '#24602a', wd: '#5aa84a', s1: '#8a8a8e', s2: '#aaaaae', s3: '#5a5a60', dark: 0, leaf: ['#ffe680', '#ffffff'] },
  { g1: '#b4a088', g2: '#ab9780', gd: '#8a7662', p1: '#d4c4a4', p2: '#cbbb9a', pe: '#9a8a70', f1: '#dccca8', f2: '#d2c29e', w1: '#5aa0d8', w2: '#a0d4f4',
    wt: '#b8483a', wf: '#efdcb8', wd: '#7a5a3a', s1: '#a88a6a', s2: '#c8a888', s3: '#6a5038', dark: 0, leaf: [] },
  { g1: '#4f9a40', g2: '#48923a', gd: '#3a7a30', p1: '#c0b8ac', p2: '#b6aea2', pe: '#7e766c', f1: '#c8c0b2', f2: '#bcb4a8', w1: '#4f88c8', w2: '#9ac8ec',
    wt: '#3f8a3a', wf: '#2a5a26', wd: '#5aa04a', s1: '#a8a4a0', s2: '#c8c4c0', s3: '#6c6864', dark: 0.18, tint: 'rgba(255,120,60,0.10)', leaf: ['#ffa8c8', '#ffffff'] },
  { g1: '#5a5a6a', g2: '#555565', gd: '#40404e', p1: '#8a1a2a', p2: '#801626', pe: '#d8a830', f1: '#62627a', f2: '#5a5a72', w1: '#2a3a58', w2: '#4a6088',
    wt: '#6a6a80', wf: '#4a4a5e', wd: '#3a3a4c', s1: '#5a5a74', s2: '#7a7a94', s3: '#383848', dark: 0.5, leaf: ['#9a9aa8'] },
  { g1: '#3e3228', g2: '#392d24', gd: '#4e4034', p1: '#4e4842', p2: '#48423c', pe: '#2a2420', f1: '#55504a', f2: '#4c4742', w1: '#1e2a30', w2: '#3a5060',
    wt: '#3e342c', wf: '#2a221c', wd: '#3a4a2a', s1: '#4a4038', s2: '#5e5248', s3: '#2a221c', dark: 0.72, leaf: [] },
];

// Footprints (tiles) of the five stops.
const STOP_SIZE = { dungeon: [5, 3], puzzle: [5, 3], shop: [6, 3], gate: [7, 4] };
const PLAZA = [0.5, 0.5];

// Where the six stops go (Kris: shuffle them, not the same spots every
// phase). The map is split into 3 x 2 areas around the central plaza; each
// stop takes one area, nudged a little within it. The puzzle room and the
// shop always land in opposite areas so they stay spread out. The layout comes
// from the run's seed, so it's the same each time you come back to a phase.
function layoutStops(rng) {
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) cells.push([c, r]);
  const take = (c, r) => cells.splice(cells.findIndex(([a, b]) => a === c && b === r), 1)[0];
  const out = {};
  const pz = take(...rng.pick(cells));
  out.pz = pz;
  out.sh = take(2 - pz[0], 1 - pz[1]);
  for (const id of ['start', 'd1', 'd2', 'd3']) out[id] = cells.splice(Math.floor(rng.next() * cells.length), 1)[0];
  const X = [[0.13, 0.2], [0.44, 0.56], [0.8, 0.87]], Y = [[0.17, 0.25], [0.74, 0.82]];
  const at = ([lo, hi]) => lo + rng.next() * (hi - lo);
  for (const id of Object.keys(out)) {
    const [c, r] = out[id];
    let x = at(X[c]);
    if (id === 'start') x = Math.min(0.82, Math.max(0.14, x)); // room for the tents, bench and cauldron
    out[id] = [x, at(Y[r])];
  }
  return out;
}

// -------------------------------------------------------------- prop art
// Each prop is drawn once into a small canvas (with the usual dark outline)
// and cached. cw/ch: canvas size; ox/oy: where the canvas sits relative to the
// top left of the prop's footprint (tall things reach up above it).

function ellipse(x, cx, cy, rx, ry, c) {
  x.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.5))));
    x.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

const PROPS = {
  tree: { w: 1, h: 1, cw: 30, ch: 34, ox: -7, oy: -18, art(R, D, P, v) {
    const leaf = v % 7 === 3 ? ['#a8701a', '#d89a2a', '#f2c050'] : ['#2f7a2e', '#45a040', '#78c860'];
    R(13, 20, 4, 14, '#6a4a2a'); R(12, 31, 6, 2, '#5a3a20');
    D(15, 12, 11 + (v % 2), leaf[0]); D(13, 10, 9, leaf[1]); D(10, 7, 4, leaf[2]);
  } },
  oak: { w: 2, h: 2, cw: 64, ch: 74, ox: -16, oy: -42, art(R, D) {
    R(26, 44, 12, 30, '#6a4a2a'); R(22, 68, 20, 6, '#5a3a20'); R(28, 46, 3, 20, '#8a6a40');
    D(32, 26, 25, '#2f7a2e'); D(28, 21, 20, '#45a040'); D(21, 14, 9, '#78c860');
    for (const [a, b] of [[40, 30], [20, 34], [44, 16], [30, 8]]) D(a, b, 2, '#ff6a8a');
  } },
  bush: { w: 1, h: 1, cw: 18, ch: 16, ox: -1, oy: 1, art(R, D, P, v) { D(9, 8, 7, '#2f7a2e'); D(8, 7, 5, '#45a040'); if (v % 2) { R(5, 6, 2, 2, '#ff4057'); R(11, 9, 2, 2, '#ff4057'); } } },
  rock: { w: 1, h: 1, cw: 16, ch: 13, ox: 0, oy: 3, art(R, D, P) { R(2, 3, 12, 9, P.s1); R(3, 1, 9, 3, P.s2); R(4, 10, 10, 2, P.s3); R(5, 4, 2, 1, P.s2); } },
  hay: { w: 1, h: 1, cw: 16, ch: 16, ox: 0, oy: 0, art(R) { R(1, 2, 14, 13, '#d8b850'); R(1, 2, 14, 3, '#f0d878'); R(1, 7, 14, 1, '#a88830'); R(1, 11, 14, 1, '#a88830'); } },
  log: { w: 2, h: 1, cw: 32, ch: 12, ox: 0, oy: 4, art(R, D) { R(1, 2, 28, 8, '#7a5030'); R(1, 2, 28, 2, '#9a6a40'); D(28, 6, 4, '#c8a070'); D(28, 6, 2, '#a07a4a'); } },
  scarecrow: { w: 1, h: 1, cw: 20, ch: 30, ox: -2, oy: -14, art(R, D) {
    R(9, 8, 2, 22, '#6a4a2a'); R(1, 11, 18, 2, '#6a4a2a'); R(6, 11, 8, 10, '#5a7ab0'); R(6, 15, 8, 1, '#3a5a90');
    D(10, 6, 4, '#e0c060'); R(8, 5, 1, 1, '#1a1220'); R(11, 5, 1, 1, '#1a1220'); R(4, 1, 12, 2, '#5a3a20'); R(7, 0, 6, 2, '#5a3a20');
  } },
  fenceH: { w: 1, h: 1, cw: 16, ch: 14, ox: 0, oy: 1, solid: true, outline: false, art(R) { R(1, 1, 2, 12, '#8a6a40'); R(13, 1, 2, 12, '#8a6a40'); R(0, 4, 16, 2, '#c8a070'); R(0, 9, 16, 2, '#c8a070'); } },
  fenceV: { w: 1, h: 1, cw: 16, ch: 18, ox: 0, oy: -2, solid: true, outline: false, art(R) { R(6, 0, 3, 18, '#c8a070'); R(5, 0, 5, 3, '#8a6a40'); R(5, 9, 5, 3, '#8a6a40'); } },
  farmhouse: { w: 6, h: 3, cw: 96, ch: 82, ox: 0, oy: -34, art(R) {
    R(72, 0, 9, 16, '#8a5a4a'); R(71, 0, 11, 3, '#6a4a3a');
    R(4, 34, 88, 48, '#e8d8b8'); R(4, 34, 88, 3, '#c8b898');
    for (let i = 0; i < 26; i += 4) R(i, 8 + i, 96 - i * 2, 4, i % 8 ? '#b8483a' : '#a03a30');
    R(0, 32, 96, 4, '#8a2a24');
    R(42, 56, 12, 26, '#5a3a20'); R(51, 68, 2, 2, '#ffd23f');
    for (const wx of [14, 68]) { R(wx, 46, 14, 12, '#3a2a20'); R(wx + 1, 47, 12, 10, '#2b3550'); R(wx + 6, 47, 2, 10, '#3a2a20'); R(wx + 1, 51, 12, 2, '#3a2a20'); R(wx - 1, 58, 16, 2, '#8a5a30'); R(wx, 56, 14, 2, '#ff6a8a'); }
  } },
  tent: { w: 3, h: 2, cw: 48, ch: 44, ox: 0, oy: -12, art(R, D, P, v) {
    const c = v % 2 ? '#c8b890' : '#a8b878', d = v % 2 ? '#a89870' : '#889858';
    for (let i = 0; i < 44; i++) { const half = Math.round(4 + i * 0.46); R(24 - half, i, half * 2, 1, i > 38 ? d : c); }
    for (let i = 14; i < 44; i++) { const half = Math.round((i - 14) * 0.22); R(24 - half, i, half * 2 + 1, 1, '#2a2018'); }
    R(23, 0, 2, 44, d);
  } },
  campfire: { w: 1, h: 1, cw: 16, ch: 16, ox: 0, oy: 0, art(R) { R(1, 10, 14, 5, '#6a6a70'); R(3, 11, 10, 3, '#2a2018'); R(3, 9, 10, 2, '#6a4a2a'); R(6, 7, 4, 3, '#8a5a30'); } },
  // the big notice board at the phase 1 camp (Arcana and Engineering tips)
  guide: { w: 3, h: 1, cw: 48, ch: 44, ox: 0, oy: -28, art(R) {
    R(6, 20, 3, 24, '#6a4a2a'); R(39, 20, 3, 24, '#6a4a2a'); R(7, 20, 1, 24, '#8a6a40'); R(40, 20, 1, 24, '#8a6a40');
    R(0, 0, 48, 32, '#c89020'); R(1, 1, 46, 30, '#ffd23f'); R(3, 3, 42, 26, '#f4e8c8'); R(3, 3, 42, 1, '#fff8e0');
    R(0, 31, 48, 1, '#8a5a10');
    R(2, 2, 2, 2, '#8a5a10'); R(44, 2, 2, 2, '#8a5a10'); R(2, 28, 2, 2, '#8a5a10'); R(44, 28, 2, 2, '#8a5a10');
  } },
  flag: { w: 1, h: 1, cw: 16, ch: 40, ox: 0, oy: -24, outline: false, art(R) { R(7, 0, 2, 40, '#d8d0c0'); R(6, 37, 4, 3, '#8a8a90'); } },
  well: { w: 2, h: 2, cw: 32, ch: 46, ox: 0, oy: -14, art(R, D, P) {
    R(3, 2, 2, 30, '#6a4a2a'); R(27, 2, 2, 30, '#6a4a2a'); for (let i = 0; i < 10; i += 2) R(i, 2 + i / 2, 32 - i * 2, 2, i % 4 ? '#a03a30' : '#b8483a');
    R(1, 24, 30, 20, P.s1); R(1, 24, 30, 4, P.s2); R(4, 27, 24, 6, '#1a2a3a'); R(14, 14, 4, 8, '#8a6a40'); R(15, 10, 2, 4, '#3a3a40');
  } },
  stall: { w: 3, h: 2, cw: 48, ch: 46, ox: 0, oy: -14, art(R, D, P, v) {
    const cols = ['#d0503a', '#3a7ad0', '#3a9a4a', '#c8a020', '#8a4ac0'], c = cols[v % cols.length];
    R(2, 8, 3, 38, '#6a4a2a'); R(43, 8, 3, 38, '#6a4a2a');
    R(0, 26, 48, 20, '#a8784a'); R(0, 26, 48, 4, '#c8986a'); R(0, 36, 48, 1, '#8a5a30');
    const goods = [['#ff4057', '#ffd23f', '#5ad24a'], ['#f2e2bc', '#d8c898'], ['#ff9a3e', '#8a5a30'], ['#c8a0f0', '#7fd8ff', '#ffffff'], ['#e8e0d0', '#a8a8b0']][(v >> 1) % 5];
    for (let i = 0; i < 9; i++) D(5 + i * 4.6, 24, 2, goods[i % goods.length]);
    for (let i = 0; i < 8; i++) R(i * 6, 0, 6, 12, i % 2 ? '#f2e2bc' : c);
    for (let i = 0; i < 8; i++) R(i * 6 + 1, 12, 4, 2, i % 2 ? '#f2e2bc' : c);
  } },
  crate: { w: 1, h: 1, cw: 16, ch: 16, ox: 0, oy: 0, art(R) { R(1, 1, 14, 14, '#b08050'); R(1, 1, 14, 3, '#c89a68'); R(2, 4, 12, 1, '#7a5030'); R(2, 9, 12, 1, '#7a5030'); R(4, 4, 1, 11, '#7a5030'); R(11, 4, 1, 11, '#7a5030'); } },
  barrel: { w: 1, h: 1, cw: 14, ch: 18, ox: 1, oy: -2, art(R) { R(1, 2, 12, 15, '#8a5a30'); R(1, 2, 12, 3, '#a8784a'); R(1, 6, 12, 1, '#4a4a50'); R(1, 13, 12, 1, '#4a4a50'); R(3, 3, 8, 1, '#6a4020'); } },
  sacks: { w: 1, h: 1, cw: 16, ch: 14, ox: 0, oy: 2, art(R, D) { D(5, 8, 5, '#d8c898'); D(11, 8, 5, '#c8b888'); R(4, 2, 2, 2, '#8a7a50'); R(10, 2, 2, 2, '#8a7a50'); } },
  cart: { w: 2, h: 1, cw: 34, ch: 24, ox: -1, oy: -8, art(R, D) {
    R(2, 4, 30, 12, '#a8784a'); R(2, 4, 30, 3, '#c8986a'); for (let i = 0; i < 6; i++) D(6 + i * 4.5, 3, 2, ['#ff4057', '#5ad24a', '#ffd23f'][i % 3]);
    D(8, 18, 5, '#5a3a20'); D(8, 18, 2, '#8a6a40'); D(26, 18, 5, '#5a3a20'); D(26, 18, 2, '#8a6a40');
  } },
  lamp: { w: 1, h: 1, cw: 10, ch: 36, ox: 3, oy: -20, art(R) { R(4, 6, 2, 28, '#3a3a44'); R(1, 0, 8, 8, '#2a2a30'); R(2, 2, 6, 4, '#ffe080'); R(2, 32, 6, 4, '#3a3a44'); } },
  planter: { w: 1, h: 1, cw: 18, ch: 28, ox: -1, oy: -12, art(R, D) { R(3, 19, 12, 9, '#a8583a'); R(3, 19, 12, 2, '#c8784a'); R(8, 12, 2, 8, '#6a4a2a'); D(9, 8, 7, '#3a8a3a'); D(8, 7, 4, '#5aa84a'); } },
  fountain: { w: 4, h: 4, cw: 64, ch: 80, ox: 0, oy: -16, art(R, D, P, v, x) {
    ellipse(x, 32, 50, 31, 21, P.s3); ellipse(x, 32, 48, 30, 19, P.s2); ellipse(x, 32, 50, 25, 14, P.w1); ellipse(x, 32, 48, 22, 10, P.w2);
    R(28, 22, 8, 28, P.s1); R(28, 22, 3, 28, P.s2); ellipse(x, 32, 22, 12, 4, P.s2); ellipse(x, 32, 21, 9, 2, P.w1);
  } },
  bigfountain: { w: 5, h: 5, cw: 80, ch: 98, ox: 0, oy: -18, art(R, D, P, v, x) {
    ellipse(x, 40, 62, 39, 27, P.s3); ellipse(x, 40, 60, 38, 25, P.s2); ellipse(x, 40, 62, 32, 19, P.w1); ellipse(x, 40, 60, 28, 14, P.w2);
    R(35, 26, 10, 36, P.s1); R(35, 26, 3, 36, P.s2); ellipse(x, 40, 34, 16, 5, P.s2); ellipse(x, 40, 33, 12, 3, P.w1);
    R(37, 8, 6, 18, P.s1); ellipse(x, 40, 10, 8, 3, P.s2); ellipse(x, 40, 9, 5, 1, P.w1);
  } },
  hedge: { w: 1, h: 1, cw: 16, ch: 22, ox: 0, oy: -6, outline: false, art(R, D, P, v) {
    R(0, 0, 16, 22, '#1f4a1c'); R(0, 0, 16, 20, P.wf); R(0, 0, 16, 7, P.wt); for (let i = 0; i < 4; i++) R((v * 5 + i * 7) % 14, 9 + ((v + i * 3) % 9), 2, 2, P.wd);
  } },
  topiary: { w: 1, h: 1, cw: 16, ch: 28, ox: 0, oy: -12, art(R, D) { R(4, 20, 8, 8, '#a8583a'); R(4, 20, 8, 2, '#c8784a'); R(7, 14, 2, 6, '#6a4a2a'); D(8, 9, 7, '#2f7a2e'); D(7, 7, 4, '#4f9a40'); } },
  statue: { w: 1, h: 1, cw: 16, ch: 36, ox: 0, oy: -20, art(R, D, P, v) {
    R(1, 24, 14, 12, P.s1); R(1, 24, 14, 3, P.s2); R(2, 30, 12, 1, P.s3);
    const c = P.s2;
    if (v % 2) { R(4, 13, 8, 11, c); D(8, 10, 4, c); R(4, 3, 2, 5, c); R(10, 3, 2, 5, c); R(12, 18, 3, 6, c); }
    else { R(5, 12, 6, 12, c); D(8, 9, 4, c); R(5, 4, 2, 3, c); R(10, 4, 2, 3, c); R(1, 20, 4, 4, c); }
  } },
  bench: { w: 2, h: 1, cw: 32, ch: 18, ox: 0, oy: -2, art(R) { R(1, 0, 30, 4, '#8a5a30'); R(1, 7, 30, 5, '#a8784a'); R(3, 12, 2, 6, '#3a3a40'); R(27, 12, 2, 6, '#3a3a40'); R(3, 4, 2, 3, '#3a3a40'); R(27, 4, 2, 3, '#3a3a40'); } },
  pillar: { w: 1, h: 1, cw: 16, ch: 54, ox: 0, oy: -38, art(R, D, P) { R(3, 6, 10, 40, P.s1); R(3, 6, 3, 40, P.s2); R(11, 6, 2, 40, P.s3); R(1, 0, 14, 6, P.s2); R(1, 4, 14, 2, P.s3); R(1, 46, 14, 8, P.s1); R(1, 46, 14, 2, P.s2); } },
  brazier: { w: 1, h: 1, cw: 16, ch: 20, ox: 0, oy: -4, art(R) { R(3, 10, 2, 10, '#3a3a40'); R(11, 10, 2, 10, '#3a3a40'); R(7, 10, 2, 10, '#2a2a30'); R(1, 5, 14, 6, '#5a5a64'); R(1, 5, 14, 2, '#7a7a84'); R(3, 4, 10, 2, '#ff6a1a'); } },
  armor: { w: 1, h: 1, cw: 16, ch: 30, ox: 0, oy: -14, art(R, D) {
    R(7, 6, 2, 22, '#6a4a2a'); R(3, 27, 10, 3, '#6a4a2a'); R(3, 10, 10, 10, '#8d96a8'); R(3, 10, 10, 2, '#b8c0d0'); R(6, 13, 4, 6, '#6a7488');
    D(8, 5, 4, '#8d96a8'); R(5, 5, 6, 2, '#2a2a30'); R(1, 10, 2, 7, '#8d96a8'); R(13, 10, 2, 7, '#8d96a8');
  } },
  table: { w: 3, h: 1, cw: 48, ch: 22, ox: 0, oy: -6, art(R, D) {
    R(0, 2, 48, 10, '#8a5a30'); R(0, 2, 48, 3, '#a8784a'); R(2, 12, 3, 10, '#5a3a20'); R(43, 12, 3, 10, '#5a3a20');
    for (let i = 0; i < 4; i++) { D(7 + i * 11, 7, 2, '#e8e0d0'); R(11 + i * 11, 4, 2, 3, '#a8a8b0'); }
  } },
  rack: { w: 1, h: 1, cw: 16, ch: 28, ox: 0, oy: -12, art(R) { R(1, 4, 2, 24, '#6a4a2a'); R(13, 4, 2, 24, '#6a4a2a'); R(1, 8, 14, 2, '#8a5a30'); R(1, 20, 14, 2, '#8a5a30'); for (let i = 0; i < 3; i++) { R(4 + i * 3, 0, 1, 26, '#8d96a8'); R(4 + i * 3, 0, 1, 3, '#c9ced8'); } } },
  toppled: { w: 3, h: 2, cw: 50, ch: 30, ox: -1, oy: 2, art(R, D, P) {
    R(2, 12, 34, 12, P.s2); R(2, 12, 34, 3, '#d8d4d0'); D(41, 17, 7, P.s2); R(44, 8, 6, 5, '#ffd23f'); R(44, 6, 1, 2, '#ffd23f'); R(47, 6, 1, 2, '#ffd23f');
    R(12, 14, 1, 8, P.s3); R(24, 13, 2, 3, P.s3); R(30, 18, 3, 1, P.s3); R(0, 22, 6, 6, P.s1); R(36, 24, 5, 4, P.s1);
  } },
  banner: { w: 1, h: 1, cw: 12, ch: 22, ox: 2, oy: -2, solid: false, art(R) { R(0, 0, 12, 18, '#8a1a2a'); R(0, 0, 12, 2, '#ffd23f'); R(0, 18, 5, 3, '#8a1a2a'); R(7, 18, 5, 3, '#8a1a2a'); R(4, 8, 4, 4, '#ffd23f'); R(3, 6, 1, 1, '#ffd23f'); R(8, 6, 1, 1, '#ffd23f'); R(5, 5, 2, 1, '#ffd23f'); } },
  chains: { w: 1, h: 1, cw: 12, ch: 18, ox: 2, oy: -4, solid: false, outline: false, art(R) { for (let i = 0; i < 16; i += 3) { R(2, i, 2, 2, '#6a6a74'); R(8, i + 1, 2, 2, '#6a6a74'); } R(1, 15, 4, 3, '#4a4a54'); R(7, 15, 4, 3, '#4a4a54'); } },
  cell: { w: 3, h: 2, cw: 48, ch: 32, ox: 0, oy: 0, outline: false, art(R, D, P) { R(0, 0, 48, 12, P.s1); R(0, 0, 48, 2, P.s2); R(0, 12, 48, 20, '#241e18'); for (let i = 0; i < 9; i++) R((i * 13) % 44 + 2, 16 + ((i * 7) % 14), 3, 1, '#8a7a40'); } },
  bars: { w: 3, h: 1, cw: 48, ch: 30, ox: 0, oy: -14, solid: false, art(R) { R(0, 0, 48, 3, '#4a4a54'); R(0, 27, 48, 3, '#4a4a54'); for (let i = 1; i < 48; i += 5) R(i, 3, 2, 24, '#6a6a74'); R(20, 12, 6, 6, '#3a3a44'); } },
  torch: { w: 1, h: 1, cw: 8, ch: 26, ox: 4, oy: -10, art(R) { R(3, 6, 2, 20, '#5a4030'); R(1, 4, 6, 3, '#4a4a50'); } },
  stalagmite: { w: 1, h: 1, cw: 16, ch: 30, ox: 0, oy: -14, art(R, D, P) { for (let i = 0; i < 30; i++) { const h = Math.round(1 + i * 0.24); R(8 - h, i, h * 2, 1, P.s1); R(8 - h, i, Math.max(1, h - 1), 1, P.s2); } } },
  grate: { w: 3, h: 3, cw: 48, ch: 48, ox: 0, oy: 0, art(R, D, P, v, x) { ellipse(x, 24, 24, 23, 20, P.s2); ellipse(x, 24, 25, 18, 15, '#120e0c'); for (let i = 10; i < 40; i += 6) R(i, 12, 2, 26, '#4a4a54'); R(8, 24, 32, 2, '#4a4a54'); } },
  // crafting stations by the camp
  workbench: { w: 2, h: 1, cw: 32, ch: 30, ox: 0, oy: -14, art(R) {
    R(14, 0, 16, 11, '#5a3a20'); R(15, 1, 14, 9, '#7a5030'); R(17, 3, 6, 2, '#a8a8b0'); R(22, 2, 2, 4, '#a8a8b0'); R(26, 2, 2, 7, '#8d96a8'); R(25, 2, 4, 2, '#8d96a8');
    R(0, 12, 32, 6, '#8a5a30'); R(0, 12, 32, 2, '#a8784a'); R(2, 18, 3, 12, '#5a3a20'); R(27, 18, 3, 12, '#5a3a20'); R(3, 7, 7, 5, '#6a6a74'); R(4, 6, 5, 2, '#8d96a8'); R(12, 10, 8, 2, '#d8dde6');
  } },
  cauldron: { w: 1, h: 1, cw: 18, ch: 18, ox: -1, oy: -2, art(R, D) { R(3, 14, 2, 4, '#2a2a30'); R(13, 14, 2, 4, '#2a2a30'); D(9, 10, 7, '#2a2a30'); R(2, 4, 14, 3, '#4a4a54'); R(4, 4, 10, 2, '#5ad2a0'); R(6, 9, 2, 3, '#4a4a54'); } },
  // the stops
  dungeon: { w: 5, h: 3, cw: 80, ch: 62, ox: 0, oy: -14, art(R, D, P) {
    R(0, 0, 80, 16, P.s2); for (let i = 0; i < 80; i += 12) R(i, 0, 8, 4, P.s1);
    R(0, 14, 80, 48, P.s1); for (let y = 20; y < 62; y += 8) { R(0, y, 80, 1, P.s3); for (let i = (y / 8) % 2 ? 4 : 10; i < 80; i += 14) R(i, y - 7, 1, 7, P.s3); }
    R(28, 28, 24, 34, P.s3); R(30, 30, 20, 32, '#0e0a10'); R(32, 27, 16, 2, P.s3);
    R(32, 52, 16, 2, '#2a2228'); R(34, 46, 12, 2, '#221c22'); R(36, 40, 8, 2, '#1a161a'); R(34, 6, 12, 10, '#e8d8a8'); R(34, 6, 12, 1, '#fff2c8');
    R(20, 32, 2, 8, '#5a4030'); R(58, 32, 2, 8, '#5a4030');
  } },
  puzzle: { w: 5, h: 3, cw: 80, ch: 66, ox: 0, oy: -18, art(R) {
    for (let i = 0; i < 22; i += 2) R(12 - i / 2 + 2, i, 56 + i - 4, 2, i % 4 ? '#6a4a8a' : '#5a3a7a');
    R(0, 22, 80, 4, '#4a2a6a'); R(4, 26, 72, 40, '#a8784a'); for (let y = 30; y < 66; y += 6) R(4, y, 72, 1, '#7a5030');
    R(32, 42, 16, 24, '#3a2414'); R(45, 54, 2, 2, '#ffd23f');
    R(10, 34, 12, 10, '#2b3550'); R(58, 34, 12, 10, '#2b3550'); R(10, 38, 12, 1, '#3a2414'); R(58, 38, 12, 1, '#3a2414');
    R(34, 26, 12, 12, '#ffd23f'); R(35, 27, 10, 10, '#ffe680');
  } },
  shop: { w: 6, h: 3, cw: 96, ch: 66, ox: 0, oy: -18, art(R) {
    for (let i = 0; i < 16; i += 2) R(8 - i / 2, i, 80 + i, 2, i % 4 ? '#6a4a2a' : '#5a3a20');
    R(0, 16, 96, 50, '#8a5a32'); for (let y = 16; y < 66; y += 5) { R(0, y, 96, 1, '#5e3a1c'); R(0, y + 1, 96, 1, '#a8784a'); }
    for (let i = 0; i < 16; i++) R(i * 6, 30, 6, 10, i % 2 ? '#f2e2bc' : '#d0503a');
    for (let i = 0; i < 16; i++) R(i * 6 + 1, 40, 4, 2, i % 2 ? '#f2e2bc' : '#d0503a');
    R(8, 44, 30, 22, '#4a2a14'); R(10, 46, 26, 10, '#2a1a0c'); R(8, 56, 30, 4, '#c8986a');
    R(56, 44, 20, 22, '#3a2414'); R(72, 55, 2, 2, '#ffd23f'); R(34, 18, 28, 10, '#e8d8a8'); R(34, 18, 28, 1, '#fff2c8');
  } },
  gate: { w: 7, h: 4, cw: 112, ch: 94, ox: 0, oy: -30, art(R, D, P) {
    for (const tx of [0, 84]) { R(tx, 0, 28, 94, P.s1); R(tx, 0, 28, 4, P.s2); for (let i = 0; i < 28; i += 8) R(tx + i, -0, 5, 7, P.s2); R(tx + 10, 26, 8, 12, '#1a1220'); R(tx + 4, 7, 20, 2, P.s3); }
    R(28, 22, 56, 72, P.s1); R(28, 22, 56, 4, P.s2); for (let i = 28; i < 84; i += 10) R(i, 16, 6, 8, P.s2);
    for (let y = 30; y < 94; y += 8) R(0, y, 112, 1, P.s3);
    R(38, 46, 36, 48, P.s3); R(40, 48, 32, 46, '#0e0a10'); R(42, 44, 28, 4, P.s3);
  } },
};

// What the phase 1 notice board says.
const GUIDE_ARCANA = 'ARCANA is nature magic. In the levels, pick up herbs, berries, mushrooms, flowers, roots and glow moss (digging dirt sometimes turns up a root). Press Z anywhere, or use the cauldron here at camp, to brew potions and cook food. What you make goes in your 4 Arcana slots: press 1-4 to use it. Brewing and gathering raise Arcana, which unlocks new recipes and makes potions last longer.';
const GUIDE_ENGINEERING = 'ENGINEERING is for diggers and builders. Digging, opening chests and unlocking gates raise it. It makes you dig faster, lets you break clay at level 10 and concrete at level 20 (concrete only shows up in the Castle and the Dungeon). At the workbench here at camp you can do gunsmithing: build guns from blueprints (sidearms 5, shotguns 8, SMGs 10, rifles 15, heavy 25), press scrap into ammo and grenades, and fit scopes and grips.';

const propArt = new Map();
function artFor(type, phase, v) {
  const key = `${type}|${phase}|${v}`;
  if (propArt.has(key)) return propArt.get(key);
  const d = PROPS[type];
  const [c, x] = makeCanvas(d.cw, d.ch);
  const { R, D } = painter(x);
  d.art(R, D, PAL[phase - 1], v, x);
  if (d.outline !== false) outline(c, x);
  propArt.set(key, c);
  return c;
}

// Character sprites, built once per species: idle and two walk frames.
const npcArt = new Map();
function framesFor(species) {
  if (npcArt.has(species)) return npcArt.get(species);
  let f;
  if (HUMANS[species]) {
    const look = { ...HUMANS[species].look, gun: null };
    const [a, b] = [0, 1].map((i) => drawHuman(look, i));
    f = { idle: a, walk: [b, a] };
  } else {
    const look = SPECIES[species].look;
    const fr = [0, 1, 2].map((i) => drawCritter(look, i, false));
    f = { idle: fr[0], walk: [fr[1], fr[2]] };
  }
  npcArt.set(species, f);
  return f;
}

// ---------------------------------------------------------------- the map

export class Sandbox {
  constructor(game, phase) {
    this.g = game;
    this.phase = phase;
    this.P = PAL[phase - 1];
    const { cols, rows } = sandboxSize(phase);
    Object.assign(this, { cols, rows });
    this.ground = new Uint8Array(cols * rows);
    this.solid = new Uint8Array(cols * rows);
    this.reserved = new Uint8Array(cols * rows);
    this.decor = new Uint8Array(cols * rows);
    this.props = [];
    this.lights = [];
    this.emitters = [];
    this.stops = {};
    this.npcs = [];
    this.critters = [];
    this.parts = [];
    this.notes = [];
    this.t = 0;
    this.barkIn = 1;
    this.chatIn = 0.6;
    this.seed = (game.run?.seed || 0) >>> 0;
    this.rng = makeRng((9001 + phase * 7919 + this.seed) >>> 0);
    this.build();
    this.player = { x: 0, y: 0, flip: false, anim: 0, moving: false };
  }

  idx(tx, ty) { return ty * this.cols + tx; }
  inside(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.cols && ty < this.rows; }
  spot([fx, fy]) {
    return [Math.max(3, Math.min(this.cols - 4, Math.round(fx * (this.cols - 1)))), Math.max(3, Math.min(this.rows - 4, Math.round(fy * (this.rows - 1))))];
  }

  free(tx, ty, w, h, margin = 0) {
    for (let y = ty - margin; y < ty + h + margin; y++)
      for (let x = tx - margin; x < tx + w + margin; x++) {
        if (!this.inside(x, y)) return false;
        const i = this.idx(x, y);
        if (this.solid[i] || this.reserved[i] || this.ground[i] === G.WALL || this.ground[i] === G.WATER) return false;
      }
    return true;
  }

  reserve(tx, ty, w, h) {
    for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) if (this.inside(x, y)) this.reserved[this.idx(x, y)] = 1;
  }

  place(type, tx, ty, extra = {}) {
    const d = PROPS[type];
    const p = { type, tx, ty, w: d.w, h: d.h, v: extra.v ?? Math.floor(this.rng.next() * 1000), ...extra };
    if (d.solid !== false && extra.solid !== false) for (let y = ty; y < ty + d.h; y++) for (let x = tx; x < tx + d.w; x++) if (this.inside(x, y)) this.solid[this.idx(x, y)] = 1;
    this.reserve(tx, ty, d.w, d.h);
    this.props.push(p);
    return p;
  }

  light(x, y, r, flicker = 0.08) { this.lights.push({ x, y, r, flicker, ph: this.rng.next() * 6 }); }

  build() {
    const { cols, rows, rng, phase, P } = this;
    // border wall, two tiles thick (three at the top so its face shows)
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const i = this.idx(x, y);
        if (x < 2 || y < 3 || x >= cols - 2 || y >= rows - 2) { this.ground[i] = G.WALL; this.solid[i] = 1; }
        else this.ground[i] = G.BASE;
      }

    // plaza in the middle
    const [px, py] = this.spot(PLAZA);
    this.plaza = { tx: px, ty: py };
    for (let y = -5; y <= 5; y++) for (let x = -7; x <= 7; x++) if ((x * x) / 49 + (y * y) / 25 <= 1.05 && this.inside(px + x, py + y) && this.ground[this.idx(px + x, py + y)] === G.BASE) this.ground[this.idx(px + x, py + y)] = G.PLAZA;

    // the stops, shuffled into the six areas around the plaza
    const where = layoutStops(rng);
    for (const [id, n] of Object.entries(NODES)) {
      const [cx, cy] = this.spot(where[id]);
      if (n.kind === 'start') {
        this.place('tent', cx - 5, cy - 3, { v: 1 });
        this.place('tent', cx + 2, cy - 3, { v: 2 });
        this.place('campfire', cx, cy - 1);
        this.place('flag', cx - 1, cy - 3, { solid: false });
        this.light((cx + 0.5) * ST, (cy - 0.5) * ST, 60, 0.18);
        this.emitters.push({ kind: 'fire', x: (cx + 0.5) * ST, y: (cy - 0.6) * ST });
        this.stops[id] = { id, door: { x: (cx + 0.5) * ST, y: (cy + 1) * ST }, spawn: { x: (cx + 0.5) * ST, y: (cy + 1.4) * ST } };
        // a workbench (gunsmithing) and a cauldron (brewing) at camp
        this.stations = [];
        for (const [kind, type, dx] of [['bench', 'workbench', 4], ['cauldron', 'cauldron', -4]]) {
          const d = PROPS[type];
          let tx = cx + dx, ty = cy;
          for (let k = 0; k < 6 && !this.free(tx, ty, d.w, d.h); k++) ty++;
          this.place(type, tx, ty);
          this.stations.push({ kind, x: (tx + d.w / 2) * ST, y: (ty + 1) * ST });
          if (kind === 'cauldron') { this.light((tx + 0.5) * ST, ty * ST + 4, 30, 0.1); this.emitters.push({ kind: 'steam', x: (tx + 0.5) * ST, y: ty * ST + 2 }); }
          else this.light((tx + 1) * ST, ty * ST, 34, 0.02);
        }
        this.reserve(cx - 2, cy, 5, 3);
        // Phase 1: a big notice board right by where you start, explaining
        // Arcana and Engineering (E to read it).
        if (phase === 1) {
          const spots = [[cx - 1, cy + 3], [cx + 2, cy + 3], [cx - 4, cy + 3], [cx - 1, cy + 4]];
          const at = spots.find(([x, y]) => this.free(x, y, 3, 1)) || spots[0];
          const q = this.place('guide', at[0], at[1]);
          this.guide = { q, x: (at[0] + 1.5) * ST, y: (at[1] + 1) * ST };
          this.reserve(at[0] - 1, at[1] + 1, 5, 1); // keep the spot in front of it clear
        }
        continue;
      }
      const kind = n.gate ? 'gate' : n.kind;
      const [w, h] = STOP_SIZE[kind];
      const tx = cx - Math.floor(w / 2), ty = cy - Math.floor(h / 2);
      const p = this.place(kind, tx, ty, { stop: id, v: 0 });
      const door = { x: (cx + 0.5) * ST, y: (ty + h) * ST };
      this.stops[id] = { id, p, door, spawn: { x: door.x, y: door.y + 12 } };
      this.reserve(tx - 1, ty - 1, w + 2, h + 4);
      if (kind === 'dungeon') { this.light(tx * ST + 21, ty * ST + 16, 40, 0.2); this.light(tx * ST + 59, ty * ST + 16, 40, 0.2); this.emitters.push({ kind: 'torch', x: tx * ST + 21, y: ty * ST + 16 }, { kind: 'torch', x: tx * ST + 59, y: ty * ST + 16 }); }
      else this.light(door.x, door.y - 10, 44, 0.05);
      if (kind === 'gate') { this.light(tx * ST + 14, ty * ST - 4, 36, 0.2); this.light(tx * ST + 98, ty * ST - 4, 36, 0.2); }
    }

    // paths from the plaza to every stop
    const pathW = phase === 4 ? 3 : 2;
    for (const s of Object.values(this.stops)) {
      const ex = Math.floor(s.door.x / ST), ey = Math.floor(s.door.y / ST);
      this.path(px, py, ex, ey, pathW);
    }

    // the landmark in the middle of the plaza, and this phase's set pieces
    this.landmarks(px, py);

    // scattered props
    const SCATTER = [
      [['tree', 8], ['bush', 3], ['rock', 2], ['hay', 1], ['log', 1], ['scarecrow', 0.4]],
      [['crate', 3], ['barrel', 3], ['sacks', 2], ['cart', 1], ['lamp', 1.5], ['planter', 1.5]],
      [['topiary', 2], ['statue', 1], ['bench', 1.5], ['lamp', 1.5], ['tree', 2]],
      [['barrel', 2], ['crate', 1.5], ['armor', 1.5], ['brazier', 1.6], ['rack', 1], ['table', 0.6]],
      [['rock', 3], ['stalagmite', 3], ['barrel', 1], ['torch', 1.6], ['crate', 0.6]],
    ][phase - 1];
    const want = Math.round((cols * rows) / 34);
    for (let tries = 0, made = 0; made < want && tries < want * 12; tries++) {
      const type = SCATTER[rng.weighted(SCATTER.map((s) => s[1]))][0], d = PROPS[type];
      const tx = rng.int(2, cols - 3), ty = rng.int(3, rows - 3);
      if (!this.free(tx, ty, d.w, d.h, 1)) continue;
      this.addProp(type, tx, ty);
      made++;
    }
    // phase 1: a thick tree line just inside the border
    if (phase === 1) for (let tries = 0; tries < 160; tries++) {
      const side = rng.int(0, 3), tx = side === 0 ? 2 : side === 1 ? cols - 3 : rng.int(2, cols - 3), ty = side >= 2 ? (side === 2 ? 3 : rows - 3) : rng.int(3, rows - 3);
      if (this.free(tx, ty, 1, 1)) this.addProp('tree', tx, ty);
    }
    // wall dressing: banners in the castle, chains in the dungeon
    if (phase >= 4) for (let x = 4; x < cols - 4; x += phase === 4 ? 6 : 9) if (!this.solidRun(x, 3)) this.props.push({ type: phase === 4 ? 'banner' : 'chains', tx: x, ty: 1, w: 1, h: 1, v: x, wall: true });

    // flat ground decoration
    const DECOR = [[1, 5], [2, 5], [3, 1], [4, 1]];
    const decor = [
      [[1, 5], [2, 5], [3, 1], [4, 1]],
      [[9, 2], [3, 2], [10, 1], [5, 0.6]],
      [[1, 3], [2, 4], [3, 1], [4, 0.5]],
      [[9, 2], [10, 1], [3, 1]],
      [[6, 1], [5, 2], [7, 2], [3, 3], [8, 0.7]],
    ][phase - 1] || DECOR;
    for (let y = 3; y < rows - 2; y++)
      for (let x = 2; x < cols - 2; x++) {
        const i = this.idx(x, y);
        if (this.solid[i] || this.ground[i] !== G.BASE || rng.next() > 0.13) continue;
        this.decor[i] = decor[rng.weighted(decor.map((d) => d[1]))][0];
        if (this.decor[i] === 8) this.light((x + 0.5) * ST, (y + 0.5) * ST, 18, 0.1);
      }

    this.populate();
  }

  solidRun(x) { return this.props.some((p) => p.stop && x >= p.tx - 1 && x <= p.tx + p.w && p.ty <= 6); }

  addProp(type, tx, ty) {
    const p = this.place(type, tx, ty);
    const cx = tx * ST + 8;
    if (type === 'lamp') this.light(cx, ty * ST - 14, 40, 0.03);
    if (type === 'brazier') { this.light(cx, ty * ST, 56, 0.2); this.emitters.push({ kind: 'fire', x: cx, y: ty * ST }); }
    if (type === 'torch') { this.light(cx, ty * ST - 6, 46, 0.2); this.emitters.push({ kind: 'torch', x: cx, y: ty * ST - 6 }); }
    return p;
  }

  // An L-shaped path w tiles wide.
  path(x0, y0, x1, y1, w) {
    const set = (x, y) => {
      for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) {
        const tx = x + a - (w >> 1), ty = y + b - (w >> 1);
        if (!this.inside(tx, ty)) continue;
        const i = this.idx(tx, ty);
        if (this.ground[i] === G.BASE) this.ground[i] = G.PATH;
        this.reserved[i] = 1;
      }
    };
    // leave the door straight down, then across, then to the plaza
    const run = (ax, ay, bx, by) => {
      const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      let x = ax, y = ay;
      while (x !== bx) { set(x, y); x += sx; }
      while (y !== by) { set(x, y); y += sy; }
      set(x, y);
    };
    const yd = Math.min(this.rows - 4, y1 + 2);
    run(x1, y1, x1, yd);
    run(x1, yd, x0, yd);
    run(x0, yd, x0, y0);
  }

  landmarks(px, py) {
    const { phase, rng, cols, rows } = this;
    const at = (f) => this.spot(f);
    if (phase === 1) {
      this.place('oak', px - 1, py - 1);
      // pond with lily pads, frogs and ducks
      const [cx, cy] = at([0.7, 0.48]);
      this.pond = { cx, cy, rx: 4, ry: 3 };
      for (let y = -3; y <= 3; y++) for (let x = -5; x <= 5; x++) if ((x * x) / 20 + (y * y) / 10 <= 1 && this.free(cx + x, cy + y, 1, 1)) { const i = this.idx(cx + x, cy + y); this.ground[i] = G.WATER; this.solid[i] = 1; if (rng.next() < 0.15) this.decor[i] = 11; }
      this.reserve(cx - 6, cy - 4, 13, 9);
      // farmhouse and a hen pen
      const [fx, fy] = at([0.4, 0.17]);
      if (this.free(fx - 3, fy - 1, 6, 3)) { this.place('farmhouse', fx - 3, fy - 1); this.emitters.push({ kind: 'smoke', x: (fx - 3) * ST + 76, y: (fy - 1) * ST - 32 }); }
      const [qx, qy] = at([0.56, 0.24]);
      this.pen = { x0: (qx - 3) * ST + 4, y0: (qy - 1) * ST + 6, x1: (qx + 4) * ST - 4, y1: (qy + 3) * ST - 4 };
      for (let x = qx - 4; x <= qx + 4; x++) for (const y of [qy - 2, qy + 3]) if (!(y === qy + 3 && x === qx) && this.free(x, y, 1, 1)) this.place('fenceH', x, y);
      for (let y = qy - 1; y <= qy + 2; y++) for (const x of [qx - 4, qx + 4]) if (this.free(x, y, 1, 1)) this.place('fenceV', x, y);
      this.reserve(qx - 3, qy - 1, 7, 4);
      for (let i = 0; i < 3; i++) { const [hx, hy] = at([0.22 + i * 0.05, 0.35 + (i % 2) * 0.05]); if (this.free(hx, hy, 1, 1)) this.place('hay', hx, hy); }
    } else if (phase === 2) {
      this.place('fountain', px - 2, py - 2);
      this.water = { x: px * ST, y: (py + 0.6) * ST, rx: 22, ry: 10 };
      this.emitters.push({ kind: 'spray', x: px * ST, y: (py - 2) * ST - 6 });
      let v = 0;
      for (const fy of [0.3, 0.68]) for (let fx = 0.18; fx < 0.84; fx += 0.09) { const [tx, ty] = at([fx, fy]); if (this.free(tx - 1, ty - 1, 3, 2, 1)) this.place('stall', tx - 1, ty - 1, { v: v++ }); }
    } else if (phase === 3) {
      this.place('bigfountain', px - 2, py - 2);
      this.water = { x: (px + 0.5) * ST, y: (py + 1.2) * ST, rx: 28, ry: 14 };
      this.emitters.push({ kind: 'spray', x: (px + 0.5) * ST, y: (py - 2) * ST - 10 });
      // four hedged flower gardens
      for (const [ox, oy] of [[-12, -6], [6, -6], [-12, 3], [6, 3]]) {
        const gx = px + ox, gy = py + oy;
        if (!this.free(gx, gy, 7, 4)) continue;
        for (let x = 0; x < 7; x++) for (let y = 0; y < 4; y++) {
          const edge = x === 0 || y === 0 || x === 6 || y === 3;
          if (edge && !(y === 3 && x === 3)) this.place('hedge', gx + x, gy + y, { v: x * 3 + y });
          else if (!edge) this.decor[this.idx(gx + x, gy + y)] = 12;
        }
        this.reserve(gx, gy, 7, 4);
      }
    } else if (phase === 4) {
      this.place('toppled', px - 1, py - 1);
      for (const dy of [-4, 4]) for (let dx = -12; dx <= 12; dx += 4) if (this.free(px + dx, py + dy, 1, 1)) this.place('pillar', px + dx, py + dy);
      for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) if (this.free(px + dx, py + dy, 1, 1)) this.addProp('brazier', px + dx, py + dy);
    } else {
      this.place('grate', px - 1, py - 1);
      this.light((px + 0.5) * ST, (py + 0.5) * ST, 40, 0.12);
      // cells for the human prisoners along the top wall
      for (const c of CAST[4].filter((c) => c.cell)) {
        const [tx] = this.spot(c.at);
        if (this.free(tx - 1, 3, 3, 2)) { this.place('cell', tx - 1, 3); this.place('bars', tx - 1, 4, { solid: false }); c._cell = { tx: tx - 1, ty: 3 }; }
      }
    }
    void cols; void rows;
  }

  // ------------------------------------------------------------- people
  populate() {
    const { phase, rng } = this;
    const addNpc = (def, x, y) => {
      const n = {
        ...def, x, y, hx: x, hy: y, flip: rng.next() < 0.5, anim: 0, moving: false, wait: rng.next() * 3, tx: x, ty: y,
        frames: framesFor(def.species), kind: def.kind || SPECIES[def.species]?.kind || HUMANS[def.species]?.kind, li: 0, wp: 0,
        speed: 34 * (def.speed || 1), bob: rng.next() * 6, human: !!HUMANS[def.species],
      };
      this.npcs.push(n);
      return n;
    };
    for (const c of CAST[phase - 1]) {
      if (c.cell) {
        if (!c._cell) continue;
        addNpc(c, (c._cell.tx + 1.5) * ST, (c._cell.ty + 1) * ST + 10).caged = true;
        continue;
      }
      const [x, y] = this.freeNear(this.spot(c.at));
      addNpc(c, x, y);
    }
    // Barty minds his shop
    const sh = this.stops.sh;
    if (sh) addNpc({ id: 'barty', name: SHOPKEEPER.name, kind: SHOPKEEPER.kind, species: 'beaver', do: 'stand', portrait: 'shopkeeper', barks: ['SCRAP ONLY!', 'FRESH STOCK!', 'BEST PRICES!'] }, sh.p.tx * ST + 4, sh.door.y + 10);
    // the crowd
    const crowd = CROWD[phase - 1], names = [...CROWD_NAMES];
    for (let i = 0; i < crowd.count; i++) {
      const species = rng.pick(crowd.species), name = names.splice(Math.floor(rng.next() * names.length), 1)[0];
      const [x, y] = this.freeNear(this.randomOpen());
      addNpc({ id: `crowd${i}`, name, species, do: rng.next() < 0.75 ? 'wander' : 'work', lines: CROWD_LINES[phase - 1], crowd: true, speed: 0.8 + rng.next() * 0.5 }, x, y);
    }
    // critters
    const C = (type, x, y, extra = {}) => this.critters.push({ type, x, y, hx: x, hy: y, z: 0, vx: 0, vy: 0, t: rng.next() * 10, st: 'ground', wait: rng.next() * 2, ...extra });
    const rnd = () => { const [x, y] = this.randomOpen(); return [(x + 0.5) * ST, (y + 0.5) * ST]; };
    if (phase === 1) {
      for (let i = 0; i < 10; i++) C('butterfly', ...rnd(), { col: rng.pick(['#ffd23f', '#ffffff', '#ff8ac0', '#8ad0ff', '#ff9a3e']) });
      for (let i = 0; i < 8; i++) C('bird', ...rnd(), { col: '#8a5a3a' });
      if (this.pen) for (let i = 0; i < 6; i++) C('hen', this.pen.x0 + rng.next() * (this.pen.x1 - this.pen.x0), this.pen.y0 + rng.next() * (this.pen.y1 - this.pen.y0), { col: i % 3 ? '#f4f0e6' : '#c8783a' });
      if (this.pond) {
        for (let i = 0; i < 3; i++) C('duck', (this.pond.cx + 0.5) * ST, (this.pond.cy + 0.5) * ST, { ring: [this.pond.rx * ST * 0.6, this.pond.ry * ST * 0.6], sp: 0.3 + i * 0.12, col: i ? '#a8784a' : '#ffffff' });
        for (let i = 0; i < 4; i++) { const a = rng.next() * 6.3; C('frog', (this.pond.cx + 0.5 + Math.cos(a) * (this.pond.rx + 0.8)) * ST, (this.pond.cy + 0.5 + Math.sin(a) * (this.pond.ry + 0.8)) * ST); }
      }
    } else if (phase === 2) {
      for (let i = 0; i < 16; i++) C('bird', ...rnd(), { col: rng.pick(['#8d96a8', '#a8a8b8', '#6a7080']) });
      for (let i = 0; i < 3; i++) C('butterfly', ...rnd(), { col: '#ffd23f' });
      for (let i = 0; i < 2; i++) C('cat', ...rnd());
    } else if (phase === 3) {
      for (let i = 0; i < 6; i++) C('bird', ...rnd(), { col: rng.pick(['#c84a2a', '#8a5a3a']) });
      for (let i = 0; i < 8; i++) C('butterfly', ...rnd(), { col: rng.pick(['#ffffff', '#ff8ac0', '#c8a0f0']) });
      for (let i = 0; i < 14; i++) C('firefly', ...rnd());
      if (this.water) for (let i = 0; i < 2; i++) C('duck', this.water.x, this.water.y, { ring: [this.water.rx * 0.8, this.water.ry * 0.7], sp: 0.4 + i * 0.2, col: i ? '#a8784a' : '#ffffff' });
    } else if (phase === 4) {
      for (let i = 0; i < 6; i++) C('rat', ...rnd());
      for (let i = 0; i < 5; i++) C('bat', ...rnd());
      for (let i = 0; i < 3; i++) C('bird', ...rnd(), { col: '#2a2a30' });
    } else {
      for (let i = 0; i < 14; i++) C('rat', ...rnd());
      for (let i = 0; i < 8; i++) C('bat', ...rnd());
      for (let i = 0; i < 10; i++) C('firefly', ...rnd(), { col: '#9cf0a0' });
    }
  }

  randomOpen() {
    for (let i = 0; i < 200; i++) {
      const x = this.rng.int(3, this.cols - 4), y = this.rng.int(4, this.rows - 4);
      const id = this.idx(x, y);
      if (!this.solid[id] && this.ground[id] !== G.WATER) return [x, y];
    }
    return [this.plaza.tx, this.plaza.ty + 3];
  }

  freeNear([tx, ty]) {
    for (let r = 0; r < 12; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = tx + dx, y = ty + dy;
          if (this.inside(x, y) && !this.solid[this.idx(x, y)] && !this.solid[this.idx(x, Math.max(0, y - 1))]) return [(x + 0.5) * ST, (y + 0.5) * ST + 4];
        }
    return [(tx + 0.5) * ST, (ty + 0.5) * ST];
  }

  // Put the player in front of a stop (where they just came out).
  placeAt(id) {
    const s = this.stops[id] || this.stops.start;
    Object.assign(this.player, { x: s.spawn.x, y: s.spawn.y, moving: false, roll: null });
    if (this.blocked(this.player.x, this.player.y, 5, 3)) { const [x, y] = this.freeNear([Math.floor(s.spawn.x / ST), Math.floor(s.spawn.y / ST)]); this.player.x = x; this.player.y = y; }
    this.notes = [];
    if (this.guide && !this.guide.read && (id || 'start') === 'start') this.g.log('A big notice board stands right by the camp. Walk up to it and press E to read about Arcana and Engineering.', '#ffd23f');
  }

  // ------------------------------------------------------------- movement
  blocked(x, y, hw, hh) {
    const x0 = Math.floor((x - hw) / ST), x1 = Math.floor((x + hw) / ST), y0 = Math.floor((y - hh) / ST), y1 = Math.floor(y / ST);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (!this.inside(tx, ty) || this.solid[this.idx(tx, ty)]) return true;
    return false;
  }

  move(b, dx, dy, hw = 5, hh = 3) {
    let hit = false;
    if (dx && !this.blocked(b.x + dx, b.y, hw, hh)) b.x += dx; else if (dx) hit = true;
    if (dy && !this.blocked(b.x, b.y + dy, hw, hh)) b.y += dy; else if (dy) hit = true;
    return hit;
  }

  get playerSpeed() {
    const g = this.g;
    return 80 * ((g.animal?.speed || 100) / 100) * (g.items?.speed || 1);
  }

  update(dt) {
    const g = this.g, p = this.player, run = g.run;
    this.t += dt;
    // talking: everyone keeps going, except whoever is talking to you
    if (!g.dialog) for (const n of this.npcs) n.talking = false;
    if (!g.dialog) {
      const dx = (input.down('right') || input.down('aimRight') ? 1 : 0) - (input.down('left') || input.down('aimLeft') ? 1 : 0);
      const dy = (input.down('down') || input.down('aimDown') ? 1 : 0) - (input.down('up') || input.down('aimUp') ? 1 : 0);
      p.moving = !!(dx || dy);
      p.rollCd = (p.rollCd || 0) - dt;
      // Space rolls the way you're walking (or facing); trees, water, walls
      // and anything else solid stop it
      if (input.hit('dodge') && !p.roll && p.rollCd <= 0) {
        const rx = dx || (dy ? 0 : p.flip ? -1 : 1), ry = dy;
        const len = Math.hypot(rx, ry);
        p.roll = { t: 0, len: this.g.animal?.id === 'fox' ? 0.36 : 0.28, dx: rx / len, dy: ry / len };
        p.rollCd = 0.5;
        if (rx) p.flip = rx < 0;
        sfx('jump');
      }
      if (p.roll) {
        p.roll.t += dt;
        const k = (this.g.animal?.id === 'fox' ? 230 : 200) * dt;
        const hit = this.move(p, p.roll.dx * k, p.roll.dy * k);
        if (hit || p.roll.t >= p.roll.len) p.roll = null;
        if (Math.random() < 0.5) this.parts.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y - 1, vx: 0, vy: -6, life: 0.3, col: 'rgba(0,0,0,0.18)', s: 2 });
      } else if (p.moving) {
        const k = (this.playerSpeed * dt) / (dx && dy ? Math.SQRT2 : 1);
        this.move(p, dx * k, dy * k);
        if (dx) p.flip = dx < 0;
        p.anim += dt;
      }
      if (input.hit('talk') || input.hit('ok')) this.interact();
    } else p.moving = false;

    this.updateNpcs(dt);
    this.updateCritters(dt);
    this.updateParts(dt);
    for (const n of this.notes) n.t -= dt;
    this.notes = this.notes.filter((n) => n.t > 0);
    void run;
  }

  nearDoor() {
    const p = this.player;
    for (const s of Object.values(this.stops)) {
      if (s.id === 'start') continue;
      if (Math.abs(p.x - s.door.x) < 16 && p.y >= s.door.y - 2 && p.y < s.door.y + 22) return s;
    }
    return null;
  }

  nearNpc() {
    const p = this.player;
    let best = null, bd = 30;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - p.x, (n.y - p.y) * 1.3);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  nearStation() {
    const p = this.player;
    return (this.stations || []).find((st) => Math.abs(p.x - st.x) < 20 && p.y > st.y - 6 && p.y < st.y + 18) || null;
  }

  nearGuide() {
    const p = this.player, gd = this.guide;
    return gd && Math.abs(p.x - gd.x) < 30 && p.y > gd.y - 30 && p.y < gd.y + 22 ? gd : null;
  }

  // The notice board's pages.
  readGuide(page = 'arcana') {
    const g = this.g;
    this.guide.read = true;
    if (g.ui && !g.ui.portraits.guide) g.ui.portraits.guide = artFor('guide', this.phase, 0).toDataURL();
    const text = page === 'arcana' ? GUIDE_ARCANA : GUIDE_ENGINEERING;
    const opts = [
      page === 'arcana' ? { label: 'Engineering', fn: () => this.readGuide('engineering') } : { label: 'Arcana', fn: () => this.readGuide('arcana') },
      { label: 'Done', fn: () => g.setDialog(null) },
    ];
    sfx('select');
    g.setDialog({ who: { id: 'guide', name: 'Notice board', kind: 'sign' }, title: page === 'arcana' ? 'Notice board: Arcana' : 'Notice board: Engineering', text, options: opts, sel: 0 });
    g.log(`Notice board, ${page === 'arcana' ? 'Arcana' : 'Engineering'}: ${text}`, '#ffe9a8');
  }

  interact() {
    if (this.nearGuide()) return this.readGuide();
    const s = this.nearDoor();
    if (s) return this.tryEnter(s.id);
    const st = this.nearStation();
    if (st) return st.kind === 'bench' ? this.g.benchMenu() : this.g.brewMenu();
    const n = this.nearNpc();
    if (n) this.talk(n);
  }

  lockedText(id) {
    if (id === 'sh' || id === 'd3') return 'CLEAR THE PUZZLE AND DUNGEON 2';
    return 'CLEAR DUNGEON 1 FIRST';
  }

  tryEnter(id) {
    const g = this.g, run = g.run, s = this.stops[id], kind = NODES[id].kind;
    const note = (text, color) => { this.notes = this.notes.filter((n) => n.stop !== id); this.notes.push({ stop: id, x: s.door.x, y: s.door.y - 40, text, color, t: 2.2 }); };
    if (!canVisit(id, run.cleared)) { note(this.lockedText(id), '#ff9a9a'); sfx('hit'); return; }
    if (kind !== 'shop' && run.cleared.includes(id)) { note('ALREADY CLEARED', '#9cf0a0'); return; }
    run.at = id;
    g.enterNode(id);
  }

  talk(n) {
    const g = this.g;
    const key = n.portrait || `npc-${n.species}`;
    if (g.ui && !g.ui.portraits[key]) g.ui.portraits[key] = n.frames.idle.toDataURL();
    n.talking = true;
    n.talked = true;
    n.flip = this.player.x < n.x;
    let text;
    const opts = [];
    if (n.id === 'barty') {
      const open = canVisit('sh', g.run.cleared);
      text = open ? 'Back again? The shop is open. Scrap only, mind.' : 'Shop is shut until you clear the puzzle room and the second dungeon. Then we talk scrap.';
      if (open) opts.push({ label: 'Shop', fn: () => { g.setDialog(null); this.tryEnter('sh'); } });
    } else {
      const lines = n.lines || ['...'];
      text = n.crowd ? lines[(n.li++ + n.id.length) % lines.length] : lines[n.li++ % lines.length];
      if (!n.crowd && lines.length > 1) opts.push({ label: 'Tell me more', fn: () => this.talk(n) });
    }
    opts.push({ label: 'Bye', fn: () => g.setDialog(null) });
    sfx('select');
    g.setDialog({ who: { id: key, name: n.name, kind: n.kind }, text, options: opts, sel: 0, speak: true });
  }

  stopPos(id) {
    if (id === 'plaza') return [(this.plaza.tx + 0.5) * ST, (this.plaza.ty + 3.5) * ST];
    const s = this.stops[id];
    return [s.spawn.x, s.spawn.y + 6];
  }

  updateNpcs(dt) {
    const p = this.player, rng = this.rng;
    for (const n of this.npcs) {
      n.bub && (n.bub.t -= dt) <= 0 && (n.bub = null);
      n.moving = false;
      const dp = Math.hypot(n.x - p.x, n.y - p.y);
      if (n.talking) { n.flip = p.x < n.x; continue; }
      if (n.chat > 0) { n.chat -= dt; continue; }
      if (n.do === 'stand' || n.caged) { if (dp < 60) n.flip = p.x < n.x; continue; }
      if (n.do === 'work') { if (dp < 40) n.flip = p.x < n.x; else if ((n.wait -= dt) <= 0) { n.flip = !n.flip; n.wait = 2 + rng.next() * 4; } continue; }
      if (dp < 22 && n.do !== 'patrol') { n.flip = p.x < n.x; continue; } // stop to let you pass
      if (n.wait > 0) { n.wait -= dt; continue; }
      if (n.do === 'patrol' && n.via) {
        const [tx, ty] = this.stopPos(n.via[n.wp % n.via.length]);
        n.tx = tx; n.ty = ty;
      }
      const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
      if (d < 3) {
        if (n.do === 'patrol') { n.wp++; n.wait = 0.6 + rng.next() * 1.5; }
        else {
          // pick somewhere new to stroll to, near home
          n.wait = 1 + rng.next() * 4;
          const a = rng.next() * Math.PI * 2, r = 16 + rng.next() * (n.crowd ? 90 : 60);
          n.tx = n.hx + Math.cos(a) * r; n.ty = n.hy + Math.sin(a) * r * 0.7;
        }
        continue;
      }
      const k = Math.min(d, n.speed * dt);
      const hit = this.move(n, (dx / d) * k, (dy / d) * k, 4, 3);
      n.moving = true;
      n.anim += dt;
      if (Math.abs(dx) > 1) n.flip = dx < 0;
      if (hit) { n.stuck = (n.stuck || 0) + dt; if (n.stuck > 0.8) { n.stuck = 0; if (n.do === 'patrol') n.wp++; else { n.tx = n.x; n.ty = n.y; } } }
    }
    // now and then somebody says something
    if ((this.barkIn -= dt) <= 0) {
      this.barkIn = 0.9 + rng.next() * 1.6;
      const cam = this.cam || { x: 0, y: 0, w: 400, h: 216 };
      const seen = this.npcs.filter((n) => !n.bub && !n.talking && n.x > cam.x + 10 && n.x < cam.x + cam.w - 10 && n.y > cam.y + 40 && n.y < cam.y + cam.h - 20);
      if (seen.length && this.npcs.filter((n) => n.bub).length < 3) {
        const n = rng.pick(seen), pool = n.barks || BARKS[this.phase - 1];
        n.bub = { text: rng.pick(pool), t: 2.6 };
      }
    }
    // two strollers who meet stop for a chat
    if ((this.chatIn -= dt) <= 0) {
      this.chatIn = 0.6;
      const walkers = this.npcs.filter((n) => n.do === 'wander' && !n.chat && !n.talking);
      for (let i = 0; i < walkers.length; i++)
        for (let j = i + 1; j < walkers.length; j++) {
          const a = walkers[i], b = walkers[j];
          if (Math.abs(a.x - b.x) < 26 && Math.abs(a.y - b.y) < 12 && rng.next() < 0.5) {
            a.chat = b.chat = 2.5 + rng.next() * 2;
            a.flip = b.x < a.x; b.flip = a.x < b.x;
            if (!a.bub) a.bub = { text: rng.pick(['HELLO THERE!', 'HEARD THE NEWS?', 'NICE DAY', 'GOT ANY SCRAP?', 'HOW ARE THE KITS?', 'FOR THE PACK!']), t: 2 };
          }
        }
    }
  }

  updateCritters(dt) {
    const p = this.player, rng = this.rng;
    for (const c of this.critters) {
      c.t += dt;
      const dp = Math.hypot(c.x - p.x, c.y - p.y);
      switch (c.type) {
        case 'butterfly':
          c.x = c.hx + Math.sin(c.t * 0.7) * 30 + Math.sin(c.t * 2.1) * 6;
          c.y = c.hy + Math.sin(c.t * 0.45) * 18;
          c.z = 9 + Math.sin(c.t * 3) * 3;
          break;
        case 'firefly':
          c.x = c.hx + Math.sin(c.t * 0.4) * 24; c.y = c.hy + Math.cos(c.t * 0.33) * 16; c.z = 7 + Math.sin(c.t * 1.7) * 3;
          break;
        case 'bat':
          c.x = c.hx + Math.sin(c.t * 1.1) * 70; c.y = c.hy + Math.sin(c.t * 2.2) * 26; c.z = 30;
          break;
        case 'duck': {
          const a = c.t * c.sp + c.hx * 0.01;
          c.x = c.hx + Math.cos(a) * c.ring[0]; c.y = c.hy + Math.sin(a) * c.ring[1]; c.flip = Math.sin(a) > 0;
          break;
        }
        case 'bird':
        case 'cat':
          if (c.st === 'ground') {
            if (c.type === 'bird' && dp < 38) { c.st = 'fly'; c.vx = (c.x < p.x ? -1 : 1) * (60 + rng.next() * 40); c.vy = -20 - rng.next() * 30; c.flip = c.vx < 0; break; }
            if ((c.wait -= dt) <= 0) {
              c.wait = 0.4 + rng.next() * (c.type === 'cat' ? 4 : 1.5);
              const dx = (rng.next() - 0.5) * (c.type === 'cat' ? 40 : 10), dy = (rng.next() - 0.5) * (c.type === 'cat' ? 24 : 6);
              if (!this.blocked(c.x + dx, c.y + dy, 2, 2)) { c.x += dx; c.y += dy; c.flip = dx < 0; }
              c.hop = 0.15;
            }
            c.hop = Math.max(0, (c.hop || 0) - dt);
          } else if (c.st === 'fly') {
            c.x += c.vx * dt; c.y += c.vy * dt; c.z += 40 * dt;
            if (c.z > 140) { c.st = 'gone'; c.wait = 5 + rng.next() * 8; }
          } else if ((c.wait -= dt) <= 0) {
            const [x, y] = this.randomOpen(); c.x = (x + 0.5) * ST; c.y = (y + 0.5) * ST; c.z = 0;
            if (Math.hypot(c.x - p.x, c.y - p.y) > 120) c.st = 'ground';
          }
          break;
        case 'hen':
        case 'rat':
        case 'frog': {
          const fast = c.type === 'rat' ? 70 : c.type === 'hen' ? 40 : 0;
          if (dp < 26 && fast) { const k = (fast * 1.5 * dt) / (dp || 1); this.critMove(c, (c.x - p.x) * k, (c.y - p.y) * k); c.flip = c.x < p.x; break; }
          if ((c.wait -= dt) <= 0) {
            c.wait = c.type === 'frog' ? 2 + rng.next() * 3 : 0.3 + rng.next() * 2;
            const a = rng.next() * 6.3, r = c.type === 'frog' ? 10 : 6 + rng.next() * 18;
            c.dx = Math.cos(a) * r; c.dy = Math.sin(a) * r * 0.6; c.go = c.type === 'frog' ? 0.3 : 0.5;
            c.flip = c.dx < 0;
          }
          if (c.go > 0) { c.go -= dt; const k = dt / (c.type === 'frog' ? 0.3 : 0.5); this.critMove(c, c.dx * k, c.dy * k); c.z = c.type === 'frog' ? Math.sin((c.go / 0.3) * Math.PI) * 6 : 0; }
          else c.z = 0;
          break;
        }
      }
    }
  }

  critMove(c, dx, dy) {
    if (c.type === 'hen' && this.pen) {
      const q = this.pen;
      c.x = Math.max(q.x0, Math.min(q.x1, c.x + dx)); c.y = Math.max(q.y0, Math.min(q.y1, c.y + dy));
      return;
    }
    this.move(c, dx, dy, 2, 2);
  }

  updateParts(dt) {
    const rng = this.rng, P = this.P, cam = this.cam;
    for (const e of this.emitters) {
      if (cam && (e.x < cam.x - 40 || e.x > cam.x + cam.w + 40 || e.y < cam.y - 60 || e.y > cam.y + cam.h + 40)) continue;
      e.acc = (e.acc || 0) + dt;
      const every = e.kind === 'spray' ? 0.03 : e.kind === 'smoke' ? 0.3 : e.kind === 'fire' ? 0.12 : e.kind === 'steam' ? 0.2 : 0.25;
      while (e.acc > every) {
        e.acc -= every;
        if (e.kind === 'spray') this.parts.push({ x: e.x + (rng.next() - 0.5) * 3, y: e.y, vx: (rng.next() - 0.5) * 30, vy: -30 - rng.next() * 20, g: 90, life: 0.8, col: rng.next() < 0.5 ? P.w2 : '#ffffff', s: 1 });
        else if (e.kind === 'steam') this.parts.push({ x: e.x + (rng.next() - 0.5) * 6, y: e.y, vx: (rng.next() - 0.5) * 4, vy: -10 - rng.next() * 6, life: 1.2, col: rng.next() < 0.5 ? 'rgba(160,255,210,0.5)' : '#5ad2a0', s: 1, grow: 1 });
        else if (e.kind === 'smoke') this.parts.push({ x: e.x + (rng.next() - 0.5) * 4, y: e.y, vx: 6 + rng.next() * 6, vy: -12 - rng.next() * 6, life: 2.4, col: 'rgba(200,200,210,0.5)', s: 3, grow: 2 });
        else {
          this.parts.push({ x: e.x + (rng.next() - 0.5) * 6, y: e.y, vx: (rng.next() - 0.5) * 8, vy: -20 - rng.next() * 20, life: 0.8 + rng.next() * 0.6, col: rng.next() < 0.5 ? '#ffd23f' : '#ff6a1a', s: 1 });
          if (e.kind === 'fire' && rng.next() < 0.3) this.parts.push({ x: e.x, y: e.y - 6, vx: 4, vy: -14, life: 1.8, col: 'rgba(120,110,120,0.35)', s: 2, grow: 2 });
        }
      }
    }
    // a little weather
    if (cam && P.leaf.length && rng.next() < dt * (this.phase === 4 ? 3 : 2)) {
      this.parts.push({ x: cam.x + rng.next() * cam.w, y: cam.y + 20 + rng.next() * cam.h * 0.6, vx: this.phase === 4 ? (rng.next() - 0.5) * 4 : 10 + rng.next() * 10, vy: this.phase === 4 ? -2 : 6 + rng.next() * 6, life: 4, col: rng.pick(P.leaf), s: 1, sway: rng.next() * 6 });
    }
    if (cam && this.phase === 5 && rng.next() < dt * 2.5) this.parts.push({ x: cam.x + rng.next() * cam.w, y: cam.y + 30 + rng.next() * (cam.h - 50), vx: 0, vy: 0, life: 0.6, col: '#7fb0c8', ring: true, s: 1 });
    for (const q of this.parts) {
      q.life -= dt;
      q.vy += (q.g || 0) * dt;
      q.x += q.vx * dt + (q.sway ? Math.sin(this.t * 2 + q.sway) * 0.3 : 0);
      q.y += q.vy * dt;
      if (q.grow) q.s += q.grow * dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  }

  // ------------------------------------------------------------- drawing
  draw(ctx, W, H) {
    const g = this.g, p = this.player, P = this.P, t = this.t, run = g.run;
    const mw = this.cols * ST, mh = this.rows * ST;
    const cx = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, p.x - W / 2));
    const cy = mh <= H ? (mh - H) / 2 : Math.max(-24, Math.min(mh - H + 22, p.y - H / 2 - 6));
    this.cam = { x: cx, y: cy, w: W, h: H };
    const ox = Math.round(-cx), oy = Math.round(-cy);
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + ox), Math.round(y + oy), w, h); };
    ctx.fillStyle = P.wf;
    ctx.fillRect(0, 0, W, H);

    // ground
    const c0 = Math.max(0, Math.floor(cx / ST)), c1 = Math.min(this.cols - 1, Math.floor((cx + W) / ST));
    const r0 = Math.max(0, Math.floor(cy / ST)), r1 = Math.min(this.rows - 1, Math.floor((cy + H) / ST) + 1);
    for (let ty = r0; ty <= r1; ty++)
      for (let tx = c0; tx <= c1; tx++) this.drawTile(ctx, R, tx, ty);

    // props, people and critters, back to front
    const list = [];
    for (const q of this.props) {
      const d = PROPS[q.type], sx = q.tx * ST + d.ox, sy = q.ty * ST + d.oy;
      if (sx > cx + W || sx + d.cw < cx || sy > cy + H || sy + d.ch < cy) continue;
      list.push({ y: q.wall ? 0 : (q.ty + d.h) * ST - (q.type === 'cell' ? 30 : 0), f: () => this.drawProp(ctx, R, q, ox, oy) });
    }
    for (const n of this.npcs) if (n.x > cx - 20 && n.x < cx + W + 20 && n.y > cy - 10 && n.y < cy + H + 30) list.push({ y: n.y, f: () => this.drawChar(ctx, R, n, n.frames, ox, oy) });
    for (const c of this.critters) if (c.st !== 'gone' && c.x > cx - 10 && c.x < cx + W + 10 && c.y > cy - 10 && c.y < cy + H + 40) list.push({ y: c.y + (c.z > 20 ? 400 : 0), f: () => this.drawCritter(R, c) });
    list.push({ y: p.y, f: () => this.drawPlayer(ctx, R, ox, oy) });
    list.sort((a, b) => a.y - b.y);
    for (const e of list) e.f();

    // particles
    for (const q of this.parts) {
      if (q.ring) { const r = Math.round((0.6 - q.life) * 8); R(q.x - r, q.y, r * 2 + 1, 1, q.col); continue; }
      R(q.x, q.y, Math.round(q.s), Math.round(q.s), q.col);
    }

    // darkness and light
    if (P.tint) { ctx.fillStyle = P.tint; ctx.fillRect(0, 0, W, H); }
    if (P.dark) this.drawDark(ctx, W, H, ox, oy);

    // signs over the stops, speech bubbles and prompts
    for (const s of Object.values(this.stops)) if (s.p) this.drawSign(ctx, s, ox, oy, W);
    for (const n of this.npcs) {
      if (n.bub) this.bubble(ctx, n.bub.text, n.x + ox, n.y + oy - (n.human ? 32 : 30), '#1a1220', '#f4f0e6');
      else if (!n.crowd && !n.talked && !n.caged && n.id !== 'barty') {
        const bob = Math.round(Math.sin(t * 4) * 1.5);
        drawText(ctx, '!', Math.round(n.x + ox - 1), Math.round(n.y + oy - 32 + bob), '#ffd23f');
      }
    }
    if (this.guide && !this.guide.read && !this.nearGuide()) {
      const bob = Math.round(Math.sin(t * 4) * 2);
      drawText(ctx, '!', Math.round(this.guide.x + ox - 1), Math.round(this.guide.y + oy - 54 + bob), '#ffd23f', 2);
    }
    for (const nt of this.notes) this.bubble(ctx, nt.text, nt.x + ox, nt.y + oy, nt.color === '#9cf0a0' ? '#1a3a1a' : '#3a1a1a', nt.color);
    if (!g.dialog) {
      const door = this.nearDoor(), st = door ? null : this.nearStation();
      const n = door || st ? null : this.nearNpc();
      if (this.nearGuide()) this.bubble(ctx, 'E: READ', this.guide.x + ox, this.guide.y + oy - 52 + Math.round(Math.sin(t * 5)), '#1a1220', '#ffd23f');
      else if (st) this.bubble(ctx, st.kind === 'bench' ? 'E: GUNSMITHING' : 'E: BREW', st.x + ox, st.y + oy - 34 + Math.round(Math.sin(t * 5)), '#1a1220', '#ffd23f');
      if (door) {
        const ok = canVisit(door.id, run.cleared);
        if (ok) this.bubble(ctx, `E: GO IN`, door.door.x + ox, door.door.y + oy - 20 + Math.round(Math.sin(t * 5)), '#1a1220', '#ffd23f');
      } else if (n) this.bubble(ctx, 'E: TALK', n.x + ox, n.y + oy - 42 + Math.round(Math.sin(t * 5)), '#1a1220', '#ffd23f');
    }
  }

  drawTile(ctx, R, tx, ty) {
    const P = this.P, i = this.idx(tx, ty), gnd = this.ground[i], x = tx * ST, y = ty * ST, ph = this.phase;
    const h = (tx * 73856093) ^ (ty * 19349663), v = (h >>> 0) % 7;
    if (gnd === G.WALL) {
      const below = ty + 1 < this.rows && this.ground[i + this.cols] !== G.WALL;
      if (below) {
        R(x, y, ST, ST, P.wf);
        R(x, y, ST, 3, P.wt);
        if (ph === 1) { R(x + 3 + (v % 3), y + 6, 3, 10, '#4a3420'); R(x, y - 6, ST, 9, P.wt); R(x + (v * 3) % 12, y - 8, 6, 4, P.wd); }
        else if (ph === 2) { R(x, y + 3, ST, 1, P.wd); if (tx % 4 === 1) { R(x + 3, y + 6, 10, 8, '#3a4a6a'); R(x + 3, y + 6, 10, 1, P.wd); R(x + 7, y + 6, 1, 8, P.wd); R(x + 2, y + 14, 12, 2, '#a8784a'); } else R(x + (v % 2 ? 0 : 15), y + 3, 1, 13, P.wd); }
        else if (ph === 3) { R(x + (v * 5) % 13, y + 6 + (v % 6), 2, 2, P.wd); R(x + ((v + 3) * 7) % 13, y + 10, 2, 2, '#1f4a1c'); }
        else if (ph === 4) { for (let b = 4; b < ST; b += 4) R(x, y + b, ST, 1, P.wd); R(x + ((ty * 3 + tx) % 2 ? 4 : 11), y + 4, 1, 12, P.wd); }
        else { R(x + (v * 3) % 10, y + 5, 5, 4, P.s2); R(x + (v * 5) % 11, y + 11, 4, 3, P.s3); if (v === 2) R(x + 2, y + 3, 6, 2, P.wd); }
      } else {
        R(x, y, ST, ST, P.wt);
        if (ph === 1) { R(x + (v * 5) % 12, y + (v * 3) % 12, 5, 4, P.wd); R(x + ((v + 2) * 7) % 12, y + ((v + 1) * 5) % 12, 4, 3, '#2a6428'); }
        else if (ph === 2) { R(x, y + (tx % 2 ? 4 : 10), ST, 1, '#8a2a24'); }
        else if (ph === 3) { R(x + (v * 5) % 12, y + (v * 3) % 12, 3, 3, P.wd); }
        else if (ph === 4) { R(x, y, ST, 1, '#8a8aa0'); R(x + 4 * (v % 3), y + 6, 4, 4, P.wd); }
        else { R(x + (v * 3) % 12, y + (v * 5) % 12, 4, 3, P.s3); }
      }
      return;
    }
    if (gnd === G.WATER) {
      R(x, y, ST, ST, P.w1);
      const s = Math.sin(this.t * 2 + tx * 1.7 + ty * 2.3);
      if (s > 0.4) R(x + (v * 3) % 10, y + 5 + (v % 5), 4, 1, P.w2);
      if (this.decor[i] === 11) { R(x + 4, y + 6, 7, 5, '#3f9a3a'); R(x + 7, y + 6, 1, 3, P.w1); if (v === 1) R(x + 6, y + 7, 2, 2, '#ff8ac0'); }
      // edge against land
      if (ty > 0 && this.ground[i - this.cols] !== G.WATER) R(x, y, ST, 2, P.w2);
      return;
    }
    const path = gnd === G.PATH, plaza = gnd === G.PLAZA;
    const a = path ? (v % 2 ? P.p1 : P.p2) : plaza ? (v % 2 ? P.f1 : P.f2) : (v % 3 ? P.g1 : P.g2);
    R(x, y, ST, ST, a);
    if (ph === 2 && !path) { // cobbles
      const d = plaza ? P.pe : P.gd;
      R(x, y + (tx % 2 ? 7 : 15), ST, 1, d); R(x + (ty % 2 ? 7 : 15), y, 1, 8, d); R(x + (ty % 2 ? 3 : 11), y + 8, 1, 8, d);
    } else if ((ph === 3 || ph === 5) && (path || plaza)) { // flagstones
      R(x, y + 15, ST, 1, P.pe); R(x + (ty % 2 ? 15 : 7), y, 1, ST, P.pe);
    } else if (ph === 4 && !path) { // stone floor
      R(x, y + 15, ST, 1, P.gd); R(x + 15, y, 1, ST, P.gd);
    } else if (!path && !plaza && v < 2) R(x + (v * 7) % 12, y + (v * 5 + 3) % 12, 2, 1, P.gd);
    if (path) {
      // soft edges where the path meets the ground
      const edge = ph === 4 ? P.pe : P.pe;
      if (tx > 0 && this.ground[i - 1] !== G.PATH) R(x, y, 1, ST, edge);
      if (tx < this.cols - 1 && this.ground[i + 1] !== G.PATH) R(x + 15, y, 1, ST, edge);
      if (this.ground[i - this.cols] !== G.PATH) R(x, y, ST, 1, edge);
      if (this.ground[i + this.cols] !== G.PATH) R(x, y + 15, ST, 1, edge);
      if (ph !== 4 && v === 3) R(x + 5, y + 6, 2, 1, P.pe);
    }
    const dec = this.decor[i];
    if (!dec) return;
    const fl = ['#ffffff', '#ffd23f', '#ff7fa8', '#b48cff', '#ff6a4a'];
    switch (dec) {
      case 1: R(x + 3 + v, y + 4, 2, 2, fl[v % 5]); R(x + 10 - v, y + 10, 2, 2, fl[(v + 2) % 5]); R(x + 4 + v, y + 6, 1, 2, P.gd); break; // flowers
      case 2: R(x + 4 + v, y + 8, 1, 3, P.gd); R(x + 6 + v, y + 7, 1, 4, P.gd); R(x + 8 + v, y + 9, 1, 2, P.gd); break; // grass tuft
      case 3: R(x + 5 + v, y + 9, 3, 2, P.s1); R(x + 5 + v, y + 9, 2, 1, P.s2); break; // pebble
      case 4: R(x + 7, y + 8, 2, 3, '#e8e0d0'); R(x + 5, y + 6, 6, 3, v % 2 ? '#d04040' : '#c8a070'); R(x + 6, y + 6, 1, 1, '#ffffff'); break; // mushroom
      case 5: R(x + 2 + v, y + 6, 9, 4, ph === 5 ? P.w1 : '#8a9aa8'); R(x + 4 + v, y + 7, 3, 1, P.w2); break; // puddle
      case 6: R(x + 3, y + 8, 8, 2, '#d8d0c0'); R(x + 2, y + 7, 2, 4, '#d8d0c0'); R(x + 10, y + 7, 2, 4, '#d8d0c0'); break; // bones
      case 7: R(x + v, y + 4, 6, 3, P.wd); R(x + 3 + v, y + 9, 5, 2, P.wd); break; // moss
      case 8: R(x + 6, y + 8, 2, 3, '#9cf0a0'); R(x + 5, y + 6, 4, 2, '#5ad2a0'); break; // glowing mushroom
      case 9: R(x + 3 + v, y + 5, 1, 4, P.gd); R(x + 4 + v, y + 8, 3, 1, P.gd); break; // crack
      case 10: R(x + 4 + v, y + 8, 4, 1, '#d8b850'); R(x + 6 + v, y + 7, 3, 1, '#c8a040'); break; // straw
      case 12: R(x + 2, y + 3, 3, 3, fl[(v + tx) % 5]); R(x + 9, y + 6, 3, 3, fl[(v + ty) % 5]); R(x + 5, y + 11, 3, 3, fl[(v + 1) % 5]); R(x + 3, y + 7, 1, 2, '#2a6428'); break; // flowerbed
    }
  }

  drawProp(ctx, R, q, ox, oy) {
    const d = PROPS[q.type], t = this.t;
    const img = artFor(q.type, this.phase, q.type === 'tree' || q.type === 'stall' || q.type === 'hedge' || q.type === 'tent' || q.type === 'statue' || q.type === 'bush' ? q.v % 8 : 0);
    const x = q.tx * ST, y = q.ty * ST;
    R(x + 1, y + d.h * ST - 3, d.w * ST - 2, 3, 'rgba(0,0,0,0.18)');
    ctx.drawImage(img, Math.round(x + d.ox + ox), Math.round(y + d.oy + oy));
    const fl = (n) => Math.floor(t * n + q.tx) % 2;
    // live touches
    if (q.type === 'campfire') { R(x + 5, y + 3 - fl(8), 6, 5, '#ff6a1a'); R(x + 6, y + 1 - fl(10), 4, 4, '#ffd23f'); R(x + 7, y - fl(6), 2, 2, '#fff2a8'); }
    if (q.type === 'brazier') { R(x + 4, y - 4 - fl(8), 8, 6, '#ff6a1a'); R(x + 5, y - 7 - fl(10), 6, 5, '#ffd23f'); }
    if (q.type === 'torch') { R(x + 5, y - 13 - fl(8), 6, 5, '#ff6a1a'); R(x + 6, y - 15 - fl(10), 4, 4, '#ffd23f'); }
    if (q.type === 'lamp') R(x + 5, y - 18, 6, 4, fl(2) ? '#ffe080' : '#fff2b0');
    if (q.type === 'cauldron') { R(x + 4 + fl(3) * 4, y + 1, 2, 2, '#9cf0c8'); R(x + 9 - fl(5) * 3, y + 2, 1, 1, '#ffffff'); R(x + 3, y + 12, 9, 2, fl(9) ? '#ff6a1a' : '#ffd23f'); }
    if (q.type === 'flag') { const wv = Math.sin(t * 6 + q.tx); for (let i = 0; i < 12; i++) R(x + 9 + i, y - 24 + Math.round(Math.sin(t * 6 + i * 0.5) * 1.5), 1, 8, i < 6 ? '#d0503a' : '#f2e2bc'); void wv; }
    if (q.type === 'fountain' || q.type === 'bigfountain') { const w = this.P.w2; R(x + d.w * 8 - 10 + fl(4) * 2, y + d.h * 8 + 4, 3, 1, w); R(x + d.w * 8 + 6 - fl(3) * 3, y + d.h * 8 + 10, 4, 1, w); }
    if (q.stop) this.drawStopLive(R, q, ox, oy);
    if (q.type === 'guide') {
      const c = this.g.ctx, bx = x + ox, by = y + d.oy + oy;
      const line = (s, yy, col) => drawText(c, s, Math.round(bx + 24 - textWidth(s) / 2), Math.round(by + yy), col, 1, null);
      line('READ ME', 5, '#c0302a');
      line('ARCANA', 14, '#2a8a7a');
      line('ENGINEERING', 21, '#b06a10');
    }
  }

  // Door states: boarded up while locked, open when you can go in.
  drawStopLive(R, q, ox, oy) {
    const run = this.g.run, id = q.stop, x = q.tx * ST, y = q.ty * ST, t = this.t;
    const ok = canVisit(id, run.cleared), done = run.cleared.includes(id) && NODES[id].kind !== 'shop';
    const fl = Math.floor(t * 8 + q.tx) % 2;
    if (q.type === 'dungeon') {
      R(x + 19, y + 13 - fl, 4, 4, '#ff6a1a'); R(x + 57, y + 13 - (1 - fl), 4, 4, '#ff6a1a'); R(x + 20, y + 12 - fl, 2, 2, '#ffd23f'); R(x + 58, y + 12 - (1 - fl), 2, 2, '#ffd23f');
      drawText(this.g.ctx, String(NODES[id].step), x + ox + 39, y + oy - 6, '#3a2a10', 1, null);
      if (!ok) for (let i = 0; i < 3; i++) R(x + 28, y + 18 + i * 8, 24, 3, '#8a5a30');
    } else if (q.type === 'puzzle') {
      drawText(this.g.ctx, '?', x + ox + 39, y + oy + 10, '#8a5a00', 1, null);
      if (!ok) for (let i = 0; i < 2; i++) R(x + 31, y + 28 + i * 10, 18, 3, '#5a3a20');
    } else if (q.type === 'shop') {
      drawText(this.g.ctx, 'BARTY', x + ox + 39, y + oy + 3, '#5a3a20', 1, null);
      if (!ok) { R(x + 8, y + 26, 30, 22, '#6a4a2a'); for (let i = 0; i < 30; i += 5) R(x + 8 + i, y + 26, 1, 22, '#4a2a14'); R(x + 58, y + 30, 22, 7, '#e8d8a8'); drawText(this.g.ctx, 'SHUT', x + ox + 60, y + oy + 31, '#8a2a24', 1, null); }
      else { R(x + 12, y + 36 - Math.floor(t * 2) % 2, 4, 3, '#ffd23f'); R(x + 24, y + 37, 6, 3, '#c9ced8'); }
    } else if (q.type === 'gate') {
      // portcullis down until the shop opens; up once you may go through
      const drop = ok ? 6 : 44;
      for (let i = 0; i < 32; i += 5) R(x + 41 + i, y + 18, 2, drop, '#5a5a64');
      for (let j = 0; j < drop; j += 8) R(x + 40, y + 18 + j, 32, 2, '#4a4a54');
      R(x + 55, y - 54, 1, 20, '#e8e0d0');
      for (let i = 0; i < 10; i++) R(x + 56 + i, y - 54 + Math.round(Math.sin(t * 6 + i * 0.6)), 1, 6, done ? '#5ad24a' : '#ff4057');
    }
    if (done && q.type !== 'gate') { R(x + 4, y - 12, 1, 14, '#e8e0d0'); R(x + 5, y - 12, 6, 4, '#5ad24a'); }
  }

  drawSign(ctx, s, ox, oy, W) {
    const run = this.g.run, id = s.id, ok = canVisit(id, run.cleared), done = run.cleared.includes(id) && NODES[id].kind !== 'shop';
    const d = PROPS[s.p.type];
    const label = nodeTitle(run.phase, id).toUpperCase();
    const state = done ? 'CLEARED' : ok ? (NODES[id].kind === 'shop' ? 'OPEN' : 'OPEN') : 'LOCKED';
    const col = done ? '#9cf0a0' : ok ? '#ffd23f' : '#a8a0b0';
    const x = Math.round(s.door.x + ox), y = Math.round(s.p.ty * ST + d.oy + oy - 16);
    if (x < -60 || x > W + 60 || y < 22 || y > this.cam.h - 34) return; // keep clear of the header and footer
    drawText(ctx, label, x - textWidth(label) / 2, y, '#ffffff');
    drawText(ctx, state, x - textWidth(state) / 2, y + 7, col);
  }

  bubble(ctx, text, x, y, fg, bg) {
    const w = textWidth(text) + 6;
    x = Math.round(x - w / 2); y = Math.round(y);
    ctx.fillStyle = '#1a1220';
    ctx.fillRect(x - 1, y - 1, w + 2, 11);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, 9);
    ctx.fillRect(x + Math.floor(w / 2) - 1, y + 9, 3, 2);
    drawText(ctx, text, x + 3, y + 2, fg, 1, null);
  }

  drawChar(ctx, R, n, frames, ox, oy) {
    const img = n.moving ? frames.walk[Math.floor(n.anim * 8) % 2] : frames.idle;
    const bob = n.do === 'work' && !n.talking && Math.sin(this.t * 6 + n.bob) > 0.7 ? 1 : 0;
    R(n.x - 6, n.y - 1, 12, 3, 'rgba(0,0,0,0.22)');
    this.g.sprite(img, Math.round(n.x - img.width / 2 + ox), Math.round(n.y - img.height + 1 + oy - bob), n.flip);
  }

  drawPlayer(ctx, R, ox, oy) {
    const p = this.player, g = this.g, fr = g.playerFrames();
    const img = p.moving ? fr[1 + (Math.floor(p.anim * 9) % 2)] : fr[0];
    R(p.x - 7, p.y - 1, 14, 3, 'rgba(0,0,0,0.28)');
    const x = Math.round(p.x - 12 + ox), y = Math.round(p.y - 23 + oy);
    if (p.roll) {
      // curl up and tumble, like the roll in the levels
      const cx = p.x + ox, cy = p.y - 7 + oy, dir = p.roll.dx < 0 || (!p.roll.dx && p.flip) ? -1 : 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((p.roll.t / p.roll.len) * Math.PI * 2 * dir);
      ctx.scale(0.7, 0.7);
      ctx.translate(-cx, -(cy - 4));
      g.sprite(fr[3], x, y, p.flip);
      ctx.restore();
      return;
    }
    g.sprite(img, x, y, p.flip);
    g.drawGearFx?.(x, y, p.flip);
  }

  drawCritter(R, c) {
    const x = c.x, y = c.y, t = this.t, fl = Math.floor(t * 12 + c.hx) % 2, z = Math.round(c.z || 0);
    switch (c.type) {
      case 'butterfly': R(x, y, 2, 1, 'rgba(0,0,0,0.15)'); R(x - (fl ? 2 : 1), y - z, fl ? 2 : 1, 2, c.col); R(x + 1, y - z, fl ? 2 : 1, 2, c.col); R(x, y - z, 1, 2, '#2a2018'); break;
      case 'firefly': { const on = Math.sin(t * 3 + c.hx) > -0.3; if (on) { R(x - 1, y - z - 1, 3, 3, 'rgba(255,240,120,0.25)'); R(x, y - z, 1, 1, c.col || '#fff27a'); } break; }
      case 'bat': R(x - 1, y - z, 3, 2, '#1a1220'); R(x - (fl ? 4 : 3), y - z - (fl ? 1 : 0), 3, 1, '#2a2030'); R(x + 2, y - z - (fl ? 1 : 0), 3, 1, '#2a2030'); break;
      case 'duck': R(x - 3, y, 7, 1, this.P.w2); R(x - 3, y - 3, 6, 3, c.col); R(c.flip ? x - 4 : x + 2, y - 5, 2, 2, c.col === '#ffffff' ? '#ffffff' : '#2a6a3a'); R(c.flip ? x - 5 : x + 4, y - 4, 1, 1, '#ff9a3e'); break;
      case 'hen': { const peck = c.go > 0 ? 0 : fl; R(x - 3, y - 1, 6, 2, 'rgba(0,0,0,0.15)'); R(x - 3, y - 5, 6, 4, c.col); R(c.flip ? x - 4 : x + 2, y - 7 + peck, 2, 3, c.col); R(c.flip ? x - 4 : x + 3, y - 8 + peck, 1, 1, '#ff4040'); R(c.flip ? x - 5 : x + 4, y - 6 + peck, 1, 1, '#ffb030'); R(x - 1, y - 1, 1, 1, '#ffb030'); break; }
      case 'rat': R(x - 3, y - 3, 5, 3, '#4a4250'); R(c.flip ? x - 4 : x + 2, y - 3, 2, 2, '#4a4250'); R(c.flip ? x + 2 : x - 6, y - 1, 3, 1, '#a08890'); R(c.flip ? x - 4 : x + 3, y - 3, 1, 1, '#ff4057'); break;
      case 'frog': R(x - 2, y - 1, 5, 1, 'rgba(0,0,0,0.15)'); R(x - 2, y - 3 - z, 5, 3, '#4fae3a'); R(x - 2, y - 4 - z, 1, 1, '#1a1220'); R(x + 2, y - 4 - z, 1, 1, '#1a1220'); break;
      case 'cat': R(x - 4, y - 1, 8, 2, 'rgba(0,0,0,0.15)'); R(x - 4, y - 5, 7, 4, '#5a5a64'); R(c.flip ? x - 6 : x + 2, y - 7, 3, 3, '#5a5a64'); R(c.flip ? x - 6 : x + 4, y - 8, 1, 1, '#5a5a64'); R(c.flip ? x + 3 : x - 6, y - 8 + fl, 1, 4, '#5a5a64'); break;
      case 'bird': {
        if (c.st === 'ground') { const hop = c.hop > 0 ? 1 : 0; R(x - 2, y - 1, 4, 1, 'rgba(0,0,0,0.15)'); R(x - 2, y - 3 - hop, 4, 3, c.col); R(c.flip ? x - 3 : x + 1, y - 4 - hop, 2, 2, c.col); R(c.flip ? x - 4 : x + 3, y - 3 - hop, 1, 1, '#ffb030'); }
        else { R(x - 1, y - z, 3, 2, c.col); R(x - 3, y - z - (fl ? 2 : 0), 2, 1, c.col); R(x + 2, y - z - (fl ? 2 : 0), 2, 1, c.col); }
        break;
      }
    }
  }

  drawDark(ctx, W, H, ox, oy) {
    const P = this.P, t = this.t;
    if (!this.shade || this.shade.width !== W || this.shade.height !== H) [this.shade, this.shadeCtx] = makeCanvas(W, H);
    const s = this.shadeCtx;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, W, H);
    s.fillStyle = `rgba(6,4,12,${P.dark})`;
    s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      if (x < -r || y < -r || x > W + r || y > H + r) return;
      const gr = s.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = gr;
      s.fillRect(x - r, y - r, r * 2, r * 2);
    };
    hole(this.player.x + ox, this.player.y - 10 + oy, 84);
    for (const l of this.lights) hole(l.x + ox, l.y + oy, l.r * (1 + Math.sin(t * 9 + l.ph) * l.flicker));
    for (const c of this.critters) if (c.type === 'firefly' && Math.sin(t * 3 + c.hx) > -0.3) hole(c.x + ox, c.y - c.z + oy, 12);
    ctx.drawImage(this.shade, 0, 0);
    // warm glow on top of the fires
    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lights) {
      if (l.flicker < 0.15) continue;
      const x = l.x + ox, y = l.y + oy, r = l.r * 0.6;
      if (x < -r || x > W + r || y < -r || y > H + r) continue;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,140,40,0.12)');
      gr.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
