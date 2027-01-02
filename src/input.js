// Keyboard and mouse state with "just pressed" tracking, plus on-screen touch buttons.
// Which key does what is the player's choice: src/keys.js. The mouse aims (hold the button to shoot) and its wheel switches guns.
import { actionOf, learn, mouseCode } from './keys.js';

// these do the same in every scheme, so you can always get through a menu
const FIXED = { Enter: 'ok', Escape: 'back' };
const MENU = { ArrowLeft: 'menuLeft', ArrowRight: 'menuRight', ArrowUp: 'menuUp', ArrowDown: 'menuDown' };
let grab = null, caught = null; // caught: the key you just chose, ignored until you let go of it
// Options > Controls: the next key goes to fn (its code) and not to the game. null: stop listening.
export const grabKey = (fn) => { grab = fn; };

const held = new Set();
const pressed = new Set();

export const mouse = { x: 0, y: 0, down: false, active: false, right: false };

export const input = {
  muted: false, // co-op: the world keeps running while you're in a menu, without your keys
  down: (a) => !input.muted && held.has(a),
  hit: (a) => !input.muted && pressed.has(a),
  // (an arrow you gave another job still only moves through a menu)
  confirm: () => pressed.has('ok') || pressed.has('jump') || pressed.has('click') || (!Object.values(MENU).some((a) => pressed.has(a)) && (pressed.has('dodge') || pressed.has('leap') || pressed.has('talk'))),
  go: () => pressed.has('ok') || ((pressed.has('dodge') || pressed.has('leap')) && !Object.values(MENU).some((a) => pressed.has(a))),
  // the roll key, or Space where that's your jump key: resume, close, hold to skip
  hitBar: () => input.hit('dodge') || input.hit('leap'),
  downBar: () => input.down('dodge') || input.down('leap'),
  // menu navigation accepts your moving keys, your shooting keys and always the arrows
  navLeft: () => pressed.has('left') || pressed.has('aimLeft') || pressed.has('menuLeft'),
  navRight: () => pressed.has('right') || pressed.has('aimRight') || pressed.has('menuRight'),
  navUp: () => pressed.has('up') || pressed.has('aimUp') || pressed.has('menuUp'),
  navDown: () => pressed.has('down') || pressed.has('aimDown') || pressed.has('menuDown'),
  clear() { held.clear(); pressed.clear(); }, // other keys now: let go of the old ones
  endFrame: () => pressed.clear(),
  press(a) {
    if (!held.has(a)) pressed.add(a);
    held.add(a);
  },
  release: (a) => held.delete(a),
};

addEventListener('keydown', (e) => {
  if (grab) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) { learn(e.code, e.key); caught = e.code; grab(e.code); }
    return;
  }
  if (e.code === caught) { if (e.repeat) return e.preventDefault(); caught = null; }
  const a = FIXED[e.code] || actionOf(e.code), menu = MENU[e.code];
  if (!a && !menu) return;
  if (e.target.type === 'range' && e.code.startsWith('Arrow')) return; // moving a volume slider
  // Leave browser shortcuts alone (Ctrl+Shift+R, Ctrl+R, Ctrl+W, Alt+Left...).
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  learn(e.code, e.key);
  if (menu) input.press(menu);
  if (a === 'rplace') rightPlace(true);
  else if (a) input.press(a);
});
addEventListener('keyup', (e) => {
  const a = FIXED[e.code] || actionOf(e.code);
  if (a === 'rplace') rightPlace(false);
  else if (a) input.release(a);
  if (MENU[e.code]) input.release(MENU[e.code]);
});
addEventListener('blur', () => {
  held.clear();
  mouse.down = false;
  mouse.right = false;
});

// Placing dirt by the pointer: right click unless Options > Controls moved it (held: keeps
// placing). 'rclick' also marks map routes and minigame flags, even if shorter than a frame.
function rightPlace(on) {
  mouse.right = on;
  for (const a of ['place', 'rclick']) on ? input.press(a) : input.release(a);
}

// Mouse aiming over the game canvas, in game pixels.
export function bindMouse(canvas) {
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.active = true;
  };
  // the wheel click and side buttons do whatever Options > Controls gives them (the hookshot, at first)
  const extra = (e, on) => {
    const a = actionOf(mouseCode(e.button));
    if (on) canvas.setPointerCapture?.(e.pointerId);
    if (a === 'rplace') rightPlace(on);
    else if (a) on ? input.press(a) : input.release(a);
    return true;
  };
  const down = (e) => {
    if (mouseCode(e.button)) return extra(e, true);
    canvas.setPointerCapture?.(e.pointerId);
    mouse.down = true;
    input.press('click');
  };
  const up = (e) => {
    if (mouseCode(e.button)) return extra(e, false);
    mouse.down = false;
    input.release('click');
  };
  canvas.addEventListener('pointermove', (e) => {
    at(e);
    // a second button, pressed or let go while another is held (shooting and hooking), only shows up as a move
    if (e.pointerType !== 'touch' && e.button >= 0) (e.buttons & [1, 4, 2, 8, 16][e.button] ? down : up)(e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.button !== 1) e.preventDefault(); // (the wheel's own click is stopped below)
    if (e.button >= 3) canvas.setPointerCapture?.(e.pointerId);
    at(e);
    down(e);
  });
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => { up(e); for (const b of [1, 2, 3, 4]) { const a = actionOf(mouseCode(b)); if (a === 'rplace') rightPlace(false); else if (a) input.release(a); } });
  // no autoscroll (Windows) or paste (Linux) from a wheel click, and the side buttons don't go back a page
  for (const ev of ['mousedown', 'mouseup', 'auxclick']) canvas.addEventListener(ev, (e) => { if (e.button === 1 || e.button >= 3) e.preventDefault(); });
  canvas.addEventListener('pointerleave', () => { if (!mouse.down) mouse.active = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let wheelAt = 0;
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (performance.now() - wheelAt < 120 || !e.deltaY) return; // one switch per notch
    wheelAt = performance.now();
    const a = e.deltaY > 0 ? 'nextGun' : 'prevGun';
    input.press(a);
    input.release(a);
  }, { passive: false });
}

// Touch buttons: any element with data-key="action".
export function bindTouch(root) {
  for (const el of root.querySelectorAll('[data-key]')) {
    const a = el.dataset.key;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      input.press(a);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => input.release(a));
  }
}
