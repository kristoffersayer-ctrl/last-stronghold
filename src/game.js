import { LOCK_DIGITS, lockDigits, markGuess } from './locks.js';
import { generateLevel, T, TILE, CW, CH, isSolid, SECRET_HITS } from './levelgen.js';
import { themeFor, phaseName, PHASES } from './theme.js';
import { buildPuzzle, buildBossRoom, buildPractice } from './rooms.js';
import { lostSoil } from './puzzlegen.js';
import { NODES, canVisit, difficulty, nodeTitle, PHASE_COUNT } from './worldmap.js';
import { Sandbox } from './sandbox.js';
import { Intro } from './intro.js';
import { ANIMALS, HOSTAGES, SHOPKEEPER } from './animals.js';
import { ENEMIES, PHASE_BOSS, pickEnemy, difficultyFor } from './enemies.js';
import { ITEM, itemStats, rollItem } from './items.js';
import { drawItemIcons } from './itemicons.js';
import { UTILITY, UTIL_IDS, UTIL_MAX, UTIL_DROP, TICK, rollUtility, blastArea } from './utility.js';
import { SETS, SLOTS, SET_IDS, SPARE_MAX, SET_EXTRA, pieceName, gearStats, randomPiece } from './armor.js';
import {
  GUNS, GUN, STARTER, CLASSES, maxAmmo, magSize, shortName, ammoPack, newArsenal, rollGun, guardDrops, turretDrops, chestDrops, extCost,
  GUN_SLOTS, SLOT_CLASSES, SLOT_LABELS, slotOf, slotLabel, fixSlots, SCOPE_DAMAGE, FMJ_DAMAGE, FMJ_BOSS, GRIP_RATE, GRIP_SPREAD, BLUEPRINT_DROP,
} from './loot.js';
import { INGREDIENT, INGREDIENTS, RECIPE, RECIPES, ROOT_FROM_DIRT, CHEST_INGREDIENT, MOONPETAL_CHEST, GATHER_XP, STACK, rollIngredient, stash, buffStats, canBrew, needsText } from './arcana.js';
import {
  makeCanvas, drawCritter, drawArcana, GEAR_FX, drawHuman, drawArmor, drawTurretBase, drawItems, drawAmmo, drawTiles, drawWeapons, drawBackdrop, makeSkyGradient,
} from './art.js';
import { drawText, drawCentered, textWidth } from './font.js';
import { polish, silhouette } from './gfx/core.js';
import { drawBack, drawFront, drawLight } from './gfx/side.js';
import { drawBullet, eject, updateCases, drawCases, backBlast, exhaust, updatePuffs, drawPuffs } from './gfx/bullets.js';
import { SHOP, HOSTAGE_TRADE, RANSOM, GUNSMITH, EXTENDED_MAG } from './prices.js';
import { input, mouse } from './input.js';
import { HOOK, HOOK_NAME, HOOK_DROP, wantsHook, updateHook, dropHook, drawHook } from './hookshot.js';
import { split } from './keys.js';
import { drawRainbow, trail } from './rainbow.js';
import { sfx, shot, toggleMute, reloadPlan, caseSound } from './sfx.js';
import { music } from './music.js';
import { Credits } from './credits.js';
import { Coop } from './coop.js';
import { meow, updateCat } from './cat.js';
import { Drops } from './drops.js';
import { HELP, callFriend, updateHelper } from './helpers.js';
import { best, record, daily, dayName, today } from './records.js';
import { makeRng } from './rng.js';
import { SKILLS, levelFor, startingXp, effects, XP_RATE, SKILL_XP, CONCRETE_ENG, HACK_ENG, PERK, XP_TABLE, MAX_LEVEL } from './skills.js';

// The view is 216 game pixels tall (zoomed in so the animals read big);
// its width follows the shape of the box it is shown in.
export let W = 384;
export const HPX = 216;
export function setViewWidth(w) {
  W = w;
}
// Locked chests (Kris): a combo of 3/4/5 numbers (1-5, was 1-3) for tiers 1/2/3,
// 5 tries before the lock scrambles, and Engineering XP for opening one.
const PHASE_TUNES = ['meadow', 'market', 'courtyard', 'castle', 'dungeon'];
// Freeing every prisoner in a phase (Kris): a golden-chest Item and this much score.
export const ALL_FREED_SCORE = 10;
export const HACK_XP = 30; // Engineering XP for hacking a turret
export const EXIT_UNLOCK_XP = 100; // Engineering XP for unlocking a dungeon's exit door (Kris)
export const LOCK_CHANCE = 0.25; // share of plain chests that are locked
export { LOCK_DIGITS, LOCK_SHORTER, lockDigits, markGuess } from './locks.js';
export const LOCK_XP = [0, 20, 40, 80];
export const LOCK_TRIES = 5;
// XP balance (2026-12-24): even end-of-run levels across skills
export const ATTACK_PER_DMG = 1.2; // Attack XP per damage point dealt (was 4)
export const LANDED_DEF_XP = 1.5; // Defense XP per shot that lands (was 3)
export const CHEST_ENG_XP = 4; // Engineering XP for opening a chest (was 10)
// The Market Warden's truck (phase 2 boss): size, ram speed and damage.
// armor: share of damage the truck lets through (Kris: a little tankier).
export const TRUCK = { w: 46, h: 26, drive: 40, ram: 250, rev: 0.9, ramDmg: 1.5, armor: 0.65 };
// The Warden on foot (Kris: more dangerous): walk speed, blast reach and damage by range.
export const WARDEN_FOOT = { walk: 62, reach: 150, pelletLife: 0.5, dmg: [3, 2, 1], cd: [0.75, 1.4], charge: 210 };
// The Lord Marshal (phase 4 boss, Kris): times in ticks (0.6 s). Rope drop =
// down + hang + up (5.5 ticks), sneak = 3 ticks; 1 in 3 retreats lead to a sneak.
export const MARSHAL = { down: 1, hang: 3.5, up: 1, sneak: 3, gap: [1, 1.7], sneakChance: 1 / 3, drop: [5, 6], sniperDmg: 1.5, sniperSpeed: 720, sneakTaken: 2 };
// The Captain of the Guard (phase 3 boss, Kris: highly agile and quick).
export const CAPTAIN = { run: 115, leap: 340, dash: 280, dodge: 0.55, helpEvery: [18, 24], helpMax: 2 };
// The Human King (phase 5 boss, Kris: borrow from the other bosses). Health
// shares where he changes style, lobbed shells per volley on the war throne,
// rope attacks before he drops in, and seconds he then fights on the floor.
// A stun grenade on bosses 2 to 5: seconds frozen, and seconds before the next one works.
export const TAP_EARLY = 0.1; // seconds: how early the next press of a one-shot-per-press gun may come
const BOSS_STUN = { time: 0.8, rest: 4 };
export const KING = { at: [0.68, 0.36], shield: 0.5, lobs: 3, lobEvery: [3.4, 4.4], ropes: 2, foot: 8 };
export const LOCK_MAX = 5; // each number is 1 to LOCK_MAX (Kris)
// Dialogue portrait for a combination lock: the chest with a big padlock.
function lockPortrait(chest) {
  const c = document.createElement('canvas');
  c.width = 24; c.height = 24;
  const x = c.getContext('2d');
  x.drawImage(chest, 12 - chest.width / 2, 24 - chest.height);
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  R(7, 4, 10, 12, '#1a1220'); R(9, 5, 6, 1, '#ffd23f'); R(9, 5, 1, 4, '#ffd23f'); R(14, 5, 1, 4, '#ffd23f'); R(8, 9, 8, 6, '#ffd23f'); R(11, 11, 2, 2, '#1a1220');
  return c.toDataURL();
}
const CONCRETE_DIG = 1.6;
const SECRET_DIG = 1; // secret bricks dig like clay
const SECRET_DIG_ENG = 10; // Engineering needed to dig through secret bricks
const DIRT_SHOTS = [6, 7]; // bullets to break a natural dirt tile (Kris)
const CONCRETE_BLASTS = 3; // frag/rocket blasts to break a concrete tile (Kris) // seconds to break a concrete tile, before Engineering speeds it up
const GRAV = 900;
// m:ss (or m:ss.t with tenths) for the dungeon timer
function clock(sec = 0, tenths = false) {
  const t = Math.floor(sec * 10), m = Math.floor(t / 600), s = Math.floor(t / 10) % 60;
  return `${m}:${String(s).padStart(2, '0')}${tenths ? '.' + (t % 10) : ''}`;
}
const WALL_SLIDE = 70; // top speed sliding down a wall (px/s)
const WALL_KICK = 0.18; // seconds after a slide-jump before you can steer back toward the wall
const AIR_STEALTH_TIME = 1.8; // 3 ticks off the ground in a row = 1 Stealth XP (Kris)
// Dev menu (title screen, press D). Only a hash of the password is kept here.
const DEV_HASH = 0xa1c5864c;
const MAP_SCRUB = 1.2; // map view: level pixels moved per pixel of mouse movement (was the whole level per screen)
const DEV_STOPS = ['d1', 'pz', 'd2', 'sh', 'd3', 'boss'];
// what each stop needs cleared before it (dev jumps mark those as done)
const DEV_CLEARED = { d1: [], pz: ['d1'], d2: ['d1'], sh: ['d1', 'pz', 'd2'], d3: ['d1', 'pz', 'd2', 'sh'], boss: ['d1', 'pz', 'd2', 'sh'] };
const devStopName = (phase, id) => (id === 'boss' ? `Boss: ${ENEMIES[PHASE_BOSS[phase - 1]].name}` : nodeTitle(phase, id));
const hashText = (t) => {
  let h = 0x811c9dc5;
  for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h;
};
// The player stands 18 px tall, more than one tile, so a one-tile gap needs a crouch (9 px).
const PH = 18, DUCK_H = 9;
// Exit doors: stand in one for DOOR_TIME seconds while it grows from
// DOOR_START of its size to full size, then you go through.
// (Kris: 2 ticks shorter than the first 2 s, a tick being 0.6 s.)
const WON_TIME = 9; // seconds on the final score before the credits roll by themselves
const DOOR_TIME = 0.8, DOOR_START = 0.4;
const MAXFALL = 480;
const rnd = (a, b) => a + Math.random() * (b - a);
const someA = (slot) => (slot === 'head' || slot === 'body' ? 'a' : 'a pair of'); // greaves and boots come in pairs
const livesLeft = (n) => `${n} ${n === 1 ? 'life' : 'lives'} left`;
const anA = (name) => (/^([AEIOU]|MPK)/.test(name) ? 'an' : 'a'); // "an MPK", "a Machine Gun"
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function buildSprites() {
  const s = { animals: {}, hostages: {} };
  for (const a of ANIMALS) s.animals[a.id] = [0, 1, 2, 3, 4].map((f) => drawCritter(a.look, f, false));
  for (const h of [...HOSTAGES, SHOPKEEPER]) s.hostages[h.id] = [0, 1, 2, 3].map((f) => drawCritter(h.look, f, false));
  s.humans = {};
  for (const [id, e] of Object.entries(ENEMIES)) s.humans[id] = [0, 1, 2].map((f) => drawHuman(e.look, f));
  s.turret = drawTurretBase();
  s.turretHacked = drawTurretBase('#5aff7a');
  s.items = drawItems();
  s.itemIcons = drawItemIcons();
  s.armor = Object.fromEntries(SET_IDS.map((id) => [id, drawArmor(SETS[id])]));
  s.ammo = Object.fromEntries(GUNS.map((g) => [g.id, drawAmmo(g.color)]));
  s.weapons = drawWeapons();
  Object.assign(s, drawArcana(INGREDIENTS, RECIPES));
  return s;
}

function drawOrb(th) {
  const [c, x] = makeCanvas(48, 48);
  const disc = (cx, cy, r, col) => {
    x.fillStyle = col;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) x.fillRect(cx + dx, cy + dy, 1, 1);
  };
  x.globalAlpha = 0.25;
  disc(24, 24, 22, th.sun);
  x.globalAlpha = 1;
  disc(24, 24, 15, th.sun);
  return c;
}

export class Game {
  constructor(ctx) {
    this.ctx = ctx;
    this.t = 0;
    this.sel = 0;
    this.sprites = buildSprites();
    Object.assign(this, { popups: [], particles: [], iconPops: [] }); // (a saved game can start in town, before any level)
    this.drops = new Drops(this); // guns put down for a friend
    // the studio logo and the story come first; any time Esc skips to the title
    this.state = 'intro';
    this.intro = new Intro(this);
    this.setTheme(1);
    this.titleScroll = 0;
    this.ui = null; // set by main.js; owns the log box and side panels
  }

  log(text, color, speaker) {
    this.ui?.log(text, color, speaker);
  }

  changed() {
    if (this.ui) this.ui.dirty = true;
  }

  setDialog(d) {
    this.dialog = d;
    if (d && d.speak) this.log(d.text, '#ffe9a8', `${(d.who || this.hostage.data).name}: `); // speaker's name in the log's title gold
    this.ui?.showDialog(d);
  }

  // ------------------------------------------------------------ setup

  setTheme(phase, step = 1) {
    this.theme = themeFor(phase, step);
    this.tiles = drawTiles(this.theme);
    this.mapSky = null;
    if (!this.backdrop) {
      this.backdrop = drawBackdrop(this.theme); // title screen only
      this.sky = makeSkyGradient(this.ctx, this.theme);
      this.orb = drawOrb(this.theme);
      this.titleTiles = this.tiles;
    }
  }

  get animal() {
    return ANIMALS[this.run.animal];
  }

  get maxHp() {
    return this.fx.hearts + (this.items?.hearts || 0);
  }

  get dirtMax() {
    return 10 + (this.items?.dirt || 0);
  }

  refreshSkills() {
    this.run.xp.arcana ??= startingXp(this.animal.skills).arcana; // runs from before Arcana
    this.lv = {};
    for (const s of SKILLS) this.lv[s.id] = levelFor(this.run.xp[s.id]);
    this.fx = effects(this.lv, this.animal);
    // Items and any potion buffs running right now, as one set of stat changes
    const it = itemStats(this.run.items), bf = buffStats(this.run.buffs);
    for (const k of ['speed', 'damage', 'fireRate', 'sight']) it[k] *= bf[k];
    it.armor += bf.armor;
    this.items = it;
    this.calcGear();
  }

  // Armour from what you wear plus any armour from Items.
  calcGear() {
    this.gear = gearStats(this.run.worn);
    if (this.items?.armor) this.gear.hurt = Math.max(0.4, 1 - 0.1 * (this.gear.armor + this.items.armor));
  }

  // raw: add exactly `amount` XP, without the skill's rate multipliers
  addXp(id, amount, raw = false) {
    if (!this.run || amount <= 0) return;
    const before = this.lv[id];
    this.run.xp[id] += raw ? amount : amount * XP_RATE * (SKILL_XP[id] || 1);
    const after = levelFor(this.run.xp[id]);
    if (before < PERK && after >= PERK) this.log(`${SKILLS.find((k) => k.id === id).name} ${PERK}! New perk: ${SKILLS.find((k) => k.id === id).perk}.`, '#ffd23f');
    if (after === before) {
      if (this.ui && this.ui.tab === 'skills') this.ui.dirty = true;
      return;
    }
    const hearts = this.fx.hearts;
    this.refreshSkills();
    const s = SKILLS.find((k) => k.id === id);
    this.log(`Congratulations, you just advanced ${anA(s.name)} ${s.name} level. Your ${s.name} level is now ${after}.`, s.color);
    if (this.player) {
      this.popup(`${s.name} ${after}!`, this.player.x + 5, this.player.y - 14, s.color);
      if (this.fx.hearts > hearts) this.player.hp += this.fx.hearts - hearts;
    }
    sfx('rare');
    this.changed();
  }

  get luck() {
    return this.animal.luck + this.run.companions.length * 0.5 + (this.items?.luck || 0);
  }

  newRun(animalIdx, practice = false) {
    this.run = {
      animal: animalIdx, xp: startingXp(ANIMALS[animalIdx].skills), hookshot: !!ANIMALS[animalIdx].hookshot, lives: 3, scrap: 0, dirt: 0, fmj: 0, worn: {}, spareArmor: [], utility: { frag: 0, stun: 0, gas: 0 }, util: null, items: [], ...newArsenal(), ingr: {}, arcana: [null, null, null, null], blueprints: [], buffs: [], level: 1, companions: [],
      seed: (Math.random() * 1e9) >>> 0, score: 0, phase: 1, cleared: [], at: 'start', inLevel: null,
    };
    this.refreshSkills();
    if (practice) return;
    this.markPhaseStart();
    this.log('Choose your path on the map. Clear the Gate dungeon to reach the next phase.', '#9cf0a0');
    this.openMap();
  }

  addScore(n, x, y) {
    this.run.score += n;
    if (n > 1 && x !== undefined) this.popup(`+${n} score`, x, y - 10, '#ffd23f');
    this.changed();
  }

  // ------------------------------------------------------------ world map

  // Between levels: the phase sandbox, a top-down area to walk around in.
  openMap() {
    const run = this.run;
    this.drops.settle();
    this.state = 'map';
    this.setTheme(run.phase, 1);
    this.dialog = null;
    this.ui?.showDialog(null);
    if (!this.sandbox || this.sandbox.phase !== run.phase || this.sandbox.seed !== (run.seed >>> 0)) this.sandbox = new Sandbox(this, run.phase);
    this.sandbox.placeAt(run.at);
    this.levelLabel = `Phase ${run.phase}`;
    this.changed();
  }

  // Dev runs: K leaves the level for the sandbox, keeping everything.
  devToSandbox() {
    const run = this.run;
    run.at = run.inLevel || run.at;
    run.inLevel = null;
    this.inBoss = false;
    this.mapView = false;
    this.paused = false;
    this.log('Dev: back to the sandbox.', '#7fd8ff');
    this.openMap();
  }

  // Dev runs (Kris): move to any phase and stop mid-run, keeping your kit,
  // skills and lives. 'boss' drops you straight into that phase's boss room.
  devJump(phase, id, sandbox = false) {
    const run = this.run;
    if (!run?.dev) return;
    if (phase !== run.phase) run.companions = []; // prisoners are per phase
    run.phase = phase;
    run.cleared = [...DEV_CLEARED[id]];
    run.at = id === 'boss' ? 'd3' : id;
    run.inLevel = null;
    Object.assign(this, { inBoss: false, mapView: false, paused: false });
    this.markPhaseStart();
    this.log(`Dev: phase ${phase}, ${devStopName(phase, id)}${sandbox ? ' (sandbox)' : ''}.`, '#7fd8ff');
    this.openMap();
    if (sandbox) return; // stand outside that stop instead
    if (id === 'boss') { run.inLevel = 'd3'; this.startLevel(difficulty(phase, 'd3'), 'd3', true); }
    else this.enterNode(id);
  }

  // J in a dev run (or Options > Dev: jump): pick a phase, then a stop.
  devJumpMenu(phase = null) {
    if (!this.run?.dev || (this.state !== 'play' && this.state !== 'map')) return;
    if (this.mapView) this.toggleMapView(false);
    this.paused = false;
    const who = { id: this.animal.id, name: 'Dev' };
    if (!phase) {
      const options = [];
      for (let ph = 1; ph <= PHASE_COUNT; ph++) options.push({ label: `Phase ${ph}: ${phaseName(ph)}${ph === this.run.phase ? ' (here)' : ''}`, fn: () => this.devJumpMenu(ph) });
      options.push({ label: 'Cancel', fn: () => this.setDialog(null) });
      return this.setDialog({ who, title: 'Dev: jump', text: 'Pick a phase. You keep your kit, skills and lives.', options, sel: this.run.phase - 1, compact: true });
    }
    const options = DEV_STOPS.map((id) => ({ label: devStopName(phase, id), fn: () => { this.setDialog(null); this.devJump(phase, id); } }));
    options.push({ label: 'Sandbox', fn: () => { this.setDialog(null); this.devJump(phase, 'd1', true); } });
    options.push({ label: '← Back', fn: () => this.devJumpMenu() });
    this.setDialog({ who, title: `Dev: phase ${phase}`, text: `Where to in ${phaseName(phase)}?`, options, sel: 5, compact: true });
  }

  updateMap(dt) {
    const busy = this.sandbox.fun.busy; // playing an activity: the keys are its own
    if (this.run?.dev && input.hit('devjump') && !this.dialog && !busy) return this.devJumpMenu();
    if (input.hit('brew') && !this.dialog && !busy) this.sandbox.nearStation()?.kind === 'cauldron' ? this.brewMenu() : this.brewWhere();
    else if (this.coop && input.hit('back') && !this.dialog && !busy) this.askExitLevel();
    else if (this.dialog) { this.updateDialog(); input.endFrame(); } // so the key that answered doesn't also talk or roll
    if (!this.run) return; // left the room
    this.sandbox.update(dt);
    this.drops.update(dt);
  }

  enterNode(id) {
    const run = this.run, n = NODES[id];
    if (n.kind === 'start') return;
    if (n.kind === 'shop') {
      if (!run.cleared.includes(id)) run.cleared.push(id);
      return this.openShop();
    }
    if (run.cleared.includes(id)) return;
    sfx('door');
    run.inLevel = id;
    if (n.kind === 'puzzle') this.rollPuzzle();
    this.startLevel(difficulty(run.phase, id), id);
  }

  // A new puzzle every time you walk in (Kris), and never the same mix of
  // chambers twice in a row. Kept in the run so a page reload brings it back.
  rollPuzzle() {
    const run = this.run, n = difficulty(run.phase, 'pz');
    for (let i = 0; i < 8; i++) {
      run.puzzleSeed = (Math.random() * 4294967296) >>> 0;
      const name = buildPuzzle(run.phase, n, run.puzzleSeed).puzzle.name;
      if (name === this.lastPuzzle) continue;
      this.lastPuzzle = name;
      break;
    }
  }

  // Puzzle rooms: if dirt was destroyed or left out of reach and there isn't
  // enough to finish the chamber you're in, its soil grows back.
  regrowSoil(dt) {
    const p = this.player;
    if (!this.lvl.stages || (this.soilT = (this.soilT ?? 2) - dt) > 0) return;
    this.soilT = 2;
    if (!p.onGround) return;
    const tx = Math.floor((p.x + p.w / 2) / TILE), ty = Math.floor((p.y + p.h - 1) / TILE);
    const blocked = (x, y) => {
      const box = { x: x * TILE, y: y * TILE, w: TILE, h: TILE };
      return overlap(box, p) || this.coop?.inBox(box) || this.guards.some((e) => overlap(box, e));
    };
    // (co-op: only your own dirt counts, so a friend who holds it all and wanders off can't block you)
    const back = lostSoil(this.lvl, this.grid, tx, ty, this.run.dirt, this.openedGates, blocked);
    for (const c of back) {
      this.setTile(c.x, c.y, T.DIRT);
      this.placed.set(c.y * this.lvl.width + c.x, 10); // counts as placed: no digging XP from it
      this.burst(c.x * TILE + 8, c.y * TILE + 8, this.theme.dirt, 6, 40);
    }
    if (back.length) this.log('The ground shifts, and fresh dirt pushes up where the old soil was.', '#c9a070');
  }

  // Ground a human will walk on: solid or a ledge, but not lava.
  footing(x, y) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return (this.solid(tx, ty) && this.tile(tx, ty) !== T.LAVA) || this.oneWay(tx, ty);
  }

  // Called when you walk out of a level's exit.
  finishNode() {
    this.drops.settle();
    const run = this.run, id = run.inLevel;
    if (run.daily) return this.endPractice();
    run.inLevel = null;
    if (id && !run.cleared.includes(id)) run.cleared.push(id);
    if (id && NODES[id].gate) {
      if (run.phase >= PHASE_COUNT) {
        this.state = 'won';
        this.timer = 0;
        this.log(`The last king of men has fallen. Final score: ${run.score}.`, '#ffd23f');
        if (!run.dev && run.clears >= PHASE_COUNT * 3) this.runRecord = record('run', 'full', run.time, run.animal);
        this.changed();
        return;
      }
      run.phase++;
      run.cleared = [];
      run.companions = []; // prisoners are per phase: a fresh band each time
      run.at = 'start';
      this.markPhaseStart();
      this.log(`Phase ${run.phase}: ${phaseName(run.phase)}. ${PHASES[run.phase - 1].sub}.`, '#ffd23f');
    }
    this.openMap();
  }

  // The daily dungeon: one level, the same for everyone that day, against the clock.
  startDaily() {
    const d = daily();
    this.newRun(this.sel, true);
    Object.assign(this.run, { daily: d.date, seed: d.seed, phase: d.phase, inLevel: 'daily', tipShown: true });
    sfx('door');
    this.startLevel(d.level, 'daily');
    this.log(`The daily dungeon for ${dayName(d.date)}. Everyone gets this same maze today. Find the key, reach the exit, beat the clock.`, '#9cf0a0');
  }

  // Practice: a throwaway run in a tiny fixed level, then back to the picker.
  startPractice() {
    this.newRun(this.sel, true);
    Object.assign(this.run, { practice: true, lives: 99, hookshot: true }); // (a hookshot to try out)
    sfx('door');
    this.startLevel(1, 'practice');
  }

  endPractice() {
    this.run = null;
    this.mapView = false;
    this.paused = false;
    this.dialog = null;
    this.ui?.showDialog(null);
    this.state = 'select';
    this.changed();
  }

  // The run as it was when this phase began: losing every life in a boss
  // fight sends you back here.
  markPhaseStart() {
    this.phaseEntry = structuredClone({ ...this.run, cleared: [], at: 'start', inLevel: null });
  }

  restartPhase() {
    const run = this.run;
    this.run = this.phaseEntry ? structuredClone(this.phaseEntry) : { ...run, cleared: [], at: 'start', inLevel: null, lives: 3 };
    this.run.lives = Math.max(1, this.run.lives);
    this.levelEntry = null;
    this.inBoss = false;
    this.refreshSkills();
    this.log(`Out of lives. Phase ${this.run.phase} starts over from the beginning.`, '#ff6b81');
    this.openMap();
  }

  // "Exit level": back to the phase map. Everything gained in the level is lost,
  // so ask first (Yes / No in the dialogue box; Esc also means No).
  askExitLevel() {
    if (!this.coop?.hub.here && (this.state !== 'play' || !this.run?.inLevel || (!this.coop && !this.levelEntry))) return;
    this.paused = false;
    if (this.mapView) this.toggleMapView(false);
    const a = this.animal;
    this.setDialog({
      who: { id: a.id, name: a.name }, title: this.coop ? 'Leave the room?' : 'Exit level?',
      text: !this.coop ? 'You will lose all your progress in this level. Are you sure?' : this.coop.host ? 'You are the host, so the game ends for everyone, and everything you carry is lost. Are you sure?' : 'The others play on without you. Come back with the same code while the room is open and you still have your things. Are you sure?',
      options: [{ label: 'Yes', fn: () => (this.coop ? this.coop.leave() : this.exitLevel()) }, { label: 'No', fn: () => this.setDialog(null) }],
      sel: 1,
    });
  }

  // how big the exit is drawn: starts small, full size when you go through
  doorScale() {
    return DOOR_START + (1 - DOOR_START) * Math.min(1, (this.doorT || 0) / DOOR_TIME);
  }

  exitLevel() {
    this.setDialog(null);
    if (this.run.daily) { sfx('door'); this.log('You leave the daily dungeon. Try again any time today.', '#9a8a99'); return this.endPractice(); }
    this.run = this.levelEntry;
    this.levelEntry = null;
    this.refreshSkills();
    this.log('You slip back out to the map. Nothing from that level came with you.', '#9a8a99');
    sfx('door');
    this.openMap();
  }

  // ------------------------------------------------------------ shop

  openShop() {
    this.state = 'shop';
    sfx('door');
    this.shopMenu();
  }

  shopMenu(note) {
    const run = this.run, g = this.gun, st = run.guns[run.gun];
    const buy = (cost, fn) => () => {
      if (run.scrap < cost) return this.shopMenu(`That costs ${cost} scrap. You have ${run.scrap}.`);
      run.scrap -= cost;
      sfx('pickup');
      const msg = fn();
      this.changed();
      this.shopMenu(msg);
    };
    const pack = ammoPack(g.id);
    const full = (run.ammo[g.id] || 0) >= maxAmmo(g.id), dirtFull = run.dirt >= this.dirtMax; // (no charge for what doesn't fit)
    const opts = [
      { label: `A gun (${SHOP.gun} scrap)`, fn: buy(SHOP.gun, () => { const id = rollGun({ level: run.level + 1, luck: this.luck }); this.collect({ kind: 'gun', gun: id }, 0, 0); run.score--; return `One ${GUN[id].name}, as promised.`; }) },
      { label: `${pack} ${shortName(g.id)} rounds (${SHOP.ammo} scrap)`, fn: full ? () => this.shopMenu('You are full up on those. Keep your scrap.') : buy(SHOP.ammo, () => { this.collect({ kind: 'ammo', gun: g.id, amount: pack }, 0, 0); run.score--; return 'Counted them myself.'; }) },
      { label: `FMJ round (${SHOP.fmj} scrap), you have ${run.fmj}`, fn: buy(SHOP.fmj, () => { run.fmj++; return 'Full metal jacket. Press {fmj} to load it: a full magazine of double damage (1.5x on bosses).'; }) },
      { label: `Fill dirt pouch (${SHOP.dirt} scrap), ${run.dirt}/${this.dirtMax}`, fn: dirtFull ? () => this.shopMenu('That pouch is full to the brim. Keep your scrap.') : buy(SHOP.dirt, () => { run.dirt = this.dirtMax; return 'Good packing dirt. Right click to place it.'; }) },
      { label: `Armour piece (${SHOP.armor} scrap)`, fn: buy(SHOP.armor, () => { const a = randomPiece(), name = pieceName(a.set, a.slot); return { worn: `${name}. Fits you well.`, pack: `${name}. It's in your pack.`, have: `${name}. You have that already, so we stripped it for 3 scrap.`, full: `${name}. Your pack is full, so we stripped it for 3 scrap.` }[this.takeArmor(a.set, a.slot)]; }) },
      { label: `Extra life (${SHOP.life} scrap), you have ${run.lives}`, fn: buy(SHOP.life, () => { run.lives++; return 'A lucky charm. Do not waste it.'; }) },
    ];
    for (const id of UTIL_IDS) {
      const u = UTILITY[id], have = run.utility[id] || 0;
      opts.push({
        label: `${u.name} (${SHOP[id]} scrap), you have ${have}`,
        fn: have >= this.utilMax ? () => this.shopMenu(`You can only carry ${this.utilMax} of those.`) : buy(SHOP[id], () => { this.addGrenade(id); return 'Careful with that. Throw it with {throw}.'; }),
      });
    }
    if (!st.ext) opts.push({ label: `Extended mag for ${shortName(g.id)} (${extCost(g.id)} scrap)`, fn: buy(extCost(g.id), () => { run.scrap += extCost(g.id); this.buyExtMag(g.id); return `Your ${g.name} holds ${g.ext} now.`; }) });
    opts.push({ label: 'Leave', fn: () => { this.setDialog(null); this.state = 'map'; } });
    this.setDialog({ who: SHOPKEEPER, text: note || `Welcome, friend. You have ${run.scrap} scrap. What do you need?`, speak: !!note, options: opts, sel: 0, compact: true });
  }

  // bossRoom: the fight at the end of a phase's last level (reached through
  // that level's exit; the level's entry snapshot is kept, so exiting means
  // doing the whole level again).
  startLevel(n, id, bossRoom = false) {
    this.drops.settle(); // guns you put down and nobody took
    // what the run looked like at the door, so "Exit level" can put it back
    if (!bossRoom) this.levelEntry = structuredClone({ ...this.run, inLevel: null });
    if (!bossRoom) this.levelTime = 0; // the dungeon timer (a Gate level's boss fight counts toward it)
    this.inBoss = bossRoom;
    const run = this.run;
    const node = NODES[id] || NODES.d1;
    run.level = n;
    this.setTheme(run.phase, node.step || 2);
    const bossType = PHASE_BOSS[run.phase - 1];
    const lvl = id === 'practice' ? buildPractice() : bossRoom ? buildBossRoom(n, run.phase) : node.kind === 'puzzle' ? buildPuzzle(run.phase, n, run.puzzleSeed ?? run.seed) : generateLevel((run.seed + n * 7919) >>> 0, n, { phase: run.phase });
    if (bossRoom) this.theme.light = Math.min(this.theme.light, 0.45); // boss rooms are lit up for the fight
    this.levelLabel = id === 'practice' ? 'Practice' : id === 'daily' ? 'Daily dungeon' : bossRoom ? (run.phase === PHASE_COUNT ? 'The Deep Cell' : 'Boss room') : nodeTitle(run.phase, id);
    this.door = null;
    this.doorT = 0;
    this.doorHint = false;
    this.lockedHint = false;
    this.boss = null;
    this.lvl = lvl;
    this.grid = lvl.tiles; // Uint8Array, changes as you dig and open gates
    this.worldW = lvl.width * TILE;
    this.worldH = lvl.height * TILE;
    this.visited = new Uint8Array(lvl.cols * lvl.rows);
    // big rooms span several map cells; seeing one part counts for all of it
    this.groupOf = new Int32Array(lvl.cols * lvl.rows).fill(-1);
    // rooms the map chest doesn't show: blank (solid) rooms and secret rooms
    this.hiddenCell = new Set([...(lvl.blank || []), ...(lvl.secrets || []).map((s) => s.cell)]);
    this.secretHp = new Map();
    this.dirtHp = new Map();
    this.concreteHp = new Map();
    (lvl.groups || []).forEach((g, i) => g.forEach((c) => (this.groupOf[c] = i)));
    this.guards = [];
    this.turrets = [];
    this.hacked = []; // turrets you hacked: they shoot humans, and nothing you fire hurts them
    this.nearTurret = null;
    this.nearSneak = null;
    this.helper = null; // a freed prisoner lending a paw
    this.helpUsed = false; // one call per level
    this.windUsed = false; // Defense 20: second wind, once per level
    this.chests = [];
    this.keys = [];
    this.flags = [];
    this.bullets = [];
    this.pickups = [];
    this.popups = [];
    this.particles = [];
    this.cases = []; // spent brass
    this.puffs = []; // rocket smoke
    this.grenades = [];
    this.clouds = []; // blast areas being shown, and mustard gas while it lingers
    this.keysHeld = new Set();
    this.placed = new Map(); // tile index -> health of dirt the player placed
    this.openedGates = new Set();
    this.kills = 0;
    this.found = 0;
    this.hostage = null;
    this.warned = {};
    // the daily's humans and locks are the same for everyone; co-op's for everyone in the room
    const roll = run.daily ? makeRng(run.seed ^ 0x5bd1e995).next : run.coop ? makeRng((run.seed ^ 0x5bd1e995) + n * 31).next : Math.random;
    const tough = this.coop ? this.coop.tough : 1;
    let nid = 0; // co-op: which human or turret a message is about
    for (const e of lvl.entities) {
      const px = e.x * TILE, foot = (e.y + 1) * TILE;
      switch (e.type) {
        case 'start': this.spawn = { x: px + 3, y: foot - PH }; break;
        case 'guard': {
          const type = pickEnemy(n, roll), d = ENEMIES[type], hp = d.hp * (1 + 0.15 * (n - 1)) * tough;
          this.guards.push({ nid: ++nid, type, d, x: px + 8 - d.w / 2, y: foot - d.h, w: d.w, h: d.h, vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, hp, maxHp: hp, cd: 0.6 + Math.random(), flash: 0, aim: 0, shots: 0, hop: 0 });
          break;
        }
        case 'boss': {
          const d = ENEMIES[bossType];
          this.boss = { nid: ++nid, type: bossType, d, x: px + 8 - d.w / 2, y: foot - d.h, w: d.w, h: d.h, vx: 0, vy: 0, dir: -1, hp: d.hp * tough, maxHp: d.hp * tough, cd: 2, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true, pattern: 0 };
          if (d.truck || d.king) Object.assign(this.boss, { mode: 'truck', w: TRUCK.w, h: TRUCK.h, x: px + 8 - TRUCK.w / 2, y: foot - TRUCK.h, act: 'drive', actT: 1.5 });
          this.guards.push(this.boss);
          break;
        }
        case 'turret': this.turrets.push({ nid: ++nid, x: px + 1, y: foot - 12, w: 14, h: 12, hp: (4 + n) * tough, cd: 1.5, ang: Math.PI, flash: 0 }); break;
        case 'chest': {
          // some plain chests are locked with a combo lock (tier 1-3: 3, 4 or 5 numbers)
          const lockable = !e.special && !e.gun && !lvl.puzzle && !lvl.practice && !bossRoom;
          const lock = lockable && roll() < LOCK_CHANCE ? (e.cache ? 3 : (e.tier || 1) >= 2 ? 2 : 1) : 0;
          this.chests.push({ x: px + 1, y: foot - 14, w: 14, h: 14, open: false, cache: !!e.cache, special: e.special, gun: !!e.gun, lock });
          break;
        }
        case 'key': this.keys.push({ x: px + 3, y: foot - 10, w: 11, h: 7, id: e.id, taken: false }); break;
        case 'flag': this.flags.push({ x: px + 4, y: foot - 20, w: 8, h: 20, up: false }); break;
        case 'exit': this.door = { x: px, y: foot - 32, w: 16, h: 32, locked: !!lvl.exitKey }; break;
        case 'hostage': {
          const data = HOSTAGES[(n - 1) % HOSTAGES.length];
          const freed = run.companions.includes(data.id);
          this.hostage = { x: px - 4, y: foot - 22, w: 24, h: 22, data, state: freed ? 'gone' : 'caged', quest: null, talk: 0 };
          break;
        }
      }
    }
    this.nid = nid;
    // a cauldron and a workbench by the Gate dungeon's exit, to get ready for the boss (Kris)
    this.stations = [];
    this.nearStation = null;
    if (node.gate && !bossRoom && id !== 'practice' && this.door) this.placeStations();
    this.origin = { x: lvl.start.x, y: lvl.start.y };
    this.questNeed = Math.min(3, this.guards.length);
    this.refreshSkills();
    this.player = {
      x: this.spawn.x, y: this.spawn.y, w: 10, h: PH, vx: 0, vy: 0, face: 1, onGround: false, walked: 0,
      hp: this.maxHp, inv: 0, coyote: 0, jumpBuf: 0, airJumps: 0, dodgeT: 0, dodgeCd: 0, shootCd: 0, climb: false, dig: null, duck: false, reload: null, burst: 0, burstCd: 0,
    };
    // never start a level with no ammo at all
    if (!Object.keys(run.guns).some((id) => run.guns[id].mag + (run.ammo[id] || 0) > 0)) {
      const id = run.guns[STARTER] ? STARTER : run.gun; // (you may have given the 9mm away)
      run.ammo[id] = (run.ammo[id] || 0) + (id === STARTER ? 18 : ammoPack(id));
    }
    this.hasMap = false;
    this.hasCompass = false;
    this.route = [];
    this.tip = null;
    this.iconPops = [];
    this.forage = bossRoom ? [] : this.placeForage(lvl);
    this.checkpoint = { ...this.spawn };
    // freed prisoners ride along as icons in the top-left corner, not in the level
    this.followers = [];
    this.crawlers = [];
    this.embers = Array.from({ length: Math.round(40 * this.theme.t) }, () => ({ x: rnd(0, W), y: rnd(0, HPX), v: rnd(8, 25) }));
    this.camX = this.spawn.x - W / 2;
    this.camY = this.spawn.y - HPX / 2;
    this.shake = 0;
    this.dialog = null;
    this.paused = false;
    this.mapView = false;
    this.state = 'play';
    this.banner = { text: this.levelLabel, sub: lvl.practice ? `Try out the ${this.animal.name}` : bossRoom ? ENEMIES[bossType].name : phaseName(run.phase), t: 2.6 };
    const size = `${lvl.width} by ${lvl.height}`;
    if (lvl.practice) this.log(`Practice room for the ${this.animal.name}: jump up to the key, dig through the dirt, get past the guard and open the gate to the door. Try the hookshot with {hook}. Esc leaves.`, '#9cf0a0');
    else if (lvl.puzzle) this.log(`Puzzle room: ${lvl.puzzle.name}. ${lvl.puzzle.hint}`, '#ffd23f');
    else if (lvl.boss) this.log(run.phase === PHASE_COUNT ? 'The deepest cell. The Human King has fled down here to make his last stand. Bring him down!' : `Boss fight: ${ENEMIES[bossType].name} blocks the way to the next phase. Bring them down!`, '#ff6b81');
    else this.log(`${this.levelLabel}, ${phaseName(run.phase)}. A ${size} maze. The exit could be in any direction.`, '#ffd23f');
    if (!run.tipShown && (run.tipShown = true)) this.log('Tip: {move} to move, {aim} or the mouse to aim and shoot. {jump} jumps, {down} ducks, {dodge} dodges, {dig} digs dirt (or double-tap and hold {left}, {right}, {up} or {down} to dig that way; double {down} also drops through ledges), {talk} talks. Dug dirt goes in your pouch: {rplace} places it next to you toward the pointer, hold {far} and {rplace} to place it farther away. Find the MAP and COMPASS chests to find your way.', '#9cf0a0');
    this.ui?.showDialog(null);
    this.changed();
  }

  snapshot() {
    return this.run && !this.run.practice && !this.run.daily && !this.run.coop && ['play', 'clear', 'dead', 'map', 'shop'].includes(this.state) ? { run: this.drops.saved() } : {};
  }

  restore(data) {
    this.run = { ...data.run };
    if (!this.run.xp) this.run.xp = startingXp(ANIMALS[this.run.animal].skills);
    if (!this.run.guns || !GUN[this.run.gun]) Object.assign(this.run, newArsenal()); // saves from before the gun roster
    this.run.dirt ??= 0;
    this.run.worn ??= {};
    this.run.spareArmor ??= [];
    this.run.fmj ??= 0;
    this.run.utility ??= { frag: 0, stun: 0, gas: 0 };
    this.run.items ??= [];
    this.run.util ??= null;
    this.run.ingr ??= {};
    this.run.arcana ??= [null, null, null, null];
    this.run.arcana = this.run.arcana.map((s) => (s && RECIPE[s.id] ? s : null)); // drop brews that no longer exist
    this.run.blueprints ??= [];
    this.run.buffs ??= [];
    fixSlots(this.run);
    delete this.run.weapon;
    delete this.run.inventory;
    this.sel = data.run.animal;
    const run = this.run;
    run.score ??= 0;
    if (!run.phase) Object.assign(run, { phase: 1, cleared: [], at: 'start', inLevel: null }); // saves from before the map
    this.refreshSkills();
    if (run.inLevel) this.startLevel(difficulty(run.phase, run.inLevel), run.inLevel);
    else this.openMap();
  }

  // ------------------------------------------------------------ world

  tile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.lvl.width || ty >= this.lvl.height) return T.ROCK;
    return this.grid[ty * this.lvl.width + tx];
  }

  setTile(tx, ty, v) {
    this.grid[ty * this.lvl.width + tx] = v;
    this.coop?.tile(ty * this.lvl.width + tx, v);
  }

  solid(tx, ty) {
    return isSolid(this.tile(tx, ty));
  }

  solidAt(px, py) {
    return this.solid(Math.floor(px / TILE), Math.floor(py / TILE));
  }

  // The Market Warden's truck: a little market pickup with him standing in
  // the back, shaking while it revs.
  drawTruck(e) {
    const ctx = this.ctx, S = this.sprites, t = this.t;
    const shake = e.act === 'rev' ? Math.round(Math.sin(t * 60)) : 0;
    const x = Math.round(e.x) + shake, y = Math.round(e.y), w = e.w, h = e.h, fwd = e.dir > 0;
    // the Warden stands in the bed, upper body showing
    const img = S.humans[e.type][e.aim > 0 ? 2 : 0], sc = 1.2;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 20, y - 40, w + 40, 46); ctx.clip();
    this.sprite(img, x + (fwd ? 14 : w - 14) - (img.width * sc) / 2, y + 22 - img.height * sc, !fwd, sc);
    ctx.restore();
    if (e.flash > 0) ctx.globalAlpha = 0.5;
    const R = (rx, ry, rw, rh, c) => { ctx.fillStyle = c; ctx.fillRect(fwd ? x + rx : x + w - rx - rw, y + ry, rw, rh); };
    if (e.d.king) {
      // the war throne: a gilded seat bolted to a cart with a ram on the front
      R(0, 10, w - 4, 9, '#6a1626'); R(0, 10, w - 4, 2, '#ffd23f'); R(0, 17, w - 4, 2, '#3a0a16');
      for (let i = 4; i < w - 8; i += 8) { R(i, 13, 3, 3, '#ffd23f'); R(i + 1, 14, 1, 1, '#fff1b0'); }
      R(3, -14, 4, 24, '#c8922a'); R(3, -14, 1, 24, '#ffd23f'); R(2, -17, 6, 3, '#ffd23f'); // seat back
      R(7, 5, 15, 5, '#8a2034'); R(7, 5, 15, 1, '#b83a50'); // cushion
      R(w - 4, 9, 3, 9, '#8d96a8'); R(w - 1, 11, 3, 5, '#c9ced8'); // the ram
      for (const wx of [5, w - 17]) { R(wx, 16, 11, 10, '#20121c'); R(wx + 2, 18, 7, 6, '#c8922a'); R(wx + 4, 20, 3, 2, '#20121c'); }
      ctx.globalAlpha = 1;
      return;
    }
    R(0, 8, w, 11, '#b8402a'); // body
    R(0, 8, w, 2, '#d8603a');
    R(26, -2, 16, 11, '#b8402a'); // cab
    R(29, 0, 10, 6, '#9fd0e8'); // window
    R(29, 0, 3, 6, '#d8f0ff');
    R(w - 3, 11, 3, 3, '#ffe08a'); // headlight
    R(0, 10, 2, 4, '#ff4057'); // tail light
    R(2, 17, w - 4, 2, '#5a2a1a');
    for (const wx of [5, w - 16]) { R(wx, 17, 11, 9, '#20121c'); R(wx + 3, 20, 5, 3, '#8d96a8'); }
    R(12, 10, 12, 5, '#ffd23f'); // "MARKET" plate
    ctx.globalAlpha = 1;
  }

  // Lava: slow churning orange with a bright crust on top (no flashing).
  drawLava(px, py, x, top) {
    const ctx = this.ctx, t = this.t;
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#ea580c';
    for (let i = 0; i < 3; i++) {
      const bx = (x * 7 + i * 6 + Math.floor(t * 3 + i)) % 14, by = 5 + ((i * 5 + Math.floor(t * 2)) % 9);
      ctx.fillRect(px + bx, py + by, 3, 2);
    }
    if (top) {
      const wob = Math.round(Math.sin(t * 2 + x) * 1);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(px, py + 1 + wob, TILE, 3);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(px + ((x * 5 + Math.floor(t * 4)) % 13), py + 1 + wob, 3, 1);
    }
  }

  // Any lava right under your feet or against your sides.
  touchingLava() {
    const p = this.player;
    const xs = [p.x + 1, p.x + p.w - 1], ys = [p.y + 2, p.y + p.h - 2];
    for (const x of xs) if (this.tile(Math.floor(x / TILE), Math.floor((p.y + p.h + 1) / TILE)) === T.LAVA) return true;
    for (const y of ys) for (const x of [p.x - 1, p.x + p.w + 1]) if (this.tile(Math.floor(x / TILE), Math.floor(y / TILE)) === T.LAVA) return true;
    return false;
  }

  // Platforms and the top rung of a ladder hold you up but let you pass from below.
  oneWay(tx, ty) {
    const c = this.tile(tx, ty);
    return c === T.PLAT || (c === T.LADDER && this.tile(tx, ty - 1) !== T.LADDER);
  }

  moveBody(b, dt) {
    b.hitWall = 0;
    b.x += b.vx * dt;
    const y0 = Math.floor(b.y / TILE), y1 = Math.floor((b.y + b.h - 0.01) / TILE);
    if (b.vx > 0) {
      const tx = Math.floor((b.x + b.w) / TILE);
      for (let ty = y0; ty <= y1; ty++)
        if (this.solid(tx, ty)) { b.x = tx * TILE - b.w - 0.001; b.vx = 0; b.hitWall = 1; break; }
    } else if (b.vx < 0) {
      const tx = Math.floor(b.x / TILE);
      for (let ty = y0; ty <= y1; ty++)
        if (this.solid(tx, ty)) { b.x = (tx + 1) * TILE; b.vx = 0; b.hitWall = -1; break; }
    }
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    b.onGround = false;
    const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE);
    if (b.vy > 0) {
      const ty = Math.floor((b.y + b.h) / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        const hold = this.solid(tx, ty) || (!b.climb && !b.drop && this.oneWay(tx, ty) && prevBottom <= ty * TILE + 0.5);
        if (hold) { b.y = ty * TILE - b.h; b.vy = 0; b.onGround = true; break; }
      }
    } else if (b.vy < 0) {
      const ty = Math.floor(b.y / TILE);
      for (let tx = x0; tx <= x1; tx++)
        if (this.solid(tx, ty)) { b.y = (ty + 1) * TILE; b.vy = 0; break; }
    }
  }

  los(a, b) {
    const ax = a.x + a.w / 2, ay = a.y + 5, bx = b.x + b.w / 2, by = b.y + 5;
    for (let i = 1; i < 16; i++) if (this.solidAt(ax + ((bx - ax) * i) / 16, ay + ((by - ay) * i) / 16)) return false;
    return true;
  }

  popup(text, x, y, color = '#fff') {
    this.popups.push({ text, x, y, color, t: 1.2 });
  }

  burst(x, y, color, n = 8, speed = 90) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(speed * 0.3, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: rnd(0.3, 0.7), color });
    }
  }

  warnOnce(key, text) {
    if (this.warned[key]) return;
    this.warned[key] = true;
    this.log(text, '#c9ced8');
  }

  // Tile position relative to where the level started; up is positive y.
  coords() {
    const p = this.player;
    return { x: Math.floor((p.x + 5) / TILE) - this.origin.x, y: this.origin.y - Math.floor((p.y + p.h - 1) / TILE) };
  }

  // ------------------------------------------------------------ update

  // The tune for wherever you are: the phase's own (softer and without drums
  // in the open world, the shop and puzzle rooms), or the boss's.
  tune() {
    const st = this.state, run = this.run;
    if (st === 'intro' || st === 'over') return music(null);
    // the main theme (Kris): Pale Child's song, or the Meadow's tune if its file is missing
    if (!run || ['title', 'select', 'devpass', 'dev', 'won', 'credits'].includes(st)) return music('village', PHASE_TUNES[0]);
    if (this.inBoss && this.boss) return music(run.phase === PHASE_COUNT ? 'king' : 'boss');
    const tune = PHASE_TUNES[run.phase - 1];
    if (st === 'map' || st === 'shop') return music('village', tune); // the song in every open world (the phase's tune if the file is missing)
    music(tune, this.inBoss || !!this.lvl?.puzzle);
  }

  update(dt) {
    this.t += dt;
    if (this.run) updateCat(dt);
    this.tune();
    if (input.hit('mute') && this.state !== 'devpass' && !this.coop?.typing) toggleMute();
    if (this.coop) {
      if (this.state === 'title') this.coop.leave(); // quit from the Options tab
      else this.coop.tick(dt);
    }
    switch (this.state) {
      case 'intro':
        if (this.intro.update(dt)) { this.state = 'title'; this.intro = null; }
        break;
      case 'title':
        this.titleScroll += dt * 20;
        if (input.hit('right')) { this.state = 'devpass'; this.devTyped = ''; this.devMsg = ''; sfx('select'); }
        else if (input.hit('dig')) this.openCoop(); // C: play together
        else if (input.confirm()) { this.state = 'select'; sfx('select'); meow(); }
        break;
      case 'coop':
        this.titleScroll += dt * 20;
        this.coop.updateMenu();
        break;
      case 'devpass':
        this.titleScroll += dt * 20;
        if (input.hit('back')) this.state = 'title';
        else if (input.hit('ok')) {
          if (hashText(this.devTyped) === DEV_HASH) { this.state = 'dev'; this.dev ??= { row: 0, phase: 1, stop: 0 }; sfx('rare'); }
          else { this.devMsg = 'Wrong password'; this.devTyped = ''; sfx('hurt'); }
        }
        break;
      case 'dev':
        this.titleScroll += dt * 20;
        this.updateDev();
        break;
      case 'select':
        if (input.navLeft()) { this.sel = (this.sel + ANIMALS.length - 1) % ANIMALS.length; sfx('select'); meow(); this.changed(); }
        if (input.navRight()) { this.sel = (this.sel + 1) % ANIMALS.length; sfx('select'); meow(); this.changed(); }
        if (input.confirm()) { sfx('door'); meow(); this.newRun(this.sel); }
        if (input.hit('back')) this.state = 'title';
        if (input.hit('up')) { meow(); this.startDaily(); break; } // W: today's dungeon
        // double-tap S: drop into a small practice level with this animal
        if (input.hit('down')) {
          if (this.t - (this.selTapAt ?? -1) < 0.35) { this.selTapAt = -1; meow(); this.startPractice(); }
          else this.selTapAt = this.t;
        }
        break;
      case 'play':
        if (this.coop) { this.coop.play(dt); break; }
        // map view: the game is paused and the mouse scrubs the camera over the level
        if (input.hit('mapview') && !this.dialog) this.toggleMapView();
        if (this.mapView) {
          if (input.hit('pause') || input.hit('back') || input.hitBar()) this.toggleMapView();
          else this.updateMapView(dt);
          break;
        }
        if (this.paused && input.hitBar()) { this.paused = false; break; } // Space resumes (without rolling)
        if (this.run.dev && !this.paused && !this.dialog) {
          // dev runs: P flies through inner walls, I toggles invincibility (Esc still pauses)
          if (input.hit('pause')) this.devToggle('noclip');
          if (input.hit('god')) this.devToggle('god');
          if (input.hit('sandbox') && this.run.inLevel) { this.devToSandbox(); break; }
          if (input.hit('devjump')) { this.devJumpMenu(); break; }
        } else if (input.hit('pause')) this.paused = !this.paused;
        if (input.hit('back') && !this.dialog && this.run.practice && !this.paused) { this.endPractice(); break; }
        if (input.hit('back') && !this.dialog) this.paused = !this.paused;
        if (this.paused && input.hit('fmj')) { this.run.practice ? this.endPractice() : this.askExitLevel(); break; } // X while paused: exit level
        if (this.paused) break;
        if (input.hit('brew') && !this.dialog) { this.nearStation?.kind === 'cauldron' ? this.brewMenu() : this.brewWhere(); break; }
        if (this.dialog) this.updateDialog();
        else this.updatePlay(dt);
        break;
      case 'clear':
        this.timer += dt;
        this.updateFx(dt);
        if (this.timer > 0.8 && input.confirm()) { if (!this.coop || this.coop.host) meow(); this.coop ? this.coop.next() : this.finishNode(); }
        break;
      case 'map':
        this.updateMap(dt);
        break;
      case 'shop':
        if (!this.dialog) this.state = 'map';
        else if (this.coop) this.updateMap(dt); // the others don't wait for you to shop
        else this.updateDialog();
        break;
      case 'won':
        this.timer += dt;
        if (this.timer > 1.5 && input.confirm()) { meow(); this.rollCredits(); } else if (this.timer > WON_TIME) this.rollCredits();
        break;
      case 'credits':
        if (this.credits.update(dt, input.confirm() || input.hit('back'))) { this.credits = null; if (this.coop) this.coop.backToRoom(); else this.state = 'title'; this.changed(); }
        break;
      case 'dead':
        this.timer += dt;
        this.updateFx(dt);
        if (this.timer > 1.8) {
          if (this.run.lives > 0) {
            this.state = 'play';
            this.respawn();
          } else if (this.inBoss) this.restartPhase(); // out of lives in a boss fight: the phase starts over
          else { this.state = 'over'; this.timer = 0; }
        }
        break;
      case 'over':
        this.timer += dt;
        if (this.timer > 0.8 && input.confirm()) { meow(); this.state = 'title'; }
        break;
    }
  }

  respawn() {
    const p = this.player;
    Object.assign(p, { x: this.checkpoint.x, y: this.checkpoint.y, vx: 0, vy: 0, hp: this.maxHp, inv: 1.5, climb: false, dig: null, duck: false, h: PH, dodgeT: 0, hang: null, hook: null });
    this.changed();
  }

  updatePlay(dt) {
    const p = this.player;
    this.levelTime = (this.levelTime || 0) + dt; // only runs while you play: pauses, menus and dialogs stop it
    const dir = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const upHeld = input.down('up') || input.down('leap'), downHeld = input.down('down');
    const vy0 = p.vy, wasGround = p.onGround;
    const stunned = p.stun > 0;
    if (updateHook(this, dt, stunned)) {
      // the hookshot is pulling you
    } else if (stunned) {
      // stunned: no control for a moment, you just slide to a stop
      p.stun -= dt;
      p.vx *= 0.85;
      p.vy = Math.min(MAXFALL, p.vy + GRAV * dt);
      p.climb = false;
      this.moveBody(p, dt);
    } else if (this.run.noclip) this.noclipMove(dt, dir, upHeld, downHeld);
    else this.movePlayer(dt, dir, upHeld, downHeld);
    this.heavySteps(dt, vy0, wasGround);
    // lava (puzzle rooms): touching it burns for a heart and bounces you up
    if (!this.run.noclip && !p.down && this.touchingLava()) {
      if (p.inv <= 0 && !this.run.god) {
        this.popup('Hot!', p.x + 5, p.y - 10, '#ff8a2a');
        this.warnOnce('lava', 'Lava! It burns. Build stepping stones over it with dirt.');
        this.burst(p.x + 5, p.y + p.h, '#ff8a2a', 10, 90);
      }
      this.hurt(1, true);
      if (this.state === 'play') { p.vy = -260; p.onGround = false; }
    }

    if (p.walked >= TILE * 8) {
      this.addXp('agility', 1);
      p.walked -= TILE * 8;
    }
    // time off the ground (walls, ladders, ledges, mid-air) trains Stealth: 1 XP per 3 ticks in a row (Kris)
    p.airT = p.onGround || this.run.noclip ? 0 : (p.airT || 0) + dt;
    if (p.airT >= AIR_STEALTH_TIME) {
      p.airT -= AIR_STEALTH_TIME;
      this.addXp('stealth', 1);
    }
    if (!stunned) {
      if (!this.run.noclip && p.hook?.mode !== 'pull') this.updateDig(dt, dir, upHeld, downHeld);
      // holding right click keeps placing, one block per tick (Kris)
      p.placeCd = Math.max(0, (p.placeCd || 0) - dt);
      if (input.hit('place')) { this.placeDirt(); p.placeCd = TICK; }
      else if (input.down('place') && mouse.right && p.placeCd <= 0) { this.placeDirt(true); p.placeCd = TICK; }
      if (input.hit('fmj')) this.armFmj();
      if (input.hit('help')) this.askForHelp();
      // E throws (but talks next to a hostage, and hacks next to a turret); G throws too
      if (input.hit('throw') || (input.hit('talk') && !this.nearHostage && !this.nearLock && !this.nearStation && !this.nearTurret && !this.nearSneak && !this.coop?.near)) this.throwGrenade();
    }
    if (input.hit('utilNext')) this.nextUtility();

    this.updateAim();
    if (!stunned) this.updateGun(dt);
    p.inv -= dt;

    // map exploration
    const cell = Math.floor((p.y + 7) / TILE / CH) * this.lvl.cols + Math.floor((p.x + 5) / TILE / CW);
    if (cell >= 0 && cell < this.visited.length && !this.visited[cell]) {
      this.visited[cell] = 1;
      if (this.groupOf[cell] >= 0) for (const c of this.lvl.groups[this.groupOf[cell]]) this.visited[c] = 1;
      this.ui && (this.ui.mapDirty = true);
    }
    this.coop?.entered(cell, this.cell);
    const came = !this.coop || cell !== this.cell; // (in co-op a path may lead your friends to where you stand)
    this.cell = cell;
    // reaching the last room of a route finishes it
    if (came && this.route?.length && cell === this.route[this.route.length - 1]) {
      this.route = [];
      this.popup('Route done', p.x + 5, p.y - 12, '#ffec8c');
      this.ui && (this.ui.mapDirty = true);
    }

    this.regrowSoil(dt);
    this.updateInteractions(dt);
    if (this.state !== 'play' || !this.run) return; // left the level (practice door, boss room...)
    for (const f of this.forage) if (!f.taken && overlap(p, f)) { f.taken = true; this.gather(f.id, f.x + 4, f.y); }
    this.updateBuffs(dt);
    updateHelper(this, dt);
    this.coop ? this.coop.foes(dt) : this.updateEnemies(dt);
    this.updateFx(dt);
    this.drops.update(dt);

    this.followers.forEach((f, i) => {
      const tx = p.x - p.face * 16 * (i + 1), ty = p.y - 10;
      f.vx = (tx - f.x) * 5;
      f.x += f.vx * dt;
      f.y += (ty - f.y) * Math.min(1, dt * 5);
      f.face = p.face;
    });

    const tx = p.x + p.w / 2 - W / 2 + p.face * 30;
    const ty = p.y + p.h / 2 - HPX / 2 + (downHeld && p.onGround ? 50 : 0);
    this.camX += (tx - this.camX) * Math.min(1, dt * 6);
    this.camY += (ty - this.camY) * Math.min(1, dt * 6);
    this.camX = Math.max(0, Math.min(this.worldW - W, this.camX));
    this.camY = Math.max(0, Math.min(this.worldH - HPX, this.camY));
    if (this.banner) this.banner.t -= dt;
    if (this.tip && (this.tip.t -= dt) <= 0) this.tip = null;
  }

  // ------------------------------------------------------------ utility

  // Grenades carried of each kind: 5, or 6 in a full Heavy set.
  get utilMax() {
    return UTIL_MAX + (this.gear?.full === 'heavy' ? SET_EXTRA.heavy.grenades : 0);
  }

  // A golden-chest Item: kept for the run; some act once when taken.
  takeItem(id, x, y) {
    const run = this.run, it = ITEM[id];
    run.items.push(id);
    this.refreshSkills();
    if (it.once === 'grenades') for (const u of UTIL_IDS) run.utility[u] = Math.min(this.utilMax, (run.utility[u] || 0) + 1);
    if (it.once === 'ammo') for (const g of Object.keys(run.guns)) { run.ammo[g] = maxAmmo(g); run.guns[g].mag = magSize(run, g); }
    if (it.once === 'scrap') run.scrap += 30;
    if (it.once === 'heal' || it.mods?.hearts) this.player.hp = it.once === 'heal' ? this.maxHp : Math.min(this.maxHp, this.player.hp + it.mods.hearts);
    if (it.once === 'grenades' && !run.util) run.util = UTIL_IDS[0];
    this.popup(it.name, x, y - 6, it.color);
    this.log(`Item: ${it.name}. ${it.text}.`, '#ffd23f');
    this.tip = { title: it.name, text: [it.text + '.', 'Items last for the whole run. See them in the Pack tab.'], t: 5 };
    sfx('rare');
    this.changed();
  }

  addGrenade(id) {
    const run = this.run;
    run.utility[id] = Math.min(this.utilMax, (run.utility[id] || 0) + 1);
    if (!run.util || !run.utility[run.util]) run.util = id;
    sfx('pickup');
    this.changed();
  }

  // H: call in a prisoner you freed this phase, once per level.
  askForHelp() {
    const freed = this.run.companions.filter((id) => HELP[id]);
    if (!freed.length) return this.warnOnce('nohelp', 'Nobody to call yet. Free a prisoner and they will help you out for the rest of the phase.');
    if (this.lvl.puzzle) return this.warnOnce('pzhelp', this.coop ? 'The prisoners you freed wait outside puzzle rooms.' : 'Puzzle rooms are for you alone. Your friends wait outside.');
    if (this.helpUsed) return this.warnOnce('helped', 'You already called a friend in this level. They need a breather.');
    if (freed.length === 1) return callFriend(this, freed[0]);
    const a = this.animal, who = (id) => HOSTAGES.find((h) => h.id === id);
    const options = freed.map((id) => ({ label: `${who(id).name} the ${who(id).kind}: ${HELP[id].does}`, fn: () => { this.setDialog(null); callFriend(this, id); } }));
    options.push({ label: 'Nobody', fn: () => this.setDialog(null) });
    this.setDialog({ who: { id: a.id, name: a.name }, title: 'Call a friend', text: 'One call per level. Who do you want?', options, sel: 0, compact: true });
  }

  maxAmmoOf(id) { return maxAmmo(id); }

  nextUtility() {
    const run = this.run, have = UTIL_IDS.filter((id) => run.utility[id] > 0);
    if (!have.length) return this.warnOnce('noutil', 'No grenades yet. Enemies and chests sometimes drop them.');
    run.util = have[(have.indexOf(run.util) + 1) % have.length];
    this.popup(UTILITY[run.util].short, this.player.x + 5, this.player.y - 10, UTILITY[run.util].color);
    sfx('select');
    this.changed();
  }

  // G: lob the selected grenade where you are aiming. It bounces off walls and
  // goes off after a short fuse, or as soon as it touches a human.
  throwGrenade() {
    const run = this.run, p = this.player, id = run.util;
    if (!id || !(run.utility[id] > 0)) return this.nextUtility();
    run.utility[id]--;
    const a = this.aim ?? (p.face > 0 ? 0 : Math.PI);
    this.grenades.push({ type: id, x: p.x + 5, y: p.y + 4, vx: Math.cos(a) * 230 + p.vx * 0.3, vy: Math.sin(a) * 230 - 90, fuse: 1.2, spin: 0 });
    if (!run.utility[id]) run.util = UTIL_IDS.find((u) => run.utility[u] > 0) || id;
    this.addXp('attack', 2);
    sfx('toss');
    this.changed();
  }

  updateGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.vy = Math.min(MAXFALL, g.vy + 600 * dt);
      g.spin += dt * Math.sign(g.vx || 1) * 12;
      // move one axis at a time and bounce off whatever is solid
      const nx = g.x + g.vx * dt;
      if (this.solidAt(nx, g.y)) g.vx *= -0.45;
      else g.x = nx;
      const ny = g.y + g.vy * dt;
      // platforms (and ladder tops) catch a grenade falling onto them from above
      const ty = Math.floor(ny / TILE), top = ty * TILE;
      const onPlat = g.vy > 0 && g.y <= top && ny >= top && this.oneWay(Math.floor(g.x / TILE), ty);
      if (onPlat) { g.y = top - 0.5; g.vy *= -0.35; g.vx *= 0.75; }
      else if (this.solidAt(g.x, ny)) { g.vy *= -0.35; g.vx *= 0.75; }
      else g.y = ny;
      g.fuse -= dt;
      const p = this.player;
      const touch = g.enemy
        ? g.x > p.x - 2 && g.x < p.x + p.w + 2 && g.y > p.y - 4 && g.y < p.y + p.h // the Marshal's grenades go off on you
        : this.guards.some((e) => e.hp > 0 && g.x > e.x - 2 && g.x < e.x + e.w + 2 && g.y > e.y - 4 && g.y < e.y + e.h);
      if (g.fuse <= 0 || touch) {
        this.grenades.splice(i, 1);
        this.detonate(g);
      }
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.t -= dt;
      if (c.type === 'gas') {
        c.tick -= dt;
        if (c.tick <= 0 && c.t > 0) { c.tick += TICK; this.blastHits(c); }
        if (Math.random() < 0.4) {
          const [tx, ty] = c.tiles[Math.floor(Math.random() * c.tiles.length)];
          this.particles.push({ x: tx * TILE + rnd(2, 14), y: ty * TILE + rnd(4, 14), vx: rnd(-8, 8), vy: -320 * dt * 0 - 6, t: 0.6, color: '#c8d850' });
        }
      }
      if (c.t <= 0) this.clouds.splice(i, 1);
    }
  }

  // The grenade goes off: work out which tiles the blast reaches (not
  // through walls), then hit everyone standing in them, you included.
  detonate(g) {
    const u = UTILITY[g.type];
    let cx = Math.floor(g.x / TILE), cy = Math.floor(g.y / TILE);
    if (this.solid(cx, cy)) cy -= 1; // wedged in a block: go off just above it
    const tiles = blastArea(cx, cy, u.rx, u.ry, (x, y) => this.solid(x, y));
    const cloud = { type: g.type, enemy: g.enemy, ghost: g.ghost, copy: g.copy, tiles, set: new Set(tiles.map(([x, y]) => y * this.lvl.width + x)), t: u.linger || (g.type === 'frag' ? 0.35 : 0.5), max: u.linger || (g.type === 'frag' ? 0.35 : 0.5), tick: TICK };
    this.clouds.push(cloud);
    if (g.type === 'frag') {
      this.burst(g.x, g.y, '#ffb030', 22, 160);
      this.burst(g.x, g.y, '#ff5a2e', 12, 100);
      this.shake = 0.3;
      sfx('boom');
      // the blast cracks player-placed dirt around it
      if (!g.ghost && !g.copy) for (const [x, y] of tiles) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.solid(x + dx, y + dy)) this.damageBlock(x + dx, y + dy, 10);
      // and blows open secret-room bricks, dirt and clay it touches, and cracks concrete (Kris)
      const hit = new Set();
      if (!g.ghost && !g.copy) for (const [x, y] of tiles) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = x + dx, ty = y + dy, k = ty * this.lvl.width + tx;
        if (hit.has(k)) continue;
        hit.add(k);
        this.blastTile(tx, ty);
      }
    } else if (g.type === 'stun') {
      this.burst(g.x, g.y, '#ffffff', 18, 140);
      this.shake = 0.15;
      sfx('rare');
    } else sfx('door');
    this.blastHits(cloud);
  }

  // Who is standing in a blast or gas cloud, and what it does to them.
  blastHits(c) {
    if (c.ghost) return; // a teammate's: their own game does the hitting
    const u = UTILITY[c.type], LW = this.lvl.width;
    const inside = (b) => {
      for (const px of [b.x + 1, b.x + b.w / 2, b.x + b.w - 1])
        for (const py of [b.y + 1, b.y + b.h / 2, b.y + b.h - 1])
          if (c.set.has(Math.floor(py / TILE) * LW + Math.floor(px / TILE))) return true;
      return false;
    };
    if (!c.copy) for (const [list, isGuard] of [[this.guards, true], [this.turrets, false]])
      for (const e of [...list]) {
        if (!inside(e) || (c.enemy && e.d?.boss)) continue; // the Marshal's own grenades spare him
        if (u.stun && isGuard) this.stunFoe(e, u.stun);
        this.damage(e, u.enemyDmg, isGuard);
      }
    const p = this.player;
    if (this.state === 'play' && inside(p)) {
      if (c.type === 'gas') p.inv = 0; // gas doesn't care that you were just hit
      if (u.stun && !this.run.god) p.stun = Math.max(p.stun || 0, u.stun);
      this.hurt(u.playerDmg);
    }
  }

  // Bosses who fight their own way shake a stun off quickly, and can't be stunned again right away.
  stunFoe(e, t) {
    if (e.d.truck || e.d.agile || e.d.rope || e.d.king) {
      if (e.act === 'hidden' || this.t < (e.noStun || 0)) return;
      t = Math.min(t, BOSS_STUN.time);
      e.noStun = this.t + t + BOSS_STUN.rest;
    }
    e.stun = Math.max(e.stun || 0, t);
  }

  devToggle(what) {
    const run = this.run, p = this.player;
    run[what] = !run[what];
    if (what === 'noclip' && !run.noclip) this.unstick();
    if (what === 'noclip') p.vx = p.vy = 0;
    this.log(`Dev: ${what === 'noclip' ? 'free roam' : 'invincible'} ${run[what] ? 'on' : 'off'}.`, '#7fd8ff');
    sfx('select');
  }

  // After free roam, step out of any wall: the nearest open spot the player fits in.
  unstick() {
    const p = this.player;
    const fits = (x, y) => [x + 0.5, x + p.w - 0.5].every((px) => [y + 0.5, y + p.h / 2, y + p.h - 0.5].every((py) => !this.solidAt(px, py)));
    if (fits(p.x, p.y)) return;
    for (let r = 1; r < 40; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = Math.floor((p.x + p.w / 2) / TILE + dx) * TILE + (TILE - p.w) / 2;
          const y = Math.floor((p.y + p.h) / TILE + dy) * TILE - p.h;
          if (fits(x, y)) { p.x = x; p.y = y; return; }
        }
  }

  // Dev runs: the Gear tab's slot picker puts anything in any slot. A gun
  // picked this way has unlimited ammo.
  devSet(slot, v) {
    const run = this.run;
    if (!run?.dev) return;
    if (SLOTS.includes(slot)) {
      if (v === 'none') delete run.worn[slot];
      else run.worn[slot] = v;
      this.armorChanged();
    } else if (slot === 'gun' && GUN[v]) {
      if (!run.guns[v]) this.addGun(v);
      run.ammo[v] = maxAmmo(v);
      (run.infinite ??= {})[v] = true;
      this.switchGun(v);
    } else if (slot === 'util' && UTILITY[v]) {
      run.utility[v] = this.utilMax;
      run.util = v;
    } else if (slot === 'map' || slot === 'compass') {
      if (this.state !== 'play') return this.log('Dev: the map and compass only work inside a level.', '#7fd8ff');
      this[slot === 'map' ? 'hasMap' : 'hasCompass'] = v === 'on';
      if (this.ui) this.ui.mapDirty = true;
    }
    this.log(`Dev: ${slot} set to ${v}.`, '#7fd8ff');
    this.changed();
  }

  // Dev runs (Kris): set a skill straight to a level (Skills tab).
  devSkill(id, lv) {
    const run = this.run;
    if (!run?.dev || !SKILLS.some((s) => s.id === id)) return;
    lv = Math.max(1, Math.min(MAX_LEVEL, Math.round(lv)));
    run.xp[id] = XP_TABLE[lv];
    this.refreshSkills();
    this.log(`Dev: ${id} set to level ${lv}.`, '#7fd8ff');
    this.changed();
  }

  // Dev runs (Kris): give yourself anything (Pack tab > Give).
  devGive(cat, v) {
    const run = this.run, p = this.player || { x: 0, y: 0 };
    if (!run?.dev) return;
    let what = v;
    if (cat === 'gun' && GUN[v]) {
      if (!run.guns[v]) this.addGun(v);
      run.ammo[v] = maxAmmo(v);
      what = GUN[v].name;
    } else if (cat === 'armor') {
      if (v.startsWith('set:')) { const set = v.slice(4); for (const sl of SLOTS) run.worn[sl] = set; this.armorChanged(); what = `full ${SETS[set].name} set`; }
      else { const [set, slot] = v.split('.'); this.takeArmor(set, slot, p.x + 5, p.y); what = pieceName(set, slot); }
    } else if (cat === 'item' && ITEM[v]) {
      this.takeItem(v, p.x + 5, p.y);
      what = ITEM[v].name;
    } else if (cat === 'util' && UTILITY[v]) {
      run.utility[v] = this.utilMax;
      run.util ||= v;
      what = `${this.utilMax} ${UTILITY[v].name}`;
    } else if (cat === 'ingr') {
      for (const ig of INGREDIENTS) if (v === 'all' || v === ig.id) run.ingr[ig.id] = (run.ingr[ig.id] || 0) + 5;
      what = v === 'all' ? '5 of every ingredient' : `5 ${INGREDIENT[v].name}`;
    } else if (cat === 'brew' && RECIPE[v]) {
      if (stash(run, v) < 0) return this.log('Dev: your Arcana slots are full.', '#7fd8ff');
      what = RECIPE[v].name;
    } else if (cat === 'blueprint' && (GUN[v] || v === 'hookshot')) {
      (run.blueprints ??= []).push(v);
      what = `${GUN[v]?.name || HOOK_NAME} blueprint`;
    } else if (cat === 'supply') {
      if (v === 'scrap100') run.scrap += 100;
      else if (v === 'scrap1000') run.scrap += 1000;
      else if (v === 'dirt') run.dirt = this.dirtMax;
      else if (v === 'fmj') run.fmj = (run.fmj || 0) + 5;
      else if (v === 'lives') run.lives += 3;
      else if (v === 'hookshot') run.hookshot = true;
      else if (v === 'heal' && this.player) this.player.hp = this.maxHp;
      what = { scrap100: '100 scrap', scrap1000: '1000 scrap', dirt: 'a full dirt pouch', fmj: '5 FMJ rounds', lives: '3 lives', heal: 'full hearts', hookshot: 'a hookshot' }[v] || v;
    } else return;
    this.log(`Dev: gave you ${what}.`, '#7fd8ff');
    this.changed();
  }

  // What the gun does once your skills, gear, Items, potions and attachments
  // are counted (the bottom-right gun box).
  gunStats(id = this.run.gun) {
    const run = this.run, w = GUN[id], st = run.guns[id] || {};
    const mul = (this.fx?.damage ?? 1) * (this.gear?.dmg ?? 1) * (this.items?.damage ?? 1) * (st.scope ? SCOPE_DAMAGE : 1);
    const delay = this.fireDelay(w), pellets = w.pellets || 1;
    const burst = w.fire === 'burst' && run.fireMode === 'burst';
    const perSec = burst ? 3 / (delay + w.burstGap * 2) : 1 / delay;
    return {
      dmg: w.dmg * mul, pellets, mul, perSec, dps: w.dmg * mul * pellets * perSec,
      mag: st.mag ?? 0, magMax: magSize(run, id), ammo: run.infinite?.[id] ? Infinity : run.ammo[id] || 0, ammoMax: maxAmmo(id),
      reload: w.reload * this.animal.rate, range: Math.round((w.speed * (w.life || (w.splash ? 2 : 0.9))) / TILE),
      spread: Math.round(w.spread * (st.grip ? GRIP_SPREAD : 1) * 180 / Math.PI), mods: [st.ext && 'Extended mag', st.scope && 'Scope', st.grip && 'Grip'].filter(Boolean),
    };
  }

  // Dev free-roam (P): fly through the walls inside the level, but never past its rock border.
  noclipMove(dt, dir, upHeld, downHeld) {
    const p = this.player, sp = input.down('dodge') ? 420 : 200;
    p.climb = false;
    p.duck = false;
    p.h = PH;
    p.vx = dir * sp;
    p.vy = ((downHeld ? 1 : 0) - (upHeld ? 1 : 0)) * sp;
    if (dir) p.face = dir;
    p.x = Math.max(TILE, Math.min(this.worldW - TILE - p.w, p.x + p.vx * dt));
    p.y = Math.max(TILE, Math.min(this.worldH - TILE - p.h, p.y + p.vy * dt));
    p.onGround = false;
  }

  // Normal movement: walking, jumping, ladders, ducking and the dodge roll.
  movePlayer(dt, dir, upHeld, downHeld) {
    const p = this.player, a = this.animal, fx = this.fx;
    p.slide = 0; // set again below if you are still sliding down a wall
    const it = this.items;
    const speed = a.speed * fx.move * it.speed, jump = a.jump * (1 + (fx.move - 1) * 0.5) * it.jump;
    const ptx = Math.floor((p.x + p.w / 2) / TILE);
    const midTy = Math.floor((p.y + p.h / 2) / TILE);
    const footTy = Math.floor((p.y + p.h + 1) / TILE);

    // ladders
    const onLadder = this.tile(ptx, midTy) === T.LADDER;
    const ladderBelow = this.tile(ptx, footTy) === T.LADDER;
    p.ladderCd = (p.ladderCd || 0) - dt;
    const groundRoll = p.dodgeT > 0 && p.onGround; // rolling along the floor goes straight past ladders
    if (!p.climb && !groundRoll && p.ladderCd <= 0 && ((onLadder && upHeld) || (ladderBelow && downHeld && p.onGround))) {
      p.climb = true;
      p.ladX = ptx;
      p.x = ptx * TILE + 3;
      p.vx = 0;
    }
    // double-tap a movement key and hold it: dig that way (S also drops through ledges)
    p.dbl ??= {};
    p.tapAt ??= {};
    for (const k of ['left', 'right', 'up', 'down']) {
      if (input.hit(k)) {
        p.dbl[k] = this.t - (p.tapAt[k] ?? -1) < 0.3;
        p.tapAt[k] = this.t;
      }
      if (!input.down(k)) p.dbl[k] = false;
    }
    // with diggable ground overhead, a double-tapped W digs instead of jumping again
    const digUp = p.dbl.up && !!this.digTime(this.tile(ptx, Math.floor((p.y + p.h - PH - 4) / TILE)));
    const jumpKey = split() ? 'leap' : 'up', leaping = input.down(jumpKey); // with a jump key of its own, W only climbs
    const jumpHit = (!digUp || split()) && (input.hit('jump') || (input.hit(jumpKey) && !onLadder && !p.climb));
    const jumpHeld = (!digUp || split()) && (input.down('jump') || (leaping && !p.climb));
    p.drop = p.onGround && p.dbl.down && this.oneWay(ptx, footTy) && !ladderBelow;

    // Space dodge-rolls: a quick burst you can't be hurt during (the fox rolls farther)
    p.dodgeCd -= dt;
    if (input.hit('dodge') && p.dodgeCd <= 0) {
      if (p.climb) {
        // Space on a ladder rolls you off it (the way you hold, else the way you
        // face). Holding W too (side + up) throws the roll upward in an arc.
        p.climb = false;
        p.ladHold = 0;
        p.ladderCd = 0.35;
        p.vy = upHeld && !downHeld ? -jump : 0;
      }
      // Agility 20: in the air it's a dash instead, straight ahead without falling (once per jump)
      p.dash = this.lv.agility >= PERK && !p.onGround && !p.dashed && !(p.ladderCd > 0.3); // (leaving a ladder is a roll)
      if (p.dash) p.dashed = true;
      p.dodgeLen = p.dash ? 0.24 : a.id === 'fox' ? 0.36 : 0.28;
      p.dodgeT = p.dodgeLen;
      p.dodgeCd = 0.7;
      p.dodgeDir = dir || p.face;
      p.dodgeFrom = ptx;
      p.inv = Math.max(p.inv, p.dodgeLen);
      if (!p.duck) {
        // tuck into a low ball for the roll
        p.duck = true;
        p.y += PH - DUCK_H;
        p.h = DUCK_H;
      }
      this.addXp('agility', 2);
      sfx('roll');
    }
    // S ducks: a smaller target that bullets fly over
    const wantDuck = downHeld && p.onGround && !p.climb && !ladderBelow && p.dodgeT <= 0 && !input.down('dig');
    if (wantDuck && !p.duck) {
      p.duck = true;
      p.y += PH - DUCK_H;
      p.h = DUCK_H;
    } else if (!wantDuck && p.duck && p.dodgeT <= 0) this.unduck();

    if (p.climb && p.dodgeT > 0) {
      // grabbed a ladder mid-roll (e.g. holding W): the roll ends right there
      p.dodgeT = 0;
      this.unduck(true);
      p.ladHold = p.dodgeDir;
    }
    if (p.climb) {
      // climb with W/S and shuffle sideways with A/D; slide off either side
      // and you hop up a little, which makes it easy to step onto a ledge
      // climb up at 80; holding S slides down quickly
      p.vy = downHeld && !upHeld ? 200 : upHeld && !downHeld ? -80 : 0;
      if (p.ladHold && dir === p.ladHold) dir = 0;
      else p.ladHold = 0;
      p.vx = dir * 60;
      if (dir) p.face = dir;
      const lx = p.ladX ?? ptx, cxp = p.x + p.w / 2;
      const offSide = cxp < lx * TILE - 1 ? -1 : cxp > lx * TILE + TILE + 1 ? 1 : 0;
      const lt = (y) => this.tile(lx, Math.floor(y / TILE)) === T.LADDER;
      const stillOn = lt(p.y + p.h / 2) || lt(p.y + p.h + 1) || lt(p.y + p.h - 1);
      const hop = input.hit('jump') || (input.hit('dodge') && p.dodgeCd > 0); // (Space rolls off, above, unless the roll is cooling down)
      // leaving a ladder while holding W always turns into a full jump
      const autoJump = () => {
        p.vy = -jump;
        p.coyote = 0;
        p.jumpBuf = 0;
        this.addXp('agility', 2);
        sfx('jump');
      };
      if (offSide && !hop) {
        p.climb = false;
        p.vy = -190;
        p.vx = offSide * 90;
        p.ladderCd = 0.3;
        if (leaping) autoJump();
        else sfx('jump');
      } else if (hop || !stillOn) {
        p.climb = false;
        if (hop) { p.vy = -jump * 0.8; sfx('jump'); }
        else if (upHeld) {
          // off the top: stand on the top rung for a moment, then spring up
          const ft = Math.floor((p.y + p.h - 1) / TILE);
          if (this.tile(ptx, ft) === T.LADDER && this.tile(ptx, ft - 1) !== T.LADDER) p.y = ft * TILE - p.h;
          if (leaping) { p.ladderCd = 0.3; autoJump(); } else p.vy = 0; // (W alone: just stand there)
        }
      }
      if (p.climb) {
        const y0 = p.y;
        this.moveBody(p, dt);
        p.onGround = false;
        p.walked += Math.max(0, y0 - p.y) * 4 + Math.max(0, p.y - y0); // a rung climbed is worth four steps; sliding down, one
      }
    }

    if (!p.climb) {
      // rolling into a ladder in the air catches it: the roll ends and you
      // climb as usual. Rolling along the ground goes straight past it.
      if (p.dodgeT > 0 && !p.onGround && onLadder && ptx !== p.dodgeFrom) {
        p.dodgeT = 0;
        p.vx = 0;
        p.vy = 0;
        p.jumpBuf = 0;
        this.unduck(true);
        p.climb = true;
        p.ladX = ptx;
        p.x = ptx * TILE + 3;
        p.ladHold = p.dodgeDir; // the key you rolled with doesn't walk you off the ladder until you let go
        return;
      }
      // ledge grab: in the air, holding toward a ledge whose top is right at
      // your head, you catch it and pull yourself up onto it
      if (p.hang) {
        p.hang.t -= dt;
        p.vx = 0;
        p.vy = 0;
        if (p.hang.t <= 0) {
          const { tx, ty, dir: hd } = p.hang;
          p.hang = null;
          p.y = ty * TILE - p.h;
          p.x = hd > 0 ? tx * TILE + 1 : tx * TILE + TILE - p.w - 1;
          p.vy = 0;
          p.onGround = true;
          this.addXp('agility', 2);
        }
        return;
      }
      const ledge = p.vy > -120 ? this.ledgeAt(dir) : null;
      if (ledge) {
        p.hang = { t: 0.16, tx: ledge.tx, ty: ledge.ty, dir };
        p.y = ledge.ty * TILE - 2;
        p.vx = 0;
        p.vy = 0;
        p.face = dir;
        sfx('jump');
        return;
      }
      if (p.dodgeT > 0) {
        p.dodgeT -= dt;
        p.vx = p.dodgeDir * (p.dash ? 430 : a.id === 'fox' ? 320 : 260);
        if (p.dash) { p.vy = 0; this.particles.push({ x: p.x + 5 - p.dodgeDir * 6, y: p.y + rnd(1, p.h), vx: -p.dodgeDir * 30, vy: 0, t: 0.22, color: '#d8f0ff' }); }
        if (Math.random() < 0.5) this.particles.push({ x: p.x + 5, y: p.y + p.h - 2, vx: 0, vy: -10, t: 0.25, color: this.theme.backDk });
      } else if (p.wallKick > 0) {
        p.wallKick -= dt; // pushing off a wall: a moment before you can steer back into it
      } else {
        p.vx += (dir * speed * (p.duck ? 0.35 : 1) - p.vx) * Math.min(1, dt * 18);
        if (dir && !this.aiming) p.face = dir;
      }

      p.jumpBuf = jumpHit && !p.drop ? 0.12 : p.jumpBuf - dt;
      p.coyote = p.onGround ? 0.09 : p.coyote - dt;
      const maxAirJumps = (a.id === 'cat' ? 1 : 0) + it.airJumps;
      if (p.onGround) { p.airJumps = maxAirJumps; p.dashed = false; }

      // raccoon: cling to and climb walls
      const wallSide = dir && this.solidAt(dir > 0 ? p.x + p.w + 1 : p.x - 1, p.y + p.h / 2);
      // raccoons climb walls; a full Tactical set sticks you to them
      const stick = this.gear?.full === 'tactical';
      p.cling = !!((a.wallClimb || stick) && wallSide && !p.onGround);
      if (stick && p.cling && !a.wallClimb && p.vy > 0) p.vy = 0; // hang in place (still free to jump off)
      if (a.wallClimb && wallSide && upHeld) {
        p.vy = -80;
        p.walked += 80 * dt * 6;
        p.cling = true;
      } else if (p.cling && p.vy > 25) p.vy = 25;
      if (p.wasCling && !p.cling && upHeld && p.vy < 0) p.vy = -200; // pull up over the edge
      p.wasCling = p.cling;
      // everyone else (no full Tactical set) slides down a wall they hold against while falling;
      // sliding refreshes your jumps, so you can slide-jump off it (Kris)
      p.slide = !p.cling && wallSide && !p.onGround && !p.climb && p.dodgeT <= 0 && p.vy > 0 ? dir : 0;
      if (p.slide) {
        if (p.vy > WALL_SLIDE) p.vy = WALL_SLIDE;
        p.airJumps = maxAirJumps;
        p.dashed = false;
        p.face = dir;
        if (Math.random() < dt * 20) this.particles.push({ x: dir > 0 ? p.x + p.w : p.x, y: p.y + p.h - 4, vx: -dir * 10, vy: -20, t: 0.25, color: this.theme.backDk });
      }

      if (p.jumpBuf > 0 && p.duck) this.unduck();
      if (p.jumpBuf > 0 && !p.duck) {
        if (p.coyote > 0) {
          p.vy = -jump;
          p.coyote = 0;
          p.jumpBuf = 0;
          sfx('jump');
          this.addXp('agility', 2);
        } else if ((p.cling || p.slide) && jumpHit) {
          p.vy = -jump * 0.85;
          p.dash = false;
          this.addXp('agility', 3);
          p.vx = -dir * 160;
          if (p.slide) { p.wallKick = WALL_KICK; p.face = -dir; p.slide = 0; }
          p.jumpBuf = 0;
          sfx('jump');
        } else if (p.airJumps > 0 && jumpHit) {
          p.vy = -jump * 0.9;
          p.dash = false;
          p.airJumps--;
          this.addXp('agility', 3);
          p.jumpBuf = 0;
          sfx('jump', 1.2);
          this.burst(p.x + 5, p.y + 14, '#ffffff', 5, 40);
        }
      }
      // (re-check W here: a ladder exit this frame turns climbing off after jumpHeld was read)
      const held = jumpHeld || (!digUp && upHeld);
      if (!held && p.vy < -140 && !p.cling) p.vy = -140;
      if (!(p.cling && (upHeld || (stick && p.vy >= 0)))) p.vy = p.dash && p.dodgeT > 0 ? 0 : Math.min(p.slide ? WALL_SLIDE : MAXFALL, p.vy + GRAV * dt);
      if (p.drop) p.y += 2;
      const x0 = p.x;
      this.moveBody(p, dt);
      p.walked += Math.abs(p.x - x0);
    }
  }

  // Stand back up from a duck, if there is headroom (or always, when forced).
  unduck(force = false) {
    const p = this.player;
    if (!p.duck) return;
    // stay crouched under a low ceiling until there's room to stand
    const top = p.y - (PH - DUCK_H);
    if (!force && (this.solidAt(p.x + 1, top) || this.solidAt(p.x + p.w - 1, top))) return;
    p.duck = false;
    p.y = top;
    p.h = PH;
  }

  // Arrow keys aim (8 directions) and shoot while held; otherwise the gun
  // follows the mouse, and holding the mouse button shoots.
  updateAim() {
    const p = this.player;
    const on = (a) => input.down(a) || input.hit(a); // quick taps count too
    const ax = (on('aimRight') ? 1 : 0) - (on('aimLeft') ? 1 : 0);
    const ay = (on('aimDown') ? 1 : 0) - (on('aimUp') ? 1 : 0);
    const px = p.x + p.w / 2, py = p.y + (p.duck ? 2 : 6);
    if (ax || ay) {
      this.aim = Math.atan2(ay, ax);
      this.aiming = true;
      this.shooting = true;
      mouse.active = false;
    } else if (mouse.active) {
      this.aim = Math.atan2(mouse.y + this.camY - py, mouse.x + this.camX - px);
      this.aiming = true;
      this.shooting = mouse.down && !input.muted;
    } else {
      this.aim = p.face > 0 ? 0 : Math.PI;
      this.aiming = false;
      this.shooting = input.down('shoot'); // touch fire button
    }
    if (this.aiming && Math.abs(Math.cos(this.aim)) > 0.01) p.face = Math.cos(this.aim) > 0 ? 1 : -1;
  }

  // Dug dirt goes in a pouch that holds 10.
  pocketDirt(x, y) {
    const run = this.run;
    if (run.dirt >= this.dirtMax) return this.popup('Dirt pouch full', x, y, '#c9a070');
    run.dirt++;
    this.popup(`+1 dirt (${run.dirt}/${this.dirtMax})`, x, y, '#c9a070');
    this.changed();
  }

  // Where a placed block would go. Right click: the tile touching you in the
  // pointer's direction (8 ways). F (or Shift) + right click: the tile under the
  // pointer, up to 4 tiles away. B: the tile in front of you.
  placeTarget() {
    const p = this.player;
    let dx, dy;
    if (input.down('place') && mouse.right) {
      const mx = mouse.x + this.camX, my = mouse.y + this.camY;
      if (input.down('far')) return { tx: Math.floor(mx / TILE), ty: Math.floor(my / TILE), far: true };
      const oct = Math.round(Math.atan2(my - (p.y + p.h / 2), mx - (p.x + p.w / 2)) / (Math.PI / 4));
      dx = Math.round(Math.cos((oct * Math.PI) / 4));
      dy = Math.round(Math.sin((oct * Math.PI) / 4));
    } else {
      dx = p.face;
      dy = 0;
    }
    const tx = dx > 0 ? Math.floor((p.x + p.w - 1) / TILE) + 1 : dx < 0 ? Math.floor(p.x / TILE) - 1 : Math.floor((p.x + p.w / 2) / TILE);
    // Rows: beside you (dx set), step from your middle row, so up-right is the tile
    // just above the one in front of you. Straight up or down, step past your
    // head or feet (you're a little taller than a tile, so your head pokes into
    // the row above; counting from the head made diagonals skip a row).
    const mid = Math.floor((p.y + p.h / 2) / TILE);
    const ty = dx ? mid + dy : dy > 0 ? Math.floor((p.y + p.h - 1) / TILE) + 1 : dy < 0 ? Math.floor(p.y / TILE) - 1 : mid;
    return { tx, ty, far: false };
  }

  // No delay between blocks: holding right click keeps placing whenever the
  // target tile is free (aim down and jump to build a pillar under you).
  placeDirt(quiet = false) {
    const p = this.player, run = this.run;
    const { tx, ty, far } = this.placeTarget();
    if (run.dirt <= 0) return quiet || this.warnOnce('nodirt', 'Your dirt pouch is empty. Dig dirt to fill it.');
    if (this.tile(tx, ty) !== T.AIR) return; // blocks never overlap anything
    const cxp = tx * TILE + 8, cyp = ty * TILE + 8;
    if (far && Math.hypot(cxp - (p.x + 5), cyp - (p.y + 7)) > TILE * 4)
      return quiet || this.warnOnce('far', 'Too far away. Holding {far} you can place dirt up to 4 tiles from you.');
    const box = { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
    if (overlap(box, p) || this.guards.some((e) => overlap(box, e)) || this.coop?.inBox(box) || (this.hostage && overlap(box, this.hostage))) return;
    this.setTile(tx, ty, T.DIRT);
    this.placed.set(ty * this.lvl.width + tx, 10);
    run.dirt--;
    this.burst(cxp, cyp, this.theme.dirt, 6, 40);
    sfx('door');
    this.changed();
  }

  // Damage a block the player placed; returns true if it was one.
  damageBlock(tx, ty, amount) {
    const idx = ty * this.lvl.width + tx;
    if (!this.placed.has(idx)) return false;
    const hp = this.placed.get(idx) - amount;
    if (hp > 0) this.placed.set(idx, hp);
    else {
      this.placed.delete(idx);
      this.setTile(tx, ty, T.AIR);
      this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.dirt, 10, 90);
    }
    return true;
  }

  // Blasts do 10 to placed blocks within 2 tiles and 8 out to 3 tiles.
  blastBlocks(x, y) {
    const t0x = Math.floor(x / TILE) - 3, t0y = Math.floor(y / TILE) - 3;
    for (let ty = t0y; ty <= t0y + 6; ty++)
      for (let tx = t0x; tx <= t0x + 6; tx++) {
        if (!this.placed.has(ty * this.lvl.width + tx)) continue;
        const d = Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y);
        if (d <= TILE * 2) this.damageBlock(tx, ty, 10);
        else if (d <= TILE * 3) this.damageBlock(tx, ty, 8);
      }
  }

  // X loads an FMJ round into the gun in your hand: a full magazine's worth of its
  // shots do FMJ_DAMAGE times the damage (Kris). It counts shots, so a reload in
  // between loses nothing, and the gun keeps what's left when you switch.
  armFmj() {
    const p = this.player, run = this.run, st = run.guns[run.gun], full = magSize(run, run.gun);
    if (st.fmj > 0) {
      if (!st.fmjNew) return this.popup(`FMJ: ${st.fmj} left`, p.x + 5, p.y - 12, '#ffe08a');
      Object.assign(st, { fmj: 0, fmjNew: false }); // not fired yet: take it back out
      run.fmj++;
      this.popup('FMJ unloaded', p.x + 5, p.y - 12, '#c9ced8');
      this.changed();
      return;
    }
    if (run.fmj <= 0) return this.warnOnce('nofmj', 'No FMJ rounds. Hostages sell them, and enemies very rarely drop one.');
    run.fmj--;
    Object.assign(st, { fmj: full, fmjNew: true });
    this.popup(`FMJ: ${full} shots`, p.x + 5, p.y - 12, '#ffe08a');
    sfx('select');
    this.changed();
  }

  digColor(c) { return c === T.SECRET ? this.theme.rockHi : c === T.CONCRETE ? '#9a9aa2' : c === T.CLAY ? this.theme.clay : this.theme.dirt; }

  // (concrete: CONCRETE_DIG seconds before the Engineering speed-up)
  // Seconds to dig a tile for this animal, or null if it can't.
  digTime(c) {
    const a = this.animal;
    const base = c === T.DIRT ? a.dig.dirt : c === T.CLAY ? (a.dig.clay ?? (this.fx.clay ? 1 : null))
      : c === T.CONCRETE ? (this.fx.concrete ? CONCRETE_DIG : null)
      : c === T.SECRET ? (this.lv.engineering >= SECRET_DIG_ENG ? SECRET_DIG : null) : null;
    return base ? base * this.fx.digTime * (this.items?.dig ?? 1) : null;
  }

  // Which way the player is pressing straight into diggable ground, if any.
  // A ledge you could catch right now: in the air, holding toward it, its top
  // right at your hands, with room above it and above you to pull up.
  ledgeAt(dir) {
    const p = this.player;
    if (!dir || p.onGround || p.climb || p.duck || p.dodgeT > 0) return null;
    const ptx = Math.floor((p.x + p.w / 2) / TILE);
    const tx = Math.floor((dir > 0 ? p.x + p.w + 2 : p.x - 2) / TILE);
    const ty = Math.floor((p.y + 4) / TILE); // the tile at hand height
    for (const ly of [ty, ty + 1]) {
      const top = ly * TILE;
      if (top < p.y - 8 || top > p.y + 6) continue; // has to be very close to your hands
      if (!this.solid(tx, ly) || this.solid(tx, ly - 1) || this.solid(tx, ly - 2)) continue;
      if (this.solid(ptx, ly - 1) || this.solid(ptx, ly - 2)) continue; // room to pull up
      return { tx, ty: ly };
    }
    return null;
  }

  // Looser check used before digging: in the air beside a ledge whose top is
  // anywhere from a jump above your head down to your feet, so you're reaching
  // for it (or about to), and holding toward it shouldn't dig into its face.
  ledgeNear(dir) {
    const p = this.player;
    if (!dir || p.onGround || p.climb || p.cling) return false;
    const tx = Math.floor((dir > 0 ? p.x + p.w + 2 : p.x - 2) / TILE);
    for (let ly = Math.floor((p.y - 3 * TILE) / TILE); ly * TILE <= p.y + p.h; ly++) {
      if (this.solid(tx, ly) && !this.solid(tx, ly - 1) && !this.solid(tx, ly - 2)) return true;
    }
    return false;
  }

  pushingInto(dir, upHeld, downHeld) {
    const p = this.player;
    if (p.dodgeT > 0 || this.dialog) return null;
    // grabbing a ledge comes first: never dig the ledge you're catching
    if (p.hang || this.ledgeAt(dir) || this.ledgeNear(dir)) return null;
    const cx = Math.floor((p.x + p.w / 2) / TILE);
    const diggable = (tx, ty) => !!this.digTime(this.tile(tx, ty));
    if (dir && !p.climb) {
      const ex = dir > 0 ? p.x + p.w + 1 : p.x - 1, tx = Math.floor(ex / TILE);
      // dirt at your feet, middle or just your head all count
      for (const y of [p.y + p.h / 2, p.y + p.h - 2, p.y + 1]) if (diggable(tx, Math.floor(y / TILE))) return dir > 0 ? 'right' : 'left';
    }
    if (upHeld && (p.onGround || p.climb) && diggable(cx, Math.floor((p.y + p.h - PH - 4) / TILE))) return 'up';
    const below = Math.floor((p.y + p.h + 1) / TILE);
    // (not while crouch-walking with A/D held)
    if (downHeld && !dir && (p.onGround || p.climb) && diggable(cx, below) && this.tile(cx, below) !== T.LADDER) return 'down';
    return null;
  }

  // C digs (W/S for up/down, else ahead). Double-tapping and holding A, D, W or S digs that way.
  // Holding A, D, W or S against diggable ground digs it too.
  updateDig(dt, dir, upHeld, downHeld) {
    const p = this.player, a = this.animal;
    if (p.hang) { p.dig = null; p.push = null; return; } // hanging on a ledge: no digging
    // on a ladder only up and down make sense
    let dbl = ['down', 'up', 'left', 'right'].find((k) => p.dbl[k] && (!p.climb || k === 'up' || k === 'down'));
    // holding a movement key against diggable ground digs it after a moment
    // (S waits a little longer, so a quick duck on dirt doesn't dig)
    const against = this.pushingInto(dir, upHeld, downHeld);
    p.push = against ? { way: against, t: p.push?.way === against ? p.push.t + dt : 0 } : null;
    if (!dbl && p.push && p.push.t >= (against === 'down' ? 0.35 : 0.15)) dbl = against;
    if (!input.down('dig') && !dbl) {
      p.dig = null;
      return;
    }
    const cx = Math.floor((p.x + p.w / 2) / TILE);
    const way = dbl || (downHeld ? 'down' : upHeld ? 'up' : p.face > 0 ? 'right' : 'left');
    let tx, ty;
    if (way === 'down') { tx = cx; ty = Math.floor((p.y + p.h + 1) / TILE); }
    else if (way === 'up') { tx = cx; ty = Math.floor((p.y + p.h - PH - 4) / TILE); }
    else {
      tx = Math.floor((way === 'right' ? p.x + p.w + 2 : p.x - 2) / TILE);
      // dig whatever is in the way: middle first, then feet, then head
      const soft = (y) => [T.DIRT, T.CLAY, T.CONCRETE, T.SECRET].includes(this.tile(tx, Math.floor(y / TILE)));
      const row = [p.y + p.h / 2, p.y + p.h - 2, p.y + 1].find(soft) ?? p.y + p.h / 2;
      ty = Math.floor(row / TILE);
    }
    const c = this.tile(tx, ty);
    const time = this.digTime(c);
    if (!time) {
      p.dig = null;
      if (input.hit('dig')) {
        if (c === T.CLAY) this.warnOnce('clay', 'This clay is too hard for you. Dogs and foxes can dig it, and so can anyone with Engineering 10.');
        else if (c === T.CONCRETE) this.warnOnce('concrete', `Reinforced concrete. Only Engineering ${CONCRETE_ENG} breaks it (yours is ${this.lv.engineering}).`);
        else if (c === T.SECRET) this.warnOnce('secret', `These bricks look loose. Shoot them, or dig them out with Engineering ${SECRET_DIG_ENG} (yours is ${this.lv.engineering}).`);
        else if (c === T.ROCK || c === T.BRICK) this.warnOnce('rock', 'Solid stone. Nobody can dig through that.');
        else if (c === T.GATE) this.warnOnce('gate', 'An iron gate. You need its key.');
      }
      return;
    }
    if (!p.dig || p.dig.tx !== tx || p.dig.ty !== ty) p.dig = { tx, ty, t: 0, time };
    p.dig.t += dt;
    if (Math.random() < 0.3) this.particles.push({ x: tx * TILE + rnd(2, 14), y: ty * TILE + rnd(2, 14), vx: rnd(-40, 40), vy: rnd(-80, -20), t: 0.3, color: this.digColor(c) });
    if (p.dig.t >= time) {
      const idx = ty * this.lvl.width + tx, wasPlaced = this.placed.delete(idx);
      this.setTile(tx, ty, T.AIR);
      this.burst(tx * TILE + 8, ty * TILE + 8, this.digColor(c), 8, 70);
      sfx('hit');
      if (c === T.DIRT) {
        this.pocketDirt(tx * TILE + 8, ty * TILE);
        if (!wasPlaced && Math.random() < ROOT_FROM_DIRT) this.gather('root', tx * TILE + 8, ty * TILE - 8);
      }
      if (c === T.SECRET) { this.secretHp?.delete(idx); this.secretOpened(tx, ty); }
      if (!wasPlaced) this.addXp('engineering', c === T.CONCRETE ? 25 : c === T.CLAY || c === T.SECRET ? 12 : 6);
      if (!wasPlaced && Math.random() < 0.06) this.spawnPickup({ kind: 'scrap', amount: 1 }, tx * TILE + 8, ty * TILE + 8);
      p.dig = null;
    }
  }

  get gun() {
    return GUN[this.run.gun];
  }

  // Keys 5-8 or the mouse wheel switch guns, R reloads, V toggles semi/burst.
  updateGun(dt) {
    const p = this.player, run = this.run, g = this.gun;
    // 1-4: Arcana slots (use what's in them); 5-8: gun slots (Kris swapped them)
    for (let i = 0; i < 4; i++) if (input.hit('gun' + (i + 1))) this.useArcana(i);
    for (let i = 0; i < GUN_SLOTS; i++) if (input.hit('gun' + (i + 5)) && run.slots[i]) this.switchGun(run.slots[i]);
    if (input.hit('nextGun') || input.hit('prevGun')) this.cycleGun(input.hit('nextGun') ? 1 : -1);
    if (input.hit('mode') && g.fire === 'burst') {
      run.fireMode = run.fireMode === 'burst' ? 'semi' : 'burst';
      this.popup(run.fireMode === 'burst' ? 'Burst' : 'Semi', p.x + 5, p.y - 12, g.color);
      sfx('select');
      this.changed();
    }
    const state = run.guns[run.gun];
    if (input.hit('reload')) this.startReload();
    p.shootCd -= dt;
    // a fresh press of the trigger; one made just too early still counts
    if (['click', 'shoot', 'aimLeft', 'aimRight', 'aimUp', 'aimDown'].some((a) => input.hit(a))) p.pull = TAP_EARLY;
    else p.pull = Math.max(0, (p.pull || 0) - dt);
    if (p.reload) {
      p.reload.t += dt;
      while (p.reload.plan[0]?.[0] <= p.reload.t) sfx(p.reload.plan.shift()[1]);
      if (p.reload.t >= p.reload.time) {
        const want = magSize(run, run.gun) - state.mag, have = run.ammo[run.gun] || 0, n = Math.min(want, have);
        state.mag += n;
        run.ammo[run.gun] = have - n;
        p.reload = null;
        this.changed();
      }
      return;
    }
    // a burst keeps firing its rounds once started
    if (p.burst > 0) {
      p.burstCd -= dt;
      if (p.burstCd <= 0 && state.mag > 0 && !p.climb && p.dodgeT <= 0) {
        this.fire();
        p.burst--;
        p.burstCd = g.burstGap;
        if (p.burst === 0) p.shootCd = this.fireDelay(g);
      } else if (state.mag <= 0) p.burst = 0;
      return;
    }
    // an empty magazine reloads by itself as long as you have rounds left
    if (state.mag <= 0 && (run.ammo[run.gun] || 0) > 0) {
      this.startReload();
      return;
    }
    if (!(g.tap ? p.pull > 0 : this.shooting) || p.shootCd > 0 || p.climb || p.dodgeT > 0) return;
    p.pull = 0;
    if (p.slide) return this.warnOnce('slidegun', 'Both paws are on the wall while you slide, so you cannot shoot. Jump off first.');
    if (p.cling && slotOf(g.id) !== 0 && this.animal.wallClimb && this.gear?.full !== 'tactical') {
      // a climbing raccoon only has a free paw for its sidearm (a full Tactical set fixes that)
      this.warnOnce('wallgun', 'A climbing raccoon can only fire its sidearm (pistol or shotgun, key {gun5}). A full Tactical set lets it use any gun on a wall.');
      return;
    }
    if (state.mag <= 0) {
      if ((run.ammo[run.gun] || 0) > 0) this.startReload();
      else this.outOfAmmo();
      return;
    }
    if (g.fire === 'burst' && run.fireMode === 'burst') {
      p.burst = 3;
      p.burstCd = 0;
      return;
    }
    this.fire();
    p.shootCd = this.fireDelay(g);
  }

  // Seconds between shots: the gun's rate, the animal (fox is quicker), a full
  // Standard Issue set and any items that speed up or slow down your trigger.
  fireDelay(g) {
    const std = this.gear?.full === 'standard' ? SET_EXTRA.standard.fireRate : 1;
    const grip = this.run?.guns[g.id]?.grip ? GRIP_RATE : 1;
    return (g.rate * this.animal.rate) / (std * grip * (this.items?.fireRate ?? 1));
  }

  startReload() {
    const p = this.player, run = this.run, g = this.gun;
    if (p.reload || run.guns[run.gun].mag >= magSize(run, run.gun)) return;
    if (!(run.ammo[run.gun] > 0)) return this.outOfAmmo();
    const time = g.reload * this.animal.rate, n = Math.min(magSize(run, run.gun) - run.guns[run.gun].mag, run.ammo[run.gun]);
    p.reload = { t: 0, time, plan: reloadPlan(run.gun, time, n) };
    p.burst = 0;
  }

  outOfAmmo() {
    const run = this.run, p = this.player;
    p.shootCd = 0.35;
    sfx('empty');
    this.popup('Empty', p.x + 5, p.y - 12, '#ff6b81');
    this.warnOnce('ammo-' + run.gun, `Your ${this.gun.name} is out of ammo. Guards and chests drop ammo boxes, and hostages sell them.`);
    // swap to a slotted gun that still has rounds
    const next = run.slots.find((id) => id && run.guns[id].mag + (run.ammo[id] || 0) > 0);
    if (next) this.switchGun(next);
  }

  switchGun(id) {
    const run = this.run, p = this.player; // (no player yet: in town, before the first level)
    if (!run.guns[id] || run.gun === id) return;
    run.slots[slotOf(id)] = id; // (a gun from your collection takes its class's slot)
    run.gun = id;
    if (p) {
      p.reload = null;
      p.burst = 0;
      p.shootCd = Math.max(p.shootCd, 0.15);
      this.popup(shortName(id), p.x + 5, p.y - 12, GUN[id].color);
    }
    sfx('select');
    this.changed();
  }

  cycleGun(d) {
    const owned = this.run.slots.filter(Boolean);
    const i = owned.indexOf(this.run.gun);
    this.switchGun(owned[(i + d + owned.length) % owned.length]);
  }

  fire() {
    const p = this.player, run = this.run, w = this.gun;
    if (!run.infinite?.[run.gun]) run.guns[run.gun].mag--; // dev-picked guns never run dry
    const mods = run.guns[run.gun], spread = w.spread * (mods.grip ? GRIP_SPREAD : 1);
    const volley = w.pellets ? {} : null; // one blast: if it catches someone unaware, every pellet does
    // shotguns fire a spread of pellets that only carry a short way
    for (let k = 0; k < (w.pellets || 1); k++) {
      const ang = this.aim + rnd(-spread, spread);
      const sp = w.speed * this.items.bulletSpeed * (w.pellets ? rnd(0.85, 1.1) : 1);
      this.bullets.push({
        x: p.x + p.w / 2 + Math.cos(this.aim) * 12, y: p.y + (p.duck ? 2 : 6) + Math.sin(this.aim) * 12, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        dmg: w.dmg * this.fx.damage * this.gear.dmg * this.items.damage * (mods.scope ? SCOPE_DAMAGE : 1), pierce: w.pierce, splash: w.splash, friendly: true, t: w.life || (w.splash ? 2 : 0.9), small: !!w.pellets, volley, hit: new Set(), color: w.color,
        air: !p.onGround && !p.climb, // jumping or falling: a kill with this shot scores double
      });
    }
    if (w.pellets) p.vx -= Math.cos(this.aim) * 30; // a little kick
    if (!w.splash) eject(this.cases, p.x + p.w / 2 + Math.cos(this.aim) * 5, p.y + (p.duck ? 2 : 6) + Math.sin(this.aim) * 5 - 2, Math.cos(this.aim) < 0 ? -1 : 1, w.cls);
    if (mods.fmj > 0) {
      // the whole shot, so every pellet of a shotgun blast
      for (const b of this.bullets.slice(-(w.pellets || 1))) Object.assign(b, { fmj: true, color: '#ffe08a', dmg: b.dmg * FMJ_DAMAGE });
      mods.fmj--;
      mods.fmjNew = false;
      if (!mods.fmj) this.popup('FMJ used up', p.x + 5, p.y - 12, '#c9ced8');
    }
    if (w.splash) {
      p.vx -= Math.cos(this.aim) * 60;
      backBlast(this.puffs, p.x + p.w / 2 - Math.cos(this.aim) * 9, p.y + (p.duck ? 2 : 6) - Math.sin(this.aim) * 9, this.aim);
    }
    if (w.id === 'mg') p.vx -= Math.cos(this.aim) * 8;
    shot(w.id);
    this.ammoDirty = true;
  }

  // Garbage bags burst and generals' shells explode where they land.
  enemyBlast(b) {
    const p = this.player, shell = b.kind === 'shell';
    this.burst(b.x, b.y, shell ? '#ffb030' : '#5a6a3a', shell ? 18 : 12, shell ? 140 : 90);
    if (shell) { this.burst(b.x, b.y, '#ff5a2e', 10, 90); this.shake = 0.2; sfx('boom'); this.blastBlocks(b.x, b.y); } else sfx('hit');
    if (this.state === 'play' && Math.hypot(p.x + 5 - b.x, p.y + p.h / 2 - b.y) < b.blast + 6) this.hurt(b.dmg);
  }

  explode(x, y, r, dmg, air = false, friendly = false, fmj = false) {
    this.burst(x, y, '#ffb030', 22, 160);
    this.burst(x, y, '#ff5a2e', 12, 100);
    this.shake = 0.25;
    sfx('blast');
    for (const [list, isGuard] of [[this.guards, true], [this.turrets, false]])
      for (const e of [...list]) if (Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) < r + 8) this.damage(e, fmj && e === this.boss ? (dmg * FMJ_BOSS) / FMJ_DAMAGE : dmg, isGuard, 0, air);
    // rockets blast dirt (not stone)
    const t0x = Math.floor((x - r) / TILE), t1x = Math.floor((x + r) / TILE);
    const t0y = Math.floor((y - r) / TILE), t1y = Math.floor((y + r) / TILE);
    for (let ty = t0y; ty <= t1y; ty++)
      for (let tx = t0x; tx <= t1x; tx++)
        if (this.tile(tx, ty) === T.DIRT && !this.placed.has(ty * this.lvl.width + tx) && Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y) < r + 4) this.setTile(tx, ty, T.AIR);
    // your rockets also blow open secret-room bricks and clay, and crack concrete (Kris)
    if (friendly)
      for (let ty = t0y - 1; ty <= t1y + 1; ty++)
        for (let tx = t0x - 1; tx <= t1x + 1; tx++)
          if (Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y) < r + 12) this.blastTile(tx, ty);
    this.blastBlocks(x, y);
  }

  hurt(amount, hazard = false) {
    const p = this.player;
    if (p.inv > 0 || this.run.god || p.down || p.remote) return;
    if (!hazard && Math.random() < this.fx.block) {
      p.inv = 0.5;
      this.popup('Blocked', p.x + 5, p.y - 8, '#6fb6ff');
      this.addXp('defense', 20);
      sfx('select');
      return;
    }
    p.inv = amount < 1 ? 0.45 : 1; // chip hits come quicker (judged before armour, so armour never shortens the breather)
    if (!hazard) {
      this.addXp('defense', 15);
      amount *= this.gear.hurt; // armour
    }
    p.hp -= amount;
    if (p.hp <= 0 && this.lv.defense >= PERK && !this.windUsed) {
      // Defense 20: once per level, a knockout leaves you standing on one heart
      this.windUsed = true;
      p.hp = 1;
      p.inv = 2;
      this.popup('Second wind!', p.x + 5, p.y - 14, '#6fb6ff');
      this.log('Second wind! You stay on your feet with one heart. It works once per level.', '#6fb6ff');
    }
    this.shake = 0.2;
    sfx('hurt');
    p.vy = -160;
    p.vx = -p.face * 120;
    p.climb = false;
    if (p.hp <= 0 && this.coop) this.coop.goDown();
    else if (p.hp <= 0) {
      this.run.lives -= 1;
      this.burst(p.x + 5, p.y + 7, this.animal.look.fur, 20, 140);
      this.state = 'dead';
      this.timer = 0;
      this.log(this.run.lives > 0 ? `You were knocked down. ${livesLeft(this.run.lives)}. Back to your last checkpoint.` : 'You have no lives left.', '#ff6b6b');
    }
    this.changed();
  }

  updateInteractions(dt) {
    const p = this.player;
    if (p.down) { this.nearLock = this.nearTurret = this.nearSneak = this.nearStation = null; this.nearHostage = false; return; }
    for (const k of this.keys)
      if (!k.taken && overlap(p, k)) {
        k.taken = true;
        this.keysHeld.add(k.id);
        this.coop?.emit('key', { id: k.id });
        this.run.score++;
        this.popup('Key found!', k.x + 5, k.y - 6, '#ffd23f');
        if (this.lvl.exitKey && k.id === this.lvl.exitKey.id) this.log('You found the exit key. The exit door won\'t open without it.', '#ffd23f');
        else this.log('You found a gate key. Somewhere an iron gate is waiting for it.', '#ffd23f');
        sfx('rare');
        this.changed();
      }
    const W2 = this.lvl.width;
    for (const g of this.lvl.gateCells) {
      if (!this.keysHeld.has(g.id) || this.openedGates.has(g.id)) continue;
      const gx = g.x * TILE + 8, gy = g.y * TILE + 8;
      if (Math.abs(p.x + 5 - gx) < 20 && Math.abs(p.y + 7 - gy) < 22) {
        this.openedGates.add(g.id);
        this.coop?.emit('gate', { id: g.id });
        this.addXp('engineering', 40);
        for (const c of this.lvl.gateCells)
          if (c.id === g.id) {
            const below = this.grid[(c.y + 1) * W2 + c.x];
            this.setTile(c.x, c.y, below === T.LADDER && c.x % CW === 5 ? T.LADDER : T.AIR);
            this.burst(c.x * TILE + 8, c.y * TILE + 8, '#ffb030', 3, 60);
          }
        this.popup('Gate unlocked', gx, p.y - 8, '#ffd23f');
        this.log('The key turns. The gate grinds open.', '#ffd23f');
        sfx('open');
        this.changed();
      }
    }
    this.nearLock = null;
    for (const c of this.chests)
      if (!c.open && overlap(p, c)) {
        if (c.lock) { // locked: E picks the lock
          this.nearLock = c;
          if (!this.lockHint) { this.lockHint = true; this.log('A locked chest. Press {talk} to work the combination lock.', '#ffd23f'); }
          continue;
        }
        this.openChest(c);
      }
    if (this.nearLock && input.hit('talk') && !this.nearHostage) this.openLock(this.nearLock);
    this.nearStation = this.nearLock ? null : (this.stations || []).find((s) => p.x + p.w > s.x - 4 && p.x < s.x + s.w + 4 && p.y + p.h > s.y && p.y < s.y + s.h + 6) || null;
    if (this.nearStation && input.hit('talk') && !this.nearHostage) this.nearStation.kind === 'cauldron' ? this.brewMenu() : this.benchMenu();
    for (const f of this.flags)
      if (!f.up && overlap(p, f)) {
        f.up = true;
        this.checkpoint = { x: f.x, y: f.y + 20 - PH };
        this.popup('Checkpoint', f.x + 4, f.y - 6, '#9cf0a0');
        this.log('Checkpoint reached. If you are knocked down, you will return here.', '#9cf0a0');
        sfx('pickup');
      }
    const h = this.hostage;
    this.nearHostage = h && h.state === 'caged' && Math.abs(p.x + 5 - (h.x + 12)) < 26 && Math.abs(p.y - h.y - 8) < 24;
    if (this.nearHostage && input.hit('talk')) this.openDialog();
    // next to a turret: E hacks it once your Engineering is high enough (Kris)
    this.nearTurret = null;
    const tur = this.turrets.find((e) => Math.abs(p.x + 5 - (e.x + 7)) < 26 && Math.abs(p.y + p.h / 2 - (e.y + 6)) < 28 && this.los(e, p));
    if (tur) {
      if (this.lv.engineering >= HACK_ENG) {
        this.nearTurret = tur;
        if (input.hit('talk') && !this.nearHostage && !this.nearLock) this.hackTurret(tur);
      } else this.warnOnce('hack', `You could hack this turret with Engineering ${HACK_ENG} (yours is ${this.lv.engineering}).`);
    }
    // Stealth 20: E next to a human who hasn't noticed you takes them out quietly
    this.nearSneak = null;
    if (this.lv.stealth >= PERK && !this.nearHostage && !this.nearLock && !this.nearTurret) {
      const e = this.guards.find((o) => !o.alerted && !o.d.boss && Math.abs(p.x + 5 - (o.x + o.w / 2)) < 26 && Math.abs(p.y + p.h - (o.y + o.h)) < 14 && this.los(o, p));
      if (e) {
        this.nearSneak = e;
        if (input.hit('talk')) {
          this.nearSneak = null;
          p.face = Math.sign(e.x + e.w / 2 - p.x - 5) || p.face;
          this.popup('Takedown!', e.x + e.w / 2, e.y - 20, '#c46bff');
          this.damage(e, e.hp + 1, true);
        }
      }
    }
    // standing in the exit makes it grow; once it's full size you go through
    // (step out and it shrinks back)
    if (this.door?.locked && overlap(p, this.door)) {
      // the exit is locked (Kris): its key opens it, and unlocking it trains Engineering
      const id = this.lvl.exitKey.id;
      if (this.keysHeld.has(id)) {
        this.door.locked = false;
        this.coop?.emit('door', {});
        this.openedGates.add(id);
        this.popup(`Door unlocked! +${EXIT_UNLOCK_XP} XP`, this.door.x + 8, this.door.y - 16, '#9cf0a0');
        this.log(`The key turns and the exit door unlocks. +${EXIT_UNLOCK_XP} Engineering XP.`, '#9cf0a0');
        this.addXp('engineering', EXIT_UNLOCK_XP, true);
        sfx('rare');
        this.changed();
      } else if (!this.lockedHint) {
        this.lockedHint = true;
        this.log('The exit door is locked. Its key is hidden somewhere in a side room (the compass marks it).', '#ff9a9a');
        sfx('hit');
      }
    }
    if (this.door && !this.door.locked) {
      const inDoor = overlap(p, this.door);
      if (inDoor && !this.doorHint) { this.doorHint = true; this.log('Stay in the doorway while it opens...', '#ffd23f'); }
      this.doorT = inDoor ? Math.min(DOOR_TIME, (this.doorT || 0) + dt) : Math.max(0, (this.doorT || 0) - dt * 2);
      if (inDoor && Math.random() < 0.4) this.particles.push({ x: this.door.x + 8 + (Math.random() - 0.5) * 14 * this.doorScale(), y: this.door.y + 32 - Math.random() * 30 * this.doorScale(), vx: 0, vy: -20, t: 0.4, color: '#ffd23f' });
    }
    let through = this.door && this.doorT >= DOOR_TIME;
    if (this.coop) { p.atDoor = !!through; through = false; } // co-op: the level ends when everyone is here
    if (through) this.doorT = 0;
    if (through && this.run.practice) {
      sfx('door');
      this.log('Practice done. Pick your animal and press Enter when you are ready.', '#9cf0a0');
      this.endPractice();
      return;
    }
    if (through && NODES[this.run.inLevel]?.gate && !this.inBoss) {
      // the last level of a phase leads on into the boss room
      sfx('door');
      this.log(`${this.levelLabel} done. Something big waits beyond the door...`, '#ff6b81');
      this.startLevel(this.run.level, this.run.inLevel, true);
      return;
    }
    if (through) this.levelDone();
  }

  // Through the exit: the level is cleared.
  levelDone() {
    this.state = 'clear';
    this.timer = 0;
    this.clearTime = this.levelTime || 0;
    const run = this.run;
    run.time = (run.time || 0) + this.clearTime;
    this.clearBest = null;
    if (run.daily) this.clearBest = record('daily', run.daily, this.clearTime, run.animal);
    else if (!run.dev && !run.coop && NODES[run.inLevel]?.kind === 'dungeon') { run.clears = (run.clears || 0) + 1; this.clearBest = record('levels', `${run.phase}-${run.inLevel}`, this.clearTime, run.animal); }
    sfx('door');
    this.log(`${this.levelLabel} cleared in ${clock(this.clearTime, true)}. Enemies defeated: ${this.kills}. Score: ${this.run.score}.`, '#ffd23f');
  }

  // (co-op calls it with one human or turret at a time, each after the player nearest to it)
  updateEnemies(dt, guards = this.guards, turrets = this.turrets, hacked = this.hacked) {
    const p = this.player, lv = this.run.level, diff = difficultyFor(lv);
    const near = (e) => Math.abs(e.x - p.x) < W && Math.abs(e.y - p.y) < HPX;
    const coop = this.coop; // each player checks who bumps into them themselves
    for (const e of guards) {
      if (!near(e) && !e.d.boss && !e.minion) continue; // far-away humans sleep
      const d = e.d;
      if (e.stun > 0 && (d.truck || d.agile || d.rope || d.king)) {
        // frozen for a moment (on a rope: he just hangs there)
        e.stun -= dt;
        e.flash -= dt;
        e.vx = 0;
        if (d.rope || e.form === 'rope') continue;
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        this.moveBody(e, dt);
        continue;
      }
      if (d.truck) { this.updateWarden(e, dt); continue; }
      if (d.agile) { this.updateCaptain(e, dt); continue; }
      if (d.rope) { this.updateMarshal(e, dt); continue; }
      if (d.king) { this.updateKing(e, dt); continue; }
      if (e.stun > 0) {
        // stunned by a grenade: frozen in place for a moment
        e.stun -= dt;
        e.flash -= dt;
        e.vx = 0;
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        this.moveBody(e, dt);
        continue;
      }
      e.flash -= dt;
      e.aim -= dt;
      e.hop -= dt;
      e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
      const ex = e.x + e.w / 2, ey = e.y + e.h;
      const dx = p.x + 5 - ex, dy = p.y + p.h - ey;
      const facing = Math.sign(dx) === e.dir || Math.abs(dx) < 24;
      const sight = (e.alerted ? 190 : p.sight ?? this.fx.sight * this.items.sight) * d.sight * diff.sight;
      if (this.updateCover(e, dt, dx, dy, sight, diff)) {
        this.moveBody(e, dt);
        continue;
      }
      const sees = d.boss || Math.abs(dx) < sight && Math.abs(dy) < (d.shot === 'bag' || d.shot === 'shell' ? 90 : 48) && (facing || e.alerted) && this.los(e, p);
      if (d.rush || d.flank) {
        // rushers and flankers fight their own way while they can see you, and a moment after
        if (sees) {
          if (!e.alerted) this.popup(d.rush ? 'RAAH!' : '!', ex, e.y - 10, '#ff5a4a');
          e.alerted = true;
          e.hunt = 2.5;
        }
        if (e.hunt > 0) {
          e.hunt -= dt;
          if (d.rush) this.updateRusher(e, dt, dx, dy);
          else this.updateFlanker(e, dt, dx, dy, sees, diff);
          this.moveBody(e, dt);
          if (!coop && overlap(p, e)) {
            if (this.items.thorns && p.inv <= 0) this.damage(e, this.items.thorns, true, 0);
            this.hurt(e.lunge > 0 ? d.dmg : 0.5);
          }
          continue;
        }
      }
      if (sees) {
        if (!e.alerted) this.popup('!', ex, e.y - 10, '#ff5a4a');
        e.alerted = true;
        e.dir = Math.sign(dx) || 1;
        // fast ones keep moving to their favourite range; heavy ones plod closer
        const dist = Math.abs(dx);
        const want = dist > d.range ? 1 : d.role === 'fast' && dist < d.range * 0.55 ? -1 : 0;
        e.vx = d.boss ? Math.sin(this.t * 0.7) * d.speed : want * e.dir * d.chase;
        if (want && e.onGround && e.hitWall) e.vx = 0;
        if (d.nimble && e.onGround && e.hop <= 0 && Math.random() < dt * 1.2) { e.vy = -260; e.hop = 1.2; }
        e.cd -= dt;
        if (e.cd <= 0) {
          this.enemyAttack(e, dx, dy);
          e.shots++;
          if (e.shots < d.burst + (d.boss ? 0 : diff.burst)) e.cd = 0.14;
          else { e.shots = 0; e.cd = (d.cd / diff.fireRate) * rnd(0.85, 1.2); }
          // on later levels, a human who has spotted you may dig in behind a dirt block
          if (!d.boss && !e.minion && e.onGround && (e.blocks ?? diff.blocks) > 0 && Math.random() < diff.cover * 0.5) this.takeCover(e, diff);
        }
      } else {
        e.cd = Math.max(e.cd, 0.4);
        // turn at walls and ledges first, then walk the new way (setting the
        // speed first made them bump the same wall every other frame)
        const ax = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
        if (e.hitWall === e.dir || (e.onGround && !this.footing(ax, e.y + e.h + 2)) || this.solidAt(ax, e.y + e.h / 2)) e.dir *= -1;
        e.vx = e.dir * d.speed;
      }
      // don't walk off ledges while chasing either
      if (e.alerted && e.vx && e.onGround) {
        const ax = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
        if (!this.footing(ax, e.y + e.h + 2)) e.vx = 0;
      }
      this.moveBody(e, dt);
      if (!coop && overlap(p, e)) {
        if (this.items.thorns && p.inv <= 0) this.damage(e, this.items.thorns, true, 0); // Porcupine Quills
        this.hurt(d.role === 'heavy' ? 1 : 0.5);
      }
    }
    for (const e of turrets) {
      if (!near(e)) continue;
      e.flash -= dt;
      const cx = p.x + 5 - (e.x + 7), cy = p.y + 7 - (e.y + 3);
      if (Math.hypot(cx, cy) < 210 && this.los(e, p)) {
        let d = Math.atan2(cy, cx) - e.ang;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        e.ang += d * Math.min(1, dt * 4);
        e.cd -= dt;
        if (e.cd <= 0) {
          e.cd = Math.max(0.8, 2.2 / diff.fireRate);
          this.bullets.push({ x: e.x + 7 + Math.cos(e.ang) * 9, y: e.y + 3 + Math.sin(e.ang) * 9, vx: Math.cos(e.ang) * 120, vy: Math.sin(e.ang) * 120, friendly: false, t: 3 });
          shot('foeRifle');
        }
      }
    }
    // hacked turrets shoot the nearest human (or unhacked turret) they can see
    for (const e of hacked) {
      if (!near(e)) continue;
      let foe = null, best = 210;
      for (const list of [this.guards, this.turrets])
        for (const g of list) {
          const dist = Math.hypot(g.x + g.w / 2 - e.x - 7, g.y + g.h / 2 - e.y - 3);
          if (dist < best && g.act !== 'hidden' && this.los(e, g)) { best = dist; foe = g; }
        }
      e.cd -= dt;
      if (!foe) continue;
      let d = Math.atan2(foe.y + 5 - e.y - 3, foe.x + foe.w / 2 - e.x - 7) - e.ang;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      e.ang += d * Math.min(1, dt * 6);
      if (e.cd > 0 || Math.abs(d) > 0.15) continue;
      e.cd = 0.9;
      const c = Math.cos(e.ang), sn = Math.sin(e.ang);
      // bot: your turret's shot, not yours, so it trains no skills and breaks no secret bricks
      this.bullets.push({ x: e.x + 7 + c * 9, y: e.y + 3 + sn * 9, vx: c * 260, vy: sn * 260, dmg: 1.5 * (1 + 0.1 * (this.run.level - 1)), friendly: true, bot: true, t: 1.2, small: true, hit: new Set(), color: '#9cf0a0' });
      shot('foeRifle');
    }
  }

  // Engineering 20 (Kris): the turret changes sides for the rest of the level.
  hackTurret(e) {
    this.turrets.splice(this.turrets.indexOf(e), 1);
    this.hacked.push(e);
    this.coop?.emit('hack', { n: e.nid });
    this.nearTurret = null;
    e.cd = 0.5;
    e.flash = 0;
    this.burst(e.x + 7, e.y + 4, '#5aff7a', 10, 70);
    this.popup('Hacked!', e.x + 7, e.y - 10, '#9cf0a0');
    this.log('You rewire the turret. It fights for you now.', '#9cf0a0');
    this.addXp('engineering', HACK_XP);
    sfx('open');
  }

  // The Bruiser: sprints straight at you, hops what's in the way, winds up for
  // a moment and lunges. He's winded right after, and that's your chance.
  updateRusher(e, dt, dx, dy) {
    const d = e.d;
    if (e.lunge > 0) {
      e.lunge -= dt;
      e.vx = e.dir * d.lungeSpeed;
      if (e.lunge <= 0 || e.hitWall) { e.lunge = 0; e.rest = 1; }
      return;
    }
    if (e.wind > 0) {
      e.wind -= dt;
      e.vx = 0;
      if (e.wind <= 0) { e.lunge = 0.34; e.vy = -140; e.aim = 0.34; sfx('toss'); }
      return;
    }
    e.rest = (e.rest || 0) - dt;
    if (e.rest > 0) { e.vx = 0; return; }
    e.dir = Math.sign(dx) || e.dir;
    e.vx = Math.abs(dx) > 10 ? e.dir * d.chase : 0;
    if (!e.onGround) return;
    if (Math.abs(dx) < 62 && Math.abs(dy) < 26) { e.wind = 0.38; e.vx = 0; this.popup('!', e.x + e.w / 2, e.y - 12, '#ff6b81'); return; }
    if (e.hitWall && e.hop <= 0) { e.vy = -330; e.hop = 0.7; }
    // drops off a ledge only when you're below
    else if (dy < 24 && !this.footing(e.dir > 0 ? e.x + e.w + 1 : e.x - 1, e.y + e.h + 2)) e.vx = 0;
  }

  // The Skirmisher: when you face her she leaps over you to get behind, then shoots.
  updateFlanker(e, dt, dx, dy, sees, diff) {
    const d = e.d, p = this.player;
    e.flip = (e.flip ?? 0.5) - dt;
    if (!e.onGround) return; // mid-leap: keep flying
    e.dir = Math.sign(dx) || e.dir;
    const dist = Math.abs(dx), behind = Math.sign(-dx || 1) === -p.face;
    if (!behind && e.flip <= 0 && Math.abs(dy) < 50) {
      if (dist < 100) {
        e.vy = -350;
        e.vx = Math.max(-280, Math.min(280, (dx + e.dir * 62) / (700 / GRAV)));
        e.flip = 2.4;
        e.cd = Math.max(e.cd, 0.75);
        return;
      }
      e.vx = e.dir * d.chase; // closing in for the leap
    } else {
      e.vx = dist > d.range ? e.dir * d.chase : dist < 45 ? -e.dir * d.chase * 0.7 : 0;
      e.cd -= dt;
      if (sees && e.cd <= 0) {
        this.enemyAttack(e, dx, dy);
        e.shots++;
        if (e.shots < d.burst + diff.burst) e.cd = 0.14;
        else { e.shots = 0; e.cd = (d.cd / diff.fireRate) * rnd(0.85, 1.2); }
      }
    }
    if (e.vx && !this.footing(e.vx > 0 ? e.x + e.w + 1 : e.x - 1, e.y + e.h + 2)) e.vx = 0;
  }

  // The Market Warden (phase 2 boss, Kris). Phase 1: on his truck he idles
  // along shooting at you, revs (a clear warning), then rams across the room
  // until he hits a wall. At half health the truck is wrecked: on foot he
  // walks you down with a shotgun that hits hard up close and barely reaches
  // far, and calls in help now and then.
  updateWarden(e, dt) {
    const p = this.player, f = e.d.fight;
    e.flash -= dt; e.aim -= dt;
    e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
    const ex = e.x + e.w / 2, dx = p.x + 5 - ex, dy = p.y + p.h - (e.y + e.h);
    if (e.mode === 'truck' && !e.d.king && e.hp <= e.maxHp / 2) {
      // the truck is wrecked: he climbs out
      const foot = e.y + e.h;
      this.burst(ex, e.y + 10, '#8a8f99', 30, 160);
      this.burst(ex, e.y + 10, '#ff8a2a', 18, 120);
      this.shake = 0.5;
      sfx('hit');
      Object.assign(e, { mode: 'foot', w: e.d.w, h: e.d.h, x: ex - e.d.w / 2, y: foot - e.d.h, vx: 0, vy: -200, cd: 1.4, act: 'walk', actT: 0, helpT: 5 });
      this.popup('The truck is wrecked!', ex, e.y - 14, '#ffd23f');
      this.log(`${e.d.name}'s truck is wrecked! He jumps out with his shotgun.`, '#ff6b81');
    }
    e.actT -= dt;
    if (e.mode === 'truck') {
      if (e.act === 'drive') {
        // roll slowly toward you and shoot short bursts
        e.dir = Math.sign(dx) || e.dir;
        e.vx = Math.abs(dx) > 70 ? e.dir * TRUCK.drive : 0;
        e.cd -= dt;
        if (e.cd <= 0) {
          const gx = ex, gy = e.y + 2, a = Math.atan2(p.y + 7 - gy, p.x + 5 - gx);
          for (let i = -1; i <= 1; i++) this.bullets.push({ x: gx, y: gy, vx: Math.cos(a + i * 0.12) * 180, vy: Math.sin(a + i * 0.12) * 180, friendly: false, t: 2.2, dmg: 0.5 });
          e.aim = 0.25;
          shot('foeRifle');
          e.cd = 1.3;
        }
        if (e.actT <= 0) { e.act = 'rev'; e.actT = TRUCK.rev; e.vx = 0; e.dir = Math.sign(dx) || e.dir; this.popup('VROOM!', ex, e.y - 12, '#ff6b81'); sfx('rev'); }
      } else if (e.act === 'rev') {
        // the warning: the truck shakes and smokes before it charges
        e.vx = 0;
        if (Math.random() < 0.5) this.particles.push({ x: e.dir > 0 ? e.x - 2 : e.x + e.w + 2, y: e.y + e.h - 6, vx: -e.dir * 40, vy: -20, t: 0.4, color: '#8a8f99' });
        if (e.actT <= 0) { e.act = 'ram'; e.actT = 3; }
      } else if (e.act === 'ram') {
        e.vx = e.dir * TRUCK.ram;
        if (Math.random() < 0.6) this.particles.push({ x: e.dir > 0 ? e.x : e.x + e.w, y: e.y + e.h - 2, vx: -e.dir * 60, vy: -30, t: 0.3, color: this.theme.dirt });
        if (e.hitWall || e.actT <= 0) {
          this.shake = 0.3;
          sfx('hit');
          this.burst(e.dir > 0 ? e.x + e.w : e.x, e.y + e.h / 2, '#c9ced8', 10, 90);
          e.act = 'drive'; e.actT = 2.2 + Math.random() * 1.2; e.vx = 0; e.cd = 0.8;
        }
      }
      this.moveBody(e, dt);
      if (!this.coop) this.bossTouch(e);
      return;
    }
    // on foot: walk you down, shotgun blast when you're close
    e.dir = Math.sign(dx) || e.dir;
    const dist = Math.hypot(dx, dy);
    e.chargeT = (e.chargeT ?? 3) - dt;
    if (e.charging > 0) {
      // a short shoulder-charge to close the gap
      e.charging -= dt;
      e.vx = e.dir * WARDEN_FOOT.charge;
    } else e.vx = Math.abs(dx) > 36 ? e.dir * WARDEN_FOOT.walk : 0;
    if (e.chargeT <= 0 && Math.abs(dx) > 90 && e.onGround) { e.charging = 0.4; e.chargeT = 3 + Math.random() * 2; this.popup('!', ex, e.y - 12, '#ff6b81'); }
    e.cd -= dt;
    if (e.cd <= 0 && dist < WARDEN_FOOT.reach) {
      const gx = ex + e.dir * 12, gy = e.y + 12, a = Math.atan2(p.y + 7 - gy, p.x + 5 - gx);
      // one blast hurts once (you blink after a hit), so the damage depends on the range
      const dmg = WARDEN_FOOT.dmg[dist < 55 ? 0 : dist < 100 ? 1 : 2];
      for (let i = 0; i < 7; i++) {
        const sa = a + (i - 3) * 0.09 + rnd(-0.03, 0.03), sp = rnd(240, 280);
        this.bullets.push({ x: gx, y: gy, vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp, friendly: false, t: WARDEN_FOOT.pelletLife, dmg, small: true });
      }
      this.burst(gx, gy, '#ffd23f', 5, 60);
      e.aim = 0.3;
      this.shake = 0.12;
      shot('foeShotgun');
      e.shots = (e.shots || 0) + 1;
      e.cd = WARDEN_FOOT.cd[e.shots % 2 ? 0 : 1]; // two blasts, then a pump-and-reload pause
    } else if (e.cd <= 0) e.cd = 0.2;
    e.helpT -= dt;
    if (e.helpT <= 0) {
      e.helpT = 9 + Math.random() * 3;
      const minions = this.guards.filter((m) => m.minion).length;
      for (let i = 0; i < 2 && minions + i < 3; i++) {
        const type = f.minions[i], d = ENEMIES[type], hp = d.hp * (1 + 0.15 * (this.run.level - 1));
        const mx = Math.max(TILE * 2, Math.min(this.worldW - TILE * 3, ex + (i ? 90 : -90)));
        this.guards.push({ type, d, minion: true, x: mx, y: e.y - 10, w: d.w, h: d.h, vx: 0, vy: 0, dir: -1, hp, maxHp: hp, cd: 1.2, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true });
      }
      this.popup('Help!', ex, e.y - 14, '#ff6b81');
    }
    this.moveBody(e, dt);
    if (!this.coop) this.bossTouch(e);
  }

  // Bumping into a boss (in co-op each player checks this for themselves).
  bossTouch(e) {
    const p = this.player;
    if (!overlap(p, e)) return;
    if (e.mode !== 'truck') return this.hurt(e.charging > 0 ? 1.5 : 1);
    const ramming = e.act === 'ram', fresh = p.inv <= 0 && !this.run.god;
    this.hurt(ramming ? TRUCK.ramDmg : 0.5);
    if (ramming && fresh) { p.vx = e.dir * 260; p.vy = -220; } // thrown along by the bumper
  }

  // The Captain of the Guard (phase 3 boss, Kris: highly agile and quick,
  // keeps the riot shield). He sprints to shotgun range with the shield up,
  // hops over shots coming at him, and every few seconds leaps over you to
  // land behind you. While leaping or dashing the shield is down (e.open):
  // that's your opening. One helper now and then, max 2.
  updateCaptain(e, dt) {
    const p = this.player, C = CAPTAIN;
    e.flash -= dt; e.aim -= dt;
    e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
    const ex = e.x + e.w / 2, dx = p.x + 5 - ex, dy = p.y + p.h - (e.y + e.h);
    e.actT = (e.actT ?? 2) - dt;
    e.dodgeCd = (e.dodgeCd ?? 0) - dt;
    e.helpT = (e.helpT ?? 12) - dt;
    if (e.act === 'leap') {
      // in the air: keep flying, shield down; turn to face you on landing
      if (e.onGround && e.vy >= 0 && e.airT > 0.15) { e.act = 'run'; e.open = false; e.dir = Math.sign(dx) || e.dir; e.cd = Math.min(e.cd, 0.35); this.burst(ex, e.y + e.h, this.theme.dirt, 6, 60); }
      e.airT += dt;
    } else if (e.act === 'dash') {
      e.dashT -= dt;
      e.vx = e.dashDir * C.dash;
      if (Math.random() < 0.5) this.particles.push({ x: ex - e.dashDir * 8, y: e.y + e.h - 4, vx: -e.dashDir * 30, vy: -10, t: 0.25, color: '#b8d0e8' });
      if (e.dashT <= 0 || e.hitWall) { e.act = 'run'; e.open = false; e.dir = Math.sign(dx) || e.dir; }
    } else {
      // planted: face you, shield up, sprint to about 4-6 tiles away
      e.act = 'run';
      e.open = false;
      e.dir = Math.sign(dx) || e.dir;
      e.drop = dy > 30; // you're well below: drop through the ledge
      const want = 70 + 30 * Math.sin(this.t * 1.3), gap = Math.abs(dx) - want;
      e.vx = Math.abs(gap) > 10 ? Math.sign(gap) * e.dir * C.run : 0;
      // hop over your shots
      if (e.onGround && e.dodgeCd <= 0) {
        const incoming = this.bullets.some((b) => b.friendly && Math.sign(b.vx) === -Math.sign(b.x - ex) && Math.abs(b.x - ex) < 70 && b.y > e.y - 6 && b.y < e.y + e.h);
        if (incoming) {
          e.dodgeCd = 1.1;
          if (Math.random() < C.dodge) {
            if (Math.random() < 0.5) { e.vy = -280; e.act = 'leap'; e.airT = 0; e.open = true; e.vx = e.dir * 60; }
            else { e.act = 'dash'; e.dashT = 0.3; e.dashDir = Math.random() < 0.5 ? 1 : -1; e.open = true; }
          }
        }
      }
      // leap over you to land behind (or up onto your ledge)
      if (e.act === 'run' && e.onGround && e.actT <= 0) {
        const air = (2 * C.leap) / GRAV, tx = p.x + 5 + Math.sign(dx || 1) * 50;
        e.vy = -C.leap - (dy < -20 ? 60 : 0);
        e.vx = Math.max(-260, Math.min(260, (tx - ex) / air));
        e.act = 'leap'; e.airT = 0; e.open = true;
        e.actT = 2.2 + Math.random() * 1.6;
        this.popup('Hup!', ex, e.y - 12, '#7fd8ff');
      }
    }
    // shotgun: hard up close, a fan of quick shots from range; fires mid-leap too
    e.cd -= dt;
    if (e.cd <= 0) {
      const dist = Math.hypot(dx, dy), gx = ex + e.dir * 10, gy = e.y + 12, a = Math.atan2(p.y + 7 - gy, p.x + 5 - gx);
      if (dist < 120) {
        for (let i = 0; i < 6; i++) { const sa = a + (i - 2.5) * 0.1, sp = rnd(230, 270); this.bullets.push({ x: gx, y: gy, vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp, friendly: false, t: 0.45, dmg: dist < 60 ? 1.5 : 1, small: true }); }
        shot('foeShotgun');
        e.cd = 1.0;
      } else {
        for (let i = -1; i <= 1; i++) this.bullets.push({ x: gx, y: gy, vx: Math.cos(a + i * 0.1) * 200, vy: Math.sin(a + i * 0.1) * 200, friendly: false, t: 2, dmg: 0.5 });
        shot('foeRifle');
        e.cd = 0.9;
      }
      e.aim = 0.25;
    }
    // help: rarer than the other bosses (Kris), one at a time
    if (e.helpT <= 0) {
      e.helpT = C.helpEvery[0] + Math.random() * (C.helpEvery[1] - C.helpEvery[0]);
      if (this.guards.filter((m) => m.minion).length < C.helpMax) {
        e.helpN = (e.helpN || 0) + 1;
        const type = e.d.fight.minions[e.helpN % 2], d = ENEMIES[type], hp = d.hp * (1 + 0.15 * (this.run.level - 1));
        const mx = Math.max(TILE * 2, Math.min(this.worldW - TILE * 3, ex - e.dir * 100));
        this.guards.push({ type, d, minion: true, x: mx, y: e.y - 10, w: d.w, h: d.h, vx: 0, vy: 0, dir: -1, hp, maxHp: hp, cd: 1.2, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true });
        this.popup('Guards!', ex, e.y - 14, '#ff6b81');
      }
    }
    this.moveBody(e, dt);
    if (!this.coop) this.bossTouch(e);
  }

  // The Lord Marshal (phase 4 boss, Kris). Hidden above the ceiling between
  // attacks (out of reach). Rope drop: slides down 5-6 tiles above you, sprays
  // SMG or assault-rifle bursts or lobs a grenade, climbs back up. After each
  // retreat there's a 1-in-3 chance of a sneak attack instead: he steps in at
  // the left or right edge of the screen, aims (red laser), fires one fast
  // sniper round for 1.5 hearts and leaves. Hits on him then count double.
  updateMarshal(e, dt) {
    const p = this.player, M = MARSHAL;
    const hide = (ticks) => Object.assign(e, { act: 'hidden', actT: ticks * TICK, x: Math.max(TILE, Math.min(this.worldW - TILE - e.w, p.x)), y: -400, vx: 0, vy: 0, aim: 0, laser: null });
    if (!e.act) { hide(2); e.next = 'rope'; }
    e.flash -= dt; e.aim -= dt;
    e.actT -= dt;
    const ex = e.x + e.w / 2, gx = ex + e.dir * 12, gy = e.y + 14;
    const aimAt = (spread = 0) => Math.atan2(p.y + 8 - gy, p.x + 5 - gx) + spread;
    const shoot = (a, speed, dmg, t = 2) => this.bullets.push({ x: gx, y: gy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, friendly: false, t, dmg });
    if (e.act === 'hidden') {
      if (e.actT > 0) return;
      if (e.next === 'sneak') {
        // in from the left or right edge of what you can see, on your level
        // (co-op: what the player he is after can see)
        const cam = p.remote ? Math.max(0, Math.min(this.worldW - W, p.x + 5 - W / 2)) : this.camX;
        const lo = TILE, hi = this.worldW - TILE - e.w, edge = (l) => Math.max(lo, Math.min(hi, l ? cam + 6 : cam + W - 6 - e.w));
        // stand on the ground at x, at about your level; is there a clear shot from there?
        const spot = (x, l) => {
          const tx = Math.floor((x + e.w / 2) / TILE);
          let ty = Math.floor((p.y + p.h - 1) / TILE);
          while (this.solid(tx, ty) && ty > 1) ty--;
          while (!this.solid(tx, ty + 1) && ty < this.lvl.height - 2) ty++;
          const y = (ty + 1) * TILE - e.h, sx = x + e.w / 2 + (l ? 12 : -12), sy = y + 14, px = p.x + 5, py = p.y + 8;
          let clear = true;
          for (let i = 1; i < 24 && clear; i++) if (this.solidAt(sx + ((px - sx) * i) / 24, sy + ((py - sy) * i) / 24)) clear = false;
          return { x, y, clear, l };
        };
        let left = Math.random() < 0.5;
        if (Math.abs(edge(left) + e.w / 2 - (p.x + 5)) < 90) left = !left; // you're hugging that wall: come from the other side
        let at = spot(edge(left), left);
        if (!at.clear) { const o = spot(edge(!left), !left); if (o.clear && Math.abs(o.x + e.w / 2 - (p.x + 5)) >= 90) at = o; }
        // still blocked (the dais in the way): step in from that edge until he can see you
        for (let k = 1; !at.clear && k < 20; k++) {
          const x = at.l ? edge(true) + k * TILE : edge(false) - k * TILE;
          if (Math.abs(x + e.w / 2 - (p.x + 5)) < 60) break;
          const s2 = spot(x, at.l);
          if (s2.clear) at = s2;
        }
        const x = at.x;
        left = at.l;
        Object.assign(e, { act: 'sneak', actT: M.sneak * TICK, x, y: at.y, fired: false, dir: left ? 1 : -1, burst: null });
        this.popup('!', x + e.w / 2, e.y - 12, '#ff6b81');
        return;
      }
      // rope: right above you (give or take a couple of tiles), 5-6 tiles down
      const n = M.drop[0] + Math.floor(Math.random() * (M.drop[1] - M.drop[0] + 1));
      const x = Math.max(TILE * 2, Math.min(this.worldW - TILE * 2 - e.w, p.x + 5 - e.w / 2 + rnd(-40, 40)));
      Object.assign(e, { act: 'down', actT: M.down * TICK, x, y: TILE - e.h, hangY: (1 + n) * TILE - e.h, ropeTop: TILE, attack: Math.random() < 0.35 ? 'grenade' : Math.random() < 0.5 ? 'smg' : 'rifle', shots: 0, cd: 0.35 });
      return;
    }
    e.dir = Math.sign(p.x + 5 - ex) || e.dir;
    if (e.act === 'down') {
      e.y = e.hangY - (e.hangY - (TILE - e.h)) * Math.max(0, e.actT / (M.down * TICK));
      if (e.actT <= 0) { e.act = 'hang'; e.actT = M.hang * TICK; e.y = e.hangY; }
    } else if (e.act === 'hang') {
      e.y = e.hangY + Math.sin(this.t * 3) * 1.5; // swaying on the rope
      const b = e.burst;
      if (b && b.n > 0 && (b.t -= dt) <= 0) { shoot(aimAt(rnd(-b.spread, b.spread)), b.speed, 0.5); shot(b.n > 0 && b.speed > 250 ? 'foeRifle' : 'foePistol'); b.n--; b.t = b.gap; }
      e.cd -= dt;
      if (e.cd <= 0 && e.actT > 0.3) {
        if (e.attack === 'grenade' && !e.shots) {
          // lob a random grenade at you
          const types = ['frag', 'stun', 'gas'], type = types[Math.floor(Math.random() * 3)];
          const dx = p.x + 5 - ex, dy = p.y - e.y, t = 1.0;
          this.grenades.push({ type, enemy: true, x: gx, y: gy, vx: dx / t, vy: dy / t - 300 * t, fuse: 1.6, spin: 0 });
          this.popup(UTILITY[type].name + '!', ex, e.y - 12, '#ff6b81');
          sfx('toss');
          e.cd = 1.1;
        } else if (e.attack === 'smg' || e.attack === 'grenade') {
          // SMG: a fast spray of 6
          e.burst = { n: 6, gap: 0.07, spread: 0.12, speed: 230, t: 0 };
          e.cd = 0.9;
        } else {
          // assault rifle: tight 3-round bursts, quicker bullets
          e.burst = { n: 3, gap: 0.11, spread: 0.05, speed: 300, t: 0 };
          e.cd = 0.7;
        }
        e.shots++;
        e.aim = 0.3;
      }
      if (e.actT <= 0) { e.act = 'up'; e.actT = M.up * TICK; }
    } else if (e.act === 'up') {
      e.y = (TILE - e.h) + (e.hangY - (TILE - e.h)) * Math.max(0, e.actT / (M.up * TICK));
      if (e.actT <= 0) { e.next = Math.random() < M.sneakChance ? 'sneak' : 'rope'; hide(rnd(M.gap[0], M.gap[1])); }
    } else if (e.act === 'sneak') {
      // laser sight, then one fast round; locks aim just before firing so you can dodge
      const T0 = M.sneak * TICK, el = T0 - e.actT;
      if (el > 0.25 && !e.fired) {
        if (el < 0.95) e.laser = aimAt(); // tracking, then holds still for a moment before the shot
        if (el >= 1.3) { shoot(e.laser, M.sniperSpeed, M.sniperDmg, 1.2); e.fired = true; e.aim = 0.4; e.laser = null; shot('foeRifle'); this.shake = 0.15; }
      }
      if (e.actT <= 0) { e.next = 'rope'; hide(rnd(M.gap[0], M.gap[1])); }
    }
    if (!this.coop) this.bossTouch(e);
  }

  // The Human King (the last boss, Kris: elements of the other bosses).
  // 1: on a war throne on wheels: shoots, lobs shells like the Groundskeeper
  //    and rams like the Warden's truck.
  // 2: on foot behind a gold shield, with the Captain's sprints, dodges and leaps.
  // 3: the Marshal's rope ambushes and sniper sneaks; every couple of those he
  //    drops in and fights on the floor with the Warden's shotgun and charge.
  // He calls in two guards each time he changes style, and only then.
  updateKing(e, dt) {
    const K = KING, left = e.hp / e.maxHp, p = this.player, ex = e.x + e.w / 2;
    if (!e.stage) Object.assign(e, { stage: 1, helpT: Infinity, lobT: 2.5 });
    if (e.stage === 1 && left <= K.at[0]) {
      const foot = e.y + e.h;
      this.burst(ex, e.y + 10, '#ffd23f', 30, 160);
      this.burst(ex, e.y + 10, '#7a1a2a', 18, 120);
      this.shake = 0.5;
      sfx('hit');
      Object.assign(e, { stage: 2, mode: 'foot', w: e.d.w, h: e.d.h, x: Math.max(TILE, Math.min(this.worldW - TILE - e.d.w, ex - e.d.w / 2)), y: foot - e.d.h, vx: 0, vy: -200, act: 'run', actT: 2.5, cd: 1.3, dodgeCd: 0, shield: K.shield, open: false });
      this.kingHelp(e);
      this.popup('The throne is wrecked!', ex, e.y - 14, '#ffd23f');
      this.log('The war throne falls apart. The King raises a gold shield: hit him from behind, or while he leaps.', '#ff6b81');
    } else if (e.stage === 2 && left <= K.at[1] && e.onGround) {
      this.burst(ex, e.y + 12, '#ffd23f', 20, 130);
      this.shake = 0.3;
      sfx('hit');
      Object.assign(e, { stage: 3, shield: 0, open: false, laser: null });
      this.kingHelp(e);
      this.popup('The shield breaks!', ex, e.y - 14, '#ffd23f');
      this.log('The shield shatters. The King grabs a rope: watch the ceiling!', '#ff6b81');
      this.kingClimb(e);
    }
    if (e.stage === 1) {
      e.lobT -= dt;
      if (e.lobT <= 0 && e.act === 'drive') {
        e.lobT = rnd(K.lobEvery[0], K.lobEvery[1]);
        const dx = p.x + 5 - ex, dy = p.y + p.h - (e.y + e.h);
        for (let i = 0; i < K.lobs; i++) {
          const t = 1.1, g = 600, tx = dx + (i - (K.lobs - 1) / 2) * 44;
          this.bullets.push({ x: ex, y: e.y - 6, vx: tx / t, vy: Math.max(-460, (dy - 8) / t - 0.5 * g * t), grav: g, friendly: false, t: 3, dmg: 1, kind: 'shell', blast: 22 });
        }
        e.aim = 0.3;
        sfx('foeLauncher');
      }
      return this.updateWarden(e, dt);
    }
    if (e.stage === 2) return this.updateCaptain(e, dt);
    if (e.form === 'foot') {
      e.footT -= dt;
      this.updateWarden(e, dt);
      if (e.footT <= 0 && e.onGround) this.kingClimb(e);
      return;
    }
    if (e.act === 'hidden' && e.ropes >= K.ropes && e.actT <= dt) {
      // drops in to settle it on the floor, a fair way from you
      const side = p.x + 5 > this.worldW / 2 ? -1 : 1;
      Object.assign(e, { form: 'foot', act: 'walk', footT: K.foot, x: Math.max(TILE, Math.min(this.worldW - TILE - e.w, p.x + side * 120)), y: TILE, vx: 0, vy: 0, cd: 1, chargeT: 2.5, charging: 0, laser: null, burst: null });
      this.popup('Face me!', e.x + e.w / 2, e.y + 20, '#ff6b81');
      return;
    }
    const was = e.act;
    this.updateMarshal(e, dt);
    if (e.act === 'hidden' && was !== 'hidden') e.ropes++; // (the climb out of a floor fight brings it to 0)
  }

  // Up the rope from wherever he stands, then a fresh round of ambushes.
  kingClimb(e) {
    Object.assign(e, { form: 'rope', act: 'up', actT: MARSHAL.up * TICK, hangY: e.y, ropes: -1, vx: 0, vy: 0, charging: 0, burst: null, laser: null });
  }

  kingHelp(e) {
    const ex = e.x + e.w / 2, lv = this.run.level;
    e.d.fight.minions.forEach((type, i) => {
      if (this.guards.filter((m) => m.minion).length >= 2) return;
      const d = ENEMIES[type], hp = d.hp * (1 + 0.15 * (lv - 1));
      const mx = Math.max(TILE * 2, Math.min(this.worldW - TILE * 3, ex + (i ? 90 : -90)));
      this.guards.push({ type, d, minion: true, x: mx, y: e.y - 10, w: d.w, h: d.h, vx: 0, vy: 0, dir: -1, hp, maxHp: hp, cd: 1.5, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true });
    });
  }

  // Drop a dirt block on the floor tile in front (toward the player) to hide behind.
  takeCover(e, diff) {
    // the first whole tile past the human's edge, so the block never overlaps them
    const tx = e.dir > 0 ? Math.floor((e.x + e.w - 1) / TILE) + 1 : Math.floor(e.x / TILE) - 1, ty = Math.floor((e.y + e.h - 1) / TILE);
    const below = this.tile(tx, ty + 1);
    if (this.tile(tx, ty) !== T.AIR || !(isSolid(below) || below === T.PLAT)) return false;
    const box = { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
    if (overlap(box, this.player) || this.coop?.inBox(box) || this.guards.some((o) => o !== e && overlap(box, o))) return false;
    this.setTile(tx, ty, T.DIRT);
    this.placed.set(ty * this.lvl.width + tx, 10);
    this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.dirt, 6, 40);
    e.blocks = (e.blocks ?? diff.blocks) - 1;
    e.cover = { tx, ty, side: e.dir };
    e.coverT = 0.5;
    e.peeking = false;
    this.popup('Cover!', e.x + e.w / 2, e.y - 10, '#e0c090');
    return true;
  }

  // Fighting from cover: duck behind the block, pop up to shoot, duck again.
  // Returns false once the cover is gone or useless (you got round it).
  updateCover(e, dt, dx, dy, sight, diff) {
    const c = e.cover;
    if (!c) return false;
    const intact = this.tile(c.tx, c.ty) === T.DIRT;
    if (!intact || Math.sign(dx) !== c.side || Math.abs(dx) > sight * 1.6 || Math.abs(dy) > 80) {
      e.cover = null;
      this.setDuck(e, false);
      return false;
    }
    e.vx = 0;
    e.dir = c.side;
    e.coverT -= dt;
    if (e.coverT <= 0) {
      e.peeking = !e.peeking;
      e.coverT = e.peeking ? 0.75 : diff.peek * rnd(0.8, 1.2);
      if (e.peeking) e.cd = Math.min(e.cd, 0.2);
    }
    this.setDuck(e, !e.peeking);
    if (e.peeking) {
      e.cd -= dt;
      if (e.cd <= 0) {
        this.enemyAttack(e, dx, dy);
        e.shots++;
        if (e.shots < e.d.burst + diff.burst) e.cd = 0.14;
        else { e.shots = 0; e.cd = (e.d.cd / diff.fireRate) * rnd(0.85, 1.2); }
      }
    }
    return true;
  }

  // Ducked humans are short enough to hide fully behind one block.
  setDuck(e, on) {
    const h = on ? Math.min(e.d.h, 13) : e.d.h;
    if (e.h === h) return;
    if (!on && this.solidAt(e.x + 1, e.y + e.h - h) ) return; // no room to stand
    e.y += e.h - h;
    e.h = h;
    e.duck = on;
  }

  // A human's attack: aimed bullets, a shotgun spread, or something lobbed.
  enemyAttack(e, dx, dy) {
    const d = e.d, ex = e.x + e.w / 2;
    // from behind cover, shoot over the top of the block
    const gy = e.cover ? Math.min(e.y + (e.h > 16 ? 8 : 4), e.cover.ty * TILE - 3) : e.y + (e.h > 16 ? 8 : 4);
    e.aim = 0.25;
    if (d.boss) return this.bossAttack(e, dx, dy);
    if (d.shot === 'bag' || d.shot === 'shell') {
      const t = d.shot === 'shell' ? 1.0 : 0.8, g = 600;
      const vx = Math.max(-220, Math.min(220, dx / t));
      const vy = Math.max(-420, (dy - 8) / t - 0.5 * g * t);
      this.bullets.push({ x: ex, y: e.y - 2, vx, vy, grav: g, friendly: false, t: 3, dmg: d.dmg, kind: d.shot, blast: d.shot === 'shell' ? 26 : 14 });
      sfx(d.shot === 'shell' ? 'foeLauncher' : 'toss');
      return;
    }
    const p = this.player, ty = p.y + p.h / 2 - gy;
    const ang = Math.atan2(Math.max(-40, Math.min(40, ty)), Math.max(20, Math.abs(dx)));
    const miss = 0.1 * (1 - difficultyFor(this.run.level).accuracy);
    const spread = d.shot === 'pellets' ? [-0.18, 0, 0.18] : [rnd(-miss, miss)];
    for (const s of spread) {
      const a = ang + s;
      this.bullets.push({ x: ex + e.dir * 11, y: gy, vx: e.dir * Math.cos(a) * d.shotSpeed, vy: Math.sin(a) * d.shotSpeed, friendly: false, t: d.shot === 'pellets' ? 0.7 : 2.2, dmg: d.dmg, small: d.shot === 'pellets' });
    }
    shot(d.shot === 'pellets' ? 'foeShotgun' : d.look.gun === 'pistol' ? 'foePistol' : 'foeRifle');
  }

  // A boss cycles: a fan of bullets, a lobbed volley, another fan, then calls
  // in help. Below half health it attacks faster with wider fans. Each phase's
  // boss has its own numbers (fight in enemies.js).
  bossAttack(e, dx, dy) {
    const p = this.player, angry = e.hp < e.maxHp / 2, f = e.d.fight;
    const gx = e.x + e.w / 2 + e.dir * 14, gy = e.y + 10;
    e.pattern = (e.pattern + 1) % 4;
    if (e.pattern === 1 || e.pattern === 3) {
      const n = f.fan[angry ? 1 : 0], base = Math.atan2(p.y + 7 - gy, p.x + 5 - gx);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.13;
        this.bullets.push({ x: gx, y: gy, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, friendly: false, t: 2.5, dmg: 0.5 });
      }
      shot('foeRifle');
    } else if (e.pattern === 2) {
      const n = f.lobs[angry ? 1 : 0], shell = f.lob === 'shell';
      for (let i = 0; i < n; i++) {
        const t = 1.1, g = 600, tx = dx + (i - (n - 1) / 2) * 40;
        this.bullets.push({ x: e.x + e.w / 2, y: e.y, vx: tx / t, vy: Math.max(-460, (dy - 8) / t - 0.5 * g * t), grav: g, friendly: false, t: 3, dmg: shell ? 1.5 : 1, kind: f.lob, blast: shell ? 24 : 16 });
      }
      sfx(shell ? 'foeLauncher' : 'toss');
    } else {
      const minions = this.guards.filter((m) => m.minion).length;
      for (let i = 0; i < 2 && minions + i < 4; i++) {
        const type = f.minions[i], d = ENEMIES[type], hp = d.hp * (1 + 0.15 * (this.run.level - 1));
        this.guards.push({ type, d, minion: true, x: e.x - 30 - i * 60, y: e.y - 20, w: d.w, h: d.h, vx: 0, vy: 0, dir: -1, hp, maxHp: hp, cd: 1, flash: 0, aim: 0, shots: 0, hop: 0, alerted: true });
      }
      this.popup('Help!', e.x + e.w / 2, e.y - 14, '#ff6b81');
      this.log(`${e.d.name} calls for help!`, '#ff6b81');
    }
    e.cd = f.cd[angry ? 1 : 0];
  }

  // air: the shot was fired while jumping or falling, which doubles the kill's score.
  damage(e, dmg, isGuard, from = 0, air = false, bot = false) {
    if (e.hp <= 0) return;
    if (e.mode === 'truck') dmg *= TRUCK.armor; // the Warden's truck soaks some of every hit
    if (e.act === 'sneak') dmg *= MARSHAL.sneakTaken; // caught the Marshal sneaking in: double damage (Kris)
    // riot shields soak most of a shot from the front (not while the Captain is leaping or dashing)
    const shield = isGuard && (e.shield ?? e.d.shield);
    if (shield && from && from === -e.dir && e.alerted && !e.open) {
      dmg *= shield;
      this.burst(e.x + (e.dir > 0 ? e.w : 0), e.y + 8, '#b8d0e8', 3, 40);
    }
    if (isGuard && !e.alerted && !bot) {
      dmg *= this.fx.sneak;
      this.addXp('stealth', 8);
      this.popup('Sneak attack', e.x + 5, e.y - 10, '#c46bff');
    }
    if (isGuard) e.alerted = true;
    if (!bot) this.addXp('attack', Math.min(dmg, e.hp) * ATTACK_PER_DMG);
    e.flash = 0.08;
    sfx('hit');
    if (this.coop && !this.coop.host) return this.coop.hit(e, dmg, air); // the host keeps everyone's health
    e.hp -= dmg;
    if (e.hp > 0) return;
    this.coop?.fell(e, this.coop.me, air);
    this.die(e, isGuard, air, !bot);
  }

  // mine: you did it (and not your turret)
  die(e, isGuard, air, mine) {
    const list = isGuard ? this.guards : this.turrets;
    list.splice(list.indexOf(e), 1);
    this.burst(e.x + e.w / 2, e.y + e.h / 2, isGuard ? e.d.look.shirt : '#ffb030', 14, 120);
    this.kills++;
    if (mine && this.lv.attack >= PERK && this.run.guns[this.run.gun]) {
      // Attack 20: every kill loads a fifth of a magazine, free
      const st = this.run.guns[this.run.gun], full = magSize(this.run, this.run.gun);
      st.mag = Math.min(full, st.mag + Math.ceil(full / 5));
      this.ammoDirty = true;
    }
    const pts = (e.d?.boss ? 3 : 1) * (air ? 2 : 1);
    this.addScore(pts, e.x + e.w / 2, e.y);
    if (air) this.popup('Air kill x2!', e.x + e.w / 2, e.y - 20, '#7fd8ff');
    if (e.d?.boss) {
      // the boss falls: open the way out
      // the door stands on the floor under where the boss fell (Kris: a boss
      // killed midair left it floating out of reach)
      const cx = Math.max(TILE * 2, Math.min(this.worldW - TILE * 3, e.x + e.w / 2)), tx = Math.floor(cx / TILE);
      let ty = Math.max(1, Math.floor((e.y + e.h - 1) / TILE));
      while (this.solid(tx, ty) && ty > 1) ty--; // dug into a wall: step up out of it
      while (!this.solid(tx, ty + 1) && ty < this.lvl.height - 2) ty++;
      this.door = { x: cx - 8, y: (ty + 1) * TILE - 32, w: 16, h: 32 };
      this.boss = null;
      this.shake = 0.6;
      this.burst(e.x + e.w / 2, e.y + e.h / 2, '#ffd23f', 40, 200);
      this.log(this.run.phase === PHASE_COUNT ? 'The Human King falls! The stronghold is yours. Walk through the door.' : `${e.d.name} falls! Walk through the door to the next phase.`, '#ffd23f');
      for (const m of [...this.guards]) this.guards.splice(this.guards.indexOf(m), 1);
      this.changed();
      return;
    }
    const drops = isGuard
      ? guardDrops(this.run, this.luck, this.run.level, e.d.tier + (e.d.role === 'heavy' ? 1 : 0))
      : turretDrops(this.run, this.luck, this.run.level);
    for (const d of drops) this.spawnPickup(d, e.x + e.w / 2, e.y);
    // armour: heavy enemies drop Heavy pieces, fast ones Tactical, guards Standard Issue
    if (isGuard && Math.random() < 0.05 + 0.02 * e.d.tier) {
      const set = e.d.role === 'heavy' ? 'heavy' : e.type === 'guard' ? 'standard' : 'tactical';
      this.spawnPickup({ kind: 'armor', ...randomPiece(set) }, e.x + e.w / 2, e.y);
    }
    if (isGuard && Math.random() < UTIL_DROP.enemy) this.spawnPickup({ kind: 'util', type: rollUtility() }, e.x + e.w / 2, e.y);
    if (isGuard && Math.random() < BLUEPRINT_DROP.enemy * (e.d.tier + 1)) this.spawnPickup({ kind: 'blueprint', gun: rollGun({ level: this.run.level + e.d.tier, luck: this.luck }) }, e.x + e.w / 2, e.y);
    const h = this.hostage;
    if (isGuard && h && h.quest && h.state === 'caged' && h.quest.got < h.quest.need) {
      h.quest.got++;
      this.popup(`Job ${h.quest.got}/${h.quest.need}`, e.x + 5, e.y - 12, '#9cf0a0');
      if (h.quest.got === h.quest.need) this.log(`Job done. Go back to ${h.data.name}.`, '#9cf0a0');
      this.changed();
    }
  }

  spawnPickup(item, x, y) {
    this.pickups.push({ item, x: x - 4, y: y - 4, w: 8, h: 8, vx: rnd(-50, 50), vy: rnd(-200, -140), delay: 0.35 });
  }

  collect(item, x, y) {
    const run = this.run, p = this.player;
    run.score++;
    if (item.kind === 'scrap') {
      run.scrap += item.amount;
      this.popup(`+${item.amount} scrap`, x, y, '#c9ced8');
      sfx('pickup');
    } else if (item.kind === 'heart') {
      p.hp = Math.min(this.maxHp, p.hp + 1);
      this.popup('+1 heart', x, y, '#ff6b81');
      sfx('pickup');
    } else if (item.kind === 'item') {
      this.takeItem(item.id, x, y);
    } else if (item.kind === 'util') {
      const u = UTILITY[item.type], have = run.utility[item.type] || 0;
      if (have >= this.utilMax) {
        run.scrap += 2;
        this.popup('+2 scrap', x, y, '#c9ced8');
      } else {
        run.utility[item.type] = have + 1;
        if (!run.util || !run.utility[run.util]) run.util = item.type;
        this.popup(`+1 ${u.short}`, x, y, u.color);
        if (!have) this.log(`${u.name}! It goes in your Utility slot. {talk} throws it, {utilNext} switches type.`, u.color);
      }
      sfx('pickup');
    } else if (item.kind === 'armor') {
      this.takeArmor(item.set, item.slot, x, y);
    } else if (item.kind === 'fmj') {
      run.fmj += item.amount || 1;
      this.popup('FMJ round!', x, y - 8, '#ffe08a');
      this.log('You found an FMJ round. Press {fmj} to load it: a full magazine of double damage (1.5x on bosses).', '#ffe08a');
      sfx('rare');
    } else if (item.kind === 'ammo') {
      const g = GUN[item.gun], cap = maxAmmo(item.gun), have = run.ammo[item.gun] || 0;
      const n = Math.min(item.amount ?? ammoPack(item.gun), cap - have);
      if (n <= 0) {
        this.popup(`${shortName(item.gun)} ammo full`, x, y, '#c9ced8');
        run.scrap += 1;
      } else {
        run.ammo[item.gun] = have + n;
        this.popup(`+${n} ${shortName(item.gun)} ammo`, x, y, g.color);
      }
      sfx('pickup');
    } else if (item.kind === 'ingr') {
      run.score--; // gather() scores it
      this.gather(item.id, x, y, item.n);
    } else if (item.kind === 'blueprint' && item.gun === 'hookshot') {
      if (!run.blueprints.includes('hookshot')) run.blueprints.push('hookshot');
      this.popup('Hookshot blueprint', x, y - 8, '#7fd8ff');
      this.log(`A blueprint for a hookshot! Build it at the workbench in the sandbox (Engineering ${HOOK.level}, ${GUNSMITH.hookshot} scrap).`, '#7fd8ff');
      sfx('rare');
    } else if (item.kind === 'blueprint') {
      const g = GUN[item.gun];
      run.blueprints.push(g.id);
      this.popup(`${shortName(g.id)} blueprint`, x, y - 8, '#7fd8ff');
      this.log(`A blueprint for the ${g.name}! Build it at the workbench in the sandbox (Engineering, ${GUNSMITH.build[g.id]} scrap).`, '#7fd8ff');
      sfx('rare');
    } else if (item.kind === 'gun') {
      const g = GUN[item.gun];
      this.found++;
      if (run.guns[g.id]) {
        // a spare of a gun you already carry: strip it for its rounds
        const n = Math.min(g.mag, maxAmmo(g.id) - (run.ammo[g.id] || 0));
        run.ammo[g.id] = (run.ammo[g.id] || 0) + n;
        this.popup(n > 0 ? `+${n} ${shortName(g.id)} ammo` : `+2 scrap`, x, y - 8, g.color);
        if (n <= 0) run.scrap += 2;
        this.log(`Another ${g.name}. You take its rounds${n > 0 ? '' : ' (your ammo is full, so you strip it for scrap)'}.`, g.color);
        sfx('pickup');
      } else {
        const { key, slotted } = this.addGun(g.id);
        this.popup(g.name, x, y - 8, g.color);
        this.log(slotted
          ? `You found ${anA(g.name)} ${g.name} (${g.mag} rounds). Press ${key} to use it.`
          : `You found ${anA(g.name)} ${g.name}. It's kept with your guns: click the ${slotLabel(g.id)} slot in the Pack tab to swap it in.`, g.color);
        sfx(g.cls === 'pistol' ? 'pickup' : 'rare');
        if (g.cls !== 'pistol') this.burst(x, y, g.color, 16, 110);
      }
    }
    this.changed();
  }

  // ------------------------------------------------------------ arcana

  // Wild ingredients growing on floors around the level.
  placeForage(lvl) {
    const out = [], want = Math.round(5 + (lvl.width * lvl.height) / 800);
    for (let tries = 0; tries < want * 40 && out.length < want; tries++) {
      const tx = Math.floor(Math.random() * lvl.width), ty = Math.floor(Math.random() * (lvl.height - 1));
      if (this.tile(tx, ty) !== T.AIR || this.tile(tx, ty - 1) !== T.AIR || !(this.solid(tx, ty + 1) || this.oneWay(tx, ty + 1)) || this.tile(tx, ty + 1) === T.LAVA) continue;
      if (out.some((f) => Math.abs(f.tx - tx) < 3 && f.ty === ty)) continue;
      out.push({ tx, ty, x: tx * TILE + 4, y: ty * TILE + 8, w: 8, h: 8, id: rollIngredient(this.run.phase), taken: false });
    }
    return out;
  }

  // Ingredients just count up; a little icon pops up with how many you got.
  gather(id, x, y, n = 1) {
    const run = this.run;
    if (Math.random() < this.fx.forage) n++;
    run.ingr[id] = (run.ingr[id] || 0) + n;
    run.score++;
    this.addXp('arcana', GATHER_XP * n);
    this.iconPops.push({ id, n, x, y, t: 1.2 });
    if (!run.ingrTip && (run.ingrTip = true)) this.log(`${INGREDIENT[id].name}! Ingredients are for brewing potions and food with Arcana: brew them at a cauldron: at camp, or by the exit of each Gate dungeon.`, INGREDIENT[id].color);
    sfx('pickup');
    this.changed();
  }

  // Brewing only happens at a cauldron (Kris: brewing anywhere was too strong).
  brewWhere() {
    this.log('You can only brew at a cauldron: the one at camp, or the one by the exit of each Gate dungeon. Stand at it and press {talk}.', '#9cf0c8');
  }

  // The Gate dungeon's exit room gets a cauldron and a workbench on the floor
  // near the door, on whichever side there's room.
  placeStations() {
    const d = this.door, dx = Math.floor((d.x + 8) / TILE), ty = Math.floor((d.y + d.h) / TILE), taken = new Set([dx]);
    const fits = (tx, w) => {
      for (let i = 0; i < w; i++) if (taken.has(tx + i) || !this.solid(tx + i, ty) || this.solid(tx + i, ty - 1) || this.solid(tx + i, ty - 2)) return false;
      return true;
    };
    for (const [kind, w, pw, ph] of [['cauldron', 1, 16, 14], ['bench', 2, 28, 18]]) {
      const tx = [2, -2, 3, -3, 4, -4, 5, -5, 1, -1].map((o) => dx + (o < 0 ? o - w + 1 : o)).find((t) => fits(t, w));
      if (tx === undefined) continue;
      for (let i = -1; i <= w; i++) taken.add(tx + i);
      this.stations.push({ kind, x: tx * TILE + (w * TILE - pw) / 2, y: ty * TILE - ph, w: pw, h: ph });
    }
  }

  drawStations(ctx) {
    for (const s of this.stations || []) {
      const x = Math.round(s.x), y = Math.round(s.y), R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
      if (s.kind === 'cauldron') {
        R(2, 11, 2, 3, '#2a2a30'); R(12, 11, 2, 3, '#2a2a30'); R(1, 4, 14, 8, '#2a2a30'); R(0, 3, 16, 2, '#4a4a54'); R(2, 3, 12, 1, '#5ad2a0');
        R(3, 6, 2, 3, '#3a3a44'); R(4, 13, 8, 1, (this.t * 6) % 2 < 1 ? '#ff6a1a' : '#ffd23f');
        const b = (this.t * 1.5) % 1; ctx.globalAlpha = 1 - b; R(5 + Math.round(Math.sin(this.t * 3) * 2), 1 - Math.round(b * 8), 2, 2, '#9cf0c8'); ctx.globalAlpha = 1;
      } else {
        R(0, 6, 28, 4, '#8a5a30'); R(0, 6, 28, 1, '#a8784a'); R(2, 10, 3, 8, '#5a3a20'); R(23, 10, 3, 8, '#5a3a20'); R(5, 14, 18, 1, '#5a3a20');
        R(3, 2, 7, 4, '#6a6a74'); R(4, 1, 5, 2, '#8d96a8'); R(13, 4, 8, 2, '#d8dde6'); R(22, 0, 2, 6, '#8d96a8'); R(21, 0, 4, 2, '#8d96a8');
      }
      if (this.nearStation === s && !this.dialog) { const l = s.kind === 'cauldron' ? '{talk}: BREW' : '{talk}: WORKBENCH'; drawText(ctx, l, x + s.w / 2 - textWidth(l) / 2, y - 10, '#ffffff'); }
    }
  }

  // Brewing at a cauldron: camp, or the Gate dungeon's exit room (the level pauses while you choose).
  brewMenu(note) {
    const run = this.run, lv = this.lv.arcana, a = this.animal;
    const shown = RECIPES.filter((r) => r.lvl <= lv);
    const next = RECIPES.find((r) => r.lvl > lv);
    const opts = shown.map((r) => ({
      label: `${r.name}: ${needsText(r)}${canBrew(run, r) ? '' : ' (missing some)'}`,
      fn: () => this.brew(r),
    }));
    opts.push({ label: 'Done', fn: () => this.setDialog(null) });
    const have = INGREDIENTS.filter((i) => run.ingr[i.id]).map((i) => `${run.ingr[i.id]} ${i.name.toLowerCase()}`).join(', ') || 'no ingredients yet';
    this.setDialog({
      who: { id: a.id, name: a.name }, title: `Brewing (Arcana ${lv})`,
      text: note || `You have ${have}.${next ? ` Next recipe at Arcana ${next.lvl}: ${next.name}.` : ''}`,
      options: opts, sel: Math.min(this.dialog?.sel ?? 0, opts.length - 1), compact: true,
    });
  }

  brew(r) {
    const run = this.run;
    if (!canBrew(run, r)) return this.brewMenu(`${r.name} needs ${needsText(r)}.`);
    const slot = stash(run, r.id);
    if (slot < 0) return this.brewMenu(`Your Arcana slots are full. Use something first (keys {brews}).`);
    for (const [id, n] of Object.entries(r.needs)) run.ingr[id] -= n;
    // Arcana 20: one brew in three makes two (if there's room for it)
    const two = this.lv.arcana >= PERK && Math.random() < 1 / 3 && stash(run, r.id) >= 0;
    this.addXp('arcana', r.xp);
    sfx('rare');
    this.changed();
    this.brewMenu(`You made ${two ? 'two of ' : ''}${two ? '' : `${anA(r.name)} `}${r.name} (${r.text.toLowerCase()}). ${two ? 'The pot had plenty.' : `It's in slot ${slot + 1}.`}`);
  }

  // Pack tab (Kris): drag a brew onto another slot to swap them (or move it
  // into an empty one), or onto the game screen to throw it away.
  swapBrews(a, b) {
    const arc = this.run?.arcana;
    if (!arc || a === b || !arc[a] || a < 0 || b < 0 || a >= arc.length || b >= arc.length) return;
    [arc[a], arc[b]] = [arc[b], arc[a]];
    sfx('select');
    this.changed();
  }

  discardBrew(i) {
    const arc = this.run?.arcana, s = arc?.[i];
    if (!s) return;
    arc[i] = null;
    this.log(`You pour out ${s.n} ${RECIPE[s.id].name}${s.n === 1 ? '' : 's'}. Slot ${i + 1} is free.`, '#9a93a8');
    sfx('hurt');
    this.changed();
  }

  // Keys 1-4 (or a click in the Pack tab): eat or drink what's in that Arcana slot.
  useArcana(i) {
    const run = this.run, s = run.arcana?.[i];
    if (!s) return;
    const r = RECIPE[s.id], p = this.player;
    if (this.state !== 'play') return this.log(`Save the ${r.name} for a level.`, '#9a93a8');
    if (r.heal && !r.buff && p.hp >= this.maxHp) return this.popup('Hearts full', p.x + 5, p.y - 12, '#ff6b81');
    if (r.warp) {
      // teleport potions: to the key you still need, or to the exit door
      // checkpoint draught: to the level's checkpoint flag (reached or not)
      const k = this.keys.find((q) => !q.taken), d = this.door, f = this.flags[0];
      const to = r.warp === 'key' ? k && { x: k.x, y: k.y + 10 } : r.warp === 'checkpoint' ? f && { x: f.x - 1, y: f.y + 20 } : d && { x: d.x + 3, y: d.y + 32 };
      if (!to) return this.popup(r.warp === 'key' ? 'No key to find' : r.warp === 'checkpoint' ? 'No checkpoint here' : 'No exit yet', p.x + 5, p.y - 12, '#9a93a8');
      if (--s.n <= 0) run.arcana[i] = null;
      this.burst(p.x + 5, p.y + 6, r.color, 16, 90);
      if (p.duck) this.unduck(true);
      Object.assign(p, { x: to.x, y: to.y - p.h, vx: 0, vy: 0, climb: false, hang: null, hook: null, dig: null, dodgeT: 0, roll: null });
      this.camX = p.x + 5 - W / 2; this.camY = p.y - HPX / 2; // jump the camera there too
      this.burst(p.x + 5, p.y + 6, r.color, 16, 90);
      this.popup(r.name, p.x + 5, p.y - 14, r.color);
      sfx('door');
      meow(); // every brew gets a meow (Kris)
      this.changed();
      return;
    }
    if (--s.n <= 0) run.arcana[i] = null;
    if (r.heal) p.hp = Math.min(this.maxHp, p.hp + r.heal);
    if (r.buff) {
      run.buffs = run.buffs.filter((b) => b.id !== r.id);
      run.buffs.push({ id: r.id, mods: r.buff, t: r.time * this.fx.brewTime });
      this.refreshSkills();
    }
    this.popup(r.name, p.x + 5, p.y - 14, r.color);
    this.burst(p.x + 5, p.y + 6, r.color, 10, 60);
    sfx('pickup');
    meow(); // every brew gets a meow (Kris)
    this.changed();
  }

  updateBuffs(dt) {
    const run = this.run;
    if (!run.buffs.length) return;
    for (const b of run.buffs) b.t -= dt;
    const done = run.buffs.filter((b) => b.t <= 0);
    if (!done.length) return;
    run.buffs = run.buffs.filter((b) => b.t > 0);
    for (const b of done) this.log(`The ${RECIPE[b.id].name} wears off.`, '#9a93a8');
    this.refreshSkills();
    this.changed();
  }

  // ------------------------------------------------------------ gunsmithing
  // The workbench in the sandbox (Engineering): build guns from blueprints,
  // turn scrap into ammo and grenades, fit attachments. Prices: GUNSMITH in src/prices.js.

  benchMenu(note) {
    const run = this.run, a = this.animal, eng = this.lv.engineering;
    const opts = [
      { label: `Build from a blueprint (${run.blueprints.length})`, fn: () => this.benchBuild() },
      { label: 'Ammo from scrap', fn: () => this.benchAmmo() },
      { label: 'Grenades from scrap', fn: () => this.benchGrenades() },
      { label: 'Attachments (scope, grip, extended mag)', fn: () => this.benchAttach() },
      { label: 'Leave', fn: () => this.setDialog(null) },
    ];
    this.setDialog({ who: { id: a.id, name: a.name }, title: `Gunsmithing (Engineering ${eng})`, text: note || `You have ${run.scrap} scrap.`, options: opts, sel: 0 });
  }

  // Engineering needed to build each class of gun.
  buildLevel(id) {
    return { pistol: 5, shotgun: 8, smg: 10, rifle: 15, heavy: 25 }[GUN[id].cls];
  }

  benchPay(cost, back, fn) {
    const run = this.run;
    if (run.scrap < cost) return back(`That costs ${cost} scrap. You have ${run.scrap}.`);
    run.scrap -= cost;
    const msg = fn();
    sfx('pickup');
    this.changed();
    back(msg);
  }

  benchBuild(note) {
    const run = this.run, eng = run.dev ? 99 : this.lv.engineering; // dev runs skip the level checks
    const ids = [...new Set(run.blueprints)];
    const opts = ids.map((id) => {
      if (id === 'hookshot') return {
        label: `${HOOK_NAME}: ${GUNSMITH.hookshot} scrap${eng < HOOK.level ? ` (needs Engineering ${HOOK.level})` : ''}`,
        fn: () => {
          if (eng < HOOK.level) return this.benchBuild(`You need Engineering ${HOOK.level} to build a hookshot.`);
          this.benchPay(GUNSMITH.hookshot, (m) => this.benchBuild(m), () => {
            run.blueprints = run.blueprints.filter((b) => b !== 'hookshot');
            run.hookshot = true;
            this.addXp('engineering', 60 + GUNSMITH.hookshot / 2);
            return 'You built a hookshot! In a dungeon, use {hook}: it grabs walls, ladders, even humans, and pulls you there.';
          });
        },
      };
      const need = this.buildLevel(id), cost = GUNSMITH.build[id];
      return {
        label: `${GUN[id].name}: ${cost} scrap${eng < need ? ` (needs Engineering ${need})` : ''}`,
        fn: () => {
          if (eng < need) return this.benchBuild(`You need Engineering ${need} to build a ${GUN[id].cls}.`);
          this.benchPay(cost, (m) => this.benchBuild(m), () => {
            run.blueprints.splice(run.blueprints.indexOf(id), 1);
            if (run.guns[id]) { run.ammo[id] = maxAmmo(id); return `You already carry one, so you strip the new ${GUN[id].name} for a full load of ammo.`; }
            const { key, slotted } = this.addGun(id);
            this.addXp('engineering', 60 + cost / 2);
            return slotted ? `You built ${anA(GUN[id].name)} ${GUN[id].name}. Press ${key} to use it.` : `You built ${anA(GUN[id].name)} ${GUN[id].name}. Click the ${slotLabel(id)} slot in the Pack tab to swap it in.`;
          });
        },
      };
    });
    opts.push({ label: 'Back', fn: () => this.benchMenu() });
    this.setDialog({ ...this.dialog, title: 'Build from a blueprint', text: note || (ids.length ? 'Each blueprint builds one thing. They cost a lot of scrap.' : 'No blueprints yet. They are rare finds in chests and on fallen humans.'), options: opts, sel: 0 });
  }

  benchAmmo(note) {
    const run = this.run;
    const opts = this.ownedGuns().map((id) => {
      const g = GUN[id], cost = GUNSMITH.ammo[g.cls], n = g.mag;
      return {
        label: `${g.mag} ${shortName(id)} rounds: ${cost} scrap (have ${run.ammo[id] || 0}/${maxAmmo(id)})`,
        fn: () => {
          if ((run.ammo[id] || 0) >= maxAmmo(id)) return this.benchAmmo(`Your ${shortName(id)} ammo is already full.`);
          this.benchPay(cost, (m) => this.benchAmmo(m), () => { run.ammo[id] = Math.min(maxAmmo(id), (run.ammo[id] || 0) + n); this.addXp('engineering', 8); return `You press ${n} rounds for the ${shortName(id)}.`; });
        },
      };
    });
    opts.push({ label: 'Back', fn: () => this.benchMenu() });
    this.setDialog({ ...this.dialog, title: 'Ammo from scrap', text: note || `You have ${run.scrap} scrap.`, options: opts, sel: 0 });
  }

  benchGrenades(note) {
    const run = this.run;
    const opts = UTIL_IDS.map((id) => ({
      label: `${UTILITY[id].name}: ${GUNSMITH[id]} scrap (have ${run.utility[id]}/${this.utilMax})`,
      fn: () => {
        if (run.utility[id] >= this.utilMax) return this.benchGrenades(`You can't carry more ${UTILITY[id].name.toLowerCase().replace(/s?$/, 's')}.`);
        this.benchPay(GUNSMITH[id], (m) => this.benchGrenades(m), () => { this.addGrenade(id); this.addXp('engineering', 15); return `You put together a ${UTILITY[id].name.toLowerCase()}.`; });
      },
    }));
    opts.push({ label: 'Back', fn: () => this.benchMenu() });
    this.setDialog({ ...this.dialog, title: 'Grenades from scrap', text: note || `You have ${run.scrap} scrap.`, options: opts, sel: 0 });
  }

  benchAttach(note, id = this.run.gun) {
    const run = this.run, st = run.guns[id], eng = run.dev ? 99 : this.lv.engineering;
    const carried = this.ownedGuns();
    const fit = (key, cost, need, name, does) => ({
      label: st[key] ? `${name}: fitted` : `${name} (${does}): ${cost} scrap${eng < need ? ` (needs Engineering ${need})` : ''}`,
      fn: () => {
        if (st[key]) return this.benchAttach(`Your ${shortName(id)} already has a ${name.toLowerCase()}.`, id);
        if (eng < need) return this.benchAttach(`You need Engineering ${need} for a ${name.toLowerCase()}.`, id);
        this.benchPay(cost, (m) => this.benchAttach(m, id), () => { st[key] = true; this.addXp('engineering', 40); return `You fit ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()} to your ${shortName(id)}.`; });
      },
    });
    const opts = [
      fit('ext', EXTENDED_MAG[GUN[id].cls], 1, 'Extended magazine', `${GUN[id].ext} rounds`),
      fit('scope', GUNSMITH.scope, 10, 'Scope', '+20% damage'),
      fit('grip', GUNSMITH.grip, 8, 'Grip', 'faster, steadier fire'),
    ];
    if (carried.length > 1) opts.push({ label: 'Work on another gun', fn: () => this.benchAttach(null, carried[(carried.indexOf(id) + 1) % carried.length]) });
    opts.push({ label: 'Back', fn: () => this.benchMenu() });
    this.setDialog({ ...this.dialog, title: `Attachments: ${GUN[id].name}`, text: note || `You have ${run.scrap} scrap.`, options: opts, sel: 0 });
  }

  // Every gun you pick up is kept. It goes straight into its class's slot
  // (pistol, SMG, assault, heavy) if that slot is empty; otherwise it waits in
  // your collection until you click the slot and choose it.
  addGun(id) {
    const run = this.run, g = GUN[id], i = slotOf(id);
    run.guns[id] = { mag: g.mag, ext: false };
    run.ammo[id] = Math.min(maxAmmo(id), (run.ammo[id] || 0) + ammoPack(id));
    const slotted = !run.slots[i];
    if (slotted) run.slots[i] = id;
    if (!run.guns[run.gun]) { run.gun = id; this.player && (this.player.reload = null); }
    return { key: `{gun${i + 5}}`, slotted };
  }

  // Every gun you own, in roster order.
  ownedGuns() {
    return GUNS.map((g) => g.id).filter((id) => this.run.guns[id]);
  }

  // Clicking a gun slot: with more than one gun of that class, choose which
  // one goes in the slot (the level pauses); otherwise just take it in hand.
  gunSlotClick(i) {
    const run = this.run, cls = SLOT_CLASSES[i];
    const mine = this.ownedGuns().filter((id) => slotOf(id) === i);
    if (mine.length <= 1 || this.dialog) {
      if (run.slots[i]) this.switchGun(run.slots[i]);
      return;
    }
    const a = this.animal;
    const opts = mine.map((id) => ({
      label: `${GUN[id].name} (${run.guns[id].mag} + ${run.ammo[id] || 0} rounds)${id === run.slots[i] ? ' · in the slot' : ''}`,
      fn: () => { this.setDialog(null); if (id !== run.slots[i]) meow(); run.slots[i] = id; this.switchGun(id); this.changed(); }, // a meow for a new gun in the slot (Kris)
    }));
    opts.push({ label: 'Cancel', fn: () => this.setDialog(null) });
    this.setDialog({ who: { id: a.id, name: a.name }, title: `${SLOT_LABELS[cls]} slot`, text: `Which gun goes in your ${SLOT_LABELS[cls]} slot?`, options: opts, sel: Math.max(0, mine.indexOf(run.slots[i])) });
  }

  // A piece of armour: wear it if the slot is empty, else keep it as a spare.
  takeArmor(set, slot, x = 0, y = 0) {
    const run = this.run, name = pieceName(set, slot), col = SETS[set].color;
    let got = 'worn'; // where it went (Barty wants to know)
    this.popup(name, x, y - 8, col);
    if (!run.worn[slot]) {
      run.worn[slot] = set;
      this.log(`You put on the ${name}.`, col);
      this.armorChanged();
    } else if (run.worn[slot] === set || run.spareArmor.some((a) => a.set === set && a.slot === slot)) {
      got = 'have';
      run.scrap += 3;
      this.log(`You already have ${someA(slot)} ${name}. You strip it for 3 scrap.`, '#c9ced8');
    } else if (run.spareArmor.length < SPARE_MAX) {
      got = 'pack';
      run.spareArmor.push({ set, slot });
      this.log(`You found ${someA(slot)} ${name}. It's in your pack; open Gear or Pack to wear it.`, col);
    } else {
      got = 'full';
      run.scrap += 3;
      this.log(`Your pack has no room for the ${name}. Stripped for 3 scrap.`, '#c9ced8');
    }
    sfx('pickup');
    this.changed();
    return got;
  }

  // Swap a spare piece in for whatever is in its slot.
  wearSpare(i) {
    const run = this.run, a = run.spareArmor[i];
    if (!a) return;
    const old = run.worn[a.slot];
    run.worn[a.slot] = a.set;
    if (old) run.spareArmor[i] = { set: old, slot: a.slot };
    else run.spareArmor.splice(i, 1);
    this.log(`You put on the ${pieceName(a.set, a.slot)}.`, SETS[a.set].color);
    sfx('select');
    this.armorChanged();
  }

  // Gear tab: click an armour set you hold all four pieces of (worn or spare)
  // to put the whole set on; what you had on goes to your spare armour (Kris).
  equipSet(set) {
    const run = this.run, spare = run.spareArmor;
    const missing = SLOTS.filter((slot) => run.worn[slot] !== set);
    if (!missing.length || !missing.every((slot) => spare.some((a) => a.set === set && a.slot === slot))) return;
    for (const slot of missing) {
      const i = spare.findIndex((a) => a.set === set && a.slot === slot), old = run.worn[slot];
      run.worn[slot] = set;
      if (old) spare[i] = { set: old, slot };
      else spare.splice(i, 1);
    }
    this.log(`You put on the whole ${SETS[set].name} set.`, SETS[set].color);
    sfx('select');
    this.armorChanged();
  }

  armorChanged() {
    const before = this.gear?.full;
    this.calcGear();
    if (this.gear.full && this.gear.full !== before) {
      const set = SETS[this.gear.full];
      this.log(`Full ${set.name} set! Set bonus: ${set.bonusText}.`, '#ffd23f');
      if (this.player && this.state === 'play') this.popup(`${set.name} set!`, this.player.x + 5, this.player.y - 20, '#ffd23f');
      sfx('rare');
    }
    this.changed();
  }

  // Extended magazines are fitted by hostages for scrap.
  buyExtMag(id) {
    const run = this.run, g = GUN[id], cost = extCost(id);
    if (run.guns[id].ext) return false;
    if (run.scrap < cost) return false;
    run.scrap -= cost;
    run.guns[id].ext = true;
    this.log(`Extended magazine fitted: your ${g.name} now holds ${g.ext} rounds.`, g.color);
    this.changed();
    return true;
  }

  chooseOption(i) {
    if (!this.dialog || !this.dialog.options[i]) return;
    sfx('select');
    this.dialog.options[i].fn();
  }

  updateFx(dt) {
    const p = this.player;
    if (this.grenades) this.updateGrenades(dt);
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.grav) b.vy += b.grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t -= dt;
      if (b.splash && (b.puff = (b.puff || 0) - dt) <= 0) { b.puff = 0.022; exhaust(this.puffs, b); }
      let dead = b.t <= 0;
      if (!dead) {
        const tx = Math.floor(b.x / TILE), ty = Math.floor(b.y / TILE), c = this.tile(tx, ty);
        if (isSolid(c)) {
          dead = true;
          if (c === T.SECRET && b.friendly && !b.bot && !b.ghost) this.hitSecret(tx, ty);
          if (!b.ghost && !b.splash && b.kind !== 'shell' && !this.damageBlock(tx, ty, 3) && c === T.DIRT && b.friendly) this.shootDirt(tx, ty); // bullets chip placed dirt, and slowly wear down natural dirt
        }
      }
      if (!dead && b.friendly && !b.ghost) {
        // a shot whizzing past a human (a miss, already beyond them) alerts
        // them: they turn to face where it came from, and will see you if
        // you're in their line of sight. A shot that hits still counts as a
        // sneak attack, since it hits before it gets past.
        for (const e of this.guards) {
          if (e.d.boss || b.hit.has(e) || (b.near ??= new Set()).has(e)) continue;
          const cx = e.x + e.w / 2, cy = e.y + e.h / 2, rx = b.x - cx, ry = b.y - cy;
          const inside = b.x > e.x - 2 && b.x < e.x + e.w + 2 && b.y > e.y - 4 && b.y < e.y + e.h + 2; // about to hit: let it
          if (!inside && Math.abs(rx) < 28 && Math.abs(ry) < e.h / 2 + 18 && rx * b.vx + ry * b.vy > 0) {
            b.near.add(e);
            const from = -Math.sign(b.vx) || e.dir;
            if (!e.alerted || e.dir !== from) this.popup(e.alerted ? '!' : '?!', cx, e.y - 10, '#ff5a4a');
            if (b.volley && !e.alerted) e.sneakBy = b.volley;
            e.alerted = true;
            e.dir = from;
            this.coop?.alert(e);
          }
        }
      }
      if (!dead && b.ghost) dead = this.coop.ghostHits(b); // a teammate's shot: just for show
      else if (!dead && b.friendly) {
        for (const [list, isGuard] of [[this.guards, true], [this.turrets, false]])
          for (const e of [...list])
            // humans' heads poke a few pixels above their hitbox, so the hit area starts higher
            if (!dead && !b.hit.has(e) && b.x > e.x - 2 && b.x < e.x + e.w + 2 && b.y > e.y - (isGuard ? 4 : 2) && b.y < e.y + e.h + 2) {
              b.hit.add(e);
              if (e.hp > 0 && !b.bot) this.addXp('defense', LANDED_DEF_XP); // landed shots train Defense too (Kris)
              if (b.splash) dead = true;
              else {
                let dmg = b.fmj && e === this.boss ? (b.dmg * FMJ_BOSS) / FMJ_DAMAGE : b.dmg; // FMJ is weaker on bosses (Kris)
                if (isGuard && !b.bot) {
                  // hit zones: head (top quarter) x2, body x1, legs (bottom 30%) x0.6
                  const top = e.y - 4, f = (b.y - top) / (e.y + e.h + 2 - top);
                  if (f < 0.28) {
                    dmg *= 2;
                    this.popup('Headshot!', e.x + e.w / 2, e.y - 14, '#ff6b5a');
                  } else if (f >= 0.7) dmg *= 0.6;
                }
                if (b.volley && isGuard) { if (!e.alerted) e.sneakBy = b.volley; else if (e.sneakBy === b.volley) dmg *= this.fx.sneak; }
                this.damage(e, dmg, isGuard, Math.sign(b.vx), b.air, b.bot);
                if (!b.pierce) dead = true;
              }
            }
      } else if (!dead && this.state === 'play' && Math.max(b.x, b.x - b.vx * dt) > p.x - (b.blast ? 2 : 0) && Math.min(b.x, b.x - b.vx * dt) < p.x + p.w + (b.blast ? 2 : 0) && b.y > p.y && b.y < p.y + p.h) {
        // (swept along this frame's path so fast rounds like the Marshal's sniper can't skip past you)
        if (!b.blast) this.hurt(b.dmg ?? 1);
        dead = true;
      } else if (!dead && this.coop?.ghostHits(b)) dead = true;
      if (dead) {
        if (b.ghost && b.splash) this.coop.ghostBlast(b);
        else if (b.blast) this.enemyBlast(b);
        else if (b.splash) this.explode(b.x, b.y, b.splash, b.dmg, b.air, b.friendly, b.fmj);
        else if (b.t > 0) this.burst(b.x, b.y, b.friendly ? b.color : '#ff5a4a', 3, 50);
        this.bullets.splice(i, 1);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.vy = Math.min(MAXFALL, k.vy + GRAV * dt);
      this.moveBody(k, dt);
      if (k.onGround) k.vx *= 0.85;
      k.delay -= dt;
      const touching = overlap(p, k);
      if (k.dropped && !touching) k.dropped = false; // a gun you dropped waits until you step off it
      if (k.delay <= 0 && this.state === 'play' && touching && !k.dropped && !p.down) {
        this.pickups.splice(i, 1);
        this.collect(k.item, k.x + 4, k.y);
      }
    }
    updateCases(this.cases, dt, (x, y, from) => this.solidAt(x, y) || (this.tile(Math.floor(x / TILE), Math.floor(y / TILE)) === T.PLAT && Math.floor(y / TILE) > Math.floor(from / TILE)), caseSound);
    updatePuffs(this.puffs, dt, (x, y) => this.solidAt(x, y));
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += 300 * dt;
      if ((q.t -= dt) <= 0) this.particles.splice(i, 1);
    }
    for (const q of this.iconPops) { q.y -= 14 * dt; q.t -= dt; }
    this.iconPops = this.iconPops.filter((q) => q.t > 0);
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const q = this.popups[i];
      q.y -= 18 * dt;
      if ((q.t -= dt) <= 0) this.popups.splice(i, 1);
    }
    for (const e of this.embers) {
      e.y -= e.v * dt;
      e.x += Math.sin(this.t + e.v) * 6 * dt;
      if (e.y < -2) { e.y = HPX + 2; e.x = rnd(0, W); }
    }
    this.shake = Math.max(0, this.shake - dt);
  }

  // ------------------------------------------------------------ dialog

  openDialog() {
    sfx('select');
    this.menu();
  }

  say(text) {
    this.setDialog({ text, speak: true, options: [{ label: 'Back', fn: () => this.menu() }], sel: 0 });
  }

  menu() {
    const h = this.hostage, d = h.data, run = this.run;
    const opts = [{ label: 'Talk', fn: () => this.say(d.lines[h.talk++ % d.lines.length]) }];
    opts.push({ label: 'Trade', fn: () => this.tradeMenu() });
    if (h.state !== 'caged') {
      // already free: no more jobs or ransoms, just talk and trade
      opts.push({ label: 'Leave', fn: () => this.setDialog(null) });
      return this.setDialog({ text: 'Thanks to you I am free. Need anything else?', speak: false, options: opts, sel: 0 });
    }
    if (!h.quest) {
      opts.push({
        label: 'Ask for a job',
        fn: () => {
          h.quest = { need: this.questNeed, got: 0 };
          this.changed();
          this.say(this.questNeed
            ? `Take down ${this.questNeed} of their troops anywhere in this level. Come back and I will give you my best find, and you can bust me out. Or pay the guards off, if you have the scrap.`
            : 'The guards fled already. Just get me out of here!');
        },
      });
    } else if (h.quest.got < h.quest.need) {
      opts.push({ label: `Job: ${h.quest.got}/${h.quest.need} troops`, fn: () => this.say('Still guards out there. I can hear their boots.') });
    }
    if (h.quest && h.quest.got >= h.quest.need) {
      opts.push({ label: 'Free them and recruit', fn: () => this.freeHostage() });
    } else {
      // the other way out: skip the job and pay the guards off (a big scrap sink)
      const cost = this.ransom();
      opts.push({
        label: `Buy their freedom (${cost} scrap)`,
        fn: () => {
          if (run.scrap < cost) return this.say(`The guards want ${cost} scrap for my cage key. You have ${run.scrap}. Or take down their troops instead.`);
          run.scrap -= cost;
          this.log(`You paid ${cost} scrap for ${d.name}'s freedom.`, '#ffd23f');
          this.freeHostage();
        },
      });
    }
    opts.push({ label: 'Leave', fn: () => this.setDialog(null) });
    const greet = h.quest
      ? 'Any luck out there?'
      : `Psst! Over here! I'm ${d.name} the ${d.kind}. They have kept me in this cage for years.`;
    this.setDialog({ text: greet, speak: !h.greeted, options: opts, sel: 0 });
    h.greeted = true;
  }

  // Scrap to buy a hostage out instead of doing their job; rises with depth.
  ransom() {
    return RANSOM.base + RANSOM.perLevel * this.run.level;
  }

  freeHostage() {
    const h = this.hostage, d = h.data, run = this.run;
    if (h.state !== 'caged') return this.menu(); // only once
    h.state = 'free';
    run.companions.push(d.id);
    // they crawl out of the cage and up to their icon in the corner
    this.crawlers.push({ id: d.id, x: h.x + 4, y: h.y, t0: performance.now() });
    this.addScore(3, h.x + 12, h.y);
    this.player.hp = this.maxHp;
    this.changed();
    this.spawnPickup({ kind: 'gun', gun: rollGun({ level: run.level + 2, luck: this.luck, minClass: 'smg' }) }, h.x + 12, h.y);
    this.burst(h.x + 12, h.y + 10, '#ffd23f', 20, 120);
    sfx('rare');
    let extra = '';
    if (HOSTAGES.every((x) => run.companions.includes(x.id))) {
      // everyone in this phase is free (Kris): an Item and a score bonus
      this.spawnPickup({ kind: 'item', id: rollItem(run.items) }, h.x + 12, h.y - 6);
      this.addScore(ALL_FREED_SCORE, h.x + 12, h.y - 14);
      this.log(`Every prisoner in ${phaseName(run.phase)} is free! They leave you a gift: a golden Item and +${ALL_FREED_SCORE} score.`, '#ffd23f');
      extra = ' That is all of us here. Take this gift!';
    }
    this.say(`${d.name} joins your band! +3 score, your luck improves and your hearts are restored. Press {help} once per level to call a friend: ${d.name} ${HELP[d.id].does}.${extra}`);
  }

  // What a hostage will trade for scrap: a gun, ammo for the gun in hand, or an extended magazine.
  tradeMenu(note) {
    const h = this.hostage, run = this.run, g = this.gun, st = run.guns[run.gun];
    const opts = [];
    opts.push({
      label: `A gun (${HOSTAGE_TRADE.gun} scrap)`,
      fn: () => {
        if (run.scrap < HOSTAGE_TRADE.gun) return this.tradeMenu(`You need ${HOSTAGE_TRADE.gun} scrap. The guards carry plenty of it.`);
        run.scrap -= HOSTAGE_TRADE.gun;
        this.changed();
        this.spawnPickup({ kind: 'gun', gun: rollGun({ level: run.level + 1, luck: this.luck }) }, h.x + 12, h.y);
        this.tradeMenu('A fair trade. I hid that from the guards for years.');
      },
    });
    const pack = ammoPack(g.id);
    opts.push({
      label: `${pack} ${shortName(g.id)} rounds (${HOSTAGE_TRADE.ammo} scrap)`,
      fn: () => {
        if ((run.ammo[g.id] || 0) >= maxAmmo(g.id)) return this.tradeMenu(`You can't carry more ${shortName(g.id)} ammo. It tops out at ${maxAmmo(g.id)}.`);
        if (run.scrap < HOSTAGE_TRADE.ammo) return this.tradeMenu(`You need ${HOSTAGE_TRADE.ammo} scrap.`);
        run.scrap -= HOSTAGE_TRADE.ammo;
        this.collect({ kind: 'ammo', gun: g.id, amount: pack }, this.player.x + 5, this.player.y);
        this.tradeMenu('Counted them myself.');
      },
    });
    opts.push({
      label: `FMJ round (${HOSTAGE_TRADE.fmj} scrap), you have ${run.fmj}`,
      fn: () => {
        if (run.scrap < HOSTAGE_TRADE.fmj) return this.tradeMenu(`You need ${HOSTAGE_TRADE.fmj} scrap for an FMJ round.`);
        run.scrap -= HOSTAGE_TRADE.fmj;
        run.fmj++;
        this.changed();
        this.tradeMenu('Full metal jacket. Press {fmj} to load it: a full magazine of double damage (1.5x on bosses).');
      },
    });
    opts.push({
      label: `A grenade, kind unknown (${HOSTAGE_TRADE.grenade} scrap)`,
      fn: () => {
        if (run.scrap < HOSTAGE_TRADE.grenade) return this.tradeMenu(`You need ${HOSTAGE_TRADE.grenade} scrap. These are hard to come by.`);
        const free = UTIL_IDS.filter((id) => (run.utility[id] || 0) < this.utilMax);
        if (!free.length) return this.tradeMenu('Your pockets are full of grenades already.');
        run.scrap -= HOSTAGE_TRADE.grenade;
        let id = rollUtility();
        if (!free.includes(id)) id = free[0];
        this.addGrenade(id);
        this.tradeMenu(`A ${UTILITY[id].name.toLowerCase()}. I swiped it off a guard. Throw it with {throw}.`);
      },
    });
    if (!st.ext) {
      const cost = extCost(g.id);
      opts.push({
        label: `Extended mag for ${shortName(g.id)}: ${g.mag} to ${g.ext} (${cost} scrap)`,
        fn: () => {
          if (run.scrap < cost) return this.tradeMenu(`You need ${cost} scrap for that.`);
          this.buyExtMag(g.id);
          sfx('rare');
          this.tradeMenu(`There. Your ${g.name} holds ${g.ext} now.`);
        },
      });
    }
    opts.push({ label: 'Back', fn: () => this.menu() });
    this.setDialog({ text: note || `You have ${run.scrap} scrap. What do you need for your ${g.name}?`, speak: !!note, options: opts, sel: 0 });
  }

  openChest(c) {
    c.open = true;
    sfx('open');
    this.addXp('engineering', CHEST_ENG_XP);
    if (c.special) this.run.score++;
    if (c.special === 'golden') {
      // golden chest: one random Item for the rest of the run (in co-op everyone gets it at once)
      if (this.coop) this.coop.foundItem();
      else this.spawnPickup({ kind: 'item', id: rollItem(this.run.items) }, c.x + 7, c.y);
      this.burst(c.x + 7, c.y + 4, '#ffd23f', 18, 120);
      sfx('rare');
      this.changed();
    } else if (c.gun) {
      // practice chest: always a random gun, plus a word on what chests hold
      this.spawnPickup({ kind: 'gun', gun: GUNS[Math.floor(Math.random() * GUNS.length)].id }, c.x + 7, c.y);
      this.tip = { title: 'Chests', text: ['Open chests to find better weapons,', 'ammo, utilities (grenades) and hearts.', 'Walk over what drops out to take it.'], t: 7 };
      this.changed();
    } else if (c.special === 'map') {
      this.hasMap = true;
      this.coop?.emit('find', { what: 'map' });
      this.ui && (this.ui.mapDirty = true);
      this.popup('Level map!', c.x + 7, c.y - 8, '#7fd8ff');
      this.log('You found the level map. Every room now shows on your minimap.', '#7fd8ff');
      sfx('rare');
      this.changed();
    } else if (c.special === 'compass') {
      this.hasCompass = true;
      this.coop?.emit('find', { what: 'compass' });
      this.ui && (this.ui.mapDirty = true);
      this.popup('Compass!', c.x + 7, c.y - 8, '#ffd23f');
      this.log('You found the compass. It points to the exit, and the minimap marks the keys.', '#ffd23f');
      sfx('rare');
      this.changed();
    } else {
      this.log(c.cache ? 'A hidden chest! It holds something good.' : 'You open the chest.');
      for (const item of chestDrops(this.run, this.luck, this.run.level, c.cache)) this.spawnPickup(item, c.x + 7, c.y);
      if (Math.random() < (c.cache ? 0.5 : 0.25)) this.spawnPickup({ kind: 'armor', ...randomPiece() }, c.x + 7, c.y);
      if (Math.random() < (c.cache ? UTIL_DROP.cache : UTIL_DROP.chest)) this.spawnPickup({ kind: 'util', type: rollUtility() }, c.x + 7, c.y);
      if (this.lvl.puzzle) for (let i = 0; i < 2; i++) this.spawnPickup({ kind: 'fmj', amount: 1 }, c.x + 7, c.y); // puzzle prize
      if (Math.random() < CHEST_INGREDIENT) this.spawnPickup({ kind: 'ingr', id: rollIngredient(this.run.phase), n: 1 + (Math.random() < 0.4 ? 1 : 0) }, c.x + 7, c.y);
      if (Math.random() < (c.cache ? MOONPETAL_CHEST.cache : MOONPETAL_CHEST.chest)) this.spawnPickup({ kind: 'ingr', id: 'moonpetal', n: 1 }, c.x + 7, c.y);
      if (Math.random() < (c.cache ? BLUEPRINT_DROP.cache : BLUEPRINT_DROP.chest)) this.spawnPickup({ kind: 'blueprint', gun: rollGun({ level: this.run.level, luck: this.luck }) }, c.x + 7, c.y);
      if (wantsHook(this.run) && !this.run.practice && Math.random() < (c.cache ? HOOK_DROP.cache : HOOK_DROP.chest)) this.spawnPickup({ kind: 'blueprint', gun: 'hookshot' }, c.x + 7, c.y);
    }
  }

  // ---- secret rooms: their doorway is two odd-looking bricks you shoot out
  // Bullets wear down natural dirt slowly (6-7 shots), and you don't get the dirt.
  shootDirt(tx, ty) {
    const k = ty * this.lvl.width + tx, hp = (this.dirtHp ??= new Map());
    const left = (hp.get(k) ?? DIRT_SHOTS[0] + Math.floor(Math.random() * (DIRT_SHOTS[1] - DIRT_SHOTS[0] + 1))) - 1;
    this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.dirt, 3, 40);
    if (left > 0) { hp.set(k, left); return; }
    hp.delete(k);
    this.setTile(tx, ty, T.AIR);
    this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.dirt, 10, 80);
  }

  // A frag grenade or your rocket going off right next to a tile: dirt and
  // clay go at once (no XP, no dirt to keep), concrete takes 3 blasts,
  // secret bricks break.
  blastTile(tx, ty) {
    const c = this.tile(tx, ty), k = ty * this.lvl.width + tx;
    if (c === T.SECRET) return this.breakSecret(tx, ty);
    if (this.placed.has(k)) return; // placed dirt has its own blast damage
    if (c === T.DIRT || c === T.CLAY) {
      this.setTile(tx, ty, T.AIR);
      this.dirtHp?.delete(k);
      this.burst(tx * TILE + 8, ty * TILE + 8, this.digColor(c), 8, 90);
    } else if (c === T.CONCRETE) {
      const hp = (this.concreteHp ??= new Map()), left = (hp.get(k) ?? CONCRETE_BLASTS) - 1;
      this.burst(tx * TILE + 8, ty * TILE + 8, this.digColor(c), left > 0 ? 6 : 14, 90);
      if (left > 0) { hp.set(k, left); if (!this.concreteHint) { this.concreteHint = true; this.log(`The concrete cracks. ${CONCRETE_BLASTS} blasts break it.`, '#c9ced8'); } return; }
      hp.delete(k);
      this.setTile(tx, ty, T.AIR);
    }
  }

  breakSecret(tx, ty) { // a blast breaks a secret brick outright
    (this.secretHp ??= new Map()).set(ty * this.lvl.width + tx, 1);
    this.hitSecret(tx, ty);
  }

  hitSecret(tx, ty) {
    const i = ty * this.lvl.width + tx, hp = (this.secretHp ??= new Map());
    const left = (hp.get(i) ?? SECRET_HITS) - 1;
    this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.rockHi, 4, 50);
    if (left > 0) { hp.set(i, left); sfx('hit'); return; }
    hp.delete(i);
    this.setTile(tx, ty, T.AIR);
    this.burst(tx * TILE + 8, ty * TILE + 8, this.theme.rockDk, 12, 90);
    sfx('hit');
    this.secretOpened(tx, ty);
  }

  // A secret brick at tx,ty just went: if it was the last one in its doorway, announce the room.
  secretOpened(tx, ty) {
    const sc = (this.lvl.secrets || []).find((s) => s.door.some(([x, y]) => x === tx && y === ty));
    if (sc && sc.door.every(([x, y]) => this.tile(x, y) !== T.SECRET)) {
      sfx('rare');
      this.popup('Secret room!', tx * TILE + 8, ty * TILE - 10, '#ffd23f');
      this.log('The bricks crumble away: a secret room!', '#ffd23f');
      this.changed();
    }
  }

  // ---- combination locks
  newCombo(c) {
    const n = lockDigits(c.lock, this.lv?.engineering || 1);
    c.combo = { code: Array.from({ length: n }, () => 1 + Math.floor(Math.random() * LOCK_MAX)), guess: Array(n).fill(1), mark: Array(n).fill(null), tries: 0, sel: 0 };
  }

  openLock(c) {
    if (!c.combo) this.newCombo(c);
    sfx('select');
    this.lockDialog(c);
  }

  lockDialog(c, note = '') {
    const k = c.combo, left = LOCK_TRIES - k.tries;
    if (this.ui && !this.ui.portraits.lock) this.ui.portraits.lock = lockPortrait(this.sprites.items.chest);
    this.setDialog({
      who: { id: 'lock', name: 'Locked chest', kind: 'lock' },
      title: `Locked chest, tier ${c.lock} (${k.code.length} numbers${k.code.length < LOCK_DIGITS[c.lock] ? `, ${LOCK_DIGITS[c.lock] - k.code.length} fewer for your Engineering` : ''})`,
      text: `${note}Each number is 1 to ${LOCK_MAX}. Up/down changes one, left/right picks one. Green is right, yellow is in the combination but somewhere else, red isn't in it (or not that many times). ${left} ${left === 1 ? 'try' : 'tries'} left before it scrambles.`,
      lock: c, sel: 0,
      options: [{ label: 'Solve', fn: () => this.solveLock(c) }, { label: 'Leave', fn: () => this.setDialog(null) }],
    });
  }

  nudgeLock(i, d) {
    const c = this.dialog?.lock, k = c?.combo;
    if (!k || i < 0 || i >= k.guess.length) return;
    k.sel = i;
    if (k.mark[i] === true) { this.ui?.showDialog(this.dialog); return; } // right numbers stay put
    if (d) { k.guess[i] = ((k.guess[i] - 1 + d + LOCK_MAX) % LOCK_MAX) + 1; k.mark[i] = null; sfx('select'); }
    this.ui?.showDialog(this.dialog);
  }

  solveLock(c) {
    const k = c.combo;
    k.tries++;
    k.mark = markGuess(k.guess, k.code);
    if (k.mark.every(Boolean)) {
      sfx('rare');
      const xp = LOCK_XP[c.lock];
      this.setDialog(null);
      c.lock = 0;
      this.popup(`Unlocked! +${xp} XP`, c.x + 7, c.y - 10, '#9cf0a0');
      this.log(`Click! The lock springs open. +${xp} Engineering XP.`, '#9cf0a0');
      this.addXp('engineering', xp, true);
      this.openChest(c);
      return;
    }
    if (k.tries >= LOCK_TRIES) {
      sfx('hit');
      this.newCombo(c);
      this.lockDialog(c, 'Out of tries: the lock clicks and scrambles to a new combination. ');
      return;
    }
    sfx('hit');
    this.lockDialog(c);
  }

  updateLock() {
    const d = this.dialog, k = d.lock.combo;
    if (input.hit('back')) { this.setDialog(null); return; }
    if (input.navLeft() || input.navRight()) this.nudgeLock((k.sel + (input.navLeft() ? k.guess.length - 1 : 1)) % k.guess.length, 0);
    if (input.navUp() || input.navDown()) this.nudgeLock(k.sel, input.navUp() ? 1 : -1);
    if (input.go()) this.solveLock(d.lock);
  }

  updateDialog() {
    const d = this.dialog;
    if (d.lock) return this.updateLock();
    const n = d.options.length;
    if (input.navUp() || input.navDown()) {
      d.sel = (d.sel + (input.navUp() ? n - 1 : 1)) % n;
      this.ui?.showDialog(d);
    }
    if (input.hit('back')) this.setDialog(null);
    else if (input.confirm()) this.chooseOption(d.sel);
  }

  // ------------------------------------------------------------ draw

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.state === 'intro') this.intro.draw(ctx, W, HPX);
    else if (this.state === 'title') this.drawTitle();
    else if (this.state === 'select') this.drawSelect();
    else if (this.state === 'coop') this.coop.drawMenu(ctx, W, HPX);
    else if (this.state === 'over') this.drawOver();
    else if (this.state === 'won') this.drawWon();
    else if (this.state === 'credits') this.credits.draw(ctx, W, HPX);
    else if (this.state === 'map' || this.state === 'shop') this.drawMapScreen();
    else if (this.state === 'devpass' || this.state === 'dev') this.drawDev();
    else {
      this.drawWorld();
      if (!this.mapView) this.drawHud();
      if (this.state === 'clear') this.drawClear();
      if (this.state === 'dead') this.panel(this.run.lives > 0 ? 'Knocked down!' : 'Out of lives', this.run.lives > 0 ? [livesLeft(this.run.lives)] : this.inBoss ? ['The phase starts over'] : []);
      if (this.mapView) this.drawMapView();
      if (this.paused) this.panel('Paused', ['{dodge}, {pause} or Esc to resume', '{mapview}, Tab or click the minimap for the map', '{mute} to mute', this.coop ? '{fmj} to leave the room. The others keep playing meanwhile!' : this.run.practice ? '{fmj} to leave practice' : this.run.daily ? '{fmj} to leave the daily dungeon' : '{fmj} to exit the level (back to the map)']);
    }
    if (this.dragGun) this.drops.drawHint(ctx, W, HPX);
    ctx.restore();
  }

  // Medium and up: a soft shadow on the wall behind a sprite.
  castShadow(img, x, y, flip, scale) {
    const ctx = this.ctx, [dx, dy, a] = this.wallShadow, w = img.width * scale;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x + dx + (flip ? w : 0), y + dy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(silhouette(img), 0, 0, w, img.height * scale);
    ctx.restore();
  }

  sprite(img, x, y, flip = false, scale = 1) {
    const ctx = this.ctx;
    img = polish(img);
    x = Math.round(x);
    y = Math.round(y);
    if (this.wallShadow) this.castShadow(img, x, y, flip, scale);
    if (!flip) return ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
    ctx.save();
    ctx.translate(x + img.width * scale, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, img.width * scale, img.height * scale);
    ctx.restore();
  }

  // You or a teammate: p is the body, held the gun's id.
  drawHero(p, frames, held, aim, full) {
    const ctx = this.ctx, t = this.t;
    const fr = p.climb || p.cling || p.hang ? 1 + (Math.floor(t * 6) % 2) * (Math.abs(p.vy) > 1 ? 1 : 0) : !p.onGround ? 3 : Math.abs(p.vx) > 10 ? 1 + (Math.floor(t * 10) % 2) : 0;
    const feet = p.y + p.h;
    ctx.save();
    if (p.down) { // knocked down (co-op): on your back until someone helps
      ctx.translate(p.x + 5, feet - 5);
      ctx.rotate(-Math.PI / 2);
      ctx.translate(-p.x - 5, -feet + 12);
    }
    if (p.dodgeT > 0) {
      // forward roll: curl up small and tumble once
      const cx = p.x + 5;
      ctx.translate(cx, feet - 7);
      ctx.rotate((1 - p.dodgeT / p.dodgeLen) * Math.PI * 2 * p.dodgeDir);
      ctx.scale(0.7, 0.7);
      ctx.translate(-cx, -(feet - 11)); // spin around the middle of the body
    } else if (p.duck) {
      ctx.translate(0, feet);
      ctx.scale(1, 0.65);
      ctx.translate(0, -feet);
    }
    // wall slide: its own pose, gun put away (the raccoon and full Tactical cling instead, gun out)
    const gun = p.climb || p.dodgeT > 0 || p.slide || p.down ? null : held;
    const pose = p.dodgeT > 0 ? 3 : p.slide ? 4 : fr;
    const sx = p.x + 5 - 12, sy = (p.duck ? feet : p.y + p.h) - 24;
    if (p.slide) {
      // pressed flat to the wall, with a little scraping judder on the way down
      ctx.translate(p.slide > 0 ? 1 : -1, Math.floor(t * 24) % 3 === 0 ? 1 : 0);
      if (Math.random() < 0.35) this.particles.push({ x: p.slide > 0 ? p.x + p.w + 1 : p.x - 1, y: p.y + 3 + Math.random() * 4, vx: -p.slide * 6, vy: -12, t: 0.2, color: '#e8e0d0' });
    }
    this.critter(frames, pose, sx, sy, p.slide ? p.slide < 0 : p.face < 0, gun, 1, aim);
    if (p.dodgeT <= 0) this.drawGearFx(Math.round(sx), Math.round(sy), p.face < 0, full);
    ctx.restore();
  }

  // An animal with its current weapon in its paws.
  // The player's four frames wearing their current armour (built once per outfit).
  playerFrames(w = this.run?.worn || {}, a = this.animal || ANIMALS[this.run?.animal ?? this.sel]) {
    if (!SLOTS.some((k) => w[k])) return this.sprites.animals[a.id];
    const full = gearStats(w).full;
    const key = `${a.id}|${SLOTS.map((k) => w[k] || '-').join(',')}`;
    this.outfits ??= new Map();
    if (!this.outfits.has(key)) this.outfits.set(key, [0, 1, 2, 3, 4].map((f) => drawCritter(a.look, f, false, { ...w, full })));
    return this.outfits.get(key);
  }

  // Small live touches for a full set: the tactical goggle glow and the radio's blinking light.
  // (x, y): where the 24x24 sprite was drawn; flip when facing left.
  drawGearFx(x, y, flip, full = this.gear?.full) {
    const ctx = this.ctx, t = this.t;
    if (!full) return;
    const at = ([px, py]) => [Math.round(flip ? x + 23 - px : x + px), Math.round(y + py)];
    if (full === 'tactical') {
      const [lx, ly] = at(GEAR_FX.tactical.lens);
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 5);
      ctx.fillStyle = '#7dff9a';
      ctx.fillRect(lx - 1, ly - 1, 3, 3);
      ctx.globalAlpha = 0.12;
      ctx.fillRect(flip ? lx - 7 : lx + 2, ly - 1, 5, 3); // a faint beam ahead of the lens
      ctx.globalAlpha = 1;
    } else if (full === 'standard' && Math.floor(t * 2) % 2) {
      const [lx, ly] = at(GEAR_FX.standard.light);
      ctx.fillStyle = '#ff4040';
      ctx.fillRect(lx, ly, 1, 1);
      ctx.globalAlpha = 0.3;
      ctx.fillRect(lx - 1, ly - 1, 3, 3);
      ctx.globalAlpha = 1;
    }
  }

  // Heavy full set: dust thumps out of the boots on landings and every couple of steps.
  heavySteps(dt, vy0, wasGround) {
    const p = this.player;
    if (this.gear?.full !== 'heavy' || this.run.noclip) return;
    const puff = (n) => {
      for (let i = 0; i < n; i++) this.particles.push({ x: p.x + 5 + rnd(-6, 6), y: p.y + p.h - 2, vx: rnd(-30, 30), vy: rnd(-25, -5), t: rnd(0.2, 0.4), color: '#b8b0a0' });
    };
    if (p.onGround && !wasGround && vy0 > 220) puff(6);
    p.stepT = p.onGround ? (p.stepT || 0) + Math.abs(p.vx) * dt : 0;
    if (p.stepT > 26) { p.stepT = 0; puff(2); }
  }

  critter(frames, frame, x, y, flip, weapon, scale = 1, aim = null) {
    this.sprite(frames[frame], x, y, flip, scale);
    if (!weapon) return;
    const img = polish(this.sprites.weapons[weapon]);
    const bob = frame === 1 || frame === 2 ? 1 : 0;
    if (aim === null) {
      const gx = flip ? x + (24 - 13 - img.width) * scale : x + 13 * scale;
      this.sprite(img, gx, y + (13 + bob) * scale, flip, scale);
      return;
    }
    // rotate the gun around the paw so it points where you aim
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Math.round(x + (flip ? 9 : 15) * scale), Math.round(y + (15 + bob) * scale));
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(flip ? Math.PI - aim : aim);
    ctx.drawImage(img, -2 * scale, -Math.round(img.height / 2) * scale, img.width * scale, img.height * scale);
    ctx.restore();
  }

  toggleMapView(on = !this.mapView) {
    if (this.state !== 'play' || this.dialog) on = false;
    if (on === this.mapView) return;
    this.mapView = on;
    this.paused = false;
    this.viewMouse = null;
    sfx('select');
    this.ui && (this.ui.mapDirty = true);
  }

  // Paused map view: the mouse over the game screen (or over the minimap) picks
  // where in the level to look; WASD or the arrow keys pan too.
  updateMapView(dt) {
    const spanX = Math.max(0, this.worldW - W), spanY = Math.max(0, this.worldH - HPX);
    let tx = this.viewX ?? this.camX, ty = this.viewY ?? this.camY;
    const scrub = this.ui && this.ui.scrub;
    if (scrub) {
      tx = scrub.fx * this.worldW - W / 2;
      ty = scrub.fy * this.worldH - HPX / 2;
    } else if (mouse.active) {
      // the view follows how far the mouse moves (not where it is), at a
      // gentle MAP_SCRUB pace; holding the pointer near an edge keeps it gliding
      if (this.viewMouse) {
        tx += (mouse.x - this.viewMouse.x) * MAP_SCRUB;
        ty += (mouse.y - this.viewMouse.y) * MAP_SCRUB;
      }
      this.viewMouse = { x: mouse.x, y: mouse.y };
      const edge = (v, n) => (v < n * 0.05 ? -1 : v > n * 0.95 ? 1 : 0);
      tx += edge(mouse.x, W) * 260 * dt;
      ty += edge(mouse.y, HPX) * 260 * dt;
    }
    // with the map and the compass: right click rooms to draw a route through them
    if (input.hit('rclick')) this.markRoute(mouse.x + this.camX, mouse.y + this.camY);
    const kx = (['right', 'aimRight', 'menuRight'].some(input.down) ? 1 : 0) - (['left', 'aimLeft', 'menuLeft'].some(input.down) ? 1 : 0);
    const ky = (['down', 'aimDown', 'menuDown'].some(input.down) ? 1 : 0) - (['up', 'aimUp', 'menuUp'].some(input.down) ? 1 : 0);
    tx += kx * 500 * dt;
    ty += ky * 500 * dt;
    this.viewX = Math.max(0, Math.min(spanX, tx));
    this.viewY = Math.max(0, Math.min(spanY, ty));
    this.camX += (this.viewX - this.camX) * Math.min(1, dt * 10);
    this.camY += (this.viewY - this.camY) * Math.min(1, dt * 10);
    if (this.ui) this.ui.mapDirty = true;
  }

  // Route planning: needs the map and the compass, and only rooms you have
  // already been in. Right click a room to add it to the route (it clears
  // itself when you reach its last room); right click the last room again to take it off, or the first
  // room to clear the whole route. The route shows in play and on the minimap.
  markRoute(wx, wy) {
    if (!this.hasMap || !this.hasCompass) {
      this.warnOnce('route', 'Find both the map and the compass to draw a route on the map.');
      return;
    }
    const lvl = this.lvl, cx = Math.floor(wx / TILE / CW), cy = Math.floor(wy / TILE / CH);
    if (cx < 0 || cy < 0 || cx >= lvl.cols || cy >= lvl.rows) return;
    const cell = cy * lvl.cols + cx, r = (this.route ??= []), at = r.indexOf(cell);
    if (!this.visited[cell]) {
      // only rooms you have been in can go on a route
      this.popup("Haven't been here", wx, wy, '#ff6b81');
      sfx('hurt');
      return;
    }
    if (at === 0 && r.length > 1) r.length = 0;
    else if (at >= 0 && at === r.length - 1) r.pop();
    else if (at >= 0) r.length = at + 1;
    else r.push(cell);
    this.coop?.emit('route', { r });
    sfx('select');
    if (this.ui) this.ui.mapDirty = true;
  }

  // Every route to show: [rooms, colour, how far beside the others]. Yours is a
  // rainbow (no colour); in co-op your friends' routes show in their player's colour.
  routes() {
    return (this.coop ? this.coop.routes() : [[this.route, null, 0]]).filter(([r]) => r?.length);
  }

  // Your route is a thin rainbow line (src/rainbow.js), a friend's a thin line in
  // their colour; both over a soft dark band, so it reads on bright sky and dark stone without standing out. Call inside the
  // world transform.
  drawRoute(r, rgb, off) {
    const ctx = this.ctx, cols = this.lvl.cols;
    const pt = (c) => [((c % cols) * CW + CW / 2) * TILE + off * 3, (Math.floor(c / cols) * CH + CH / 2) * TILE + off * 3];
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (!rgb) {
      const key = `${cols}:${off}:${r}`;
      if (this.trailKey !== key) { this.trailKey = key; this.trail = trail(r.map(pt)); }
      ctx.lineCap = 'butt';
      drawRainbow(ctx, this.trail, this.t, { l: this.camX, t: this.camY, r: this.camX + W, b: this.camY + HPX });
    } else for (const [w, col] of [[3, 'rgba(10,6,16,0.18)'], [1, `rgba(${rgb},0.85)`]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      r.forEach((c, i) => { const [x, y] = pt(c); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    }
    r.forEach((c, i) => {
      const [x, y] = pt(c);
      if (!rgb && i && i < r.length - 1) return; // the rainbow only marks its two ends
      ctx.fillStyle = 'rgba(10,6,16,0.2)';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = i === 0 ? 'rgba(156,240,160,0.45)' : i === r.length - 1 ? 'rgba(255,64,87,0.45)' : `rgba(${rgb},0.85)`;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    });
    ctx.restore();
  }

  drawMapView() {
    const ctx = this.ctx, p = this.player;
    // mark the player; if they're off screen, an arrow at the edge points to them
    const px = p.x + 5 - this.camX, py = p.y + 7 - this.camY;
    const blink = Math.floor(performance.now() / 300) % 2;
    if (px >= 0 && px < W && py >= 0 && py < HPX) {
      ctx.strokeStyle = blink ? '#ff4057' : '#ffffff';
      ctx.strokeRect(Math.round(px) - 9.5, Math.round(py) - 11.5, 19, 23);
    } else {
      const ang = Math.atan2(py - HPX / 2, px - W / 2);
      const ex = Math.min(W - 8, Math.max(8, W / 2 + Math.cos(ang) * W)), ey = Math.min(HPX - 22, Math.max(24, HPX / 2 + Math.sin(ang) * HPX));
      ctx.fillStyle = '#ff4057';
      for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(ex - Math.cos(ang) * i) - 1, Math.round(ey - Math.sin(ang) * i) - 1, 3, 3);
      drawCentered(ctx, 'YOU', Math.round(ex - Math.cos(ang) * 14), Math.round(ey - Math.sin(ang) * 14) - 3, '#ffffff');
    }
    ctx.fillStyle = 'rgba(16,6,18,0.8)';
    ctx.fillRect(0, 0, W, 13);
    const head = this.coop ? 'MAP. THE GAME GOES ON!' : 'MAP - PAUSED.';
    drawCentered(ctx, this.hasMap && this.hasCompass ? head + ' MOVE THE MOUSE TO LOOK, RIGHT CLICK ROOMS TO DRAW A ROUTE' : head + ' MOVE THE MOUSE TO LOOK AROUND', W / 2, 3, '#ffd23f');
    ctx.fillStyle = 'rgba(16,6,18,0.8)';
    ctx.fillRect(0, HPX - 12, W, 12);
    drawCentered(ctx, 'CLICK THE MAP OR PRESS {mapview} / {dodge} / ESC TO RESUME', W / 2, HPX - 9, '#c9ced8');
  }

  drawWorld() {
    const ctx = this.ctx, S = this.sprites, p = this.player, t = this.t, lvl = this.lvl;
    const camX = Math.round(this.camX), camY = Math.round(this.camY);
    const sx = this.shake > 0 ? Math.round(rnd(-2, 2)) : 0;
    ctx.fillStyle = this.theme.rockDk;
    ctx.fillRect(0, 0, W, HPX);
    ctx.save();
    ctx.translate(-camX + sx, -camY);

    const c0 = Math.max(0, Math.floor(camX / TILE)), c1 = Math.min(lvl.width - 1, c0 + W / TILE + 1);
    const r0 = Math.max(0, Math.floor(camY / TILE)), r1 = Math.min(lvl.height - 1, r0 + Math.ceil(HPX / TILE) + 1);
    const tiles = this.tiles, grid = this.grid, LW = lvl.width;
    drawBack(this, ctx, camX, camY, W, HPX);
    this.drawUtilityFx();
    for (const [idx, hp] of this.placed) {
      const x = idx % LW, y = (idx / LW) | 0;
      if (x < c0 || x > c1 || y < r0 || y > r1) continue;
      const bx = x * TILE, by = y * TILE;
      ctx.fillStyle = 'rgba(255,240,200,0.18)'; // packed by paw
      ctx.fillRect(bx + 1, by + 1, 14, 1);
      if (hp >= 10) continue;
      const k = 1 - hp / 10;
      ctx.fillStyle = 'rgba(20,12,28,0.65)';
      ctx.fillRect(bx + 5, by + 2, 1, Math.round(12 * k));
      ctx.fillRect(bx + 2, by + 7, Math.round(11 * k), 1);
      ctx.fillRect(bx + 11, by + 9, 1, Math.round(6 * k));
    }
    if (p.dig) {
      const k = Math.min(1, p.dig.t / p.dig.time);
      ctx.fillStyle = 'rgba(20,12,28,0.6)';
      const bx = p.dig.tx * TILE, by = p.dig.ty * TILE;
      ctx.fillRect(bx + 7, by + 2, 1, Math.round(12 * k));
      ctx.fillRect(bx + 3, by + 8, Math.round(10 * k), 1);
      ctx.fillRect(bx + 10, by + 4, 1, Math.round(6 * k));
    }

    const vis = (o) => o.x + 40 > camX && o.x - 40 < camX + W && o.y + 40 > camY && o.y - 40 < camY + HPX;
    if (this.door && vis(this.door)) {
      // drawn small, growing from the floor up as you stand in it
      const d = this.door, k = this.doorScale();
      const cx = d.x + 8, by = d.y + 32;
      const box = (x, y, w, h) => ctx.fillRect(Math.round(cx + (x - 8) * k), Math.round(by - (32 - y) * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
      ctx.fillStyle = '#1a1220';
      box(-2, -2, 20, 34);
      ctx.fillStyle = `rgba(255,210,63,${0.5 + 0.3 * Math.sin(t * (4 + 8 * (this.doorT || 0) / DOOR_TIME))})`;
      box(1, 2, 14, 30);
      ctx.fillStyle = '#ffd23f';
      box(3, 6, 10, 26);
      drawText(ctx, 'EXIT', d.x - 1, Math.round(by - 42 * k) - (d.locked ? 13 : 0), '#ffd23f');
      if (d.locked) { // a big padlock on the locked exit
        const lx = d.x + 3, ly = d.y + 21; // over the small (not yet opening) doorway
        ctx.fillStyle = '#1a1220'; ctx.fillRect(lx - 1, ly - 5, 12, 15);
        ctx.fillStyle = '#c9ced8'; ctx.fillRect(lx + 2, ly - 4, 6, 1); ctx.fillRect(lx + 2, ly - 4, 1, 4); ctx.fillRect(lx + 7, ly - 4, 1, 4);
        ctx.fillStyle = '#8d96a8'; ctx.fillRect(lx, ly, 10, 9);
        ctx.fillStyle = '#1a1220'; ctx.fillRect(lx + 4, ly + 3, 2, 4);
      }
    }
    for (const f of this.flags) {
      if (!vis(f)) continue;
      ctx.fillStyle = '#c9ced8';
      ctx.fillRect(f.x, f.y, 1, 20);
      ctx.fillStyle = f.up ? '#5fd35f' : '#8a5a5a';
      ctx.fillRect(f.x + 1, f.up ? f.y : f.y + 12, 7, 5);
    }
    this.drawStations(ctx);
    for (const c of this.chests) {
      if (!vis(c)) continue;
      if (c.special && !c.open) {
        const [label, col] = c.special === 'map' ? ['MAP', '#7fd8ff'] : c.special === 'golden' ? ['ITEM', '#ffe680'] : ['COMPASS', '#ffd23f'];
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 4);
        ctx.fillStyle = col;
        ctx.fillRect(c.x - 4, c.y - 4, 22, 20);
        ctx.globalAlpha = 1;
        drawText(ctx, label, c.x + 7 - textWidth(label) / 2, c.y - 12, col);
      }
      const gold = c.special === 'golden';
      this.sprite(c.open ? (gold ? S.items.chestGoldOpen : S.items.chestOpen) : (gold ? S.items.chestGold : S.items.chest), c.x - 1, c.y);
      if (c.lock && !c.open) {
        const col = ['', '#c87a3a', '#c9ced8', '#ffd23f'][c.lock], lx = Math.round(c.x + 4), ly = Math.round(c.y + 4);
        ctx.fillStyle = '#1a1220'; ctx.fillRect(lx - 1, ly - 3, 8, 10);
        ctx.fillStyle = col; ctx.fillRect(lx + 1, ly - 2, 4, 1); ctx.fillRect(lx + 1, ly - 2, 1, 3); ctx.fillRect(lx + 4, ly - 2, 1, 3); ctx.fillRect(lx, ly + 1, 6, 5);
        ctx.fillStyle = '#1a1220'; ctx.fillRect(lx + 2, ly + 2, 2, 2);
        if (this.nearLock === c && !this.dialog) drawText(ctx, '{talk}: PICK LOCK', c.x - 14, c.y - 12, '#ffffff');
      }
    }
    for (const k of this.keys) if (!k.taken && vis(k)) {
      // a key buried in dirt stays hidden until it's dug out (Kris)
      if (!this.solidAt(k.x + 5, k.y + 6)) this.sprite(S.items.key, k.x, k.y + Math.sin(t * 4) * 2);
    }
    // wild ingredients, with a little glint so they catch the eye
    for (const f of this.forage) if (!f.taken && vis(f)) {
      this.sprite(S.ingr[f.id], f.x, f.y);
      if (Math.floor(t * 2 + f.tx) % 3 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(f.x) + 6, Math.round(f.y) - 1, 1, 1); }
    }

    const h = this.hostage;
    if (h && vis(h)) {
      if (h.state === 'caged') this.sprite(S.hostages[h.data.id][0], h.x, h.y - 2, true);
      ctx.fillStyle = this.theme.metal;
      ctx.fillRect(h.x - 2, h.y - 4, 28, 2);
      ctx.fillRect(h.x - 2, h.y + 20, 28, 2);
      for (const bx of h.state === 'caged' ? [0, 6, 12, 18, 24] : [0, 24]) ctx.fillRect(h.x - 2 + bx, h.y - 4, 2, 26);
      if (this.nearHostage && !this.dialog) drawText(ctx, '{talk}: TALK', h.x - 2, h.y - 14, '#ffffff');
      else if (h.state === 'caged' && !h.quest) drawText(ctx, '!', h.x + 11, h.y - 12 + Math.sin(t * 5) * 2, '#ffd23f');
    }

    for (const list of [this.turrets, this.hacked]) for (const e of list) {
      if (!vis(e)) continue;
      ctx.save();
      ctx.translate(e.x + 7, e.y + 4);
      ctx.rotate(e.ang);
      ctx.fillStyle = '#2b2e36';
      ctx.fillRect(0, -2, 11, 4);
      ctx.restore();
      this.sprite(list === this.hacked ? S.turretHacked : S.turret, e.x - 1, e.y);
      if (this.nearTurret === e && !this.dialog) drawText(ctx, '{talk}: HACK', e.x - 7, e.y - 14, '#ffffff');
      if (e.flash > 0) { ctx.fillStyle = '#fff'; ctx.fillRect(e.x, e.y + 5, 14, 6); }
    }
    for (const e of this.guards) {
      if (!vis(e)) continue;
      if (e.mode === 'truck') { this.drawTruck(e); continue; }
      if (e.act === 'hidden') continue;
      if ((e.d.rope || e.form === 'rope') && (e.act === 'down' || e.act === 'hang' || e.act === 'up')) {
        // the Marshal's rope from the ceiling to his hands
        ctx.fillStyle = '#8a6a3a';
        ctx.fillRect(Math.round(e.x + e.w / 2), TILE, 2, Math.max(0, Math.round(e.y + 6 - TILE)));
        ctx.fillStyle = '#b8945a';
        for (let ry = TILE; ry < e.y + 6; ry += 4) ctx.fillRect(Math.round(e.x + e.w / 2), ry, 1, 2);
      }
      if (e.laser != null) {
        // sniper laser sight
        const lx = e.x + e.w / 2 + e.dir * 12, ly = e.y + 14;
        ctx.strokeStyle = 'rgba(255,40,40,' + (0.7 + 0.25 * Math.sin(t * 30)) + ')';
        ctx.lineWidth = 1;
        let len = 4;
        while (len < 600 && !this.solidAt(lx + Math.cos(e.laser) * len, ly + Math.sin(e.laser) * len)) len += 4; // stops at walls
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(e.laser) * len, ly + Math.sin(e.laser) * len); ctx.stroke();
      }
      if (this.nearSneak === e && !this.dialog) drawText(ctx, '{talk}: TAKE DOWN', e.x + e.w / 2 - 24, e.y - 18, '#ffffff');
      const fr = e.aim > 0 ? 2 : Math.abs(e.vx) > 1 ? Math.floor(t * (e.d.rush ? 11 : 6)) % 2 : 0;
      const img = S.humans[e.type][fr], sc = e.d.scale || 1;
      if (e.flash > 0) ctx.globalAlpha = 0.5;
      if (e.duck) {
        // crouched behind cover: squash the sprite down onto its feet
        ctx.save();
        ctx.translate(Math.round(e.x + e.w / 2), Math.round(e.y + e.h + 1));
        ctx.scale(e.dir < 0 ? -1 : 1, (e.h + 2) / img.height);
        ctx.drawImage(img, -Math.round(img.width / 2), -img.height);
        ctx.restore();
      } else this.sprite(img, e.x + e.w / 2 - (img.width * sc) / 2, e.y + e.h + 1 - img.height * sc, e.dir < 0, sc);
      ctx.globalAlpha = 1;
      if (e.shield && !e.open) {
        // the King's gold shield, held out in front
        const sx = Math.round(e.x + e.w / 2 + e.dir * 13) - 3, sy = Math.round(e.y + 10), G = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(sx + a, sy + b, w, h); };
        G(0, 0, 6, 20, '#5a3a10'); G(1, 1, 4, 18, '#c8922a'); G(1, 1, 1, 18, '#ffd23f'); G(2, 8, 2, 4, '#a02a3a');
      }
      if (e.hp < e.maxHp && !e.d.boss) {
        ctx.fillStyle = '#20121c';
        ctx.fillRect(Math.round(e.x + e.w / 2 - 7), Math.round(e.y - 9), 14, 2);
        ctx.fillStyle = e.d.tier === 3 ? '#ffd23f' : e.d.tier === 2 ? '#4fa3ff' : '#ff5a4a';
        ctx.fillRect(Math.round(e.x + e.w / 2 - 7), Math.round(e.y - 9), Math.ceil((14 * e.hp) / e.maxHp), 2);
      }
    }
    for (const k of this.pickups) {
      if (!vis(k)) continue;
      const it = k.item, bob = k.onGround ? Math.sin(t * 5 + k.x) : 0;
      if (it.kind === 'gun') {
        const g = GUN[it.gun];
        ctx.fillStyle = g.color;
        ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 6);
        ctx.fillRect(k.x - 5, k.y - 2 + bob, 18, 12);
        ctx.globalAlpha = 1;
        const img = S.weapons[g.id];
        this.sprite(img, k.x + 4 - img.width / 2, k.y + 1 + bob);
      } else if (it.kind === 'ammo') this.sprite(S.ammo[it.gun], k.x - 1, k.y - 1 + bob);
      else if (it.kind === 'armor') this.sprite(S.armor[it.set][it.slot], k.x - 1, k.y - 1 + bob);
      else if (it.kind === 'util') this.sprite(S.items[it.type + 'Util'], k.x, k.y - 1 + bob);
      else if (it.kind === 'ingr') this.sprite(S.ingr[it.id], k.x, k.y + bob);
      else if (it.kind === 'blueprint') this.sprite(S.items.blueprint, k.x - 2, k.y - 1 + bob);
      else if (it.kind === 'item') {
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 6);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(Math.round(k.x) - 4, Math.round(k.y + bob) - 4, 16, 16);
        ctx.globalAlpha = 1;
        this.sprite(S.itemIcons[it.id] || S.items.itemOrb, k.x - 3, k.y - 3 + bob);
      }
      else if (it.kind === 'fmj') {
        ctx.fillStyle = '#1a1220';
        ctx.fillRect(k.x + 1, k.y - 1 + bob, 5, 10);
        ctx.fillStyle = '#d0a040';
        ctx.fillRect(k.x + 2, k.y + 3 + bob, 3, 5);
        ctx.fillStyle = '#ffe08a';
        ctx.fillRect(k.x + 2, k.y + bob, 3, 3);
      }
      else this.sprite(it.kind === 'scrap' ? S.items.scrap : S.items.heart, k.x - 1, k.y - 1 + bob);
    }
    this.drops.drawLevel(ctx, vis);
    if (this.helper) {
      const h = this.helper, fr = h.id === 'rabbit' && !h.onGround ? 3 : 1 + (Math.floor(t * 12) % 2), img = S.hostages[h.id][fr];
      this.sprite(img, h.x + h.w / 2 - img.width / 2, h.y + h.h - img.height + 1, h.dir < 0);
    }
    this.followers.forEach((f, i) => {
      const fr = Math.abs(f.vx) > 10 ? 1 + (Math.floor(t * 8 + i) % 2) : 0;
      this.sprite(S.hostages[f.id][fr], f.x + 5 - 12, f.y + Math.sin(t * 3 + i) * 2, f.face < 0);
    });
    if (this.coop) for (const q of this.coop.mates.values()) if (vis(q)) this.drawHero(q, this.playerFrames(q.worn, ANIMALS[q.animal]), q.gun, q.aim, q.full);
    if (this.state !== 'dead' && !(p.inv > 0 && p.dodgeT <= 0 && Math.floor(t * 20) % 2)) this.drawHero(p, this.playerFrames(), this.run.gun, this.aim ?? (p.face > 0 ? 0 : Math.PI), this.gear?.full);
    drawCases(ctx, this.cases);
    drawPuffs(ctx, this.puffs);
    for (const q of this.particles) {
      ctx.fillStyle = q.color;
      ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
    }
    drawFront(this, ctx, camX, camY, W, HPX);
    // secret rooms look like blank (solid) rooms until a brick of theirs is shot out
    for (const sc of this.lvl.secrets || []) {
      if (sc.open || (sc.open = sc.door.some(([x, y]) => this.tile(x, y) !== T.SECRET))) continue;
      const x0 = (sc.cell % this.lvl.cols) * CW * TILE, y0 = Math.floor(sc.cell / this.lvl.cols) * CH * TILE;
      if (x0 > camX + W || x0 + CW * TILE < camX || y0 > camY + HPX || y0 + CH * TILE < camY) continue;
      ctx.fillStyle = this.theme.rockDk;
      ctx.fillRect(x0 + TILE, y0 + TILE, (CW - 1) * TILE, (CH - 1) * TILE);
    }
    this.coop?.drawLabels(ctx);
    for (const q of this.popups) drawCentered(ctx, q.text, q.x, q.y, q.color);
    for (const q of this.iconPops) { // "+1" next to the ingredient's icon
      this.sprite(S.ingr[q.id], q.x - 9, q.y - 2);
      drawText(ctx, `+${q.n}`, Math.round(q.x + 1), Math.round(q.y), INGREDIENT[q.id].color);
    }
    if (input.down('far') && mouse.active && !this.mapView && this.run.dirt > 0) {
      // F (or Shift) held: outline where a far block would land (green ok, red not)
      const tx = Math.floor((mouse.x + camX) / TILE), ty = Math.floor((mouse.y + camY) / TILE);
      const ok = this.tile(tx, ty) === T.AIR && Math.hypot(tx * TILE + 8 - (p.x + 5), ty * TILE + 8 - (p.y + 7)) <= TILE * 4;
      ctx.strokeStyle = ok ? '#9cf0a0' : '#ff6b81';
      ctx.strokeRect(tx * TILE + 0.5, ty * TILE + 0.5, TILE - 1, TILE - 1);
    }
    if (this.mapView) {
      // rooms you haven't been to stay dark (the map chest shows their walls faintly)
      const rw = CW * TILE, rh = CH * TILE, cols = lvl.cols;
      for (let ry = Math.floor(camY / rh); ry * rh < camY + HPX; ry++)
        for (let rx = Math.floor(camX / rw); rx * rw < camX + W; rx++) {
          const i = ry * cols + rx;
          if (rx >= cols || i >= this.visited.length || this.visited[i]) continue;
          ctx.fillStyle = this.hasMap && !this.hiddenCell?.has(i) ? 'rgba(10,4,14,0.72)' : '#0a040e';
          ctx.fillRect(rx * rw, ry * rh, rw, rh);
        }
      if (this.hasCompass && this.door) {
        ctx.strokeStyle = '#ffd23f';
        ctx.strokeRect(this.door.x - 3.5, this.door.y - 3.5, 23, 39);
      }
    }
    ctx.restore();

    if (this.theme.t > 0.25) {
      ctx.fillStyle = '#ff8a3d';
      for (const e of this.embers) ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
    }
    // darkness closes in on later levels
    const light = this.mapView ? 0 : this.theme.light * (this.items?.light ?? 1);
    if (!this.mapView) drawLight(this, ctx, camX, camY, W, HPX, light);
    // bullets go on top of the darkness: no glow, but always easy to see
    ctx.save();
    ctx.translate(-camX + sx, -camY);
    if (!this.mapView) this.coop?.drawStreams(ctx, W, HPX); // the light between teammates, under the bullets
    if (p.hook && !p.down) drawHook(ctx, p.x + p.w / 2, p.y + p.h / 2, p.hook);
    this.drawRounds(ctx);
    ctx.restore();
    ctx.save();
    ctx.translate(-camX + sx, -camY);
    for (const [r, rgb, off] of this.routes()) this.drawRoute(r, rgb, off); // above the darkness, so the route stays readable
    ctx.restore();
  }

  // Everything that flies out of a gun (world space).
  drawRounds(ctx) {
    for (const b of this.bullets) {
      const bx = Math.round(b.x), by = Math.round(b.y);
      if (b.splash) {
        ctx.fillStyle = '#5f6f4a';
        ctx.fillRect(bx - 4, by - 2, 8, 4);
        ctx.fillStyle = '#ffb030';
        ctx.fillRect(b.vx > 0 ? bx - 6 : bx + 4, by - 1, 2, 2);
        continue;
      }
      if (b.kind === 'bag') {
        ctx.fillStyle = '#22252c';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
        ctx.fillStyle = '#3a3e48';
        ctx.fillRect(bx - 1, by - 5, 2, 2);
        continue;
      }
      if (b.kind === 'shell') {
        ctx.fillStyle = '#4f5a32';
        ctx.fillRect(bx - 2, by - 2, 5, 5);
        ctx.fillStyle = '#ffb030';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
        continue;
      }
      drawBullet(ctx, b);
    }
  }

  // Grenades in flight, blast flashes and lingering mustard gas (world space).
  drawUtilityFx() {
    const ctx = this.ctx, S = this.sprites, t = this.t;
    for (const c of this.clouds) {
      const k = c.t / c.max;
      for (const [x, y] of c.tiles) {
        const px = x * TILE, py = y * TILE;
        if (c.type === 'gas') {
          ctx.fillStyle = `rgba(184,200,64,${0.3 + 0.08 * Math.sin(t * 3 + x + y) * Math.min(1, c.t)})`;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = `rgba(220,230,120,${0.18 * Math.min(1, c.t)})`;
          ctx.fillRect(px + ((x * 5 + Math.floor(t * 4)) % 10), py + ((y * 7 + Math.floor(t * 3)) % 10), 5, 4);
        } else {
          ctx.fillStyle = c.type === 'frag' ? `rgba(255,150,40,${0.55 * k})` : `rgba(255,255,220,${0.6 * k})`;
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
    }
    for (const g of this.grenades) {
      const img = S.items[g.type + 'Util'];
      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));
      ctx.rotate(g.spin);
      ctx.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
      ctx.restore();
      if (g.fuse < 0.4 && Math.floor(t * 20) % 2) { ctx.fillStyle = '#ff4057'; ctx.fillRect(Math.round(g.x) - 1, Math.round(g.y) - 6, 2, 2); }
    }
    // stars over anyone stunned
    const stars = (b) => {
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = i % 2 ? '#ffd23f' : '#ffffff';
        ctx.fillRect(Math.round(b.x + b.w / 2 + Math.cos(a) * 7) - 1, Math.round(b.y - 6 + Math.sin(a) * 2), 2, 2);
      }
    };
    for (const e of this.guards) if (e.stun > 0) stars(e);
    if (this.player.stun > 0) stars(this.player);
  }

  // Freed prisoners: small icons under the top bar. A newly freed one crawls
  // there from its cage first.
  drawBand() {
    const ctx = this.ctx, S = this.sprites, run = this.run, now = performance.now();
    const slot = (i) => ({ x: 4 + i * 14, y: 28 });
    const crawling = new Set();
    this.crawlers = (this.crawlers || []).filter((c) => now - c.t0 < 1500);
    for (const c of this.crawlers) crawling.add(c.id);
    run.companions.forEach((id, i) => {
      if (crawling.has(id)) return;
      const q = slot(i);
      ctx.fillStyle = 'rgba(20,12,28,0.55)';
      ctx.fillRect(q.x - 1, q.y - 1, 14, 14);
      if (this.helpUsed) ctx.globalAlpha = 0.45;
      this.sprite(S.hostages[id][0], q.x, q.y, false, 0.5);
      ctx.globalAlpha = 1;
    });
    if (run.companions.length && !this.helpUsed && this.lvl && !this.lvl.puzzle) drawText(ctx, '{help}', 6 + run.companions.length * 14, 32, '#ffffff');
    for (const c of this.crawlers) {
      const k = Math.min(1, (now - c.t0) / 1500), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const q = slot(run.companions.indexOf(c.id));
      const sx = c.x - this.camX, sy = c.y - this.camY;
      const x = sx + (q.x - sx) * e, y = sy + (q.y - sy) * e - Math.abs(Math.sin(k * Math.PI * 7)) * 4 * (1 - k);
      const fr = 1 + (Math.floor(now / 90) % 2); // scrabbling legs
      this.sprite(S.hostages[c.id][fr], x, y, q.x < sx, 1 - 0.5 * e);
    }
  }

  drawHud() {
    const ctx = this.ctx, S = this.sprites, p = this.player, run = this.run;
    ctx.fillStyle = 'rgba(20,12,28,0.55)';
    ctx.fillRect(0, 0, W, 26);
    for (let i = 0; i < this.maxHp; i++) {
      ctx.drawImage(i + 1 <= p.hp ? S.items.heart : S.items.heartEmpty, 4 + i * 10, 3);
      if (i < p.hp && i + 1 > p.hp) ctx.drawImage(S.items.heart, 0, 0, 5, 8, 4 + i * 10, 3, 5, 8); // half heart
    }
    this.drawBand();
    let x = 4;
    drawText(ctx, `x${run.lives}`, x, 16, '#ffffff');
    x += 18;
    ctx.drawImage(S.items.scrap, x, 14);
    drawText(ctx, String(run.scrap), x + 12, 16, '#c9ced8');
    x += 32;
    ctx.fillStyle = this.theme.dirt;
    ctx.fillRect(x, 15, 7, 7);
    ctx.fillStyle = 'rgba(255,240,200,0.35)';
    ctx.fillRect(x, 15, 7, 1);
    drawText(ctx, `${run.dirt}`, x + 10, 16, '#e0c090');
    x += 22;
    const shots = run.guns[run.gun].fmj || 0; // FMJ shots left in this gun
    if (run.fmj > 0 || shots) {
      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(x + 1, 14, 3, 3);
      ctx.fillStyle = '#d0a040';
      ctx.fillRect(x + 1, 17, 3, 5);
      const text = shots ? `${run.fmj} (${shots} SHOTS)` : `${run.fmj}`;
      drawText(ctx, text, x + 7, 16, '#ffe08a');
      x += Math.max(18, textWidth(text) + 12);
    }
    if (run.util && run.utility[run.util] > 0) {
      const u = UTILITY[run.util];
      ctx.drawImage(S.items[run.util + 'Util'], x, 14);
      drawText(ctx, `${run.utility[run.util]}`, x + 9, 16, u.color);
      x += 20;
    }
    if (this.keysHeld.size > this.openedGates.size) { ctx.drawImage(S.items.key, x, 15); x += 14; }
    const hq = this.hostage?.quest;
    if (hq && this.hostage.state === 'caged' && hq.got > 0) { // troop job progress (was in the status box)
      const jt = `JOB ${hq.got}/${hq.need}`;
      drawText(ctx, jt, x, 16, '#9cf0a0');
      x += textWidth(jt) + 8;
    }
    for (const b of run.buffs) { // potions running, with seconds left
      ctx.drawImage(S.brew[b.id], x, 13);
      drawText(ctx, `${Math.ceil(b.t)}`, x + 12, 16, RECIPE[b.id].color);
      x += 26;
    }
    const c = this.coords();
    const g = this.gun, st = run.guns[run.gun];
    const mode = g.fire === 'burst' ? (run.fireMode === 'burst' ? ' BURST' : ' SEMI') : '';
    const ammo = run.infinite?.[run.gun] ? 'UNLIMITED' : p.reload ? 'RELOADING' : `${st.mag}/${magSize(run, run.gun)} | ${run.ammo[run.gun] || 0}`;
    const gunText = `${shortName(g.id)}${mode}  ${ammo}`;
    drawText(ctx, gunText, W - 4 - textWidth(gunText), 4, st.mag === 0 && !p.reload ? '#ff6b81' : g.color);
    if (p.reload) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(Math.round(p.x - this.camX) - 3, Math.round(p.y - this.camY) - 8, 16, 3);
      ctx.fillStyle = g.color;
      ctx.fillRect(Math.round(p.x - this.camX) - 3, Math.round(p.y - this.camY) - 8, Math.round(16 * p.reload.t / p.reload.time), 3);
    }
    const pos = `${this.levelLabel}  X ${c.x}  Y ${c.y}`;
    const sc = `SCORE ${run.score}`;
    drawText(ctx, sc, W / 2 - textWidth(sc) / 2, 4, '#ffd23f');
    const tm = clock(this.levelTime);
    drawText(ctx, tm, W / 2 - textWidth(tm) / 2, 16, '#ffffff');
    if (this.boss) {
      const bw = Math.min(200, W - 120), bx = Math.round(W / 2 - bw / 2);
      ctx.fillStyle = '#20121c';
      ctx.fillRect(bx - 1, HPX - 14, bw + 2, 6);
      ctx.fillStyle = '#ff4057';
      ctx.fillRect(bx, HPX - 13, Math.ceil((bw * this.boss.hp) / this.boss.maxHp), 4);
      // the King changes style at these marks
      if (this.boss.d.king) for (const k of KING.at) { ctx.fillStyle = '#20121c'; ctx.fillRect(bx + Math.round(bw * k), HPX - 13, 1, 4); }
      drawCentered(ctx, this.boss.d.name.toUpperCase(), W / 2, HPX - 22, '#ffd23f');
    }
    drawText(ctx, pos, W - 4 - textWidth(pos), 16, '#ffffff');
    if (this.hasCompass && this.door) {
      // compass needle toward the exit
      const ang = Math.atan2(this.door.y + 16 - (p.y + 7), this.door.x + 8 - (p.x + 5));
      const cx = W - 16 - textWidth(pos) - 10, cy = 18;
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 7; i++) ctx.fillRect(Math.round(cx + Math.cos(ang) * i), Math.round(cy + Math.sin(ang) * i), 2, 2);
      ctx.fillStyle = '#ff4057';
      ctx.fillRect(Math.round(cx + Math.cos(ang) * 7) - 1, Math.round(cy + Math.sin(ang) * 7) - 1, 3, 3);
    }
    this.coop?.drawHud(ctx, W, HPX);
    if (this.banner && this.banner.t > 0) {
      ctx.globalAlpha = Math.min(1, this.banner.t);
      drawCentered(ctx, this.banner.text, W / 2, 60, '#ffffff', 3);
      drawCentered(ctx, this.banner.sub, W / 2, 84, '#ffd23f', 2);
      ctx.globalAlpha = 1;
    }
    if (this.dialog) drawCentered(ctx, this.dialog.title ? 'Choose in the box below' : 'Talking: choose in the box below', W / 2, HPX - 12, '#ffd23f');
    if (this.tip) {
      // a small info window (fades out at the end)
      const tp = this.tip, lines = tp.text, bw = Math.max(...lines.map((l) => textWidth(l))) + 16, bh = 22 + lines.length * 10;
      const bx = Math.round(W / 2 - bw / 2), by = HPX - bh - 22;
      ctx.globalAlpha = Math.min(1, tp.t);
      ctx.fillStyle = 'rgba(20,12,28,0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#ffd23f';
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      drawCentered(ctx, tp.title, W / 2, by + 5, '#ffd23f');
      lines.forEach((l, i) => drawCentered(ctx, l, W / 2, by + 18 + i * 10, '#ffffff'));
      ctx.globalAlpha = 1;
    }
    if (run.dev) {
      const t = `DEV  P FREE ROAM ${run.noclip ? 'ON' : 'OFF'}  I INVINCIBLE ${run.god ? 'ON' : 'OFF'}`;
      drawText(ctx, t, W - 4 - textWidth(t), 28, '#7fd8ff');
    }
  }

  panel(title, lines = []) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(20,12,28,0.8)';
    ctx.fillRect(0, 70, W, 40 + lines.length * 10);
    drawCentered(ctx, title, W / 2, 80, '#ffffff', 2);
    lines.forEach((l, i) => drawCentered(ctx, l, W / 2, 98 + i * 10, '#c9ced8'));
  }

  drawClear() {
    const run = this.run;
    const seen = this.visited.reduce((s, v) => s + v, 0);
    this.panel(`${this.levelLabel} cleared!`, [
      `Clear time: ${clock(this.clearTime, true)}${!this.clearBest ? '' : this.clearBest.beat ? (this.clearBest.first ? '  (first time on the board)' : `  NEW BEST! (was ${clock(this.clearBest.old, true)})`) : `  (best ${clock(this.clearBest.old, true)})`}`,
      `Enemies: ${this.kills}   Loot: ${this.found}   Rooms: ${seen}/${this.visited.length}`,
      run.daily ? `Score: ${run.score}. Come back tomorrow for a new one.` : run.coop ? `Score: ${run.score}. Everyone keeps what they found.` : `Score: ${run.score}. Back to the map to pick your next stop.`,
      this.timer <= 0.8 ? '' : !this.coop || this.coop.host ? `Press Enter or click${this.coop ? ' to go on together' : ''}` : 'Waiting for the host to go on',
    ]);
  }

  drawTitleBackdrop() {
    const ctx = this.ctx;
    ctx.fillStyle = this.sky;
    ctx.fillRect(0, 0, W, HPX);
    ctx.drawImage(this.orb, W - 110, 14);
    const bw = this.backdrop.far.width, lift = 272 - HPX;
    for (const [img, k] of [[this.backdrop.far, 0.15], [this.backdrop.mid, 0.4]]) {
      const off = -Math.round((this.titleScroll * k) % bw);
      for (let x = off; x < W; x += bw) ctx.drawImage(img, x, -lift);
    }
    for (let x = 0; x < W; x += TILE) {
      ctx.drawImage(this.titleTiles[9], x, HPX - 48);
      ctx.drawImage(this.titleTiles[2], x, HPX - 32);
      ctx.drawImage(this.titleTiles[2], x, HPX - 16);
    }
  }

  drawTitle() {
    const ctx = this.ctx;
    this.drawTitleBackdrop();
    ctx.fillStyle = 'rgba(20,12,28,0.55)';
    ctx.fillRect(0, 18, W, 82);
    drawCentered(ctx, 'Last Stronghold', W / 2, 26, '#ffd23f', 4, '#5a2a10');
    drawCentered(ctx, 'After fifty years of war, the animals have', W / 2, 54, '#ffffff');
    drawCentered(ctx, "breached humanity's final fortress.", W / 2, 64, '#ffffff');
    if (Math.floor(this.t * 2) % 2) drawCentered(ctx, 'Press Enter or click', W / 2, 80, '#ffd23f', 2);
    drawText(ctx, '{dig}: PLAY TOGETHER ONLINE', 4, HPX - 10, '#9cf0a0');
    drawText(ctx, '{right}: DEV MENU', W - 4 - textWidth('{right}: DEV MENU'), HPX - 10, '#9a93a8');
    const guns = ['revolver', 'arburst', 'mg', 'hunting', 'rockets'];
    ANIMALS.forEach((a, i) => this.critter(this.sprites.animals[a.id], 0, W / 2 - 140 + i * 56 + 4, HPX - 96, false, guns[i], 2));
  }

  // Typed text for the dev password (letters and digits only).
  onType(e) {
    if (this.state === 'coop') return this.coop.onType(e);
    if (this.state !== 'devpass') return;
    if (e.key === 'Backspace') this.devTyped = this.devTyped.slice(0, -1);
    else if (e.key.length === 1 && /[a-z0-9]/i.test(e.key) && this.devTyped.length < 16) this.devTyped += e.key.toLowerCase();
  }

  // Dev menu: jump straight to any phase and stop on the world map.
  updateDev() {
    const dv = this.dev, rows = 5;
    if (input.hit('back')) { this.state = 'title'; return; }
    if (input.navUp()) dv.row = (dv.row + rows - 1) % rows;
    if (input.navDown()) dv.row = (dv.row + 1) % rows;
    const d = (input.navRight() ? 1 : 0) - (input.navLeft() ? 1 : 0);
    if (d) {
      if (dv.row === 0) dv.phase = ((dv.phase - 1 + d + PHASE_COUNT) % PHASE_COUNT) + 1;
      if (dv.row === 1) dv.stop = (dv.stop + d + DEV_STOPS.length) % DEV_STOPS.length;
      if (dv.row === 2) this.sel = (this.sel + d + ANIMALS.length) % ANIMALS.length;
      if (dv.row === 3) dv.sandbox = !dv.sandbox;
      sfx('select');
    }
    if (input.go()) { // Enter or Space starts from any line
      const id = DEV_STOPS[dv.stop];
      this.newRun(this.sel);
      const run = this.run;
      run.phase = dv.phase;
      run.dev = true;
      // something to test brewing and gunsmithing with
      run.scrap = 500;
      for (const ig of INGREDIENTS) run.ingr[ig.id] = 6;
      run.blueprints = ['hookshot', rollGun({ level: 6 }), rollGun({ level: 12, minClass: 'rifle' })];
      this.devJump(dv.phase, id, dv.sandbox);
    }
  }

  drawDev() {
    const ctx = this.ctx;
    this.drawTitleBackdrop();
    ctx.fillStyle = 'rgba(20,12,28,0.8)';
    ctx.fillRect(0, 0, W, HPX);
    drawCentered(ctx, 'Dev menu', W / 2, 14, '#7fd8ff', 2);
    if (this.state === 'devpass') {
      drawCentered(ctx, 'Type the password, then press Enter', W / 2, 60, '#ffffff');
      drawCentered(ctx, '*'.repeat(this.devTyped.length) + (Math.floor(this.t * 2) % 2 ? '_' : ' '), W / 2, 80, '#ffd23f', 2);
      if (this.devMsg) drawCentered(ctx, this.devMsg, W / 2, 104, '#ff6b81');
      drawCentered(ctx, 'Esc to go back', W / 2, HPX - 20, '#9a93a8');
      return;
    }
    const dv = this.dev, id = DEV_STOPS[dv.stop];
    const rows = [
      `Phase: ${dv.phase} ${phaseName(dv.phase)}`,
      `Stop: ${devStopName(dv.phase, id)}`,
      `Animal: ${ANIMALS[this.sel].name}`,
      `Go to: ${dv.sandbox ? 'Sandbox (outside that stop)' : 'Level'}`,
      'Start',
    ];
    rows.forEach((r, i) => drawCentered(ctx, (i === dv.row ? '> ' : '') + r + (i === dv.row ? ' <' : ''), W / 2, 44 + i * 20, i === dv.row ? '#ffd23f' : '#ffffff', i === 4 ? 2 : 1));
    drawCentered(ctx, 'In a dev run, {devjump} jumps to any phase and stop, {sandbox} to the sandbox', W / 2, HPX - 32, '#7fd8ff');
    drawCentered(ctx, '{up}/{down} pick a line, {left}/{right} change it, Enter or {dodge} to start, Esc back', W / 2, HPX - 20, '#9a93a8');
  }

  drawSelect() {
    const ctx = this.ctx;
    this.drawTitleBackdrop();
    ctx.fillStyle = 'rgba(20,12,28,0.7)';
    ctx.fillRect(0, 0, W, HPX);
    drawCentered(ctx, 'Choose your animal', W / 2, 8, '#ffd23f', 2);
    const gap = Math.min(96, (W - 20) / 5);
    ANIMALS.forEach((a, i) => {
      const cx = W / 2 + (i - 2) * gap, on = i === this.sel;
      const fr = on ? 1 + (Math.floor(this.t * 8) % 2) : 0;
      if (on) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(cx - 30, 28, 60, 2);
        ctx.fillRect(cx - 30, 86, 60, 2);
      }
      this.critter(this.sprites.animals[a.id], fr, cx - 24, 34, false, STARTER, 2);
      drawCentered(ctx, a.name, cx, 91, on ? '#ffd23f' : '#9a93a8');
    });
    const a = ANIMALS[this.sel];
    drawCentered(ctx, a.guide.style, W / 2, 101, '#ffffff');
    drawCentered(ctx, a.ability, W / 2, 111, '#9cf0a0');
    const bx = W / 2 - 70;
    SKILLS.forEach((s, i) => {
      const y = 124 + i * 11, v = a.skills[s.id];
      drawText(ctx, s.name, bx - 70, y, '#c9ced8');
      drawText(ctx, String(v), bx - 12, y, s.color);
      ctx.fillStyle = '#3a3346';
      ctx.fillRect(bx, y, 140, 5);
      ctx.fillStyle = s.color;
      ctx.fillRect(bx, y, 14 * v, 5);
    });
    drawCentered(ctx, '{left}/{right} or arrows to choose (more about it in the side panel)', W / 2, 189, '#ffffff');
    drawCentered(ctx, 'Enter, {dodge} or click to start', W / 2, 199, '#ffffff');
    const b = best().daily[today()];
    drawCentered(ctx, `{up}: daily dungeon, ${dayName(today())}${b ? ` (your best ${clock(b.t, true)})` : ''}     Double-tap {down}: practice room`, W / 2, 209, '#9cf0a0');
  }

  // Play together (src/coop.js). code: from an invite link.
  openCoop(code) {
    this.coop?.leave();
    this.intro = null;
    this.coop = new Coop(this);
    this.state = 'coop';
    sfx('select');
    if (code) this.coop.join(code);
    this.changed();
  }

  rollCredits() {
    this.credits = new Credits(this);
    this.state = 'credits';
    this.changed();
  }

  drawWon() {
    const ctx = this.ctx;
    ctx.fillStyle = '#1a0a14';
    ctx.fillRect(0, 0, W, HPX);
    drawCentered(ctx, 'The stronghold has fallen', W / 2, 50, '#ffd23f', 3);
    drawCentered(ctx, 'After fifty years, the animals rule the world.', W / 2, 86, '#ffffff');
    drawCentered(ctx, `Final score: ${this.run.score}`, W / 2, 108, '#ffd23f', 2);
    if (this.run.time && this.runRecord) drawCentered(ctx, `Time in dungeons: ${clock(this.run.time)}${this.runRecord.beat ? '  A NEW BEST!' : `  (best ${clock(this.runRecord.old)})`}`, W / 2, 122, '#9cf0a0');
    this.critter(this.playerFrames(), Math.floor(this.t * 4) % 2 ? 0 : 3, W / 2 - 24, 132, false, this.run.gun, 2);
    if (this.timer > 1.5) drawCentered(ctx, 'Press Enter or click', W / 2, HPX - 16, '#c9ced8');
  }

  // The world map: five stops on forking paths, drawn in the phase's colours.
  drawMapScreen() {
    const ctx = this.ctx, run = this.run, t = this.t;
    this.sandbox.draw(ctx, W, HPX);
    // header and footer
    ctx.fillStyle = 'rgba(20,12,28,0.6)';
    ctx.fillRect(0, 0, W, 22);
    ctx.fillRect(0, HPX - 20, W, 20);
    drawText(ctx, `PHASE ${run.phase}: ${phaseName(run.phase).toUpperCase()}`, 6, 4, '#ffd23f', 1);
    drawText(ctx, PHASES[run.phase - 1].sub, 6, 12, '#e8e0d0');
    const sc = `SCORE ${run.score}`;
    drawText(ctx, sc, W - 6 - textWidth(sc), 4, '#ffd23f');
    // lives and scrap (moved here from the old status box)
    const lt = `x${run.lives}`, st = String(run.scrap), mx = Math.round(W / 2 - (12 + textWidth(lt) + 14 + 12 + textWidth(st)) / 2);
    ctx.drawImage(this.sprites.items.heart, mx, 7);
    drawText(ctx, lt, mx + 11, 8, '#ffffff');
    ctx.drawImage(this.sprites.items.scrap, mx + 11 + textWidth(lt) + 14, 7);
    drawText(ctx, st, mx + 11 + textWidth(lt) + 26, 8, '#c9ced8');
    for (let i = 0; i < PHASE_COUNT; i++) {
      ctx.fillStyle = i < run.phase - 1 ? '#5ad24a' : i === run.phase - 1 ? '#ffd23f' : '#4a2f48';
      ctx.fillRect(W - 6 - (PHASE_COUNT - i) * 8, 13, 6, 5);
    }
    const fun = this.sandbox.fun;
    drawText(ctx, fun.hint || this.coop && '{move} to walk, {talk} at a door or next to someone. Dungeons: everyone to the door. Esc to leave' || "{move} to walk, {dodge} to roll. {talk} at a door to go in, or next to someone to talk", 6, HPX - 16, fun.hint ? '#8ad0ff' : '#c9ced8');
    const goal = run.phase === PHASE_COUNT ? 'The king waits at the end' : `Beat the Gate dungeon and ${ENEMIES[PHASE_BOSS[run.phase - 1]].name}`;
    drawText(ctx, goal, 6, HPX - 8, '#9cf0a0');
    if (textWidth(goal) + textWidth(fun.tally) + 24 < W) drawText(ctx, fun.tally, W - 6 - textWidth(fun.tally), HPX - 8, '#8ad0ff');
    if (this.state === 'shop') {
      ctx.fillStyle = 'rgba(20,12,28,0.7)';
      ctx.fillRect(W / 2 - 70, 40, 140, 100);
      this.sprite(this.sprites.hostages[SHOPKEEPER.id][Math.floor(t * 2) % 2 ? 0 : 3], W / 2 - 24, 52, false, 2);
      drawCentered(ctx, `${SHOPKEEPER.name}'s shop`, W / 2, 46, '#ffd23f');
      drawCentered(ctx, 'Choose in the box below', W / 2, 128, '#c9ced8');
    }
  }

  drawOver() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0b0710';
    ctx.fillRect(0, 0, W, HPX);
    drawCentered(ctx, 'Game over', W / 2, 70, '#ff5a4a', 4);
    drawCentered(ctx, `You reached ${this.levelLabel || 'the map'} in ${phaseName(this.run.phase)}`, W / 2, 100, '#ffffff');
    drawCentered(ctx, `Score: ${this.run.score}`, W / 2, 116, '#ffd23f', 2);
    if (this.timer > 0.8) drawCentered(ctx, 'Press Enter or click', W / 2, 140, '#c9ced8');
  }
}

