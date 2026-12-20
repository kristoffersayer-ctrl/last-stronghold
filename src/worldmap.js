// The map between levels, like a Super Mario world map. Each of the five
// phases has five stops: three dungeons, a puzzle room and a shop. Paths
// fork after the first dungeon into the puzzle room and the second dungeon;
// clear both to open the shop and, past it, the third dungeon, which opens
// the way to the next phase. You may step onto any stop
// next to one you have cleared.

// x, y are fractions of the map screen.
export const NODES = {
  start: { kind: 'start', label: 'Start', x: 0.08, y: 0.62 },
  d1: { kind: 'dungeon', step: 1, label: 'Dungeon', x: 0.26, y: 0.62 },
  pz: { kind: 'puzzle', step: 2, label: 'Puzzle room', x: 0.45, y: 0.36 },
  d2: { kind: 'dungeon', step: 2, label: 'Dungeon', x: 0.45, y: 0.8 },
  sh: { kind: 'shop', label: 'Shop', x: 0.66, y: 0.6 },
  d3: { kind: 'dungeon', step: 3, label: 'Gate dungeon', x: 0.86, y: 0.48, gate: true },
};
export const EDGES = [['start', 'd1'], ['d1', 'pz'], ['d1', 'd2'], ['pz', 'sh'], ['d2', 'sh'], ['sh', 'd3']];
export const PHASE_COUNT = 5;

export const neighbours = (id) => EDGES.filter((e) => e.includes(id)).map((e) => (e[0] === id ? e[1] : e[0]));

// Cleared stops (and the start) are open; so is any stop next to one.
// The shop is the exception: it opens only once BOTH the puzzle room and
// dungeon 2 are cleared, and then you can walk past it without going in.
const SHOP_NEEDS = ['pz', 'd2'];
export function canVisit(id, cleared) {
  const passed = (n) => n === 'start' || cleared.includes(n);
  const shopOpen = SHOP_NEEDS.every((n) => cleared.includes(n));
  if (NODES[id].kind === 'shop') return shopOpen;
  const done = (n) => (NODES[n].kind === 'shop' ? shopOpen : passed(n));
  return done(id) || neighbours(id).some(done);
}

// The dungeon number used for difficulty: 1-15 across the five phases.
export const difficulty = (phase, id) => (phase - 1) * 3 + (NODES[id].step || 2);

export function nodeTitle(phase, id) {
  const n = NODES[id];
  if (n.kind === 'dungeon') return phase === PHASE_COUNT && n.gate ? 'The Deep Cell' : `Dungeon ${phase}-${n.step}`;
  return n.label;
}
