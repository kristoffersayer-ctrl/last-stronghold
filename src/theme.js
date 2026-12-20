// Per-level colour palette. Level 1 is a bright morning outside the walls;
// each level slides toward dusk, then a burning night deep in the keep.

const KEYS = [
  { // bright
    skyTop: '#4fb7ff', skyBot: '#c4ecff', far: '#8fcfae', farHi: '#b8e6c8', mid: '#6f86b0', midHi: '#8ea3c9',
    grass: '#5ad24a', grassDk: '#2f9a3a', dirt: '#b9774a', dirtDk: '#8a5233', brick: '#a3abbf', brickDk: '#6c7489',
    plank: '#c98d4b', plankDk: '#8e5a2a', metal: '#8d96a8', metalDk: '#555d6d', sun: '#fff3a0', window: '#2b3550',
    back: '#e9d9b4', backDk: '#d3bd92', rock: '#7d6a58', rockDk: '#58493b', rockHi: '#a38c72', clay: '#b5523b', clayDk: '#7e3626',
    light: 0,
  },
  { // dusk
    skyTop: '#3b2c6b', skyBot: '#f08a5d', far: '#7a4a7a', farHi: '#9c5f86', mid: '#4a2f52', midHi: '#5f3d66',
    grass: '#6b8f3a', grassDk: '#4a6129', dirt: '#8a5a3c', dirtDk: '#5e3a26', brick: '#7d6f86', brickDk: '#4f4459',
    plank: '#9a6a3c', plankDk: '#64401f', metal: '#6f6a80', metalDk: '#403b4e', sun: '#ffab6b', window: '#ffb347',
    back: '#6e4f6a', backDk: '#5a3f57', rock: '#3f2c40', rockDk: '#291c2b', rockHi: '#5c425a', clay: '#8a3b33', clayDk: '#5a2520',
    light: 0.35,
  },
  { // night
    skyTop: '#06050d', skyBot: '#2a0f1f', far: '#1c1426', farHi: '#281b33', mid: '#120c18', midHi: '#1c1324',
    grass: '#4b4436', grassDk: '#2d281f', dirt: '#3a2a24', dirtDk: '#24180f', brick: '#433d4d', brickDk: '#25212c',
    plank: '#4e3a2a', plankDk: '#2c1f14', metal: '#3f4150', metalDk: '#22232c', sun: '#e8e0ff', window: '#ff5a2e',
    back: '#2a1f30', backDk: '#1f1625', rock: '#2e2432', rockDk: '#18111c', rockHi: '#43364a', clay: '#5e2a26', clayDk: '#3a1815',
    light: 0.8,
  },
];

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

export const ZONES = ['Outer Walls', 'Courtyard', 'Barracks', 'Cell Blocks', 'The Keep', 'Deep Keep'];
export const zoneName = (level) => ZONES[Math.min(level, ZONES.length) - 1];

export function themeFor(level) {
  const t = Math.min(1, (level - 1) / 5); // fully dark by level 6
  const seg = t < 0.5 ? 0 : 1;
  const lt = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
  const a = KEYS[seg], b = KEYS[seg + 1];
  const out = { t };
  for (const k of Object.keys(a)) out[k] = typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * lt : mix(a[k], b[k], lt);
  return out;
}
