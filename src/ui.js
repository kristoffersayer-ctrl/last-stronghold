// The panels around the game screen: game log / dialogue box (bottom left),
// tabbed side panel (inventory, equipment, skills, settings) and a status box.
import { HOOK, HOOK_NAME } from './hookshot.js';
import { ANIMALS, HOSTAGES, SHOPKEEPER } from './animals.js';
import { ITEM, ITEMS } from './items.js';
import { INGREDIENTS, RECIPE, RECIPES } from './arcana.js';
import { GUNS, GUN, CLASSES, SLOT_CLASSES, SLOT_LABELS, slotOf, maxAmmo, magSize, dps, extCost, shortName } from './loot.js';
import { phaseName, PHASES } from './theme.js';
import { best, dayName } from './records.js';
import { SETS, SLOTS, SLOT_NAMES, SET_IDS, SPARE_MAX, pieceName, gearStats } from './armor.js';
import { TILE, CW, CH } from './levelgen.js';
import { W as VIEW_W, HPX } from './game.js';
import { toggleMute, isMuted, sfx, volume, setVolume } from './sfx.js';
import { meow } from './cat.js';
import { hue } from './rainbow.js';
import { toggleMusic, musicOn } from './music.js';
import { SCHEMES, labels, split, schemeId, setScheme, bind, keyName, keyText, usable, mouseCode } from './keys.js';
import { grabKey, input } from './input.js';
import { toggleStreams, streamsOn } from './coop.js';
import { drawTabIcons } from './tabicons.js';
import { drawSkillIcons, drawSupplyIcons } from './skillicons.js';
import { SKILLS, XP_TABLE, MAX_LEVEL, PERK, levelFor } from './skills.js';
import { UTILITY, UTIL_IDS, UTIL_MAX } from './utility.js';

const GW = () => VIEW_W; // the game view's current width

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const MAX_LOG = 80;

// Options > Display > Appearance. Each look sets the page colours (index.html) and the minimap's.
export const LOOKS = {
  gray: { name: 'Dark gray', swatch: '#30302e', map: { bg: '#1f1e1d', unseen: '#3d3d3a', room: '#8a8984' } },
  purple: { name: 'Purple', swatch: '#300a22', map: { bg: '#1a0714', unseen: '#4a2f48', room: '#8a6a88' } },
};
const lookNow = () => LOOKS[document.documentElement.dataset.look] || LOOKS.gray;
function setLook(id) {
  if (!LOOKS[id]) return;
  document.documentElement.dataset.look = id;
  try { localStorage.setItem('ls-look', id); } catch { /* storage blocked: the look lasts until reload */ }
}

export class UI {
  constructor(game) {
    this.g = game;
    this.dirty = true;
    this.tab = 'inventory';
    this.picked = -1;
    this.confirmQuit = false;
    this.logEl = $('log');
    this.dialogEl = $('dialog');
    this.bodyEl = $('tab-body');
    this.statusEl = $('status');
    this.gunUrls = {};
    for (const [k, c] of Object.entries(game.sprites.weapons)) this.gunUrls[k] = c.toDataURL();
    this.ingrUrls = {};
    for (const [k, c] of Object.entries(game.sprites.ingr)) this.ingrUrls[k] = c.toDataURL();
    this.brewUrls = {};
    for (const [k, c] of Object.entries(game.sprites.brew)) this.brewUrls[k] = c.toDataURL();
    this.itemUrls = {};
    for (const [k, c] of Object.entries(game.sprites.itemIcons)) this.itemUrls[k] = c.toDataURL();
    this.armorUrls = {};
    for (const set of SET_IDS) for (const slot of SLOTS) this.armorUrls[set + slot] = game.sprites.armor[set][slot].toDataURL();
    this.mapUrl = game.sprites.items.mapIcon.toDataURL();
    this.utilUrls = Object.fromEntries(UTIL_IDS.map((id) => [id, game.sprites.items[id + 'Util'].toDataURL()]));
    this.compassUrl = game.sprites.items.compassIcon.toDataURL();
    this.map = $('minimap');
    this.mapCtx = this.map.getContext('2d');
    // the minimap follows you; hover it and move the mouse to scrub across the whole level
    this.scrub = null;
    const scrubAt = (e) => {
      const r = this.map.getBoundingClientRect();
      this.scrub = { fx: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), fy: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
      this.mapDirty = true;
    };
    this.map.addEventListener('pointermove', scrubAt);
    this.map.addEventListener('pointerleave', () => { this.scrub = null; this.mapDirty = true; });
    // scroll over the minimap to zoom in on the rooms (it stays zoomed until you scroll back out)
    this.zoom = 1;
    const ZOOMS = [1, 1.5, 2, 3, 4, 6];
    this.map.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!e.deltaY) return;
      const i = ZOOMS.indexOf(this.zoom);
      this.zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + (e.deltaY < 0 ? 1 : -1)))];
      scrubAt(e);
    }, { passive: false });
    // click the minimap to pause and look around the level on the big screen
    this.map.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      game.toggleMapView();
    });
    new ResizeObserver(() => {
      const w = Math.max(40, Math.round(this.map.clientWidth)), h = Math.max(24, Math.round(this.map.clientHeight));
      if (w !== this.map.width || h !== this.map.height) { this.map.width = w; this.map.height = h; this.mapDirty = true; }
    }).observe(this.map);
    this.portraits = {};
    for (const a of ANIMALS) this.portraits[a.id] = game.sprites.animals[a.id][0].toDataURL();
    for (const h of [...HOSTAGES, SHOPKEEPER]) this.portraits[h.id] = game.sprites.hostages[h.id][0].toDataURL();

    this.skillIcons = Object.fromEntries(Object.entries(drawSkillIcons()).map(([k, c]) => [k, c.toDataURL()]));
    this.skillSel = 'attack';
    this.supplyUrls = Object.fromEntries(Object.entries(drawSupplyIcons()).map(([k, c]) => [k, c.toDataURL()]));
    const tabIcons = drawTabIcons();
    for (const b of document.querySelectorAll('[data-tab]')) {
      const ic = tabIcons[b.dataset.tab];
      if (ic && !b.querySelector('img')) b.insertAdjacentHTML('afterbegin', `<img src="${ic.toDataURL()}" alt="">`);
    }
    for (const b of document.querySelectorAll('[data-tab]'))
      b.addEventListener('click', () => {
        this.tab = b.dataset.tab;
        this.letGo();
        this.confirmQuit = false;
        this.picked = -1;
        this.dirty = true;
        b.blur();
      });
    this.bodyEl.addEventListener('click', (e) => this.onPanelClick(e));
    // while waiting for a key, right click, the wheel click or a mouse side button can be the answer too
    document.addEventListener('pointerdown', (e) => {
      if (this.binding && mouseCode(e.button)) { e.preventDefault(); e.stopPropagation(); this.justBound = true; setTimeout(() => { this.justBound = false; }, 400); this.bindTo(mouseCode(e.button)); return; }
      if (this.binding && !this.bodyEl.contains(e.target)) this.letGo();
    }, true);
    // (and no browser menu from a right click then)
    for (const ev of ['mousedown', 'mouseup', 'auxclick', 'contextmenu']) document.addEventListener(ev, (e) => { if ((this.binding || this.justBound) && mouseCode(e.button)) e.preventDefault(); }, true);
    // volume sliders: the panel isn't redrawn while one is held, and letting go
    // gives the arrow keys back to the game
    const slider = (e) => e.target.closest?.('[data-vol]');
    this.bodyEl.addEventListener('pointerdown', (e) => { if (slider(e)) this.sliding = true; });
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { if (this.sliding) { this.sliding = false; document.activeElement?.blur(); } });
    this.bodyEl.addEventListener('input', (e) => {
      const s = slider(e);
      if (!s) return;
      setVolume(s.dataset.vol, s.value / 100);
      s.nextElementSibling.textContent = `${s.value}%`;
    });
    this.bodyEl.addEventListener('change', (e) => { const s = slider(e); if (s?.dataset.vol === 'cat') meow(); else if (s && s.dataset.vol !== 'music') sfx('pickup'); }); // hear the new level
    // Pack: hovering anything fills the info box at the bottom
    this.bodyEl.addEventListener('mouseover', (e) => {
      const el = e.target.closest('[data-t]');
      const info = this.bodyEl.querySelector('.inv-info');
      if (!info) return;
      this.packHover = el ? { t: el.dataset.t, d: el.dataset.d } : null;
      info.innerHTML = keyText(this.packInfo());
    });
    this.setupTips();
    this.setupBrewDrag();
    // scrolling over the gun slots cycles through your guns
    let wheelAt = 0;
    this.bodyEl.addEventListener('wheel', (e) => {
      if (!e.target.closest('.guns') || e.target.closest('.arcs') || !game.run || !e.deltaY) return;
      e.preventDefault();
      if (performance.now() - wheelAt < 120) return; // one switch per notch
      wheelAt = performance.now();
      game.cycleGun(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    this.dialogEl.addEventListener('click', (e) => {
      const lk = e.target.closest('[data-lk]');
      if (lk) { lk.blur(); game.nudgeLock(+lk.dataset.lk, +lk.dataset.d); return; }
      const b = e.target.closest('[data-opt]');
      if (b) game.chooseOption(+b.dataset.opt);
    });
    this.log('Welcome to Last Stronghold.', '#ffd23f');
  }

  // speaker: optional "Name: " shown first in the same gold as the welcome line
  log(text, color = '#e8e0d0', speaker = null) {
    text = keyText(text);
    const div = document.createElement('div');
    if (speaker) {
      const who = document.createElement('span');
      who.textContent = speaker;
      who.style.color = '#ffd23f';
      div.append(who, document.createTextNode(text));
    } else div.textContent = text;
    div.style.color = color;
    this.logEl.append(div);
    while (this.logEl.childElementCount > MAX_LOG) this.logEl.firstChild.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  showDialog(d) {
    const el = this.dialogEl;
    if (!d) {
      el.hidden = true;
      this.logEl.hidden = false;
      return;
    }
    const h = d.who || this.g.hostage.data;
    el.hidden = false;
    el.classList.toggle('compact', !!d.compact);
    this.logEl.hidden = true;
    const k = d.lock?.combo;
    const dials = k ? `<div class="lock">${k.guess.map((g, i) => `<div class="dial${i === k.sel ? ' sel' : ''}${k.mark[i] === true ? ' ok' : k.mark[i] === 'near' ? ' near' : k.mark[i] === false ? ' bad' : ''}"><button data-lk="${i}" data-d="1" aria-label="Up">&#9650;</button><b>${g}</b><button data-lk="${i}" data-d="-1" aria-label="Down">&#9660;</button></div>`).join('')}</div>` : '';
    el.innerHTML = keyText(`<img class="portrait${d.title ? '' : ' flip'}" src="${this.portraits[h.id]}" alt="">
      <div><p class="who">${esc(d.title || `${h.name} the ${h.kind}`)}</p><p>${esc(d.text)}</p>${dials ? '<div class="lockrow">' + dials : ''}
      <ol>${d.options.map((o, i) => `<li><button data-opt="${i}" class="${i === d.sel ? 'on' : ''}">${esc(o.label)}</button></li>`).join('')}</ol>${dials ? '</div>' : ''}</div>`);
  }

  onPanelClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    const g = this.g;
    const { act, i } = b.dataset;
    if (act === 'equip' && g.run) g.gunSlotClick(+i);
    if (act === 'arc') g.useArcana(+i);
    if (act === 'skill') this.skillSel = i;
    if (act === 'brew' && !g.dialog && g.run) g.brewMenu();
    if (act === 'wear') g.wearSpare(+i);
    if (act === 'wearset') g.equipSet(i);
    if (act === 'util' && g.run?.utility?.[i] > 0) { g.run.util = i; g.changed(); }
    if (act === 'mute') toggleMute();
    if (act === 'music') toggleMusic();
    if (act === 'streams') toggleStreams();
    if (act === 'scheme') { setScheme(i); input.clear(); }
    this.binding = act === 'bind' && i !== this.binding ? i : null; // any other click lets go
    this.bindNote = '';
    grabKey(this.binding && ((code) => this.bindTo(code)));
    if (act === 'credits' && g.state === 'title') g.rollCredits();
    if (act === 'coop' && g.state === 'title') g.openCoop();
    if (act === 'display' || act === 'options' || act === 'times' || act === 'controls') this.optView = act === 'options' ? null : act;
    if (act === 'exitlevel') g.askExitLevel();
    if (act === 'devjump') g.devJumpMenu();
    if (act === 'utilnext') g.nextUtility();
    if (act === 'devpick') this.devPick = i && i !== this.devPick ? i : null;
    if (act === 'devset') { const [slot, v] = i.split('|'); g.devSet(slot, v); }
    if (act === 'devgivecat') this.devGive = i === this.devGive ? null : i;
    if (act === 'devgive') { const [cat, v] = i.split('|'); g.devGive(cat, v); }
    if (act === 'devlvl') { const [id, v] = i.split('|'); const cur = g.lv?.[id] ?? 1; g.devSkill(id, v === 'max' ? MAX_LEVEL : v === 'min' ? 1 : cur + +v); }
    if (act === 'look') { setLook(i); this.mapDirty = true; }
    if (act === 'quit') {
      if (this.confirmQuit) { g.state = 'title'; g.setDialog(null); this.confirmQuit = false; this.log('You retreat to the title screen.'); }
      else this.confirmQuit = true;
    }
    this.dirty = true;
  }

  // Pop-out tooltips (Kris): hovering anything in the side panel or the gun
  // box shows its name and what it does in a small box by the pointer. Uses
  // data-t / data-d, or a plain title (moved into the tooltip so the
  // browser's own slow tooltip doesn't show as well).
  setupTips() {
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    document.body.appendChild(tip);
    this.tipEl = tip;
    const show = (e) => {
      if (this.drag) return;
      let el = e.target.closest?.('[data-t],[title],[data-tip]');
      if (el && el.hasAttribute('title')) { el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }
      if (!el || !(el.dataset.t || el.dataset.tip)) { tip.hidden = true; return; }
      const t = el.dataset.t || '', d = el.dataset.t ? el.dataset.d || '' : el.dataset.tip;
      tip.innerHTML = (t ? `<b>${esc(t)}</b>` : '') + (d ? `<span>${esc(d)}</span>` : '');
      tip.hidden = false;
      this.placeTip(e);
    };
    for (const root of [this.bodyEl, this.statusEl]) {
      root.addEventListener('mouseover', show);
      root.addEventListener('mousemove', (e) => !tip.hidden && this.placeTip(e));
      root.addEventListener('mouseleave', () => { tip.hidden = true; });
    }
  }

  placeTip(e) {
    const tip = this.tipEl, w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX - w - 14, y = e.clientY + 14; // left of the pointer: the panel sits at the right edge
    if (x < 4) x = e.clientX + 14;
    if (y + h > innerHeight - 4) y = e.clientY - h - 10;
    tip.style.left = `${Math.max(4, x)}px`;
    tip.style.top = `${Math.max(4, y)}px`;
  }

  // Drag a brew (Kris): onto another brew slot to swap them, onto the game
  // screen to throw it away. A plain click still drinks it.
  // (and guns: onto the game screen to drop them, see src/drops.js)
  setupBrewDrag() {
    const g = this.g;
    this.bodyEl.addEventListener('dragstart', (e) => { if (e.target.closest?.('.inv-s.brew, .inv-s[data-gun]')) e.preventDefault(); }); // no native image drag
    this.bodyEl.addEventListener('pointerdown', (e) => {
      const src = e.target.closest('.inv-s.brew, .inv-s[data-gun]');
      if (!src || e.button !== 0) return;
      this.drag = { gun: src.dataset.gun, i: +src.dataset.slot, x: e.clientX, y: e.clientY, on: false, img: src.querySelector('img')?.src };
    });
    document.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
        d.on = true;
        g.dragGun = d.gun || null;
        this.tipEl.hidden = true;
        d.ghost = document.createElement('div');
        d.ghost.className = 'drag-ghost';
        d.ghost.innerHTML = `<img src="${d.img}" alt=""><span></span>`;
        document.body.appendChild(d.ghost);
        document.body.classList.add('dragging');
      }
      if (!d.on) return;
      d.ghost.style.left = `${e.clientX - 14}px`;
      d.ghost.style.top = `${e.clientY - 14}px`;
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const slot = d.gun ? null : over?.closest('[data-slot]'), screen = over?.closest('#play');
      for (const el of this.bodyEl.querySelectorAll('[data-slot]')) el.classList.toggle('drop', el === slot && +el.dataset.slot !== d.i);
      d.ghost.classList.toggle('bin', !!screen && !d.gun);
      d.ghost.querySelector('span').textContent = screen ? d.gun ? '' : 'Throw away' : '';
    });
    document.addEventListener('pointerup', (e) => {
      const d = this.drag;
      this.drag = null;
      if (!d?.on) return;
      d.ghost.remove();
      g.dragGun = null;
      document.body.classList.remove('dragging');
      this.eatClick = true; // the click that follows a drag doesn't drink the brew
      setTimeout(() => { this.eatClick = false; }, 0);
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const slot = over?.closest('[data-slot]');
      if (d.gun) { if (over?.closest('#play')) g.drops.drop(d.gun); } else if (slot) g.swapBrews(d.i, +slot.dataset.slot);
      else if (over?.closest('#play')) g.discardBrew(d.i);
      this.dirty = true;
    });
    this.bodyEl.addEventListener('click', (e) => { if (this.eatClick) { e.stopImmediatePropagation(); e.preventDefault(); this.eatClick = false; } }, true);
  }

  // Called every frame; re-renders only when something changed.
  update() {
    const g = this.g;
    const key = `${g.state}|${g.run ? g.run.level : 0}|${g.player ? g.player.hp : 0}|${g.sel}|${g.player?.reload ? 1 : 0}`;
    // shots change the ammo counts; refresh the panel a few times a second at most
    if (g.ammoDirty && (this.frames = (this.frames || 0) + 1) > 20) { g.ammoDirty = false; this.frames = 0; this.dirty = true; }
    if (key !== this.lastKey) { this.lastKey = key; this.dirty = true; this.mapDirty = true; }
    if (this.mapDirty || g.cell !== this.lastCell) {
      this.mapDirty = false;
      this.lastCell = g.cell;
      this.drawMap();
    }
    if (!this.dirty || this.drag?.on || this.sliding) return;
    this.dirty = false;
    if (this.tipEl) this.tipEl.hidden = true; // what it pointed at is about to be replaced
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tab);
    // on the animal picker the panel explains the highlighted animal (Options still works)
    this.bodyEl.innerHTML = keyText((g.state === 'select' || (g.state === 'coop' && (g.coop?.lobby || g.coop?.screen === 'pick'))) && this.tab !== 'settings' ? this.animalGuide() : this[this.tab]());
    this.statusEl.innerHTML = keyText(this.status());
  }

  // What the highlighted animal on the picker is like to play.
  animalGuide() {
    const a = ANIMALS[this.g.sel], gd = a.guide;
    const list = (xs, cls) => `<ul class="guide ${cls}">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const stats = SKILLS.map((s) => `<tr><td>${s.name}</td><td style="color:${s.color}">${a.skills[s.id]}</td></tr>`).join('');
    return `<p class="wname"><img class="portrait mini" src="${this.portraits[a.id]}" alt=""> ${a.name}</p>
      <p class="ability">${esc(gd.style)}</p>
      <p class="label">Good at</p>${list(gd.good, 'good')}
      <p class="label">Weak at</p>${list(gd.weak, 'weak')}
      <p class="small muted">${esc(gd.tip)}</p>
      <p class="label">Starting skills</p><table class="keys">${stats}</table>
      <p class="small muted">{left}/{right} to look at another animal. Double-tap {down} to try it in a practice room. {up} plays the daily dungeon.</p>`;
  }

  // Compact spec card for a gun.
  weaponLine(g) {
    const run = this.g.run, st = run.guns[g.id];
    const fire = g.fire === 'burst' ? 'semi/burst' : g.fire === 'auto' ? 'full-auto' : 'semi-auto';
    return `<div class="spec"><p class="gname" style="color:${g.color}">${esc(g.name)}</p>
      <p>${CLASSES[g.cls].label} · ${CLASSES[g.cls].rarity.toLowerCase()} · ${fire}</p>
      <p>Dmg ${g.dmg}${g.pellets ? ` x${g.pellets} pellets` : ''} · ${dps(g)}/s${g.pellets ? ' · short range' : ''}${g.pierce ? ' · pierces' : ''}${g.splash ? ' · explodes' : ''}</p>
      <p>${st ? `Mag ${st.mag}/${magSize(run, g.id)} · Ammo ${run.ammo[g.id] || 0}/${maxAmmo(g.id)}` : `Mag ${g.mag} · Ammo max ${maxAmmo(g.id)}`}</p></div>`;
  }

  // Pack: four gun slots: Sidearm (pistols, shotguns), SMG, Assault, Heavy (keys 5-8),
  // and four Arcana slots (keys 1-4). Scroll over the guns to switch; click a
  // gun slot to choose among the guns of that class you've found (a small
  // number shows how many); click a potion or food to use it.
  // Pack (Kris's pick): hotbars for guns (5-8) and brews (1-4), then everything
  // else in one inventory grid; hovering anything describes it in the box below.
  inventory() {
    const g = this.g, run = g.run;
    if (!run) return '<p class="muted">Start a run to collect guns.</p>';
    const attr = (t, d) => `data-t="${esc(t)}" data-d="${esc(d)}"`;
    const fire = (w) => (w.fire === 'burst' ? 'semi/burst' : w.fire === 'auto' ? 'full-auto' : 'semi-auto');
    const guns = run.slots.map((id, i) => {
      const gun = GUN[id], cls = SLOT_CLASSES[i];
      if (!gun) return `<span class="inv-s empty" ${attr(`${SLOT_LABELS[cls]} slot`, 'Nothing found for it yet.')}><small>{gun${i + 5}}</small></span>`;
      const st = run.guns[id];
      const mods = [st.ext && 'extended mag', st.scope && 'scope', st.grip && 'grip'].filter(Boolean);
      const count = Object.keys(run.guns).filter((k) => slotOf(k) === i).length;
      const d = `${SLOT_LABELS[cls]} · ${fire(gun)} · damage ${gun.dmg}${gun.pellets ? ` x${gun.pellets}` : ''} · ${dps(gun)}/s · mag ${st.mag}/${magSize(run, id)} · ammo ${run.infinite?.[id] ? 'unlimited' : `${run.ammo[id] || 0}/${maxAmmo(id)}`}${mods.length ? ` · ${mods.join(', ')}` : ''}${count > 1 ? `. Click to choose from your ${count}.` : '.'}`;
      return `<button class="inv-s${id === run.gun ? ' on' : ''}" data-act="equip" data-gun="${id}" data-i="${i}" style="--c:${gun.color}" ${attr(gun.name, d)}><img class="gun" src="${this.gunUrls[id]}" alt=""><small>{gun${i + 5}}</small>${count > 1 ? `<b>${count}</b>` : mods.length ? '<b>+</b>' : ''}</button>`;
    }).join('');
    const arc = (run.arcana || []).map((a, i) => {
      const r = a && RECIPE[a.id];
      return r
        ? `<button class="inv-s brew" data-act="arc" data-i="${i}" data-slot="${i}" style="--c:${r.color}" ${attr(r.name, `${r.text}. Press {gun${i + 1}} or click to use. ${a.n} left. Drag it to another slot to swap, or onto the game screen to throw it away.`)}><img src="${this.brewUrls[r.id]}" alt=""><small>{gun${i + 1}}</small><b>${a.n}</b></button>`
        : `<span class="inv-s empty" data-slot="${i}" ${attr('Empty brew slot', 'Potions and food you brew go here. Drag a brew here to move it.')}><small>{gun${i + 1}}</small></span>`;
    }).join('');
    const cur = GUN[run.gun], cst = run.guns[run.gun];
    const cells = [
      { img: this.supplyUrls.scrap, n: run.scrap, c: '#c9ced8', t: `Scrap ${run.scrap}`, d: 'What everything costs: the shop, hostage trades and ransoms, and the workbench in camp.' },
      { img: this.supplyUrls.dirt, n: `${run.dirt}`, t: `Dirt pouch ${run.dirt}/${g.dirtMax}`, d: '{rplace} places a block next to you; hold {far} and {rplace} to place it farther away. Dig dirt to fill it.' },
      { img: this.supplyUrls.fmj, n: run.fmj, t: 'FMJ rounds', d: 'Press {fmj} to load one: a full magazine of shots from the gun in your hand do double damage (1.5x on bosses).', dim: !run.fmj },
      ...UTIL_IDS.map((id) => ({ img: this.utilUrls[id], n: run.utility?.[id] || 0, act: 'util', i: id, on: id === run.util && run.utility?.[id] > 0, dim: !run.utility?.[id], c: UTILITY[id].color,
        t: UTILITY[id].name, d: `{talk} throws, {utilNext} switches.${id === run.util ? ' Ready to throw.' : run.utility?.[id] ? ' Click to get it ready.' : ' None left.'}` })),
      ...(run.hookshot ? [{ img: this.supplyUrls.hookshot, t: HOOK_NAME, d: 'Fire it with {hook}: it grabs walls, dirt, ledges, ladders and enemies (a little damage) and pulls you there. Keep {hook} held to hang on, jump or press it again to let go. Change the button under Options > Controls. Not in puzzle rooms.' }] : []),
      ...(run.blueprints || []).map((id) => ({ img: this.supplyUrls.blueprint, t: `${GUN[id]?.name || HOOK_NAME} blueprint`, d: `Build it at the workbench in the sandbox camp (Engineering${GUN[id] ? '' : ` ${HOOK.level}`}).` })),
      ...(run.spareArmor || []).map((a, k) => ({ img: this.armorUrls[a.set + a.slot], act: 'wear', i: k, c: SETS[a.set].color, t: pieceName(a.set, a.slot), d: `Spare ${SETS[a.set].name} armour. Click to wear it.` })),
      ...INGREDIENTS.filter((ig) => run.ingr?.[ig.id]).map((ig) => {
        const uses = RECIPES.filter((r) => r.needs[ig.id]).map((r) => r.name);
        return { img: this.ingrUrls[ig.id], n: run.ingr[ig.id], t: ig.name, d: `Arcana ingredient${ig.rare ? ' (rare)' : ''}.${uses.length ? ` Used in: ${uses.join(', ')}.` : ''} Brew with {brew}, or at the cauldron in camp.` };
      }),
      ...(run.items || []).map((id) => ITEM[id]).filter(Boolean).map((it) => ({ img: this.itemUrls[it.id], c: it.color, t: it.name, d: `${it.text}. Golden chest item: lasts the whole run.` })),
    ];
    const n = cells.length;
    while (cells.length < 15 || cells.length % 5) cells.push(null);
    const grid = cells.map((c) => {
      if (!c) return '<span class="inv-i blank"></span>';
      const tag = c.act ? 'button' : 'span', act = c.act ? ` data-act="${c.act}" data-i="${c.i}"` : '';
      return `<${tag} class="inv-i${c.on ? ' on' : ''}${c.dim ? ' dim' : ''}"${act} style="--c:${c.c || 'var(--edge)'}" ${attr(c.t, c.d)}><img src="${c.img}" alt="">${c.n !== undefined && c.n !== '' ? `<b>${c.n}</b>` : ''}</${tag}>`;
    }).join('');
    return `<p class="kh">Guns <span>{guns} · scroll to switch · drag to drop</span></p><div class="inv-bar guns">${guns}</div>
      <p class="inv-now"><b style="color:${cur.color}">${esc(cur.name)}</b><span>${cst.mag}/${magSize(run, cur.id)} · ${run.infinite?.[cur.id] ? '∞' : `${run.ammo[cur.id] || 0} left`}</span></p>
      <p class="kh">Brews <span>{brews} to use <button data-act="brew" title="Brew potions and food ({brew})">Brew ({brew})</button></span></p><div class="inv-bar">${arc}</div>
      <p class="kh">Inventory <span>${n} thing${n === 1 ? '' : 's'}</span></p><div class="inv-grid kbox">${grid}</div>
      <div class="inv-info kbox">${this.packInfo()}</div>${run.dev ? this.devGivePicker() : ''}`;
  }

  // Dev runs (Kris): give yourself anything. Pick a kind, then click what you want.
  devGivePicker() {
    const cat = this.devGive, g = this.g;
    const cats = [['gun', 'Guns'], ['armor', 'Armour'], ['item', 'Items'], ['util', 'Grenades'], ['ingr', 'Ingredients'], ['brew', 'Brews'], ['blueprint', 'Blueprints'], ['supply', 'Supplies']];
    const head = `<p class="label">Dev: give</p><div class="devpick">${cats.map(([v, l]) => `<button data-act="devgivecat" data-i="${v}" class="${v === cat ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (!cat) return head;
    let opts = [];
    if (cat === 'gun' || cat === 'blueprint') opts = [...(cat === 'gun' ? [] : [['hookshot', HOOK_NAME]]), ...GUNS.map((w) => [w.id, w.name])];
    else if (cat === 'armor') opts = [...SET_IDS.map((id) => ['set:' + id, `Wear full ${SETS[id].name}`]), ...SET_IDS.flatMap((id) => SLOTS.map((sl) => [`${id}.${sl}`, pieceName(id, sl)]))];
    else if (cat === 'item') opts = ITEMS.map((it) => [it.id, it.name]);
    else if (cat === 'util') opts = UTIL_IDS.map((id) => [id, `${UTILITY[id].name} x${g.utilMax}`]);
    else if (cat === 'ingr') opts = [['all', 'All +5'], ...INGREDIENTS.map((ig) => [ig.id, `${ig.name} +5`])];
    else if (cat === 'brew') opts = RECIPES.map((r) => [r.id, r.name]);
    else opts = [['scrap100', '+100 scrap'], ['scrap1000', '+1000 scrap'], ['dirt', 'Fill dirt pouch'], ['fmj', '+5 FMJ'], ['lives', '+3 lives'], ['heal', 'Full hearts'], ['hookshot', HOOK_NAME]];
    return head + `<div class="devpick">${opts.map(([v, l]) => `<button data-act="devgive" data-i="${cat}|${v}">${esc(l)}</button>`).join('')}</div>`;
  }

  packInfo() {
    const h = this.packHover;
    return h ? `<b>${esc(h.t)}</b><br>${esc(h.d)}` : '<span class="muted">Hover over anything to see what it is.</span>';
  }

  equipment() {
    const run = this.g.run;
    if (!run) return '<p class="muted">Nothing equipped yet.</p>';
    const gun = GUN[run.gun];
    const worn = run.worn || {}, gs = gearStats(worn);
    // in dev runs every slot is a button that opens a picker
    const dev = !!run.dev, tag = dev ? 'button' : 'span';
    const pick = (slot) => (dev ? ` data-act="devpick" data-i="${slot}"` : '');
    const slots = SLOTS.map((slot) => {
      const set = worn[slot];
      return set
        ? `<${tag} class="slot aslot" style="grid-area:${slot};--c:${SETS[set].color}" title="${esc(pieceName(set, slot))}"${pick(slot)}><img src="${this.armorUrls[set + slot]}" alt=""><small>${SLOT_NAMES[slot]}</small></${tag}>`
        : `<${tag} class="slot aslot empty" style="grid-area:${slot}"${pick(slot)}><small>${SLOT_NAMES[slot]}</small></${tag}>`;
    }).join('');
    // the level map and compass: faded until you find them in this level
    const g = this.g, inLevel = g.state === 'play' || g.state === 'clear' || g.state === 'dead';
    const kit = (id, have, url, name, color) => `<${tag} class="slot kslot${have ? '' : ' empty'}" style="--c:${have ? color : 'var(--inset)'}" title="${name}${have ? '' : ' (not found yet)'}"${pick(id)}><img src="${url}" alt=""></${tag}>`;
    const kits = `<div class="kits">${kit('map', inLevel && g.hasMap, this.mapUrl, 'Level map', '#7fd8ff')}${kit('compass', inLevel && g.hasCompass, this.compassUrl, 'Compass', '#ffd23f')}</div>`;
    // worn gear laid out like a body: head, body, legs and boots down the middle,
    // the gun on the left and the Utility slot (grenades) on the right
    const gunSlot = `<${tag} class="slot gslot" style="grid-area:gun;--c:${gun.color}" title="${esc(gun.name)}"${pick('gun')}><img src="${this.gunUrls[gun.id]}" alt=""><small>Gun${run.infinite?.[gun.id] ? ' ∞' : ''}</small></${tag}>`;
    // utility: the grenade type ready to throw (G); click to switch type (T)
    const ut = run.util && run.utility?.[run.util] > 0 ? run.util : null;
    const spareSlot = ut
      ? `<button class="slot uslot" style="grid-area:tbd;--c:${UTILITY[ut].color}" title="${UTILITY[ut].name} x${run.utility[ut]} ({talk} throws, click or {utilNext} to switch)" data-act="${dev ? 'devpick' : 'utilnext'}" data-i="util"><img src="${this.utilUrls[ut]}" alt=""><small>Utility</small><b class="cnt">${run.utility[ut]}</b></button>`
      : `<${tag} class="slot empty" style="grid-area:tbd" title="Utility: grenades you find go here"${pick('util')}><small>Utility</small></${tag}>`;
    // Kris's pick: damage meters, a tracker per armour set (click a set you hold
    // all four pieces of to wear it), what the next full set gives, spare armour
    const cut = Math.round((1 - gs.hurt) * 100), dmg = Math.round((gs.dmg - 1) * 100);
    const meters = `<div class="gr-meters"><div class="kbox" title="Armour ${gs.armor}: each point is 10% less damage, up to 60%"><b style="color:#6fb6ff">-${cut}%</b><span>DAMAGE TAKEN</span><div class="bar"><i style="width:${Math.round(cut / 0.6)}%;background:#6fb6ff"></i></div></div>
      <div class="kbox"><b style="color:#ff6b5a">+${dmg}%</b><span>DAMAGE DEALT</span><div class="bar"><i style="width:${Math.min(100, Math.round(dmg / 0.4))}%;background:#ff6b5a"></i></div></div></div>`;
    const spare = run.spareArmor || [];
    const sets = SET_IDS.map((id) => {
      const s = SETS[id], worn = SLOTS.filter((sl) => run.worn[sl] === id).length;
      const ready = SLOTS.every((sl) => run.worn[sl] === id || spare.some((a) => a.set === id && a.slot === sl));
      const canWear = ready && worn < 4;
      const pips = SLOTS.map((sl) => `<i class="${run.worn[sl] === id ? 'on' : spare.some((a) => a.set === id && a.slot === sl) ? 'have' : ''}" title="${esc(pieceName(id, sl))}${run.worn[sl] === id ? ' (worn)' : ''}"></i>`).join('');
      const tag = canWear ? 'button' : 'div';
      return `<${tag} class="gr-set kbox${worn === 4 ? ' full' : ''}${canWear ? ' can' : ''}" style="--c:${s.color}"${canWear ? ` data-act="wearset" data-i="${id}"` : ''} title="Full set: ${esc(s.bonusText)}">
        <span class="nm" style="color:${s.color}">${s.name}<span class="tx">${worn}/4${canWear ? ' · click to wear all' : worn === 4 ? ' · full set' : ''}</span></span><span class="pips">${pips}</span></${tag}>`;
    }).join('');
    const best = gs.full || SET_IDS.reduce((a, b) => (SLOTS.filter((sl) => run.worn[sl] === b).length > SLOTS.filter((sl) => run.worn[sl] === a).length ? b : a));
    const bestN = SLOTS.filter((sl) => run.worn[sl] === best).length;
    const next = gs.full
      ? `<div class="gr-next kbox"><b style="color:#ffd23f">Full ${esc(SETS[gs.full].name)} set:</b> ${esc(SETS[gs.full].bonusText)}.</div>`
      : `<div class="gr-next kbox"><b style="color:${SETS[best].color}">${4 - bestN} more ${esc(SETS[best].name)}</b> for its full set: ${esc(SETS[best].bonusText)}.</div>`;
    const spares = spare.map((a, k) => `<button class="slot" data-act="wear" data-i="${k}" style="--c:${SETS[a.set].color}" title="Wear ${esc(pieceName(a.set, a.slot))}"><img src="${this.armorUrls[a.set + a.slot]}" alt=""></button>`).join('');
    return `<div class="doll">${slots}${kits}${gunSlot}${spareSlot}</div>${dev ? this.devPicker() : ''}
      ${meters}
      <p class="kh">Armour sets <span>4 of a set = bonus</span></p>${sets}${next}
      <p class="kh">Spare armour <span>${spare.length}/${SPARE_MAX} · click to wear</span></p>
      ${spares ? `<div class="grid gr-spares">${spares}</div>` : '<p class="muted small">Enemies and chests drop armour; the shop sells it.</p>'}`;
  }

  // Dev runs: the choices for the slot you clicked on the Gear tab.
  devPicker() {
    const slot = this.devPick, g = this.g, run = g.run;
    if (!slot) return '<p class="muted small">Dev: click a slot to choose what goes in it.</p>';
    let opts;
    if (SLOTS.includes(slot)) opts = [['none', 'None', !run.worn[slot]], ...SET_IDS.map((id) => [id, SETS[id].name, run.worn[slot] === id])];
    else if (slot === 'gun') opts = GUNS.map((w) => [w.id, w.name, run.gun === w.id]);
    else if (slot === 'util') opts = UTIL_IDS.map((id) => [id, `${UTILITY[id].name} x${g.utilMax}`, run.util === id]);
    else {
      const have = slot === 'map' ? g.hasMap : g.hasCompass;
      opts = [['on', 'Have it', have], ['off', "Don't have it", !have]];
    }
    const title = slot === 'util' ? 'Utility' : slot === 'gun' ? 'Gun (unlimited ammo)' : slot === 'map' ? 'Level map' : slot === 'compass' ? 'Compass' : SLOT_NAMES[slot];
    return `<p class="label">Dev: ${esc(title)}</p><div class="devpick">${opts.map(([v, label, on]) => `<button data-act="devset" data-i="${slot}|${v}" class="${on ? 'on' : ''}">${esc(label)}</button>`).join('')}<button data-act="devpick" data-i="">Close</button></div>`;
  }

  // Skills: the animal card, a 2x3 grid of skill tiles (click one) and a card
  // for the chosen skill: XP, what it does and how to train it (Kris's pick).
  skills() {
    const g = this.g, run = g.run;
    const a = ANIMALS[run ? run.animal : g.sel];
    const info = SKILLS.map((sk) => {
      const xp = run ? Math.floor(run.xp[sk.id]) : XP_TABLE[a.skills[sk.id]];
      const lv = levelFor(xp);
      const lo = XP_TABLE[lv], hi = XP_TABLE[Math.min(MAX_LEVEL, lv + 1)];
      const pct = lv >= MAX_LEVEL ? 100 : Math.floor(((xp - lo) / (hi - lo)) * 100);
      return { sk, xp, lv, pct, toNext: lv >= MAX_LEVEL ? 0 : hi - xp };
    });
    const total = info.reduce((t, s) => t + s.lv, 0);
    const traits = [a.wallClimb && 'Climbs walls', a.id === 'cat' && 'Double jump', a.id === 'fox' && 'Long dodge roll', a.dig.clay && 'Digs clay', a.luck && 'Lucky finds'].filter(Boolean);
    const sel = info.find((s) => s.sk.id === this.skillSel) || info[0];
    const tiles = info.map(({ sk, lv, pct }) => `<button class="sk-tile${sk === sel.sk ? ' on' : ''}" data-act="skill" data-i="${sk.id}" title="${esc(sk.name)}">
        <img src="${this.skillIcons[sk.id]}" alt=""><span class="sk-tx"><span class="sk-nm">${sk.name}</span><span class="sk-lv">${lv}<small> / ${MAX_LEVEL}</small></span></span>
        <span class="sk-pb"><i style="width:${pct}%;background:${sk.color}"></i></span></button>`).join('');
    const s = sel.sk;
    const card = `<div class="sk-card"><p class="sk-h"><span style="color:${s.color}">${s.name}</span><span>Level ${sel.lv}</span></p>
        <div class="bar"><i style="width:${sel.pct}%;background:${s.color}"></i></div>
        <p class="sk-xp"><span>${sel.xp.toLocaleString()} XP</span><span>${sel.lv >= MAX_LEVEL ? 'Maxed' : `${sel.toNext.toLocaleString()} to ${sel.lv + 1}`}</span></p>
        <p class="small">${esc(s.does)}</p>
        <p class="small" style="color:${sel.lv >= PERK ? '#9cf0a0' : 'var(--mute)'}">Level ${PERK} perk: ${esc(s.perk)}.</p>
        ${run?.dev ? `<div class="devpick sk-dev"><span class="small" style="align-self:center;color:#7fd8ff">Dev</span>${[['min', '1'], ['-5', '-5'], ['-1', '-1'], ['1', '+1'], ['5', '+5'], ['max', String(MAX_LEVEL)]].map(([v, l]) => `<button data-act="devlvl" data-i="${s.id}|${v}">${l}</button>`).join('')}</div>` : ''}
        <p class="sk-sub">How to train</p><ul class="sk-train">${s.train.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
    const band = run && run.companions.length
      ? run.companions.map((id) => { const h = HOSTAGES.find((x) => x.id === id); return `<li><img src="${this.portraits[id]}" alt="">${esc(h.name)} the ${esc(h.kind)}</li>`; }).join('')
      : '<li class="muted small">Free hostages to grow your band.</li>';
    return `<div class="sk-head"><img src="${this.portraits[a.id]}" alt=""><div><p class="sk-name">${a.name}</p>${traits.map((t) => `<span class="sk-chip">${t}</span>`).join(' ') || `<span class="sk-chip">${esc(a.ability)}</span>`}</div>
        <p class="sk-total"><b>${total}</b><span>TOTAL LEVEL</span></p></div>
      <div class="sk-grid">${tiles}</div>${card}
      <p class="label">Your band</p><ul class="band">${band}</ul>`;
  }

  // Options > Controls (Kris): pick a scheme, or click an action and press the key you want.
  controls() {
    const cur = schemeId(), rows = Object.entries(labels());
    const list = Object.entries(SCHEMES).map(([id, s]) => `<button data-act="scheme" data-i="${id}" class="${id === cur ? 'on' : ''}"><span>${s.name}${id === cur ? ' ✓' : ''}<small>${s.note}</small></span></button>`).join('');
    const keys = rows.map(([a, label]) => `<tr><td>${label}</td><td><button data-act="bind" data-i="${a}" class="kb${a === this.binding ? ' on' : ''}">${a === this.binding ? 'Press a key' : esc(keyName(a))}</button></td></tr>`).join('');
    return `<div class="row tight"><button data-act="options">← Back</button></div>
      <p class="label">Controls</p><div class="looks">${list}</div>
      <p class="label">${cur === 'custom' ? 'Your own keys' : 'Change a key'}</p>
      <p class="muted small" aria-live="polite">${esc(this.bindNote || 'Click a control, then press the new key (right click, the wheel click and mouse side buttons work too). Esc cancels. If it is taken, the two trade places.')}</p>
      ${cur === 'custom' ? '<div class="row tight"><button data-act="scheme" data-i="classic">Reset to Classic</button></div>' : ''}
      <table class="keys binds">${keys}</table>
      <p class="muted small">Always the same: left click aims and shoots, the wheel switches guns. Any control can also be right click, the wheel click or a mouse side button: click it, then press the key or mouse button. For the hookshot on right click, set Hookshot to right click and placing dirt moves to the wheel click. In menus Enter picks, Esc goes back and the arrows move.</p>`;
  }

  // The key that came after a click on an action.
  bindTo(code) {
    const a = this.binding;
    this.dirty = true;
    if (code !== 'Escape' && !usable(code)) { this.bindNote = 'That key is needed elsewhere. Try another one.'; return; }
    this.binding = null;
    grabKey(null);
    if (code === 'Escape') { this.bindNote = ''; return; }
    const was = split(), other = bind(a, code), L = labels(), also = other && L[other] ? ` ${L[other]} is now ${keyName(other)}.` : '';
    input.clear();
    this.bindNote = split() && !was ? `${keyName('leap')} now jumps and climbs. ${keyName('up')} still climbs, but doesn't jump.${also}`
      : was && !split() ? `${keyName('up')} jumps and climbs again.${also}` : `${L[a]} is now ${keyName(a)}.${also}`;
    sfx('pickup');
  }

  settings() {
    const keys = [
      ['Move · Jump', '{left} {right} · {jump}'], ['Aim and shoot', 'Mouse or {aim}'], ['Use potion · switch gun', '{brews} · {guns} or wheel'], ['Brew', '{brew}'], ['Reload · Semi/burst', '{reload} · {mode}'],
      ['Climb ladder', '{climb} · {down} ({left} · {right} shuffle off)'], ['Duck · Roll', '{down} · {dodge}'], ['Drop through ledge', 'Double-tap {down}, hold'], ['Place dirt', '{rplace} (hold {far}: far)'], ['Load FMJ round', '{fmj}'], ['Hookshot', '{hook}'], ['Throw · switch grenade', '{talk} · {utilNext}'], ['Dig', '{dig}, or double-tap + hold {left}/{right}/{up}/{down}'], ['Talk to a hostage · hack a turret', '{talk}'], ['Call a freed prisoner', '{help}'], ['Map · Pause · Mute', '{mapview} · {pause} · {mute}'],
    ];
    if (this.optView === 'times') {
      const b = best(), tm = (r) => (r ? `<b>${Math.floor(r.t / 60)}:${String(Math.floor(r.t % 60)).padStart(2, '0')}</b><br><span class="small muted">${esc(r.a)}</span>` : '<span class="muted">-</span>');
      const rows = PHASES.map((ph, i) => `<tr><td>${esc(ph.name)}</td>${['d1', 'd2', 'd3'].map((id) => `<td>${tm(b.levels[`${i + 1}-${id}`])}</td>`).join('')}</tr>`).join('');
      const days = Object.keys(b.daily).sort().reverse().slice(0, 5).map((d) => `<tr><td>${dayName(d)}</td><td>${tm(b.daily[d])}</td></tr>`).join('');
      return `<div class="row tight"><button data-act="options">← Back</button></div>
        <p class="label">Fastest dungeon clears</p><table class="keys"><tr><td></td><td>1</td><td>2</td><td>Gate + boss</td></tr>${rows}</table>
        <p class="label">Whole game, time in dungeons</p><p>${tm(b.run?.full)}</p>
        <p class="label">Daily dungeon</p>${days ? `<table class="keys">${days}</table>` : '<p class="muted small">Press {up} on the animal picker to play today\'s.</p>'}
        <p class="muted small">Times are kept in this browser.</p>`;
    }
    if (this.optView === 'controls') return this.controls();
    if (this.optView === 'display') {
      const cur = document.documentElement.dataset.look || 'gray';
      const looks = Object.entries(LOOKS).map(([id, l]) => `<button data-act="look" data-i="${id}" class="${id === cur ? 'on' : ''}"><span class="swatch" style="background:${l.swatch}"></span>${l.name}${id === cur ? ' ✓' : ''}</button>`).join('');
      return `<div class="row tight"><button data-act="options">← Back</button></div>
        <p class="label">Appearance</p><p class="muted small">Colours of the panels around the game screen.</p>
        <div class="looks">${looks}</div>`;
    }
    const jump = this.g.run?.dev && (this.g.state === 'play' || this.g.state === 'map') ? '<button data-act="devjump">Dev: jump ({devjump})</button>' : '';
    const exit = (this.g.state === 'play' && this.g.run?.inLevel) || this.g.coop?.hub.here ? `<button data-act="exitlevel">${this.g.coop ? 'Leave the room' : 'Exit level'}</button>` : '';
    const top = exit || jump ? `<div class="row tight">${exit}${jump}</div>` : '';
    const vols = `<div class="vols">${[['master', 'Master'], ['music', 'Music'], ['sfx', 'Game sounds'], ['cat', 'Cat noises']].map(([k, n]) => { const v = Math.round(volume(k) * 100); return `<label><span>${n}</span><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${k}"><output>${v}%</output></label>`; }).join('')}</div>`;
    return `${top}<div class="row tight"><button data-act="mute">Sound: ${isMuted() ? 'off' : 'on'}</button><button data-act="music">Music: ${musicOn() ? 'on' : 'off'}</button></div>${vols}<div class="row tight"><button data-act="controls">Controls</button><button data-act="display">Display</button><button data-act="times">Best times</button>${this.g.state === 'title' ? '<button data-act="coop">Play together</button><button data-act="credits">Credits</button>' : `<button data-act="quit">${this.confirmQuit ? (this.g.run ? 'Lose this run? Click again' : 'Click again to quit') : 'Quit to title'}</button>`}</div><div class="row tight"><button data-act="streams">Co-op light streams: ${streamsOn() ? 'on' : 'off'}</button></div>
      <p class="label">Controls</p>
      <table class="keys">${keys.map(([a, k]) => `<tr><td>${a}</td><td>${k}</td></tr>`).join('')}</table>`;
  }

  // Stop waiting for a key in Options > Controls.
  letGo() { this.binding = null; grabKey(null); this.dirty = true; }

  status() {
    const g = this.g, run = g.run;
    if (!run || g.state === 'title' || g.state === 'select' || g.state === 'coop') return '<p class="muted wide">Choose an animal to begin.</p>';
    // the gun in your hands (Kris): what it really does with your bonuses
    const w = GUN[run.gun], st = g.gunStats();
    const fire = w.fire === 'burst' ? (run.fireMode === 'burst' ? 'burst' : 'semi') + ' ({mode})' : w.fire === 'auto' ? 'full-auto' : 'semi-auto';
    const n1 = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, ''));
    const bonus = Math.round((st.mul - 1) * 100);
    const row = (k, v, t = '') => `<span class="gk"${t ? ` title="${esc(t)}"` : ''}>${k}</span><span class="gv">${v}</span>`;
    return `<p class="ghead wide"><img class="gicon" src="${this.gunUrls[w.id]}" alt=""><b style="color:${w.color}">${esc(shortName(w.id))}</b><span class="small muted">${SLOT_LABELS[SLOT_CLASSES[slotOf(w.id)]]} · ${fire}</span></p>
      <div class="gstats wide">
        ${row('Damage', `${n1(st.dmg)}${st.pellets > 1 ? ` x${st.pellets}` : ''}${bonus ? ` <small class="${bonus > 0 ? 'up' : 'down'}">${bonus > 0 ? '+' : ''}${bonus}%</small>` : ''}`, 'Per hit, with your Attack, gear, Items, potions and scope counted. Head x2, legs x0.6.')}
        ${row('Fire rate', `${n1(st.perSec)}/s`)}
        ${row('DPS', n1(st.dps), 'Damage per second if every shot lands')}
        ${row('Mag', `${st.mag}/${st.magMax}`)}
        ${row('Ammo', st.ammo === Infinity ? '∞' : `${st.ammo}/${st.ammoMax}`)}
        ${row('Reload', `${n1(st.reload)} s`)}
        ${row('Range', `${st.range} tiles`)}
        ${row('Spread', st.spread ? `±${st.spread}°` : 'none')}
      </div>${st.mods.length || w.pierce || w.splash ? `<p class="small wide gmods">${[...st.mods, w.pierce && 'Pierces', w.splash && 'Splash damage'].filter(Boolean).join(' · ')}</p>` : ''}`;
  }

  // Minimap of explored rooms. Drawn only when you enter a new room.
  drawMap() {
    const g = this.g, lvl = g.lvl, c = this.mapCtx, cv = this.map;
    if (!lvl || ['title', 'select', 'map', 'shop', 'won', 'over', 'credits', 'coop'].includes(g.state)) {
      cv.hidden = true;
      return;
    }
    cv.hidden = false;
    const W = cv.width, H = cv.height, cols = lvl.cols, rows = lvl.rows;
    // whole level if it fits at a readable size, otherwise a zoomed window
    const fit = Math.floor(Math.min(W / cols, H / rows));
    const s = Math.max(2, Math.round((fit >= 4 ? fit : 6) * this.zoom));
    const mw = cols * s, mh = rows * s;
    let cx, cy;
    if (this.scrub) { cx = this.scrub.fx * mw; cy = this.scrub.fy * mh; }
    else if (g.mapView) { cx = ((g.camX + GW() / 2) / TILE / CW) * s; cy = ((g.camY + HPX / 2) / TILE / CH) * s; }
    else { cx = ((g.player.x + 5) / TILE / CW) * s; cy = ((g.player.y + 7) / TILE / CH) * s; }
    const ox = mw <= W ? Math.floor((W - mw) / 2) : Math.round(Math.min(0, Math.max(W - mw, W / 2 - cx)));
    const oy = mh <= H ? Math.floor((H - mh) / 2) : Math.round(Math.min(0, Math.max(H - mh, H / 2 - cy)));
    const mc = lookNow().map;
    c.fillStyle = mc.bg;
    c.fillRect(0, 0, W, H);
    const box = Math.max(1, s - 1);
    const c0 = Math.max(0, Math.floor(-ox / s)), c1 = Math.min(cols - 1, Math.ceil((W - ox) / s));
    const r0 = Math.max(0, Math.floor(-oy / s)), r1 = Math.min(rows - 1, Math.ceil((H - oy) / s));
    for (let ry = r0; ry <= r1; ry++)
      for (let rx = c0; rx <= c1; rx++) {
        const i = ry * cols + rx, seen = g.visited[i];
        if (!seen && (!g.hasMap || g.hiddenCell?.has(i))) continue; // the map never shows blank or secret rooms
        c.fillStyle = !seen ? mc.unseen : i === lvl.exitCell ? '#ffd23f' : i === lvl.hostageCell ? '#9cf0a0' : i === lvl.startCell ? '#ffffff' : mc.room;
        // big rooms: close the gap to the next cell of the same room
        const same = (j) => g.groupOf && g.groupOf[i] >= 0 && g.groupOf[i] === g.groupOf[j];
        c.fillRect(ox + rx * s, oy + ry * s, rx + 1 < cols && same(i + 1) ? s : box, ry + 1 < rows && same(i + cols) ? s : box);
      }
    for (const [route, rgb, off] of g.routes()) {
      // the planned route, same colours as on the big screen (yours: once through the rainbow)
      const at = (cell) => [ox + (cell % cols) * s + box / 2 + off, oy + Math.floor(cell / cols) * s + box / 2 + off];
      for (const [w, col] of [[Math.max(2, s / 5), 'rgba(10,6,16,0.25)'], ...(rgb ? [[1, `rgba(${rgb},0.8)`]] : [])]) {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.lineJoin = 'round';
        c.beginPath();
        route.forEach((cell, j) => { const [x, y] = at(cell); j ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.stroke();
      }
      if (!rgb) {
        c.lineWidth = 1;
        for (let j = 0; j + 1 < route.length; j++) {
          const [x0, y0] = at(route[j]), [x1, y1] = at(route[j + 1]), G = c.createLinearGradient(x0, y0, x1, y1);
          for (const u of [0, 0.5, 1]) G.addColorStop(u, `rgba(${hue((j + u) / 6)},0.9)`);
          c.strokeStyle = G;
          c.beginPath();
          c.moveTo(x0, y0);
          c.lineTo(x1, y1);
          c.stroke();
        }
      }
      c.lineWidth = 1;
    }
    if (g.hasCompass) {
      const mark = (cell, col) => {
        c.fillStyle = col;
        c.fillRect(ox + (cell % cols) * s - 1, oy + Math.floor(cell / cols) * s - 1, box + 2, box + 2);
      };
      mark(lvl.exitCell, '#ffd23f');
      for (const gt of lvl.gates) if (!g.keysHeld.has(gt.id)) mark(gt.keyCell, '#ff9a2e');
      if (lvl.exitKey && !g.keysHeld.has(lvl.exitKey.id)) mark(lvl.exitKey.keyCell, '#ff9a2e');
    }
    if (g.hasMap && g.hasCompass && lvl.adj) {
      // map + compass: a yellow dot on every doorway between two rooms
      const d = Math.min(4, Math.max(2, Math.round(s / 5)));
      c.fillStyle = '#ffd23f';
      for (let i = 0; i < lvl.adj.length; i++)
        for (const n of lvl.adj[i]) {
          if (n < i || (g.groupOf && g.groupOf[i] >= 0 && g.groupOf[i] === g.groupOf[n])) continue;
          const rx = i % cols, ry = Math.floor(i / cols);
          const x = n === i + 1 ? ox + (rx + 1) * s - 0.5 : ox + rx * s + box / 2;
          const y = n === i + 1 ? oy + ry * s + box / 2 : oy + (ry + 1) * s - 0.5;
          if (x < -d || y < -d || x > W + d || y > H + d) continue;
          c.fillRect(Math.round(x - d / 2), Math.round(y - d / 2), d, d);
        }
    }
    // only the compass tells you which room you're in
    if (g.cell >= 0 && g.hasCompass) {
      c.fillStyle = '#ff4057';
      c.fillRect(ox + (g.cell % cols) * s, oy + Math.floor(g.cell / cols) * s, box, box);
    }
    if (g.coop) for (const q of g.coop.mates.values()) { // teammates, in their colours
      c.fillStyle = q.color;
      c.fillRect(Math.round(ox + ((q.x + 5) / TILE / CW) * s) - 1, Math.round(oy + ((q.y + 7) / TILE / CH) * s) - 1, 3, 3);
    }
    if (g.mapView) {
      // the part of the level the big screen is showing
      c.strokeStyle = '#ffffff';
      c.strokeRect(ox + (g.camX / TILE / CW) * s + 0.5, oy + (g.camY / TILE / CH) * s + 0.5, Math.max(3, (GW() / TILE / CW) * s), Math.max(3, (HPX / TILE / CH) * s));
    }
    if (this.zoom > 1) {
      c.fillStyle = 'rgba(26,7,20,0.7)';
      c.fillRect(W - 22, 0, 22, 9);
      c.fillStyle = '#ffd23f';
      c.font = '8px monospace';
      c.fillText(`x${this.zoom}`, W - 20, 7);
    }
    if (this.scrub && (mw > W || mh > H)) {
      c.fillStyle = 'rgba(26,7,20,0.7)';
      c.fillRect(0, H - 9, 46, 9);
      c.fillStyle = '#c9ced8';
      c.font = '8px monospace';
      c.fillText('scrubbing', 2, H - 2);
    }
  }
}
