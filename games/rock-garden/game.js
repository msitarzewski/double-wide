// Rock Garden: fly through tumbling glass rocks. Big ones split into smaller ones. The ring hangs at the distance of whatever you would hit.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const NEAR = 5, BX = 1.5, BY = 2.9, FAR = 38, clamp = THREE.MathUtils.clamp, SIZES = [{r: 1.25, points: 20}, {r: .78, points: 50}, {r: .46, points: 100}], TONES = ['#cfd8ff', '#ffc9e0', '#c8ffe6', '#ffe1b0'], CORES = ['#5b6dff', '#ff4f97', '#19c98a', '#ff9420'];
const dw = new DoubleWide({name: 'rock-garden', title: 'Rock Garden', tagline: 'Split the rocks. Mind the bits.', nearest: NEAR, home: '../../', page: '#0a0812', accent: '#ffb3d1', controls: [['Fly', 'mouse or arrows', 'stick'], ['Fire', 'click or space', 'A', 'tap or hold']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 300); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#0a0618', mid: '#33124f', high: '#070512', sun: '#ff86b8', sunSize: .26, lamp: 1.1});
const rocks = [0, 1, 2, 3, 4].map(i => kit.rock(1, i + 1, 1)), core = new THREE.IcosahedronGeometry(.34, 0), cores = CORES.map(c => new THREE.MeshBasicMaterial({color: c, toneMapped: false})), field = new THREE.Group(); scene.add(field);
const ship = new THREE.Mesh(kit.join([[kit.box(.18, .16, .9, .07)], [kit.box(.9, .05, .34, .02), 0, 0, .2], [kit.box(.05, .3, .28, .02), 0, .14, .28]]), kit.glass('#ffe0ef', {tint: .3, thick: .3, rim: .5, glow: .05})), flame = kit.glow('#ff8fc0', .6, .9); flame.position.z = .5; ship.add(flame); scene.add(ship);
const ring = new THREE.Mesh(new THREE.TorusGeometry(.4, .016, 8, 44), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .85, toneMapped: false})); scene.add(ring);
const stars = Array.from({length: 90}, () => { const s = kit.glow(Math.random() < .3 ? '#ffc9a8' : '#cfd4ff', .10 + Math.random() * .14, .9); s.position.set((Math.random() - .5) * 26, (Math.random() - .5) * 44, -Math.random() * 60); scene.add(s); return s; });
const shots = Array.from({length: 14}, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1.1), new THREE.MeshBasicMaterial({color: '#fff2c9', toneMapped: false})); m.add(kit.glow('#ffd27a', .55, .7)); m.visible = false; scene.add(m); return m; }); let g;

function rock(size, tone, p, v) { const m = new THREE.Mesh(rocks[Math.floor(Math.random() * rocks.length)], kit.glass(TONES[tone], {tint: .5, thick: .7, spread: .16, rim: .22})), s = SIZES[size].r; m.add(new THREE.Mesh(core, cores[tone])); m.scale.setScalar(s); m.position.copy(p); m.userData = {size, tone, r: s * 1.05, v, w: new THREE.Vector3().randomDirection().multiplyScalar(.5 + Math.random() * (size + 1) * .7)}; field.add(m); return m; }
function spawn() { const wide = 1.25, easy = g.time < 12, p = new THREE.Vector3((Math.random() - .5) * 2 * BX * wide, (Math.random() - .5) * 2 * BY * wide, -FAR); if (Math.random() < .35 && !easy) { p.x = g.sx; p.y = g.sy; } rock(Math.random() < .7 ? 0 : 1, Math.floor(Math.random() * 4), p, new THREE.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .3, 0)); }
function reset() { g = {score: 0, lives: 3, sx: 0, sy: -.6, cool: 0, safe: 2, next: 0, time: 0}; field.clear(); kit.clear(); for (const m of shots) m.visible = false; hud(); }
function hud() { dw.text('score', g.score, {x: -1, y: .97, align: 'left'}); dw.text('lives', '▲'.repeat(Math.max(0, g.lives - 1)), {x: 1, y: .97, align: 'right', size: .06, color: '#ffb3d1'}); }
const pace = () => Math.min(14, 6 + g.time * .05);
function split(m) { const {size, tone} = m.userData; field.remove(m); g.score += SIZES[size].points; hud(); kit.shatter(m.position, TONES[tone], {n: 10 + 4 * (2 - size), size: .13 + .05 * (2 - size), speed: 3.4, fall: 0, life: .9}); dw.sfx('glass', {at: m.position, freq: [260, 420, 700][size], gain: .7}); dw.buzz(60, .3);
  if (size < 2) for (const s of [-1, 1]) { const a = Math.random() * 6.28, v = new THREE.Vector3(Math.cos(a) * s, Math.sin(a) * s, 0).multiplyScalar(.9 + size * .5); rock(size + 1, tone, m.position.clone().addScaledVector(v, .3), v); } }
const inLine = () => field.children.filter(m => Math.hypot(m.position.x - g.sx, m.position.y - g.sy) < m.userData.r + .1 && m.position.z < -.6 && m.position.z > -20).sort((a, b) => b.position.z - a.position.z)[0];
function drift(dt, v) { for (const s of stars) { s.position.z += v * dt * .8; if (s.position.z > -.5) { s.position.z -= 60; } } for (const m of [...field.children]) { const u = m.userData; m.position.addScaledVector(u.v, dt); m.position.z += v * dt; m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; const k = clamp((1.3 - m.position.z) / .8, 0, 1); m.scale.setScalar(SIZES[u.size].r * k); if (k <= 0) field.remove(m); } }   // rocks that get past shrink away before they are too close to look at
function draw(dt) { ship.position.set(g.sx, g.sy, 0); camera.position.x += (g.sx * .45 - camera.position.x) * Math.min(1, dt * 6); camera.position.y += (g.sy * .45 - camera.position.y) * Math.min(1, dt * 6); flame.material.opacity = .7 + Math.random() * .3; const t = inLine(); ring.position.set(g.sx, g.sy, t ? t.position.z + t.userData.r : -20); ring.scale.setScalar(t ? 1 : 2.2); ring.material.color.set(t ? '#ffe7a0' : '#8f86c9'); ring.visible = dw.state === 'play'; kit.update(dt); }

dw.run({
  scene, camera, reset,
  update(dt, input) {
    g.time += dt; g.safe -= dt; g.cool -= dt; const k = Math.min(1, dt * 11), px = g.sx, py = g.sy; g.sx += (input.point.x * BX - g.sx) * k; g.sy += (input.point.y * BY - g.sy) * k; ship.rotation.set(clamp((g.sy - py) / dt * .07, -.5, .5), 0, clamp((px - g.sx) / dt * .14, -.8, .8)); ship.visible = g.safe <= 0 || Math.floor(g.safe * 10) % 2 === 0;
    if ((g.next -= dt) <= 0) { spawn(); g.next = Math.max(.38, 1.15 - g.time * .007); } drift(dt, pace());
    if ((input.pressed || input.fire) && g.cool <= 0) { const m = shots.find(q => !q.visible); if (m) { m.visible = true; m.position.set(g.sx, g.sy, -.7); g.cool = .2; dw.sfx('zap', {at: m.position, freq: 1300, gain: .14}); } }
    for (const m of shots) { if (!m.visible) continue; const old = m.position.z; m.position.z -= 40 * dt; if (m.position.z < -20) { m.visible = false; continue; } const hit = field.children.filter(q => Math.hypot(q.position.x - m.position.x, q.position.y - m.position.y) < q.userData.r + .08 && q.position.z < old + q.userData.r + .3 && q.position.z > m.position.z - q.userData.r).sort((a, b) => b.position.z - a.position.z)[0]; if (hit) { m.visible = false; split(hit); } }
    if (g.safe <= 0) { const hit = field.children.find(m => Math.abs(m.position.z) < m.userData.r * .8 && Math.hypot(m.position.x - g.sx, (m.position.y - g.sy) * 1.2) < m.userData.r * .85 + .16); if (hit) { split(hit); g.lives--; g.safe = 2.2; kit.shatter(ship.position, '#ffe0ef', {n: 24, size: .18, fall: 0}); dw.sfx('thud', {gain: .7, bend: .4}); dw.buzz(320, .8); hud(); if (g.lives <= 0) { draw(dt); dw.over(g.score, 'Shattered'); return; } } }
    draw(dt);
  },
  attract(dt) { g.next -= dt; if (g.next <= 0) { spawn(); g.next = 1.1; } drift(dt, 5); g.sx = Math.sin(dw.time * .7) * .9; g.sy = -1.9 + Math.sin(dw.time * .9) * .3; draw(dt); },
  state: () => ({score: g.score, lives: g.lives, rocks: field.children.length}),
  bot() { const near = field.children.filter(m => m.position.z < -1 && m.position.z > -20 && Math.abs(m.position.x) < BX && Math.abs(m.position.y) < BY).sort((a, b) => b.position.z - a.position.z), t = near[0], danger = field.children.find(m => m.position.z > -5 && m.position.z < 1 && Math.hypot(m.position.x - g.sx, m.position.y - g.sy) < m.userData.r + .5); let x = t ? t.position.x : 0, y = t ? t.position.y : 0; if (danger && danger.position.z > -3) { x = g.sx + Math.sign(g.sx - danger.position.x || 1) * 1.2; y = g.sy + Math.sign(g.sy - danger.position.y || 1) * 1.2; if (Math.abs(x) > BX) x = -x * .6; } return {fire: true, point: {x: clamp(x / BX, -1, 1), y: clamp(y / BY, -1, 1)}}; },
});
