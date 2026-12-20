import { Game, W, HPX } from './game.js';
import { input, bindTouch, bindMouse } from './input.js';
import { UI } from './ui.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const game = new Game(ctx);
game.ui = new UI(game);
window.game = game; // handy for debugging in the console

// Scale the 480x272 screen by whole numbers when there is room, so pixels stay crisp.
function fit() {
  const side = document.getElementById('side');
  const stacked = innerWidth < 760;
  const availW = stacked ? innerWidth - 16 : innerWidth - side.offsetWidth - 40;
  const availH = stacked ? innerHeight * 0.6 : innerHeight - document.getElementById('logbox').offsetHeight - 90;
  let s = Math.min(availW / W, availH / HPX);
  if (s >= 2) s = Math.floor(s);
  s = Math.max(0.5, s);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(HPX * s)}px`;
}
addEventListener('resize', fit);
fit();
bindTouch(document);
bindMouse(canvas, W, HPX);

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function loop(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    game.update(STEP);
    input.endFrame();
    acc -= STEP;
  }
  game.draw();
  game.ui.update();
  requestAnimationFrame(loop);
}

// Keep the run when the page is reloaded by a new version (Claude artifacts).
const hot = window.claude?.hot;
hot?.snapshot?.(() => game.snapshot());
const start = (data) => {
  if (data && data.run) game.restore(data);
  requestAnimationFrame(loop);
};
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
