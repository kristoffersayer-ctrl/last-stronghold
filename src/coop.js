// Play together online, up to 4 (Kris). Every player's browser runs its own
// copy of the level (same seed, so the same maze) and moves its own animal, so
// your controls never lag. The host's browser also runs the humans and turrets
// and keeps their health; the others tell it what they hit. Puzzle rooms and
// bosses work the same way. After the last boss everyone sees the ending.
//   Shared: the maze (digging, blocks, gates), humans, keys, the exit, the map,
//   the compass and golden-chest Items. Your own: other chests, loot,
//   ingredients, skills, lives.
// Between dungeons you share the open world: see src/coophub.js.
// Messages are small lists or objects with a type in `t`; L is which level they
// are about, so late ones from the last level are dropped.
import { drawHook } from './hookshot.js';
import { Net, CODE_LEN } from './net.js';
import { ANIMALS } from './animals.js';
import { GUN, STARTER } from './loot.js';
import { T, TILE } from './levelgen.js';
import { NODES, difficulty, PHASE_COUNT } from './worldmap.js';
import { phaseName } from './theme.js';
import { SLOTS, SET_IDS } from './armor.js';
import { UTILITY } from './utility.js';
import { ENEMIES } from './enemies.js';
import { ITEM, rollItem } from './items.js';
import { makeRng } from './rng.js';
import { drawText, drawCentered, textWidth } from './font.js';
import { input } from './input.js';
import { sfx, shot, hush } from './sfx.js';
import { meow } from './cat.js';
import { Hub } from './coophub.js';

export const MAX_PLAYERS = 4;
export const PROTO = 4; // raise it when messages change, so old copies are told to refresh
export const COLORS = ['#ffd23f', '#ff5fae', '#ff8430', '#a066ff'];
export const DOWN_TIME = 20; // seconds a teammate has to help you up
export const HELP_TIME = 1.5; // seconds of holding E
export const TOUGHER = 0.5; // extra human health per extra player
export const STREAM = 0.85; // how strong the light between teammates is (1 = no longer faint)
export const DOOR_WAIT = 30; // seconds the exit waits for stragglers once someone stands in it
export const GATHER = 30; // seconds a dungeon's door in the open world waits for the others
const SITE = 'https://kristoffersayer-ctrl.github.io/last-stronghold/';
const WON = 'You beat the Human King together!';
const HUB = ['ball', 'goal', 'keep', 'won']; // what happens in the open world (src/activities.js)
// The light between teammates can be switched off in Options (Kris).
let streams = true;
try { streams = localStorage.getItem('ls-streams') !== 'off'; } catch { /* storage blocked */ }
export const streamsOn = () => streams;
export function toggleStreams() {
  streams = !streams;
  try { localStorage.setItem('ls-streams', streams ? 'on' : 'off'); } catch { /* lasts until reload */ }
}
const KEPT = 'ls-coop';
// Which browser tab you are: a refresh keeps it, so you find your own things again.
let tab = null;
function tabId(set) {
  tab = set ?? tab;
  try { tab ??= sessionStorage.getItem(KEPT); } catch { /* storage blocked */ }
  tab ??= Math.random().toString(36).slice(2, 12);
  try { sessionStorage.setItem(KEPT, tab); } catch { /* storage blocked */ }
  return tab;
}
const records = () => { try { const l = JSON.parse(localStorage.getItem(KEPT)); return Array.isArray(l) ? l.filter((k) => k && typeof k === 'object') : []; } catch { return []; } };
const SEND = 1 / 20, FOES = 1 / 15;
export const num = (v, lo = -1e5, hi = 1e5) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
export const int = (v, lo, hi) => Math.round(num(v, lo, hi));
export const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const WHY = {
  blocked: ['Could not reach the room service.', 'Co-op does not work inside Claude. Play it here:', SITE.replace('https://', '')],
  noroom: ['No room with that code.', 'Check the letters, and that the host still has the room open.'],
  timeout: ['The room did not answer.', "Your networks may block direct connections. Try another one, like a phone's hotspot."],
  failed: ['Could not connect to the host.', "Your networks may block direct connections. Try another one, like a phone's hotspot."],
  full: ['That room is full.', `Up to ${MAX_PLAYERS} can play together.`],
  version: ['You have different versions of the game.', 'Both of you: refresh the page and try again.'],
};

export class Coop {
  constructor(g) {
    Object.assign(this, { g, screen: 'menu', sel: 0, typed: '', code: '', why: null, me: 0, host: false, lobby: false, net: null, L: 0, note: '', near: null, helpT: 0, sendT: 0, foeT: 0, doorT: 0 });
    this.mates = new Map(); // player number -> their animal as we last heard
    this.tiles = new Map(); // host: every change to the maze, for late guests
    this.got = {};
    this.items = []; // the golden-chest Items this party has found
    this.hub = new Hub(this); // the open worlds
    this.wipes = 0; // how often the party ran out of lives
    this.late = []; // host: who joined while a level was ending
  }

  get typing() { return this.screen === 'join' && !this.net; }
  get count() { return this.mates.size + 1; }
  get tough() { return 1 + TOUGHER * (this.party - 1); }
  get playing() { return this.g.state === 'play' || this.g.state === 'clear' || this.hub.here; }

  // ------------------------------------------------------------ the room

  start(net) {
    this.net = net;
    net.onerror = (w) => this.fail(w);
    net.onmessage = (id, m) => { if (this.g.coop === this) this.hear(id, m); };
    this.keepAwake();
    addEventListener('pagehide', (e) => { this.keep(true); if (!e.persisted && this.g.coop === this) this.net?.close(); }); // (the others see at once that you left)
  }

  // Guests: your own run is kept in this browser, so a refresh or a lost
  // connection costs you nothing if you come back to the same game.
  keep(shut = false) {
    const g = this.g;
    if (this.host || g.coop !== this || !g.run?.coop || !g.run.at || this.lobby) return;
    const level = g.state === 'play' ? { L: this.L, chests: g.chests.flatMap((c, i) => (c.open ? [i] : [])), forage: g.forage.flatMap((f, i) => (f.taken ? [i] : [])) } : null;
    const me = { id: tabId(), v: PROTO, code: this.code, when: Date.now(), shut, w: this.wipes, level, drops: g.drops.mine().map((d) => d.k), run: g.run, entry: g.phaseEntry, items: this.items, first: this.firstItems };
    try { localStorage.setItem(KEPT, JSON.stringify([me, ...records().filter((k) => k.id !== me.id)].slice(0, MAX_PLAYERS))); } catch { /* storage blocked: then it is lost */ }
  }
  // What this tab had in the game with that seed, or a tab that is gone by now.
  kept(seed) {
    if (this.host) return null;
    const ok = (k) => k?.v === PROTO && k.code === this.code && k.run?.seed === seed && Date.now() - k.when < 12 * 3600e3 && ANIMALS[k.run.animal] && k.entry && Array.isArray(k.items);
    const list = records().filter(ok), k = list.find((o) => o.id === tabId()) || list.find((o) => o.shut || Date.now() - o.when > 10e3);
    if (k) tabId(k.id);
    return k || null;
  }

  // Guest: into a game that is already going on, with the animal you picked.
  goIn() {
    this.screen = 'wait';
    this.net.send('host', { t: 'hello', v: PROTO, a: this.g.sel, id: tabId(), go: 1 });
    sfx('select');
  }

  hostRoom() {
    this.host = true;
    this.me = 0;
    this.seats = new Map(); // connection -> player number
    this.tabs = new Map(); // connection -> which browser tab it is
    this.screen = 'wait';
    const net = new Net();
    this.start(net);
    net.onleave = (id) => {
      const i = this.seats.get(id);
      this.seats.delete(id);
      this.tabs.delete(id);
      if (i !== undefined) { this.gone(i); net.all({ t: 'bye', i }); }
    };
    net.host((code) => { this.code = code; this.screen = 'lobby'; this.lobby = true; this.g.changed(); });
  }

  join(code) {
    this.host = false;
    this.code = code.slice(0, CODE_LEN);
    this.screen = 'wait';
    const net = new Net();
    this.start(net);
    net.onjoin = () => net.send('host', { t: 'hello', v: PROTO, a: this.g.sel, id: tabId() });
    net.onleave = () => this.end('The host left the room.');
    net.join(this.code);
  }

  fail(why) {
    if (this.g.coop !== this) return;
    if (this.lobby || this.playing) return; // the room itself is fine
    this.net?.close();
    Object.assign(this, { net: null, host: false, screen: 'menu', why: WHY[why] || WHY.failed });
    sfx('hurt');
  }

  // Back to this menu with a message, the room closed.
  end(text) {
    if (this.g.coop !== this) return;
    this.leave();
    const g = this.g, c = new Coop(g);
    c.why = [text];
    g.coop = c;
    g.state = 'coop';
    g.log(text, '#ff9a9a');
    g.changed();
  }

  leave() {
    const g = this.g;
    this.keep(true);
    this.net?.close();
    this.worker?.terminate();
    input.muted = false;
    hush(false);
    if (g.coop !== this) return;
    g.coop = null;
    if (g.run?.coop) Object.assign(g, { run: null, mapView: false, paused: false, inBoss: false, credits: null });
    g.setDialog(null);
    g.state = 'title';
    g.changed();
  }

  // Browsers freeze a tab you can't see; a worker's clock keeps the room going.
  keepAwake() {
    try {
      this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
      this.worker.onmessage = () => { if (document.hidden) this.g.pump?.(); };
    } catch { /* the room pauses while the host's tab is hidden */ }
  }

  gone(i) {
    const m = this.mates.get(i);
    if (!m) return;
    this.mates.delete(i);
    this.g.drops.gone(i);
    this.g.log(`${this.nameOf(m)} left the room.`, m.color);
    this.g.changed();
  }

  nameOf(m) { return `Player ${m.i + 1} (${ANIMALS[m.animal].name})`; }

  seat(i, animal) {
    const sp = this.g.run?.coop && this.g.spawn || { x: 0, y: 0 };
    this.mates.set(i, {
      i, animal: int(animal, 0, ANIMALS.length - 1), color: COLORS[i], remote: true, worn: {}, full: null, gun: STARTER, x: sp.x, y: sp.y, tx: sp.x, ty: sp.y, w: 10, h: 18, vx: 0, vy: 0, face: 1, aim: 0,
      hp: 5, maxHp: 5, lives: 3, inv: 0, dodgeT: 0, dodgeLen: 0.3, dodgeDir: 1, slide: 0, onGround: true, climb: false, cling: false, duck: false, down: false, out: false, atDoor: false, sight: 120, quiet: 0, helped: 0,
    });
  }

  // ------------------------------------------------------------ messages

  // Tell everyone else. fast: may get lost, for things that are sent again anyway.
  emit(t, data, fast = false) {
    if (!this.net) return;
    const m = { ...data, t, L: this.L, f: this.me };
    if (this.host) this.net.all(m, fast);
    else this.net.send('host', m, fast);
  }

  hear(id, m) {
    if (this.host) {
      if (m.t === 'hello') return this.hello(id, m);
      const from = this.seats.get(id);
      if (from === undefined || !['st', 'me', 'tile', 'shot', 'nade', 'hit', 'alert', 'hack', 'key', 'gate', 'door', 'find', 'item', 'route', 'help', 'walk', 'drop', 'take', ...HUB].includes(m.t)) return;
      m.f = from;
      if (!['hit', 'alert', 'take'].includes(m.t)) this.net.all(m, m.t === 'st' || m.t === 'walk', id); // pass it on to the others
    } else if (!this.me && !['welcome', 'pick', 'no'].includes(m.t)) return; // not in yet
    else if (['welcome', 'pick', 'lobby', 'begin', 'sync', 'no', 'bye', 'clear', 'over', 'town', 'hub'].includes(m.t)) return this.fromHost(m);
    const q = this.mates.get(m.f);
    if (!q) return;
    if (m.t === 'me') return this.dress(q, m);
    if (m.L !== this.L || !this.playing) return;
    if (['drop', 'take', 'gave'].includes(m.t)) return this.g.drops.hear(m, q);
    if (this.hub.here) this.hub.hear(m, q); else this.world(m, q);
  }

  hello(id, m) {
    const no = (why) => { this.net.send(id, { t: 'no', why }); setTimeout(() => this.net?.drop(id), 1000); };
    if (m.v !== PROTO) return no('version');
    if (this.seats.has(id)) return;
    // back before we noticed that the old connection was lost: free that seat
    if (typeof m.id === 'string') for (const [old, t] of [...this.tabs]) if (t === m.id && old !== id) { this.tabs.delete(old); this.net.drop(old); }
    const i = [1, 2, 3].find((k) => ![...this.seats.values()].includes(k));
    if (!i) return no('full');
    if (this.g.run?.coop && !this.lobby && !m.go) return this.net.send(id, { t: 'pick', seed: this.g.run.seed }); // the game is on: let them choose an animal first
    this.seats.set(id, i);
    if (typeof m.id === 'string') this.tabs.set(id, m.id);
    this.seat(i, m.a);
    this.net.send(id, { t: 'welcome', i });
    this.share();
    sfx('rare');
    this.g.log(`${this.nameOf(this.mates.get(i))} joined.`, COLORS[i]);
    if (this.g.run?.coop && this.g.state === 'play') {
      // the game is on: give them the level as it is now
      const g = this.g, k = g.keys.filter((q) => q.taken).map((q) => q.id);
      this.net.send(id, this.beginMsg());
      this.net.send(id, { t: 'sync', L: this.L, tiles: [...this.tiles], keys: k, gates: [...g.openedGates], door: !!g.door && !g.door.locked, out: g.inBoss && g.door ? [g.door.x, g.door.y] : 0, left: [...g.guards, ...g.turrets].map((e) => e.nid), hacked: g.hacked.map((e) => e.nid), map: g.hasMap, compass: g.hasCompass, items: this.items, drops: g.drops.state(), gold: !!this.chest('golden')?.open, routes: [[0, g.route], ...[...this.mates.values()].map((q) => [q.i, q.path])] });
      for (const e of g.guards) if (e.minion) this.net.send(id, { ...this.foeMsg(e), t: 'foe', L: this.L, f: 0 });
      this.shareMe();
      this.dressAll(id, i);
    } else if (this.g.run?.coop && this.hub.here) {
      this.net.send(id, this.townMsg());
      this.catchUp(id, i);
    } else if (this.g.run?.coop && !this.lobby) this.late.push([id, i]); // between levels: they come along to the open world
    this.g.changed();
  }

  // What happened in the open world before they came.
  catchUp(id, i) {
    this.net.send(id, { t: 'hub', L: this.L, items: this.items, fun: this.hub.state(), drops: this.g.drops.state() });
    this.shareMe();
    this.dressAll(id, i);
  }
  dressAll(id, i) { for (const q of this.mates.values()) if (q.i !== i) this.net.send(id, { t: 'me', f: q.i, a: q.animal, worn: q.worn }); }

  // Who is in the room, to everyone.
  share() { this.net.all({ t: 'lobby', who: [[0, this.g.sel], ...[...this.mates.values()].map((m) => [m.i, m.animal])] }); }

  shareMe() {
    const r = this.g.run;
    this.emit('me', { a: r ? r.animal : this.g.sel, worn: r?.worn || {} });
  }

  dress(q, m) {
    q.animal = int(m.a, 0, ANIMALS.length - 1);
    q.worn = {};
    for (const k of SLOTS) if (SET_IDS.includes(m.worn?.[k])) q.worn[k] = m.worn[k];
    q.full = SLOTS.every((k) => q.worn[k] && q.worn[k] === q.worn[SLOTS[0]]) ? q.worn[SLOTS[0]] : null;
    this.g.changed();
  }

  fromHost(m) {
    const g = this.g;
    if (m.t === 'no') { this.net.close(); this.lobby = false; return this.fail(m.why); }
    if (m.t === 'welcome') { this.me = int(m.i, 1, 3); this.screen = 'lobby'; this.lobby = true; sfx('rare'); g.changed(); return; }
    if (m.t === 'pick') {
      const k = this.kept(m.seed);
      if (k) { g.sel = k.run.animal; return this.goIn(); } // you were here before
      this.screen = 'pick';
      sfx('rare');
      return g.changed();
    }
    if (m.t === 'bye') return this.gone(m.i);
    if (m.t === 'lobby') {
      for (const [i, a] of m.who || []) {
        if (i === this.me || !(i >= 0 && i < MAX_PLAYERS)) continue;
        if (this.mates.has(i)) this.mates.get(i).animal = int(a, 0, ANIMALS.length - 1); else this.seat(i, a);
      }
      g.changed();
      return;
    }
    if (m.t === 'begin') return this.begin(m);
    if (m.t === 'town') return this.town(m);
    if (m.t === 'over') return m.won ? this.won() : this.over();
    if (m.L !== this.L || !this.playing) return;
    if (m.t === 'clear') return g.levelDone();
    if (m.t === 'hub') { this.hadItems(m.items); this.hub.sb.fun.join?.(m.fun); g.drops.load(m.drops, this.back?.drops); return; }
    if (m.t === 'sync') {
      this.apply(() => { for (const [i, v] of m.tiles || []) this.setTile(i, v, true); });
      for (const id of m.keys || []) this.takeKey(id);
      for (const id of m.gates || []) { g.keysHeld.add(id); g.openedGates.add(id); }
      if (m.door && g.door) g.door.locked = false;
      const left = new Set(m.left);
      g.guards = g.guards.filter((e) => left.has(e.nid));
      for (const n of m.hacked || []) this.hacked(n);
      g.turrets = g.turrets.filter((e) => left.has(e.nid));
      if (m.out && g.inBoss) { g.boss = null; g.door = { x: num(m.out[0]), y: num(m.out[1]), w: 16, h: 32 }; } // the boss is already beaten
      if (m.map) this.find('map');
      if (m.compass) this.find('compass');
      if (m.gold && this.chest('golden')) this.chest('golden').open = true;
      const was = this.back?.level;
      if (was?.L === this.L) { // what you opened and picked here before stays that way
        for (const i of was.chests) if (g.chests[i]) g.chests[i].open = true;
        for (const i of was.forage) if (g.forage[i]) g.forage[i].taken = true;
      }
      for (const [i, r] of m.routes || []) if (this.mates.has(i)) this.drawn(this.mates.get(i), r);
      this.hadItems(m.items);
      g.drops.load(m.drops, this.back?.drops);
    }
  }

  // The Items the others found before you came (the ones that work once are used up).
  hadItems(list) {
    const g = this.g, had = (Array.isArray(list) ? list : []).filter((id) => Object.hasOwn(ITEM, id)).slice(this.items.length, 60); // (back again? only what is new)
    if (!had.length) return;
    this.items.push(...had);
    g.run.items.push(...had.filter((id) => ITEM[id].mods));
    g.refreshSkills();
    if (g.state === 'play') g.player.hp = g.maxHp;
    g.log(`Your friends share the Items they found: ${had.map((id) => ITEM[id].name).join(', ')}.`, '#ffd23f');
    g.changed();
  }

  // ------------------------------------------------------------ the open world

  townMsg() {
    const r = this.g.run;
    return { t: 'town', L: this.L, seed: r.seed, phase: r.phase, cleared: r.cleared, at: r.at, w: this.wipes };
  }

  // Host: everyone to the open world of a phase, outside the stop `at`.
  // again: everyone is out of lives, so the phase starts over.
  goTown(phase, cleared, at, again = false) {
    const seed = this.g.run?.seed ?? (Math.random() * 1e9) >>> 0, extra = again ? { again, items: this.items.slice(0, this.firstItems) } : {};
    if (again) this.wipes++;
    this.town({ L: this.L + 1, seed, phase, cleared, at, w: this.wipes, ...extra });
    this.net.all({ ...this.townMsg(), ...extra });
    for (const [id, i] of this.late.splice(0)) if (this.seats.has(id)) this.catchUp(id, i);
  }

  town(m) {
    const g = this.g, phase = int(m.phase, 1, PHASE_COUNT);
    this.L = m.L;
    this.lobby = false;
    this.near = null;
    this.skipEnding();
    if (m.again && g.run?.coop && g.phaseEntry) this.startOver(m.items);
    const run = this.ownRun(m), before = run.phase, fresh = !run.at;
    if (before !== phase) run.companions = [];
    // (going into the shop is each player's own business)
    Object.assign(run, { seed: m.seed >>> 0, phase, inLevel: null, at: NODES[m.at] ? m.at : 'start', lives: Math.max(1, run.lives), cleared: (Array.isArray(m.cleared) ? m.cleared : []).filter((id) => NODES[id]) });
    Object.assign(g, { mapView: false, paused: false, inBoss: false });
    input.muted = false;
    hush(false);
    sfx('door');
    g.openMap();
    this.hub.arrive();
    this.wornKey = '';
    if (fresh || before !== phase || m.again) this.phaseBegins();
    if (fresh || before !== phase) g.log(`Phase ${phase}: ${phaseName(phase)}.`, '#ffd23f');
    if (fresh) g.log('Look around together. To start a dungeon, everyone goes to its door and presses {talk}. Shops, scrap and activity prizes are your own.', '#9cf0a0');
  }

  // Remember how you came into this phase, in case a boss sends you all back to its start.
  phaseBegins() {
    this.g.markPhaseStart();
    this.firstItems = this.items.length;
  }

  // Back to how you were then. items: what the party had found by then (more
  // than you knew of, if you joined later: you keep those).
  startOver(items) {
    const g = this.g, had = (Array.isArray(items) ? items : []).filter((id) => Object.hasOwn(ITEM, id)).slice(0, 60);
    g.run = structuredClone(g.phaseEntry);
    g.run.lives = Math.max(1, g.run.lives);
    g.run.items.push(...had.slice(this.firstItems).filter((id) => ITEM[id].mods));
    this.items = had;
    g.refreshSkills();
    g.log(`Everyone is out of lives. Phase ${g.run.phase} starts over from the beginning.`, '#ff6b81');
  }

  // Your own run in this room: made the first time you need it.
  ownRun({ seed, w }) {
    const g = this.g;
    this.wipes = int(w, 0, 1e6);
    if (g.run?.coop) return g.run;
    g.newRun(g.sel, true);
    Object.assign(g.run, { coop: true, at: null });
    this.items = [];
    const k = this.kept(seed);
    this.back = k;
    if (k) {
      const wiped = k.w !== this.wipes, first = k.first || 0; // the phase started over while you were away: for you too
      Object.assign(g, { run: wiped ? structuredClone(k.entry) : k.run, phaseEntry: k.entry });
      Object.assign(this, { items: wiped ? k.items.slice(0, first) : k.items, firstItems: first });
      g.refreshSkills();
      g.log('Welcome back! You still have everything you had.', '#9cf0a0');
    }
    return g.run;
  }

  // ------------------------------------------------------------ a dungeon

  beginMsg() {
    const r = this.g.run;
    return { t: 'begin', L: this.L, seed: r.seed, phase: r.phase, id: r.inLevel, boss: !!this.g.inBoss, pz: r.puzzleSeed ?? 0, party: this.party, w: this.wipes };
  }

  // Host: everyone into a dungeon or the puzzle room, or from a Gate on to its boss.
  enter(id, boss = false) {
    const run = this.g.run;
    if (NODES[id].kind === 'puzzle') this.g.rollPuzzle();
    this.begin({ L: this.L + 1, seed: run.seed, phase: run.phase, id, boss, pz: run.puzzleSeed ?? 0, party: this.count, w: this.wipes });
    this.net.all(this.beginMsg());
  }

  // Host: it is cleared, so back out to the open world (after a boss, the next one).
  next() {
    if (!this.host) return;
    const run = this.g.run, id = run.inLevel, cleared = [...run.cleared, id];
    if (!NODES[id].gate) return this.goTown(run.phase, cleared, id);
    if (run.phase < PHASE_COUNT) return this.goTown(run.phase + 1, [], 'start');
    this.net.all({ t: 'over', won: true });
    this.won();
  }

  begin(m) {
    const g = this.g, id = NODES[m.id] ? m.id : 'd1', phase = int(m.phase, 1, PHASE_COUNT), boss = !!m.boss && !!NODES[id].gate;
    this.skipEnding();
    this.L = m.L;
    this.party = int(m.party, 1, MAX_PLAYERS);
    this.lobby = false;
    this.tiles.clear();
    Object.assign(this, { near: null, helpT: 0, doorT: 0, foesK: 0, sent: new WeakSet() });
    if (this.hub.here) this.hub.close();
    const run = this.ownRun(m), first = !run.at || run.phase !== phase; // (you joined in the middle of a phase)
    if (run.phase !== phase) run.companions = [];
    Object.assign(run, { seed: m.seed >>> 0, phase, inLevel: id, at: id, puzzleSeed: m.pz >>> 0, lives: Math.max(1, run.lives) });
    if (first) this.phaseBegins();
    input.muted = false;
    sfx('door');
    if (boss) g.log('The Gate opens. Something big waits beyond the door...', '#ff6b81');
    g.startLevel(difficulty(phase, id), id, boss);
    for (const q of this.mates.values()) Object.assign(q, { x: g.spawn.x, y: g.spawn.y, tx: g.spawn.x, ty: g.spawn.y, down: false, out: false, atDoor: false, quiet: 0, path: [], route: [] });
    for (const e of g.guards) { e.tx = e.x; e.ty = e.y; }
    this.wornKey = '';
    if (boss && this.count > 1) g.log(`The boss is tougher because there are ${this.count} of you. They go after one of you at a time, so the others can hit them from behind. If everyone runs out of lives, the phase starts over.`, '#9cf0a0');
    else if (NODES[id].kind === 'puzzle' && this.count > 1) g.log('Solve it together. Each of you carries the dirt you dig, and everyone can climb on what you build. It ends when everyone is in the exit, or 30 seconds after the first.', '#9cf0a0');
    else if (this.count > 1) g.log(`${this.count} of you are in here. Humans are tougher for it. If a friend goes down, stand next to them and hold {talk}. Chests, loot and freed prisoners are each your own. The level ends when everyone is in the exit, or ${DOOR_WAIT} seconds after the first.`, '#9cf0a0');
  }

  // The King is beaten: everyone watches the ending and the credits at their own
  // pace, and comes back to the room after it (see update() in src/game.js).
  won() {
    const g = this.g;
    if (!g.run?.coop) return this.over(WON); // (you came in after the fight)
    Object.assign(this, { lobby: true, screen: 'lobby', near: null, late: [] });
    Object.assign(g, { mapView: false, paused: false, inBoss: false, runRecord: null, state: 'won', timer: 0 });
    g.run.inLevel = null;
    input.muted = false;
    hush(false);
    g.setDialog(null);
    g.log(`The last king of men has fallen. Final score: ${g.run.score}.`, '#ffd23f');
    g.changed();
  }
  backToRoom() { this.over(WON); }

  // The host starts again while you still watch the ending: off you go, with a fresh run.
  skipEnding() {
    const g = this.g;
    if (g.state === 'won' || g.state === 'credits') Object.assign(g, { credits: null, run: null });
  }

  // Nobody left standing (or the ending is over): back to the room.
  over(text = 'Everyone is down. Game over!') {
    const g = this.g;
    this.note = text;
    if (this.hub.here) this.hub.close();
    Object.assign(g, { run: null, mapView: false, paused: false, inBoss: false, credits: null, state: 'coop' });
    this.late = [];
    input.muted = false;
    g.setDialog(null);
    this.lobby = true;
    this.screen = 'lobby';
    for (const q of this.mates.values()) { q.worn = {}; q.full = null; }
    sfx(text === WON ? 'select' : 'hurt');
    g.changed();
  }

  // One step of a level. Menus, the map and being down don't stop the world:
  // it just goes on without your keys.
  play(dt) {
    const g = this.g, p = g.player;
    let busy = true;
    if (input.hit('mapview') && !g.dialog) g.toggleMapView();
    else if (g.mapView) { if (input.hit('pause') || input.hit('back') || input.hitBar()) g.toggleMapView(); }
    else if (g.dialog) g.updateDialog();
    else if (g.paused) {
      if (input.hit('fmj')) g.askExitLevel();
      else if (input.hitBar() || input.hit('pause') || input.hit('back')) g.paused = false;
    } else if (input.hit('pause') || input.hit('back')) g.paused = true;
    else if (p.down) { if (input.hitBar() && g.run.lives > 1) this.respawn(); }
    else if (input.hit('brew')) g.brewMenu();
    else busy = false;
    if (g.coop !== this || g.state !== 'play') return; // left the room
    const cam = g.mapView ? [g.camX, g.camY] : null;
    input.muted = busy;
    try { g.updatePlay(dt); } finally { input.muted = false; }
    if (cam) { [g.camX, g.camY] = cam; g.updateMapView(dt); }
    if (g.state !== 'play') return;
    this.helping(dt, busy);
    if (p.down) this.lying(dt);
    this.exitClock(dt);
    if (this.host) this.judge(dt);
    if (g.state === 'play') this.flush(); // (judge may just have ended it)
  }

  // Every step, whatever you're looking at: move the others, send your news.
  tick(dt) {
    if (!this.playing) return;
    if ((this.keepT = (this.keepT ?? 3) - dt) <= 0) { this.keepT = 3; this.keep(); }
    if (this.hub.here) return this.hub.tick(dt);
    const g = this.g, p = g.player;
    for (const q of this.mates.values()) {
      const k = Math.min(1, dt * 14);
      q.tx += q.vx * dt * 0.8; // guess a little ahead between messages
      q.x += (q.tx - q.x) * k;
      q.y += (q.ty - q.y) * k;
      q.dodgeT = Math.max(0, q.dodgeT - dt);
      q.quiet += dt;
      q.helped -= dt;
    }
    if (this.count > 1 && (this.mapT = (this.mapT || 0) - dt) <= 0) { this.mapT = 0.5; if (g.ui) g.ui.mapDirty = true; }
    if ((this.sendT -= dt) > 0) return;
    this.sendT = SEND;
    const r = g.run, flags = (p.onGround ? 1 : 0) | (p.climb ? 2 : 0) | (p.cling || p.hang ? 4 : 0) | (p.duck ? 8 : 0) | (p.down ? 16 : 0) | (p.down?.out ? 32 : 0) | (p.atDoor ? 64 : 0);
    this.emit('st', { s: [r1(p.x), r1(p.y), Math.round(p.vx), Math.round(p.vy), p.face, r2(g.aim ?? 0), flags, p.slide || 0, r2(Math.max(0, p.dodgeT)), r2(p.dodgeLen || 0.3), p.dodgeDir || 1, r1(p.hp), g.maxHp, r.lives, r.gun, Math.round(g.fx.sight * g.items.sight), r.dirt, ...(p.hook && !p.down ? [r1(p.hook.x), r1(p.hook.y)] : [])] }, true);
    this.shareLook();
  }

  // New clothes? Show the others.
  shareLook() {
    const r = this.g.run, key = JSON.stringify(r.worn) + r.animal;
    if (key !== this.wornKey) { this.wornKey = key; this.shareMe(); }
  }

  // ------------------------------------------------------------ the shared world

  // What another player (q) did, or what the host's humans did.
  world(m, q) {
    const g = this.g;
    if (m.t === 'st') {
      const s = m.s || [], fl = int(s[6], 0, 127);
      const far = Math.hypot(num(s[0]) - q.x, num(s[1]) - q.y) > 90;
      Object.assign(q, { tx: num(s[0]), ty: num(s[1]), vx: num(s[2], -900, 900), vy: num(s[3], -900, 900), face: s[4] < 0 ? -1 : 1, aim: num(s[5], -7, 7), slide: num(s[7], -1, 1), dodgeT: num(s[8], 0, 1), dodgeLen: num(s[9], 0.1, 1), dodgeDir: s[10] < 0 ? -1 : 1, hp: num(s[11], 0, 99), maxHp: num(s[12], 1, 99), lives: int(s[13], 0, 99), gun: GUN[s[14]] ? s[14] : STARTER, sight: num(s[15], 0, 400), dirt: int(s[16], 0, 99), hook: s.length > 18 ? { x: num(s[17]), y: num(s[18]) } : null, onGround: !!(fl & 1), climb: !!(fl & 2), cling: !!(fl & 4), duck: !!(fl & 8), out: !!(fl & 32), atDoor: !!(fl & 64), quiet: 0 });
      q.h = q.duck ? 9 : 18;
      if (far) { q.x = q.tx; q.y = q.ty; } // respawned
      const down = !!(fl & 16) && !(q.helped > 0); // (they may not know yet that you helped them)
      if (down && !q.down) { g.log(`${this.nameOf(q)} is down! Stand next to them and hold {talk}.`, q.color); sfx('hurt'); }
      q.down = down;
      return;
    }
    if (m.t === 'foes') return this.host || this.heardFoes(m);
    if (m.t === 'kill') return this.host || this.killed(m);
    if (m.t === 'foe') return this.host || this.newFoe(m);
    if (m.t === 'say') return this.host || this.said(m);
    if (m.t === 'hit' || m.t === 'alert') return this.host && this.struck(m, q);
    if (m.t === 'tile') return this.apply(() => this.setTile(m.i, m.v));
    if (m.t === 'shot') return this.ghosts(m, q);
    if (m.t === 'nade') {
      if (!UTILITY[m.k] || g.grenades.length > 40) return;
      const foe = !!m.e && m.f === 0; // a boss threw it: it can hurt you (but the host's copy does the digging)
      g.grenades.push({ type: m.k, x: num(m.p?.[0]), y: num(m.p?.[1]), vx: num(m.p?.[2], -900, 900), vy: num(m.p?.[3], -900, 900), fuse: num(m.u, 0.1, 3) || 1.2, spin: 0, told: true, ...(foe ? { enemy: true, copy: true } : { ghost: true }) });
      if (this.close(m.p?.[0], m.p?.[1])) sfx('toss', 1, 0.6);
      return;
    }
    if (m.t === 'hack') return this.hacked(m.n);
    if (m.t === 'key') { if (this.takeKey(m.id)) { g.log(`${this.nameOf(q)} found a key. It opens the way for all of you.`, q.color); sfx('rare'); } return; }
    if (m.t === 'gate') { g.keysHeld.add(m.id); g.openedGates.add(m.id); g.log(`${this.nameOf(q)} opened a gate.`, q.color); sfx('open'); return; }
    if (m.t === 'door') { if (g.door) { g.door.locked = false; g.openedGates.add(g.lvl.exitKey?.id); g.log(`${this.nameOf(q)} unlocked the exit door!`, q.color); sfx('rare'); } return; }
    if (m.t === 'find') {
      this.find(m.what === 'map' ? 'map' : 'compass');
      g.log(`${this.nameOf(q)} found the ${m.what === 'map' ? 'level map' : 'compass'}. You all get it.`, q.color);
      sfx('rare');
      return;
    }
    if (m.t === 'route') return this.drawn(q, m.r);
    if (m.t === 'item') {
      const c = this.chest('golden');
      if (!Object.hasOwn(ITEM, m.id) || !c || c.open) return; // (open: you both got to it at once, so you have it)
      c.open = true;
      g.log(`${this.nameOf(q)} opened the golden chest. You all get the Item.`, q.color);
      return this.gain(m.id);
    }
    if (m.t === 'help' && m.who === this.me && g.player.down) {
      const p = g.player;
      p.down = null;
      p.hp = Math.min(2, g.maxHp);
      p.inv = 2;
      g.popup('Back up!', p.x + 5, p.y - 12, '#9cf0a0');
      g.log(`${this.nameOf(q)} helped you up.`, q.color);
      sfx('rare');
      g.changed();
    }
  }

  close(x, y) { const p = this.g.player; return Math.abs(x - p.x) < 260 && Math.abs(y - p.y) < 160; }
  inBox(b) { for (const q of this.mates.values()) if (overlap(q, b)) return true; return false; }

  takeKey(id) {
    const g = this.g, k = g.keys.find((q) => q.id === id);
    if (!k || k.taken) return false;
    k.taken = true;
    g.keysHeld.add(id);
    if (g.ui) g.ui.mapDirty = true;
    g.changed();
    return true;
  }

  // Changes to the maze. tile() hears every one this browser makes.
  tile(i, v) {
    if (this.host) this.tiles.set(i, v);
    if (!this.applying) this.emit('tile', { i, v });
  }
  apply(fn) { this.applying = true; try { fn(); } finally { this.applying = false; } }
  setTile(i, v, silent = false) {
    const g = this.g, w = g.lvl.width, types = Object.values(T);
    if (!Number.isInteger(i) || i < 0 || i >= g.grid.length || !types.includes(v)) return;
    const was = g.grid[i], tx = i % w, ty = Math.floor(i / w);
    if (was === v) return;
    g.setTile(tx, ty, v);
    if (v === T.DIRT) g.placed.set(i, 10);
    else { g.placed.delete(i); g.dirtHp.delete(i); g.secretHp.delete(i); g.concreteHp.delete(i); }
    if (silent) return;
    g.burst(tx * TILE + 8, ty * TILE + 8, g.digColor(v === T.DIRT ? v : was), 8, 70);
    if (was === T.SECRET) g.secretOpened(tx, ty);
  }

  hacked(n) {
    const g = this.g, e = g.turrets.find((q) => q.nid === n);
    if (!e) return;
    g.turrets.splice(g.turrets.indexOf(e), 1);
    g.hacked.push(Object.assign(e, { cd: 0.5, flash: 0 }));
  }

  // ---- shots: teammates' (and on a guest's screen the humans') bullets

  flush() {
    const g = this.g, mine = [], foes = [];
    for (const b of g.bullets) {
      if (b.ghost || b.told) continue;
      b.told = true;
      (b.friendly ? mine : foes).push(b);
    }
    const pack = (b) => [r1(b.x), r1(b.y), Math.round(b.vx), Math.round(b.vy), r2(b.t), (b.small ? 1 : 0) | (b.pierce ? 2 : 0) | (b.fmj ? 4 : 0) | (b.bot ? 8 : 0), b.splash || 0];
    if (mine.length) this.emit('shot', { g: g.run.gun, b: mine.map(pack) });
    if (foes.length && this.host) this.emit('shot', { e: 1, b: foes.map((b) => [...pack(b), b.dmg ?? 1, b.grav || 0, b.kind || 0, b.blast || 0]) });
    for (const n of g.grenades) {
      if (n.ghost || n.told) continue;
      n.told = true;
      this.emit('nade', { k: n.type, e: n.enemy ? 1 : 0, u: r2(n.fuse), p: [r1(n.x), r1(n.y), Math.round(n.vx), Math.round(n.vy)] });
    }
  }

  ghosts(m, q) {
    const g = this.g, list = Array.isArray(m.b) ? m.b.slice(0, 24) : [];
    if (!list.length || g.bullets.length > 400 || (m.e && m.f !== 0)) return;
    const gun = GUN[m.g] || GUN[STARTER], bot = list[0][5] & 8;
    for (const b of list) {
      const base = { x: num(b[0]), y: num(b[1]), vx: num(b[2], -1500, 1500), vy: num(b[3], -1500, 1500), t: num(b[4], 0, 4), small: !!(b[5] & 1), hit: new Set(), told: true };
      if (m.e) g.bullets.push({ ...base, friendly: false, dmg: num(b[7], 0, 4), grav: num(b[8], 0, 900) || undefined, kind: ['bag', 'shell'].includes(b[9]) ? b[9] : undefined, blast: num(b[10], 0, 60) || undefined });
      else g.bullets.push({ ...base, friendly: true, ghost: true, pierce: !!(b[5] & 2), fmj: !!(b[5] & 4), splash: num(b[6], 0, 90) || undefined, color: b[5] & 8 ? '#9cf0a0' : gun.color });
    }
    if (!this.close(num(list[0][0]), num(list[0][1]))) return;
    const k = list[0][9];
    if (!m.e) bot ? shot('foeRifle') : sfx(gun.id, 0.97 + Math.random() * 0.06, 0.6);
    else if (k === 'shell') sfx('foeLauncher');
    else if (k === 'bag') sfx('toss');
    else shot(list[0][5] & 1 ? 'foeShotgun' : 'foeRifle');
    if (!m.e && !bot) q.aim = Math.atan2(num(list[0][3]), num(list[0][2]));
  }

  // Does a bullet that isn't for us stop here? (a human for a teammate's shot, a teammate for a human's)
  ghostHits(b) {
    if (b.friendly) return !b.pierce && [...this.g.guards, ...this.g.turrets].some((e) => b.x > e.x - 2 && b.x < e.x + e.w + 2 && b.y > e.y - 4 && b.y < e.y + e.h + 2);
    for (const q of this.mates.values()) if (!q.down && q.dodgeT <= 0 && b.x > q.x && b.x < q.x + q.w && b.y > q.y && b.y < q.y + q.h) return true;
    return false;
  }

  ghostBlast(b) {
    const g = this.g;
    g.burst(b.x, b.y, '#ffb030', 22, 160);
    g.burst(b.x, b.y, '#ff5a2e', 12, 100);
    if (this.close(b.x, b.y)) { g.shake = Math.max(g.shake, 0.15); sfx('blast', 1, 0.7); }
  }

  // ---- humans

  // Guest: your shot landed. The host counts it; you see it at once.
  hit(e, dmg, air) {
    e.hp = Math.max(0.01, e.hp - dmg);
    this.emit('hit', { n: e.nid, d: r2(dmg), s: e.stun > 0.3 ? r2(e.stun) : 0, a: air ? 1 : 0 });
  }
  alert(e) { if (!this.host) this.emit('alert', { n: e.nid, d: e.dir }); }

  // Host: a guest hit or startled a human.
  struck(m, q) {
    const g = this.g, isGuard = g.guards.some((o) => o.nid === m.n), e = (isGuard ? g.guards : g.turrets).find((o) => o.nid === m.n);
    if (!e) return;
    if (isGuard && !e.alerted) { e.alerted = true; e.dir = Math.sign(q.x - e.x) || e.dir; }
    if (m.t === 'alert') { e.dir = m.d < 0 ? -1 : 1; return; }
    if (m.s && isGuard) e.stun = Math.max(e.stun || 0, num(m.s, 0, 6));
    e.hp -= num(m.d, 0, 500);
    e.flash = 0.08;
    if (e.hp > 0) return;
    this.fell(e, q.i, !!m.a);
    g.die(e, isGuard, !!m.a, false);
  }

  // Host: tell the others that one is beaten (where a boss fell, the way out appears).
  fell(e, by, air) { if (this.host) this.emit('kill', { n: e.nid, by, air, p: e.d?.boss ? [r1(e.x), r1(e.y)] : 0 }); }

  // Guest: the host says one fell. Everyone gets their own loot from it.
  killed(m) {
    const g = this.g, isGuard = g.guards.some((o) => o.nid === m.n), e = (isGuard ? g.guards : g.turrets).find((o) => o.nid === m.n);
    if (e && Array.isArray(m.p)) { e.x = num(m.p[0]); e.y = num(m.p[1]); }
    if (e) g.die(e, isGuard, !!m.air, m.by === this.me);
  }

  // Someone a boss called in.
  foeMsg(e) { return { n: e.nid, k: e.type, s: [r1(e.x), r1(e.y), r1(e.hp), r1(e.maxHp), e.dir] }; }
  newFoe(m) {
    const g = this.g, d = Object.hasOwn(ENEMIES, m.k) && ENEMIES[m.k], s = m.s || [], x = num(s[0]), y = num(s[1]);
    if (!d || d.boss || g.guards.length > 80 || g.guards.some((e) => e.nid === m.n)) return;
    g.guards.push({ nid: m.n, type: m.k, d, minion: true, x, y, tx: x, ty: y, w: d.w, h: d.h, vx: 0, vy: 0, dir: s[4] < 0 ? -1 : 1, hp: num(s[2], 0.01, 9999), maxHp: num(s[3], 1, 9999), cd: 1, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true });
  }

  // ---- bosses: the host runs them, and what they shout and blow up shows for everyone

  // Who a boss is after. It stays on one of you for a while, so the others get
  // openings. From the ceiling it picks anyone; on the floor, whoever is nearest.
  prey(e, all, nearest, dt) {
    const hid = e.act === 'hidden', rope = e.d.rope || e.form === 'rope';
    e.preyT = (e.preyT ?? 0) - dt;
    if (!all.includes(e.prey) || (rope ? hid && !e.wasHid : e.preyT <= 0)) {
      e.prey = rope ? all[Math.floor(Math.random() * all.length)] : nearest(e);
      e.preyT = 2.5;
    }
    e.wasHid = hid;
    return e.prey;
  }

  // Runs fn and sends along what it pops up, logs and bursts.
  telling(fn) {
    const g = this.g, was = Object.getPrototypeOf(g), p = [], l = [], b = [];
    g.popup = (text, x, y, c = '#ffffff') => { p.push([text, r1(x), r1(y), c]); was.popup.call(g, text, x, y, c); };
    g.log = (text, c, who) => { l.push([text, c]); was.log.call(g, text, c, who); };
    g.burst = (x, y, c, n = 8, v = 90) => { b.push([r1(x), r1(y), c, n, v]); was.burst.call(g, x, y, c, n, v); };
    try { fn(); } finally { delete g.popup; delete g.log; delete g.burst; }
    if (p.length || l.length || b.length) this.emit('say', { p, l, b });
  }
  said(m) {
    const g = this.g, list = (v) => (Array.isArray(v) ? v.slice(0, 8) : []), words = (v) => String(v).replace(/[<>&]/g, '').slice(0, 160), color = (c) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : '#ffffff');
    for (const q of list(m.p)) g.popup(words(q?.[0]), num(q?.[1]), num(q?.[2]), color(q?.[3]));
    for (const q of list(m.l)) g.log(words(q?.[0]), color(q?.[1]));
    for (const q of list(m.b)) g.burst(num(q?.[0]), num(q?.[1]), color(q?.[2]), int(q?.[3], 0, 40), num(q?.[4], 0, 300));
  }

  bossState(e) { return [e.w, e.act || '', e.mode || '', e.form || '', (e.open ? 1 : 0) | (e.charging > 0 ? 2 : 0), e.shield ?? null, e.laser == null ? null : r2(e.laser)]; }
  bossNews(e, b) {
    const g = this.g, act = String(b[1]), mode = String(b[2]);
    if (act === 'rev' && e.act !== 'rev') sfx('rev');
    if (mode !== 'truck' && e.mode === 'truck') { g.shake = 0.5; sfx('hit'); e.x = e.tx; e.y = e.ty; }
    Object.assign(e, { w: num(b[0], 8, 80), act, mode, form: String(b[3]), open: !!(b[4] & 1), charging: b[4] & 2 ? 0.2 : 0, shield: b[5] == null ? undefined : num(b[5], 0, 1), laser: b[6] == null ? null : num(b[6], -7, 7) });
  }

  // Guest: where the humans are now.
  heardFoes(m) {
    const g = this.g;
    if (m.k <= this.foesK) return; // an older one that came late
    this.foesK = num(m.k, 0, 1e9);
    for (const s of m.g || []) {
      const e = g.guards.find((o) => o.nid === s[0]);
      if (!e) continue;
      const fl = s[6], alerted = !!(fl & 1);
      if (alerted && !e.alerted) g.popup('!', e.x + e.w / 2, e.y - 10, '#ff5a4a');
      e.alerted = alerted;
      Object.assign(e, { tx: num(s[1]), ty: num(s[2]), vx: num(s[3], -600, 600), dir: s[4] < 0 ? -1 : 1, hp: Math.max(0.01, num(s[5], 0, 9999)), duck: !!(fl & 2), lunge: fl & 8 ? 0.2 : 0, stun: fl & 16 ? 0.2 : 0, h: num(s[7], 8, 60) });
      if (fl & 4) e.aim = 0.2;
      if (e.d.boss && Array.isArray(s[8])) this.bossNews(e, s[8]);
      if (Math.hypot(e.tx - e.x, e.ty - e.y) > 60) { e.x = e.tx; e.y = e.ty; }
    }
    for (const s of m.r || []) { const e = [...g.turrets, ...g.hacked].find((o) => o.nid === s[0]); if (e) { e.tang = num(s[1], -99, 99); e.hp = Math.max(0.01, num(s[2], 0, 9999)); } }
  }

  foes(dt) {
    const g = this.g, me = g.player;
    if (this.host) {
      // each human goes after whoever is nearest to it
      const up = [me, ...this.mates.values()].filter((p) => !p.down && !(p.quiet > 5)), all = up.length ? up : [me];
      const nearest = (e) => all.reduce((a, b) => (Math.hypot(b.x - e.x, b.y - e.y) < Math.hypot(a.x - e.x, a.y - e.y) ? b : a));
      const turn = (e, ...lists) => {
        const shake = g.shake, far = !this.close(e.x, e.y);
        const boss = e.d?.boss, step = () => g.updateEnemies(dt, ...lists);
        g.player = boss ? this.prey(e, all, nearest, dt) : nearest(e);
        hush(far);
        try { boss ? this.telling(step) : step(); } finally { g.player = me; hush(false); }
        if (far) g.shake = shake;
        if (!boss) return;
        for (const o of g.guards) {
          if (o.nid) continue; // (just called in by the boss)
          o.nid = ++g.nid;
          o.hp = o.maxHp *= this.tough;
          this.emit('foe', this.foeMsg(o));
        }
      };
      for (const e of [...g.guards]) turn(e, [e], [], []);
      for (const e of [...g.turrets]) turn(e, [], [e], []);
      for (const e of [...g.hacked]) turn(e, [], [], [e]);
      if ((this.foeT -= dt) <= 0) {
        this.foeT = FOES;
        this.beatN = (this.beatN || 0) + 1;
        const seen = (e) => e.d?.boss || this.beatN % 15 === 0 || all.some((p) => Math.abs(e.x - p.x) < 800 && Math.abs(e.y - p.y) < 420);
        const guards = g.guards.filter(seen).map((e) => [e.nid, r1(e.x), r1(e.y), Math.round(e.vx), e.dir, r1(e.hp), (e.alerted ? 1 : 0) | (e.duck ? 2 : 0) | (e.aim > 0 ? 4 : 0) | (e.lunge > 0 ? 8 : 0) | (e.stun > 0 ? 16 : 0), e.h, ...(e.d.boss ? [this.bossState(e)] : [])]);
        this.emit('foes', { k: this.beatN, g: guards, r: [...g.turrets, ...g.hacked].filter(seen).map((e) => [e.nid, r2(e.ang), r1(e.hp)]) }, true);
      }
    } else {
      const k = Math.min(1, dt * 14);
      for (const e of g.guards) {
        e.flash -= dt; e.aim -= dt; e.stun -= dt; e.lunge -= dt;
        if (e.d.boss) e.tx += e.vx * dt * 0.8; // they are fast: guess ahead between messages
        e.x += (e.tx - e.x) * k;
        e.y += (e.ty - e.y) * k;
      }
      for (const e of [...g.turrets, ...g.hacked]) { e.flash -= dt; if (e.tang !== undefined) e.ang += Math.atan2(Math.sin(e.tang - e.ang), Math.cos(e.tang - e.ang)) * k; }
    }
    // bumping into one: everybody looks after their own paws
    for (const e of [...g.guards]) {
      if (me.down || !overlap(me, e)) continue;
      if (e.d.truck || e.d.agile || e.d.rope || e.d.king) { g.bossTouch(e); continue; }
      if (e.stun > 0) continue;
      if (g.items.thorns && me.inv <= 0) g.damage(e, g.items.thorns, true, 0);
      g.hurt(e.lunge > 0 ? e.d.dmg : e.d.role === 'heavy' && !e.d.rush ? 1 : 0.5);
    }
  }

  // ------------------------------------------------------------ shared finds

  chest(kind) { return this.g.chests.find((c) => c.special === kind); }

  // The level map or the compass: everyone has it, and its chest is done with.
  find(kind) {
    const g = this.g, c = this.chest(kind);
    g[kind === 'map' ? 'hasMap' : 'hasCompass'] = true;
    if (c) c.open = true;
    if (g.ui) g.ui.mapDirty = true;
  }

  // A teammate drew on the map (they send the whole path each time).
  drawn(q, cells) {
    const g = this.g, n = g.visited.length, was = q.path?.length || 0;
    q.path = (Array.isArray(cells) ? cells : []).slice(0, n).filter((c) => Number.isInteger(c) && c >= 0 && c < n);
    q.route = q.path;
    if (was < 2 && q.path.length === 2) g.log(`${this.nameOf(q)} is drawing a path on the map.`, q.color);
    if (g.ui) g.ui.mapDirty = true;
  }

  // Reaching the last room of a teammate's path: done with it, on your screen only.
  entered(cell, from) {
    if (cell === from) return;
    for (const q of this.mates.values()) if (q.route?.length && q.route[q.route.length - 1] === cell) q.route = [];
  }

  // Everyone's paths, for the game screen and the minimap: yours as a rainbow, theirs in their colours.
  routes() {
    const rgb = (i) => [1, 3, 5].map((k) => parseInt(COLORS[i].slice(k, k + 2), 16)).join();
    return [[this.g.route, null, this.me - 1], ...[...this.mates.values()].map((q) => [q.route, rgb(q.i), q.i - 1])];
  }

  // You opened the golden chest: the same Item for all of you. It is rolled from the
  // seed, so two players who open it in the same moment still find the same one.
  foundItem() {
    const id = rollItem(this.items, makeRng(this.g.run.seed + this.L * 7919).next);
    this.emit('item', { id });
    this.gain(id);
  }

  gain(id) {
    const g = this.g, p = g.player;
    this.items.push(id);
    g.takeItem(id, p.x + 5, p.y);
    if (p.down) p.hp = 0; // an Item's hearts don't get you up
  }

  // ------------------------------------------------------------ going down

  goDown() {
    const g = this.g, p = g.player;
    p.hp = 0;
    p.down = { t: DOWN_TIME, out: false };
    p.hook = null;
    Object.assign(p, { climb: false, dig: null, hang: null, reload: null, burst: 0, dodgeT: 0, atDoor: false });
    g.burst(p.x + 5, p.y + 7, g.animal.look.fur, 14, 110);
    if (g.dialog) g.setDialog(null);
    g.log(this.count > 1 ? 'You are down! A teammate can help you up by standing next to you and holding {talk}.' : 'You are down!', '#ff6b6b');
  }

  get allDown() { return !!this.g.player.down && [...this.mates.values()].every((q) => q.down); }

  lying(dt) {
    const g = this.g, d = g.player.down;
    if (d.out) return; // no lives left: only a teammate can get you up now
    if (this.allDown) d.t = Math.min(d.t, 2);
    if ((d.t -= dt) > 0) return;
    if (g.run.lives > 1) return this.respawn();
    g.run.lives = 0;
    d.out = true;
    g.log('That was your last life. A teammate can still help you up, or the others can finish the level for you: then you go on with one life.', '#ff6b6b');
    g.changed();
  }

  respawn() {
    const g = this.g;
    g.run.lives--;
    g.player.down = null;
    g.respawn();
    g.log(`Back to your last checkpoint. ${g.run.lives} ${g.run.lives === 1 ? 'life' : 'lives'} left.`, '#ff6b6b');
  }

  // Next to a teammate who is down: hold E.
  helping(dt, busy) {
    const g = this.g, p = g.player;
    this.near = p.down ? null : [...this.mates.values()].find((q) => q.down && Math.abs(q.x - p.x) < 24 && Math.abs(q.y - p.y) < 24) || null;
    if (!this.near || busy || !input.down('talk')) { this.helpT = 0; return; }
    if ((this.helpT += dt) < HELP_TIME) return;
    this.helpT = 0;
    this.emit('help', { who: this.near.i });
    Object.assign(this.near, { down: false, helped: 1 });
    g.popup('Helped up!', this.near.x + 5, this.near.y - 12, '#9cf0a0');
    sfx('rare');
  }

  // Once someone stands in the exit, everyone sees how long it waits (the host decides).
  exitClock(dt) {
    const g = this.g, near = [...this.mates.values()].filter((q) => q.quiet < 5);
    this.doorT = [g.player, ...near].some((p) => p.atDoor && !p.down) ? this.doorT + dt : 0;
  }

  // Host: is the level won or lost?
  judge(dt) {
    const g = this.g, team = [g.player, ...[...this.mates.values()].filter((q) => q.quiet < 5)];
    if ([g.player.down?.out, ...[...this.mates.values()].map((q) => q.out && q.down)].every(Boolean)) {
      return this.goTown(g.run.phase, [], 'start', true); // the phase starts over
    }
    const up = team.filter((p) => !p.down), here = up.filter((p) => p.atDoor);
    if (here.length && (here.length === up.length || this.doorT > DOOR_WAIT)) {
      if (NODES[g.run.inLevel].gate && !g.inBoss) return this.enter(g.run.inLevel, true);
      this.net.all({ t: 'clear', L: this.L });
      g.levelDone();
    }
  }

  // ------------------------------------------------------------ on screen

  // A faint stream of light from you to each teammate, with specks drifting toward them (world space).
  // Off the screen it runs to the arrow that drawHud puts at the edge.
  drawStreams(ctx, W, H) {
    const g = this.g, p = g.player;
    for (const q of this.mates.values()) if (q.hook && !q.down) drawHook(ctx, q.x + 5, q.y + q.h / 2, q.hook);
    this.streams(ctx, [p.x + 5, p.y + 9], (q) => [q.x + 5, q.y + 9], { l: g.camX + 9, r: g.camX + W - 9, t: g.camY + 36, b: g.camY + H - 9 });
  }

  // from: you; to(q): a teammate; box: what of the world is on screen.
  streams(ctx, [x0, y0], to, box) {
    if (!streams) return; // (switched off in Options; the arrows at the edge stay)
    const g = this.g, t = g.t, a = 7, gap = 11, { l: L, r: R, t: T, b: B } = box;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const q of this.mates.values()) {
      const [x1, y1] = to(q), dx = x1 - x0, dy = y1 - y0, D = Math.hypot(dx, dy);
      if (D <= 16) continue;
      const ux = dx / D, uy = dy / D, edge = Math.min(ux > 0 ? (R - x0) / ux : ux < 0 ? (x0 - L) / -ux : 1e9, uy > 0 ? (B - y0) / uy : uy < 0 ? (y0 - T) / -uy : 1e9);
      const b = Math.min(D - 7, edge);
      if (b - a < 6) continue;
      // it thins out when you stand together, and bright phases need a little more of it
      const show = STREAM * Math.min(1, (D - 16) / 14) * (g.run.phase < 3 ? 1.25 : 1), f = Math.min(16, (b - a) / 5), ph = q.i * 2.1;
      const soft = (s) => Math.max(0, Math.min(1, (s - a) / f, (b - s) / f));
      const rgb = [1, 3, 5].map((i) => parseInt(q.color.slice(i, i + 2), 16));
      ctx.beginPath();
      for (let s = a; s <= b; s += 2) {
        const w = Math.sin(s / 22 - t * 1.2 + ph) * 2 * Math.min(1, (s - a) / 30, (b - s) / 30);
        ctx.lineTo(x0 + ux * s - uy * w, y0 + uy * s + ux * w);
      }
      const n = Math.max(8, Math.min(40, Math.round((b - a) / 8)));
      for (const [width, alpha] of [[5, 0.16], [2, 0.22]]) {
        const G = ctx.createLinearGradient(x0 + ux * a, y0 + uy * a, x0 + ux * b, y0 + uy * b);
        for (let i = 0; i <= n; i++) {
          const s = a + ((b - a) * i) / n;
          G.addColorStop(i / n, `rgba(${rgb},${(alpha * show * soft(s) * (0.8 + 0.2 * Math.sin(s / 13 - t * 2.6 + ph))).toFixed(3)})`);
        }
        ctx.strokeStyle = G;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      let id = -Math.floor((t * 16) / gap);
      for (let s = a + ((t * 16) % gap); s < b; s += gap, id++) {
        const r = Math.abs(Math.sin(id * 12.9898 + ph) * 43758.5) % 1, w = (r - 0.5) * 7 + Math.sin(t * 1.3 + id) * 1.2, d = r > 0.75 ? 2 : 1;
        ctx.fillStyle = `rgba(${rgb.map((v) => Math.round(v + (255 - v) * r * 0.35))},${(0.75 * show * soft(s)).toFixed(3)})`;
        ctx.fillRect(Math.round(x0 + ux * s - uy * w), Math.round(y0 + uy * s + ux * w), d, d);
      }
    }
    ctx.restore();
  }

  // Above teammates' heads (world space).
  drawLabels(ctx) {
    const g = this.g, p = g.player;
    for (const q of this.mates.values()) {
      const x = Math.round(q.x + 5), y = Math.round(q.y + q.h - 30);
      drawCentered(ctx, `P${q.i + 1}`, x, y, q.color);
      if (!q.down) continue;
      const near = this.near === q;
      drawCentered(ctx, near ? 'HOLD E' : 'HELP!', x, y - 9, near ? '#ffffff' : '#ff6b6b');
      if (near && this.helpT > 0) { ctx.fillStyle = '#1a1220'; ctx.fillRect(x - 11, y - 14, 22, 3); ctx.fillStyle = '#9cf0a0'; ctx.fillRect(x - 10, y - 13, Math.round((20 * this.helpT) / HELP_TIME), 1); }
    }
  }

  // Where the line from you (ox, oy) to someone off screen (sx, sy) leaves it: an arrow,
  // who it is and how many tiles away they are.
  edgeArrow(ctx, q, ox, oy, sx, sy, box) {
    const a = Math.atan2(sy - oy, sx - ox), c = Math.cos(a), n = Math.sin(a);
    const k = Math.min(c > 0 ? (box.r - ox) / c : c < 0 ? (ox - box.l) / -c : 1e9, n > 0 ? (box.b - oy) / n : n < 0 ? (oy - box.t) / -n : 1e9);
    const ex = ox + c * k, ey = oy + n * k, label = `P${q.i + 1} ${Math.round(Math.hypot(sx - ox, sy - oy) / TILE)}`;
    for (const [grow, col] of [[1, '#1a1220'], [0, q.color]]) for (let i = 0; i < 5; i++) for (let j = -i; j <= i; j++) { ctx.fillStyle = col; ctx.fillRect(Math.round(ex - c * i - n * j * 0.7) - grow, Math.round(ey - n * i + c * j * 0.7) - grow, 1 + grow * 2, 1 + grow * 2); }
    // the label goes beside the line, on the side with room
    const x0 = box.l + 9, x1 = box.r - 9, y0 = box.t - 4, y1 = box.b - 3;
    const beside = [1, -1].map((d) => [ex - c * 4 - n * d * 15, ey - n * 4 + c * d * 10 - 3]), room = ([x, y]) => Math.min(x - x0, x1 - x, y - y0, y1 - y);
    const [lx, ly] = room(beside[0]) >= room(beside[1]) ? beside[0] : beside[1];
    drawCentered(ctx, label, Math.round(Math.max(x0, Math.min(x1, lx))), Math.round(Math.max(y0, Math.min(y1, ly))), q.color);
  }

  drawHud(ctx, W, H) {
    const g = this.g, p = g.player;
    let y = 30;
    for (const q of this.mates.values()) {
      ctx.fillStyle = 'rgba(20,12,28,0.55)';
      ctx.fillRect(2, y - 2, 62, 9);
      drawText(ctx, `P${q.i + 1}`, 4, y, q.color);
      if (q.down) drawText(ctx, q.out ? 'OUT' : 'DOWN', 17, y, '#ff6b6b');
      else { ctx.fillStyle = '#4a2f48'; ctx.fillRect(17, y + 1, 30, 3); ctx.fillStyle = '#ff4057'; ctx.fillRect(17, y + 1, Math.round((30 * q.hp) / q.maxHp), 3); }
      drawText(ctx, `x${q.lives}`, 51, y, '#ffffff');
      y += 10;
      // off the screen: a small arrow at the edge
      const sx = q.x + 5 - g.camX, sy = q.y + 9 - g.camY;
      if (g.mapView || (sx > 0 && sx < W && sy > 26 && sy < H)) continue;
      this.edgeArrow(ctx, q, p.x + 5 - g.camX, p.y + 9 - g.camY, sx, sy, { l: 7, r: W - 7, t: 34, b: H - 7 });
    }
    if (this.doorT > 0 && this.count > 1 && g.state === 'play') {
      const q = [...this.mates.values()].find((o) => o.atDoor && !o.down), y2 = H - (p.down ? 54 : 34);
      const text = `${p.atDoor ? 'WAITING FOR THE OTHERS' : `P${(q?.i ?? 0) + 1} IS IN THE EXIT. HURRY`}: ${Math.max(0, Math.ceil(DOOR_WAIT - this.doorT))}`, w = textWidth(text) + 12;
      ctx.fillStyle = 'rgba(20,12,28,0.75)';
      ctx.fillRect(Math.round(W / 2 - w / 2), y2, w, 11);
      drawCentered(ctx, text, W / 2, y2 + 3, '#ffd23f');
    }
    if (p.down && !g.paused && !g.mapView) {
      const d = p.down, lv = g.run.lives, up = g.boss ? 26 : 0; // (above the boss's name and health)
      // low on the screen, so you can still see what's going on
      ctx.fillStyle = 'rgba(20,12,28,0.7)';
      ctx.fillRect(0, H - 40 - up, W, 30);
      drawCentered(ctx, d.out ? 'Out of lives' : 'Knocked down!', W / 2, H - 37 - up, '#ff6b6b');
      drawCentered(ctx, d.out ? 'A teammate can still help you up' : this.count > 1 ? `A teammate can help you up: ${Math.ceil(d.t)}` : `Back at your checkpoint in ${Math.ceil(d.t)}`, W / 2, H - 28 - up, '#ffffff');
      if (!d.out) drawCentered(ctx, lv > 1 ? `{dodge}: back to your checkpoint now (${lv - 1} ${lv === 2 ? 'life' : 'lives'} left after)` : 'This is your last life', W / 2, H - 19 - up, '#c9ced8');
    }
  }

  // ------------------------------------------------------------ the menu

  onType(e) {
    if (!this.typing || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Backspace') this.typed = this.typed.slice(0, -1);
    else if (/^[a-z]$/i.test(e.key) && this.typed.length < CODE_LEN) this.typed += e.key.toUpperCase();
  }

  get link() { return `${/^https?:/.test(location.protocol) && !/claude/.test(location.host) ? location.href.split('#')[0] : SITE}#join=${this.code}`; }

  updateMenu() {
    const g = this.g;
    if (this.screen === 'menu') {
      if (input.hit('back')) return this.leave();
      if (input.navUp() || input.navDown()) { this.sel = 1 - this.sel; sfx('select'); }
      if (input.confirm()) {
        sfx('select');
        this.why = null;
        if (this.sel === 0) this.hostRoom(); else { this.screen = 'join'; this.typed = ''; }
      }
    } else if (this.screen === 'join') {
      if (input.hit('back')) this.screen = 'menu';
      else if (input.hit('ok') && this.typed.length === CODE_LEN) this.join(this.typed);
    } else if (this.screen === 'wait') {
      if (input.hit('back')) this.leave();
    } else if (this.screen === 'pick') {
      const d = (input.navRight() ? 1 : 0) - (input.navLeft() ? 1 : 0);
      if (d) { g.sel = (g.sel + d + ANIMALS.length) % ANIMALS.length; sfx('select'); meow(); g.changed(); }
      if (input.hit('back')) return this.leave();
      if (input.confirm()) { meow(); this.goIn(); }
    } else {
      const d = (input.navRight() ? 1 : 0) - (input.navLeft() ? 1 : 0);
      if (d) {
        g.sel = (g.sel + d + ANIMALS.length) % ANIMALS.length;
        sfx('select');
        meow();
        this.host ? this.share() : this.shareMe();
        g.changed();
      }
      if (input.hit('back')) return this.leave();
      if (this.host && input.hit('dig')) navigator.clipboard?.writeText(this.link).then(() => { this.note = 'Link copied. Paste it to your friends.'; }, () => { this.note = this.link; });
      if (this.host && input.go()) { meow(); this.note = ''; this.goTown(1, [], 'start'); }
    }
  }

  drawMenu(ctx, W, H) {
    const g = this.g, mid = W / 2;
    g.drawTitleBackdrop();
    ctx.fillStyle = 'rgba(20,12,28,0.78)';
    ctx.fillRect(0, 0, W, H);
    drawCentered(ctx, 'Play together', mid, 12, '#ffd23f', 3);
    if (this.screen === 'menu') {
      drawCentered(ctx, `Up to ${MAX_PLAYERS} players, each on their own computer`, mid, 36, '#ffffff');
      ['Host a room', 'Join a room'].forEach((t, i) => drawCentered(ctx, i === this.sel ? `> ${t} <` : t, mid, 66 + i * 20, i === this.sel ? '#ffd23f' : '#9a93a8', 2));
      (this.why || []).forEach((t, i) => drawCentered(ctx, t, mid, 122 + i * 11, i ? '#ffffff' : '#ff9a9a'));
      drawCentered(ctx, '{up}/{down} to choose, Enter or click to pick, Esc to go back', mid, H - 14, '#c9ced8');
    } else if (this.screen === 'join') {
      drawCentered(ctx, "Type the host's room code", mid, 50, '#ffffff');
      for (let i = 0; i < CODE_LEN; i++) {
        const x = mid - CODE_LEN * 16 + i * 32;
        ctx.fillStyle = i === this.typed.length ? '#ffd23f' : '#4a2f48';
        ctx.fillRect(x + 2, 104, 28, 2);
        if (this.typed[i]) drawCentered(ctx, this.typed[i], x + 16, 80, '#ffffff', 4);
      }
      drawCentered(ctx, this.typed.length === CODE_LEN ? 'Enter to join' : ' ', mid, 126, '#9cf0a0', 2);
      drawCentered(ctx, 'Esc to go back', mid, H - 14, '#c9ced8');
    } else if (this.screen === 'wait') {
      drawCentered(ctx, this.host ? 'Opening a room...' : `Joining room ${this.code}...`, mid, 90, '#ffffff', 2);
      drawCentered(ctx, 'Esc to cancel', mid, H - 14, '#c9ced8');
    } else if (this.screen === 'pick') {
      const a = ANIMALS[g.sel];
      drawCentered(ctx, 'Your friends are already playing. Pick your animal:', mid, 44, '#ffffff');
      g.critter(g.sprites.animals[a.id], 1 + (Math.floor(g.t * 8) % 2), mid - 24, 74, false, STARTER, 2);
      drawCentered(ctx, a.name, mid, 128, '#ffd23f', 2);
      drawCentered(ctx, '{left}/{right} to change your animal', mid, 160, '#c9ced8');
      drawCentered(ctx, 'Enter to join them', mid, 174, '#9cf0a0');
      drawCentered(ctx, 'Esc to go back', mid, H - 14, '#c9ced8');
    } else this.drawLobby(ctx, W, H);
  }

  drawLobby(ctx, W, H) {
    const g = this.g, mid = W / 2, t = g.t;
    drawCentered(ctx, `ROOM CODE: ${this.code}`, mid, 38, '#ffffff', 2);
    const gap = Math.min(90, (W - 20) / MAX_PLAYERS), fr = 1 + (Math.floor(t * 8) % 2);
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const cx = mid + (i - (MAX_PLAYERS - 1) / 2) * gap, a = i === this.me ? g.sel : this.mates.get(i)?.animal;
      ctx.fillStyle = a === undefined ? '#3a3346' : COLORS[i];
      ctx.fillRect(cx - 30, 116, 60, 2);
      if (a === undefined) { drawCentered(ctx, 'empty', cx, 92, '#6a6378'); continue; }
      g.critter(g.sprites.animals[ANIMALS[a].id], i === this.me ? fr : 0, cx - 24, 66, false, STARTER, 2);
      drawCentered(ctx, `P${i + 1}${i === this.me ? ' (you)' : i === 0 ? ' (host)' : ''}`, cx, 122, COLORS[i]);
      drawCentered(ctx, ANIMALS[a].name, cx, 132, '#ffffff');
    }
    if (this.note) drawCentered(ctx, this.note, mid, 150, '#ffd23f');
    drawCentered(ctx, '{left}/{right} to change your animal', mid, 164, '#c9ced8');
    if (this.host) {
      drawCentered(ctx, `Enter to start in ${phaseName(1)}`, mid, 176, '#9cf0a0');
      drawCentered(ctx, '{dig} to copy an invite link. Friends can also join later with the code.', mid, 188, '#c9ced8');
    } else drawCentered(ctx, 'Waiting for the host to start', mid, 176, '#9cf0a0');
    drawCentered(ctx, 'Esc to leave the room', mid, H - 10, '#9a93a8');
  }
}
