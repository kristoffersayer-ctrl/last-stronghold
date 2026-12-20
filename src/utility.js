// Utility slot: grenades you find and throw (E or G throws, T switches type).
// A "tick" is 0.6 seconds (like Old School RuneScape). Areas are in tiles around the tile where the
// grenade goes off: rx tiles left and right, ry tiles up and down. The blast
// spreads only through open tiles, so it never reaches past a room wall.
// You are not immune: stand in your own blast and it hits you too.
//
// Damage to humans is in the same units as gun damage (a 9mm bullet is 1.2);
// damage to you is in hearts.

export const TICK = 0.6; // seconds

export const UTILITY = {
  frag: {
    name: 'Frag grenade', short: 'FRAG', color: '#ffb030',
    rx: 1, ry: 1, // the tile it explodes on and the tiles next to it
    enemyDmg: 8, playerDmg: 2, breaksBlocks: true,
  },
  stun: {
    name: 'Stun grenade', short: 'STUN', color: '#f2f4b0',
    rx: 2, ry: 1, // 2 left, 2 right, 1 up, 1 down
    stun: 2 * TICK, enemyDmg: 1, playerDmg: 0.5,
  },
  gas: {
    name: 'Mustard gas', short: 'GAS', color: '#b8c840',
    rx: 2, ry: 1,
    linger: 4 * TICK, enemyDmg: 3, playerDmg: 1, // each tick while inside
  },
};
export const UTIL_IDS = Object.keys(UTILITY);
export const UTIL_MAX = 5; // carried of each kind

// Drop chances and which kind drops.
export const UTIL_DROP = { enemy: 0.02, chest: 0.08, cache: 0.2 }; // kept rare on purpose
// Buying them: SHOP.frag / stun / gas and HOSTAGE_TRADE.grenade in src/prices.js.
const WEIGHTS = { frag: 5, stun: 3, gas: 2 };

export function rollUtility(r = Math.random) {
  const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  let x = r() * total;
  for (const id of UTIL_IDS) if ((x -= WEIGHTS[id]) < 0) return id;
  return 'frag';
}

// Tiles a blast reaches: flood fill from the centre through open tiles,
// staying inside the rx/ry box. solid(tx, ty) says whether a tile blocks it.
export function blastArea(cx, cy, rx, ry, solid) {
  const seen = new Set([`${cx},${cy}`]), out = [[cx, cy]], queue = [[cx, cy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (seen.has(k) || Math.abs(nx - cx) > rx || Math.abs(ny - cy) > ry) continue;
      seen.add(k);
      if (solid(nx, ny)) continue;
      out.push([nx, ny]);
      queue.push([nx, ny]);
    }
  }
  return out;
}
