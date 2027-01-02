// Offline build: `npm run offline` writes LastStronghold-offline.html, the whole
// game in one file (every module bundled into a plain script), so it opens
// with a double-click from disk in Chrome, Firefox or Edge. No server needed.
// Uses esbuild through npx (downloaded on first run). Not part of the normal
// release flow: run it when you want a fresh offline copy.
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const tmp = mkdtempSync(join(tmpdir(), 'fd-offline-'));
const out = join(tmp, 'game.js');
const esbuild = process.env.ESBUILD;
const args = [join(root, 'src/main.js'), '--bundle', '--format=iife', '--minify', '--target=es2020', `--outfile=${out}`, '--log-level=warning'];
if (esbuild) execFileSync(esbuild, args, { stdio: 'inherit' });
else execFileSync('npx', ['--yes', 'esbuild@0.24', ...args], { stdio: 'inherit', shell: process.platform === 'win32' });
const js = readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
rmSync(tmp, { recursive: true, force: true });

let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html.replace(/<!-- stamp:start[\s\S]*?<!-- stamp:end -->\n?/, '');
const tag = '<script type="module">import "./src/main.js";</script>';
if (!html.includes(tag)) throw new Error('module script tag not found in index.html');
// The open-world song and the meows go inside the file too.
const packed = ['village', 'cat'].filter((n) => existsSync(join(root, `audio/${n}.mp3`))).map((n) => `${n}:"${readFileSync(join(root, `audio/${n}.mp3`), 'base64')}"`);
const songs = packed.length ? `<script>LS_SONGS={${packed.join()}}</script>\n` : '';
html = html.replace(tag, () => `${songs}<script>\n${js}</script>`);
writeFileSync(join(root, 'LastStronghold-offline.html'), html);
console.log(`LastStronghold-offline.html: ${(html.length / 1024).toFixed(0)} KB`);
