// The aiming cursor: the outline of a paw with a dot in its pad (Kris's pick).
// Yellow with a dark edge, so it shows on bright and dark levels alike. It is a
// small picture that follows the mouse over the game screen; the browser's own
// cursor is hidden there.
import { makeCanvas } from '../art.js';

const S = 2, N = 31, M = 15, HOT = 5; // screen pixels per cell, cells across, the middle, and how far below it the dot sits
const oval = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
// The paw's shape: four toes and a pad.
const paw = (x, y) => {
  const a = Math.abs(x);
  return oval(a, y, 4, -8.5, 3.6, 4.9) || oval(a, y, 10.9, -2.5, 3.6, 4.6) || oval(x, y, 0, 4.6, 6.6, 5.4) || oval(a, y, 4.4, 8, 4.7, 4);
};
export function drawCursor(main = '#ffe14a', dot = '#ff3b30', bold = false) {
  const [c, x] = makeCanvas(N * S, N * S);
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(i * S, j * S, S, S); };
  const near = (f, i, j) => f(i - 1, j) || f(i + 1, j) || f(i, j - 1) || f(i, j + 1);
  const part = (i, j) => paw(i - M, j - M), edge = (i, j) => part(i, j) && near((p, q) => !part(p, q), i, j);
  const line = (i, j) => edge(i, j) || (bold && part(i, j) && near(edge, i, j));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = Math.abs(i - M), v = Math.abs(j - M - HOT);
    if (u + v < 2) put(i, j, dot);
    else if (u < 3 && v < 3 && u + v < 4) put(i, j, '#0c0818');
    else if (line(i, j)) put(i, j, main);
    else if (near(line, i, j) && !(bold && part(i, j) && j < M + 1)) put(i, j, '#0c0818');
  }
  return c;
}
