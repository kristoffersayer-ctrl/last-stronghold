// Guns you put down (Kris): drag one from the Pack tab onto the game screen and
// it lands at your feet, with its magazine, ammo and attachments. Walk over one
// to take it. Nobody took it when you move on? Then it's back in your pack.
// In co-op everyone sees the same ones, and the host decides who gets it, so a
// gun never ends up with two players. Messages: drop (here it is), take (may I
// have it, to the host) and gave (who got it, from the host).
// Positions: the gun's box in a level, its foot point in the open world.
import { GUN, maxAmmo, magSize, shortName, slotOf } from './loot.js';
import { COLORS, num, int, r1 } from './coop.js';
import { drawCentered } from './font.js';
import { sfx } from './sfx.js';

const FITS = ['ext', 'scope', 'grip']; // attachments, in the order of their bits in a message
const MOST = 40; // guns lying around at once

export class Drops {
  constructor(g) { this.g = g; this.list = []; }

  get me() { return this.g.coop?.me ?? 0; }
  get town() { return this.g.state !== 'play'; }

  // Is the game screen free to drop something on?
  get can() {
    const g = this.g;
    if (!g.run || g.dialog || g.paused) return false;
    return g.state === 'map' ? !g.sandbox.fun.busy : g.state === 'play' && !g.mapView && !g.player.down;
  }

  drop(id) {
    const g = this.g, run = g.run, p = g.player, i = GUN[id] && slotOf(id);
    if (!run?.guns[id]) return;
    if (!this.can || this.list.length >= MOST) return g.log("You can't drop a gun right now.", '#ff9a9a');
    if (g.ownedGuns().length < 2) { sfx('hit'); return g.log(`The ${GUN[id].name} is your last gun, so you hold on to it.`, '#ff9a9a'); }
    const at = this.town ? { x: g.sandbox.player.x, y: g.sandbox.player.y } : { x: p.x + 1, y: p.y + p.h - 8 };
    const d = { k: Math.floor(Math.random() * 1e9), by: this.me, color: COLORS[this.me], run, gun: id, st: { ...run.guns[id] }, ammo: run.ammo[id] || 0, ...at, w: 8, h: 8, vx: 0, vy: 0, delay: 0, held: true };
    delete run.guns[id];
    delete run.ammo[id];
    if (run.slots[i] === id) run.slots[i] = g.ownedGuns().find((o) => slotOf(o) === i) ?? null;
    if (run.gun === id) { run.gun = run.slots[i] || run.slots.find(Boolean); if (p) Object.assign(p, { reload: null, burst: 0 }); }
    this.list.push(d);
    g.coop?.emit('drop', this.news(d));
    g.log(`You drop your ${GUN[id].name}${g.coop ? '. A teammate can walk over it to take it' : ''}. Step off and back on to pick it up again.`, GUN[id].color);
    sfx('toss');
    g.changed();
  }

  // ------------------------------------------------------------ every step

  update(dt) {
    const g = this.g, town = this.town, p = town ? g.sandbox.player : g.player;
    if (town ? g.state !== 'map' || g.sandbox.fun.busy : p.down) return;
    for (const d of [...this.list]) {
      if (!town) { d.vy = Math.min(420, d.vy + 900 * dt); g.moveBody(d, dt); }
      d.delay -= dt;
      const on = town ? Math.hypot(p.x - d.x, p.y - d.y) < 9 : p.x < d.x + d.w && p.x + p.w > d.x && p.y < d.y + d.h && p.y + p.h > d.y;
      if (!on) { d.held = false; continue; }
      if (d.held || d.delay > 0) continue;
      d.delay = 1; // (a guest asks again if no answer came)
      if (!this.useful(d)) { if (!d.told) { d.told = true; g.log(`You already have ${/^[AM]/.test(GUN[d.gun].name) ? 'an' : 'a'} ${GUN[d.gun].name} with plenty of ammo, so you leave this one.`, '#c9ced8'); } continue; }
      if (!g.coop || g.coop.host) this.give(d, this.me); else g.coop.emit('take', { k: d.k });
    }
  }

  // You don't have it yet, or it brings an attachment for yours, or you have room for at least half its rounds.
  useful(d) {
    const run = this.g.run, st = run.guns[d.gun];
    return !st || FITS.some((f) => d.st[f] && !st[f]) || (d.ammo + d.st.mag > 0 && maxAmmo(d.gun) - (run.ammo[d.gun] || 0) >= (d.ammo + d.st.mag) / 2);
  }

  // Host (or playing alone): it goes to player number `to`, and to nobody else.
  give(d, to) {
    this.g.coop?.emit('gave', { k: d.k, to });
    this.arrive(d, to);
  }

  arrive(d, to) {
    const g = this.g, q = g.coop?.mates.get(to), w = GUN[d.gun];
    this.list.splice(this.list.indexOf(d), 1);
    if (to !== this.me) return q && g.log(`${g.coop.nameOf(q)} took the ${w.name}.`, q.color);
    const had = !!g.run.guns[d.gun], p = this.town ? null : g.player;
    this.take(d);
    if (p) g.popup(w.name, p.x + 5, p.y - 12, w.color);
    g.log(had ? `Another ${w.name}. You take its rounds and any attachments yours lacks.` : `You pick up the ${w.name}, with its ammo and attachments.`, w.color);
    sfx(had ? 'pickup' : 'rare');
  }

  // Into your pack with everything on it. Your own copy keeps what it has.
  take({ gun: id, st, ammo }) {
    const g = this.g, run = g.run, mine = run.guns[id];
    let rounds = (run.ammo[id] || 0) + ammo;
    if (mine) {
      for (const f of FITS) if (st[f]) mine[f] = true;
      rounds += st.mag;
    } else { g.addGun(id); run.guns[id] = { ...st }; }
    const now = run.guns[id], spare = Math.max(0, now.mag - magSize(run, id)); // (another armour set's bigger magazine)
    now.mag -= spare;
    run.ammo[id] = Math.min(maxAmmo(id), rounds + spare);
    g.changed();
  }

  // ------------------------------------------------------------ moving on

  // Leaving this place: what you dropped and nobody took comes along. (Not if
  // the run was put back to an earlier moment: you have it there already.)
  settle() {
    const mine = this.mine();
    this.list = [];
    for (const d of mine) { this.take(d); this.g.log(`Nobody took your ${GUN[d.gun].name}, so you have it back.`, GUN[d.gun].color); }
  }
  mine() { return this.list.filter((d) => d.by === this.me && d.run === this.g.run); }

  // The run as it would be with your dropped guns back, for a page reload.
  saved() {
    const g = this.g, run = g.run, mine = this.mine();
    if (!mine.length) return run;
    g.run = structuredClone(run);
    try { for (const d of mine) this.take(d); return g.run; } finally { g.run = run; }
  }

  // ------------------------------------------------------------ co-op

  news(d) { return { k: d.k, by: d.by, g: d.gun, s: [d.st.mag, FITS.reduce((n, f, i) => n | (d.st[f] ? 1 << i : 0), 0), d.ammo], x: r1(d.x), y: r1(d.y) }; }

  // Someone else's, as told. by: their player number, or -1 if they left.
  add(m, by) {
    if (!m || !Object.hasOwn(GUN, m.g) || !Number.isInteger(m.k) || this.list.length >= MOST || this.list.some((d) => d.k === m.k)) return null;
    const s = Array.isArray(m.s) ? m.s : [], fits = int(s[1], 0, 7), st = { mag: int(s[0], 0, Math.round(GUN[m.g].ext * 1.5)) };
    FITS.forEach((f, i) => { st[f] = !!(fits & (1 << i)); });
    const d = { k: m.k, by, color: COLORS[by] || '#c9ced8', gun: m.g, st, ammo: int(s[2], 0, maxAmmo(m.g)), x: num(m.x), y: num(m.y), w: 8, h: 8, vx: 0, vy: 0, delay: 0.35, held: false };
    this.list.push(d);
    return d;
  }

  hear(m, q) {
    const g = this.g;
    if (m.t === 'drop') {
      const d = this.add(m, q.i);
      if (d) { g.log(`${g.coop.nameOf(q)} dropped their ${GUN[d.gun].name}. Walk over it to take it.`, q.color); sfx('toss', 1, 0.6); }
      return;
    }
    const d = this.list.find((o) => o.k === m.k);
    if (!d) return; // (someone was quicker)
    if (m.t === 'take') { if (g.coop.host) this.give(d, q.i); } else if (m.f === 0) this.arrive(d, int(m.to, 0, 3));
  }

  // For someone who joins: everything lying around.
  state() { return this.list.map((d) => this.news(d)); }
  // (mine: the ones you dropped yourself before you lost the connection)
  load(list, mine = []) {
    for (const m of Array.isArray(list) ? list : []) {
      const d = this.add(m, int(m?.by, -1, 3));
      if (d && mine.includes(d.k)) Object.assign(d, { by: this.me, color: COLORS[this.me], run: this.g.run });
    }
  }
  gone(i) { for (const d of this.list) if (d.by === i) d.by = -1; } // still there for whoever wants it

  // ------------------------------------------------------------ on screen

  // (x, y): the middle of its bottom edge, on the canvas.
  drawGun(ctx, d, x, y) {
    const img = this.g.sprites.weapons[d.gun];
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = GUN[d.gun].color;
    ctx.fillRect(Math.round(x - 9), Math.round(y - 11), 18, 11);
    ctx.globalAlpha = 1;
    ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - 2 - img.height));
    if (this.g.coop) drawCentered(ctx, d.by === this.me ? 'YOURS' : d.by < 0 ? shortName(d.gun).toUpperCase() : `FROM P${d.by + 1}`, Math.round(x), Math.round(y - 20), d.color);
  }
  drawLevel(ctx, vis) { for (const d of this.list) if (vis(d)) this.drawGun(ctx, d, d.x + 4, d.y + 9); }
  drawList(ctx, ox, oy) { return this.list.map((d) => ({ y: d.y - 1, f: () => this.drawGun(ctx, d, d.x + ox, d.y + oy) })); }

  // While you drag a gun from the pack: where to let go.
  drawHint(ctx, W, H) {
    if (!this.can) return;
    ctx.strokeStyle = 'rgba(255,210,63,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
    ctx.fillStyle = 'rgba(20,12,28,0.75)';
    ctx.fillRect(Math.round(W / 2 - 38), H - 52, 76, 11);
    drawCentered(ctx, 'DROP GUN HERE', W / 2, H - 49, '#ffd23f');
  }
}
