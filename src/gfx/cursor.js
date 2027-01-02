// The aiming cursor: the thin outline of a small paw with a dot in its pad
// (Kris's pick). Yellow with a dark edge, so it shows on bright and dark levels.
// It is a small picture that follows the mouse over the game screen, where the
// browser's own cursor is hidden; shots go to the dot.
import { makeCanvas } from '../art.js';

const S = 2; // screen pixels per cell
// The right half, middle column first. # line, o inside (left clear), * dot.
const HALF = [
  '  ##     ',
  ' #oo#    ',
  ' #oo#    ',
  ' #oo#    ',
  '  ## ##  ',
  '    #oo# ',
  '### #oo# ',
  'ooo# ##  ',
  'oooo#    ',
  '*oooo#   ',
  'ooooo#   ',
  '##ooo#   ',
  '  ###    ',
];
const M = 9, DOT = 9; // the middle column, and the dot's row
export function drawCursor(main = '#ffe14a', dot = '#ff3b30') {
  const [c, x] = makeCanvas((M * 2 + 1) * S, (HALF.length + 2) * S);
  const at = (i, j) => HALF[j - 1]?.[Math.abs(i - M)] ?? ' ';
  const beside = (i, j, q) => at(i - 1, j) === q || at(i + 1, j) === q || at(i, j - 1) === q || at(i, j + 1) === q;
  for (let j = 0; j < HALF.length + 2; j++) for (let i = 0; i <= M * 2; i++) {
    const q = at(i, j);
    const col = q === '#' ? main : q === '*' ? dot : (q === ' ' && beside(i, j, '#')) || beside(i, j, '*') ? '#0c0818' : null;
    if (col) { x.fillStyle = col; x.fillRect(i * S, j * S, S, S); }
  }
  return c;
}

// Follow the mouse over the game screen (touch has no cursor to show).
export function bindCursor(screen) {
  const c = drawCursor();
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:40;pointer-events:none;display:none;background:none';
  document.body.append(c);
  const show = (e) => {
    if (e.pointerType === 'touch') return;
    c.style.transform = `translate(${Math.round(e.clientX - (M + 0.5) * S)}px,${Math.round(e.clientY - (DOT + 1.5) * S)}px)`;
    c.style.display = 'block';
  };
  screen.style.cursor = 'none';
  for (const n of ['pointerenter', 'pointermove', 'pointerdown']) screen.addEventListener(n, show);
  screen.addEventListener('pointerleave', () => (c.style.display = 'none'));
}
