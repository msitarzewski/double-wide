// Deep Stack: falling blocks, dropped down a glass well. Fill a whole layer and it shatters.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const NX = 4, NY = 6, ND = 8, S = .68, NEAR = 5.2, LAYER = ['#c57bff', '#7a8cff', '#46b7ee', '#4fd6a5', '#a9dd5a', '#ffd24f', '#ff9f4a', '#ff6f61'], PIECES = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0]]];
const dw = new DoubleWide({name: 'deep-stack', title: 'Deep Stack', tagline: 'Fill a layer to break it.', nearest: NEAR, home: '../../', page: '#081417', accent: '#ffd24f', controls: [['Move', 'mouse or arrows', 'stick'], ['Drop', 'click or space', 'A', 'hold'], ['Turn', 'right-click or E', 'B or RT', 'tap the right'], ['Tip', 'Q', 'LT', 'tap the left']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#04161c', mid: '#0d4350', high: '#071a24', sun: '#7fe6e0', sunSize: .8, dust: 20, dustColor: '#9fc6cc', dustBox: [34, 38, 26, 14]});
scene.add(kit.court(NX * S, NY * S, ND * S, '#cfe6e4', {hoops: ND, strength: .5}));
const floor = new THREE.Mesh(kit.box(NX * S, NY * S, .08, .03), kit.glass('#e8fff8', {tint: .15, thick: .5, frost: .02, glow: .05})); floor.position.z = -ND * S - .05; scene.add(floor);
const grid = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({color: '#cfe6e4', transparent: true, opacity: .3, toneMapped: false}); for (let i = 1; i < NX; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.012, NY * S, .012), m); r.position.set((i - NX / 2) * S, 0, -ND * S + .02); grid.add(r); } for (let i = 1; i < NY; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(NX * S, .012, .012), m); r.position.set(0, (i - NY / 2) * S, -ND * S + .02); grid.add(r); } } scene.add(grid);
const cube = kit.box(S * .95, S * .95, S * .95, .09), live = Array.from({length: 4}, () => { const m = new THREE.Mesh(cube, kit.glass('#f4fbff', {tint: .22, thick: .5, rim: .35, glow: 0})); scene.add(m); return m; }), ghost = Array.from({length: 4}, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(S * .8, S * .8), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .34, toneMapped: false, depthWrite: false})); scene.add(m); return m; }), heap = new THREE.Group(); scene.add(heap);
const at = (x, y, d, v = new THREE.Vector3()) => v.set((x - (NX - 1) / 2) * S, (y - (NY - 1) / 2) * S, -(d + .5) * S); let g;

const spin = c => c.map(([x, y, z]) => [-y, x, z]), tip = c => c.map(([x, y, z]) => [x, -z, y]);
const tidy = c => { const low = [0, 1, 2].map(i => Math.min(...c.map(q => q[i]))); return c.map(q => q.map((v, i) => v - low[i])); }, size = (c, i) => Math.max(...c.map(q => q[i])) + 1;
const free = (c, x, y, d) => c.every(([a, b, e]) => { const X = x + a, Y = y + b, D = d + e; return X >= 0 && X < NX && Y >= 0 && Y < NY && D < ND && (D < 0 || !g.cells[D][Y][X]); });
const drop = (c, x, y, d) => { while (free(c, x, y, d + 1)) d++; return d; }, pace = () => Math.max(.28, 1.15 - g.cleared * .06);
function next() { g.c = tidy(PIECES[Math.floor(Math.random() * PIECES.length)].map(([x, y]) => [x, y, 0])); if (Math.random() < .5) g.c = tidy(spin(g.c)); g.x = Math.floor((NX - size(g.c, 0)) / 2); g.y = Math.floor((NY - size(g.c, 1)) / 2); g.d = 0; g.t = 0; g.show = {x: g.x, y: g.y, d: -1.2}; g.plan = null; if (!free(g.c, g.x, g.y, g.d)) { dw.sfx('thud', {gain: .6, bend: .4}); dw.over(g.score, 'Full to the top'); } }
function reset() { g = {cells: Array.from({length: ND}, () => Array.from({length: NY}, () => Array(NX).fill(null))), score: 0, cleared: 0, note: 0, hold: 0}; heap.clear(); kit.clear(); next(); hud(); }
const hud = () => { dw.text('score', g.score, {x: -1, y: .97, align: 'left'}); dw.text('layers', g.cleared + (g.cleared === 1 ? ' layer' : ' layers'), {x: 1, y: .97, align: 'right', size: .062}); };
const paint = d => kit.glass(LAYER[d], {tint: .78, thick: .5, rim: .2, glow: .05});
function turn(f) { const c = tidy(f(g.c)); for (const [a, b] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [0, -2], [-1, -1]]) if (free(c, g.x + a, g.y + b, g.d)) { g.c = c; g.x += a; g.y += b; dw.sfx('wood', {freq: 420, gain: .16}); return; } dw.sfx('thud', {gain: .15}); }
function slide(x, y) { if (free(g.c, g.x + x, g.y + y, g.d)) { g.x += x; g.y += y; dw.sfx('wood', {freq: 300, gain: .09}); return true; } return false; }
function land() {
  for (const [a, b, e] of g.c) { const D = g.d + e; if (D < 0) continue; const m = new THREE.Mesh(cube, paint(D)); at(g.x + a, g.y + b, D, m.position); heap.add(m); g.cells[D][g.y + b][g.x + a] = m; } dw.sfx('glass', {at: at(g.x, g.y, g.d), freq: 300 + (ND - g.d) * 30, gain: .5}); dw.buzz(50, .3); g.score += g.c.length; let broke = 0;
  for (let d = ND - 1; d >= 0; d--) if (g.cells[d].every(r => r.every(Boolean))) { broke++; for (const r of g.cells[d]) for (const m of r) { heap.remove(m); kit.shatter(m.position, m.material.tone, {n: 3, size: .2, speed: 3.6, along: new THREE.Vector3(0, 0, 2)}); } g.cells.splice(d, 1); g.cells.unshift(Array.from({length: NY}, () => Array(NX).fill(null))); d++; }
  if (broke) { g.cleared += broke; g.score += 100 * broke * broke; g.cells.forEach((l, d) => l.forEach((r, y) => r.forEach((m, x) => { if (m) { m.material = paint(d); m.userData.to = at(x, y, d).z; } }))); for (let i = 0; i < 5; i++) dw.sfx('bell', {freq: 330 * [1, 1.25, 1.5, 2, 2.5][i], wait: i * .07, gain: .25}); dw.buzz(240, .6); }
  hud(); next();
}
const v = new THREE.Vector3();
function draw(dt) {
  const k = Math.min(1, dt * 20), low = drop(g.c, g.x, g.y, g.d), on = dw.state !== 'over'; g.show.x += (g.x - g.show.x) * k; g.show.y += (g.y - g.show.y) * k; g.show.d += (g.d - g.show.d) * Math.min(1, dt * 12);
  live.forEach((m, i) => { const c = g.c[i]; m.visible = !!c && on; if (c) at(g.show.x + c[0], g.show.y + c[1], Math.max(-.4, g.show.d) + c[2], m.position); }); ghost.forEach((m, i) => { const c = g.c[i], top = c && !g.c.some(q => q !== c && q[0] === c[0] && q[1] === c[1] && q[2] < c[2]); m.visible = !!top && on; if (c) { at(g.x + c[0], g.y + c[1], low + c[2], v); m.position.set(v.x, v.y, v.z + S * .5); } });
  for (const m of heap.children) if (m.userData.to !== undefined) m.position.z += (m.userData.to - m.position.z) * Math.min(1, dt * 9); kit.update(dt);
}
dw.run({
  scene, camera, reset,
  update(dt, input) {
    const s = input.step, touch = input.device === 'touch' && !input.fake; if (!touch) { if (s.x) slide(s.x, 0); if (s.y) slide(0, s.y); }
    if ((touch || input.device === 'mouse') && !input.fake) { const w = size(g.c, 0), h = size(g.c, 1), X = Math.round((input.point.x + 1) / 2 * (NX - w)), Y = Math.round((input.point.y + 1) / 2 * (NY - h)); if (X !== g.x) slide(Math.sign(X - g.x), 0); if (Y !== g.y) slide(0, Math.sign(Y - g.y)); }
    if (input.altPressed || s.z > 0) turn(spin); if (s.z < 0) turn(tip);
    let fall = input.pressed && !touch; if (touch) { if (input.fire && !input.moved) { g.hold += dt; if (g.hold > .38 && g.hold < 9) { fall = true; g.hold = 9; } } else { if (input.tapped && g.hold <= .38) turn(input.side < 0 ? tip : spin); if (!input.fire) g.hold = 0; } }   // on a phone: tilt or drag to move, tap to turn, hold to drop
    if (fall) { const d = drop(g.c, g.x, g.y, g.d); g.score += d - g.d; g.d = d; g.show.d = d; land(); } else if ((g.t += dt) >= pace()) { g.t = 0; if (free(g.c, g.x, g.y, g.d + 1)) g.d++; else land(); }
    if (dw.state === 'play') draw(dt);
  },
  attract(dt) { draw(dt); },
  state: () => ({score: g.score, layers: g.cleared, cubes: heap.children.length}),
  bot() {
    if (!g.plan) { let best = null; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { let c = g.c; for (let i = 0; i < a; i++) c = tidy(tip(c)); for (let i = 0; i < b; i++) c = tidy(spin(c)); for (let x = 0; x <= NX - size(c, 0); x++) for (let y = 0; y <= NY - size(c, 1); y++) { if (!free(c, x, y, 0)) continue; const d = drop(c, x, y, 0); let bad = 0; for (const [p, q, e] of c) { bad -= (d + e) * 2; for (let D = d + e + 1; D < ND; D++) if (!g.cells[D][y + q][x + p] && !c.some(o => o[0] === p && o[1] === q && d + o[2] === D)) bad += 7; } bad += (a + b) * .1; if (!best || bad < best.bad) best = {bad, a, b, x, y}; } } g.plan = best || {a: 0, b: 0, x: 0, y: 0}; g.beat = 0; }
    const p = g.plan; if ((g.beat = (g.beat || 0) + 1) % 8) return {}; if (p.a) { p.a--; return {z: -1}; } if (p.b) { p.b--; return {alt: true}; } if (g.x !== p.x) return {x: Math.sign(p.x - g.x)}; if (g.y !== p.y) return {y: Math.sign(p.y - g.y)}; return {fire: true};
  },
});
