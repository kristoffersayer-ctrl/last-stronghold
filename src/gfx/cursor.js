// The aiming cursor: a small pixel-art sight with a dark outline, so it shows
// on bright and dark levels alike.
import { makeCanvas } from '../art.js';

const M = 7, N = 15; // cells across, and the middle one
const near = (a, b) => Math.abs(a - b) < 0.5;
// Each gives a colour slot for the cell (x, y) from the middle: 1 main, 2 centre.
export const CURSORS = {
  cross: (x, y) => (!x && !y ? 2 : (!x || !y) && Math.abs(x + y) > 2 && Math.abs(x + y) < 7 ? 1 : 0),
  ring: (x, y) => (!x && !y ? 2 : near(Math.hypot(x, y), 5.2) || ((!x || !y) && Math.abs(x + y) === 6) ? 1 : 0),
  corners: (x, y) => { const a = Math.abs(x), b = Math.abs(y); return !x && !y ? 2 : Math.max(a, b) === 5 && Math.min(a, b) > 1 ? 1 : 0; },
  paw: (x, y) => { const a = Math.abs(x); return !x && y === 2 ? 2 : Math.hypot(x / 1.25, y - 2.4) < 2.9 || (a > 0 && a < 3 && y < -2 && y > -6) || (a > 3 && a < 6 && y < 0 && y > -4) ? 1 : 0; },
};
export const HOT = { paw: 2 }; // cells the aiming point sits below the middle
export function drawCursor(name, main = '#ffe14a', centre = '#ff3b30', s = 2) {
  const at = CURSORS[name], pad = s >> 1, [c, x] = makeCanvas(N * s + s, N * s + s);
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(pad + i * s, pad + j * s, s, s); };
  const on = (i, j) => at(i - M, j - M);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = on(i, j);
    if (q) { put(i, j, q === 2 ? centre : main); continue; }
    if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) put(i, j, '#0c0818');
  }
  return c;
}
