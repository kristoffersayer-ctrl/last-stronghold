// The minigames behind the sandbox activities (src/activities.js lists them).
// Two sorts: panel games open a box over the map and the player stands still;
// world games are played by walking around the sandbox itself.
//
// Each class gets (fun, def, spot), runs update(dt) and draw(ctx, W, H, ox, oy),
// and calls this.win(text, score) or this.lose(text, score) when it's over.
// static best(score) turns a best score into text.
import { drawText, drawCentered, textWidth } from './font.js';
import { input, mouse } from './input.js';
import { sfx, note } from './sfx.js';
import { flame } from './activities.js';

const ST = 16;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const act = () => input.hit('talk') || input.hit('dodge') || input.hit('ok');
const held = (d, aim) => input.down(d) || input.down(aim);
const axisX = () => (held('right', 'aimRight') ? 1 : 0) - (held('left', 'aimLeft') ? 1 : 0);
const axisY = () => (held('down', 'aimDown') ? 1 : 0) - (held('up', 'aimUp') ? 1 : 0);
const secs = (s) => `${Math.max(0, Math.ceil(s))}S`;
const DARK = '#1a1220', CREAM = '#f4f0e6', GOLD = '#ffd23f', GREEN = '#5ad24a', RED = '#ff5a4a', DIM = '#a8a0b0';

class Mini {
  constructor(fun, def, spot) {
    Object.assign(this, { fun, def, spot, sb: fun.sb, t: 0, lead: 1 });
    this.g = this.sb.g;
    this.p = this.sb.player;
    this.pops = []; // little floating words
  }
  win(text, score, low) { this.fun.finish(true, text, score, low); }
  lose(text) { this.fun.finish(false, text); }
  pop(text, x, y, color = CREAM) { this.pops.push({ text, x, y, color, t: 0.9 }); }
  tickPops(dt) { for (const q of this.pops) { q.t -= dt; q.y -= 14 * dt; } this.pops = this.pops.filter((q) => q.t > 0); }
  drawPops(ctx, ox = 0, oy = 0) { for (const q of this.pops) drawText(ctx, q.text, q.x + ox - textWidth(q.text) / 2, q.y + oy, q.color); }
  // the strip under the header: what you're doing and how it's going
  strip(ctx, W, text, sub) {
    const w = Math.max(textWidth(text), sub ? textWidth(sub) : 0) + 14, x = Math.round(W / 2 - w / 2);
    ctx.fillStyle = 'rgba(20,12,28,0.82)'; ctx.fillRect(x, 25, w, sub ? 20 : 12);
    drawCentered(ctx, text, W / 2, 28, GOLD);
    if (sub) drawCentered(ctx, sub, W / 2, 37, CREAM);
  }
}

// A box over the map, 224 x 150, with its own little drawing tools.
class Panel extends Mini {
  constructor(...a) { super(...a); this.panel = true; }
  open(ctx, W, H, floor = '#2a2236', right = '') {
    const w = 224, h = 150, x = Math.round((W - w) / 2), y = 34;
    Object.assign(this, { bx: x, by: y });
    const R = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + a), Math.round(y + b), c, d); };
    ctx.fillStyle = 'rgba(10,6,16,0.45)'; ctx.fillRect(0, 0, W, H);
    R(-3, -3, w + 6, h + 6, DARK); R(-2, -2, w + 4, h + 4, '#c8986a'); R(-1, -1, w + 2, h + 2, '#5a3a20'); R(0, 0, w, h, floor);
    R(0, 0, w, 12, 'rgba(20,12,28,0.75)');
    drawText(ctx, this.def.name, x + 5, y + 4, GOLD);
    drawText(ctx, right, x + w - 5 - textWidth(right), y + 4, CREAM);
    return { R, T: (s, a, b, c = CREAM, k = 1) => drawText(ctx, s, x + a, y + b, c, k), C: (s, a, b, c = CREAM, k = 1) => drawCentered(ctx, s, x + a, y + b, c, k) };
  }
  // pointer position inside the box
  get mx() { return mouse.x - (this.bx || 0); }
  get my() { return mouse.y - (this.by || 0); }
}

// ------------------------------------------------------------- 1 The Meadow

const FISH = [['Minnow', 26, [0.2, 0.9], '#a8c8d8'], ['Perch', 34, [1, 3], '#8ab04a'], ['Mud carp', 40, [2, 6], '#a8783a'], ['Old trout', 48, [4, 9], '#c88a9a'], ['Golden carp', 56, [7, 14], '#ffc83a']];

class Fishing extends Mini {
  static best = (v) => `${v} lb`;
  constructor(...a) {
    super(...a);
    this.keys = '{talk} TO CAST AND HOOK, HOLD {talk} TO REEL';
    this.hold = true; this.lead = 0; this.got = 0; this.bait = 7; this.big = 0; this.st = 'idle';
    const s = this.spot;
    this.water = s.water || [s.x - 6, s.top + 14]; // no pond left? fish from the barrel
    this.p.flip = false;
  }
  update(dt) {
    this.tickPops(dt);
    const s = this.st;
    if (s === 'idle') {
      if (this.bait <= 0) return this.lose(`Out of bait with ${this.got} of 3 landed. The fish send their regards.`);
      if (input.hit('talk') || input.hit('ok')) { this.st = 'wait'; this.bait--; this.wait = rnd(1.4, 4); sfx('toss'); }
    } else if (s === 'wait') {
      this.wait -= dt;
      if (input.hit('talk')) { this.st = 'idle'; this.pop('TOO SOON', this.water[0], this.water[1] - 16, DIM); return; }
      if (this.wait <= 0) { this.st = 'bite'; this.wait = 0.9; sfx('pickup'); }
    } else if (s === 'bite') {
      this.wait -= dt;
      if (input.hit('talk') || input.hit('ok')) {
        const k = Math.random();
        this.fish = FISH[k < 0.3 ? 0 : k < 0.58 ? 1 : k < 0.8 ? 2 : k < 0.94 ? 3 : 4];
        Object.assign(this, { st: 'reel', f: 0.5, ft: 0.5, z: 0.35, zv: 0, prog: 0.35, turn: 0 });
        sfx('open');
      } else if (this.wait <= 0) { this.st = 'idle'; this.pop('IT GOT AWAY', this.water[0], this.water[1] - 16, DIM); }
    } else if (s === 'reel') {
      // f: the fish on the bar, z: the middle of your green zone (0 bottom, 1 top)
      const up = input.down('talk') || input.down('dodge') || input.down('ok');
      this.zv = clamp(this.zv + (up ? 2.6 : -2.6) * dt, -1.1, 1.1);
      this.z += this.zv * dt;
      if (this.z < 0.15) { this.z = 0.15; this.zv = Math.max(0, -this.zv * 0.3); }
      if (this.z > 0.85) { this.z = 0.85; this.zv = Math.min(0, this.zv); }
      if ((this.turn -= dt) <= 0) { this.turn = rnd(0.5, 1.4); this.ft = rnd(0.08, 0.92); }
      const v = (this.fish[1] / 60) * dt;
      this.f += clamp(this.ft - this.f, -v, v);
      const on = Math.abs(this.f - this.z) < 0.17;
      this.prog += (on ? 0.3 : -0.2) * dt;
      if (this.prog <= 0) { this.st = 'idle'; this.pop('SNAP!', this.water[0], this.water[1] - 16, RED); sfx('hit'); }
      else if (this.prog >= 1) {
        const [name, , [lo, hi], col] = this.fish, lb = Math.round(rnd(lo, hi) * 10) / 10;
        this.got++; this.st = 'idle'; this.big = Math.max(this.big, lb);
        this.pop(`${name}, ${lb} LB`, this.p.x, this.p.y - 34, col);
        this.g.log(`You land a ${name.toLowerCase()}: ${lb} lb.`, col);
        sfx('pickup');
        if (this.got >= 3) this.win(`Three in the basket, the biggest ${this.big} lb. We throw them back, mind. They are on our side.`, this.big);
      }
    }
  }
  draw(ctx, W, H, ox, oy) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + ox), Math.round(y + oy), w, h); };
    const p = this.p, [wx, wy] = this.water, tipX = p.x + 9, tipY = p.y - 26;
    for (let i = 0; i < 12; i++) R(p.x + 4 + i * 0.45, p.y - 10 - i * 1.4, 1, 2, '#c8986a');
    if (this.st !== 'idle') {
      const dip = this.st === 'wait' ? Math.sin(this.t * 3) * 1 : this.st === 'bite' ? 4 : 3, by = wy + dip;
      for (let i = 0; i <= 10; i++) R(tipX + ((wx - tipX) * i) / 10, tipY + ((by - 3 - tipY) * i) / 10 + Math.sin((i / 10) * Math.PI) * 4, 1, 1, 'rgba(255,255,255,0.8)');
      R(wx - 4 - (this.st === 'bite' ? 2 : 0), wy + 1, this.st === 'bite' ? 12 : 8, 1, '#c8ecff');
      if (this.st !== 'bite') { R(wx - 1, by - 4, 3, 2, '#ff4057'); R(wx - 1, by - 2, 3, 2, CREAM); }
      if (this.st === 'bite') this.sb.bubble(ctx, 'E! E!', wx + ox, wy + oy - 18, DARK, GOLD);
    }
    if (this.st === 'reel') {
      const x = p.x + 20, y = p.y - 62, h = 64;
      R(x - 2, y - 2, 20, h + 4, DARK); R(x, y, 9, h, '#2a5a8a'); R(x + 12, y, 4, h, '#3a3346');
      R(x, y + h - (this.z + 0.15) * h, 9, h * 0.3, '#4aa84a');
      const fy = y + h - this.f * h, c = this.fish[3];
      R(x + 1, fy - 2, 5, 4, c); R(x + 6, fy - 3, 2, 6, c); R(x + 2, fy - 1, 1, 1, DARK);
      R(x + 12, y + h * (1 - this.prog), 4, h * this.prog, this.prog > 0.6 ? GREEN : GOLD);
    }
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `FISH ${this.got}/3   BAIT ${this.bait}`, { idle: '{talk} TO CAST', wait: 'WAIT FOR THE FLOAT TO GO UNDER...', bite: 'NOW! PRESS {talk}', reel: 'HOLD {talk} TO LIFT THE GREEN BAR' }[this.st]);
  }
}

class Hens extends Mini {
  static best = (v) => `${v} s left`;
  constructor(...a) {
    super(...a);
    this.keys = 'RUN INTO THE HENS, {dodge} TO ROLL';
    this.time = 45;
    const f = this.fun, d = f.flow(...f.tileOf(this.spot)), at = (x, y) => d[this.sb.idx(x, y)];
    const pool = shuffle(f.reachable((x, y) => at(x, y) >= 7 && at(x, y) <= 18));
    // the ones in the pen are the ones that got out
    this.penned = this.sb.critters.filter((c) => c.type === 'hen');
    for (const c of this.penned) c.st = 'gone';
    this.hens = [0, 1, 2, 3, 4].map((i) => { const [x, y] = pool[i % pool.length]; return { type: 'hen', x: (x + 0.5) * ST, y: (y + 0.5) * ST, hx: i * 3, col: i % 3 ? CREAM : '#c8783a', puff: 1, a: rnd(0, 6), wait: 0, go: 0 }; });
  }
  close() { for (const c of this.penned) c.st = 'ground'; }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt;
    const p = this.p;
    for (const h of this.hens) {
      const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < 12) { h.got = true; this.pop('BUK-AWK!', h.x, h.y - 16); sfx('pickup'); continue; }
      if (d < 64 && h.puff > 0) {
        // flat out, then it has to catch its breath
        if (!h.run) h.side = pick([-0.7, 0, 0.7]);
        h.run = true; h.puff -= dt; h.go = 1;
        const a = Math.atan2(dy, dx) + h.side;
        if (this.sb.move(h, Math.cos(a) * 98 * dt, Math.sin(a) * 98 * dt, 3, 2)) h.side = h.side > 0 ? -1.3 : 1.3;
        h.flip = Math.cos(a) < 0;
      } else {
        h.run = false; h.puff = Math.min(1.1, h.puff + dt * (h.puff < 0.9 ? 0.7 : 0.2)); if (h.puff < 0.9 && d < 64) h.puff -= 0.02 * dt;
        if (d < 64 && h.puff > 0.55) h.puff = Math.max(h.puff, 0.55);
        if ((h.wait -= dt) <= 0) { h.wait = rnd(0.6, 2); h.a = rnd(0, 6.3); h.go = 0.4; }
        if (h.go > 0) { h.go -= dt; this.sb.move(h, Math.cos(h.a) * 24 * dt, Math.sin(h.a) * 16 * dt, 3, 2); h.flip = Math.cos(h.a) < 0; }
      }
    }
    this.hens = this.hens.filter((h) => !h.got);
    if (!this.hens.length) return this.win('All five back in the coop, and only one of them swore at me. Good work!', Math.round(this.time), false);
    if (this.time <= 0) this.lose(`Time! ${this.hens.length} still loose. They will be in the turnips by now.`);
  }
  drawList(ctx, R) { return this.hens.map((h) => ({ y: h.y, f: () => { this.sb.drawCritter(R, h); if (!h.run && h.puff < 0.5) R(h.x + 4, h.y - 11, 1, 2, '#8ad0ff'); } })); }
  draw(ctx, W, H, ox, oy) {
    const p = this.p, n = this.hens.reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b));
    if (Math.hypot(n.x - p.x, n.y - p.y) > 70) this.fun.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(n.y - p.y, n.x - p.x), GOLD);
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `HENS ${5 - this.hens.length}/5   ${secs(this.time)}`);
  }
}

class Race extends Mini {
  static fromStart = true;
  static best = (v) => `${v.toFixed(1)} s`;
  constructor(...a) {
    super(...a);
    this.keys = 'FOLLOW THE ARROW, {dodge} TO ROLL';
    this.lead = 1.5; this.time = 0; this.next = 0;
    const f = this.fun, sb = this.sb, open = f.reachable((x, y) => !sb.solid[sb.idx(x - 1, y)] && !sb.solid[sb.idx(x + 1, y)] && !sb.solid[sb.idx(x, y + 1)]);
    const near = (fx, fy) => { const [x, y] = open.reduce((m, q) => (Math.hypot(q[0] - fx * sb.cols, q[1] - fy * sb.rows) < Math.hypot(m[0] - fx * sb.cols, m[1] - fy * sb.rows) ? q : m)); return { x: (x + 0.5) * ST, y: (y + 0.5) * ST + 2 }; };
    this.marks = [near(0.24, 0.42), near(0.5, 0.34), near(0.78, 0.5), near(0.5, 0.64), { x: this.spot.x, y: this.spot.y }];
    this.path = [];
    let from = this.spot;
    for (const m of this.marks) { this.path.push(...f.route(from, m)); from = m; }
    this.host = f.hostOf(this.def);
    if (this.host) { this.home = { x: this.host.x, y: this.host.y }; this.host.busy = true; this.host.bub = null; }
    this.step = 0;
  }
  close() { if (this.host) Object.assign(this.host, this.home, { busy: false, moving: false, tx: this.home.x, ty: this.home.y }); }
  update(dt) {
    this.time += dt;
    const p = this.p, m = this.marks[this.next], h = this.host;
    if (h) {
      let k = this.sb.playerSpeed * 1.25 * dt;
      h.moving = true; h.anim += dt * 1.6;
      while (k > 0 && this.step < this.path.length) {
        const q = this.path[this.step], dx = q.x - h.x, dy = q.y - h.y, d = Math.hypot(dx, dy);
        if (Math.abs(dx) > 1) h.flip = dx < 0;
        if (d <= k) { h.x = q.x; h.y = q.y; this.step++; k -= d; } else { h.x += (dx / d) * k; h.y += (dy / d) * k; k = 0; }
      }
    }
    if (Math.hypot(p.x - m.x, p.y - m.y) < 18) { this.next++; sfx('pickup'); }
    if (this.next >= this.marks.length) return this.win(`${this.time.toFixed(1)} seconds?! My shoelace was undone. I do not even wear shoes. Fine. You win.`, this.time, true);
    if (this.step >= this.path.length) this.lose('And Clover takes it! Too slow! Roll more, grumble less. Again?');
  }
  drawList(ctx, R) {
    return this.marks.slice(0, 4).map((m, i) => ({ y: m.y, f: () => {
      const on = i === this.next, c = i < this.next ? '#6a6a74' : on ? GOLD : CREAM;
      R(m.x - 4, m.y - 1, 8, 2, 'rgba(0,0,0,0.25)'); R(m.x, m.y - 26, 2, 26, '#e8e0d0');
      for (let k = 0; k < 11; k++) R(m.x + 2 + k, m.y - 26 + Math.round(Math.sin(this.t * 6 + k * 0.6)), 1, 8, c);
    } }));
  }
  draw(ctx, W, H, ox, oy) {
    const p = this.p, m = this.marks[this.next] || this.marks[4];
    this.fun.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(m.y - p.y, m.x - p.x), GOLD);
    const left = Math.round((1 - this.step / Math.max(1, this.path.length)) * 100);
    this.strip(ctx, W, `${this.next < 4 ? `FLAG ${this.next + 1}/4` : 'BACK TO THE START!'}   ${this.time.toFixed(1)}S`, `CLOVER HAS ${left}% TO GO`);
  }
}

// ------------------------------------------------------------- 2 The Market

class Cups extends Panel {
  static best = (v) => `${v} in a row`;
  constructor(...a) { super(...a); this.keys = '{left}/{right} TO CHOOSE, {talk} TO PICK, OR CLICK'; this.streak = 0; this.deal(); }
  deal() {
    this.cups = [0, 1, 2]; // cups[i] = the place cup i stands in
    this.ball = Math.floor(Math.random() * 3); this.sel = 1; this.st = 'show'; this.wait = 1.3;
    this.left = 4 + this.streak * 2; this.pace = Math.max(0.24, 0.46 - this.streak * 0.09); this.swap = null;
  }
  update(dt) {
    this.wait -= dt;
    if (this.st === 'show') { if (this.wait <= 0) { this.st = 'mix'; this.wait = 0.3; } }
    else if (this.st === 'mix') {
      if (this.swap && (this.swap.t += dt) >= this.pace) { const { a, b } = this.swap; [this.cups[a], this.cups[b]] = [this.cups[b], this.cups[a]]; this.swap = null; this.wait = 0.06; }
      if (!this.swap && this.wait <= 0) {
        if (this.left-- <= 0) { this.st = 'pick'; return; }
        const [a, b] = shuffle([0, 1, 2]); this.swap = { a, b, t: 0 }; sfx('select');
      }
    } else if (this.st === 'pick') {
      if (input.navLeft()) this.sel = (this.sel + 2) % 3;
      if (input.navRight()) this.sel = (this.sel + 1) % 3;
      const c = input.hit('click') ? [0, 1, 2].find((i) => Math.abs(this.mx - (52 + i * 60)) < 24 && this.my > 40 && this.my < 120) : undefined;
      if (c !== undefined) this.sel = c;
      if (c !== undefined || act()) { this.right = this.cups[this.ball] === this.sel; this.st = 'reveal'; this.wait = 1.3; sfx(this.right ? 'pickup' : 'hit'); }
    } else if (this.wait <= 0) {
      if (!this.right) return this.lose('Ooh. So close. It was the other one. It is always the other one.');
      if (++this.streak >= 3) return this.win('Three out of three. You have the eyes of an owl and the manners of a raccoon. I respect that.', this.streak);
      this.deal();
    }
  }
  draw(ctx, W, H) {
    const { R, C } = this.open(ctx, W, H, '#3a2030', `ROUND ${Math.min(3, this.streak + 1)}/3`);
    R(0, 96, 224, 54, '#6a2a4a'); R(0, 96, 224, 3, '#8a3a5a');
    const lift = this.st === 'show' ? Math.min(1, this.wait * 3) : this.st === 'reveal' ? Math.min(1, (1.3 - this.wait) * 4) : 0;
    const order = [0, 1, 2].sort((i, j) => (this.swap?.a === i ? 1 : this.swap?.b === i ? -1 : 0) - (this.swap?.a === j ? 1 : this.swap?.b === j ? -1 : 0));
    const at = {};
    for (const i of order) {
      let x = 52 + this.cups[i] * 60, y = 0;
      if (this.swap && (i === this.swap.a || i === this.swap.b)) { const o = i === this.swap.a ? this.swap.b : this.swap.a, k = Math.min(1, this.swap.t / this.pace); x += (this.cups[o] - this.cups[i]) * 60 * k; y = Math.sin(k * Math.PI) * (i === this.swap.a ? 12 : -12); }
      at[i] = [x, y];
      const mine = this.st === 'reveal' ? this.cups[i] === this.sel || i === this.ball : true;
      if (i === this.ball && lift > 0) { R(x - 5, 104, 10, 9, '#a8683a'); R(x - 6, 102, 12, 4, '#6a4020'); R(x - 1, 99, 2, 3, '#6a4020'); }
      const u = mine ? lift * 26 : 0;
      R(x - 14, 112 + y, 28, 3, 'rgba(0,0,0,0.3)'); R(x - 11, 76 + y - u, 22, 4, '#f0c060'); R(x - 13, 80 + y - u, 26, 16, '#d8a040'); R(x - 15, 96 + y - u, 30, 16, '#d8a040'); R(x - 13, 80 + y - u, 4, 30, '#f0c868'); R(x - 15, 109 + y - u, 30, 3, '#a87820');
    }
    if (this.st === 'pick') { const x = 52 + this.sel * 60; R(x - 4, 62 + Math.round(Math.sin(this.t * 6)), 9, 3, GOLD); R(x - 2, 65 + Math.round(Math.sin(this.t * 6)), 5, 3, GOLD); R(x, 68 + Math.round(Math.sin(this.t * 6)), 1, 2, GOLD); }
    C({ show: 'THERE IT GOES...', mix: 'KEEP WATCHING', pick: 'WHICH CUP?', reveal: this.right ? 'THERE IT IS!' : 'NOT THAT ONE' }[this.st], 112, 28, this.st === 'reveal' ? (this.right ? GREEN : RED) : CREAM, 2);
  }
}

class Toss extends Panel {
  static best = (v) => `${v} points`;
  constructor(...a) { super(...a); this.keys = 'AIM: MOUSE OR {move}. THROW: CLICK OR {talk}'; this.time = 30; this.pts = 0; this.cx = 112; this.cy = 70; this.cd = 0; this.list = []; this.shots = []; this.nextT = 0; }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt; this.cd -= dt;
    if (mouse.active && (mouse.x !== this.lx || mouse.y !== this.ly)) { if (this.lx !== undefined) { this.cx = this.mx; this.cy = this.my; } this.lx = mouse.x; this.ly = mouse.y; }
    this.cx = clamp(this.cx + axisX() * 150 * dt, 6, 218); this.cy = clamp(this.cy + axisY() * 120 * dt, 20, 118);
    if ((this.nextT -= dt) <= 0) {
      this.nextT = rnd(0.45, 0.85);
      const lane = Math.floor(Math.random() * 3), dir = lane % 2 ? -1 : 1, k = Math.random(), kind = k < 0.66 ? 'tin' : k < 0.82 ? 'crown' : 'hen';
      this.list.push({ kind, x: dir > 0 ? -14 : 238, y: [44, 74, 104][lane], v: dir * (kind === 'crown' ? 88 : rnd(38, 58)) });
    }
    for (const q of this.list) if (!q.down) q.x += q.v * dt; else q.down += dt;
    this.list = this.list.filter((q) => q.x > -20 && q.x < 244 && !(q.down > 0.5));
    if ((act() || input.hit('click')) && this.cd <= 0) { this.cd = 0.25; this.shots.push({ x: this.cx, y: this.cy, t: 0 }); sfx('toss'); }
    for (const s of this.shots) if ((s.t += dt) >= 0.2) {
      s.done = true;
      const q = this.list.find((o) => !o.down && Math.abs(o.x - s.x) < 12 && Math.abs(o.y - 8 - s.y) < 13);
      if (!q) continue;
      q.down = 0.01;
      const n = { tin: 1, crown: 2, hen: -2 }[q.kind];
      this.pts = Math.max(0, this.pts + n);
      this.pop(n > 0 ? `+${n}` : 'NOT THE HEN! -2', clamp(q.x, 30, 194), q.y - 24, n > 0 ? GOLD : RED);
      sfx(n > 0 ? 'hit' : 'hurt');
    }
    this.shots = this.shots.filter((s) => !s.done);
    if (this.time <= 0) { if (this.pts >= 15) this.win(`${this.pts} points! That is an arm. Turnips have never been so proud.`, this.pts); else this.lose(`${this.pts} points. You need 15. The turnips forgive you.`); }
  }
  draw(ctx, W, H) {
    const { R } = this.open(ctx, W, H, '#5a8ab0', `${this.pts}/15   ${secs(this.time)}`);
    ctx.save(); ctx.beginPath(); ctx.rect(this.bx, this.by + 12, 224, 138); ctx.clip();
    for (let i = 0; i < 14; i++) R(i * 16, 12, 16, 9, i % 2 ? '#f2e2bc' : '#c8a020');
    for (const y of [44, 74, 104]) {
      for (const q of this.list) if (q.y === y) {
        const x = q.x, f = q.down ? q.down * 50 : 0, b = y + f, h = q.down ? Math.max(3, 18 - f) : 18;
        if (q.kind === 'tin') { R(x - 6, b - h, 12, h, '#a8a8b0'); R(x - 6, b - h, 3, h, '#d0d0d8'); if (!q.down) { R(x - 7, b - 19, 14, 4, '#3a4a7a'); R(x - 3, b - 12, 2, 2, DARK); R(x + 2, b - 12, 2, 2, DARK); R(x - 2, b - 7, 5, 1, DARK); } }
        else if (q.kind === 'crown') { R(x - 7, b - h / 2, 14, h / 2, GOLD); if (!q.down) for (const k of [-7, -1, 5]) R(x + k, b - 14, 3, 6, GOLD); R(x - 1, b - 5, 3, 3, '#ff4057'); }
        else { R(x - 7, b - 11, 13, 9, CREAM); const s = q.v > 0 ? 1 : -1; R(x + s * 7 - 2, b - 16, 5, 8, CREAM); R(x + s * 7 - 1, b - 18, 3, 2, '#ff4040'); R(x + s * 11 - 1, b - 13, 3, 2, '#ffb030'); R(x - 2, b - 2, 1, 2, '#ffb030'); }
      }
      R(0, y, 224, 10, '#8a5a30'); R(0, y, 224, 2, '#a8784a');
    }
    R(0, 132, 224, 18, '#6a4a2a'); R(0, 132, 224, 2, '#a8784a');
    for (const s of this.shots) { const k = s.t / 0.2, x = 112 + (s.x - 112) * k, y = 140 + (s.y - 140) * k - Math.sin(k * Math.PI) * 14, r = Math.round(7 - 4 * k); R(x - r, y - r, r * 2, r * 2, '#e8d8e8'); R(x - r, y - r, r * 2, r, '#b04a8a'); R(x - 1, y - r - 2, 2, 3, '#4aa04a'); }
    const x = this.cx, y = this.cy; for (const [a, b, c, d] of [[-9, 0, 6, 1], [4, 0, 6, 1], [0, -9, 1, 6], [0, 4, 1, 6]]) { R(x + a - 1, y + b - 1, c + 2, d + 2, DARK); R(x + a, y + b, c, d, CREAM); }
    this.drawPops(ctx, this.bx, this.by);
    ctx.restore();
  }
}

const CLUES = { velvet: 'SOMEONE WHO SELLS SILK', gus: 'A VERY KEEN TURNIP SELLER', annie: 'SOMEONE WITH ROASTED ACORNS', hollis: 'THE ONE WHO SHOUTS THE NEWS', tumble: 'A JUGGLER WHO DROPS THINGS', slink: 'SOMEONE WITH STICKY PAWS' };

class Parcels extends Mini {
  static fromStart = true;
  static best = (v) => `${v} s left`;
  constructor(...a) {
    super(...a);
    this.keys = '{talk} TO HAND OVER A PARCEL, NO ROLLING';
    const f = this.fun, here = this.sb.npcs.filter((n) => CLUES[n.id] && f.steps(this.spot, n) >= 0);
    this.to = shuffle(here).slice(0, 3);
    let from = this.spot, len = 0;
    for (const n of this.to) { len += Math.max(0, f.steps(from, n)); from = n; }
    this.time = Math.round((len * ST * 1.3) / this.sb.playerSpeed + 24);
    this.i = 0; this.on = 0; this.hints = 0; this.wasRoll = false;
  }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt; this.on += dt;
    const p = this.p;
    if (p.roll && !this.wasRoll) { this.time -= 4; this.pop('CAREFUL! -4 S', p.x, p.y - 34, RED); sfx('hurt'); }
    this.wasRoll = !!p.roll;
    if (input.hit('talk') || input.hit('ok')) {
      const n = this.sb.nearNpc();
      if (n && n === this.to[this.i]) {
        n.bub = { text: pick(['FOR ME? LOVELY!', 'AT LAST!', 'JUST WHAT I NEEDED']), t: 2 };
        this.i++; this.on = 0; sfx('pickup');
        if (this.i >= this.to.length) return this.win('All three, and not a dent. You are wasted on the war, if you ask me. Sir.', Math.round(this.time));
      } else if (n) { n.bub = { text: pick(['NOT MINE, DEAR', 'WRONG BEAST', 'I ORDERED NOTHING']), t: 2 }; this.time -= 3; sfx('hit'); }
    }
    if (this.time <= 0) this.lose('Oh dear. The rest will have to go back. Nobody tell Madame Velvet.');
  }
  drawList(ctx, R) {
    return [{ y: this.p.y + 0.5, f: () => { const p = this.p; if (p.roll) return; const y = p.y - 33 + (p.moving ? Math.round(Math.sin(this.t * 16)) : 0); R(p.x - 7, y, 14, 10, DARK); R(p.x - 6, y + 1, 12, 8, '#d8b080'); R(p.x - 1, y + 1, 2, 8, '#d03a3a'); R(p.x - 6, y + 4, 12, 1, '#d03a3a'); } }];
  }
  draw(ctx, W, H, ox, oy) {
    const p = this.p, n = this.to[this.i];
    // stuck for a while? the smell of the parcel gives it away
    if (n && this.on > 12) this.fun.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(n.y - p.y, n.x - p.x), GOLD);
    const m = this.sb.nearNpc();
    if (m) this.sb.bubble(ctx, `{talk}: GIVE TO ${m.name.toUpperCase()}`, m.x + ox, m.y + oy - 44, DARK, GOLD);
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `PARCEL ${Math.min(3, this.i + 1)}/3   ${secs(this.time)}`, `FOR: ${n ? CLUES[n.id] : ''}`);
  }
}

// ---------------------------------------------------------- 3 The Courtyard

const BELLS = [['up', 'aimUp', '{up}', 112, 44, 784, '#8ad0ff'], ['left', 'aimLeft', '{left}', 62, 76, 392, '#ff9a9a'], ['down', 'aimDown', '{down}', 112, 100, 494, '#9cf0a0'], ['right', 'aimRight', '{right}', 162, 76, 587, '#ffd880']];

class Bells extends Panel {
  static best = (v) => `${v} notes`;
  constructor(...a) { super(...a); this.keys = '{up}, {left}, {down}, {right} RING THE BELLS'; this.slips = 0; this.tune = [0, 0].map(() => Math.floor(Math.random() * 4)); this.ring = [9, 9, 9, 9]; this.more(); }
  more() { this.tune.push(Math.floor(Math.random() * 4)); this.play(); }
  play() { this.st = 'hear'; this.i = 0; this.wait = 0.7; }
  strike(k) { this.ring[k] = 0; note(BELLS[k][5]); }
  update(dt) {
    this.ring = this.ring.map((v) => v + dt);
    this.wait -= dt;
    if (this.st === 'hear') {
      if (this.wait > 0) return;
      if (this.i >= this.tune.length) { this.st = 'sing'; this.i = 0; return; }
      this.strike(this.tune[this.i++]); this.wait = 0.58;
    } else if (this.st === 'sing') {
      const k = BELLS.findIndex(([a, b]) => input.hit(a) || input.hit(b));
      if (k < 0) return;
      if (k === this.tune[this.i]) {
        this.strike(k);
        if (++this.i >= this.tune.length) { this.st = 'good'; this.wait = 0.9; }
      } else { this.ring[k] = 0; sfx('hit'); this.slips++; this.st = 'bad'; this.wait = 1; }
    } else if (this.wait <= 0) {
      if (this.st === 'bad') { if (this.slips > 1) return this.lose('A wrong note. No matter. The bells will still be here, and so will I.'); return this.play(); }
      if (this.tune.length >= 6) return this.win('Every note. My old abbot would have wept. Happily, I mean.', this.tune.length);
      this.more();
    }
  }
  draw(ctx, W, H) {
    const { R, C } = this.open(ctx, W, H, '#2a2a4a', `TUNE ${Math.min(4, this.tune.length - 2)}/4`);
    R(0, 128, 224, 22, '#22223c');
    BELLS.forEach(([, , key, x, y, , col], i) => {
      const r = this.ring[i], sw = Math.round(Math.sin(r * 18) * Math.max(0, 1 - r) * 5), lit = r < 0.4;
      R(x - 1, y - 20, 3, 6, '#8a8a90');
      for (let k = 0; k < 20; k++) { const w = Math.round(5 + k * 0.45 + (k > 16 ? 2 : 0)); R(x - w + sw * (k / 20), y - 14 + k, w * 2 + 1, 1, lit ? col : k % 20 > 16 ? '#8a6a20' : '#c89830'); }
      R(x - 2 + sw, y + 6, 5, 4, '#7a5010'); R(x - 5, y - 9, 2, 10, lit ? CREAM : '#f0c868');
      C(key, x, y + 14, col, 1);
    });
    C({ hear: 'LISTEN...', sing: 'YOUR TURN', good: 'BEAUTIFUL', bad: this.slips > 1 ? 'OH DEAR' : 'NOT QUITE. AGAIN...' }[this.st], 112, 134, { good: GREEN, bad: RED, sing: GOLD }[this.st] || CREAM);
    if (this.st === 'sing') for (let i = 0; i < this.tune.length; i++) R(112 - this.tune.length * 4 + i * 8, 143, 5, 3, i < this.i ? GREEN : '#4a4a6a');
  }
}

class Duel extends Panel {
  static best = (v) => `${v} heart${v === 1 ? '' : 's'} left`;
  constructor(...a) { super(...a); this.keys = '{up} PARRIES HIGH, {right} MIDDLE, {down} LOW'; this.hp = 3; this.hits = 0; this.st = 'rest'; this.wait = 0.8; }
  swing() { this.line = Math.floor(Math.random() * 3); this.st = 'aim'; this.len = this.wait = Math.max(0.58, 1 - this.hits * 0.07); this.fake = this.hits >= 3 && Math.random() < 0.4; sfx('select'); }
  update(dt) {
    this.wait -= dt;
    if (this.st === 'rest') { if (this.wait <= 0) this.swing(); return; }
    if (this.st === 'aim') {
      if (this.fake && this.wait < this.len * 0.5) { this.fake = false; this.line = (this.line + 1 + Math.floor(Math.random() * 2)) % 3; this.wait = this.len; }
      const k = [input.hit('up') || input.hit('aimUp'), input.hit('right') || input.hit('aimRight'), input.hit('down') || input.hit('aimDown')].indexOf(true);
      // pressing early on a fake isn't punished until the blade settles
      if (k >= 0 && !this.fake) { this.guard = k; return k === this.line ? this.parry() : this.ouch(); }
      if (this.wait <= 0) { this.guard = -1; this.ouch(); }
      return;
    }
    if (this.wait > 0) return;
    if (this.hp <= 0) return this.lose('Yield! Yield, I say! Ha! A fine bout. Your ears were too low.');
    if (this.hits >= 6) return this.win('Disarmed! By a commoner! That was the finest duel I have ever lost. Also the first.', this.hp);
    this.swing();
  }
  parry() { this.hits++; this.st = 'parry'; this.wait = 0.55; sfx('open'); }
  ouch() { this.hp--; this.st = 'ouch'; this.wait = 0.8; sfx('hurt'); }
  draw(ctx, W, H) {
    const { R, C } = this.open(ctx, W, H, '#4a6a3a', `PARRIES ${this.hits}/6`), g = this.g, bx = this.bx, by = this.by;
    R(0, 12, 224, 62, '#6a5a7a'); for (let i = 0; i < 14; i++) if (i * 17 < 224) R(i * 17, 50 + (i % 3) * 3, Math.min(15, 224 - i * 17), 24, '#2f6a2a'); R(0, 114, 224, 36, '#b6aea2'); for (let i = 0; i < 8; i++) R(i * 30 + 6, 114, 1, 14, '#8a8276');
    const fr = g.playerFrames(), h = this.fun.hostOf(this.def), lunge = this.st === 'ouch' ? 14 : this.st === 'aim' && this.wait < 0.15 ? 5 : 0, back = this.st === 'parry' ? 8 : 0;
    const px = 52, hx = 124 - lunge + back;
    R(px + 8, 112, 34, 3, 'rgba(0,0,0,0.3)'); R(hx + 8, 112, 34, 3, 'rgba(0,0,0,0.3)');
    g.sprite(fr[0], bx + px, by + 66, false, 2);
    if (h) g.sprite(h.frames.idle, bx + hx, by + 66, true, 2);
    // wooden swords: his shows where the strike is coming, yours where you guarded
    const Y = [66, 88, 106], sword = (x, y, dir, col) => { for (let i = 0; i < 26; i++) R(x + dir * i, y, 2, 3, i < 3 ? '#8a1a2a' : col); R(x + dir * 4, y - 3, 2, 9, '#5a3a20'); };
    if (this.st === 'aim' || this.st === 'ouch' || this.st === 'parry') sword(hx + 10, Y[this.line] + (this.st === 'parry' ? -6 : 0), -1, '#e8c890'); else sword(hx + 12, 92, -1, '#e8c890');
    sword(px + 38, (this.st === 'parry' || this.st === 'ouch') && this.guard >= 0 ? Y[this.guard] : 92, 1, '#d8b080');
    if (this.st === 'aim') {
      R(62, 24, 100, 6, DARK); R(63, 25, Math.round(98 * clamp(this.wait / this.len, 0, 1)), 4, GOLD);
      if (this.hits < 2) C(['{up}: HIGH!', '{right}: MIDDLE!', '{down}: LOW!'][this.line], 112, 36, CREAM, 2);
    } else if (this.st === 'parry') C('CLACK!', 112, 36, GREEN, 2); else if (this.st === 'ouch') C('OUCH!', 112, 36, RED, 2);
    for (let i = 0; i < 3; i++) R(8 + i * 10, 18, 7, 6, i < this.hp ? '#ff4057' : '#3a3346');
    R(0, 136, 224, 14, '#4a4250');
    C('{up} HIGH   {right} MIDDLE   {down} LOW', 112, 141);
  }
}

class Bulbs extends Mini {
  static best = (v) => `${v} s left`;
  constructor(...a) {
    super(...a);
    this.keys = '{talk} TO DIG, OFF THE PATHS';
    this.time = 90; this.holes = []; this.bulbs = [];
    const f = this.fun, sb = this.sb, d = f.flow(...f.tileOf(this.spot));
    const pool = shuffle(f.reachable((x, y) => { const i = sb.idx(x, y); return sb.ground[i] === 0 && d[i] > 3 && d[i] < 24 && Math.hypot(x - this.spot.x / ST, y - this.spot.y / ST) < 15; }));
    for (const gap of [6, 3, 0]) for (const [x, y] of pool) { if (this.bulbs.length < 3 && this.bulbs.every((b) => Math.hypot(b.tx - x, b.ty - y) > gap)) this.bulbs.push({ tx: x, ty: y }); }
  }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt;
    const p = this.p, sb = this.sb;
    if (this.digT > 0) {
      if ((this.digT -= dt) > 0) return;
      this.hold = false;
      const tx = Math.floor(p.x / ST), ty = Math.floor(p.y / ST);
      this.holes.push({ tx, ty });
      let b = null, bd = 99;
      for (const q of this.bulbs) if (!q.got) { const d = Math.hypot(q.tx - tx, q.ty - ty); if (d < bd) { bd = d; b = q; } }
      if (bd < 1.6) {
        b.got = true; this.holes.at(-1).bulb = true; this.pop('A BULB!', p.x, p.y - 32, GREEN); sfx('rare');
        if (this.bulbs.every((q) => q.got)) this.win('My darlings! All three! I shall plant them again at once. Somewhere I will definitely remember.', Math.round(this.time));
      } else { const [w, c] = bd < 3.3 ? ['HOT!', RED] : bd < 6 ? ['WARM', '#ffb030'] : bd < 10 ? ['COLD', '#8ad0ff'] : ['FREEZING', CREAM]; this.pop(w, p.x, p.y - 32, c); sfx('hit'); }
      return;
    }
    if (input.hit('talk') || input.hit('ok')) {
      const i = sb.idx(Math.floor(p.x / ST), Math.floor(p.y / ST));
      if (sb.ground[i] !== 0) { this.pop('TOO HARD HERE', p.x, p.y - 32, DIM); sfx('select'); } else { this.digT = 0.35; this.hold = true; }
    }
    if (this.time <= 0) this.lose('Too dark to dig now. They will come up in spring, I suppose. Somewhere.');
  }
  drawList(ctx, R) {
    return this.holes.map((h) => ({ y: -5, f: () => { const x = h.tx * ST, y = h.ty * ST; R(x + 2, y + 4, 12, 9, '#6a4a2a'); R(x + 4, y + 6, 8, 5, '#2a1a12'); if (h.bulb) { R(x + 6, y + 1, 4, 7, '#4aa04a'); R(x + 5, y - 4, 6, 6, '#ff7fa8'); } } }));
  }
  draw(ctx, W, H, ox, oy) {
    const p = this.p;
    if (this.digT > 0) for (let i = 0; i < 5; i++) { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(Math.round(p.x + ox + Math.sin(i * 2 + this.t * 20) * 8), Math.round(p.y + oy - 4 - ((this.t * 30 + i * 3) % 10)), 2, 2); }
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `BULBS ${this.bulbs.filter((b) => b.got).length}/3   ${secs(this.time)}`);
  }
}

// ------------------------------------------------------------- 4 The Castle

class Stew extends Panel {
  static best = (v) => `${v} caught`;
  constructor(...a) { super(...a); this.keys = '{left}/{right} OR THE MOUSE TO MOVE THE POT'; this.time = 40; this.x = 112; this.got = 0; this.bad = 0; this.list = []; this.nextT = 0.2; }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt;
    if (mouse.active && mouse.x !== this.lx) { if (this.lx !== undefined) this.to = this.mx; this.lx = mouse.x; }
    const d = axisX();
    if (d) { this.to = undefined; this.x += d * 170 * dt; } else if (this.to !== undefined) this.x += clamp(this.to - this.x, -230 * dt, 230 * dt);
    this.x = clamp(this.x, 16, 208);
    if ((this.nextT -= dt) <= 0) {
      const late = 1 - this.time / 40;
      this.nextT = rnd(0.7, 1) - late * 0.25;
      this.list.push({ k: Math.random() < 0.27 ? pick(['boot', 'bomb']) : pick(['turnip', 'carrot', 'onion']), x: rnd(16, 208), y: 14, v: rnd(52, 70) + late * 34 });
    }
    for (const q of this.list) {
      q.y += q.v * dt;
      if (q.y > 116 && q.y < 126 && Math.abs(q.x - this.x) < 17) {
        q.y = 999;
        if (q.k === 'boot' || q.k === 'bomb') { this.bad++; this.pop(q.k === 'boot' ? 'A BOOT?!' : 'FIZZ...', this.x, 100, RED); sfx('hurt'); } else { this.got++; this.pop('+1', this.x, 100, GOLD); sfx('pickup'); }
      }
    }
    this.list = this.list.filter((q) => q.y < 146);
    if (this.bad >= 3) return this.lose('That is not stew. That is a weapon. Scrub the pot and try again.');
    if (this.time <= 0) { if (this.got >= 22) this.win(`${this.got} in the pot! Seconds for everybody. Thirds for me.`, this.got); else this.lose(`${this.got} vegetables. I need 22 to feed this lot. Once more?`); }
  }
  draw(ctx, W, H) {
    const { R } = this.open(ctx, W, H, '#4a3a44', `${this.got}/22   ${secs(this.time)}`);
    for (let y = 20; y < 130; y += 12) for (let x = (y / 12) % 2 > 1 ? 0 : 14; x < 224; x += 28) R(x, y, 26 > 224 - x ? 224 - x : 26, 10, '#54424e');
    R(0, 12, 224, 5, '#8a5a30'); R(0, 134, 224, 16, '#6a4a2a'); R(0, 134, 224, 2, '#a8784a');
    for (const q of this.list) {
      const { x, y } = q;
      if (q.k === 'turnip') { R(x - 5, y - 4, 10, 9, '#f0e0f0'); R(x - 5, y - 4, 10, 4, '#b04a8a'); R(x - 2, y - 8, 4, 4, '#4aa04a'); R(x - 1, y + 5, 2, 2, '#f0e0f0'); }
      else if (q.k === 'carrot') { R(x - 3, y - 4, 7, 4, '#ff8a2a'); R(x - 2, y, 5, 4, '#ff8a2a'); R(x - 1, y + 4, 2, 4, '#e06a10'); R(x - 3, y - 8, 7, 4, '#5ad24a'); }
      else if (q.k === 'onion') { R(x - 5, y - 2, 10, 7, '#e8c070'); R(x - 3, y - 4, 6, 10, '#f0d090'); R(x - 1, y - 7, 2, 4, '#8aa04a'); }
      else if (q.k === 'boot') { R(x - 5, y - 7, 6, 12, '#3a2a20'); R(x - 5, y + 2, 12, 4, '#3a2a20'); R(x - 5, y + 5, 12, 2, '#141018'); R(x - 5, y - 7, 6, 2, '#6a5040'); }
      else { R(x - 5, y - 4, 10, 10, '#1a1a22'); R(x - 3, y - 2, 3, 3, '#5a5a6a'); R(x, y - 8, 2, 4, '#c8986a'); R(x + 1, y - 10, 3, 3, Math.floor(this.t * 5) % 2 ? '#ffd23f' : '#ff8a2a'); }
    }
    const x = this.x;
    R(x - 16, 120, 32, 20, '#2a2a30'); R(x - 18, 117, 36, 5, '#5a5a64'); R(x - 15, 118, 30, 2, '#d89a50'); R(x - 20, 123, 4, 6, '#5a5a64'); R(x + 16, 123, 4, 6, '#5a5a64'); R(x - 13, 124, 4, 12, '#4a4a54');
    for (let i = 0; i < 3; i++) R(190 + i * 10, 20, 7, 7, i < this.bad ? RED : '#2a2030');
    this.drawPops(ctx, this.bx, this.by);
  }
}

const LANES = [['left', 'aimLeft', '{left}', '#ff9a9a'], ['down', 'aimDown', '{down}', '#9cf0a0'], ['up', 'aimUp', '{up}', '#8ad0ff'], ['right', 'aimRight', '{right}', '#ffd880']];

class Drill extends Panel {
  static best = (v) => `${v}%`;
  constructor(...a) {
    super(...a);
    this.keys = 'PRESS {left}, {down}, {up}, {right} ON THE LINE';
    this.clock = -1.6; this.hits = 0; this.stray = 0; this.flash = 9; this.notes = [];
    let t = 0.4, last = 0;
    for (let i = 0; i < 34; i++) { let k = Math.floor(Math.random() * 4); if (k === last && Math.random() < 0.6) k = (k + 1) % 4; last = k; this.notes.push({ t, k }); t += i > 10 && Math.random() < 0.28 ? 0.3 : Math.random() < 0.15 ? 0.9 : 0.6; }
    this.end = t + 0.6;
  }
  update(dt) {
    this.tickPops(dt);
    const b0 = Math.floor(this.clock / 0.6);
    this.clock += dt; this.flash += dt;
    if (Math.floor(this.clock / 0.6) !== b0) sfx('drum'); // the drum
    LANES.forEach(([a, b], k) => {
      if (!(input.hit(a) || input.hit(b))) return;
      const n = this.notes.find((q) => q.k === k && !q.st && Math.abs(q.t - this.clock) < 0.16);
      if (n) { n.st = 1; this.hits++; this.flash = 0; this.lane = k; if (Math.abs(n.t - this.clock) < 0.06) this.pop('PERFECT', 60, 92, GOLD); sfx('select'); }
      else { this.stray++; this.pop('EARLY!', 60, 92, RED); sfx('hit'); }
    });
    for (const n of this.notes) if (!n.st && this.clock - n.t > 0.16) { n.st = 2; this.pop('MISSED', 60, 92, DIM); }
    if (this.clock > this.end) {
      const pc = clamp(Math.round(((this.hits - this.stray) / this.notes.length) * 100), 0, 100);
      if (pc >= 70) this.win(`${pc} in a hundred! Look at them. Almost soldiers. You may stand at ease.`, pc); else this.lose(`${pc} in a hundred. I need 70. They marched into the fountain.`);
    }
  }
  draw(ctx, W, H) {
    const { R, C } = this.open(ctx, W, H, '#3a3a4e', `${this.hits}/${this.notes.length}`), fr = this.sb.frames('dog'), fw = this.sb.frames('wolf');
    R(112, 12, 112, 138, '#4a4a5e'); for (let i = 0; i < 8; i++) R(112, 20 + i * 18, 112, 1, '#40404e');
    LANES.forEach(([, , key, col], k) => {
      const x = 12 + k * 24;
      R(x, 12, 22, 138, k % 2 ? '#2c2c3e' : '#282838');
      R(x, 118, 22, 12, this.lane === k && this.flash < 0.15 ? col : '#4a4a62'); C(key, x + 11, 121, CREAM);
    });
    R(10, 117, 98, 1, CREAM); R(10, 130, 98, 1, CREAM);
    for (const n of this.notes) { const y = 124 - (n.t - this.clock) * 68; if (n.st === 1 || y < 14 || y > 144) continue; R(13 + n.k * 24, y - 4, 20, 8, DARK); R(14 + n.k * 24, y - 3, 18, 6, n.st === 2 ? '#5a5a6a' : LANES[n.k][3]); }
    const beat = Math.floor(this.clock / 0.3) % 2;
    for (let i = 0; i < 6; i++) { const f = i % 2 ? fw : fr, x = 120 + (i % 3) * 32, y = 50 + Math.floor(i / 3) * 42; R(x + 5, y + 22, 14, 3, 'rgba(0,0,0,0.3)'); this.g.sprite(this.clock > 0 ? f.walk[(beat + 2) % 2] : f.idle, this.bx + x, this.by + y - (beat ? 1 : 0), false); }
    this.drawPops(ctx, this.bx, this.by);
  }
}

class TorchRun extends Mini {
  static fromStart = true;
  static best = (v) => `${v} s left`;
  constructor(...a) {
    super(...a);
    this.keys = 'RUN PAST THE BRAZIERS, NO ROLLING';
    const f = this.fun, v = this.sb.playerSpeed;
    this.todo = f.braziers.map((b) => ({ ...b }));
    // time and torch are set by how far apart the fires are this run
    let from = this.spot, left = [...this.todo], len = 0, leg = 0;
    const at = (b) => ({ x: b.x, y: b.y + 8 });
    while (left.length) { left.sort((a, b) => f.steps(from, at(a)) - f.steps(from, at(b))); const b = left.shift(), d = Math.max(0, f.steps(from, at(b))); len += d; leg = Math.max(leg, d); from = at(b); }
    this.time = Math.round((len * ST * 1.35) / v + 8);
    this.max = this.fuel = Math.max(5, (leg * ST * 1.35) / v + 1);
  }
  update(dt) {
    this.tickPops(dt);
    this.time -= dt;
    const p = this.p, by = (o, r = 24) => Math.hypot(o.x - p.x, o.y - 4 - p.y) < r;
    if (this.fuel > 0) {
      this.fuel -= dt;
      if (p.roll) this.fuel = 0;
      if (this.fuel <= 0) { this.pop('THE TORCH IS OUT', p.x, p.y - 36, DIM); sfx('hurt'); }
    }
    if (!p.roll && (by(this.spot, 26) || this.todo.some((b) => b.lit && by(b)))) { if (this.fuel <= 0) sfx('open'); this.fuel = this.max; }
    for (const b of this.todo) if (!b.lit && this.fuel > 0 && by(b)) { b.lit = true; this.fuel = this.max; this.pop('LIT!', b.x, b.y - 30, GOLD); sfx('pickup'); }
    if (this.todo.every((b) => b.lit)) return this.win('The whole hall is glowing! I have not seen it like this since we kicked the doors in.', Math.round(this.time));
    if (this.time <= 0) this.lose('Too slow, and it is dark again. Plan the route, then run. HUP HUP!');
  }
  lights() { const o = this.todo.filter((b) => b.lit).map((b) => ({ x: b.x, y: b.y - 14, r: 56 })); if (this.fuel > 0) o.push({ x: this.p.x, y: this.p.y - 20, r: 40 + 70 * (this.fuel / this.max) }); return o; }
  drawList(ctx, R) {
    const p = this.p, out = this.todo.filter((b) => b.lit).map((b) => ({ y: b.y + 1, f: () => flame(R, b.x, b.y - 14, this.t) }));
    out.push({ y: p.y + 0.5, f: () => { if (p.roll) return; const x = p.x + (p.flip ? -10 : 9); R(x, p.y - 18, 2, 11, '#8a5a30'); if (this.fuel > 0) { const k = this.fuel / this.max; if (k > 0.35) flame(R, x + 1, p.y - 21, this.t); else { R(x - 1, p.y - 22, 4, 4, '#ff6a1a'); R(x, p.y - 23, 2, 3, GOLD); } } } });
    return out;
  }
  draw(ctx, W, H, ox, oy) {
    const p = this.p, cold = this.todo.filter((b) => !b.lit), goal = this.fuel > 0 ? cold : [this.spot, ...this.todo.filter((b) => b.lit)];
    if (goal.length) { const b = goal.reduce((a, c) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(c.x - p.x, c.y - p.y) ? a : c)); this.fun.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(b.y - p.y, b.x - p.x), this.fuel > 0 ? GOLD : '#ff8a2a'); }
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `FIRES ${5 - cold.length - (5 - this.todo.length)}/${this.todo.length}   ${secs(this.time)}`, this.fuel > 0 ? ' ' : 'GO BACK TO A FIRE THAT IS LIT');
    if (this.fuel > 0) { const w = 60, x = Math.round(W / 2 - w / 2); ctx.fillStyle = DARK; ctx.fillRect(x - 1, 36, w + 2, 6); ctx.fillStyle = this.fuel / this.max > 0.35 ? GOLD : RED; ctx.fillRect(x, 37, Math.round((w * this.fuel) / this.max), 4); }
  }
}

// ------------------------------------------------------------ 5 The Dungeon

const RATS = [['NIBBLES II', '#6a6070'], ['LORD CHEDDAR', '#a8783a'], ['GUTTERSNIPE', '#4a6a5a'], ['DUCHESS', '#c8b8c8']];

class Rats extends Panel {
  static best = (v) => `${v.toFixed(1)} s`;
  constructor(...a) { super(...a); this.keys = '{up}/{down} AND {talk} TO PICK, THEN {talk} TO CHEER'; this.st = 'pick'; this.sel = 0; this.lead = 0; this.rats = RATS.map(([name, col]) => ({ name, col, x: 0, v: 0, turn: 0 })); this.time = 0; this.cd = 0; }
  update(dt) {
    this.tickPops(dt);
    if (this.st === 'pick') {
      if (input.navUp()) { this.sel = (this.sel + 3) % 4; sfx('select'); }
      if (input.navDown()) { this.sel = (this.sel + 1) % 4; sfx('select'); }
      const c = input.hit('click') ? Math.floor((this.my - 30) / 22) : -1;
      if (c >= 0 && c < 4) this.sel = c;
      if (act() || (c >= 0 && c < 4)) { this.st = 'run'; this.lead = 1; }
      return;
    }
    this.cd -= dt;
    if (this.st === 'run') {
      this.time += dt;
      this.mark = Math.sin(this.time * 4.2);
      if ((act() || input.hit('click')) && this.cd <= 0) {
        const r = this.rats[this.sel], good = Math.abs(this.mark) < 0.36;
        this.cd = 0.35;
        if (good) { r.boost = 0.55; this.pop('GO ON!', 60 + r.x, 26 + this.sel * 22, GREEN); sfx('pickup'); } else { r.trip = 0.5; this.pop('TRIPPED', 60 + r.x, 26 + this.sel * 22, RED); sfx('hit'); }
      }
      for (const [i, r] of this.rats.entries()) {
        if ((r.turn -= dt) <= 0) { r.turn = rnd(0.4, 1); r.v = i === this.sel ? rnd(12, 20) : rnd(13, 25.5); }
        r.boost = (r.boost || 0) - dt; r.trip = (r.trip || 0) - dt;
        r.x += (r.trip > 0 ? 3 : r.v + (r.boost > 0 ? 16 : 0)) * dt;
      }
      const w = this.rats.reduce((a, b) => (b.x > a.x ? b : a));
      if (w.x >= 148) { this.first = w; this.st = 'end'; this.cd = 1.4; sfx('door'); }
    } else if (this.cd <= 0) {
      if (this.first === this.rats[this.sel]) this.win(`${this.first.name} by a whisker! I told you that one had heart. I told everybody that one had heart.`, this.time, true);
      else this.lose(`${this.first.name} takes the cheese. Yours stopped to smell something. It happens.`);
    }
  }
  draw(ctx, W, H) {
    const { R, T, C } = this.open(ctx, W, H, '#2e2620', this.st === 'pick' ? 'PICK A RAT' : `${this.time.toFixed(1)}S`);
    this.rats.forEach((r, i) => {
      const y = 28 + i * 22, me = i === this.sel, f = this.st === 'run' && this.lead <= 0 && !(r.trip > 0) ? Math.floor(this.t * 14 + i) % 2 : 0, x = 30 + r.x;
      R(4, y, 216, 20, me ? '#5a4a34' : '#40342a'); R(4, y + 19, 216, 1, '#2a221c'); R(190, y, 2, 20, CREAM);
      if (this.st === 'pick') T(r.name, 62, y + 8, me ? GOLD : DIM);
      if (me) { R(6, y + 8, 5, 3, GOLD); R(11, y + 9, 2, 1, GOLD); }
      R(x - 11, y + 15, 18, 2, 'rgba(0,0,0,0.3)'); R(x - 8, y + 8, 13, 7, r.col); R(x + 4, y + 9, 6, 5, r.col); R(x + 4, y + 6, 3, 3, r.col); R(x + 8, y + 10, 1, 1, '#ff4057'); R(x + 10, y + 12, 1, 1, '#f2a8b8'); R(x - 17, y + 11 + f, 9, 1, '#c89098'); R(x - 6 + f * 2, y + 15, 2, 2, '#c89098'); R(x + 3 - f * 2, y + 15, 2, 2, '#c89098');
    });
    R(198, 60, 20, 16, GOLD); R(198, 60, 20, 3, '#ffe680'); R(202, 66, 3, 3, '#c89a20'); R(210, 70, 4, 3, '#c89a20');
    if (this.st === 'run') { R(52, 124, 120, 12, DARK); R(53, 125, 118, 10, '#7a3030'); R(112 - 21, 125, 42, 10, '#3a8a3a'); R(112 + (this.mark || 0) * 57 - 1, 122, 3, 16, CREAM); C('{talk} IN THE GREEN!', 112, 140, CREAM); }
    else if (this.st === 'end') C(`${this.first.name} WINS`, 112, 124, this.first === this.rats[this.sel] ? GREEN : RED, 2);
    else C('{talk} TO PICK', 112, 126, CREAM);
    this.drawPops(ctx, this.bx, this.by);
  }
}

class Dig extends Panel {
  static best = (v) => `${v} s`;
  constructor(...a) { super(...a); this.keys = '{move} AND {talk} TO DIG, {dig} TO MARK, OR CLICK'; this.cols = 8; this.rows = 5; this.cx = 3; this.cy = 2; this.knocks = 0; this.found = 0; this.time = 0; this.cells = Array.from({ length: 40 }, () => ({})); }
  around(i) { const x = i % 8, y = Math.floor(i / 8), out = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && x + a >= 0 && x + a < 8 && y + b >= 0 && y + b < 5) out.push(i + b * 8 + a); return out; }
  lay(i) { // the first dig is always safe, with safe squares round it
    const safe = new Set([i, ...this.around(i)]), rest = shuffle([...Array(40).keys()].filter((k) => !safe.has(k)));
    for (const k of rest.slice(0, 5)) this.cells[k].bad = true;
    for (const k of rest.slice(5, 8)) this.cells[k].gem = true;
    this.laid = true;
  }
  open1(i) {
    const c = this.cells[i];
    if (c.open || c.flag) return;
    if (!this.laid) this.lay(i);
    c.open = true;
    if (c.bad) { this.knocks++; this.shake = 0.4; sfx('hurt'); this.pop(this.knocks > 1 ? 'CRASH!' : 'BONK! HELMET HELD', 112, 60, RED); return; }
    if (c.gem) { this.found++; sfx('rare'); } else sfx('hit');
    if (!this.num(i)) for (const k of this.around(i)) if (!this.cells[k].open) this.open1(k);
  }
  num(i) { return this.around(i).filter((k) => this.cells[k].bad).length; }
  update(dt) {
    this.tickPops(dt);
    this.shake = (this.shake || 0) - dt;
    if (this.over) { if ((this.over -= dt) > 0) return; return this.found >= 3 ? this.win('Three beauties! Nine years of digging and I never got three in one go. Do not tell the others.', Math.round(this.time), true) : this.lose('Roof came in. Happens to the best of us. Happened to me twice before breakfast.'); }
    this.time += dt;
    if (input.navLeft()) this.cx = (this.cx + 7) % 8;
    if (input.navRight()) this.cx = (this.cx + 1) % 8;
    if (input.navUp()) this.cy = (this.cy + 4) % 5;
    if (input.navDown()) this.cy = (this.cy + 1) % 5;
    const mx = Math.floor((this.mx - 12) / 25), my = Math.floor((this.my - 18) / 23), on = mx >= 0 && mx < 8 && my >= 0 && my < 5;
    const click = input.hit('click') && on, rc = input.hit('rclick') && on;
    if (click || rc) { this.cx = mx; this.cy = my; }
    const i = this.cy * 8 + this.cx, c = this.cells[i];
    if ((input.hit('dig') || rc) && !c.open) { c.flag = !c.flag; sfx('select'); } else if (act() || click) this.open1(i);
    if (this.found >= 3 || this.knocks > 1) this.over = 1;
  }
  draw(ctx, W, H) {
    const { R, C, T } = this.open(ctx, W, H, '#2a221c', `CRYSTALS ${this.found}/3`), s = this.shake > 0 ? Math.round(Math.sin(this.t * 50)) : 0;
    this.cells.forEach((c, i) => {
      const x = 12 + (i % 8) * 25 + s, y = 18 + Math.floor(i / 8) * 23;
      if (!c.open) {
        R(x, y, 24, 22, '#6a5644'); R(x, y, 24, 2, '#8a7460'); R(x, y + 20, 24, 2, '#4a3a2e'); R(x + (i * 7) % 15 + 2, y + 6 + (i * 5) % 9, 4, 2, '#5a4838');
        if (c.flag) { R(x + 11, y + 4, 2, 14, CREAM); R(x + 13, y + 4, 6, 5, RED); }
        if (this.over && c.bad) R(x + 8, y + 8, 8, 7, '#8a8a90');
      } else {
        R(x, y, 24, 22, '#1e1814'); R(x, y, 24, 1, '#140e0c');
        if (c.bad) { R(x + 5, y + 6, 14, 11, '#7a7a84'); R(x + 5, y + 6, 14, 3, '#a8a8b0'); R(x + 9, y + 11, 5, 1, '#4a4a54'); }
        else {
          const n = this.num(i);
          if (c.gem) { R(x + 2, y + 7, 7, 10, '#5ab8e0'); R(x + 4, y + 4, 3, 14, '#9ae4ff'); R(x + 4, y + 6, 1, 6, '#ffffff'); }
          if (n) C(String(n), x + (c.gem ? 17 : 12), y + 6, ['', '#8ad0ff', '#9cf0a0', '#ffb030', RED, RED][Math.min(5, n)], 2);
        }
      }
    });
    const x = 12 + this.cx * 25, y = 18 + this.cy * 23;
    R(x - 1, y - 1, 26, 1, GOLD); R(x - 1, y + 22, 26, 1, GOLD); R(x - 1, y, 1, 22, GOLD); R(x + 24, y, 1, 22, GOLD);
    T(this.knocks ? 'HELMET: CRACKED' : 'HELMET: FINE', 12, 138, this.knocks ? RED : GREEN); const r = 'NUMBERS: BAD SPOTS TOUCHING'; T(r, 212 - textWidth(r), 138, DIM);
    this.drawPops(ctx, this.bx, this.by);
  }
}

class Bread extends Mini {
  static best = (v) => `${v} to spare`;
  constructor(...a) {
    super(...a);
    this.keys = 'WALK TO THE CELLS, STAY OUT OF THE LIGHT';
    const f = this.fun, sb = this.sb;
    this.loaves = 4; this.safe = 1.5;
    this.cells = f.hatches.map((h) => ({ x: h.x, y: h.y }));
    const d = f.flow(...f.tileOf(this.spot));
    const beat = (h) => {
      const near = f.reachable((x, y) => { const r = Math.hypot(x - h.x / ST, y - h.y / ST); return r > 1.5 && r < 6 && d[sb.idx(x, y)] > 7; });
      return near.length ? shuffle(near).slice(0, 4).map(([x, y]) => ({ x: (x + 0.5) * ST, y: (y + 0.5) * ST })) : [];
    };
    // each warden walks a beat around one or two of the cells
    this.wardens = this.cells.map((h) => beat(h)).filter((b) => b.length > 1).map((b) => ({ x: b[0].x, y: b[0].y, beat: b, i: 1, path: [], a: 0, wait: 0, anim: 0 }));
  }
  lampOf(w) { return { x: w.x + Math.cos(w.a) * 30, y: w.y + Math.sin(w.a) * 24 }; }
  update(dt) {
    this.tickPops(dt);
    const p = this.p, f = this.fun, sb = this.sb;
    this.safe -= dt;
    for (const w of this.wardens) {
      w.moving = false;
      if (w.wait > 0) { w.wait -= dt; if (w.turn !== undefined) w.a += w.turn * dt; continue; }
      if (!w.path.length) { const to = w.beat[w.i++ % w.beat.length]; w.path = f.route(w, to); w.wait = rnd(0.5, 1.4); w.turn = pick([-1.2, 1.2]); continue; }
      const q = w.path[0], dx = q.x - w.x, dy = q.y - w.y, e = Math.hypot(dx, dy), k = 40 * dt;
      let da = Math.atan2(dy, dx) - w.a; da = Math.atan2(Math.sin(da), Math.cos(da)); w.a += clamp(da, -4 * dt, 4 * dt);
      if (e <= k) { w.x = q.x; w.y = q.y; w.path.shift(); } else { w.x += (dx / e) * k; w.y += (dy / e) * k; }
      w.moving = true; w.anim += dt;
      const L = this.lampOf(w);
      w.sees = Math.hypot(L.x - p.x, (L.y - p.y) * 1.25) < 25 && ![0.25, 0.5, 0.75].some((s) => sb.blocked(w.x + (p.x - w.x) * s, w.y + (p.y - w.y) * s, 1, 1));
    }
    const s = this.safe <= 0 && this.wardens.find((w) => { const L = this.lampOf(w); return Math.hypot(L.x - p.x, (L.y - p.y) * 1.25) < 25 && ![0.25, 0.5, 0.75].some((q) => sb.blocked(w.x + (p.x - w.x) * q, w.y + (p.y - w.y) * q, 1, 1)); });
    if (s) { this.loaves--; this.safe = 2.5; s.say = 1.6; s.wait = 1.4; s.turn = undefined; this.pop('-1 LOAF', p.x, p.y - 34, RED); sfx('hurt'); }
    for (const w of this.wardens) w.say = (w.say || 0) - dt;
    for (const c of this.cells) if (!c.fed && Math.hypot(c.x - p.x, c.y - 4 - p.y) < 22) { c.fed = true; this.loaves--; this.pop(pick(['OH! THANK YOU', 'BREAD? REALLY?', 'BLESS YOU']), c.x, c.y - 22, GREEN); sfx('pickup'); }
    const left = this.cells.filter((c) => !c.fed).length;
    if (!left) return this.win('They wept, you know. One of them asked your name. That is how a war ends, a loaf at a time.', this.loaves);
    if (this.loaves < left) this.lose('The wardens have more bread than the cells do now. Breathe. Watch their steps. Then go.');
  }
  lights() { return this.wardens.map((w) => ({ ...this.lampOf(w), r: 46 })); }
  drawList(ctx, R, ox, oy) {
    const fr = this.sb.frames('wolf'), out = [];
    for (const w of this.wardens) {
      const L = this.lampOf(w);
      out.push({ y: -4, f: () => { ctx.fillStyle = 'rgba(255,214,110,0.30)'; for (let y = -20; y <= 20; y += 2) { const h = Math.round(25 * Math.sqrt(1 - (y * y) / 420)); ctx.fillRect(Math.round(L.x + ox - h), Math.round(L.y + oy + y), h * 2, 2); } } });
      out.push({ y: w.y, f: () => {
        const img = w.moving ? fr.walk[Math.floor(w.anim * 7) % 2] : fr.idle, flip = Math.cos(w.a) < 0;
        R(w.x - 6, w.y - 1, 12, 3, 'rgba(0,0,0,0.3)'); this.g.sprite(img, Math.round(w.x - 12 + ox), Math.round(w.y - 23 + oy), flip);
        R(w.x - 5, w.y - 25, 10, 4, '#3a4a7a'); const lx = w.x + (flip ? -12 : 9); R(lx, w.y - 12, 4, 6, '#3a3a44'); R(lx + 1, w.y - 11, 2, 4, GOLD);
      } });
    }
    for (const c of this.cells) if (c.fed) out.push({ y: c.y + 1, f: () => { R(c.x - 4, c.y - 9, 8, 4, '#d89a50'); R(c.x - 3, c.y - 10, 6, 1, '#f0c880'); } });
    return out;
  }
  draw(ctx, W, H, ox, oy) {
    const p = this.p, todo = this.cells.filter((c) => !c.fed);
    if (todo.length) { const c = todo.reduce((a, b) => (Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b)); this.fun.arrow(ctx, p.x + ox, p.y - 10 + oy, Math.atan2(c.y - p.y, c.x - p.x), GOLD); }
    for (const w of this.wardens) if (w.say > 0) this.sb.bubble(ctx, 'OI! I WILL HAVE THAT', w.x + ox, w.y + oy - 36, DARK, '#ff9a9a');
    this.drawPops(ctx, ox, oy);
    this.strip(ctx, W, `CELLS FED ${this.cells.length - todo.length}/${this.cells.length}   LOAVES ${this.loaves}`);
  }
}

export const GAMES = { fish: Fishing, hens: Hens, race: Race, cups: Cups, toss: Toss, parcels: Parcels, bells: Bells, duel: Duel, bulbs: Bulbs, stew: Stew, drill: Drill, torch: TorchRun, rats: Rats, dig: Dig, bread: Bread };
