// Sound effects made in code (no audio files). Each sound is a few layers:
//   noise: ['n', filter, from Hz, to Hz, seconds, volume, delay, sharpness]
//   tone:  ['sine' | 'square' | 'triangle' | 'sawtooth', from Hz, to Hz, seconds, volume, delay]
// A gunshot is a sharp crack, a noisy body, a low thump and a fading tail.
let ac = null, out = null, noiseBuf = null;
let muted = false;

const beep = (...a) => [a];
export const SOUNDS = {
  hit: beep('sawtooth', 220, 90, 0.08, 0.04),
  hurt: beep('sawtooth', 200, 50, 0.25, 0.06),
  pickup: beep('triangle', 660, 1320, 0.1, 0.06),
  rare: beep('triangle', 520, 1560, 0.3, 0.07),
  open: beep('square', 220, 880, 0.2, 0.03),
  door: beep('triangle', 330, 990, 0.5, 0.07),
  select: beep('square', 600, 600, 0.04, 0.03),
  drum: beep('square', 300, 200, 0.06, 0.02),
  toss: beep('square', 300, 620, 0.09, 0.03),

  // ---- your guns, one sound each
  // revolver: a big round boom that rings off the walls
  revolver: [['n', 'highpass', 2500, 1800, 0.03, 0.3], ['n', 'lowpass', 3200, 260, 0.2, 0.42], ['sine', 170, 42, 0.17, 0.42], ['n', 'lowpass', 900, 160, 0.5, 0.09, 0.05], ['n', 'bandpass', 2600, 2600, 0.02, 0.07, 0.2, 6]],
  // 9mm: short and snappy
  nine: [['n', 'highpass', 3500, 2600, 0.02, 0.26], ['n', 'lowpass', 4800, 600, 0.085, 0.34], ['sine', 230, 75, 0.07, 0.3], ['n', 'bandpass', 4200, 4200, 0.014, 0.06, 0.06, 7]],
  // .45: the same snap, lower and heavier
  fortyfive: [['n', 'highpass', 2800, 2000, 0.022, 0.24], ['n', 'lowpass', 3000, 340, 0.13, 0.4], ['sine', 170, 52, 0.12, 0.4], ['n', 'bandpass', 3200, 3200, 0.016, 0.06, 0.08, 7]],
  // pump shotgun: wide blast, then the pump going chk-chk
  pump: [['n', 'highpass', 1800, 1200, 0.035, 0.26], ['n', 'lowpass', 2600, 200, 0.26, 0.5], ['sine', 130, 36, 0.22, 0.45], ['n', 'lowpass', 700, 130, 0.45, 0.1, 0.06], ['n', 'bandpass', 1700, 1300, 0.05, 0.14, 0.34, 3], ['n', 'bandpass', 2300, 2700, 0.05, 0.14, 0.47, 3]],
  // double-barrel: two barrels a hair apart, the deepest blast
  double: [['n', 'highpass', 1700, 1000, 0.035, 0.24], ['n', 'lowpass', 2200, 170, 0.28, 0.48], ['sine', 115, 32, 0.26, 0.48], ['n', 'lowpass', 2400, 190, 0.2, 0.26, 0.028], ['n', 'lowpass', 600, 110, 0.55, 0.1, 0.08]],
  // Tommy Gun: chunky, woody thuds
  tommy: [['n', 'bandpass', 1500, 700, 0.06, 0.4, 0, 0.9], ['n', 'highpass', 2600, 2200, 0.012, 0.16], ['sine', 190, 70, 0.06, 0.34]],
  // MPK: tight, dry and quick
  mpk: [['n', 'bandpass', 3000, 1700, 0.045, 0.42, 0, 1], ['n', 'highpass', 4500, 4000, 0.012, 0.18], ['sine', 260, 110, 0.04, 0.24]],
  // hunting rifle: a whip crack, a long echo across the fields, then the bolt
  hunting: [['n', 'highpass', 4200, 2200, 0.05, 0.36], ['n', 'lowpass', 5200, 320, 0.17, 0.42], ['sine', 200, 44, 0.16, 0.4], ['n', 'bandpass', 900, 380, 0.75, 0.13, 0.09, 0.8], ['n', 'bandpass', 2500, 2100, 0.035, 0.1, 0.42, 4], ['n', 'bandpass', 3000, 3400, 0.03, 0.1, 0.55, 4]],
  // AR semi/burst: crisp with a metallic ring
  arburst: [['n', 'highpass', 3600, 2600, 0.028, 0.32], ['n', 'lowpass', 4400, 480, 0.11, 0.38], ['sine', 210, 62, 0.09, 0.34], ['triangle', 1900, 1500, 0.05, 0.025, 0.01], ['n', 'lowpass', 900, 260, 0.22, 0.06, 0.05]],
  // AR full-auto: shorter and punchier so it doesn't smear together
  arauto: [['n', 'highpass', 3200, 2400, 0.02, 0.27], ['n', 'lowpass', 3600, 560, 0.075, 0.38], ['sine', 185, 68, 0.07, 0.34]],
  // rockets: thump out of the tube, then a whoosh away from you
  rockets: [['sine', 120, 40, 0.18, 0.45], ['n', 'lowpass', 1100, 300, 0.16, 0.34], ['n', 'bandpass', 500, 2400, 0.6, 0.24, 0.05, 0.9], ['n', 'highpass', 3000, 5000, 0.45, 0.04, 0.1]],
  // machine gun: the heavy one, all chest
  mg: [['n', 'lowpass', 2400, 320, 0.075, 0.46], ['n', 'highpass', 2400, 1900, 0.014, 0.18], ['sine', 145, 48, 0.072, 0.46]],

  // ---- the humans' guns: the same idea, further away
  foePistol: [['n', 'lowpass', 2200, 420, 0.08, 0.13], ['sine', 190, 75, 0.07, 0.11]],
  foeRifle: [['n', 'lowpass', 2800, 380, 0.11, 0.14], ['sine', 170, 60, 0.09, 0.12], ['n', 'bandpass', 700, 350, 0.25, 0.03, 0.05, 0.8]],
  foeShotgun: [['n', 'lowpass', 1700, 200, 0.2, 0.2], ['sine', 120, 40, 0.17, 0.17]],
  foeLauncher: [['sine', 130, 48, 0.16, 0.2], ['n', 'bandpass', 500, 1300, 0.28, 0.08, 0.03, 0.9]],
  boom: [['n', 'lowpass', 1600, 70, 0.55, 0.42], ['sine', 95, 26, 0.45, 0.42], ['n', 'lowpass', 500, 90, 0.8, 0.1, 0.1]],
  rev: [['sawtooth', 55, 120, 0.5, 0.06], ['n', 'lowpass', 300, 700, 0.5, 0.1]],
  // a fresh magazine: click, clack
  reload: [['n', 'bandpass', 1900, 1900, 0.03, 0.16, 0, 4], ['n', 'bandpass', 2900, 2400, 0.04, 0.2, 0.11, 4], ['sine', 320, 180, 0.04, 0.06, 0.11]],
  empty: [['n', 'bandpass', 3300, 3300, 0.016, 0.16, 0, 6]],

  // ---- jump choices
  jumpA: [['sine', 240, 520, 0.11, 0.11], ['n', 'bandpass', 700, 1500, 0.08, 0.03, 0, 1]], // Hop
  jumpB: [['triangle', 190, 420, 0.07, 0.11], ['triangle', 420, 330, 0.05, 0.08, 0.07], ['triangle', 330, 560, 0.07, 0.07, 0.12]], // Spring
  jumpC: [['n', 'bandpass', 500, 2200, 0.13, 0.13, 0, 1.1], ['sine', 130, 75, 0.05, 0.14]], // Push-off
  jumpD: [['square', 262, 262, 0.035, 0.03], ['square', 392, 392, 0.035, 0.03, 0.035], ['square', 523, 523, 0.06, 0.03, 0.07]], // Arcade
  // ---- roll choices
  rollA: [['sine', 150, 80, 0.07, 0.17], ['n', 'lowpass', 900, 300, 0.07, 0.11], ['sine', 130, 70, 0.07, 0.13, 0.11], ['n', 'lowpass', 800, 260, 0.07, 0.08, 0.11], ['sine', 110, 60, 0.08, 0.1, 0.22]], // Tumble
  rollB: [['n', 'bandpass', 700, 2600, 0.13, 0.15, 0, 1.4], ['n', 'bandpass', 2600, 600, 0.17, 0.12, 0.11, 1.4]], // Swish
  rollC: [0, 1, 2, 3, 4].map((i) => ['n', 'bandpass', 1500 - i * 130, 1000 - i * 90, 0.05, 0.13 - i * 0.018, i * 0.055, 1.6]), // Ruffle
  rollD: [['square', 620, 180, 0.11, 0.028], ['square', 180, 500, 0.13, 0.028, 0.11]], // Arcade
};
// Which of the choices the game uses.
export const PICK = { jump: 'jumpA', roll: 'rollA' };

// How loud each sound plays in the game. Shots stay well under full volume so
// they don't drown out everything else.
const YOURS = 0.35, THEIRS = 0.55;
const LEVEL = { boom: 0.42, rev: 1.5, reload: 1.5, empty: 3, rollB: 2, rollC: 3 };
export const levelOf = (name) => LEVEL[name] ?? (/^foe/.test(name) ? THEIRS : GUN_SOUNDS.includes(name) ? YOURS : 1);
export const GUN_SOUNDS = ['revolver', 'nine', 'fortyfive', 'pump', 'double', 'tommy', 'mpk', 'hunting', 'arburst', 'arauto', 'rockets', 'mg'];

// The shared audio output: everything goes through one gentle limiter so a
// machine gun, a boss and the music together don't crackle.
export function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = bus(ac);
  }
  if (ac.state === 'suspended') ac.resume();
  return { ac, out };
}

export function bus(c) {
  const limit = c.createDynamicsCompressor();
  limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.12;
  limit.connect(c.destination);
  return limit;
}

function noise(c) {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

// Put a sound's layers on an audio clock at time t. pitch shifts all of it a
// touch so repeated shots don't sound like a stuck record.
export function render(c, dest, sound, t, pitch = 1, loud = 1) {
  for (const layer of sound) {
    const isN = layer[0] === 'n';
    const [f0, f1, dur, vol, at = 0] = isN ? layer.slice(2) : layer.slice(1);
    const t0 = t + at, g = c.createGain();
    g.gain.setValueAtTime(vol * loud, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g.connect(dest);
    let src, freq;
    if (isN) {
      src = c.createBufferSource();
      src.buffer = noise(c);
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = layer[1];
      f.Q.value = layer[7] ?? 0.7;
      freq = f.frequency;
      src.connect(f).connect(g);
      src.start(t0, Math.random() * 0.9);
    } else {
      src = c.createOscillator();
      src.type = layer[0];
      freq = src.frequency;
      src.connect(g);
      src.start(t0);
    }
    freq.setValueAtTime(f0 * pitch, t0);
    freq.exponentialRampToValueAtTime(f1 * pitch, t0 + dur);
    src.stop(t0 + dur);
  }
}

function play(sound, pitch = 1, loud = 1) {
  if (muted || !sound) return;
  try {
    const { ac: c, out: o } = audio();
    render(c, o, sound, c.currentTime, pitch, loud);
  } catch {
    /* audio is optional */
  }
}

export const note = (hz) => play(beep('triangle', hz, hz * 0.98, 0.45, 0.07)); // a bell
export const sfx = (name, pitch) => { const n = PICK[name] || name; play(SOUNDS[n], pitch, levelOf(n)); };
// A gunshot, never quite the same twice.
export const shot = (name) => sfx(SOUNDS[name] ? name : 'nine', 0.96 + Math.random() * 0.08);

export const isMuted = () => muted;
export const toggleMute = () => (muted = !muted);
