// Tiny synthesized sound effects (no audio files).
let ac = null;
let muted = false;

const SOUNDS = {
  shoot: ['square', 880, 440, 0.05, 0.03],
  jump: ['square', 300, 620, 0.09, 0.03],
  hit: ['sawtooth', 220, 90, 0.08, 0.04],
  hurt: ['sawtooth', 200, 50, 0.25, 0.06],
  pickup: ['triangle', 660, 1320, 0.1, 0.06],
  rare: ['triangle', 520, 1560, 0.3, 0.07],
  open: ['square', 220, 880, 0.2, 0.03],
  enemyShoot: ['square', 300, 200, 0.06, 0.02],
  door: ['triangle', 330, 990, 0.5, 0.07],
  select: ['square', 600, 600, 0.04, 0.03],
};

export const note = (hz) => play(['triangle', hz, hz * 0.98, 0.45, 0.07]); // a bell

export const sfx = (name) => play(SOUNDS[name]);

function play(sound) {
  if (muted) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const [type, f0, f1, dur, vol] = sound;
    const o = ac.createOscillator();
    const g = ac.createGain();
    const t = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* audio is optional */
  }
}

export const toggleMute = () => (muted = !muted);
