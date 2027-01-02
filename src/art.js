// All art is drawn in code into small canvases, so the game ships no image
// files. Sprites get a dark one-pixel outline and a little shading, which
// gives the "8-bit but slightly smoother" look.

const OUTLINE = '#1a1220';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return [c, x];
}

export function painter(x) {
  const R = (px, py, w, h, c) => {
    x.fillStyle = c;
    x.fillRect(px, py, w, h);
  };
  const D = (cx, cy, r, c) => {
    x.fillStyle = c;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.8) x.fillRect(cx + dx, cy + dy, 1, 1);
  };
  return { R, D };
}

export function outline(c, x, color = OUTLINE) {
  const { width: w, height: h } = c;
  const img = x.getImageData(0, 0, w, h);
  const a = img.data;
  const filled = (px, py) => px >= 0 && py >= 0 && px < w && py < h && a[(py * w + px) * 4 + 3] > 0;
  const edge = [];
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++)
      if (!filled(px, py) && (filled(px - 1, py) || filled(px + 1, py) || filled(px, py - 1) || filled(px, py + 1)))
        edge.push(px, py);
  x.fillStyle = color;
  for (let i = 0; i < edge.length; i += 2) x.fillRect(edge[i], edge[i + 1], 1, 1);
}

// ---------------------------------------------------------------- critters

// Maz the brindle bullmastiff (Kris): a big square head on a thick neck, a short,
// deep black muzzle with heavy jowls hanging past the jaw, small folded ears, a
// furrowed brow, dark brown eyes. Facing right in 24x24 critter space.
function drawMastiffHead(R, look) {
  const { fur, dark } = look, m = look.maskColor || '#17110e', b = look.brindle || dark, w = look.wrinkles || dark;
  R(10, 11, 6, 3, fur); // thick neck
  R(10, 3, 8, 1, fur); R(9, 4, 10, 7, fur); R(10, 11, 7, 1, fur); // square skull
  R(8, 5, 1, 5, fur); // broad cheeks
  R(9, 3, 2, 2, dark); R(8, 4, 2, 3, dark); // far ear, folded
  R(15, 2, 3, 2, dark); R(18, 3, 1, 2, dark); // near ear, folded (rose)
  R(13, 4, 4, 1, w); R(12, 5, 1, 1, w); R(14, 5, 2, 1, w); // furrowed brow
  R(11, 6, 1, 3, b); R(10, 9, 1, 2, b); R(13, 9, 1, 2, b); // brindle streaks
  R(15, 6, 3, 3, m); // dark mask around the eye
  R(17, 6, 5, 6, m); // short, deep muzzle
  R(16, 10, 6, 3, m); R(18, 13, 4, 1, m); // heavy jowls hanging past the jaw
  R(17, 6, 3, 1, '#2e2320'); // light catching the top of the muzzle
  R(20, 6, 2, 2, '#050406'); R(21, 6, 1, 1, '#4a4246'); // nose
  R(18, 11, 3, 1, '#34251f'); // mouth line
  R(15, 7, 2, 2, look.eye || '#4a2a14'); R(15, 7, 1, 1, '#ffffff'); // eye with a glint
}

// frame: 0 idle, 1 run A, 2 run B, 3 jump. Facing right, 24x24, feet at y 23.
// gear: worn armour, { head, body, legs, feet } set ids plus full (the set id when all four match).
export function drawCritter(look, frame, gun = true, gear = null) {
  const [c, x] = makeCanvas(24, 24);
  const { R, D } = painter(x);
  const { fur, dark, belly } = look;
  const by = look.big ? -1 : 0;

  // tail (behind everything)
  switch (look.tail) {
    case 'thin': R(5, 16, 3, 1, fur); R(4, 12, 1, 5, fur); R(5, 11, 1, 1, dark); break;
    case 'bushy': D(5, 15, 3, fur); R(6, 13, 2, 2, fur); D(3, 13, 1, '#fff6ea'); break;
    case 'ringed': D(5, 15, 3, fur); R(4, 12, 1, 7, dark); R(6, 12, 1, 7, dark); R(2, 14, 1, 3, dark); break;
    case 'thick': R(4, 17, 5, 3, fur); R(1, 19, 5, 3, fur); R(1, 21, 4, 1, dark); break;
    case 'stub': R(6, 13, 2, 2, fur); R(5, 11, 1, 3, fur); break;
    case 'puff': D(7, 16, 2, '#ffffff'); break;
    case 'taper': R(6, 14, 2, 2, fur); R(5, 12, 1, 3, fur); R(4, 10, 1, 2, dark); break; // a mastiff's low, thick-based tail
  }

  // legs
  // frames: 0 stand, 1-2 walk, 3 jump, 4 wall slide (facing the wall, knees tucked, paws braced on it)
  const legs = [[[9, 20, 3], [13, 20, 3]], [[7, 20, 3], [14, 19, 3]], [[10, 20, 3], [12, 20, 3]], [[8, 19, 2], [14, 18, 2]], [[9, 19, 3]]][frame];
  const mastiff = look.build === 'mastiff'; // Maz: big square head, heavy jowls, barrel chest, thick legs
  for (const [lx, ly, lh] of legs) {
    R(lx, ly, mastiff ? 3 : 2, lh, dark);
    R(lx, ly + lh - 1, look.bigFeet || mastiff ? 4 : 3, 1, dark);
  }

  if (frame === 4) { R(13, 18, 6, 2, dark); R(19, 15, 2, 5, dark); } // back leg kicked out, foot flat on the wall
  if (gear) drawGearLower(R, gear, legs, look);

  // body
  if (mastiff) {
    R(8, 13, 9, 1, fur); R(7, 14, 11, 5, fur); R(8, 19, 9, 1, fur); // barrel chest
    R(13, 15, 4, 4, belly);
  } else {
    R(9, 13 + by, 6, 1, fur);
    R(8, 14 + by, 8, 5 - by, fur);
    R(9, 19, 6, 1, fur);
    R(12, 15 + by, 3, 4, belly);
  }
  if (look.stripes) { R(9, 15, 1, 3, dark); R(11, 14, 1, 2, dark); }
  if (look.brindle) { const b = look.brindle; R(8, 15, 1, 3, b); R(10, 14, 1, 3, b); R(11, 17, 1, 2, b); R(12, 14, 1, 2, b); R(14, 15, 1, 2, b); R(16, 16, 1, 2, b); } // brindle streaks

  if (gear?.body) KIT[gear.body].body(R);

  // head
  if (mastiff) drawMastiffHead(R, look);
  else D(13, 8 + by, 5, fur);
  if (!mastiff) {
    R(10, 6 + by, 2, 1, look.big ? fur : fur);
    switch (look.ear) {
      case 'pointy': R(9, 3, 3, 2, fur); R(10, 1, 1, 2, fur); R(14, 2, 3, 2, fur); R(15, 1, 1, 1, fur); R(15, 3, 1, 1, belly); break;
      case 'bigpointy': R(9, 2, 3, 3, fur); R(9, 0, 2, 2, fur); R(14, 1, 3, 3, fur); R(15, 0, 1, 1, dark); R(15, 2, 1, 2, belly); break;
      case 'floppy': R(8, 4, 3, 7, dark); R(9, 10, 2, 1, dark); break;
      case 'round': D(10, 3 + by, 2, dark); D(15, 3 + by, 2, dark); R(15, 3 + by, 1, 1, belly); break;
      case 'tall': R(10, 0, 2, 5, fur); R(13, 0, 2, 5, fur); R(13, 1, 1, 3, belly); break;
      case 'long': R(11, 0, 2, 5, fur); R(14, 0, 2, 4, fur); R(14, 1, 1, 2, '#f2b8c8'); break;
    }
    if (look.stripe) R(12, 3 + by, 2, 7, '#f4f4f4');
    if (look.mask) R(12, 6 + by, 6, 3, dark);
    if (look.stripes) { R(12, 4, 1, 2, dark); R(14, 4, 1, 2, dark); }
    switch (look.snout) {
      case 'short': R(17, 8 + by, 2, 3, belly); R(19, 8 + by, 1, 1, dark); break;
      case 'long': R(17, 9 + by, 4, 2, belly); R(20, 8 + by, 2, 2, fur); R(21, 8 + by, 1, 1, OUTLINE); break;
      case 'muzzle': R(17, 8 + by, 3, 4, belly); R(19, 8 + by, 2, 2, OUTLINE); break;
    }
    R(10, 10 + by, 3, 1, belly);
    R(15, 7 + by, 2, 2, '#18121e');
    R(15, 7 + by, 1, 1, '#ffffff');
  }

  if (gear?.head) KIT[gear.head].head(R, by, gear.full === gear.head);
  if (gear?.full) KIT[gear.full].extra?.(R);

  if (frame === 4) {
    // both forepaws up against the wall in front
    R(14, 14, 5, 2, dark); R(19, 11, 2, 5, dark);
  } else if (gun) {
    R(13, 15, 4, 2, dark);
    R(16, 14, 6, 3, '#4a4f5a');
    R(17, 14, 3, 1, '#8d96a8');
    R(21, 14, 2, 2, '#2b2e36');
    R(17, 17, 2, 2, '#3a3e48');
  } else {
    R(13, 15, 3, 2, dark);
  }
  outline(c, x);
  return c;
}

// ---------------------------------------------------------------- worn armour
// How each set looks on the player, piece by piece (24x24 critter space, facing right).
//   Tactical: dark kit with a little night-vision helmet (full set: goggles down, lens glows)
//   Standard Issue: olive trooper helmet, field jacket, belt (full set: back radio, blinking light)
//   Heavy: juggernaut helmet and flak vest, a pixel bulkier everywhere (full set: big pauldrons)
// Glows, blinks and footstep dust are drawn live in game.js (drawGearFx); GEAR_FX gives their spots.
const K = {
  tactical: { base: '#262a31', mid: '#3a404c', light: '#555d6e', lens: '#7dff9a', dim: '#2f6a40', boot: '#16181c' },
  standard: { base: '#5f6e3a', mid: '#46542a', light: '#8fa05a', tan: '#c8b98a', belt: '#3a3424', boot: '#3a2a1c' },
  heavy: { base: '#6d7482', mid: '#4a505e', light: '#a4acbd', plate: '#c9ced8', dark: '#30343e', boot: '#2a2d35' },
};
export const GEAR_FX = {
  tactical: { lens: [18, 7] }, // goggle lens (add the look's by)
  standard: { light: [5, 4] }, // radio antenna tip
  heavy: {},
};
const KIT = {
  tactical: {
    head: (R, by, full) => {
      const k = K.tactical;
      R(8, 3 + by, 10, 1, k.base); R(7, 4 + by, 12, 2, k.base); R(9, 3 + by, 4, 1, k.light); R(8, 6 + by, 2, 2, k.mid);
      R(15, 2 + by, 2, 2, k.mid); // goggle mount
      if (full) { R(15, 6 + by, 4, 3, k.boot); R(19, 6 + by, 1, 2, k.mid); R(18, 7 + by, 1, 1, k.lens); }
      else { R(15, 0 + by, 4, 2, k.boot); R(18, 0 + by, 1, 1, k.dim); }
    },
    body: (R) => {
      const k = K.tactical;
      R(8, 13, 8, 6, k.base); R(10, 12, 2, 1, k.base); R(9, 14, 6, 1, k.mid);
      R(9, 16, 2, 2, k.mid); R(12, 16, 2, 2, k.mid); R(14, 14, 1, 1, k.dim);
    },
    legs: (R, lx, ly, lh) => { const k = K.tactical; R(lx, ly, 2, lh - 1, k.base); R(lx, ly, 1, 1, k.mid); },
    hips: (R) => R(9, 19, 6, 1, K.tactical.base),
    feet: (R, lx, ly, lh, fw) => { const k = K.tactical; R(lx, ly + lh - 2, 2, 1, k.boot); R(lx, ly + lh - 1, fw, 1, k.boot); },
  },
  standard: {
    head: (R, by) => {
      const k = K.standard;
      R(9, 2 + by, 8, 1, k.mid); R(8, 3 + by, 10, 2, k.base); R(7, 5 + by, 13, 1, k.mid);
      R(10, 3 + by, 1, 1, k.light); R(13, 4 + by, 1, 1, k.light); R(16, 3 + by, 1, 1, k.light);
      R(10, 6 + by, 1, 4, k.belt); // chin strap
    },
    body: (R) => {
      const k = K.standard;
      R(8, 13, 8, 6, k.base); R(12, 12, 3, 1, k.mid); R(9, 15, 2, 2, k.mid); R(13, 15, 2, 2, k.mid);
      R(9, 14, 1, 1, k.tan); R(8, 18, 8, 1, k.belt); R(12, 18, 1, 1, k.tan);
    },
    legs: (R, lx, ly, lh) => { const k = K.standard; R(lx, ly, 2, lh - 1, k.base); R(lx + 1, ly, 1, 1, k.mid); },
    hips: (R) => R(9, 19, 6, 1, K.standard.base),
    feet: (R, lx, ly, lh, fw) => { const k = K.standard; R(lx, ly + lh - 2, 2, 1, k.boot); R(lx, ly + lh - 1, fw, 1, '#1e1610'); },
    extra: (R) => { const k = K.standard; R(5, 13, 3, 4, k.mid); R(5, 13, 3, 1, k.light); R(5, 5, 1, 8, '#2b2e36'); }, // back radio + antenna
  },
  heavy: {
    head: (R, by) => {
      const k = K.heavy;
      R(7, 2 + by, 12, 1, k.base); R(6, 3 + by, 14, 6, k.base); R(8, 3 + by, 6, 1, k.light);
      R(15, 5 + by, 5, 4, k.mid); R(15, 6 + by, 5, 1, '#111318'); R(17, 6 + by, 1, 1, '#d8e0ff');
      R(7, 4 + by, 1, 1, k.plate); R(7, 7 + by, 1, 1, k.plate); R(6, 9 + by, 9, 1, k.dark);
    },
    body: (R) => {
      const k = K.heavy;
      R(7, 12, 10, 8, k.base); R(9, 11, 7, 1, k.mid); R(8, 13, 8, 1, k.light);
      R(8, 15, 8, 1, k.mid); R(8, 17, 8, 1, k.mid); R(10, 19, 5, 1, k.dark);
      R(6, 12, 3, 3, k.mid); R(6, 12, 3, 1, k.light);
    },
    legs: (R, lx, ly, lh) => { const k = K.heavy; R(lx, ly, 3, lh - 1, k.base); R(lx, ly, 3, 1, k.light); },
    hips: (R) => R(8, 19, 8, 1, K.heavy.mid),
    extra: (R) => { const k = K.heavy; R(5, 11, 4, 4, k.mid); R(5, 11, 4, 1, k.plate); R(15, 12, 3, 2, k.mid); R(15, 12, 3, 1, k.plate); }, // pauldrons
    feet: (R, lx, ly, lh, fw) => { const k = K.heavy; R(lx - 1, ly + lh - 2, 4, 1, k.boot); R(lx - 1, ly + lh - 1, fw + 2, 1, k.dark); R(lx + fw - 1, ly + lh - 2, 1, 1, k.light); },
  },
};

// Rainbow fatigues (only the phase 1 drill sergeant wears them).
const RAINBOW = ['#e8403a', '#f08a2a', '#f2d23a', '#4ab84a', '#3a8ae0', '#8a4ac8'];
KIT.rainbow = {
  head: (R, by) => { // patrol cap in rainbow bands, ears poking through
    R(9, 5 + by, 9, 1, RAINBOW[0]); R(9, 6 + by, 9, 1, RAINBOW[2]); R(8, 7 + by, 1, 1, RAINBOW[4]); R(17, 6 + by, 3, 1, RAINBOW[5]);
  },
  body: (R) => {
    for (let i = 0; i < 6; i++) R(8, 13 + i, 8, 1, RAINBOW[i]);
    R(9, 15, 2, 2, '#ffffff'); R(12, 12, 3, 1, RAINBOW[5]); R(13, 15, 1, 1, '#ffd23f'); // patch, collar, badge
  },
  legs: (R, lx, ly, lh) => { for (let k = 0; k < lh - 1; k++) R(lx, ly + k, 2, 1, RAINBOW[(k + 3) % 6]); },
  hips: (R) => R(9, 19, 6, 1, RAINBOW[4]),
  feet: (R, lx, ly, lh, fw) => { R(lx, ly + lh - 2, 2, 1, '#2a2030'); R(lx, ly + lh - 1, fw, 1, '#2a2030'); },
};

function drawGearLower(R, gear, legs, look) {
  const fw = look.bigFeet ? 4 : 3;
  if (gear.legs) { KIT[gear.legs].hips(R); for (const [lx, ly, lh] of legs) KIT[gear.legs].legs(R, lx, ly, lh); }
  if (gear.feet) for (const [lx, ly, lh] of legs) KIT[gear.feet].feet(R, lx, ly, lh, fw);
}

// Human guard. frame 0/1 walk, 2 aim.
export function drawGuard(frame) {
  const [c, x] = makeCanvas(24, 24);
  const { R } = painter(x);
  const legs = [[[9, 19], [13, 19]], [[8, 19], [14, 19]], [[9, 19], [13, 19]]][frame];
  for (const [lx, ly] of legs) { R(lx, ly, 2, 4, '#3a4152'); R(lx, 22, 3, 1, '#20232c'); }
  R(8, 11, 8, 8, '#5d6b82');
  R(9, 12, 6, 3, '#7f8fa8');
  R(8, 17, 8, 1, '#2b2e36');
  R(9, 4, 6, 7, '#e0b088');
  R(9, 9, 6, 2, '#c99470');
  R(8, 2, 8, 4, '#4a5568');
  R(7, 5, 10, 1, '#4a5568');
  R(12, 6, 4, 2, '#ff4040');
  R(13, 6, 1, 1, '#ffd0d0');
  const ay = frame === 2 ? 12 : 13;
  R(12, ay, 3, 3, '#5d6b82');
  R(13, ay, 9, 2, '#30343c');
  R(21, ay - 1, 1, 1, '#30343c');
  R(15, ay + 2, 2, 2, '#30343c');
  outline(c, x);
  return c;
}

// A human enemy, facing right. Big ones (garbage men, riot cops, generals)
// use a 28px canvas; frame 0 stands, 1 walks, 2 attacks.
export function drawHuman(o, frame) {
  const S = o.big ? 28 : 24;
  const [c, x] = makeCanvas(S, S);
  const { R, D } = painter(x);
  const bw = o.big ? 12 : 8, tl = S / 2 - bw / 2, cx = S / 2;
  const foot = S - 1, legH = o.big ? 5 : 4, th = o.big ? 10 : 8;
  const torsoTop = foot - legH - th;
  const hw = o.big ? 8 : 6, hl = S / 2 - hw / 2, headTop = torsoTop - 7;
  const legW = o.big ? 3 : 2;
  const step = frame === 1 ? 1 : 0;
  for (const lx of [tl + 1 - step, tl + bw - 1 - legW + step]) {
    R(lx, foot - legH, legW, legH, o.pants);
    R(lx, foot - 1, legW + 1, 1, '#20232c');
  }
  R(tl, torsoTop, bw, th, o.shirt);
  R(tl + 1, torsoTop + 1, bw - 2, 3, o.shirtHi);
  R(tl, torsoTop + th - 2, bw, 1, '#2b2e36');
  if (o.stripe) { R(tl, torsoTop + 4, bw, 1, o.stripe); R(tl + 2, torsoTop, 1, th - 2, o.stripe); }
  if (o.extra === 'tie') { R(cx - 1, torsoTop, 3, 2, '#f2f4f8'); R(cx, torsoTop + 1, 1, 5, '#c02030'); }
  if (o.extra === 'medals') { R(tl + 2, torsoTop + 2, 3, 1, '#c02030'); R(tl + 2, torsoTop + 3, 1, 1, '#ffd23f'); R(tl + 4, torsoTop + 3, 1, 1, '#ffd23f'); R(tl + 1, torsoTop, bw - 2, 1, '#ffd23f'); }
  // head
  R(hl, headTop, hw, 7, o.skin);
  R(hl, headTop + 5, hw, 2, o.skinDk);
  R(hl + hw - 2, headTop + 3, 1, 1, '#1a1220');
  if (o.hat === 'cap') { R(hl - 1, headTop - 2, hw + 2, 3, o.hatColor); R(hl + hw - 1, headTop, 3, 1, o.hatColor); R(cx, headTop - 1, 1, 1, o.badge); }
  if (o.hat === 'beanie') { R(hl - 1, headTop - 2, hw + 2, 3, o.hatColor); R(hl, headTop - 3, hw, 1, o.hatColor); R(cx, headTop - 4, 2, 1, '#e8f050'); }
  if (o.hat === 'helmet') { R(hl - 1, headTop - 2, hw + 2, 6, o.hatColor); R(hl + 2, headTop + 2, hw - 1, 2, '#8fb8d8'); R(hl + 3, headTop + 2, 2, 1, '#d0e8ff'); }
  if (o.hat === 'hair') { R(hl, headTop - 1, hw, 2, o.hatColor); R(hl, headTop, 1, 3, o.hatColor); R(hl + 2, headTop + 3, hw - 2, 1, '#000000'); }
  if (o.hat === 'crown') { R(hl, headTop - 3, hw, 3, o.hatColor); for (let i = 0; i < hw; i += 3) R(hl + i, headTop - 5, 1, 2, o.hatColor); R(cx, headTop - 2, 1, 1, '#ff4057'); R(hl, headTop + 5, hw, 2, '#e8e8f0'); }
  if (o.extra === 'cape') { R(tl - 3, torsoTop, 3, th + 2, '#5a0a1a'); R(tl - 3, torsoTop, 1, th + 2, '#ffd23f'); R(tl, torsoTop, bw, 1, '#f2f4f8'); }
  if (o.hat === 'peaked') { R(hl - 1, headTop - 3, hw + 3, 3, o.hatColor); R(hl - 1, headTop - 1, hw + 3, 1, '#ffd23f'); R(hl + hw, headTop, 3, 1, '#2b2e36'); R(cx, headTop - 2, 2, 1, '#ffd23f'); R(hl + 1, headTop + 5, hw - 1, 1, '#f2f4f8'); }
  if (o.hat === 'hood') { R(hl - 1, headTop - 2, hw + 1, 4, o.hatColor); R(hl - 1, headTop, 2, 7, o.hatColor); R(hl, headTop - 3, hw - 2, 1, o.hatColor); }
  if (o.hat === 'band') { R(hl, headTop + 1, hw, 1, o.hatColor); R(hl - 2, headTop + 2, 2, 1, o.hatColor); R(hl + 2, headTop + 5, hw - 2, 2, '#4a2f22'); }
  if (o.extra === 'scarf') { R(hl, headTop + 5, hw, 2, '#d0503a'); R(tl - 2, torsoTop, 3, 2, '#d0503a'); R(tl - 3, torsoTop + 2, 2, 1, '#d0503a'); }
  // arms and what they carry
  const ay = torsoTop + (frame === 2 ? 1 : 2);
  if (o.extra === 'bag') {
    if (frame === 2) { D(cx, headTop - 4, 3, '#22252c'); R(cx - 1, headTop - 8, 2, 2, '#3a3e48'); R(cx - 1, headTop - 1, 3, 4, o.shirt); }
    else { D(tl + bw + 2, torsoTop + 6, 3, '#22252c'); R(tl + bw + 1, torsoTop + 2, 2, 2, '#3a3e48'); R(tl + bw - 2, torsoTop + 2, 3, 3, o.shirt); }
  }
  if (o.extra === 'bat') {
    // a big bat: over the shoulder, or swung out in front
    if (frame === 2) { R(cx + 2, ay, 4, 3, o.skin); R(cx + 5, ay, 8, 3, '#a8703a'); R(cx + 5, ay, 8, 1, '#c98d4b'); }
    else { R(tl + bw - 3, torsoTop + 2, 3, 4, o.skin); R(tl + bw - 1, torsoTop - 7, 3, 10, '#a8703a'); R(tl + bw - 1, torsoTop - 7, 1, 10, '#c98d4b'); }
  }
  if (o.extra === 'shield') {
    R(tl + bw + (o.gun ? 4 : 0), torsoTop - 4, 3, th + 6, '#7f9ab8');
    R(tl + bw + (o.gun ? 4 : 0), torsoTop - 4, 1, th + 6, '#b8d0e8');
    R(tl + bw + (o.gun ? 5 : 1), torsoTop - 1, 1, 3, '#f2f4f8');
  }
  if (o.gun) {
    R(cx, ay, 3, 3, o.shirt);
    const len = { pistol: 5, rifle: 9, shotgun: 10, launcher: 11 }[o.gun];
    if (o.gun === 'launcher') { R(cx - 4, ay - 3, len + 2, 4, '#5f6f4a'); R(cx - 4, ay - 3, len + 2, 1, '#8a9a6a'); R(cx + len - 3, ay - 4, 2, 6, '#2b2e36'); }
    else {
      R(cx + 1, ay, len, 2, o.gun === 'shotgun' ? '#3a2a20' : '#30343c');
      if (o.gun === 'shotgun') R(cx + 3, ay + 2, 3, 1, '#6a4a2a');
      R(cx + 3, ay + 2, 2, 2, '#30343c');
    }
  }
  outline(c, x);
  return c;
}

export function drawTurretBase(eye = '#ff4040') {
  const [c, x] = makeCanvas(16, 12);
  const { R, D } = painter(x);
  R(1, 6, 14, 6, '#59606e');
  R(1, 6, 14, 1, '#7c8597');
  D(8, 6, 4, '#6b7385');
  R(6, 3, 4, 2, '#8d96a8');
  R(7, 5, 2, 2, eye);
  for (const px of [3, 12]) R(px, 9, 1, 1, '#2b2e36');
  outline(c, x);
  return c;
}

// --------------------------------------------------------------- items

export function drawItems() {
  const items = {};
  let [c, x] = makeCanvas(9, 9);
  let p = painter(x);
  p.D(4, 4, 3, '#c9ced8');
  for (const [a, b] of [[4, 0], [0, 4], [8, 4], [4, 8]]) p.R(a, b, 1, 1, '#c9ced8');
  p.R(3, 3, 3, 3, '#8d96a8');
  p.R(4, 4, 1, 1, '#2b2e36');
  p.R(3, 2, 2, 1, '#f2f4f8');
  outline(c, x);
  items.scrap = c;

  [c, x] = makeCanvas(9, 8);
  p = painter(x);
  p.R(1, 1, 3, 4, '#ff4057'); p.R(5, 1, 3, 4, '#ff4057'); p.R(0, 2, 9, 3, '#ff4057');
  p.R(2, 5, 5, 1, '#ff4057'); p.R(3, 6, 3, 1, '#ff4057'); p.R(4, 7, 1, 1, '#ff4057');
  p.R(1, 2, 2, 1, '#ffb3be');
  items.heart = c;
  [c, x] = makeCanvas(9, 8);
  x.globalAlpha = 0.35;
  x.drawImage(items.heart, 0, 0);
  items.heartEmpty = c;

  [c, x] = makeCanvas(11, 7);
  p = painter(x);
  p.D(2, 3, 2, '#ffd23f'); p.R(4, 2, 6, 2, '#ffd23f'); p.R(8, 4, 1, 2, '#ffd23f'); p.R(6, 4, 1, 2, '#ffd23f');
  p.R(2, 3, 1, 1, '#7a5a00'); p.R(4, 2, 5, 1, '#fff2a8');
  outline(c, x);
  items.key = c;

  // level map (folded parchment, a route and an X) and compass, for the Gear tab
  [c, x] = makeCanvas(12, 10);
  p = painter(x);
  p.R(0, 1, 4, 9, '#e8d8a8'); p.R(4, 0, 4, 9, '#d8c490'); p.R(8, 1, 4, 9, '#e8d8a8');
  p.R(1, 7, 3, 1, '#7fd8ff'); p.R(3, 4, 1, 3, '#7fd8ff'); p.R(4, 4, 4, 1, '#7fd8ff'); p.R(8, 2, 1, 3, '#7fd8ff');
  p.R(8, 2, 1, 1, '#ff4057'); p.R(10, 2, 1, 1, '#ff4057'); p.R(9, 3, 1, 1, '#ff4057'); p.R(8, 4, 1, 1, '#ff4057'); p.R(10, 4, 1, 1, '#ff4057');
  outline(c, x);
  items.mapIcon = c;
  [c, x] = makeCanvas(11, 11);
  p = painter(x);
  p.D(5, 5, 5, '#c9a040'); p.D(5, 5, 4, '#f2ecd8');
  p.R(5, 1, 1, 4, '#ff4057'); p.R(5, 6, 1, 4, '#4a505e'); p.R(4, 5, 3, 1, '#2b2e36');
  outline(c, x);
  items.compassIcon = c;

  // utility grenades (7x8): frag (olive, pin), stun (pale canister), mustard gas (yellow canister)
  for (const [id, body, band, top] of [['frag', '#5f6f3a', '#3a4426', '#c9ced8'], ['stun', '#d8dcc8', '#4a505e', '#c9ced8'], ['gas', '#b8c840', '#5a5a20', '#8d96a8']]) {
    [c, x] = makeCanvas(7, 8);
    p = painter(x);
    if (id === 'frag') { p.D(3, 5, 2, body); p.R(2, 4, 3, 1, band); p.R(2, 1, 3, 2, top); p.R(5, 0, 1, 2, '#ffd23f'); }
    else { p.R(1, 2, 5, 6, body); p.R(1, 4, 5, 1, band); p.R(2, 0, 3, 2, top); p.R(2, 3, 1, 1, '#ffffff'); }
    outline(c, x);
    items[id + 'Util'] = c;
  }

  for (const open of [0, 1]) {
    [c, x] = makeCanvas(16, 14);
    p = painter(x);
    if (open) { p.R(1, 0, 14, 4, '#7a4520'); p.R(2, 1, 12, 2, '#3a2010'); }
    else { p.R(1, 2, 14, 4, '#a8642c'); p.R(1, 2, 14, 1, '#d08a48'); }
    p.R(1, 6, 14, 8, '#8e5226');
    p.R(1, 9, 14, 1, '#5e3416');
    p.R(7, open ? 7 : 5, 2, 3, '#ffd23f');
    p.R(1, 6, 1, 8, '#5e3416'); p.R(14, 6, 1, 8, '#5e3416');
    outline(c, x);
    items[open ? 'chestOpen' : 'chest'] = c;
  }

  // golden chest (holds an Item)
  for (const open of [0, 1]) {
    [c, x] = makeCanvas(16, 14);
    p = painter(x);
    if (open) { p.R(1, 0, 14, 4, '#a87a18'); p.R(2, 1, 12, 2, '#3a2a08'); }
    else { p.R(1, 2, 14, 4, '#ffd23f'); p.R(1, 2, 14, 1, '#fff2a8'); }
    p.R(1, 6, 14, 8, '#e0a820');
    p.R(1, 9, 14, 1, '#8a6410');
    p.R(7, open ? 7 : 5, 2, 3, '#ff4057');
    p.R(1, 6, 1, 8, '#8a6410'); p.R(14, 6, 1, 8, '#8a6410');
    p.R(3, 11, 1, 1, '#fff2a8'); p.R(11, 7, 1, 1, '#fff2a8');
    outline(c, x);
    items[open ? 'chestGoldOpen' : 'chestGold'] = c;
  }

  // blueprint: a rolled blue sheet with a white gun outline
  [c, x] = makeCanvas(12, 10);
  p = painter(x);
  p.R(0, 1, 12, 8, '#2a5aa8'); p.R(0, 1, 12, 1, '#4a7ad0'); p.R(0, 1, 2, 8, '#1a3a78');
  p.R(3, 3, 7, 2, '#d8e8ff'); p.R(4, 5, 2, 2, '#d8e8ff'); p.R(9, 3, 1, 1, '#2a5aa8');
  outline(c, x);
  items.blueprint = c;

  // Item orb: a glowing golden paw token
  [c, x] = makeCanvas(10, 10);
  p = painter(x);
  p.D(5, 5, 4, '#ffd23f'); p.D(5, 5, 3, '#fff2a8');
  p.R(4, 5, 3, 3, '#a87a18'); p.R(3, 3, 1, 1, '#a87a18'); p.R(5, 2, 1, 1, '#a87a18'); p.R(7, 3, 1, 1, '#a87a18');
  outline(c, x);
  items.itemOrb = c;


  return items;
}

// Armour piece icons (10x9) in a set's colours.
export function drawArmor(set) {
  const out = {};
  const shapes = {
    head: (R) => { R(2, 1, 6, 2, set.color); R(1, 3, 8, 3, set.color); R(1, 6, 2, 2, set.dark); R(7, 6, 2, 2, set.dark); R(3, 2, 3, 1, set.accent); R(3, 4, 4, 1, set.dark); },
    // a jacket/vest seen from the front: wide shoulders with short sleeves, a
    // V neck, narrower waist and a belt, so it can't be mistaken for legs
    body: (R) => { R(2, 0, 2, 1, set.color); R(6, 0, 2, 1, set.color); R(0, 1, 10, 3, set.color); R(0, 3, 2, 2, set.dark); R(8, 3, 2, 2, set.dark); R(2, 1, 6, 8, set.color); R(4, 0, 2, 3, set.dark); R(4, 3, 1, 1, set.dark); R(2, 7, 6, 1, set.dark); R(5, 7, 1, 1, set.accent); R(3, 4, 1, 2, set.accent); R(6, 4, 1, 2, set.accent); },
    legs: (R) => { R(1, 0, 8, 2, set.dark); R(1, 2, 3, 7, set.color); R(6, 2, 3, 7, set.color); R(2, 3, 1, 3, set.accent); },
    feet: (R) => { R(1, 1, 3, 5, set.color); R(6, 1, 3, 5, set.color); R(0, 6, 4, 3, set.dark); R(6, 6, 4, 3, set.dark); R(2, 2, 1, 2, set.accent); R(7, 2, 1, 2, set.accent); },
  };
  for (const [slot, fn] of Object.entries(shapes)) {
    const [c, x] = makeCanvas(10, 9);
    fn(painter(x).R);
    outline(c, x);
    out[slot] = c;
  }
  return out;
}

// An ammo box with a stripe in the gun's colour.
export function drawAmmo(color) {
  const [c, x] = makeCanvas(9, 9);
  const p = painter(x);
  p.R(1, 0, 1, 3, '#ffd27a'); p.R(3, 0, 1, 3, '#ffd27a'); p.R(5, 0, 1, 3, '#ffd27a'); p.R(7, 0, 1, 3, '#ffd27a');
  p.R(1, 0, 1, 1, '#b07a3a'); p.R(3, 0, 1, 1, '#b07a3a'); p.R(5, 0, 1, 1, '#b07a3a'); p.R(7, 0, 1, 1, '#b07a3a');
  p.R(0, 3, 9, 6, '#4f5a3a');
  p.R(0, 3, 9, 1, '#6f7a4a');
  p.R(0, 5, 9, 2, color);
  outline(c, x);
  return c;
}

// Tint a white-on-dark sprite to a colour.
export function tinted(src, color) {
  const [c, x] = makeCanvas(src.width, src.height);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(src, 0, 0);
  const [o, ox] = makeCanvas(src.width + 2, src.height + 2);
  ox.drawImage(c, 1, 1);
  outline(o, ox);
  return o;
}

// ------------------------------------------------------------- level art

// Cheap deterministic noise so tiles have texture without randomness.
const n2 = (a, b) => ((Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1 + 1) % 1;

// Dungeon back wall: rough stone blocks in uneven courses. v picks one of four
// variants so the wall doesn't repeat in a tidy grid (no optical-illusion lines).
function dungeonWall(R, th, v) {
  const rows = [[0, 5], [5, 6], [11, 5]];
  rows.forEach(([y, h], r) => {
    const off = Math.floor(n2(v, r + 1) * 9) + 2;
    R(0, y + h - 1, 16, 1, th.backDk); // mortar under the course
    R(off, y, 1, h - 1, th.backDk); // joint between two stones
    R((off + 8) % 16, y, 1, h - 1, th.backDk);
    R((off + 1) % 16, y, Math.min(4, 15 - ((off + 1) % 16)), 1, th.backMid); // lit top edge of a stone
  });
  for (let i = 0; i < 3; i++) R(Math.floor(n2(v + 9, i) * 15), Math.floor(n2(i, v + 3) * 15), 1, 1, th.backDk); // pits in the stone
  if (v === 1) { R(3, 4, 1, 6, th.backDk); R(3, 10, 1, 1, th.backMid); } // a damp streak
  if (v === 2) { R(9, 10, 3, 1, th.moss); R(10, 9, 1, 1, th.moss); } // moss in a crack
  if (v === 3) { R(4, 6, 1, 3, th.metalDk); R(3, 9, 3, 1, th.metalDk); } // an old iron ring
}

// Tile art, indexed by tile code from levelgen.T, plus 9 = dirt with a mossy top.
export function drawTiles(th) {
  const tiles = [];
  const tile = (code, fn) => {
    const [c, x] = makeCanvas(16, 16);
    fn(painter(x).R);
    tiles[code] = c;
  };
  // 0 back wall (drawn behind every open tile); its look depends on the phase
  tile(0, (R) => {
    R(0, 0, 16, 16, th.back);
    const st = th.backStyle || 'brick';
    if (st === 'sky') {
      // open sky over the meadow: a few soft streaks
      R(2, 4, 6, 1, th.backDk); R(9, 11, 5, 1, th.backDk); R(3, 5, 3, 1, '#d8f0fa');
    } else if (st === 'awning') {
      // soft canvas stripes running top to bottom; no per-tile lines, which
      // used to form a bright grid that flickered like an optical illusion
      R(0, 0, 8, 16, th.backMid || th.backDk);
    } else if (st === 'stone') {
      R(0, 7, 16, 1, th.backDk); R(0, 15, 16, 1, th.backDk); R(7, 0, 1, 7, th.backDk); R(3, 8, 1, 7, th.backDk); R(12, 8, 1, 7, th.backDk);
    } else if (st === 'dungeon') {
      dungeonWall(R, th, 0);
    } else {
      R(0, 7, 16, 1, th.backDk); R(0, 15, 16, 1, th.backDk); R(5, 0, 1, 7, th.backDk); R(12, 8, 1, 7, th.backDk);
    }
  });
  // 1 rock: solid and undiggable; hedges, crates, stone or marble by phase
  const rockArt = (R) => {
    R(0, 0, 16, 16, th.rock);
    const st = th.rockStyle || 'stone';
    if (st === 'hedge') {
      for (let i = 0; i < 9; i++) R(Math.floor(n2(i, 4) * 13), Math.floor(n2(i, 5) * 13), 3, 3, th.rockDk);
      for (let i = 0; i < 7; i++) R(Math.floor(n2(i, 6) * 14), Math.floor(n2(i, 9) * 14), 2, 2, th.rockHi);
    } else if (st === 'crate') {
      R(0, 0, 16, 1, th.rockHi); R(0, 15, 16, 1, th.rockDk); R(0, 0, 1, 16, th.rockHi); R(15, 0, 1, 16, th.rockDk);
      R(1, 5, 14, 1, th.rockDk); R(1, 10, 14, 1, th.rockDk);
      for (let i = 1; i < 15; i++) R(i, i, 1, 1, th.rockDk);
    } else if (st === 'block') {
      R(0, 0, 16, 1, th.rockHi); R(0, 7, 16, 1, th.rockDk); R(0, 15, 16, 1, th.rockDk); R(8, 0, 1, 7, th.rockDk); R(3, 8, 1, 7, th.rockDk);
      R(1, 1, 6, 1, th.rockHi); R(4, 9, 8, 1, th.rockHi);
    } else if (st === 'rough') {
      // rough-hewn dungeon stone: two uneven courses, chipped edges, a little moss
      R(0, 0, 16, 1, th.rockHi); R(0, 6, 16, 1, th.rockDk); R(0, 15, 16, 1, th.rockDk);
      R(6, 0, 1, 6, th.rockDk); R(11, 7, 1, 8, th.rockDk); R(2, 7, 1, 8, th.rockDk);
      R(1, 1, 4, 1, th.rockHi); R(7, 1, 3, 1, th.rockHi); R(3, 8, 6, 1, th.rockHi); R(12, 8, 3, 1, th.rockHi);
      for (let i = 0; i < 4; i++) R(Math.floor(n2(i, 4) * 14), Math.floor(n2(i, 5) * 14), 2, 1, th.rockDk);
      R(13, 5, 3, 1, th.moss || th.grassDk); R(0, 14, 2, 1, th.moss || th.grassDk);
    } else {
      for (let i = 0; i < 7; i++) R(Math.floor(n2(i, 4) * 13), Math.floor(n2(i, 5) * 13), 3, 2, th.rockDk);
      for (let i = 0; i < 4; i++) R(Math.floor(n2(i, 6) * 14), Math.floor(n2(i, 9) * 14), 2, 1, th.rockHi);
    }
  };
  tile(1, rockArt);
  // 11 blank room: solid, in the same colour as the dark background around the level
  tile(11, (R) => R(0, 0, 16, 16, th.rockDk));
  // 12 secret brick: rock that looks a little off (a faint seam and a lighter edge); shoot it
  tile(12, (R) => {
    rockArt(R);
    R(0, 0, 16, 1, th.rockHi); R(0, 0, 1, 16, th.rockHi); R(0, 15, 16, 1, th.rockDk); R(15, 0, 1, 16, th.rockDk);
    R(4, 3, 1, 3, th.rockDk); R(5, 6, 1, 2, th.rockDk); R(6, 8, 2, 1, th.rockDk); R(8, 9, 1, 3, th.rockDk);
    R(11, 4, 2, 1, th.rockHi);
  });
  // 2 dirt: diggable by everyone
  const dirt = (R) => {
    R(0, 0, 16, 16, th.dirt);
    for (let i = 0; i < 12; i++) R(Math.floor(n2(i, 7) * 15), Math.floor(n2(i, 8) * 15), 2, 1, th.dirtDk);
    R(3, 9, 2, 2, th.dirtDk);
  };
  tile(2, dirt);
  tile(9, (R) => {
    dirt(R);
    R(0, 0, 16, 3, th.grass);
    R(0, 3, 16, 1, th.grassDk);
    for (let i = 0; i < 16; i += 3) R(i, 3, 1, 2, th.grass);
  });
  // 3 clay: only strong diggers
  tile(3, (R) => {
    R(0, 0, 16, 16, th.clay);
    for (let y = 2; y < 16; y += 5) R(0, y, 16, 1, th.clayDk);
    for (let i = 0; i < 5; i++) R(Math.floor(n2(i, 11) * 14), Math.floor(n2(i, 12) * 14), 2, 2, th.clayDk);
  });
  // 10 concrete: Castle and Dungeon caches, Engineering 20 breaks it
  tile(10, (R) => {
    R(0, 0, 16, 16, '#7c7c84');
    R(0, 0, 16, 1, '#a4a4ac'); R(0, 0, 1, 16, '#96969e'); R(0, 15, 16, 1, '#5a5a62'); R(15, 0, 1, 16, '#5a5a62');
    for (let i = 0; i < 9; i++) R(1 + Math.floor(n2(i, 21) * 14), 1 + Math.floor(n2(i, 22) * 14), 1, 1, i % 3 ? '#66666e' : '#9c9ca4');
    R(4, 5, 1, 1, '#4c4c54'); R(5, 6, 2, 1, '#4c4c54'); R(7, 7, 1, 2, '#4c4c54'); // a hairline crack
    R(3, 12, 2, 2, '#4a3a2a'); R(11, 3, 2, 2, '#4a3a2a'); // rebar ends
  });
  // 4 brick: hand-made rooms
  tile(4, (R) => {
    R(0, 0, 16, 16, th.brickDk);
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 4 : 0;
      for (let col = -1; col < 2; col++) {
        const bx = col * 8 + off;
        R(bx + 1, row * 4 + 1, 7, 3, th.brick);
        R(bx + 1, row * 4 + 1, 7, 1, th.midHi);
      }
    }
  });
  // 5 one-way platform
  tile(5, (R) => {
    R(0, 0, 16, 5, th.plank);
    R(0, 0, 16, 1, th.farHi);
    R(0, 4, 16, 1, th.plankDk);
    R(5, 0, 1, 5, th.plankDk);
    R(11, 0, 1, 5, th.plankDk);
    R(2, 5, 2, 3, th.plankDk);
    R(12, 5, 2, 3, th.plankDk);
  });
  // 6 ladder
  tile(6, (R) => {
    R(2, 0, 2, 16, th.plank);
    R(12, 0, 2, 16, th.plank);
    R(2, 0, 1, 16, th.plankDk);
    R(12, 0, 1, 16, th.plankDk);
    for (let y = 2; y < 16; y += 5) R(4, y, 8, 2, th.plank);
  });
  // 7 locked gate
  tile(7, (R) => {
    R(0, 0, 16, 16, '#1a1220');
    for (let i = 1; i < 16; i += 4) { R(i, 0, 2, 16, th.metal); R(i, 0, 1, 16, '#c9ced8'); }
    R(0, 6, 16, 2, th.metalDk);
    R(6, 9, 4, 4, '#ffb030');
    R(7, 10, 2, 2, '#1a1220');
  });
  // 8 metal block
  tile(8, (R) => {
    R(0, 0, 16, 16, th.metalDk);
    R(1, 1, 14, 14, th.metal);
    for (let i = 2; i < 14; i++) { R(i, i, 2, 1, th.metalDk); R(15 - i, i, 1, 1, th.metalDk); }
    for (const [a, b] of [[2, 2], [13, 2], [2, 13], [13, 13]]) R(a, b, 1, 1, '#c9ced8');
  });
  if (th.backStyle === 'dungeon') {
    // four back-wall variants, picked per tile in game.js
    tiles.back = [0, 1, 2, 3].map((v) => {
      const [c, x] = makeCanvas(16, 16);
      const { R } = painter(x);
      R(0, 0, 16, 16, th.back);
      dungeonWall(R, th, v);
      return c;
    });
  }
  return tiles;
}

// Weapon sprites, facing right; the grip is near the left end.
export function drawWeapons() {
  const specs = {
    revolver: [9, 5, (R) => { R(0, 0, 9, 1, '#6a6f7a'); R(2, 0, 3, 3, '#8d96a8'); R(3, 1, 1, 1, '#4a4f5a'); R(0, 1, 2, 1, '#4a4f5a'); R(0, 2, 2, 3, '#7a4a2a'); R(5, 2, 1, 1, '#2b2e36'); }],
    nine: [8, 5, (R) => { R(0, 0, 8, 2, '#4a4f5a'); R(1, 0, 6, 1, '#8d96a8'); R(1, 2, 2, 3, '#3a3e48'); }],
    fortyfive: [9, 5, (R) => { R(0, 0, 9, 2, '#5a5f6a'); R(1, 0, 7, 1, '#c8ccd6'); R(1, 2, 2, 3, '#6a4a3a'); R(4, 2, 1, 1, '#2b2e36'); }],
    pump: [15, 5, (R) => { R(0, 1, 4, 3, '#6a3a22'); R(4, 1, 11, 2, '#3f444f'); R(5, 0, 9, 1, '#8d96a8'); R(7, 3, 5, 1, '#c0583a'); R(4, 3, 1, 2, '#2b2e36'); }],
    double: [14, 5, (R) => { R(0, 1, 5, 3, '#8e5226'); R(1, 1, 3, 1, '#b07040'); R(5, 0, 9, 1, '#5a5f6a'); R(5, 1, 9, 1, '#4a4f5a'); R(5, 2, 2, 1, '#2b2e36'); R(5, 3, 1, 2, '#2b2e36'); }],
    tommy: [15, 7, (R) => { R(0, 1, 4, 3, '#8e5226'); R(4, 0, 8, 3, '#3f444f'); R(5, 0, 6, 1, '#8d96a8'); R(12, 1, 3, 1, '#2b2e36'); R(6, 3, 4, 4, '#2b2e36'); R(7, 4, 2, 2, '#4a4f5a'); R(11, 3, 1, 2, '#8e5226'); }],
    mpk: [12, 7, (R) => { R(0, 1, 2, 2, '#2b2e36'); R(2, 0, 8, 3, '#4a4f5a'); R(3, 0, 6, 1, '#a0a8b8'); R(10, 1, 2, 1, '#2b2e36'); R(5, 3, 2, 4, '#2b2e36'); R(3, 3, 1, 2, '#3a3e48'); }],
    hunting: [16, 5, (R) => { R(0, 2, 6, 3, '#8e5226'); R(6, 2, 10, 2, '#3f444f'); R(7, 0, 4, 2, '#2b2e36'); R(8, 0, 2, 1, '#8fd3ff'); R(5, 4, 2, 1, '#3a3e48'); }],
    arburst: [14, 6, (R) => { R(0, 1, 3, 3, '#5e4430'); R(3, 0, 8, 3, '#3f444f'); R(4, 0, 6, 1, '#8d96a8'); R(11, 1, 3, 1, '#2b2e36'); R(6, 3, 2, 3, '#2b2e36'); R(4, 3, 1, 2, '#3a3e48'); }],
    arauto: [15, 7, (R) => { R(0, 1, 3, 3, '#2b2e36'); R(3, 0, 9, 3, '#3a4a3a'); R(4, 0, 7, 1, '#7a9a7a'); R(12, 1, 3, 1, '#2b2e36'); R(6, 3, 3, 4, '#2b2e36'); R(4, 3, 1, 2, '#3a3e48'); }],
    rockets: [16, 7, (R) => { R(0, 1, 14, 5, '#5f6f4a'); R(0, 1, 14, 1, '#8a9a6a'); R(14, 0, 2, 7, '#2b2e36'); R(5, 6, 2, 1, '#3a3e48'); R(2, 3, 3, 1, '#ffb030'); }],
    mg: [18, 8, (R) => { R(0, 1, 4, 3, '#3a3e48'); R(4, 0, 9, 4, '#3f444f'); R(5, 0, 7, 1, '#8d96a8'); R(13, 1, 5, 2, '#2b2e36'); R(6, 4, 4, 3, '#5f6f4a'); R(6, 4, 4, 1, '#8a9a6a'); R(14, 3, 1, 5, '#2b2e36'); R(12, 7, 4, 1, '#2b2e36'); }],
  };
  const out = {};
  for (const [k, [w, h, fn]] of Object.entries(specs)) {
    const [c, x] = makeCanvas(w + 2, h + 2);
    x.translate(1, 1);
    fn(painter(x).R);
    x.setTransform(1, 0, 0, 1, 0, 0);
    outline(c, x);
    out[k] = c;
  }
  return out;
}

// Parallax layers, 480 wide and seamless horizontally.
export function drawBackdrop(th) {
  const W = 480, Hh = 272;
  const [far, fx] = makeCanvas(W, Hh);
  const TAU = Math.PI * 2;
  for (let px = 0; px < W; px++) {
    const h = 150 + 22 * Math.sin((px / W) * TAU * 2) + 10 * Math.sin((px / W) * TAU * 5 + 1) + 4 * Math.sin((px / W) * TAU * 13);
    fx.fillStyle = th.far;
    fx.fillRect(px, Math.round(h), 1, Hh);
    fx.fillStyle = th.farHi;
    fx.fillRect(px, Math.round(h), 1, 2);
  }
  if (th.t < 0.5) {
    fx.fillStyle = 'rgba(255,255,255,' + (0.85 - th.t) + ')';
    for (const [cx, cy, w] of [[60, 40, 40], [250, 62, 56], [390, 30, 34]]) {
      fx.fillRect(cx, cy, w, 6);
      fx.fillRect(cx + 6, cy - 5, w - 16, 5);
      fx.fillRect(cx + 12, cy - 9, w - 30, 4);
    }
  }

  const [mid, mx] = makeCanvas(W, Hh);
  const towers = [[20, 34, 95], [120, 22, 130], [200, 40, 80], [300, 26, 115], [400, 36, 100]];
  const base = 196;
  mx.fillStyle = th.mid;
  mx.fillRect(0, base, W, Hh - base);
  for (let px = 0; px < W; px += 12) mx.fillRect(px, base - 5, 7, 5);
  for (const [tx, tw, top] of towers) {
    mx.fillStyle = th.mid;
    mx.fillRect(tx, top, tw, Hh - top);
    for (let px = tx; px < tx + tw; px += 8) mx.fillRect(px, top - 5, 5, 5);
    mx.fillStyle = th.midHi;
    mx.fillRect(tx, top, 2, Hh - top);
    mx.fillStyle = th.window;
    for (let wy = top + 12; wy < base - 8; wy += 22)
      for (let wx = tx + 6; wx < tx + tw - 6; wx += 12) mx.fillRect(wx, wy, 3, 6);
  }
  return { far, mid };
}

export function makeSkyGradient(ctx, th) {
  const g = ctx.createLinearGradient(0, 0, 0, 272);
  g.addColorStop(0, th.skyTop);
  g.addColorStop(1, th.skyBot);
  return g;
}

// Arcana: ingredient icons (8x8) and what you brew (potions are bottles,
// food is a bowl), tinted by recipe.
export function drawArcana(ingredients, recipes) {
  const ingr = {}, brew = {};
  for (const ig of ingredients) {
    const [c, x] = makeCanvas(8, 8);
    const { R, D } = painter(x);
    const col = ig.color;
    switch (ig.id) {
      case 'herb': R(3, 4, 1, 4, '#2f7a2e'); R(1, 2, 3, 2, col); R(4, 1, 3, 2, col); R(2, 5, 2, 1, col); break;
      case 'berry': R(3, 0, 1, 2, '#2f7a2e'); D(2, 5, 2, col); D(5, 5, 2, col); R(1, 4, 1, 1, '#ffb3be'); break;
      case 'mushroom': R(3, 4, 2, 4, '#f2e8d8'); R(1, 1, 6, 3, col); R(2, 0, 4, 1, col); R(2, 2, 1, 1, '#ffffff'); R(5, 1, 1, 1, '#ffffff'); break;
      case 'flower': R(3, 4, 1, 4, '#2f7a2e'); D(3, 2, 2, col); R(3, 2, 1, 1, '#ffd23f'); break;
      case 'root': R(2, 0, 3, 3, col); R(3, 3, 2, 2, col); R(4, 5, 1, 2, col); R(2, 5, 1, 2, col); R(5, 6, 1, 2, col); R(2, 1, 1, 1, '#8a6030'); break;
      case 'moss': D(4, 5, 3, '#2a6a4a'); R(1, 3, 2, 2, col); R(4, 2, 2, 2, col); R(5, 5, 2, 2, col); break;
      case 'moonpetal': R(3, 5, 1, 3, '#5a8a6a'); R(3, 0, 2, 2, col); R(1, 2, 2, 2, col); R(5, 2, 2, 2, col); R(3, 4, 2, 1, col); R(3, 2, 2, 2, '#fff6b0'); R(0, 0, 1, 1, '#ffffff'); R(7, 5, 1, 1, '#ffffff'); break;
    }
    outline(c, x);
    ingr[ig.id] = c;
  }
  for (const r of recipes) {
    const [c, x] = makeCanvas(10, 10);
    const { R, D } = painter(x);
    if (r.kind === 'food') { R(0, 5, 10, 4, '#8a5a30'); R(1, 9, 8, 1, '#6a4020'); R(1, 3, 8, 3, r.color); R(2, 2, 3, 1, r.color); R(2, 3, 2, 1, '#ffffff'); R(3, 0, 1, 2, '#d8d8e0'); R(6, 0, 1, 2, '#d8d8e0'); }
    else { R(4, 0, 2, 2, '#a8784a'); R(3, 2, 4, 1, '#d8e8f0'); D(5, 6, 3, '#d8e8f0'); D(5, 6, 2, r.color); R(4, 5, 1, 1, '#ffffff'); if (r.warp) { R(5, 6, 1, 1, '#ffffff'); R(6, 7, 1, 1, '#1a1220'); R(8, 1, 1, 1, '#ffffff'); R(1, 3, 1, 1, '#ffffff'); } } // teleport potions sparkle
    outline(c, x);
    brew[r.id] = c;
  }
  return { ingr, brew };
}
