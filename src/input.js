// Keyboard and mouse state with "just pressed" tracking, plus on-screen touch buttons.
// WASD moves (W jumps), Space dodges, the arrow keys aim and shoot, and the mouse aims (hold the button to shoot).
// 1-4 use Arcana slots, 5-8 or the mouse wheel switch gun slots (pistol, SMG, assault, heavy), Z brews, R reloads, V toggles semi/burst.
const MAP = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  ArrowLeft: 'aimLeft', ArrowRight: 'aimRight', ArrowUp: 'aimUp', ArrowDown: 'aimDown',
  KeyE: 'talk',
  Space: 'dodge', ShiftLeft: 'far', ShiftRight: 'far', KeyF: 'far', // F too: Firefox always opens its menu on Shift + right click
  KeyC: 'dig', KeyQ: 'dig',
  KeyR: 'reload', KeyV: 'mode', KeyB: 'place', KeyX: 'fmj', KeyI: 'god', KeyG: 'throw', KeyT: 'utilNext',
  Digit1: 'gun1', Digit2: 'gun2', Digit3: 'gun3', Digit4: 'gun4', Digit5: 'gun5', Digit6: 'gun6', Digit7: 'gun7', Digit8: 'gun8',
  Enter: 'ok', Escape: 'back', KeyP: 'pause', KeyN: 'mute', KeyM: 'mapview', Tab: 'mapview', KeyK: 'sandbox', KeyJ: 'devjump', KeyZ: 'brew', KeyH: 'help',
};

const held = new Set();
const pressed = new Set();

export const mouse = { x: 0, y: 0, down: false, active: false, right: false };

export const input = {
  muted: false, // co-op: the world keeps running while you're in a menu, without your keys
  down: (a) => !input.muted && held.has(a),
  hit: (a) => !input.muted && pressed.has(a),
  confirm: () => pressed.has('ok') || pressed.has('jump') || pressed.has('dodge') || pressed.has('talk') || pressed.has('click'),
  // menu navigation accepts WASD or arrows
  navLeft: () => pressed.has('left') || pressed.has('aimLeft'),
  navRight: () => pressed.has('right') || pressed.has('aimRight'),
  navUp: () => pressed.has('up') || pressed.has('aimUp'),
  navDown: () => pressed.has('down') || pressed.has('aimDown'),
  endFrame: () => pressed.clear(),
  press(a) {
    if (!held.has(a)) pressed.add(a);
    held.add(a);
  },
  release: (a) => held.delete(a),
};

addEventListener('keydown', (e) => {
  const a = MAP[e.code];
  if (!a) return;
  if (e.target.type === 'range' && e.code.startsWith('Arrow')) return; // moving a volume slider
  // Leave browser shortcuts alone (Ctrl+Shift+R, Ctrl+R, Ctrl+W, Alt+Left...).
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  input.press(a);
});
addEventListener('keyup', (e) => {
  const a = MAP[e.code];
  if (a) input.release(a);
});
addEventListener('blur', () => {
  held.clear();
  mouse.down = false;
  mouse.right = false;
});

// Mouse aiming over the game canvas, in game pixels.
export function bindMouse(canvas) {
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.active = true;
  };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    at(e);
    if (e.button === 2) {
      // right click (held) places dirt next to you, toward the pointer
      mouse.right = true;
      input.press('place');
      input.press('rclick'); // a right click, even one shorter than a frame
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }
    canvas.setPointerCapture?.(e.pointerId);
    mouse.down = true;
    input.press('click');
  });
  const up = (e) => {
    if (e.button === 2) {
      mouse.right = false;
      input.release('place');
      input.release('rclick');
      return;
    }
    mouse.down = false;
    input.release('click');
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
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
