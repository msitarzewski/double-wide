// Rally: table tennis down a long glass hall. Get it past the other side. Move as you hit to bend the ball.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const W = 3, H = 5, L = 9, R = .15, NEAR = 5.2, HALF = .62, MINT = '#eafff4';
const dw = new DoubleWide({name: 'rally', title: 'Rally', tagline: 'Get it past them.', nearest: NEAR, home: '../../', page: '#06201f', accent: '#ffe08a', ink: MINT, controls: [['Move', 'mouse or arrows', 'stick'], ['Serve', 'click or space', 'A'], ['Curve', 'swipe as you hit', '', 'flick as you hit']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200); camera.position.z = NEAR;
const kit = new Glass(scene, {low: '#03302f', mid: '#0f6f6a', high: '#07343f', sun: '#d8ffb0', sunSize: .9, dust: 34, dustColor: '#b8ffe0', dustBox: [30, 34, 30, 14]});
scene.add(kit.court(W, H, L, '#c8fff0', {hoops: 6, strength: .5}));
const walls = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => { const m = new THREE.Mesh(x ? kit.box(.06, H, L, .02) : kit.box(W, .06, L, .02), kit.glass('#8ff0dc', {tint: .28, thick: .18, rim: .1})); m.position.set(x * (W / 2 + .03), y * (H / 2 + .03), -L / 2); return m; }); scene.add(walls[2]);   // a glass floor; the other three stay open so you can see in
const bat = c => { const m = new THREE.Mesh(kit.box(HALF * 2, HALF * 2, .16, .07), kit.glass(c, {tint: .4, thick: .5, rim: .4})); scene.add(m); return m; }, you = bat('#ffe7a3'), them = bat('#ff8f7a');
const ball = new THREE.Group(); ball.add(new THREE.Mesh(new THREE.SphereGeometry(R * .8, 24, 16), new THREE.MeshBasicMaterial({color: '#fffde8', toneMapped: false})), kit.glow('#ffe97a', 1.1, .8)); scene.add(ball);
const hoop = new THREE.Group(); for (const [x, y, w, h] of [[0, 1, W, .02], [0, -1, W, .02], [1, 0, .02, H], [-1, 0, .02, H]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .02), new THREE.MeshBasicMaterial({color: '#fff3a8', transparent: true, opacity: .8, toneMapped: false})); m.position.set(x * W / 2, y * H / 2, 0); hoop.add(m); } scene.add(hoop);   // a ring on the walls that travels with the ball
const p = new THREE.Vector3(), v = new THREE.Vector3(), spin = new THREE.Vector2(), hand = new THREE.Vector2(), was = new THREE.Vector2(), foe = new THREE.Vector2(), aim = new THREE.Vector2();
let g; const clamp = THREE.MathUtils.clamp;

function reset() { g = {score: 0, lives: 3, wins: 0, hits: 0, serve: true, say: 0}; kit.clear(); them.visible = true; foe.set(0, 0); hud(); }
function hud() { dw.text('score', g.score, {x: -1, y: .97, align: 'left'}); dw.text('lives', '●'.repeat(Math.max(0, g.lives - 1)), {x: 1, y: .97, align: 'right', size: .06, color: '#ffe08a'}); }
const speed = () => Math.min(13, 5.4 + g.wins * .55 + g.hits * .14);
function hit(at, side, su, sv) { v.x = clamp(v.x * .35 + (p.x - at.x) / HALF * 1.9, -3.2, 3.2); v.y = clamp(v.y * .35 + (p.y - at.y) / HALF * 2.3, -4, 4); v.z = side * speed(); spin.set(clamp(su, -7, 7), clamp(sv, -7, 7)); g.hits++; dw.sfx('glass', {at: p, freq: side < 0 ? 620 : 470, gain: .4}); }
function point(won) {
  if (won) { g.wins++; g.score += 10; them.visible = false; g.say = 1.3; kit.shatter(them.position, '#ff8f7a', {n: 26, size: .2, speed: 3.4}); for (let i = 0; i < 4; i++) dw.sfx('bell', {freq: 440 * [1, 1.25, 1.5, 2][i], wait: i * .07, gain: .25}); dw.text('mid', '+10', {y: .3, size: .2, color: '#ffe08a'}); }
  else { g.lives--; g.say = 1; dw.sfx('thud', {at: p, gain: .5, bend: .5}); dw.buzz(260, .5); }
  g.serve = true; g.hits = 0; hud(); if (g.lives <= 0) dw.over(g.score, 'Good game');
}
function draw(dt) { you.position.set(hand.x, hand.y, 0); you.rotation.set(-(hand.y - was.y) * 2, (hand.x - was.x) * 2, 0); them.position.set(foe.x, foe.y, -L); ball.position.copy(p); hoop.position.z = p.z; hoop.visible = dw.state === 'play' && p.z < 0; kit.update(dt); }

dw.run({
  scene, camera, reset,
  update(dt, input) {
    was.copy(hand); hand.x += (input.point.x * (W / 2 - HALF) - hand.x) * Math.min(1, dt * 26); hand.y += (input.point.y * (H / 2 - HALF) - hand.y) * Math.min(1, dt * 26);
    const mu = (hand.x - was.x) / dt, mv = (hand.y - was.y) / dt; if (g.say > 0 && (g.say -= dt) <= 0) { dw.text('mid', null); them.visible = true; }
    if (g.serve) { p.set(hand.x, hand.y, -.3); if (input.pressed && g.say <= 0) { g.serve = false; v.set((Math.random() - .5) * 1.6, (Math.random() - .5) * 2, 0); hit(hand, -1, 0, 0); } }
    else for (let i = 0, n = Math.ceil(speed() * dt / .06); i < n && !g.serve; i++) {
      const h = dt / n; v.x -= spin.x * h * .8; v.y -= spin.y * h * .8; p.addScaledVector(v, h);
      for (const [k, m] of [['x', W / 2 - R], ['y', H / 2 - R]]) if (Math.abs(p[k]) > m) { const s = Math.sign(p[k]); p[k] = s * m; v[k] = -s * Math.abs(v[k]); spin.multiplyScalar(.5); dw.sfx('wood', {at: p, gain: .14}); }
      if (v.z > 0 && p.z > -R && p.z < .5 && Math.abs(p.x - hand.x) < HALF + R && Math.abs(p.y - hand.y) < HALF + R) { p.z = -R; g.score++; hit(hand, -1, mu * .55, mv * .55); dw.buzz(45, .3); hud(); }
      else if (p.z > 1.4) point(false);
      else if (v.z < 0 && p.z < -L + R) { if (them.visible && Math.abs(p.x - foe.x) < HALF + R && Math.abs(p.y - foe.y) < HALF + R) { p.z = -L + R; hit(foe, 1, 0, 0); } else if (p.z < -L - 1) point(true); }
    }
    // the other side chases the ball, a little slower than it needs to
    const chase = 1.35 + g.wins * .22; aim.set(v.z < 0 && !g.serve ? p.x : p.x * .25, v.z < 0 && !g.serve ? p.y : p.y * .25).sub(foe); const far = aim.length(); if (far > .02) foe.addScaledVector(aim, Math.min(1, chase * dt / far)); foe.x = clamp(foe.x, -W / 2 + HALF, W / 2 - HALF); foe.y = clamp(foe.y, -H / 2 + HALF, H / 2 - HALF); draw(dt);
  },
  attract(dt) { const t = dw.time; p.set(Math.sin(t * 1.1) * 1.1, Math.sin(t * 1.7) * 1.8, -L / 2 + Math.cos(t * 1.3) * L * .45); hand.set(p.x * .8, p.y * .8); was.copy(hand); foe.copy(hand); draw(dt); },
  state: () => ({score: g.score, lives: g.lives, beaten: g.wins}),
  bot: () => ({fire: g.serve && Math.floor(dw.time * 3) % 2 === 0, point: {x: (p.x + Math.sin(dw.time * 2.3) * .45) / (W / 2 - HALF), y: (p.y + Math.cos(dw.time * 1.9) * .45) / (H / 2 - HALF)}}),
});
