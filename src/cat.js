// Babylon the cat (Kris): a real meow now and then, every 2 to 10 minutes of
// play, and when you skip a page of the opening or pick an animal. One small recording holds them all; each play picks another one.
// It has its own volume slider and follows the sound switch.
import { audio, isMuted, volume } from './sfx.js';
import { loadSong } from './music.js';

const MEOWS = [[0, 1.1], [1.35, 1.35], [2.95, 1.05], [4.25, 0.75], [5.25, 1.3]]; // where each starts and how long it lasts, in seconds
const GAP = [2 * 60, 10 * 60];
const wait = () => GAP[0] + Math.random() * (GAP[1] - GAP[0]);
export const cat = { left: wait(), last: -1, heard: 0 };
let file = null, buffer = null, playing = null, turn = 0, failed = false;

export function updateCat(dt) {
  if ((cat.left -= dt) > 0) return;
  cat.left = wait();
  meow();
}

// The sound is unpacked once and kept (it is short), so a meow answers a key at once.
const fetchFile = () => (file ??= loadSong('cat', './audio/cat.mp3'));
export const readyCat = () => { fetchFile().catch(() => {}); };

// A new meow cuts off the one before, so quick key presses don't pile up.
export async function meow() {
  if (failed || isMuted() || !volume('cat')) return;
  const mine = ++turn;
  try {
    const { ac, cat: out } = audio();
    buffer ??= await ac.decodeAudioData((await fetchFile()).slice(0));
    if (mine !== turn) return; // another one was asked for while this one loaded
    if (playing) { playing.gain.setTargetAtTime(0, ac.currentTime, 0.015); playing.src.stop(ac.currentTime + 0.1); }
    let i = Math.floor(Math.random() * (MEOWS.length - (cat.last >= 0 ? 1 : 0)));
    if (cat.last >= 0 && i >= cat.last) i++; // not the same one twice in a row
    cat.last = i;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buffer;
    src.connect(g).connect(out);
    src.start(0, ...MEOWS[i]);
    const now = playing = { src, gain: g.gain };
    src.onended = () => { if (playing === now) playing = null; };
    cat.heard++;
  } catch (err) {
    console.warn('The cat could not be heard:', err);
    failed = true;
  }
}
