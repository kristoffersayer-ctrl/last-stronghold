// Bullet preview: `node tools/bullet-preview.js <out.html>` writes one page that
// runs the real game and shows the same gunfight in every bullet look.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = new URL('..', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'fd-bul-')), out = join(tmp, 'game.js');
const args = [join(root, 'src/main.js'), '--bundle', '--format=iife', '--minify', '--target=es2020', `--outfile=${out}`, '--log-level=warning'];
if (process.env.ESBUILD) execFileSync(process.env.ESBUILD, args, { stdio: 'inherit' });
else execFileSync('npx', ['--yes', 'esbuild@0.24', ...args], { stdio: 'inherit' });
const js = readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
rmSync(tmp, { recursive: true, force: true });
const game = readFileSync(join(root, 'index.html'), 'utf8');
const style = game.match(/<style>([\s\S]*?)<\/style>/)[1], body = game.match(/<body[^>]*>([\s\S]*?)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');

const LOOKS = [
  ['A', 'Brass round', 'A real bullet shape: brass body, copper nose, dark outline.'],
  ['B', 'Tracer', 'A thin hot streak that fades out behind. No glow around it.'],
  ['C', 'Big slug', 'Fat steel cartoon bullet with a brass base. Easiest to read.'],
  ['D', 'Round shot', 'A plain little ball, like an old arcade shooter.'],
];
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Final Dawn bullet styles</title>
<meta name="claude:search" content="Four bullet looks for the pixel-art shooter Final Dawn, shown side by side in the same gunfight, with brass casings. Buttons change the gun, the place and the speed.">
<style>${style}
html,body{height:auto;min-height:100%;overflow:auto;display:block}
#game-host{position:absolute;left:-5000px;top:0;width:1280px;height:800px;overflow:hidden;visibility:hidden}
#pv{max-width:1240px;margin:0 auto;padding:16px;box-sizing:border-box;color:var(--ink)}
#pv h1{font-size:28px;margin:0 0 4px}
#pv p{margin:0}
#pv .picks{display:flex;flex-wrap:wrap;gap:8px 20px;margin:14px 0}
#pv .picks div{display:flex;flex-wrap:wrap;gap:4px}
#pv button{min-height:44px;font:inherit;font-size:17px;color:var(--ink);background:var(--btn);border:1px solid var(--edge);padding:6px 12px;cursor:pointer}
#pv button[aria-pressed=true]{background:var(--gold);color:#1a1220;border-color:var(--gold)}
#pv :focus-visible{outline:2px solid #fff;outline-offset:1px}
#looks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#looks figure{margin:0;min-width:0}
#looks canvas{display:block;width:100%;height:auto;image-rendering:pixelated;border:1px solid var(--edge);box-sizing:border-box}
#looks figcaption{padding:6px 0 0;line-height:1.35}
#looks b{color:var(--gold);font-size:20px;font-weight:normal;display:block}
@media (max-width:700px){#looks{grid-template-columns:minmax(0,1fr)}#pv{padding:16px 12px}}
</style></head><body>
<div id="game-host" aria-hidden="true" inert>${body}</div>
<main id="pv"><h1>Final Dawn bullet styles</h1><p>The same gunfight four ways. Enemy shots are always red. Brass casings pop out in all four.</p>
<div class="picks"><div role="group" aria-label="Gun" id="guns"></div><div role="group" aria-label="Place" id="spots"></div><div role="group" aria-label="Speed" id="speeds"></div></div>
<div id="looks">${LOOKS.map(([l, n, d]) => `<figure><canvas width="230" height="112" role="img" aria-label="${n}"></canvas><figcaption><b>${l}. ${n}</b>${d}</figcaption></figure>`).join('')}</div></main>
<script>\n${js}</script>
<script>{
const g = window.game, views = [...document.querySelectorAll('#looks canvas')], VW = 230, VH = 112;
const GUNS = [['nine', '9mm'], ['pump', 'Shotgun'], ['tommy', 'Tommy Gun'], ['arauto', 'Assault rifle'], ['hunting', 'Hunting rifle']];
const SPOTS = [[1, 'Meadow'], [3, 'Courtyard'], [5, 'Dungeon']], SPEEDS = [[1, 'Full speed'], [0.25, 'Slow motion']];
let gun = 'nine', phase = 1, speed = 1, next = 0, foe = 1, shots = 0, rest = 0, floorY = 0, ready = false;
g.update = () => {}; g.draw = () => {};
function stage() { // a long clear room to shoot across
  ready = false;
  g.newRun(0); Object.assign(g.run, { seed: 1012, dev: true, god: true }); g.sandbox = null;
  g.devJump(phase, 'd1', false); g.setDialog(null); g.banner = null; g.state = 'play';
  const w = g.lvl.width, x0 = 18, y0 = 12;
  for (let y = y0 - 9; y <= y0 + 4; y++) for (let x = x0 - 6; x < x0 + 26; x++) g.grid[y * w + x] = y > y0 ? 1 : 0;
  for (const k of ['chests', 'turrets', 'forage', 'keys', 'pickups', 'bullets', 'hostages', 'spikes']) if (Array.isArray(g[k])) g[k].length = 0;
  floorY = (y0 + 1) * 16;
  const e = g.guards.find((q) => q.type === 'guard') || g.guards[0];
  g.guards = [e]; Object.assign(e, { x: x0 * 16 + 172, y: floorY - e.h, vx: 0, vy: 0, dir: -1, alerted: true });
  const p = g.player; Object.assign(p, { x: x0 * 16, y: floorY - p.h, vx: 0, vy: 0, face: 1, onGround: true, inv: 0, duck: false, climb: false });
  g.lvl.secrets = []; g.door = null; g.cases.length = 0; g.popups = []; next = 0.2; foe = 0.9; shots = 0; rest = 0;
  pick(gun); ready = true;
}
function pick(id) { gun = id; g.run.guns[id] ||= { mag: 30, ammo: 0 }; g.run.gun = id; g.run.infinite = { [id]: true }; }
const AUTO = { tommy: 8, arauto: 6 };
function step(dt) {
  const p = g.player, e = g.guards[0]; g.t += dt;
  const feet = Math.floor(g.t / 5) % 2; // now and then aim high, to show the angle
  const target = Math.atan2(e.y + 9 - (p.y + 6) - (feet ? 62 : 0), e.x - p.x);
  g.aim = target; p.onGround = true; p.x = 18 * 16; p.vx = 0; p.inv = 0;
  if ((rest -= dt) <= 0 && (next -= dt) <= 0) { g.fire(); next = g.gun.rate; if (AUTO[gun] && ++shots >= AUTO[gun]) { shots = 0; rest = 0.7; } }
  if ((foe -= dt) <= 0) { foe = 1.3; g.bullets.push({ x: e.x - 8, y: p.y + 7, vx: -170, vy: 0, friendly: false, t: 2, dmg: 0 }); }
  e.hp = e.maxHp = 1e6; e.flash = Math.min(e.flash, 0.03);
  const hurt = g.hurt; g.hurt = () => {}; g.updateFx(dt); g.hurt = hurt;
  e.x = 18 * 16 + 172; e.y = floorY - e.h; e.vx = e.vy = 0; e.dir = -1; g.popups.length = 0; g.shake = 0;
}
const real = Object.getPrototypeOf(g);
function paint() {
  const c = g.ctx.canvas; g.hitStop = 0;
  g.camX = Math.round(g.player.x - c.width / 2 + 80); g.camY = Math.round(floorY - 150);
  const rounds = g.drawRounds; g.drawRounds = () => {}; real.drawWorld.call(g, g.ctx); g.drawRounds = rounds;
  const sx = Math.round(g.player.x - g.camX - 26), sy = floorY - g.camY - 88;
  views.forEach((v, i) => { const x = v.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(c, sx, sy, VW, VH, 0, 0, VW, VH); x.translate(-g.camX - sx, -g.camY - sy); g.drawRounds(x, i); });
}
function bar(id, list, get, set) {
  const el = document.getElementById(id);
  const sync = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(list[i][0] === get())));
  for (const [v, n] of list) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { set(v); sync(); }; el.append(b); }
  sync();
}
bar('guns', GUNS, () => gun, (v) => { pick(v); next = 0; rest = 0; shots = 0; });
bar('spots', SPOTS, () => phase, (v) => { phase = v; stage(); });
bar('speeds', SPEEDS, () => speed, (v) => (speed = v));
let last = 0;
function frame(t) { const dt = Math.min(0.034, (t - last) / 1000 || 0); last = t; if (ready && !window.still) { step(dt * speed); paint(); } requestAnimationFrame(frame); }
window.pv = { step, paint, stage, pick, set phase(v) { phase = v; stage(); } };
setTimeout(() => { stage(); requestAnimationFrame(frame); }, 50);
}</script></body></html>`;
writeFileSync(process.argv[2], html);
console.log(`${process.argv[2]}: ${(html.length / 1024).toFixed(0)} KB`);
