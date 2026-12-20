// The stops between levels. Each of the five phases has five: three dungeons,
// a puzzle room and a shop, laid out in a walk-around sandbox (src/sandbox.js).
// Clearing the first dungeon opens the puzzle room and the second dungeon;
// clear both to open the shop and the third (Gate) dungeon, which opens the
// way to the next phase. Its exit leads to the phase's boss room. EDGES only
// decide what opens when; you walk freely between stops.

// x, y: where each stop sits in the phase sandbox, as fractions of its size
// (see src/sandbox.js). The shop and the puzzle room sit at opposite corners.
export const NODES = {
  start: { kind: 'start', label: 'Camp', x: 0.13, y: 0.8 },
  d1: { kind: 'dungeon', step: 1, label: 'Dungeon', x: 0.28, y: 0.44 },
  pz: { kind: 'puzzle', step: 2, label: 'Puzzle room', x: 0.1, y: 0.18 },
  d2: { kind: 'dungeon', step: 2, label: 'Dungeon', x: 0.55, y: 0.83 },
  sh: { kind: 'shop', label: 'Shop', x: 0.89, y: 0.74 },
  d3: { kind: 'dungeon', step: 3, label: 'Gate dungeon', x: 0.76, y: 0.14, gate: true },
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
  if (n.kind === 'dungeon') return `Dungeon ${phase}-${n.step}`;
  return n.label;
}
