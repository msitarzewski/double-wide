// Coil: a glass snake loose in a glass box. Up, down, left, right, and also in and out.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const NX = 6, NY = 11, NZ = 7, S = .5, NEAR = 5.4, INK = '#143a2c', D = NZ * S;
const dw = new DoubleWide({name: 'coil', title: 'Coil', tagline: 'Eat, grow, mind your tail.', nearest: NEAR, home: '../../', page: '#dfe7d2', ink: INK, accent: '#c2402a', card: 'rgba(248,248,236,.92)', depthStick: true, controls: [['Steer', 'arrows or swipe', 'R stick', 'tilt or swipe'], ['Go in', 'E or click', 'L stick ↑', 'tap the right'], ['Come out', 'Q or shift', 'L stick ↓', 'tap the left']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#9fb98c', mid: '#e9ecd3', high: '#b8d8cf', sun: '#fff0b8', sunSize: 1.2, lamp: .9, dust: 26, dustColor: '#8fae7c', dustBox: [30, 34, 26, 12]});
scene.add(kit.court(NX * S, NY * S, D, '#5e7f64', {hoops: 7, strength: .55}));
const at = (c, v = new THREE.Vector3()) => v.set((c[0] - (NX - 1) / 2) * S, (c[1] - (NY - 1) / 2) * S, -(c[2] + .5) * S), same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2], inside = c => c[0] >= 0 && c[0] < NX && c[1] >= 0 && c[1] < NY && c[2] >= 0 && c[2] < NZ;
const beads = [], ball = new THREE.SphereGeometry(S * .5, 28, 20), GREENS = ['#2fa36b', '#7cc957'], eye = new THREE.MeshBasicMaterial({color: '#fffbe8', toneMapped: false}), pupil = new THREE.MeshBasicMaterial({color: '#0d1f18', toneMapped: false});
const face = new THREE.Group(); for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), eye), q = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 10), pupil); e.position.set(x * .12, .13, .17); q.position.set(x * .13, .14, .235); face.add(e, q); } scene.add(face);
const fruit = new THREE.Group(), berry = new THREE.Mesh(new THREE.SphereGeometry(S * .42, 28, 20), kit.glass('#ff4a3d', {tint: .85, thick: .3, glow: .22})); fruit.add(berry); scene.add(fruit);
const rods = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(i === 0 ? NX * S : .016, i === 1 ? NY * S : .016, i === 2 ? D : .016), new THREE.MeshBasicMaterial({color: '#c2402a', transparent: true, opacity: .38, toneMapped: false})); scene.add(m); return m; });   // threads from the fruit to the walls: line up with one and follow it
let g;

function place() { do g.fruit = [NX, NY, NZ].map(n => Math.floor(Math.random() * n)); while (g.body.some(c => same(c, g.fruit))); at(g.fruit, fruit.position); rods[0].position.set(0, fruit.position.y, fruit.position.z); rods[1].position.set(fruit.position.x, 0, fruit.position.z); rods[2].position.set(fruit.position.x, fruit.position.y, -D / 2); }
function reset() { const m = [NX >> 1, NY >> 1, 2]; g = {body: [0, 1, 2, 3].map(i => [m[0], m[1] - i, m[2]]), old: null, dir: [0, 1, 0], want: [], t: 0, grow: 0, score: 0, grace: 0, dead: 0}; g.old = g.body.map(c => [...c]); kit.clear(); place(); hud(); }
const hud = () => dw.text('score', g.score, {x: -1, y: .97, align: 'left'}), pace = () => Math.max(.15, .34 - g.score * .0011);
function turn(d) { const last = g.want.at(-1) || g.dir; if (g.want.length < 2 && !last.some((v, i) => v && d[i])) g.want.push(d); }
function move() {
  if (g.want.length) g.dir = g.want.shift(); const n = g.body[0].map((v, i) => v + g.dir[i]), bad = !inside(n) || g.body.slice(0, -1).some(c => same(c, n));
  if (bad) { if (g.grace++ < (g.score < 100 ? 3 : 1)) { g.old = g.body.map(c => [...c]); dw.sfx('wood', {at: at(g.body[0]), freq: 200, gain: .3}); return; } g.dead = .9; g.body.forEach((c, i) => { if (i < 14) kit.shatter(at(c), GREENS[i % 2], {n: 5, size: .16}); }); dw.sfx('thud', {gain: .6}); return; }   // a beat of mercy before the wall, and more of it while you are learning
  g.grace = 0; g.old = g.body.map(c => [...c]); g.body.unshift(n); if (g.grow > 0) { g.grow--; g.old.push([...g.old.at(-1)]); } else g.body.pop();
  if (same(n, g.fruit)) { g.score += 10; g.grow += 2; kit.shatter(fruit.position, '#ff4a3d', {n: 10}); dw.sfx('bell', {at: fruit.position, freq: 392 * 2 ** ((g.score / 10 % 8) * 2 / 12), gain: .35}); dw.buzz(60, .4); place(); hud(); } else dw.sfx('wood', {at: at(n), freq: 260 + n[2] * -14, gain: .07});
}
const a = new THREE.Vector3(), b = new THREE.Vector3();
function draw(dt) {
  const k = g.dead ? 1 : Math.min(1, g.t / pace()); while (beads.length < g.body.length) { const m = new THREE.Mesh(ball, kit.glass(GREENS[beads.length % 2], {tint: .75, thick: .45, rim: .12})); scene.add(m); beads.push(m); }
  beads.forEach((m, i) => { const c = g.body[i]; m.visible = !!c && !g.dead; if (!c) return; at(g.old[i] || c, a); at(c, b); m.position.lerpVectors(a, b, k); m.scale.setScalar(i ? .98 - .34 * i / g.body.length : 1.12); });
  face.visible = !g.dead; face.position.copy(beads[0].position); face.rotation.set(0, 0, 0); face.scale.setScalar(1.12); berry.scale.setScalar(1 + Math.sin(dw.time * 4) * .06); kit.update(dt);
}
dw.run({
  scene, camera, reset,
  update(dt, input) {
    if (g.dead) { if ((g.dead -= dt) <= 0) { g.dead = 0; dw.over(g.score, 'All in pieces'); } draw(dt); return; }
    const s = input.step; if (s.x) turn([s.x, 0, 0]); else if (s.y) turn([0, s.y, 0]); if (s.z) turn([0, 0, s.z]); if (input.tapped) turn([0, 0, input.side < 0 ? -1 : 1]); if (input.altPressed) turn([0, 0, -1]);
    if (!g.off) { if (input.step.x || input.step.y || input.step.z || input.tapped) g.off = true; else { dw.text('go', 'Steer to start', {y: -.62, size: .1}); draw(dt); return; } dw.text('go', null); }   // nothing moves until you do
    if ((g.t += dt) >= pace()) { g.t = 0; move(); } draw(dt);
  },
  attract(dt) { draw(dt); },
  state: () => ({score: g.score, length: g.body.length, heading: g.dir.join()}),
  bot() { const h = g.body[0], ok = d => { const n = h.map((v, i) => v + d[i]); return inside(n) && !g.body.some(c => same(c, n)); }, all = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(ok), far = d => h.reduce((q, v, i) => q + Math.abs(v + d[i] - g.fruit[i]), 0), d = all.sort((q, r) => far(q) - far(r))[0]; if (!d || (g.off && (g.t < pace() * .5 || same(d, g.dir)))) return {}; return {x: d[0], y: d[1], z: d[2]}; },
});
