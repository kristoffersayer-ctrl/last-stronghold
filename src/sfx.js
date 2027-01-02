// Sound effects made in code (no audio files). Each sound is a few layers:
//   noise: ['n', filter, from Hz, to Hz, seconds, volume, delay, sharpness, swell]
//          (swell: seconds to fade in, which turns a bang into a swish)
//   tone:  ['sine' | 'square' | 'triangle' | 'sawtooth', from Hz, to Hz, seconds, volume, delay]
// A gunshot is a sharp crack, a noisy body, a low thump and a fading tail. The
// pistols lead with a pop: a tone that falls very fast (Kris: "poppy").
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
  revolver: [['sine', 1000, 95, 0.1, 0.75], ['triangle', 520, 60, 0.13, 0.4], ['n', 'bandpass', 1900, 700, 0.05, 0.5, 0, 0.8], ['n', 'lowpass', 1100, 200, 0.34, 0.13, 0.03]],
  // 9mm: short and snappy
  nine: [['sine', 1500, 210, 0.05, 0.75], ['triangle', 760, 130, 0.06, 0.32], ['n', 'bandpass', 2700, 1500, 0.022, 0.5, 0, 0.8]],
  // .45: the same snap, lower and heavier
  fortyfive: [['sine', 1150, 130, 0.075, 0.8], ['triangle', 560, 80, 0.09, 0.4], ['n', 'bandpass', 2100, 1000, 0.032, 0.5, 0, 0.8]],
  // pump shotgun: a wide blast. The pump itself is one of the racks below,
  // played RACK_AT seconds after the shot.
  pump: [['n', 'highpass', 1500, 900, 0.05, 0.6], ['n', 'lowpass', 3600, 240, 0.28, 1.1], ['sine', 150, 30, 0.28, 1], ['triangle', 90, 34, 0.2, 0.5], ['n', 'lowpass', 900, 110, 0.4, 0.2, 0.05]],
  // ---- chuck-chick choices: a low knock as it slides back, a bright snap as it shuts
  rackA: [['triangle', 300, 120, 0.05, 0.5], ['n', 'bandpass', 950, 600, 0.06, 0.9, 0, 1.4], ['square', 1180, 1100, 0.016, 0.07], ['triangle', 640, 330, 0.035, 0.42, 0.15], ['n', 'bandpass', 2900, 2300, 0.04, 0.95, 0.15, 1.6], ['square', 2350, 2200, 0.02, 0.07, 0.15], ['n', 'highpass', 5200, 4800, 0.014, 0.3, 0.155]], // Chuck-chick
  rackB: [['sine', 210, 75, 0.08, 0.85], ['n', 'bandpass', 620, 380, 0.09, 1.1, 0, 1.3], ['square', 720, 660, 0.02, 0.07], ['n', 'bandpass', 800, 1300, 0.09, 0.22, 0.1, 1.5, 0.05], ['sine', 330, 120, 0.06, 0.75, 0.21], ['n', 'bandpass', 1700, 1100, 0.06, 1, 0.21, 1.4], ['square', 1450, 1320, 0.025, 0.08, 0.21]], // Heavy
  rackC: [['n', 'bandpass', 1500, 1200, 0.025, 1, 0, 2.2], ['triangle', 420, 240, 0.025, 0.4], ['n', 'bandpass', 3800, 3300, 0.022, 1, 0.1, 2.2], ['triangle', 900, 520, 0.022, 0.36, 0.1], ['square', 3100, 2950, 0.014, 0.06, 0.1]], // Crisp
  rackD: [['n', 'bandpass', 900, 1900, 0.11, 0.6, 0, 1.3, 0.06], ['triangle', 340, 150, 0.04, 0.5, 0.08], ['n', 'bandpass', 1300, 1000, 0.035, 0.9, 0.08, 1.6], ['n', 'bandpass', 2000, 3400, 0.1, 0.6, 0.18, 1.3, 0.06], ['triangle', 620, 260, 0.045, 0.5, 0.265], ['n', 'bandpass', 2700, 2000, 0.045, 1, 0.265, 1.6], ['square', 2100, 1950, 0.02, 0.07, 0.265]], // Long slide
  // double-barrel: two barrels a hair apart, the deepest blast
  double: [['n', 'highpass', 1400, 800, 0.05, 0.6], ['n', 'lowpass', 3000, 190, 0.34, 1.1], ['sine', 130, 26, 0.36, 1.1], ['n', 'lowpass', 3200, 210, 0.26, 0.7, 0.03], ['triangle', 80, 30, 0.3, 0.5], ['n', 'lowpass', 800, 90, 0.75, 0.32, 0.08]],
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
  // rocket launcher (Kris: bassy, like an explosion): a blast out of the back, then the rocket tearing away
  rockets: [['n', 'highpass', 1400, 900, 0.04, 0.5], ['n', 'lowpass', 2000, 110, 0.4, 1.2], ['sine', 130, 27, 0.5, 1.2], ['triangle', 180, 48, 0.3, 0.7], ['n', 'lowpass', 420, 80, 0.9, 0.7, 0.05], ['n', 'bandpass', 420, 1300, 0.55, 0.22, 0.08, 0.9, 0.12]],
  // machine gun: the heavy one, all chest
  mg: [['n', 'lowpass', 2400, 320, 0.075, 0.46], ['n', 'highpass', 2400, 1900, 0.014, 0.18], ['sine', 145, 48, 0.072, 0.46]],

  // ---- the humans' guns: the same idea, further away
  foePistol: [['n', 'lowpass', 2200, 420, 0.08, 0.13], ['sine', 190, 75, 0.07, 0.11]],
  foeRifle: [['n', 'lowpass', 2800, 380, 0.11, 0.14], ['sine', 170, 60, 0.09, 0.12], ['n', 'bandpass', 700, 350, 0.25, 0.03, 0.05, 0.8]],
  foeShotgun: [['n', 'lowpass', 2400, 190, 0.26, 0.34], ['sine', 130, 34, 0.22, 0.28], ['n', 'lowpass', 600, 110, 0.4, 0.08, 0.06]],
  foeLauncher: [['sine', 130, 48, 0.16, 0.2], ['n', 'bandpass', 500, 1300, 0.28, 0.08, 0.03, 0.9]],
  // the rocket landing: a crack, a deep double thump, a long rumble and bits raining down
  blast: [['n', 'highpass', 1800, 900, 0.05, 0.6], ['n', 'lowpass', 3200, 70, 0.9, 1.3], ['sine', 120, 22, 0.8, 1.3], ['triangle', 170, 38, 0.45, 0.8], ['sine', 80, 24, 0.7, 0.7, 0.09], ['n', 'lowpass', 340, 55, 1.6, 0.9, 0.12], ['n', 'bandpass', 1700, 1200, 0.04, 0.16, 0.5, 3], ['n', 'bandpass', 2300, 1700, 0.03, 0.12, 0.66, 3], ['n', 'bandpass', 1400, 1000, 0.05, 0.12, 0.81, 3]],
  boom: [['n', 'lowpass', 1600, 70, 0.55, 0.42], ['sine', 95, 26, 0.45, 0.42], ['n', 'lowpass', 500, 90, 0.8, 0.1, 0.1]],
  rev: [['sawtooth', 55, 120, 0.5, 0.06], ['n', 'lowpass', 300, 700, 0.5, 0.1]],
  // ---- reload choices: the magazine coming out, then the new one going in and the slide snapping shut
  outA: [['n', 'bandpass', 2400, 2000, 0.022, 0.5, 0, 3], ['triangle', 520, 300, 0.03, 0.16], ['n', 'bandpass', 1500, 900, 0.07, 0.14, 0.03, 1.5]],
  inA: [['n', 'bandpass', 1300, 1000, 0.035, 0.55, 0, 2], ['triangle', 300, 160, 0.04, 0.3], ['n', 'bandpass', 2200, 2800, 0.04, 0.3, 0.17, 2, 0.02], ['n', 'bandpass', 3200, 2600, 0.03, 0.6, 0.24, 2.4], ['triangle', 760, 420, 0.03, 0.2, 0.24], ['square', 2600, 2450, 0.014, 0.025, 0.24]], // Click-clack
  outB: [['n', 'bandpass', 1100, 800, 0.04, 0.6, 0, 2], ['triangle', 260, 130, 0.05, 0.35], ['n', 'bandpass', 700, 450, 0.1, 0.2, 0.04, 1.2]],
  inB: [['n', 'bandpass', 800, 550, 0.06, 0.7, 0, 1.5], ['sine', 200, 85, 0.07, 0.5], ['n', 'bandpass', 1000, 1500, 0.07, 0.3, 0.14, 1.4, 0.04], ['n', 'bandpass', 1900, 1300, 0.05, 0.75, 0.24, 1.7], ['triangle', 420, 190, 0.05, 0.4, 0.24], ['square', 1320, 1220, 0.02, 0.03, 0.24]], // Heavy steel
  outC: [['n', 'bandpass', 3400, 3000, 0.012, 0.5, 0, 4]],
  inC: [['n', 'bandpass', 2300, 2100, 0.016, 0.55, 0, 4], ['triangle', 640, 480, 0.016, 0.14], ['n', 'bandpass', 3300, 3000, 0.014, 0.5, 0.16, 4], ['n', 'bandpass', 4200, 3900, 0.016, 0.6, 0.23, 4], ['triangle', 1100, 800, 0.016, 0.14, 0.23]], // Soft ticks
  shellIn: [['n', 'bandpass', 1000, 1500, 0.05, 0.3, 0, 1.6, 0.025], ['triangle', 380, 210, 0.03, 0.3, 0.04], ['n', 'bandpass', 2000, 1700, 0.018, 0.45, 0.04, 2.5]], // one shell thumbed into a shotgun
  closeIn: [['n', 'bandpass', 1600, 1100, 0.05, 0.8, 0, 1.6], ['triangle', 360, 150, 0.06, 0.5], ['square', 1500, 1400, 0.018, 0.04]], // the double-barrel snapping shut
  cylOut: [['n', 'bandpass', 2300, 1900, 0.02, 0.5, 0, 3], ['n', 'bandpass', 3600, 3400, 0.01, 0.3, 0.07, 5], ['n', 'bandpass', 3500, 3300, 0.01, 0.26, 0.11, 5], ['n', 'bandpass', 3400, 3200, 0.01, 0.22, 0.16, 5]], // the revolver's cylinder swinging out
  cylIn: [['n', 'bandpass', 3400, 3300, 0.01, 0.26, 0, 5], ['n', 'bandpass', 3500, 3400, 0.01, 0.3, 0.04, 5], ['n', 'bandpass', 3600, 3500, 0.01, 0.34, 0.08, 5], ['n', 'bandpass', 3700, 3600, 0.01, 0.38, 0.12, 5], ['n', 'bandpass', 1900, 1500, 0.035, 0.7, 0.22, 2], ['triangle', 480, 240, 0.04, 0.3, 0.22]], // a spin, then it clicks home
  rocketIn: [['n', 'bandpass', 380, 760, 0.3, 0.45, 0, 1.2, 0.12], ['sine', 170, 60, 0.09, 0.8, 0.3], ['n', 'bandpass', 900, 600, 0.06, 0.8, 0.3, 1.5], ['triangle', 420, 260, 0.04, 0.3, 0.3]], // a rocket sliding down the tube
  empty: [['n', 'bandpass', 3300, 3300, 0.016, 0.16, 0, 6]],

  // ---- jump: Kris's pick
  jumpB: [['triangle', 190, 420, 0.07, 0.11], ['triangle', 420, 330, 0.05, 0.08, 0.07], ['triangle', 330, 560, 0.07, 0.07, 0.12]], // Spring
  // ---- roll: Kris's pick
  rollG: [['n', 'bandpass', 260, 1150, 0.3, 0.75, 0, 1, 0.13], ['n', 'lowpass', 500, 200, 0.2, 0.3, 0.14, 0.8, 0.05]], // Deep whoosh

  // ---- spent rounds landing: one sound per bounce, softer each time
  caseA: [['sine', 4300, 4200, 0.09, 0.3], ['sine', 6900, 6800, 0.05, 0.16], ['n', 'highpass', 6000, 6000, 0.008, 0.3]], // Bright tinkle
  caseB: [['triangle', 2500, 2400, 0.07, 0.32], ['sine', 3900, 3850, 0.05, 0.16], ['n', 'bandpass', 3000, 2800, 0.012, 0.4, 0, 2]], // Round clink
  caseC: [['triangle', 1500, 1300, 0.03, 0.34], ['n', 'bandpass', 2200, 1900, 0.018, 0.5, 0, 2]], // Dull tick
  shellDrop: [['triangle', 820, 620, 0.035, 0.4], ['n', 'bandpass', 1500, 1200, 0.03, 0.45, 0, 1.6], ['sine', 3100, 3050, 0.03, 0.08]], // a plastic shotgun shell
};
// Which of the choices the game uses. Kris picked jump B and roll G; the rack,
// the magazine and the brass are still open.
export const PICK = { jump: 'jumpB', roll: 'rollG', rack: 'rackA', magOut: 'outA', magIn: 'inA', case: 'caseA' };
export const RACK_AT = 0.34;

// What you hear while a gun reloads: [seconds from the start, sound]. n is how
// many rounds go in (shells go in one at a time).
export function reloadPlan(id, time, n = 1) {
  if (id === 'pump' || id === 'double') {
    const end = time - (id === 'pump' ? 0.3 : 0.1), gap = Math.min(0.4, (end - 0.25) / n);
    return [[0, 'closeIn'], ...Array.from({ length: n }, (_, i) => [0.25 + i * gap, 'shellIn']), [end, id === 'pump' ? 'rack' : 'closeIn']];
  }
  if (id === 'revolver') return [[0, 'cylOut'], [time * 0.45, 'shellIn'], [time - 0.28, 'cylIn']];
  if (id === 'rockets') return [[0, 'closeIn'], [time - 0.45, 'rocketIn']];
  return [[0, 'magOut'], [time - 0.3, 'magIn']];
}

// How loud each sound plays in the game. Shots stay well under full volume so
// they don't drown out everything else.
const YOURS = 0.35, THEIRS = 0.55;
const LEVEL = { boom: 0.42, blast: 0.34, rackB: 0.48, outB: 0.7, inB: 0.6, outC: 1.5, inC: 1.3, rev: 1.5, empty: 3, jumpB: 1.3, pump: 0.38, double: 0.42, rockets: 0.45, rollG: 0.7 };
const QUIET = { rack: 0.75, out: 0.9, in: 0.9, case: 0.22, shell: 0.5, close: 0.5, cyl: 0.9, rocketI: 0.35 };
export const levelOf = (name) => LEVEL[name] ?? QUIET[/^(rack|out|in|case|shell|close|cyl|rocketI)(?=[A-Z]|n$)/.exec(name)?.[1]] ?? (/^foe/.test(name) ? THEIRS : GUN_SOUNDS.includes(name) ? YOURS : 1);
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
    const [f0, f1, dur, vol, at = 0] = isN ? layer.slice(2) : layer.slice(1), swell = isN ? layer[8] : 0;
    const t0 = t + at, g = c.createGain();
    if (swell) {
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol * loud, t0 + swell);
    } else g.gain.setValueAtTime(vol * loud, t0);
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

function play(sound, pitch = 1, loud = 1, wait = 0) {
  if (muted || !sound) return;
  try {
    const { ac: c, out: o } = audio();
    render(c, o, sound, c.currentTime + wait, pitch, loud);
  } catch {
    /* audio is optional */
  }
}

export const note = (hz) => play(beep('triangle', hz, hz * 0.98, 0.45, 0.07)); // a bell
export const sfx = (name, pitch, loud = 1, wait = 0) => { const n = PICK[name] || name; play(SOUNDS[n], pitch, levelOf(n) * loud, wait); };
const wobble = () => 0.96 + Math.random() * 0.08;
// A gunshot, never quite the same twice.
export const shot = (name) => {
  sfx(SOUNDS[name] ? name : 'nine', wobble());
  if (name === 'pump') sfx('rack', wobble(), 1, RACK_AT);
};
// A spent round touching the ground, hit: 1 for the first bounce, less after.
// A machine gun's brass is thinned out so it doesn't turn into a hiss.
let lastCase = 0;
export function caseSound(shell, hit = 1) {
  const now = performance.now();
  if (now - lastCase < 55) return;
  lastCase = now;
  sfx(shell ? 'shellDrop' : 'case', 0.9 + Math.random() * 0.2, hit);
}

export const isMuted = () => muted;
export const toggleMute = () => (muted = !muted);
