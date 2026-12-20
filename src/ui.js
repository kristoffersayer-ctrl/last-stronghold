// The panels around the game screen: game log / dialogue box (bottom left),
// tabbed side panel (inventory, equipment, skills, settings) and a status box.
import { ANIMALS, HOSTAGES } from './animals.js';
import { TIERS, INVENTORY_SIZE, salvageValue } from './loot.js';
import { zoneName } from './theme.js';
import { toggleMute } from './sfx.js';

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
    this.chipUrls = game.sprites.chips.map((c) => c.toDataURL());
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
    if (act === 'equip') { g.equipFromPack(+i); this.picked = -1; }
    if (act === 'salvage') { g.salvage(+i); this.picked = -1; }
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
    const key = `${g.state}|${g.run ? g.run.level : 0}|${g.player ? g.player.hp : 0}`;
    if (key !== this.lastKey) { this.lastKey = key; this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tab);
    this.bodyEl.innerHTML = this[this.tab]();
    this.statusEl.innerHTML = this.status();
  }

  weaponLine(w) {
    const t = TIERS[w.tier];
    return `<p class="wname" style="color:${t.color}">${esc(w.name)}</p>
      <p class="tier" style="color:${t.color}">${t.name}</p>
      <p>Damage ${w.dmg} · ${w.shots} shot${w.shots > 1 ? 's' : ''} · ${(1 / w.rate).toFixed(1)}/s${w.pierce ? ' · pierces' : ''}</p>`;
  }

  inventory() {
    const run = this.g.run;
    if (!run) return '<p class="muted">Start a run to collect loot.</p>';
    const slots = [];
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      const w = run.inventory[i];
      slots.push(w
        ? `<button class="slot${i === this.picked ? ' on' : ''}" data-act="pick" data-i="${i}" style="--c:${TIERS[w.tier].color}" title="${esc(TIERS[w.tier].name + ' ' + w.name)}"><img src="${this.chipUrls[w.tier]}" alt=""></button>`
        : '<span class="slot"></span>');
    }
    const w = run.inventory[this.picked];
    const detail = w
      ? `${this.weaponLine(w)}<div class="row"><button data-act="equip" data-i="${this.picked}">Equip</button><button data-act="salvage" data-i="${this.picked}">Salvage +${salvageValue(w)}</button></div>`
      : `<p class="muted">${run.inventory.length ? 'Pick an item to equip or salvage it.' : 'Loot you pick up lands here.'}</p>`;
    return `<div class="grid">${slots.join('')}</div><div class="detail">${detail}</div>`;
  }

  equipment() {
    const run = this.g.run;
    if (!run) return '<p class="muted">Nothing equipped yet.</p>';
    const w = run.weapon;
    return `<p class="label">Weapon</p><div class="equip"><span class="slot" style="--c:${TIERS[w.tier].color}"><img src="${this.chipUrls[w.tier]}" alt=""></span><div>${this.weaponLine(w)}</div></div>
      <p class="label">Head · Body · Charm</p><p class="muted">Empty. Armour and charms come in a later update.</p>`;
  }

  skills() {
    const g = this.g, run = g.run;
    const a = ANIMALS[run ? run.animal : g.sel];
    const rows = [['Hearts', a.hp], ['Speed', a.speed], ['Jump', a.jump], ['Luck', (a.luck + (run ? run.companions.length * 0.5 : 0)).toFixed(1)], ['Trigger', a.rate < 1 ? 'Quick' : 'Normal']];
    const band = run && run.companions.length
      ? run.companions.map((id) => { const h = HOSTAGES.find((x) => x.id === id); return `<li><img src="${this.portraits[id]}" alt="">${esc(h.name)} the ${esc(h.kind)}</li>`; }).join('')
      : '<li class="muted">Free hostages to grow your band.</li>';
    return `<p class="wname">${a.name}</p><p class="ability">${esc(a.ability)}</p>
      <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
      <p class="label">Your band</p><ul class="band">${band}</ul>`;
  }

  settings() {
    return `<div class="row"><button data-act="mute">Sound: ${this.muted ? 'off' : 'on'}</button></div>
      <p class="label">Controls</p>
      <table class="keys">
        <tr><td>Move</td><td>Arrows / A D</td></tr><tr><td>Jump</td><td>Z / Space</td></tr>
        <tr><td>Shoot</td><td>X / J</td></tr><tr><td>Talk</td><td>Up / W / E</td></tr>
        <tr><td>Dash (fox)</td><td>Shift</td></tr><tr><td>Pause</td><td>P / Esc</td></tr><tr><td>Mute</td><td>M</td></tr>
      </table>
      <div class="row"><button data-act="quit">${this.confirmQuit ? 'Click again to quit run' : 'Quit to title'}</button></div>`;
  }

  status() {
    const g = this.g, run = g.run;
    if (!run || g.state === 'title' || g.state === 'select') return '<p class="muted wide">Choose an animal to begin.</p>';
    const a = ANIMALS[run.animal];
    const hp = g.player ? Math.max(0, g.player.hp) : a.hp;
    const keys = g.keysHeld ? g.keysHeld.size - g.openedGates.size : 0;
    const h = g.hostage;
    const job = h && h.quest && h.state === 'caged' ? `<p>Job: ${h.quest.got}/${h.quest.need} guards</p>` : '';
    return `<img class="portrait" src="${this.portraits[a.id]}" alt="">
      <div><p class="wname">Level ${run.level}</p><p class="muted">${zoneName(run.level)}</p>
      <p><span class="hearts">${'♥'.repeat(hp)}<span class="muted">${'♥'.repeat(Math.max(0, a.hp - hp))}</span></span> · Lives ${run.lives}</p>
      <p>Scrap ${run.scrap}${keys > 0 ? ' · Key ×' + keys : ''}</p>${job}</div>`;
  }
}
