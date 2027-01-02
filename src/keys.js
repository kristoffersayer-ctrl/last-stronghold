// Which key does what (Kris: everyone picks their own controls). Three ready
// schemes, or your own on top of one; kept in this browser. Keys are physical
// ones (KeyboardEvent.code), so they sit in the same place on every keyboard.
// Enter, Esc and the arrows always work in menus, whatever you choose (src/input.js).
//
// Any text the game shows can say {talk} or {dig}: keyText() puts your key there.

// action: [Classic key, what it says under Options > Controls]. No words: for dev runs only.
const ACTIONS = {
  up: ['KeyW', 'Jump, climb up'], left: ['KeyA', 'Left'], right: ['KeyD', 'Right'], down: ['KeyS', 'Duck, climb down'],
  dodge: ['Space', 'Roll'],
  aimUp: ['ArrowUp', 'Shoot up'], aimLeft: ['ArrowLeft', 'Shoot left'], aimRight: ['ArrowRight', 'Shoot right'], aimDown: ['ArrowDown', 'Shoot down'],
  talk: ['KeyE', 'Use, talk, throw'], dig: ['KeyC', 'Dig'], reload: ['KeyR', 'Reload'], mode: ['KeyV', 'Semi or burst'], fmj: ['KeyX', 'Load FMJ round'], hook: ['MouseMiddle', 'Hookshot'], rplace: ['MouseRight', 'Place dirt by the pointer'],
  throw: ['KeyG', 'Throw grenade'], utilNext: ['KeyT', 'Switch grenade'], place: ['KeyB', 'Place dirt ahead'], far: ['KeyF', 'Place far (hold, then place)'],
  help: ['KeyH', 'Call a freed prisoner'], brew: ['KeyZ', 'Brew (at a cauldron)'],
  gun1: ['Digit1', 'Brew slot 1'], gun2: ['Digit2', 'Brew slot 2'], gun3: ['Digit3', 'Brew slot 3'], gun4: ['Digit4', 'Brew slot 4'],
  gun5: ['Digit5', 'Sidearm'], gun6: ['Digit6', 'SMG'], gun7: ['Digit7', 'Assault'], gun8: ['Digit8', 'Heavy'],
  mapview: ['KeyM', 'Map'], pause: ['KeyP', 'Pause'], mute: ['KeyN', 'Mute'],
  god: ['KeyI'], sandbox: ['KeyK'], devjump: ['KeyJ'],
};
// second keys, as long as nothing else uses them
// (Shift places far too, but Firefox always opens its menu on Shift + right click)
export const EXTRA = { ShiftLeft: 'far', ShiftRight: 'far', KeyQ: 'dig', Tab: 'mapview' };

export const ACTION_IDS = Object.keys(ACTIONS);
// A jump key of its own (Kris): 'leap' jumps and climbs, and then 'up' (W) still climbs
// and walks up but doesn't jump. Without one, 'up' does it all.
const LEAP = 'Jump, climb up';
export const LABELS = Object.fromEntries(ACTION_IDS.filter((a) => ACTIONS[a][1]).map((a) => [a, ACTIONS[a][1]]));
const classic = Object.fromEntries(ACTION_IDS.map((a) => [a, ACTIONS[a][0]]));
export const SCHEMES = {
  classic: { name: 'Classic', note: 'WASD moves, mouse or arrows shoot', keys: classic },
  space: { name: 'Space to jump', note: 'Space jumps and climbs, W only climbs, Q rolls', keys: { ...classic, leap: 'Space', dodge: 'KeyQ' } },
  // the arrows and WASD trade places, the rest sits on the right of the keyboard
  arrows: { name: 'Arrow keys', note: 'arrows move, mouse or WASD shoots', keys: { ...classic,
    up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', aimUp: 'KeyW', aimLeft: 'KeyA', aimRight: 'KeyD', aimDown: 'KeyS',
    talk: 'KeyL', dig: 'KeyK', reload: 'KeyJ', throw: 'KeyO', utilNext: 'KeyU', brew: 'KeyI', fmj: 'KeyY', god: 'KeyZ', sandbox: 'KeyX', devjump: 'KeyC' } },
  // the mouse in your left hand, your right hand on IJKL
  left: { name: 'Left-handed', note: 'IJKL moves, mouse in your left hand', keys: { ...classic,
    up: 'KeyI', left: 'KeyJ', right: 'KeyL', down: 'KeyK', talk: 'KeyU', dig: 'KeyM', reload: 'KeyY', throw: 'KeyH', utilNext: 'KeyR', far: 'KeyN', brew: 'KeyO', help: 'KeyG',
    gun1: 'Digit7', gun2: 'Digit8', gun3: 'Digit9', gun4: 'Digit0', gun5: 'Digit3', gun6: 'Digit4', gun7: 'Digit5', gun8: 'Digit6',
    mapview: 'KeyT', mute: 'KeyW', god: 'KeyZ', sandbox: 'KeyS', devjump: 'KeyD' } },
};

// Keys you can choose: no Enter, Esc, Tab, Ctrl, Alt or F-keys (menus and the browser need those).
// mouse buttons a control can use too (Kris: the hookshot can be changed): right click, the wheel click and the two side buttons
const WORDS = { MouseRight: 'Right click', MouseMiddle: 'Wheel click', MouseBack: 'Mouse back button', MouseForward: 'Mouse forward button', Space: 'Space', ArrowUp: 'Up', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowDown: 'Down', ShiftLeft: 'Shift', ShiftRight: 'Right shift', Comma: 'Comma', Period: 'Period', Slash: 'Slash', Backslash: 'Backslash', Semicolon: 'Semicolon', Quote: 'Quote', BracketLeft: 'Left bracket', BracketRight: 'Right bracket', Minus: 'Minus', Equal: 'Equals', Backquote: 'Backquote', IntlBackslash: 'Key by shift', NumpadAdd: 'Num plus', NumpadSubtract: 'Num minus', NumpadMultiply: 'Num times', NumpadDivide: 'Num divide', NumpadDecimal: 'Num point', Backspace: 'Backspace' };
export const usable = (code) => /^(Key[A-Z]|Digit\d|Numpad\d)$/.test(code) || Object.hasOwn(WORDS, code);
// the name a mouse button goes by in a key map (left click always shoots; right click places
// dirt until you give it something else, e.g. the hookshot, Kris 2027-01-02)
export const mouseCode = (button) => ({ 2: 'MouseRight', 1: 'MouseMiddle', 3: 'MouseBack', 4: 'MouseForward' })[button];

let scheme = 'classic', keys = classic, lookup = {};
const letters = {}; // what this keyboard prints on a key, where it isn't what the code says (AZERTY, QWERTZ)

function use(id, map) {
  scheme = id;
  keys = map;
  lookup = { ...EXTRA };
  for (const a of idsOf(keys)) lookup[keys[a]] = a;
}
const idsOf = (map) => (map.leap ? [...ACTION_IDS, 'leap'] : ACTION_IDS);
export const split = () => !!keys.leap; // does jumping have its own key?
export const labels = () => (split() ? { leap: LEAP, ...LABELS, up: 'Climb up (no jump)' } : LABELS);
// a key nothing uses, for the roll when Space becomes the jump key: near your moving hand
const spare = (map) => (map.up === 'KeyI' ? ['Semicolon', 'KeyQ'] : ['KeyQ', 'Semicolon']).concat('ShiftLeft', 'Backquote', 'Slash', 'Quote').find((c) => !idsOf(map).some((a) => map[a] === c));
// Space jumps and climbs; the old jump key keeps climbing.
function splitOff(map) {
  const next = { ...map, leap: 'Space' }, other = ACTION_IDS.find((a) => map[a] === 'Space');
  if (other) next[other] = spare(next);
  return [next, other];
}
// A whole, unmuddled set of keys?
export const valid = (map) => !!map && typeof map === 'object' && idsOf(map).every((a) => typeof map[a] === 'string' && usable(map[a])) && new Set(idsOf(map).map((a) => map[a])).size === idsOf(map).length;

function load() {
  use('classic', classic);
  try {
    const s = JSON.parse(localStorage.getItem('ls-keys'));
    // controls added since these keys were saved (the hookshot) get their usual key
    const saved = s?.scheme === 'custom' && s.keys && typeof s.keys === 'object' && { ...Object.fromEntries(ACTION_IDS.filter((a) => !(a in s.keys)).map((a) => [a, classic[a]])), ...s.keys };
    if (s && Object.hasOwn(SCHEMES, s.scheme)) use(s.scheme, SCHEMES[s.scheme].keys);
    else if (saved && valid(saved)) {
      let map = Object.fromEntries(idsOf(saved).map((a) => [a, saved[a]]));
      // Space was chosen for jumping before it could have W climb as well, so W became the roll
      if (!map.leap && map.up === 'Space' && map.dodge === 'KeyW') [map] = splitOff({ ...map, up: 'KeyW', dodge: 'Space' });
      use('custom', map);
    }
  } catch { /* storage blocked or garbled: Classic */ }
}
const save = () => { try { localStorage.setItem('ls-keys', JSON.stringify(scheme === 'custom' ? { scheme, keys } : { scheme })); } catch { /* lasts until reload */ } };
load();

export const schemeId = () => scheme;
export const actionOf = (code) => (Object.hasOwn(lookup, code) ? lookup[code] : undefined);
export const keyOf = (action) => keys[action];
export function setScheme(id) { if (Object.hasOwn(SCHEMES, id)) { use(id, SCHEMES[id].keys); save(); } }

// Gives an action a key. Whatever had that key gets the old one, so nothing is left without.
// Returns the action it traded with, if any. Giving Space the jump splits it from climbing
// (see LEAP); giving the jump back to the climbing key puts them together again.
export function bind(action, code) {
  if (!idsOf(keys).includes(action) || !usable(code) || keys[action] === code) return null;
  let other = idsOf(keys).find((a) => keys[a] === code), next = { ...keys, [action]: code };
  if (other) next[other] = keys[action];
  if (action === 'up' && code === 'Space' && !split()) [next, other] = splitOff(keys);
  else if (action === 'leap' && other === 'up') {
    next = { ...keys };
    delete next.leap;
    if (keys.leap === 'Space') next.dodge = 'Space';
    other = 'dodge';
  }
  use('custom', next);
  save();
  return other || null;
}

// ------------------------------------------------------------ their names

// The letter a key really types, so the hints match what's printed on it.
export function learn(code, key) { if (/^Key[A-Z]$/.test(code) && /^[a-z]$/i.test(key)) letters[code] = key.toUpperCase(); }
globalThis.navigator?.keyboard?.getLayoutMap?.().then((m) => m.forEach((key, code) => learn(code, key)), () => {});

const codeName = (c) => letters[c] || WORDS[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');
export const keyName = (action) => codeName(keys[action] || keys.up); // (no jump key of its own: the climbing key)
const row = (ids) => {
  const c = ids.map((a) => keys[a]), n = ids.map(keyName);
  if (c.every((k) => k.startsWith('Arrow'))) return 'arrows';
  if (c.every((k) => k.startsWith('Key'))) return n.join('');
  const order = c.map((k) => (k.startsWith('Digit') ? '1234567890'.indexOf(k[5]) : -9));
  return order[0] >= 0 && order.every((d, i) => d === order[0] + i) ? `${n[0]}-${n.at(-1)}` : n.join('/');
};
const GROUPS = { move: ['up', 'left', 'down', 'right'], aim: ['aimUp', 'aimLeft', 'aimDown', 'aimRight'], brews: ['gun1', 'gun2', 'gun3', 'gun4'], guns: ['gun5', 'gun6', 'gun7', 'gun8'] };

// Puts your keys in a text: {talk}, {dodge}, {jump}, {climb}..., or {move}, {aim}, {brews}, {guns} for four at once.
export function keyText(text) {
  const s = String(text);
  return s.includes('{') ? s.replace(/\{(\w+)\}/g, (all, a) => (Object.hasOwn(GROUPS, a) ? row(GROUPS[a]) : a === 'jump' ? keyName('leap') : a === 'climb' ? [...new Set([keyName('leap'), keyName('up')])].join(' or ') : Object.hasOwn(ACTIONS, a) ? keyName(a) : all)) : s;
}
