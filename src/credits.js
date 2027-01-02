// The credits (Kris): they roll when the Human King falls, and from the
// Credits button in Options on the title screen. Change who is credited here.
import { ANIMALS, HOSTAGES, SHOPKEEPER } from './animals.js';
import { ENEMIES, PHASE_BOSS } from './enemies.js';
import { drawCentered } from './font.js';
import { mix, hash } from './gfx/core.js';
import { logo } from './intro.js';

export const CREDITS = [
  // [what, [who, a note if there is one], ...]
  ['Director', ['KD']],
  ['Dev', ['Claude']],
  ['Music', ['Pale Child', 'Open World and Shop Theme'], ['Claude']],
  ['Cat Noises', ['Babylon']],
  ['Noodle Art', ['Jess']],
];
const SPEED = 17, GROUND = 44; // pixels a second, height of the strip the heroes walk on
const GOLD = '#ffd23f', INK = '#ffffff', SOFT = '#e8d8c8';

export class Credits {
  constructor(g) {
    this.g = g;
    this.t = 0;
    const S = g.sprites, rows = [], add = (h, draw) => rows.push({ h, draw });
    const row = (ctx, cx, y, list) => list.forEach(([img, name], i) => {
      const x = cx + (i - (list.length - 1) / 2) * 74;
      g.sprite(img, Math.round(x - img.width / 2), y + 28 - img.height, false, 1);
      drawCentered(ctx, name, x, y + 34, INK);
    });
    add(46, (c, x, y) => drawCentered(c, 'Last Stronghold', x, y, GOLD, 4, '#5a2a10'));
    for (const [what, ...people] of CREDITS) {
      add(11, (c, x, y) => drawCentered(c, what, x, y, GOLD));
      for (const [who, note] of people) add(note ? 32 : 22, (c, x, y) => { drawCentered(c, who, x, y, INK, 3); if (note) drawCentered(c, note, x, y + 19, SOFT); });
      add(13, () => {});
    }
    const cast = (title, lines) => {
      add(18, (c, x, y) => drawCentered(c, title, x, y, GOLD));
      for (const l of lines) add(52, (c, x, y) => row(c, x, y, l));
      add(10, () => {});
    };
    cast('The animals', [ANIMALS.map((a) => [S.animals[a.id][0], a.name]), [...HOSTAGES, SHOPKEEPER].map((h) => [S.hostages[h.id][0], h.name])]);
    const boss = PHASE_BOSS.map((id) => [S.humans[id][0], ENEMIES[id].name.replace(/^The /, '').replace('Captain of the Guard', 'Guard Captain')]);
    cast('The humans', [boss.slice(0, 3), boss.slice(3)]);
    const art = logo();
    add(66, (c, x, y) => { c.drawImage(art, Math.round(x - art.width / 2), y); drawCentered(c, "Mac 'n Cheese Productions", x, y + art.height + 8, GOLD); });
    add(30, (c, x, y) => drawCentered(c, 'Thank you for playing!', x, y, INK, 2));
    this.rows = rows;
    this.len = rows.reduce((n, r) => n + r.h, 0);
  }

  // How far the roll is, 0 to 1.
  get done() { return Math.min(1, (this.t * SPEED) / (this.len + 200)); }

  update(dt, skip) {
    this.t += dt;
    return this.done >= 1 || (skip && this.t > 0.6);
  }

  draw(ctx, W, H) {
    const g = this.g, t = this.t, k = this.done, gy = H - GROUND;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    // the night over the fallen fortress slowly turns into morning
    const sky = ctx.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, mix('#140c28', '#3a5a98', k));
    sky.addColorStop(1, mix('#3a2040', '#d8845a', k));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, gy);
    ctx.globalAlpha = Math.max(0, 1 - k * 1.6);
    for (let i = 0; i < 60; i++) R(hash(i, 1) * W, hash(i, 2) * gy * 0.8, 1, 1, i % 4 ? '#b8b0d8' : '#fff0c8');
    ctx.globalAlpha = 1;
    // what is left of the stronghold, drifting past
    const far = mix('#1e1430', '#6a4a68', k), near = mix('#150e22', '#4a3448', k), flag = mix('#6a4a2a', '#b88a3a', k);
    for (let i = -1; i < W / 90 + 1; i++) {
      const o = (t * 4) % 90, n = i + Math.floor((t * 4) / 90), x = i * 90 - o, h = 26 + hash(n, 5) * 34;
      R(x + 8, gy - h, 30, h, far);
      for (let b = 0; b < 30; b += 8) if (hash(n, b) > 0.35) R(x + 8 + b, gy - h - 4, 5, 4, far); // battlements, some knocked off
      R(x, gy - 14 - hash(n, 7) * 8, 90, 24, far);
      if (((n % 3) + 3) % 3 === 0) { R(x + 22, gy - h - 22, 1, 20, near); R(x + 23, gy - h - 21 + Math.round(Math.sin(t * 2)), 14, 8, flag); R(x + 28, gy - h - 18 + Math.round(Math.sin(t * 2)), 4, 3, '#8a4a1a'); }
    }
    // the roll
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, gy);
    ctx.clip();
    let y = Math.round(gy - t * SPEED + 20);
    for (const r of this.rows) {
      ctx.globalAlpha = Math.max(0, Math.min(1, (gy - 14 - y) / 26)); // fades in above the heroes' heads
      if (y > -r.h && ctx.globalAlpha > 0) r.draw(ctx, W / 2, y);
      y += r.h;
    }
    ctx.restore();
    // the five heroes walking home
    R(0, gy, W, GROUND, mix('#241a2c', '#5a7a3a', k));
    R(0, gy, W, 3, mix('#3a2c44', '#8ab04a', k));
    for (let i = 0; i < W / 14 + 2; i++) { const s = (t * 26) % 14, n = i + Math.floor((t * 26) / 14); R(i * 14 - s, gy + 8 + hash(n, 3) * 30, 3, 1, mix('#1a1222', '#3e5a2a', k)); }
    ANIMALS.forEach((a, i) => g.sprite(g.sprites.animals[a.id][Math.floor(t * 6 + i * 0.7) % 2 ? 1 : 2], Math.round(W / 2 - 92 + i * 40), gy - 14, false, 1));
    drawCentered(ctx, 'Enter to skip', W - 34, H - 9, SOFT);
  }
}
