// Here They Come: ranks of glass creatures march down the hall at you. Shoot them before they arrive.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const W = 3.4, H = 5.4, L = 11, NEAR = 5.4, U = .142, clamp = THREE.MathUtils.clamp;
const dw = new DoubleWide({name: 'here-they-come', title: 'Here They Come', tagline: 'Hold them off.', nearest: NEAR, home: '../../', page: '#0b1024', accent: '#ff9d6b', controls: [['Move', 'mouse or arrows', 'stick'], ['Fire', 'click or space', 'A', 'tap or hold']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#070a1c', mid: '#16357a', high: '#0a1030', sun: '#4aa8ff', sunSize: .6, dust: 36, dustColor: '#8fb0ff', dustBox: [40, 44, 30, 20]});
scene.add(kit.court(W, H, L, '#9db8ff', {hoops: 6, strength: .42}));

// creatures drawn as rows of blocks, two poses each
const KINDS = [
  {tone: '#ff7d5c', points: 10, art: [['#....#', '##..##', '######', '.####.', '..##..', '.#..#.'], ['......', '##..##', '######', '######', '#.##.#', '..##..']]},   // moth
  {tone: '#ffcf5a', points: 20, art: [['#.##.#', '######', '.####.', '######', '#....#', '.#..#.'], ['#.##.#', '######', '######', '.####.', '.#..#.', '#....#']]},   // crab
  {tone: '#7be3ff', points: 30, art: [['..##..', '.#..#.', '######', '#.##.#', '######', '..##..'], ['..##..', '.#..#.', '######', '##..##', '######', '.#..#.']]}];   // lantern
for (const k of KINDS) { k.geo = k.art.map(a => kit.join(a.flatMap((row, y) => [...row].map((c, x) => c === '#' ? [kit.box(U * 1.02, U * 1.02, U * 2.2, .022, 1), (x - 2.5) * U, (2.5 - y) * U, 0] : null).filter(Boolean)))); k.mat = kit.glass(k.tone, {tint: .75, thick: .35, glow: .24, rim: .5}); }
const ship = new THREE.Mesh(kit.join([[kit.box(.17, .15, .8, .06)], [kit.box(.92, .05, .28, .02), 0, -.02, .14], [kit.box(.05, .26, .24, .02), 0, .15, .22], [kit.box(.06, .06, .5, .02), -.42, -.02, -.02], [kit.box(.06, .06, .5, .02), .42, -.02, -.02]]), kit.glass('#d5ecff', {tint: .3, thick: .3, rim: .5, glow: .05})); ship.add(kit.glow('#7fb8ff', .55, .8)); ship.children[0].position.z = .42; scene.add(ship);
const ring = new THREE.Mesh(new THREE.TorusGeometry(.42, .016, 8, 44), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .8, toneMapped: false})); scene.add(ring);   // hangs at the distance of whatever you would hit
const pool = (n, make) => Array.from({length: n}, () => { const m = make(); m.visible = false; scene.add(m); return m; }), bolt = (c, l) => () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, l), new THREE.MeshBasicMaterial({color: c, toneMapped: false})); m.add(kit.glow(c, .5, .7)); return m; };
const mine = pool(12, bolt('#bfe2ff', .7)), theirs = pool(10, bolt('#ff8a5a', .3)), foes = new THREE.Group(), shields = new THREE.Group(); scene.add(foes, shields); let g;

function wave() {
  foes.clear(); shields.clear(); g.x = 0; g.dir = 1; g.z = -L + 4.6; g.pose = 0; g.beat = 0; const deep = Math.min(3, 1 + Math.ceil(g.wave / 2)); g.total = 0;
  for (let l = 0; l < deep; l++) for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const k = KINDS[l], m = new THREE.Mesh(k.geo[0], k.mat); m.userData = {k, home: [(c - 1) * .96, (r - 1.5) * 1.12, -l * 1.6]}; foes.add(m); g.total++; }
  for (const [x, y] of [[-.95, -1.3], [.95, -1.3], [-.95, 1.3], [.95, 1.3]]) { const m = new THREE.Mesh(kit.box(.82, .82, .1, .05), kit.glass('#b9d4ff', {tint: .2, thick: .4, rim: .3})); m.position.set(x, y, -2.4); m.userData.hp = 4; shields.add(m); } march(0);
}
function reset() { g = {score: 0, lives: 3, wave: 1, sx: 0, sy: -1.2, cool: 0, safe: 0, shoot: 3.5, note: 0, gap: 0}; for (const m of [...mine, ...theirs]) m.visible = false; kit.clear(); wave(); hud(); }
function hud() { dw.text('score', g.score, {x: -1, y: .97, align: 'left'}); dw.text('lives', '▲'.repeat(Math.max(0, g.lives - 1)), {x: 1, y: .97, align: 'right', size: .06, color: '#9fd0ff'}); }
const spare = list => list.find(m => !m.visible), beat = () => Math.max(.10, (.62 - .04 * g.wave) * (.22 + .78 * foes.children.length / g.total));
function march(step) { for (const m of foes.children) { const [x, y, z] = m.userData.home; m.position.set(g.x + x, y, g.z + z); if (step) m.geometry = m.userData.k.geo[g.pose]; } }
function step() { g.pose ^= 1; const wide = Math.max(...foes.children.map(m => Math.abs(m.userData.home[0] + g.x + g.dir * .16))); if (wide > W / 2 - .42) { g.dir *= -1; g.z += .24; } else g.x += g.dir * .16; march(1); dw.sfx('thud', {freq: [98, 87, 82, 73][g.note++ % 4], gain: .28}); }
const inLine = () => foes.children.filter(m => Math.abs(m.position.x - g.sx) < .52 && Math.abs(m.position.y - g.sy) < .52).sort((a, b) => b.position.z - a.position.z)[0];
function draw(dt) { ship.position.set(g.sx, g.sy, 0); const t = inLine(); ring.position.set(g.sx, g.sy, t ? t.position.z + .3 : -L); ring.scale.setScalar(t ? 1 : 1.6); ring.material.color.set(t ? '#ffe9a8' : '#8fa8e0'); ring.visible = dw.state === 'play'; kit.update(dt); }

dw.run({
  scene, camera, reset,
  update(dt, input) {
    const k = Math.min(1, dt * 16), px = g.sx; g.sx += (input.point.x * (W / 2 - .42) - g.sx) * k; g.sy += (input.point.y * (H / 2 - .3) - g.sy) * k; ship.rotation.set(0, 0, clamp((px - g.sx) / dt * .16, -.7, .7)); ship.visible = g.safe <= 0 || Math.floor(g.safe * 10) % 2 === 0; g.safe -= dt; g.cool -= dt;
    if ((input.pressed || input.fire) && g.cool <= 0) { const m = spare(mine); if (m) { m.visible = true; m.position.set(g.sx, g.sy, -.5); g.cool = .24; dw.sfx('zap', {at: m.position, freq: 1100, gain: .16}); } }
    for (const m of mine) { if (!m.visible) continue; const old = m.position.z; m.position.z -= 26 * dt; if (m.position.z < -L - 2) { m.visible = false; continue; }
      const hit = foes.children.filter(f => Math.abs(f.position.x - m.position.x) < .52 && Math.abs(f.position.y - m.position.y) < .52 && f.position.z < old + .3 && f.position.z > m.position.z - .3).sort((a, b) => b.position.z - a.position.z)[0];
      if (hit) { m.visible = false; foes.remove(hit); g.score += hit.userData.k.points; kit.shatter(hit.position, hit.userData.k.tone, {n: 14, size: .17, speed: 3}); dw.sfx('glass', {at: hit.position, freq: 420 + hit.userData.k.points * 9, gain: .6}); dw.buzz(50, .3); hud(); } }
    if (foes.children.length) { if ((g.beat += dt) >= beat()) { g.beat = 0; step(); } if ((g.shoot -= dt) <= 0) { g.shoot = Math.max(.45, 2.3 - g.wave * .22) * (.6 + Math.random() * .8); const m = spare(theirs), front = foes.children.filter(f => !foes.children.some(o => o !== f && o.userData.home[0] === f.userData.home[0] && o.userData.home[1] === f.userData.home[1] && o.position.z > f.position.z)), f = front.sort((a, b) => Math.hypot(a.position.x - g.sx, a.position.y - g.sy) - Math.hypot(b.position.x - g.sx, b.position.y - g.sy))[Math.floor(Math.random() * Math.min(3, front.length))]; if (m && f) { m.visible = true; m.position.copy(f.position); dw.sfx('zap', {at: f.position, freq: 420, gain: .3}); } } }
    else if (!g.gap) { g.gap = 1.6; g.score += 50; hud(); dw.text('mid', 'Wave ' + (g.wave + 1), {y: .1, size: .15}); for (let i = 0; i < 4; i++) dw.sfx('bell', {freq: 392 * [1, 1.25, 1.5, 2][i], wait: i * .09, gain: .25}); } else if ((g.gap -= dt) <= 0) { g.gap = 0; g.wave++; dw.text('mid', null); wave(); }
    for (const m of theirs) { if (!m.visible) continue; const old = m.position.z; m.position.z += (3.4 + g.wave * .3) * dt; const s = old < -2.4 && m.position.z >= -2.4 && shields.children.find(q => Math.abs(q.position.x - m.position.x) < .45 && Math.abs(q.position.y - m.position.y) < .45);
      if (s) { m.visible = false; s.userData.hp--; s.material = kit.glass('#b9d4ff', {tint: .2 + .1 * (4 - s.userData.hp), thick: .4, rim: .3, frost: .012 * (4 - s.userData.hp)}); dw.sfx('glass', {at: s.position, freq: 300, gain: .4}); if (s.userData.hp <= 0) { shields.remove(s); kit.shatter(s.position, '#b9d4ff', {n: 20, size: .2}); } }
      else if (m.position.z > -.35 && old <= .35 && Math.abs(m.position.x - g.sx) < .4 && Math.abs(m.position.y - g.sy) < .22 && g.safe <= 0) { m.visible = false; hurt(); } else if (m.position.z > .6) m.visible = false; }
    if (foes.children.some(f => f.position.z > -2.7)) { g.lives = 0; dw.over(g.score, 'They got through'); } draw(dt);
  },
  attract(dt) { g.beat += dt; if (g.beat > .6) { g.beat = 0; g.pose ^= 1; march(1); } draw(dt); },
  state: () => ({score: g.score, lives: g.lives, wave: g.wave, left: foes.children.length}),
  bot() { const t = [...foes.children].sort((a, b) => b.position.z - a.position.z || Math.abs(a.position.x - g.sx) - Math.abs(b.position.x - g.sx))[0], danger = theirs.find(m => m.visible && m.position.z > -4 && Math.abs(m.position.x - g.sx) < .6 && Math.abs(m.position.y - g.sy) < .4); let x = t ? t.position.x : 0, y = t ? t.position.y : 0; if (danger) y = g.sy + (g.sy > 0 ? -1 : 1); return {fire: true, point: {x: x / (W / 2 - .42), y: y / (H / 2 - .3)}}; },
});
function hurt() { g.lives--; g.safe = 2.6; kit.shatter(ship.position, '#d5ecff', {n: 22, size: .18}); dw.sfx('thud', {gain: .6, bend: .4}); dw.sfx('glass', {freq: 240, gain: .5}); dw.buzz(300, .7); hud(); if (g.lives <= 0) dw.over(g.score, 'Shattered'); }
