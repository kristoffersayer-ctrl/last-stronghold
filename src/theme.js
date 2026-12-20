// Colour palettes and tile styles for the five phases of the stronghold.
// It starts bright out in the meadow and gets darker the deeper you go.

export const PHASES = [
  {
    name: 'The Meadow', sub: 'Pasture, farm and forest', back: 'sky', rock: 'hedge',
    pal: {
      skyTop: '#4fb7ff', skyBot: '#c4ecff', far: '#8fcfae', farHi: '#b8e6c8', mid: '#5f9a5a', midHi: '#7fbf6f',
      grass: '#5ad24a', grassDk: '#2f9a3a', dirt: '#b9774a', dirtDk: '#8a5233', brick: '#c99a5a', brickDk: '#8e6430',
      plank: '#c98d4b', plankDk: '#8e5a2a', metal: '#8d96a8', metalDk: '#555d6d', sun: '#fff3a0', window: '#2b3550',
      back: '#bfe6f5', backDk: '#a8d8ec', accent: '#ffffff', rock: '#3f8a3a', rockDk: '#2a6428', rockHi: '#6fc05a',
      clay: '#b5523b', clayDk: '#7e3626', light: 0,
    },
  },
  {
    name: 'The Market', sub: 'Stalls, crates and awnings', back: 'awning', rock: 'crate',
    pal: {
      skyTop: '#5aa8e8', skyBot: '#ffe0b0', far: '#d0a878', farHi: '#e8c898', mid: '#a0704a', midHi: '#c08a5a',
      grass: '#8ab84a', grassDk: '#5a8a30', dirt: '#a8703f', dirtDk: '#7a4c28', brick: '#c8a06a', brickDk: '#8a6438',
      plank: '#c98d4b', plankDk: '#8e5a2a', metal: '#8d96a8', metalDk: '#555d6d', sun: '#fff0b0', window: '#3a2a20',
      back: '#f2e2bc', backDk: '#e2c898', backMid: '#ecdab2', accent: '#d0503a', rock: '#a0703c', rockDk: '#6e4a22', rockHi: '#cc985e',
      clay: '#b5523b', clayDk: '#7e3626', light: 0.1,
    },
  },
  {
    name: 'The Courtyard', sub: 'Fountains, hedges and flagstones', back: 'stone', rock: 'stone',
    pal: {
      skyTop: '#3b4c8b', skyBot: '#f0a070', far: '#8a7a90', farHi: '#a898a8', mid: '#5a5068', midHi: '#706480',
      grass: '#4f9a40', grassDk: '#30702a', dirt: '#8a5a3c', dirtDk: '#5e3a26', brick: '#a8a4a0', brickDk: '#6c6864',
      plank: '#9a6a3c', plankDk: '#64401f', metal: '#7f7a90', metalDk: '#4a4658', sun: '#ffb070', window: '#ffc060',
      back: '#c8beb0', backDk: '#aea294', accent: '#ffffff', rock: '#7a7a82', rockDk: '#54545c', rockHi: '#a2a2aa',
      clay: '#8a3b33', clayDk: '#5a2520', light: 0.3,
    },
  },
  {
    name: 'The Castle', sub: 'Halls, barracks and cell blocks', back: 'brick', rock: 'block',
    pal: {
      skyTop: '#141430', skyBot: '#4a2a50', far: '#2a2440', farHi: '#3a3450', mid: '#1e1a2c', midHi: '#2c2640',
      grass: '#4b5a3a', grassDk: '#2d3a24', dirt: '#5a4030', dirtDk: '#3a2818', brick: '#5a5a74', brickDk: '#383848',
      plank: '#6e4e30', plankDk: '#40301c', metal: '#5f6170', metalDk: '#32343e', sun: '#e8e0ff', window: '#ff9a3e',
      back: '#4a4a62', backDk: '#3a3a50', accent: '#ff9a3e', rock: '#3a3a4c', rockDk: '#24242f', rockHi: '#5a5a72',
      clay: '#6e3028', clayDk: '#4a1c18', light: 0.55,
    },
  },
  {
    // a castle dungeon: rough-cut stone, damp moss and torchlight in dark earthy browns
    name: 'The Dungeon', sub: 'Cells, crypts and torchlit tunnels', back: 'dungeon', rock: 'rough', torches: true,
    pal: {
      skyTop: '#0c0a07', skyBot: '#2a1e14', far: '#221a12', farHi: '#30261a', mid: '#16110c', midHi: '#241b12',
      grass: '#46522c', grassDk: '#2c361e', dirt: '#4a3624', dirtDk: '#2e2014', brick: '#5e4c38', brickDk: '#382c20',
      plank: '#5a4028', plankDk: '#36261a', metal: '#6a6458', metalDk: '#3a3630', sun: '#ffb060', window: '#ff9a3e',
      back: '#3a3026', backDk: '#2a221a', backMid: '#463a2e', accent: '#ff9a3e', rock: '#4c4034', rockDk: '#2e261e', rockHi: '#6a5a46',
      moss: '#3e4a2a', clay: '#5e3a26', clayDk: '#3c2416', light: 0.7,
    },
  },
];

export const phaseName = (phase) => PHASES[phase - 1].name;

// Theme for a phase (1-5); later dungeons in a phase are a little darker.
export function themeFor(phase, step = 1) {
  const ph = PHASES[Math.max(0, Math.min(4, phase - 1))];
  return { ...ph.pal, light: Math.min(0.85, ph.pal.light + 0.04 * (step - 1)), t: (phase - 1) / 4 + 0.03 * (step - 1), backStyle: ph.back, rockStyle: ph.rock, torches: !!ph.torches };
}
