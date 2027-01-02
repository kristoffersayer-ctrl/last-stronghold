import { Game, HPX, setViewWidth } from './game.js';
import { input, bindTouch, bindMouse } from './input.js';
import { UI } from './ui.js';
import { bindCursor } from './gfx/cursor.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const game = new Game(ctx);
game.ui = new UI(game);
window.game = game; // handy for debugging in the console
addEventListener('keydown', (e) => game.onType(e)); // dev menu password typing

// The canvas fills its whole box. The view is always HPX game pixels tall;
// its width in game pixels follows the box's shape, so nothing is stretched.
const box = document.getElementById('play');
function fit() {
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (!cw || !ch) return;
  const w = Math.max(240, Math.min(720, Math.round((HPX * cw) / ch)));
  if (canvas.width !== w || canvas.height !== HPX) {
    canvas.width = w;
    canvas.height = HPX;
    ctx.imageSmoothingEnabled = false;
    setViewWidth(w);
  }
}
new ResizeObserver(fit).observe(box);
fit();
bindTouch(document);
bindMouse(canvas);
bindCursor(canvas);

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function run(now) {
  acc += Math.min(0.1, Math.max(0, now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    game.update(STEP);
    input.endFrame();
    acc -= STEP;
  }
}
game.pump = () => run(performance.now()); // co-op keeps going while the tab is hidden
function loop(now) {
  run(now);
  game.draw();
  game.ui.update();
  requestAnimationFrame(loop);
}

// Keep the run when the page is reloaded by a new version (Claude artifacts).
const hot = window.claude?.hot;
hot?.snapshot?.(() => game.snapshot());
const start = (data) => {
  const room = /^#join=([a-z]+)$/i.exec(location.hash); // a co-op invite link
  if (data && data.run) game.restore(data);
  else if (room) game.openCoop(room[1].toUpperCase());
  requestAnimationFrame(loop);
};
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
