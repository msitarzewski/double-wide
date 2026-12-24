// Breakpane: a wall of stained glass, three panes deep. Break all of it.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';
import { create, W, H, L, BOX } from './rules.js';

const NEAR = 4.9, LAYERS = [['#ff8a4c', '#ffd05e'], ['#ff5d8a', '#c77bff'], ['#48dcd0', '#6fa4ff']], CREAM = '#fff4dc';
const dw = new DoubleWide({name: 'breakpane', title: 'Breakpane', tagline: 'Break all the glass.', nearest: NEAR, home: '../../', page: '#10101f', accent: '#ffc46b', controls: [['Move', 'mouse or arrows', 'stick'], ['Serve', 'click or space', 'A']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#0c1024', mid: '#3a2a5c', high: '#0d1533', sun: '#ff9a4d', sunSize: .8, dust: 40, dustColor: '#ffb873', dustBox: [30, 34, 30, 12]});
const at = (p, v = new THREE.Vector3()) => v.set(p[0], p[1], -p[2]);          // the rules count away from you as plus; three.js counts it as minus
scene.add(kit.court(W, H, L, '#ffd9a8', {hoops: 5, strength: .55}));

const paddle = new THREE.Mesh(kit.box(1.4, 1.4, .16, .07), kit.glass('#d9f3ff', {tint: .22, thick: .5, rim: .35})); scene.add(paddle);
const balls = [0, 1, 2, 3].map(() => { const b = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(.10, 24, 16), new THREE.MeshBasicMaterial({color: '#fff6da', toneMapped: false})); b.add(core, kit.glow('#ffb84d', .95, .85)); scene.add(b); return b; });
const wall = new THREE.Group(); scene.add(wall); let game, panes = new Map(), flash = 0, wait = 0;

function build() { wall.clear(); panes.clear(); for (const b of game.boxes) { const c = b.gold ? '#ffe27a' : LAYERS[b.l][Math.round((b.p[0] + b.p[1]) / BOX + 20) % 2], m = new THREE.Mesh(kit.box(BOX * .93, BOX * .93, BOX * .8, .09), kit.glass(c, {tint: .72, thick: .55, glow: b.gold ? .35 : .04, rim: .25})); at(b.p, m.position); if (b.gold) m.add(kit.glow('#ffd34d', 1.1, .5)); wall.add(m); panes.set(b, m); } }
function reset() { const best = dw.best; game = create(); game.best = best; game.start(); build(); kit.clear(); flash = 0; hud(); }
function hud() { dw.text('score', game.score, {x: -1, y: .96, align: 'left', color: CREAM}); dw.text('lives', '●'.repeat(Math.max(0, game.lives - 1)), {x: 1, y: .96, align: 'right', size: .06, color: '#ffc46b'}); }

function hear(e) {
  const p = at(e.p);
  if (e.k === 'pad') { dw.sfx('glass', {at: p, freq: 660}); dw.buzz(45, .2); flash = 1; }
  if (e.k === 'wall') dw.sfx('wood', {at: p, gain: .13});
  if (e.k === 'miss') { dw.sfx('thud', {at: p, gain: .5, bend: .5}); dw.buzz(240, .5); }
  if (e.k === 'clear') for (let i = 0; i < 5; i++) dw.sfx('bell', {freq: 392 * [1, 1.25, 1.5, 2, 2.5][i], wait: i * .09, gain: .22});
  if (e.k !== 'box') return;
  const [b, m] = [...panes].find(([b]) => !game.boxes.includes(b)) || []; if (!m) return; panes.delete(b); wall.remove(m);
  kit.shatter(m.position, m.material.tone, {n: 14, along: new THREE.Vector3(0, 0, 1)}); dw.sfx('glass', {at: m.position, freq: 520 * 2 ** ([0, 2, 4, 7, 9][(e.n - 1) % 5] / 12 + Math.floor((e.n - 1) / 5)) / (1 + e.l * .25), gain: .42}); dw.buzz(60, .35);
}

dw.run({
  scene, camera, reset,
  update(dt, input) {
    game.aim.u = input.point.x * W / 2; game.aim.v = input.point.y * H / 2; if (input.pressed) game.press();
    const level = game.level; game.step(dt); for (const e of game.ev.splice(0)) hear(e); if (game.level !== level) build(); if (game.state === 'clear') dw.text('level', 'Level ' + (game.level + 1), {y: 0, size: .16}); else dw.text('level', null); hud();
    flash = Math.max(0, flash - dt * 4); paddle.position.set(game.pad.u, game.pad.v, 0); paddle.scale.set(game.pad.half / .7, game.pad.half / .7, 1); paddle.rotation.set(-input.y * .10, input.x * .10, 0); draw(dt);
    if (game.state === 'over') { wait += dt; if (wait > .7) { wait = 0; dw.over(game.score, 'Out of light'); } }
  },
  attract(dt) { wall.rotation.y = Math.sin(dw.time * .4) * .12; draw(dt); wall.rotation.y *= .98; },
  state: () => ({score: game.score, lives: game.lives, level: game.level, left: game.boxes.length}),
  bot() { const b = game.balls.filter(q => !q.past).sort((a, b) => a.p[2] - b.p[2])[0]; return {fire: game.state === 'serve' && Math.floor(dw.time * 4) % 2 === 0, point: b ? {x: b.p[0] / (W / 2) + Math.sin(dw.time) * .2, y: b.p[1] / (H / 2) + Math.cos(dw.time * 1.3) * .1} : {x: 0, y: 0}}; },
});
function draw(dt) { if (dw.state === 'play') wall.rotation.y = 0; balls.forEach((m, i) => { const b = game.balls[i]; m.visible = !!b; if (b) at(b.p, m.position); }); kit.update(dt); }
