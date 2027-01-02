// Babylon the cat (Kris): a real meow now and then, every 2 to 10 minutes of
// play. One small recording holds them all; each play picks another one.
// It follows the Game sounds volume and the sound switch.
import { audio, isMuted } from './sfx.js';
import { loadSong } from './music.js';

const MEOWS = [[0, 1.1], [1.35, 1.35], [2.95, 1.05], [4.25, 0.75], [5.25, 1.3]]; // where each starts and how long it lasts, in seconds
const GAP = [2 * 60, 10 * 60];
const wait = () => GAP[0] + Math.random() * (GAP[1] - GAP[0]);
export const cat = { left: wait(), last: -1, heard: 0 };
let file = null, failed = false;

export function updateCat(dt) {
  if ((cat.left -= dt) > 0) return;
  cat.left = wait();
  if (!isMuted()) meow();
}

export async function meow() {
  if (failed) return;
  try {
    const { ac, out } = audio();
    file ??= await loadSong('cat', './audio/cat.mp3');
    const buffer = await ac.decodeAudioData(file.slice(0));
    let i = Math.floor(Math.random() * (MEOWS.length - 1));
    if (i >= cat.last) i++; // not the same one twice in a row
    cat.last = i % MEOWS.length;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buffer;
    g.gain.value = 0.5;
    src.connect(g).connect(out);
    src.start(0, ...MEOWS[cat.last]);
    cat.heard++;
  } catch (err) {
    console.warn('The cat could not be heard:', err);
    failed = true;
  }
}
