#!/usr/bin/env node
// Copies one game and everything it needs into a folder that works on any web host:  node pack.mjs games/breakpane out/breakpane
import { cp, readFile, writeFile, mkdir, lstat, readdir } from 'node:fs/promises';
import path from 'node:path';
const [from, to] = process.argv.slice(2), root = import.meta.dirname; if (!from || !to) { console.error('node pack.mjs <game folder> <new folder>'); process.exit(2); }
const src = path.resolve(from), out = path.resolve(to); if (out === root || src.startsWith(out + path.sep) || out === src) { console.error('Choose a new folder to write to.'); process.exit(2); }
const there = await readdir(out).catch(() => []); if (there.length && !(there.includes('lib') && (await readdir(path.join(out, 'lib'))).includes('double-wide.js'))) { console.error('That folder already has something else in it. Choose a new one.'); process.exit(2); }
// hidden files and links stay behind: a link in someone else's game could point at anything of yours
const left = [];
await mkdir(path.join(out, 'lib'), {recursive: true}); await cp(src, out, {recursive: true, filter: async f => { const n = path.relative(src, f); if (!n) return true; const no = path.basename(f).startsWith('.') || (await lstat(f)).isSymbolicLink(); if (no && !path.basename(f).startsWith('.check')) left.push(n); return !no; }});
for (const f of ['double-wide.js', 'glass.js', 'LICENSE', 'vendor', 'site/icon.svg']) await cp(path.join(root, f), path.join(out, 'lib', f), {recursive: true});
// every page and script beside index.html, since a game can have a second version
for (const f of await readdir(out)) {
  const file = path.join(out, f); if (f.endsWith('.js')) { const js = await readFile(file, 'utf8'); await writeFile(file, js.replace(/, home: '\.\.\/\.\.\/'/, '')); } if (!f.endsWith('.html')) continue;
  const html = await readFile(file, 'utf8'), fixed = html.replace(/"(?:\.\.\/)+(vendor\/three\.module\.js|double-wide\.js|glass\.js)"/g, '"./lib/$1"').replace(/"(?:\.\.\/)+site\/icon\.svg"/g, '"./lib/site/icon.svg"'); if (fixed === html && f === 'index.html') { console.error('index.html has no import map pointing at double-wide.js, so nothing was changed in it.'); process.exitCode = 1; }
  await writeFile(file, fixed.replace(/^<meta (?:property="og:|name="twitter:)[^\n]*\n/gm, ''));   // the lines for sharing point at the original address
}
if (left.length) console.log('Left out, because they are hidden or are links: ' + left.join(', ').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ').slice(0, 600));
console.log('Ready to host: ' + out);
