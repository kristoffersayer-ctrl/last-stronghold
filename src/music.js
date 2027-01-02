// Background music, written as notes and played by the browser's synth. The
// one recorded song (the main theme and the open worlds, by Pale Child) is at the bottom.
// Each tune is a list of sections; a section has one chord per bar and a
// melody. Melody bars hold one token per eighth note: a note name starts it,
// '-' holds the last one, '.' is silence.
import { audio, isMuted } from './sfx.js';

const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
export const midi = (n) => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return 12 * (+m[2] + 1) + SEMI[m[1]]; };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const chordNotes = (c) => {
  const m = /^([A-G][#b]?)(m|dim|7|m7)?$/.exec(c), r = SEMI[m[1]], k = m[2] || '';
  return [r, r + (k[0] === 'm' ? 3 : k === 'dim' ? 3 : 4), r + (k === 'dim' ? 6 : 7)];
};

// wave/vol: the lead's sound. bass and back: patterns below. Drum strings
// have one character per sixteenth (k kick, s snare, h hat, . nothing).
export const TUNES = {
  meadow: {
    name: 'Morning in the Meadow', bpm: 116, beats: 4, lead: ['triangle', 0.13], bass: 'bounce', back: 'pluck', drums: ['k..hs..hk.khs..h'],
    parts: [
      { chords: 'C G Am F C G F G', tune: 'G4 E4 G4 C5 - B4 A4 G4 | D5 - B4 G4 - A4 B4 . | C5 - A4 E4 - A4 C5 B4 | A4 - - F4 G4 A4 . . | G4 E4 G4 C5 - D5 E5 - | D5 - B4 G4 - B4 D5 . | C5 A4 F4 A4 - C5 A4 - | G4 - A4 - B4 - D5 -' },
      { chords: 'F G Em Am F G C C', tune: 'A4 - C5 - F5 - E5 D5 | D5 - B4 - G4 - . . | G4 - B4 - E5 - D5 B4 | C5 - - A4 - . E5 D5 | C5 - A4 - F4 A4 C5 - | B4 - D5 - G5 - F5 D5 | E5 - C5 - G4 - E4 G4 | C5 - - - - . . .' },
    ],
  },
  market: {
    name: 'Market Day', bpm: 138, beats: 4, lead: ['square', 0.05], bass: 'oompah', back: 'offbeat', drums: ['k.h.s.h.k.h.s.hh'],
    parts: [
      { chords: 'Dm C Dm A Dm C A7 Dm', tune: 'D5 - A4 D5 F5 E5 D5 - | E5 - C5 G4 C5 - E5 - | F5 E5 D5 E5 F5 G5 A5 - | E5 - C#5 - A4 - . . | D5 - A4 D5 F5 E5 D5 - | E5 - C5 G4 C5 D5 E5 - | C#5 E5 G5 E5 C#5 - A4 - | D5 - D5 . D5 - . .' },
      { chords: 'F C Gm Dm Bb F A7 A7', tune: 'A5 - F5 - C5 F5 A5 - | G5 - E5 - C5 - . . | Bb5 - G5 - D5 G5 Bb5 - | A5 - F5 - D5 - . . | D5 F5 Bb5 - A5 G5 F5 - | C5 F5 A5 - G5 F5 C5 - | C#5 - E5 - G5 - E5 - | A5 - G5 - E5 - C#5 -' },
    ],
  },
  courtyard: {
    name: 'Lanterns in the Courtyard', bpm: 100, beats: 3, lead: ['triangle', 0.12], bass: 'slow', back: 'harp', drums: ['k...h.h...h.'],
    parts: [
      { chords: 'Am F C G Am F Dm E', tune: 'E5 - - - C5 - | A4 - - - . . | G4 - C5 - E5 - | D5 - E5 D5 B4 - | C5 - B4 - A4 - | F4 - A4 - C5 - | D5 - - C5 A4 - | B4 - - - - .' },
      { chords: 'F G Em Am Dm Am E Am', tune: 'A4 - C5 - F5 - | D5 - E5 D5 B4 - | G4 - B4 - E5 - | C5 - - - A4 - | F5 - E5 - D5 - | C5 - A4 - E4 - | G#4 - B4 - E5 - | A4 - - - - .' },
    ],
  },
  castle: {
    name: 'The Castle Walls', bpm: 104, beats: 4, lead: ['sawtooth', 0.045], bass: 'march', back: 'stab', drums: ['k.ssk.s.k.sskss.', 'k.ssk.s.k.s.ssss'],
    parts: [
      { chords: 'Dm Dm Bb C Dm Gm A Dm', tune: 'D4 - - A4 - - G4 A4 | F4 - - E4 D4 - . . | F4 - - Bb4 - - A4 G4 | G4 - - E4 C4 - . . | D4 - - A4 - - C5 D5 | Bb4 - - A4 G4 - Bb4 - | A4 - C#5 - E5 - C#5 - | D5 - - - - . . .' },
      { chords: 'F C Gm Dm Bb F E7 A', tune: 'C5 - A4 - F4 - A4 C5 | E4 - G4 - C5 - . . | D5 - Bb4 - G4 - Bb4 D5 | F4 - A4 - D5 - . . | D5 - - C5 Bb4 - A4 - | C5 - - A4 F4 - . . | G#4 - B4 - D5 - B4 - | C#5 - - - A4 - . .' },
    ],
  },
  dungeon: {
    name: 'Under the Keep', bpm: 76, beats: 4, lead: ['sine', 0.12], bass: 'drone', back: 'drip', drums: ['k.......h...k...', '........h.......'],
    parts: [
      { chords: 'Cm Cm Ab G Cm Fm G Cm', tune: 'G4 - - - Eb4 - - - | D4 - - C4 - - . . | Eb4 - - - C5 - - - | B4 - - - - - . . | C5 - - G4 - - Eb4 - | F4 - - - Ab4 - - - | G4 - F4 - D4 - B3 - | C4 - - - - - . .' },
      { chords: 'Ab Eb Fm Cm Ab Fm G G', tune: '. . C5 - Eb5 - - - | D5 - Bb4 - G4 - - - | . . Ab4 - C5 - - - | G4 - Eb4 - C4 - - - | . . Ab4 - Eb5 - C5 - | C5 - Ab4 - F4 - - - | G4 - - - B4 - - - | D5 - - - - - . .' },
    ],
  },
  boss: {
    name: 'Out of My Way', bpm: 156, beats: 4, lead: ['square', 0.05], bass: 'drive', back: 'stab', drums: ['k.h.s.hkk.h.s.h.', 'k.h.s.hkk.h.s.ss'],
    parts: [
      { chords: 'Em Em C D Em Em C B', tune: 'E5 - . E5 G5 - F#5 E5 | B4 - . B4 D5 - B4 - | C5 - . C5 E5 - G5 - | F#5 - D5 - A4 - . . | E5 - . E5 G5 - A5 G5 | B5 - G5 - E5 - . . | C5 E5 G5 E5 C5 - E5 - | D#5 - F#5 - B5 - - .' },
      { chords: 'Am Em Am B C D B B', tune: 'A5 - E5 - C5 E5 A5 - | G5 - E5 - B4 - . . | A5 - C5 E5 A5 - G5 - | F#5 - D#5 - B4 - . . | G5 - E5 - C5 E5 G5 - | A5 - F#5 - D5 F#5 A5 - | B5 - A5 - F#5 - D#5 - | F#5 - D#5 - B4 - - .' },
    ],
  },
  king: {
    name: 'The Last King', bpm: 148, beats: 4, lead: ['sawtooth', 0.045], bass: 'drive', back: 'stab', drums: ['k.h.s.h.k.kks.h.', 'k.h.s.h.k.kkssss'],
    // the Castle tune at full gallop, then the Meadow tune turned dark
    parts: [
      { chords: 'Dm Dm Bb C Dm Gm A Dm', tune: 'D5 - - A5 - - G5 A5 | F5 - - E5 D5 - . . | F5 - - Bb5 - - A5 G5 | G5 - - E5 C5 - . . | D5 - - A5 - - G5 F5 | D5 - - Bb4 G4 - Bb4 D5 | C#5 - E5 - A5 - E5 - | D5 - - - - . . .' },
      { chords: 'Dm Am Bb Gm Dm Am Gm A', tune: 'A4 F4 A4 D5 - C5 Bb4 A4 | E5 - C5 A4 - Bb4 C5 . | D5 - Bb4 F4 - Bb4 D5 C5 | Bb4 - - G4 A4 Bb4 . . | A4 F4 A4 D5 - E5 F5 - | E5 - C5 A4 - C5 E5 . | D5 Bb4 G4 Bb4 - D5 Bb4 - | A4 - C#5 - E5 - G5 -' },
    ],
  },
};

const near = (pc, low) => low + ((((pc - low) % 12) + 12) % 12); // the note of that name just above `low`

// One sixteenth-note step of a tune as [wave, midi, seconds, volume, delay] or
// ['k' | 's' | 'h', volume] entries. calm (the open worlds): no drums, softer.
const cache = new Map();
function bars(t) {
  if (!cache.has(t)) cache.set(t, t.parts.flatMap((p) => { const ch = p.chords.split(' '), tu = p.tune.split(' | '); return ch.map((c, i) => ({ chord: chordNotes(c), tune: tu[i].split(' ') })); }));
  return cache.get(t);
}
export const songSteps = (t) => bars(t).length * t.beats * 4;
export function stepNotes(t, step, calm = false) {
  const out = [], per = t.beats * 4, all = bars(t), bi = Math.floor(step / per) % all.length, s = step % per, six = 15 / t.bpm;
  const { chord, tune } = all[bi];
  // lead
  if (s % 2 === 0) {
    const i = s / 2, tok = tune[i];
    if (tok !== '-' && tok !== '.') {
      let n = 1;
      while (tune[i + n] === '-') n++;
      out.push([t.lead[0], midi(tok), n * 2 * six * 0.95, t.lead[1] * (calm ? 0.8 : 1)]);
    }
  }
  // bass
  const root = near(chord[0], 36), fifth = near(chord[2], 36), B = (m, len, v) => out.push(['triangle', m, len * six * 0.9, v]);
  if (t.bass === 'bounce') { if (s === 0) B(root, 3, 0.17); if (s === 6) B(root, 2, 0.12); if (s === 8) B(fifth, 3, 0.16); if (s === 14) B(fifth, 2, 0.11); }
  else if (t.bass === 'oompah') { if (s % 8 === 0) B(s ? fifth : root, 3, 0.18); }
  else if (t.bass === 'slow') { if (s === 0) B(root, per - 2, 0.15); }
  else if (t.bass === 'march') { if (s % 4 === 0) B(s === 12 ? fifth : root, 3, 0.18); }
  else if (t.bass === 'drone') { if (s === 0) B(root, per, 0.16); if (s === 10) B(fifth, 5, 0.07); }
  else if (s % 2 === 0) B(s === 14 ? root + 12 : root, 1.6, 0.16); // drive
  // backing chords
  const C = (i, low, len, v, wave = 'triangle') => out.push([wave, near(chord[i % 3], low) + 12 * Math.floor(i / 3), len * six, v]);
  if (t.back === 'pluck') { if (s % 4 === 2) C([0, 1, 2, 1][(s - 2) / 4], 60, 1.6, 0.05); }
  else if (t.back === 'offbeat') { if (s % 4 === 2) for (const i of [0, 1, 2]) C(i, 57, 1, 0.032); }
  else if (t.back === 'harp') { if (s % 2 === 0) C([0, 1, 2, 3, 2, 1][s / 2], 57, 4, 0.045); }
  else if (t.back === 'drip') { if (s === 4 || s === 11) C(s === 4 ? 2 : 4, 72, 3, 0.035, 'sine'); }
  else if (s === 0 || s === 6 || s === 12) for (const i of [0, 1, 2]) C(i, 55, 1.4, 0.016, 'sawtooth'); // stab
  if (!calm) { const d = t.drums[bi % t.drums.length][s]; if (d && d !== '.') out.push([d, d === 'k' ? 0.3 : d === 's' ? 0.085 : 0.035]); }
  return out;
}

let drumBuf = null;
export function playStep(c, dest, notes, t) {
  for (const n of notes) {
    const g = c.createGain();
    g.connect(dest);
    if (n[0].length === 1) {
      // drums: a falling thump, a burst of noise, a tick
      const [d, v] = n, len = d === 'k' ? 0.12 : d === 's' ? 0.11 : 0.035;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      if (d === 'k') {
        const o = c.createOscillator();
        o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + len);
        o.connect(g); o.start(t); o.stop(t + len);
      } else {
        if (!drumBuf || drumBuf.sampleRate !== c.sampleRate) {
          drumBuf = c.createBuffer(1, c.sampleRate >> 2, c.sampleRate);
          const a = drumBuf.getChannelData(0);
          for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
        }
        const b = c.createBufferSource(), f = c.createBiquadFilter();
        b.buffer = drumBuf; f.type = 'highpass'; f.frequency.value = d === 's' ? 1400 : 6500;
        b.connect(f).connect(g); b.start(t); b.stop(t + len);
      }
      continue;
    }
    const [wave, m, len, v] = n, o = c.createOscillator(), end = t + Math.max(0.05, len);
    o.type = wave;
    o.frequency.value = hz(m);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.setTargetAtTime(v * 0.55, t + 0.02, 0.12);
    g.gain.setTargetAtTime(0.0001, end - 0.03, 0.02);
    if (wave === 'square' || wave === 'sawtooth') { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; o.connect(f).connect(g); } else o.connect(g);
    o.start(t);
    o.stop(end + 0.08);
  }
}

// ---- the player: queues notes a little ahead of time on the audio clock.
let cur = null, gain = null, step = 0, next = 0, timer = 0, on = true;
try { on = localStorage.getItem('ls-music') !== 'off'; } catch { /* storage blocked */ }
const VOL = 0.22;

function tick() {
  if (!cur) return;
  const quiet = isMuted() || !on || document.hidden;
  if (cur.song) return quiet ? pauseSong() : playSong(cur.id);
  const { ac } = audio();
  if (ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + 0.05; // just started, or the tab was asleep
  const t = TUNES[cur.id];
  while (next < ac.currentTime + 0.25) {
    if (!quiet) playStep(ac, gain, stepNotes(t, step, cur.calm), next);
    step++;
    next += 15 / t.bpm;
  }
}

// Ask for a tune (or null for silence). Asking for the one that's playing
// keeps it going, so it's fine to call every frame.
export function music(id, calm = false) {
  if (!id) return stop();
  if (SONGS[id]?.failed) id = calm; // (a recorded song names the tune to play if its file is missing)
  if (cur && cur.id === id) { cur.calm = calm; return; }
  // browsers only allow sound after a click or key press
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    stop();
    const { ac, tunes } = audio();
    gain = ac.createGain();
    gain.gain.value = VOL;
    gain.connect(tunes);
    cur = { id, calm: !!calm, song: !!SONGS[id] };
    step = 0;
    next = 0;
    timer = setInterval(tick, 60);
  } catch { /* audio is optional */ }
}

function stop() {
  if (!cur) return;
  clearInterval(timer);
  if (cur.song) { pauseSong(); cur = null; return; }
  try { const { ac } = audio(); gain.gain.setTargetAtTime(0, ac.currentTime, 0.12); const g = gain; setTimeout(() => g.disconnect(), 800); } catch { /* fine */ }
  cur = null;
}

export const musicOn = () => on;
export const nowPlaying = () => cur?.id || null;
export function toggleMusic() {
  on = !on;
  try { localStorage.setItem('ls-music', on ? 'on' : 'off'); } catch { /* lasts until reload */ }
  return on;
}

// ---- recorded songs: fetched the first time they're needed, looped without a
// gap, and picked up where they left off. Only the small MP3 stays in memory
// between visits; the decoded sound is let go when the song stops.
const SONGS = { village: { url: './audio/village.mp3', vol: 0.33, at: 0 } };
let playing = null; // { song, src, gain, from, len }
// The MP3's bytes: from inside the offline file, from the file itself, or, where
// a page may load scripts but not fetch sound files, from a script holding it.
export async function loadSong(id, url) {
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
  const packed = globalThis.LS_SONGS?.[id];
  if (packed) return bytes(packed);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} for ${url}`);
    const file = await r.arrayBuffer();
    const b = new Uint8Array(file, 0, 3); // an MP3, not an error page
    if (!(b[0] === 0xff || (b[0] === 73 && b[1] === 68 && b[2] === 51))) throw new Error(`${url} is not an MP3`);
    return file;
  } catch (err) {
    console.warn('Trying the packed song:', err);
    return bytes((await import(new URL(url.replace('.mp3', '.js'), document.baseURI).href)).default);
  }
}
function playSong(id) {
  const s = SONGS[id];
  if (playing || s.busy || s.failed) return;
  s.busy = true;
  (async () => {
    try {
      const { ac, tunes } = audio();
      s.file ??= await loadSong(id, s.url);
      const buffer = await ac.decodeAudioData(s.file.slice(0));
      if (cur?.id !== id) return; // you went through a door while it loaded
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = buffer;
      src.loop = true;
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.linearRampToValueAtTime(s.vol, ac.currentTime + 0.4);
      src.connect(g).connect(tunes);
      src.start(0, s.at);
      playing = { s, src, g, from: ac.currentTime - s.at, len: buffer.duration };
    } catch (err) {
      console.warn('The song could not be played:', err);
      s.failed = true; // the phase's own tune plays instead
      if (cur?.id === id) { clearInterval(timer); cur = null; }
    } finally {
      s.busy = false;
    }
  })();
}
function pauseSong() {
  if (!playing) return;
  const { s, src, g, from, len } = playing, { ac } = audio();
  s.at = (ac.currentTime - from) % len;
  g.gain.cancelScheduledValues(ac.currentTime);
  g.gain.setTargetAtTime(0, ac.currentTime, 0.12);
  src.stop(ac.currentTime + 0.8);
  playing = null;
}
