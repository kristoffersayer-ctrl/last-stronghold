// Best times and the daily dungeon, kept in this browser only.
import { ANIMALS } from './animals.js';

const KEY = 'ls-best';
let mem = null;
export function best() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mem = {}; }
  mem.levels ??= {};
  mem.daily ??= {};
  return mem;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* storage blocked: kept until reload */ }
}

// Record a time. Returns { first, beat, old }: beat means it's the new best.
export function record(kind, id, t, animal) {
  const box = kind === 'run' ? (best().run ??= {}) : best()[kind], was = box[id], beat = !was || t < was.t;
  if (beat) {
    box[id] = { t, a: ANIMALS[animal].id };
    // only the last two weeks of dailies are worth keeping
    if (kind === 'daily') for (const d of Object.keys(box).sort().slice(0, -14)) delete box[d];
    save();
  }
  return { first: !was, beat, old: was?.t };
}

// Today where the player is, as YYYY-MM-DD.
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// The day's dungeon: same maze, humans and locks for everyone on that date.
// The look changes daily and it stays at a level a fresh animal can handle.
export function daily(date = today()) {
  let h = 0x811c9dc5;
  for (const c of 'daily' + date) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return { date, seed: h, phase: 1 + (h % 5), level: 2 + ((h >>> 8) % 3) };
}
export const dayName = (date) => { const [, m, d] = date.split('-'); return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${+d}`; };
