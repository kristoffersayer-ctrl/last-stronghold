// The panels around the game screen: game log / dialogue box (bottom left),
// tabbed side panel (inventory, equipment, skills, settings) and a status box.
import { ANIMALS, HOSTAGES } from './animals.js';
import { GUNS, GUN, CLASSES, maxAmmo, magSize, dps, extCost } from './loot.js';
import { zoneName } from './theme.js';
import { toggleMute } from './sfx.js';
import { SKILLS, XP_TABLE, MAX_LEVEL, levelFor } from './skills.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const MAX_LOG = 80;

export class UI {
  constructor(game) {
    this.g = game;
    this.dirty = true;
    this.tab = 'inventory';
    this.picked = -1;
    this.muted = false;
    this.confirmQuit = false;
    this.logEl = $('log');
    this.dialogEl = $('dialog');
    this.bodyEl = $('tab-body');
    this.statusEl = $('status');
    this.gunUrls = {};
    for (const [k, c] of Object.entries(game.sprites.weapons)) this.gunUrls[k] = c.toDataURL();
    this.map = $('minimap');
    this.mapCtx = this.map.getContext('2d');
    this.portraits = {};
    for (const a of ANIMALS) this.portraits[a.id] = game.sprites.animals[a.id][0].toDataURL();
    for (const h of HOSTAGES) this.portraits[h.id] = game.sprites.hostages[h.id][0].toDataURL();

    for (const b of document.querySelectorAll('[data-tab]'))
      b.addEventListener('click', () => {
        this.tab = b.dataset.tab;
        this.picked = -1;
        this.dirty = true;
        b.blur();
      });
    this.bodyEl.addEventListener('click', (e) => this.onPanelClick(e));
    this.dialogEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-opt]');
      if (b) game.chooseOption(+b.dataset.opt);
    });
    this.log('Welcome to Last Stronghold.', '#ffd23f');
  }

  log(text, color = '#e8e0d0') {
    const div = document.createElement('div');
    div.textContent = text;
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
    const h = this.g.hostage.data;
    el.hidden = false;
    this.logEl.hidden = true;
    el.innerHTML = `<img class="portrait flip" src="${this.portraits[h.id]}" alt="">
      <div><p class="who">${esc(h.name)} the ${esc(h.kind)}</p><p>${esc(d.text)}</p>
      <ol>${d.options.map((o, i) => `<li><button data-opt="${i}" class="${i === d.sel ? 'on' : ''}">${esc(o.label)}</button></li>`).join('')}</ol></div>`;
  }

  onPanelClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    const g = this.g;
    const { act, i } = b.dataset;
    if (act === 'pick') this.picked = this.picked === +i ? -1 : +i;
    if (act === 'equip') g.switchGun(GUNS[+i].id);
    if (act === 'mute') this.muted = toggleMute();
    if (act === 'quit') {
      if (this.confirmQuit) { g.state = 'title'; g.setDialog(null); this.confirmQuit = false; this.log('You retreat to the title screen.'); }
      else this.confirmQuit = true;
    }
    this.dirty = true;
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
    if (!this.dirty) return;
    this.dirty = false;
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tab);
    this.bodyEl.innerHTML = this[this.tab]();
    this.statusEl.innerHTML = this.status();
  }

  weaponLine(g) {
    const run = this.g.run, st = run.guns[g.id];
    const fire = g.fire === 'burst' ? 'semi or 3-round burst (V)' : g.fire === 'auto' ? 'full-auto' : 'semi-auto';
    return `<p class="wname" style="color:${g.color}">${esc(g.name)}</p>
      <p class="tier">${CLASSES[g.cls].label} (${CLASSES[g.cls].rarity.toLowerCase()}) · ${fire}</p>
      <p>Damage ${g.dmg} · ${dps(g)} per second${g.pierce ? ' · pierces' : ''}${g.splash ? ' · explodes, blasts dirt' : ''}</p>
      ${st ? `<p>Magazine ${st.mag}/${magSize(run, g.id)} · carrying ${run.ammo[g.id] || 0}/${maxAmmo(g.id)}</p>` : `<p class="muted">Magazine ${g.mag} · carry up to ${maxAmmo(g.id)}. Not found yet.</p>`}`;
  }

  inventory() {
    const g = this.g, run = g.run;
    if (!run) return '<p class="muted">Start a run to collect guns.</p>';
    const slots = GUNS.map((gun, i) => {
      const st = run.guns[gun.id];
      const on = i === this.picked || (this.picked < 0 && gun.id === run.gun);
      return st
        ? `<button class="slot${on ? ' on' : ''}" data-act="pick" data-i="${i}" style="--c:${gun.color}" title="${esc(gun.name)} (${i + 1})"><img src="${this.gunUrls[gun.id]}" alt=""><small>${i + 1}</small></button>`
        : `<span class="slot empty" title="Not found yet"><small>${i + 1}</small></span>`;
    });
    const gun = this.picked >= 0 ? GUNS[this.picked] : GUN[run.gun];
    const detail = `${this.weaponLine(gun)}${run.guns[gun.id] && gun.id !== run.gun ? `<div class="row"><button data-act="equip" data-i="${GUNS.indexOf(gun)}">Equip (${GUNS.indexOf(gun) + 1})</button></div>` : ''}`;
    return `<div class="grid">${slots.join('')}</div><div class="detail">${detail}</div>
      <p class="muted small">Number keys 1 to 8 or the mouse wheel switch guns. R reloads.</p>`;
  }

  equipment() {
    const run = this.g.run;
    if (!run) return '<p class="muted">Nothing equipped yet.</p>';
    const gun = GUN[run.gun], st = run.guns[run.gun];
    const att = Object.keys(run.guns).filter((id) => run.guns[id].ext).map((id) => GUN[id].name);
    return `<p class="label">Weapon</p><div class="equip"><span class="slot" style="--c:${gun.color}"><img src="${this.gunUrls[gun.id]}" alt=""></span><div>${this.weaponLine(gun)}</div></div>
      <p class="label">Attachment</p><p>${st.ext ? `Extended magazine (${gun.ext} rounds)` : `<span class="muted">Standard magazine. A hostage can fit an extended one (${gun.mag} to ${gun.ext} rounds) for ${extCost(gun.id)} scrap.</span>`}</p>
      ${att.length ? `<p class="muted small">Extended mags on: ${esc(att.join(', '))}</p>` : ''}
      <p class="label">Head · Body · Charm</p><p class="muted">Empty. Armour and charms come in a later update.</p>`;
  }

  skills() {
    const g = this.g, run = g.run;
    const a = ANIMALS[run ? run.animal : g.sel];
    const rows = SKILLS.map((sk) => {
      const xp = run ? Math.floor(run.xp[sk.id]) : XP_TABLE[a.skills[sk.id]];
      const lv = levelFor(xp);
      const lo = XP_TABLE[lv], hi = XP_TABLE[Math.min(MAX_LEVEL, lv + 1)];
      const pct = lv >= MAX_LEVEL ? 100 : Math.floor(((xp - lo) / (hi - lo)) * 100);
      const next = lv >= MAX_LEVEL ? 'Maxed' : `${(hi - xp).toLocaleString()} XP to ${lv + 1}`;
      return `<div class="skill" title="${esc(sk.does)}"><p><b style="color:${sk.color}">${sk.name}</b><span>${lv}/${MAX_LEVEL}</span></p>
        <div class="bar"><i style="width:${pct}%;background:${sk.color}"></i></div><p class="muted small">${xp.toLocaleString()} XP · ${next}</p></div>`;
    }).join('');
    const total = run ? SKILLS.reduce((t, sk) => t + levelFor(run.xp[sk.id]), 0) : SKILLS.reduce((t, sk) => t + a.skills[sk.id], 0);
    const traits = [a.wallClimb && 'climbs walls', a.id === 'cat' && 'double jump', a.id === 'fox' && 'long dodge roll', a.dig.clay && 'digs clay', a.luck && 'lucky finds'].filter(Boolean);
    const band = run && run.companions.length
      ? run.companions.map((id) => { const h = HOSTAGES.find((x) => x.id === id); return `<li><img src="${this.portraits[id]}" alt="">${esc(h.name)} the ${esc(h.kind)}</li>`; }).join('')
      : '<li class="muted">Free hostages to grow your band.</li>';
    return `<p class="wname">${a.name} <span class="muted small">Total level ${total}</span></p>
      <p class="ability small">${esc(traits.join(', ') || a.ability)}</p>${rows}
      <p class="label">Your band</p><ul class="band">${band}</ul>`;
  }

  settings() {
    return `<div class="row"><button data-act="mute">Sound: ${this.muted ? 'off' : 'on'}</button></div>
      <p class="label">Controls</p>
      <table class="keys">
        <tr><td>Move</td><td>A / D</td></tr><tr><td>Jump</td><td>W</td></tr>
        <tr><td>Aim and shoot</td><td>Arrow keys, or mouse (hold button)</td></tr><tr><td>Climb ladder</td><td>W / S</td></tr>
        <tr><td>Switch gun</td><td>1 to 8, or mouse wheel</td></tr><tr><td>Reload</td><td>R</td></tr><tr><td>Semi / burst</td><td>V</td></tr>
        <tr><td>Dig</td><td>C (+ W or S for up/down)</td></tr><tr><td>Duck</td><td>S</td></tr><tr><td>Dodge roll</td><td>Space (or F / Shift)</td></tr>
        <tr><td>Drop through ledge</td><td>S + W</td></tr><tr><td>Talk</td><td>E</td></tr>
        <tr><td>Pause</td><td>P / Esc</td></tr><tr><td>Mute</td><td>M</td></tr>
      </table>
      <div class="row"><button data-act="quit">${this.confirmQuit ? 'Click again to quit run' : 'Quit to title'}</button></div>`;
  }

  status() {
    const g = this.g, run = g.run;
    if (!run || g.state === 'title' || g.state === 'select') return '<p class="muted wide">Choose an animal to begin.</p>';
    const a = ANIMALS[run.animal];
    const max = g.fx ? g.fx.hearts : 3;
    const hp = g.player ? Math.max(0, g.player.hp) : max;
    const keys = g.keysHeld ? g.keysHeld.size - g.openedGates.size : 0;
    const h = g.hostage;
    const job = h && h.quest && h.state === 'caged' ? `<p>Job: ${h.quest.got}/${h.quest.need} guards</p>` : '';
    return `<img class="portrait" src="${this.portraits[a.id]}" alt="">
      <div><p class="wname">Level ${run.level} <span class="muted small">${zoneName(run.level)}</span></p>
      <p><span class="hearts">${'♥'.repeat(hp)}<span class="muted">${'♥'.repeat(Math.max(0, max - hp))}</span></span> · Lives ${run.lives}</p>
      <p>Scrap ${run.scrap}${keys > 0 ? ' · Key ×' + keys : ''}${g.hasMap ? ' · <span style="color:#7fd8ff">Map</span>' : ''}${g.hasCompass ? ' · <span style="color:#ffd23f">Compass</span>' : ''}</p>${job}</div>`;
  }

  // Minimap of explored rooms. Drawn only when you enter a new room.
  drawMap() {
    const g = this.g, lvl = g.lvl, c = this.mapCtx, cv = this.map;
    if (!lvl || g.state === 'title' || g.state === 'select') {
      cv.hidden = true;
      return;
    }
    cv.hidden = false;
    const s = Math.max(1, Math.floor(Math.min(cv.width / lvl.cols, cv.height / lvl.rows)));
    const ox = Math.floor((cv.width - s * lvl.cols) / 2), oy = Math.floor((cv.height - s * lvl.rows) / 2);
    c.fillStyle = '#1a0714';
    c.fillRect(0, 0, cv.width, cv.height);
    const box = Math.max(1, s - (s > 2 ? 1 : 0));
    for (let i = 0; i < g.visited.length; i++) {
      const seen = g.visited[i];
      if (!seen && !g.hasMap) continue;
      const x = ox + (i % lvl.cols) * s, y = oy + Math.floor(i / lvl.cols) * s;
      c.fillStyle = !seen ? '#4a2f48' : i === lvl.exitCell ? '#ffd23f' : i === lvl.hostageCell ? '#9cf0a0' : i === lvl.startCell ? '#ffffff' : '#8a6a88';
      c.fillRect(x, y, box, box);
    }
    if (g.hasCompass) {
      const mark = (cell, col) => {
        c.fillStyle = col;
        c.fillRect(ox + (cell % lvl.cols) * s - 1, oy + Math.floor(cell / lvl.cols) * s - 1, box + 2, box + 2);
      };
      mark(lvl.exitCell, '#ffd23f');
      for (const gt of lvl.gates) if (!g.keysHeld.has(gt.id)) mark(gt.keyCell, '#ff9a2e');
    }
    if (g.cell >= 0) {
      c.fillStyle = '#ff4057';
      c.fillRect(ox + (g.cell % lvl.cols) * s, oy + Math.floor(g.cell / lvl.cols) * s, Math.max(1, s - 1), Math.max(1, s - 1));
    }
  }
}
