// Keyboard state with "just pressed" tracking, plus simple on-screen touch buttons.
const MAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', KeyE: 'up',
  ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump', KeyK: 'jump',
  KeyX: 'shoot', KeyJ: 'shoot',
  KeyC: 'dig', KeyQ: 'dig',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash',
  Enter: 'ok', Escape: 'back', KeyP: 'pause', KeyM: 'mute',
};

const held = new Set();
const pressed = new Set();

export const input = {
  down: (a) => held.has(a),
  hit: (a) => pressed.has(a),
  confirm: () => pressed.has('ok') || pressed.has('jump'),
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
  e.preventDefault();
  input.press(a);
});
addEventListener('keyup', (e) => {
  const a = MAP[e.code];
  if (a) input.release(a);
});
addEventListener('blur', () => held.clear());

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
