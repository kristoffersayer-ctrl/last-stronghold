// Co-op in the open worlds (Kris). Everyone walks around the same one: the map
// is built from the run's seed, so it is the same in every browser.
//   Shared: which stops are cleared, going into a dungeon or puzzle room (together), the
//   ball, the keepsakes, and where the townsfolk walk (the host moves them).
//   Your own: scrap, shopping, the workbench, brewing, activities and their prizes.
// Positions here are the feet of a character, in map pixels (see src/sandbox.js).
import { NODES, nodeTitle } from './worldmap.js';
import { ANIMALS } from './animals.js';
import { GATHER, num, int, r1 } from './coop.js';
import { drawText, drawCentered, textWidth } from './font.js';
import { sfx } from './sfx.js';

const NEWS = 1 / 15, FOLK = 1 / 5;
const STOPS = Object.keys(NODES);
// what a player is busy with, as told to the others (an activity's number comes on top of FUN)
const FREE = 0, TALK = 1, SHOP = 2, FUN = 10;
const START = [[0, 0], [18, 0], [-18, 0], [0, 12]]; // so you don't start on top of each other

export class Hub {
  constructor(coop) {
    Object.assign(this, { c: coop, g: coop.g, at: null, newsT: 0, folkT: 0, waitT: 0, told: '' });
  }

  get sb() { return this.g.sandbox; }
  get here() { return this.g.state === 'map' || this.g.state === 'shop'; }
  get mates() { return [...this.c.mates.values()]; }

  // Everyone arrives outside the stop they came from.
  arrive() {
    const sb = this.sb, p = sb.player, x0 = p.x, y0 = p.y;
    Object.assign(this, { at: null, waitT: 0, told: '' });
    const spot = (i) => { const x = x0 + START[i][0], y = y0 + START[i][1]; return sb.blocked(x, y, 5, 3) ? [x0, y0] : [x, y]; };
    [p.x, p.y] = spot(this.c.me);
    for (const q of this.mates) {
      const [x, y] = spot(q.i);
      Object.assign(q, { x, y, tx: x, ty: y, flip: false, anim: 0, moving: false, roll: null, doing: FREE, at: null, down: false, out: false, atDoor: false, quiet: 0 });
    }
  }

  // Off to a dungeon, or out of the room: whatever you were doing here stops.
  close() {
    this.at = null;
    this.sb?.fun.stop();
  }

  // ------------------------------------------------------------ every step

  tick(dt) {
    const g = this.g, sb = this.sb, p = sb.player;
    for (const q of this.mates) {
      const k = Math.min(1, dt * 12), dx = q.tx - q.x, dy = q.ty - q.y;
      q.x += dx * k;
      q.y += dy * k;
      q.quiet += dt;
      if (q.moving) q.anim += dt;
      if (q.roll && (q.roll.t += dt) >= q.roll.len) q.roll = null;
    }
    if (this.at && (Math.hypot(p.x - this.atX, p.y - this.atY) > 8 || g.dialog || sb.fun.busy || g.state !== 'map')) this.at = null; // you walked off
    this.gather(dt);
    if (!this.here) return; // gone in
    if ((this.newsT -= dt) <= 0) {
      this.newsT = NEWS;
      const a = sb.fun.active, doing = a ? FUN + sb.fun.defs.indexOf(a.def) : g.state === 'shop' ? SHOP : g.dialog ? TALK : FREE;
      this.c.emit('walk', { s: [r1(p.x), r1(p.y), p.flip ? 1 : 0, p.moving ? 1 : 0, p.roll ? r1(p.roll.dx) : 9, doing, this.at ? STOPS.indexOf(this.at) : -1, g.run.lives, this.c.host ? r1(this.waitT) : 0] }, true);
      this.c.shareLook();
    }
    if (this.c.host && (this.folkT -= dt) <= 0) {
      this.folkT = FOLK;
      this.c.emit('folk', { n: sb.npcs.map((n) => [Math.round(n.x), Math.round(n.y), (n.flip ? 1 : 0) | (n.moving ? 2 : 0)]) }, true);
    }
  }

  // ------------------------------------------------------------ going in together

  can(id) { return ['dungeon', 'puzzle'].includes(NODES[id]?.kind) && this.sb.open(id) && !this.sb.done(id); }

  // E at the door of a dungeon or the puzzle room: you wait there until everyone is at it.
  ready(id) {
    const p = this.sb.player;
    Object.assign(this, { at: id, atX: p.x, atY: p.y }); // (walk away to change your mind)
    sfx('open');
    if (this.c.count === 1) return this.c.host && this.c.enter(id);
    this.newsT = 0; // tell them right away
  }

  // Waiting at a door starts a countdown for the others. The host decides when to go.
  gather(dt) {
    const team = [{ at: this.at, me: true, i: this.c.me }, ...this.mates.filter((q) => q.quiet < 5)].sort((a, b) => a.i - b.i); // (two doors? the lowest player's counts, on every screen)
    const id = team.find((q) => q.at)?.at || null, set = team.filter((q) => q.at === id);
    this.stop = id;
    this.waiting = id ? team.length - set.length : 0;
    if (!id) { this.waitT = 0; this.told = ''; return; }
    this.waitT += dt;
    if (this.told !== id) {
      this.told = id;
      this.waitT = 0;
      const q = set.find((o) => !o.me);
      if (q && this.at !== id) { this.g.log(`${this.c.nameOf(q)} is at ${this.title(id)}. Go to its door and press {talk}. Everyone goes in after ${GATHER} seconds.`, q.color); sfx('rare'); }
    }
    if (this.c.host && (!this.waiting || this.waitT > GATHER)) this.c.enter(id);
  }

  title(id) { return nodeTitle(this.g.run.phase, id); }

  // ------------------------------------------------------------ news from the others

  hear(m, q) {
    const sb = this.sb;
    if (m.t === 'walk') {
      const s = m.s || [], x = num(s[0], 0, sb.cols * 16), y = num(s[1], 0, sb.rows * 16), rolls = s[4] !== 9;
      if (Math.hypot(x - q.x, y - q.y) > 70) { q.x = x; q.y = y; } // put at a start line
      Object.assign(q, { tx: x, ty: y, flip: !!s[2], moving: !!s[3], doing: int(s[5], 0, 99), at: this.can(STOPS[s[6]]) ? STOPS[s[6]] : null, lives: int(s[7], 0, 99), quiet: 0 });
      if (rolls && !q.rolling) { q.roll = { t: 0, len: ANIMALS[q.animal].id === 'fox' ? 0.36 : 0.28, dx: num(s[4], -1, 1) }; }
      q.rolling = rolls;
      if (q.i === 0 && this.stop && num(s[8], 0, GATHER) > this.waitT) this.waitT = num(s[8], 0, GATHER); // the host's clock counts
      return;
    }
    if (m.t === 'folk') {
      if (this.c.host || m.f !== 0 || !Array.isArray(m.n)) return;
      sb.npcs.forEach((n, i) => { const s = m.n[i]; if (Array.isArray(s)) n.net = { x: num(s[0], 0, sb.cols * 16), y: num(s[1], 0, sb.rows * 16), flip: !!(s[2] & 1), moving: !!(s[2] & 2) }; });
      return;
    }
    sb.fun.hear?.(m, q);
  }

  // For someone who joins while you're here (on top of what the 'town' message says).
  state() { return this.sb.fun.state?.() ?? null; }

  // ------------------------------------------------------------ on screen

  // Teammates, to be drawn among the townsfolk (sorted by y with them).
  drawList(ctx, R, ox, oy) {
    const g = this.g, sb = this.sb;
    return this.mates.map((q) => ({ y: q.y, f: () => sb.drawWalker(ctx, q, g.playerFrames(q.worn, ANIMALS[q.animal]), ox, oy, q.full || null) }));
  }

  // The light between you, over the darkness but under signs and words.
  drawStreams(ctx, W, H, ox, oy) {
    const p = this.sb.player;
    ctx.save();
    ctx.translate(ox, oy);
    this.c.streams(ctx, [p.x, p.y - 9], (q) => [q.x, q.y - 9], { l: 9 - ox, r: W - 9 - ox, t: 31 - oy, b: H - 29 - oy });
    ctx.restore();
  }

  busyText(q) {
    if (q.at) return 'READY';
    if (q.doing >= FUN) return this.sb.fun.defs[q.doing - FUN]?.name.toUpperCase() || '';
    return q.doing === SHOP ? 'SHOPPING' : q.doing === TALK ? '...' : '';
  }

  // Names over their heads, arrows at the edge, lives, and who waits where.
  drawOver(ctx, W, H, ox, oy) {
    const p = this.sb.player;
    if (this.sb.fun.active?.panel) return this.drawWait(ctx, W, H);
    for (const q of this.mates) {
      const sx = q.x + ox, sy = q.y - 9 + oy;
      if (sx > 0 && sx < W && sy > 22 && sy < H - 20) {
        const busy = this.busyText(q);
        drawCentered(ctx, `P${q.i + 1}`, Math.round(sx), Math.round(q.y + oy - 31), q.color);
        if (busy) drawCentered(ctx, busy, Math.round(sx), Math.round(q.y + oy - 39), '#ffffff');
      } else this.c.edgeArrow(ctx, q, p.x + ox, p.y - 9 + oy, sx, sy, { l: 7, r: W - 7, t: 29, b: H - 27 });
    }
    let y = 26;
    for (const q of this.mates) {
      const text = this.busyText(q);
      ctx.fillStyle = 'rgba(20,12,28,0.55)';
      ctx.fillRect(2, y - 2, 30 + (text ? textWidth(text) + 4 : 0), 9);
      drawText(ctx, `P${q.i + 1}`, 4, y, q.color);
      drawText(ctx, `x${q.lives}`, 17, y, '#ffffff');
      if (text) drawText(ctx, text, 32, y, '#c9ced8');
      y += 10;
    }
    this.drawWait(ctx, W, H);
  }

  // Someone is at a door: how long the rest have to get there.
  drawWait(ctx, W, H) {
    if (!this.stop || this.c.count < 2) return;
    const left = Math.max(0, Math.ceil(GATHER - this.waitT));
    const text = this.at === this.stop ? `WAITING FOR ${this.waiting} MORE: ${left}` : `GO TO ${this.title(this.stop).toUpperCase()}: ${left}`;
    const w = textWidth(text) + 12;
    ctx.fillStyle = 'rgba(20,12,28,0.75)';
    ctx.fillRect(Math.round(W / 2 - w / 2), H - 34, w, 11);
    drawCentered(ctx, text, W / 2, H - 31, '#ffd23f');
  }
}
