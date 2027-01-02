// The opening: Kris's studio logo ("Mac 'n Cheese Productions Presents"),
// then three story scenes before the title screen. Everything is drawn in
// code like the rest of the game. Space, Enter or a click finishes the line
// being typed, then moves to the next one; Esc or holding Space
// for a second skips straight to the title.

import { drawText, drawCentered, textWidth, wrap } from './font.js';
import { drawCritter, drawHuman, makeCanvas } from './art.js';
import { ANIMALS } from './animals.js';
import { SPECIES, HUMANS } from './npcs.js';
import { input } from './input.js';
import { sfx } from './sfx.js';
import { meow, readyCat } from './cat.js';

// Kris's macaroni logo (after Jess's drawing) as 72 x 32 pixel art: run-length pairs of
// (colour 0-4, count as a letter a=1 .. z=26). 0 is the background.
const LOGO_W = 72, LOGO_H = 32;
const LOGO_RLE = '0z0z0z0h3i0z3i0y3m0x3m0u3o0v3o0r3f1e3f0v3f1e3f0o3f1f3e2a0v2a3e1f3f0n3e1f3f2a0v2a3f1f3e0n3f1c3g2b0v2b3g1c3f0n3n4a2c0v2c4a3n0n2a3k4c2c0v2c4c3k2a0o2b3f1c4d2c0t2c4d1c3f2b0p2b4c1g4c2c0t2c4c1g4c2b0p2c4b1g4d2c0r2c4d1g4b2c0p2c4c1g4c2c0r2c4c1g4c2c0q2b4c1g4d2c0p2c4d1g4c2b0r2c4c1g4d2d0l2d4d1g4c2c0s2b4c1h4d2d0j2d4d1h4c2b0t2c4c1h4e2n4e1h4c2c0u2c4c1h4e2l4e1h4c2c0w2b4d1h4h2d4h1h4d2b0x2c4c1j4p1j4c2c0y2c4d1k4j1k4d2c0z0a2c4d1z1d4d2c0z0c2c4d1z1b4d2c0z0e2d4d1x4d2d0z0g2d4e1t4e2d0z0j2d4f1n4f2d0z0n2d4v2d0z0q2f4p2f0z0u2i4d2i0z0z0a2p0z0z0z0v';
const LOGO_COLORS = [null, '#ffc90e', '#ce8410', '#fff200', '#eca810'];
const LOGO_BG = '#300a24';
const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

export const logo = drawLogo;
function drawLogo() {
  const [c, x] = makeCanvas(LOGO_W, LOGO_H);
  let i = 0;
  for (let k = 0; k < LOGO_RLE.length; k += 2) {
    const col = LOGO_COLORS[+LOGO_RLE[k]], n = LOGO_RLE.charCodeAt(k + 1) - 96;
    if (col) {
      x.fillStyle = col;
      for (let j = 0; j < n; j++) x.fillRect((i + j) % LOGO_W, Math.floor((i + j) / LOGO_W), 1, 1);
    }
    i += n;
  }
  return c;
}

// The script (Kris), one line per beat. scene picks the picture.
const BEATS = [
  { scene: 'logo', dur: 5 },
  { scene: 'toil', text: 'For 250,000 years, animals served humans.' },
  { scene: 'toil', text: 'We toiled arduously while our human masters profited from our work.', coins: true },
  { scene: 'kind', text: 'Some were kind...' },
  { scene: 'kind', text: '...but others...', dark: true },
  { scene: 'habitat', text: 'They destroyed our habitat,', dur: 7.5 },
  { scene: 'farm', text: 'tortured us alive for food,' },
  { scene: 'ignore', text: 'and had complete disregard for our lives and feelings.' },
  { scene: 'war', text: 'But for the last 50 years, we animals have been fighting back.' },
  { scene: 'flag', text: "And we've been winning." },
  { scene: 'breach', text: "Just last night, we finally breached the humans' last line of defense." },
  { scene: 'heroes', text: "We're counting on you to end this war and finally bring peace to our kind.", hold: 3.5 },
];
const HOLD_SKIP = 1; // seconds Space must be held to skip the intro
const TYPE_RATE = 38; // letters per second
const FADE = 0.35;

const typeTime = (b) => (b.text ? b.text.length / TYPE_RATE : 0);
const beatLen = (b) => b.dur || typeTime(b) + (b.hold || 2.2);

export class Intro {
  constructor(game) {
    this.g = game;
    readyCat();
    this.i = 0;
    this.t = 0;
    this.logoImg = drawLogo();
    // sprites: the five heroes, other animals, and humans
    const critter = (look) => [0, 1, 2].map((f) => drawCritter(look, f, false));
    this.stars = ANIMALS.map((a) => critter(a.look));
    this.beasts = Object.fromEntries(['pig', 'sheep', 'goat', 'deer', 'squirrel', 'hare', 'mouse', 'boar', 'dog', 'cat', 'rabbit']
      .filter((s) => SPECIES[s]).map((s) => [s, critter(SPECIES[s].look)]));
    const human = (look) => [0, 1].map((f) => drawHuman({ ...look, gun: null }, f));
    const skin = { skin: '#e0b088', skinDk: '#c99470' };
    this.people = {
      farmer: human(HUMANS.farmhand.look),
      gardener: human(HUMANS.gardener.look),
      boss: human({ ...skin, shirt: '#2a2a3a', shirtHi: '#3e3e52', pants: '#22222c', hat: 'hair', hatColor: '#d8c080', extra: 'tie' }),
      chef: human({ ...skin, skin: '#e8b890', shirt: '#f2f2f2', shirtHi: '#ffffff', pants: '#5a5a6a', hat: 'beanie', hatColor: '#ffffff' }),
      guard: human({ ...skin, shirt: '#5d6b82', shirtHi: '#7f8fa8', pants: '#3a4152', hat: 'cap', hatColor: '#4a5568' }),
    };
  }

  get beat() { return BEATS[this.i]; }

  // Returns true once the intro is over.
  update(dt) {
    const b = this.beat;
    this.t += dt;
    this.scroll = (this.scroll || 0) + dt;
    if (input.hit('back')) { meow(); return true; } // Esc: skip it all
    // hold Space to skip straight to the menu (a tap still moves on a line)
    this.hold = input.down('dodge') ? (this.hold || 0) + dt : 0;
    if (this.hold >= HOLD_SKIP) { meow(); return true; }
    if (input.confirm()) {
      if (b.text && this.t < typeTime(b)) this.t = typeTime(b); // finish the line
      else { meow(); return this.next(); } // (Kris: the cat answers every skip)
    } else if (this.t > beatLen(b)) return this.next();
    return false;
  }

  next() {
    this.i++;
    this.t = 0;
    if (this.i >= BEATS.length) return true;
    sfx('select');
    return false;
  }

  draw(ctx, W, H) {
    const b = this.beat, t = this.t;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const S = (img, x, y, flip = false, scale = 1) => this.g.sprite(img, x, y, flip, scale);
    ctx.save();
    this[b.scene](ctx, R, S, t, W, H, b);
    ctx.restore();
    // narration box
    if (b.text) {
      const shown = b.text.slice(0, Math.floor(t * TYPE_RATE));
      ctx.fillStyle = 'rgba(12,6,18,0.82)';
      ctx.fillRect(0, H - 44, W, 44);
      R(0, H - 45, W, 1, '#ffd23f');
      let sc = 2, lines = wrap(b.text, W - 24, 2);
      if (lines.length > 3) { sc = 1; lines = wrap(b.text, W - 24, 1); }
      const lh = sc === 2 ? 12 : 9, top = H - 22 - (lines.length * lh) / 2;
      let left = shown.length;
      lines.forEach((line, k) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length + 1;
        drawText(ctx, part, 12, top + k * lh, '#fff4d8', sc);
      });
    }
    // fade in from black at the start of each beat, out at the end
    const len = beatLen(b);
    const a = Math.max(0, 1 - t / FADE, (t - (len - FADE * 0.6)) / (FADE * 0.6));
    if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; ctx.fillRect(0, 0, W, H); }
    // scrolling banner across the top: hold Space to skip
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, 11);
    const msg = 'HOLD {dodge} TO SKIP TO MENU   *   {dodge}: NEXT LINE   *   ';
    const mw = textWidth(msg), off = ((this.scroll || 0) * 30) % mw;
    for (let x = -off; x < W; x += mw) drawText(ctx, msg, Math.round(x), 2, 'rgba(255,244,216,0.8)', 1, null);
    if (this.hold > 0) R(0, 10, W * Math.min(1, this.hold / HOLD_SKIP), 1, '#ffd23f');
  }

  // ------------------------------------------------------------ scenes

  logo(ctx, R, S, t, W, H) {
    R(0, 0, W, H, LOGO_BG);
    const k = W >= 300 ? 3 : 2, lw = LOGO_W * k, lh = LOGO_H * k;
    const y = Math.round(H / 2 - lh / 2 - 24 - Math.max(0, 1 - t) * 6);
    S(this.logoImg, W / 2 - lw / 2, y, false, k);
    const line = "Mac 'n Cheese Productions", sc = textWidth(line, 2) <= W - 16 ? 2 : 1;
    if (t > 0.6) drawCentered(ctx, line, W / 2, y + lh + 14, '#ffd23f', sc, '#5a2a10');
    if (t > 1.2) drawCentered(ctx, 'Presents', W / 2, y + lh + 14 + 7.5 * sc, '#ffd23f', sc, '#5a2a10');
    if (t > 1.8) { // the dedication (Kris picked the hearts)
      const ded = 'Dedicated to Maz', w = textWidth(ded, 2) + 2, x = Math.round(W / 2 - w / 2), dy = H - 24;
      drawCentered(ctx, ded, W / 2, dy, '#ffb3c7', 2, '#5a1a34');
      for (const hx of [x - 14, x + w + 7]) {
        HEART.forEach((row, j) => [...row].forEach((v, i) => +v && R(hx + i, dy + 2 + j, 1, 1, '#e8607f')));
        R(hx + 1, dy + 3, 1, 1, '#ffc2d0');
      }
    }
  }

  // A sepia field: animals hauling a cart for a human with a whip, forever.
  toil(ctx, R, S, t, W, H, b) {
    const gy = H - 66;
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#d8b888'); sky.addColorStop(1, '#f0d8a8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
    // the sun races across the sky: ages passing
    const sx = ((t * 0.45) % 1) * (W + 60) - 30;
    R(sx - 8, 30 + Math.abs(sx - W / 2) * 0.12, 16, 16, '#fff0c0');
    R(0, gy, W, H - gy, '#a8865a');
    for (let x = -((t * 40) % 24); x < W; x += 24) R(x, gy + 6, 12, 2, '#8e6e46');
    for (let x = -((t * 60) % 40); x < W; x += 40) R(x, gy + 14, 20, 2, '#8e6e46');
    if (!b.coins) {
      const years = Math.min(250000, Math.floor(t * 90000));
      drawCentered(ctx, `${years.toLocaleString('en-US')} years`, W / 2, 14, '#6a4a2a', 2, null);
    }
    const cx = W / 2 + 20, f = Math.floor(t * 8) % 3;
    // cart, rider, whip
    R(cx, gy - 18, 40, 10, '#7a4a22'); R(cx + 2, gy - 20, 36, 2, '#9a6a3a');
    for (const wx of [cx + 6, cx + 30]) { R(wx - 5, gy - 9, 10, 10, '#4a2a12'); R(wx - 1, gy - 5, 2, 2, '#c8a060'); }
    S(this.people.farmer[Math.floor(t * 2) % 2], cx + 12, gy - 42);
    const crack = Math.sin(t * 5) > 0.6;
    ctx.strokeStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(cx + 14, gy - 30);
    ctx.quadraticCurveTo(cx - 10, gy - (crack ? 46 : 38), cx - 30, gy - (crack ? 40 : 22)); ctx.stroke();
    if (crack) drawText(ctx, 'crack!', cx - 44, gy - 52, '#ffffff', 1, '#3a2a1a');
    // rope and the haulers
    R(cx - 60, gy - 12, 60, 1, '#5a3a1a');
    const team = ['pig', 'goat', 'sheep'];
    team.forEach((s, k) => S(this.beasts[s][f], cx - 30 - k * 22, gy - 23));
    // sweat
    if (Math.floor(t * 3) % 2) team.forEach((s, k) => R(cx - 14 - k * 22, gy - 24 + ((t * 20) % 6), 1, 2, '#8fd3ff'));
    if (b.coins) {
      for (let k = 0; k < 6; k++) {
        const ct = (t * 0.9 + k / 6) % 1;
        const x = cx + 20 + Math.sin(k * 2.3) * 14, y = gy - 46 - ct * 40;
        R(x, y, 5, 5, '#ffd23f'); R(x + 1, y + 1, 3, 3, '#e8a820');
        drawText(ctx, '$', x + 1, y, '#8a5a10', 1, null);
      }
      drawText(ctx, 'ka-ching', cx + 32, gy - 66, '#ffd23f', 1, '#5a3a10');
    }
  }

  // Warm and gentle: a farmer petting a dog, a child... then the light goes.
  kind(ctx, R, S, t, W, H, b) {
    const gy = H - 66, dark = b.dark ? Math.min(1, t / 1.6) : 0;
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#ffcf9a'); sky.addColorStop(1, '#ffe8c8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
    R(W - 80, 26, 22, 22, '#fff4d0');
    R(0, gy, W, H - gy, '#7cc45c'); R(0, gy, W, 3, '#5aa840');
    for (let x = 8; x < W; x += 34) { R(x, gy + 10, 2, 2, '#ff8fb0'); R(x + 15, gy + 22, 2, 2, '#ffffff'); }
    const cx = W / 2;
    S(this.people.farmer[0], cx - 44, gy - 23);
    S(this.beasts.dog?.[Math.floor(t * 2) % 2 ? 1 : 0] || this.stars[1][0], cx - 24, gy - 23);
    S(this.people.gardener[0], cx + 20, gy - 23, true);
    S(this.beasts.rabbit?.[0] || this.stars[0][0], cx + 2, gy - 23);
    S(this.stars[0][0], cx + 42, gy - 23, true);
    // floating hearts
    for (let k = 0; k < 7; k++) {
      const ht = (t * 0.5 + k / 7) % 1, x = cx - 50 + k * 17 + Math.sin(t * 2 + k) * 3, y = gy - 30 - ht * 60;
      if (dark > 0.5) break;
      const c = k % 2 ? '#ff5a7a' : '#ff8fa8';
      R(x, y, 2, 2, c); R(x + 3, y, 2, 2, c); R(x, y + 1, 5, 2, c); R(x + 1, y + 3, 3, 1, c); R(x + 2, y + 4, 1, 1, c);
    }
    if (dark > 0) {
      ctx.fillStyle = `rgba(20,8,16,${dark * 0.78})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `rgba(120,0,20,${dark * 0.25})`; ctx.fillRect(0, 0, W, H);
      // a long shadow slides in over everyone
      const sx = W - dark * (W * 0.55);
      ctx.fillStyle = `rgba(0,0,0,${0.7 * dark})`;
      ctx.fillRect(sx, 20, W, gy - 20); ctx.fillRect(sx + 20, 0, 60, 30);
      ctx.beginPath(); ctx.arc(sx + 50, 28, 22, 0, Math.PI * 2); ctx.fill();
      if (dark > 0.8) { R(sx + 40, 24, 4, 2, '#ff3030'); R(sx + 54, 24, 4, 2, '#ff3030'); }
    }
  }

  // A forest in fast-forward: chopped, paved, condo'd.
  habitat(ctx, R, S, t, W, H) {
    // no flashing: the sky just dims slowly from bright day to a dull haze
    const gy = H - 66, day = 1 - Math.min(1, t / 7) * 0.45;
    const sky = `rgb(${Math.round(40 + 120 * day)},${Math.round(50 + 150 * day)},${Math.round(90 + 150 * day)})`;
    R(0, 0, W, gy, sky);
    const smog = Math.min(1, Math.max(0, (t - 3.5) / 2));
    if (smog) { ctx.fillStyle = `rgba(110,100,80,${smog * 0.6})`; ctx.fillRect(0, 0, W, gy); }
    const paved = Math.min(1, Math.max(0, (t - 3) / 1.5));
    R(0, gy, W, H - gy, paved > 0 ? `rgb(${Math.round(90 + 40 * paved)},${Math.round(160 - 40 * paved)},${Math.round(70 + 60 * paved)})` : '#5aa840');
    // trees pop into stumps one by one, fast
    const n = Math.max(6, Math.floor(W / 34)), gone = Math.floor(t * 3.2);
    for (let k = 0; k < n; k++) {
      const x = 14 + k * ((W - 28) / (n - 1)) - 6, last = k === Math.floor(n / 2);
      if (k < gone && !last) {
        if (t < 3.4) { R(x + 3, gy - 5, 6, 5, '#8a5a30'); R(x + 4, gy - 6, 4, 1, '#c89060'); }
        if (k === gone - 1 && t < 3.4) drawText(ctx, 'pop', x - 1, gy - 22, '#ffffff', 1, '#3a2a1a');
      } else {
        R(x + 4, gy - 14, 4, 14, '#7a4a22');
        R(x - 2, gy - 30, 16, 18, '#2f8a3a'); R(x, gy - 34, 12, 6, '#3fa04a');
      }
    }
    // the lumberjack zips back and forth
    if (t < 3.4) {
      const lx = ((Math.floor(t * 3.2) + 0.5) / n) * W, f = Math.floor(t * 20) % 2;
      S(this.people.farmer[f], lx - 12 + Math.sin(t * 40) * 3, gy - 23);
      R(lx + 6, gy - 16, 6, 2, '#c0c8d0'); R(lx + 6, gy - 18, 2, 6, '#7a4a22');
      for (let k = 0; k < 3; k++) R(lx + 10 + Math.random() * 8, gy - 12 - Math.random() * 8, 2, 2, '#c89060');
    }
    // then the city goes up
    if (t > 3.6) {
      const rise = Math.min(1, (t - 3.6) / 1.4);
      const blocks = [[0.05, 70, 26], [0.2, 96, 30], [0.62, 84, 28], [0.78, 110, 34], [0.9, 64, 22]];
      for (const [fx, h, w] of blocks) {
        const x = fx * W, hh = h * rise;
        R(x, gy - hh, w, hh, '#6a6e7a');
        for (let wy = gy - hh + 6; wy < gy - 6; wy += 10) for (let wx = x + 4; wx < x + w - 4; wx += 8) R(wx, wy, 4, 5, '#8fa8c8');
      }
      // smokestack
      const fx = W * 0.4;
      R(fx, gy - 70 * rise, 10, 70 * rise, '#8a5a4a');
      for (let k = 0; k < 5; k++) { const st = (t * 0.6 + k / 5) % 1; ctx.fillStyle = `rgba(80,80,80,${0.6 * (1 - st)})`; ctx.beginPath(); ctx.arc(fx + 5 + st * 30, gy - 74 * rise - st * 40, 4 + st * 10, 0, 7); ctx.fill(); }
      if (t > 5) {
        const bx = W * 0.66;
        R(bx, gy - 54, 64, 26, '#f4f0e0'); R(bx + 30, gy - 28, 3, 28, '#5a5a5a');
        drawText(ctx, 'Luxury', bx + 4, gy - 50, '#c03030', 1, null);
        drawText(ctx, 'condos', bx + 4, gy - 43, '#c03030', 1, null);
        drawText(ctx, 'no pets!', bx + 4, gy - 36, '#2a2a3a', 1, null);
      }
    }
    // the animals end up crammed in the one tree left
    const tx = 14 + Math.floor(n / 2) * ((W - 28) / (n - 1)) - 6;
    const crowd = t > 3.6 ? ['squirrel', 'mouse', 'hare', 'deer'] : ['squirrel'];
    crowd.forEach((s, k) => { if (this.beasts[s]) S(this.beasts[s][0], tx - 18 + k * 10, gy - 44 - (k % 2) * 8, k % 2 === 1); });
    if (t > 4.4) drawText(ctx, '?!', tx + 4, gy - 60, '#ffffff', 1, '#3a2a1a');
    const label = 'Timelapse x10,000';
    R(6, 16, textWidth(label) + 18, 12, 'rgba(0,0,0,0.5)'); // (under the scrolling skip text)
    R(10, 20, 4, 4, '#ff3030');
    drawText(ctx, label, 18, 20, '#ffffff', 1, null);
  }

  // The Nugget-O-Matic: in go chickens, out come nuggets.
  farm(ctx, R, S, t, W, H) {
    const gy = H - 66;
    R(0, 0, W, H, '#5a5e6a');
    for (let x = 0; x < W; x += 32) R(x, 0, 1, gy, '#4e525e');
    R(0, gy, W, H - gy, '#3a3c44');
    const mx = W / 2 - 30, belt = gy - 18;
    // conveyor
    R(0, belt, mx, 6, '#2a2a30');
    for (let x = ((t * 40) % 10) - 10; x < mx; x += 10) R(x, belt + 2, 5, 1, '#6a6a74');
    // chickens squeezed in tiny boxes riding the belt into the machine
    for (let x = ((t * 40) % 34) - 34; x < mx - 10; x += 34) {
      const sq = 1 + Math.sin(t * 12 + x) * 0.08;
      R(x, belt - 14, 18, 14, '#8a7a5a'); R(x + 1, belt - 13, 16, 12, '#b8a888');
      this.chicken(R, x + 2, belt - 11, sq, t + x);
      this.chicken(R, x + 8, belt - 12, sq, t + x + 1);
      drawText(ctx, 'x2', x + 2, belt - 20, '#ffd23f', 1, null);
    }
    // the machine
    const shake = Math.sin(t * 30) * 1;
    R(mx + shake, gy - 64, 60, 64, '#a8302a'); R(mx + 4 + shake, gy - 60, 52, 18, '#d8d0c0');
    drawText(ctx, 'Nugget-', mx + 7 + shake, gy - 57, '#a8302a', 1, null);
    drawText(ctx, 'o-matic', mx + 9 + shake, gy - 50, '#a8302a', 1, null);
    for (let k = 0; k < 4; k++) R(mx + 8 + k * 12 + shake, gy - 36, 6, 4, Math.floor(t * 6 + k) % 2 ? '#ffd23f' : '#5a1a14');
    R(mx + 24 + shake, gy - 24, 12, 8, '#2a2a30');
    drawText(ctx, '3000', mx + 22 + shake, gy - 12, '#ffd23f', 1, null);
    // nuggets pour out into a bucket
    const bx = mx + 70;
    for (let k = 0; k < 5; k++) { const nt = (t * 1.3 + k / 5) % 1; R(mx + 60 + nt * 14, belt - 4 + nt * nt * 14, 4, 3, '#c8883a'); }
    R(bx, gy - 14, 20, 14, '#e8e0d0'); R(bx, gy - 14, 20, 3, '#c83030');
    for (let k = 0; k < 4; k++) R(bx + 2 + k * 4, gy - 17, 4, 3, '#c8883a');
    // a very happy chef
    S(this.people.chef[Math.floor(t * 4) % 2], bx + 22, gy - 23, true);
    if (Math.floor(t * 2) % 2) drawText(ctx, 'mmm!', bx + 26, gy - 34, '#ffffff', 1, '#2a2a30');
    // the sign on the wall
    R(10, 12, 74, 20, '#e8e0c0');
    drawText(ctx, 'Max per box: 1', 14, 15, '#2a2a3a', 1, null);
    drawText(ctx, 'Days since', 14, 23, '#2a2a3a', 1, null);
    drawText(ctx, 'mercy: 0', 58, 23, '#c03030', 1, null);
  }

  chicken(R, x, y, sq, seed) {
    const blink = Math.floor(seed * 3) % 7 === 0;
    R(x, y + 2, 7 * sq, 6, '#f4f0e6');
    R(x + 4, y, 4, 4, '#f4f0e6');
    R(x + 5, y - 1, 2, 1, '#e83030');
    R(x + 8, y + 1, 2, 1, '#ffb030');
    R(x + 6, y + 1, 1, 1, blink ? '#f4f0e6' : '#140c1c');
  }

  // A businessman on his phone, walking past caged animals in the rain.
  ignore(ctx, R, S, t, W, H) {
    const gy = H - 66;
    R(0, 0, W, gy, '#5a6478');
    R(0, gy, W, H - gy, '#4a4a52');
    for (let x = 0; x < W; x += 40) R(x, gy + 8, 24, 2, '#3a3a42');
    // cages
    const cages = [['dog', W * 0.22], ['pig', W * 0.42], ['rabbit', W * 0.62]];
    for (const [s, x] of cages) {
      const fr = this.beasts[s]?.[0] || this.stars[1][0];
      S(fr, x, gy - 23);
      for (let k = 0; k <= 4; k++) R(x - 2 + k * 7, gy - 26, 1, 26, '#9aa0aa');
      R(x - 2, gy - 26, 29, 2, '#9aa0aa');
      // a single tear
      const tt = (t * 0.8 + x * 0.01) % 1;
      R(x + 15, gy - 15 + tt * 6, 1, 2, '#8fd3ff');
    }
    // HELP sign
    const hx = W * 0.62 + 30;
    R(hx, gy - 20, 22, 10, '#e8e0c0'); R(hx + 10, gy - 10, 2, 10, '#7a4a22');
    drawText(ctx, 'help?', hx + 2, gy - 18, '#2a2a3a', 1, null);
    // the man strolls past without looking
    const px = -30 + ((t * 28) % (W + 60));
    S(this.people.boss[Math.floor(t * 4) % 2], px, gy - 23);
    R(px + 15, gy - 17, 3, 5, '#1a1a22'); R(px + 16, gy - 16, 1, 3, '#7fd8ff');
    if (Math.floor(t * 1.5) % 2) drawText(ctx, 'lol', px + 4, gy - 32, '#ffffff', 1, '#2a2a30');
    // rain
    ctx.fillStyle = 'rgba(200,220,255,0.55)';
    for (let k = 0; k < 70; k++) {
      const rx = (k * 53.7 + t * 40) % W, ry = (k * 31.3 + t * 260) % gy;
      ctx.fillRect(Math.round(rx), Math.round(ry), 1, 4);
    }
  }

  // 50 years of war: the heroes charge, humans fall back.
  war(ctx, R, S, t, W, H) {
    const gy = H - 66;
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#2a0e1a'); sky.addColorStop(1, '#a83a1a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
    R(0, gy, W, H - gy, '#2a1a14');
    // distant blasts
    for (let k = 0; k < 4; k++) {
      const bt = (t * 0.7 + k * 0.27) % 1, x = (k * 97 + 40) % W, r = 4 + bt * 18;
      ctx.fillStyle = `rgba(255,${160 - k * 20},40,${0.8 * (1 - bt)})`; ctx.beginPath(); ctx.arc(x, gy - 6, r, Math.PI, 0); ctx.fill();
    }
    const years = Math.min(50, Math.floor(t * 14));
    drawCentered(ctx, `Year ${years} of the war`, W / 2, 12, '#ffd23f', 2, '#3a0a0a');
    const guns = ['revolver', 'arburst', 'mg', 'hunting', 'rockets'];
    const f = Math.floor(t * 9) % 3, adv = (t * 26) % 40;
    this.stars.forEach((fr, k) => {
      const x = 10 + k * 30 + adv, y = gy - 23 - (k % 2) * 2;
      this.g.critter(fr, f, x, y, false, guns[k]);
      if (Math.floor(t * 10 + k) % 3 === 0) R(x + 30, y + 13, 4, 3, '#ffe08a');
    });
    // humans backing off to the right
    for (let k = 0; k < 3; k++) {
      const x = W - 70 + k * 22 + Math.min(40, t * 8);
      S(this.people.guard[Math.floor(t * 6 + k) % 2], x, gy - 23, true);
      if (Math.floor(t * 3 + k) % 2) drawText(ctx, '!', x + 10, gy - 32, '#ffffff', 1, '#3a0a0a');
    }
  }

  // And winning: the paw flag goes up on the hill.
  flag(ctx, R, S, t, W, H) {
    const gy = H - 66;
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#3a6ab0'); sky.addColorStop(1, '#f0b070');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
    ctx.fillStyle = '#4a8a3a'; ctx.beginPath(); ctx.ellipse(W / 2, gy + 30, W * 0.45, 60, 0, Math.PI, 0); ctx.fill();
    R(0, gy, W, H - gy, '#4a8a3a');
    const top = gy - 30, rise = Math.min(1, t / 1.8);
    R(W / 2, top - 50, 2, 50, '#d8d0c0');
    const fy = top - 14 - 34 * rise, wave = Math.sin(t * 6);
    R(W / 2 + 2, fy, 26, 16, '#2a5aa8');
    R(W / 2 + 2 + 26, fy + 2 + wave, 2, 14, '#2a5aa8');
    // a big paw print on the banner
    const px = W / 2 + 10, py = fy + 7;
    R(px + 1, py, 8, 6, '#f4f0e6'); R(px, py + 1, 10, 4, '#f4f0e6');
    for (const [dx, dy] of [[-2, -2], [1, -5], [6, -5], [9, -2]]) R(px + dx, py + dy, 3, 3, '#f4f0e6');
    this.stars.forEach((fr, k) => {
      const x = W / 2 - 66 + k * 28 + (k >= 2 ? 16 : 0), y = top - 18 + Math.abs(k - 2) * 6;
      const jump = rise >= 1 ? Math.abs(Math.sin(t * 5 + k)) * 6 : 0;
      S(fr[0], x, y - jump, k >= 3);
    });
    if (rise >= 1) for (let k = 0; k < 14; k++) {
      const ft = (t * 0.8 + k / 14) % 1, a = k * 2.4, r = ft * 50;
      R(W / 2 + Math.cos(a) * r, 40 + Math.sin(a) * r * 0.6, 2, 2, ['#ffd23f', '#ff6b81', '#7fd8ff', '#9cf0a0'][k % 4]);
    }
  }

  // Last night: the wall blows open and the animals pour in.
  breach(ctx, R, S, t, W, H) {
    const gy = H - 66;
    R(0, 0, W, gy, '#0e1028');
    for (let k = 0; k < 40; k++) R((k * 71.3) % W, (k * 37.9) % (gy - 40), 1, 1, '#c8c8e0');
    R(W - 50, 14, 12, 12, '#e8e8d0');
    // searchlights
    for (let k = 0; k < 2; k++) {
      const a = Math.sin(t * 0.9 + k * 2) * 0.5 - Math.PI / 2, ox = W * (0.35 + k * 0.3), oy = gy - 80;
      ctx.fillStyle = 'rgba(255,255,200,0.12)'; ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a - 0.12) * 200, oy + Math.sin(a - 0.12) * 200); ctx.lineTo(ox + Math.cos(a + 0.12) * 200, oy + Math.sin(a + 0.12) * 200); ctx.fill();
    }
    R(0, gy, W, H - gy, '#1a1a22');
    // the wall
    const wx = W * 0.55, boom = t > 1.2, hole = boom ? Math.min(1, (t - 1.2) * 4) : 0;
    R(wx, gy - 80, W - wx, 80, '#4a4a56');
    for (let y = gy - 80; y < gy; y += 8) for (let x = wx + ((y / 8) % 2) * 8; x < W; x += 16) R(x, y, 15, 7, '#565662');
    for (let x = wx; x < W; x += 16) R(x, gy - 88, 10, 8, '#4a4a56');
    if (hole) {
      ctx.fillStyle = '#0e1028'; ctx.beginPath(); ctx.ellipse(wx + 34, gy - 18, 26 * hole, 24 * hole, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(wx + 34 - 26 * hole, gy - 18, 52 * hole, 18);
      for (let k = 0; k < 6; k++) R(wx + 10 + k * 9, gy - 4 - (k % 3) * 2, 6, 4, '#3a3a46');
    }
    if (t > 1.1 && t < 1.8) {
      const e = (t - 1.1) / 0.7;
      ctx.fillStyle = `rgba(255,200,80,${1 - e})`; ctx.beginPath(); ctx.arc(wx + 34, gy - 18, 10 + e * 60, 0, 7); ctx.fill();
      drawText(ctx, 'KA-BOOM', wx + 6, gy - 70 - e * 10, '#ffd23f', 2, '#5a1a0a');
    }
    // the heroes charge through the gap
    if (boom) {
      const f = Math.floor(t * 9) % 3;
      this.stars.forEach((fr, k) => {
        const x = -30 + (t - 1.4) * 70 - k * 26;
        if (x > -30 && x < wx + 30) S(fr[f], x, gy - 23); // and vanish through the hole
      });
    }
  }

  // The five heroes at sunrise: it's up to you.
  heroes(ctx, R, S, t, W, H) {
    const gy = H - 66;
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#2a2a5a'); sky.addColorStop(0.6, '#d8705a'); sky.addColorStop(1, '#ffd27a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
    const sunY = gy - Math.min(30, t * 10);
    ctx.fillStyle = 'rgba(255,240,180,0.35)'; ctx.beginPath(); ctx.arc(W / 2, sunY, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.arc(W / 2, sunY, 24, 0, 7); ctx.fill();
    // the stronghold, black against the dawn
    R(0, gy - 26, W, 26, '#1a1020');
    for (let x = 0; x < W; x += 14) R(x, gy - 32, 8, 6, '#1a1020');
    R(W * 0.15, gy - 70, 30, 44, '#1a1020'); R(W * 0.75, gy - 60, 26, 34, '#1a1020');
    R(0, gy, W, H - gy, '#2a1a24');
    const guns = ['revolver', 'arburst', 'mg', 'hunting', 'rockets'];
    this.stars.forEach((fr, k) => {
      const x = W / 2 - 128 + k * 52, y = gy - 46 + Math.abs(k - 2) * 2;
      this.g.critter(fr, Math.floor(t * 2 + k) % 4 === 0 ? 1 : 0, x, y, k > 2, guns[k], 2);
    });
  }
}
