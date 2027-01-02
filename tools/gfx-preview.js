// Graphics preview: `node tools/gfx-preview.js <out.html>` writes one page with
// the real game plus a bar that switches the graphics level (src/gfx/) and the
// place while you play. For choosing a level; not part of a release.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = new URL('..', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'fd-gfx-')), out = join(tmp, 'game.js');
const args = [join(root, 'src/main.js'), '--bundle', '--format=iife', '--minify', '--target=es2020', `--outfile=${out}`, '--log-level=warning'];
if (process.env.ESBUILD) execFileSync(process.env.ESBUILD, args, { stdio: 'inherit' });
else execFileSync('npx', ['--yes', 'esbuild@0.24', ...args], { stdio: 'inherit' });
const js = readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
rmSync(tmp, { recursive: true, force: true });

const css = `
#gfx{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;padding:6px 10px;flex:none}
#gfx div{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}
#gfx button,#gfx select{min-height:44px;font:inherit;font-size:17px;color:var(--ink);background:var(--btn);border:1px solid var(--edge);padding:6px 12px}
#gfx button[aria-pressed=true]{background:var(--gold);color:#1a1220;border-color:var(--gold)}
#gfx :focus-visible{outline:2px solid #fff;outline-offset:1px}
#fps{color:var(--mute);min-width:12em}
@media (max-width:759px){#gfx{position:sticky;top:0;z-index:5;background:var(--bg)}}
`;
const bar = `<div id="gfx"><div role="group" aria-label="Graphics level">${['Today', 'Light', 'Medium', 'High', 'Ultra'].map((n, i) => `<button data-l="${i}" aria-pressed="false">${n}</button>`).join('')}</div>
<select id="place" aria-label="Place"></select><span id="fps" aria-live="off"></span></div>`;
const script = `{
const g = window.game, $ = (q) => document.querySelector(q), names = ['Meadow', 'Market', 'Courtyard', 'Castle', 'Dungeon'];
const places = names.flatMap((n, i) => [[i + 1, 'd1', 0, n + ': inside a level'], [i + 1, 'd1', 1, n + ': open world'], [i + 1, 'boss', 0, n + ': boss room']]);
let level = 3;
function setLevel(l) { level = l; g.setGfx(l); document.querySelectorAll('#gfx [data-l]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.l === l))); spent = n = 0; }
// stand somewhere with plenty to look at
function goodSpot() {
  const L = g.lvl, G = g.grid; let best = -1e9, at = null;
  for (let y = 2; y < L.height - 2; y++) for (let x = 2; x < L.width - 2; x++) {
    if (G[y * L.width + x] || G[(y - 1) * L.width + x] || [0, 6].includes(G[(y + 1) * L.width + x])) continue;
    const c = {}; for (let j = y - 6; j <= y + 5; j++) for (let i = x - 12; i <= x + 12; i++) { const q = i < 0 || j < 0 || i >= L.width || j >= L.height ? 11 : G[j * L.width + i]; c[q] = (c[q] || 0) + 1; }
    const near = (o) => Math.abs(o.x / 16 - x) < 11 && Math.abs(o.y / 16 - y) < 5;
    const s = Math.min(c[0] || 0, 190) + 12 * Math.min(4, c[2] || 0) + 8 * Math.min(6, c[6] || 0) + 6 * Math.min(6, c[5] || 0) - 1.2 * (c[11] || 0) + 22 * Math.min(2, g.guards.filter(near).length) + 14 * Math.min(2, g.chests.filter(near).length);
    if (s > best) { best = s; at = [x, y]; }
  }
  if (at) { g.player.x = at[0] * 16 + 3; g.player.y = (at[1] + 1) * 16 - g.player.h; }
}
function go(i) {
  const [phase, id, world] = places[i];
  g.newRun(1); Object.assign(g.run, { seed: 1012, dev: true, god: true }); g.sandbox = null;
  g.devJump(phase, id, !!world); g.run.dev = false; g.setDialog(null);
  if (!world && id === 'd1') goodSpot();
}
let spent = 0, n = 0, t0 = performance.now();
const draw = g.draw;
g.draw = function () { const a = performance.now(); draw.call(this); spent += performance.now() - a; n++; if (a - t0 > 1000) { $('#fps').textContent = Math.round(n * 1000 / (a - t0)) + ' frames a second, ' + (spent / n).toFixed(1) + ' ms to draw'; spent = n = 0; t0 = a; } };
$('#place').innerHTML = places.map((p, i) => '<option value="' + i + '">' + p[3] + '</option>').join('');
$('#place').onchange = (e) => { go(+e.target.value); e.target.blur(); };
document.querySelectorAll('#gfx [data-l]').forEach((b) => (b.onclick = () => { setLevel(+b.dataset.l); b.blur(); }));
addEventListener('keydown', (e) => { if (e.key === '[') setLevel((level + 4) % 5); if (e.key === ']') setLevel((level + 1) % 5); });
setLevel(level);
setTimeout(() => go(0), 50);
}`;
let html = readFileSync(join(root, 'index.html'), 'utf8').replace(/<!-- stamp:start[\s\S]*?<!-- stamp:end -->\n?/, '');
const swap = (a, b) => { if (!html.includes(a)) throw new Error('not found in index.html: ' + a); html = html.replace(a, () => b); };
swap('<title>Final Dawn</title>', '<title>Final Dawn graphics preview</title>');
html = html.replace(/<meta name="claude:search"[^>]*>/, '<meta name="claude:search" content="A playable preview of Final Dawn, a pixel-art side-scrolling shooter, for comparing five graphics levels: today, light, medium, high and ultra. Buttons switch the level live and a menu jumps between dungeons, open worlds and boss rooms.">');
swap('</style>', css + '</style>');
html = html.replace(/<header>[\s\S]*?<\/header>/, () => `<header><h1>Final Dawn graphics preview</h1><span>[ and ] also switch levels. You can't be hurt here.</span></header>\n${bar}`);
swap('<script type="module">import "./src/main.js";</script>', `<script>\n${js}</script>\n<script>\n${script}\n</script>`);
writeFileSync(process.argv[2], html);
console.log(`${process.argv[2]}: ${(html.length / 1024).toFixed(0)} KB`);
