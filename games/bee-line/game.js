// Bee Line: you are a bee. Fly through the middle of flowers to pollinate them, and keep out of the rain.
// Flowers of the same colour in a row are worth more, because the pollen on your legs suits them.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { Glass } from 'double-wide/glass';

const NEAR = 5, BX = 1.3, BY = 2.5, FAR = 34, GROUND = -6.2, MAX_CHAIN = 5, LIVES = 3;
const clamp = THREE.MathUtils.clamp, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const NOTES = [523, 587, 659, 784, 880];

const dw = new DoubleWide({
  name: 'bee-line', title: 'Bee Line', tagline: 'Find flowers. Dodge rain.', nearest: NEAR, home: '../../',
  page: '#0c1712', accent: '#ffc83d', controls: [['Fly', 'mouse or arrows', 'stick']],
});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .3, 200);
camera.position.set(0, -.6, NEAR);
scene.fog = new THREE.Fog('#c98a6a', 18, 85);
const kit = new Glass(scene, {low: '#12382c', mid: '#d98f66', high: '#22407c', sun: '#ffc987', sunSize: .7, dust: 22, dustColor: '#ffe2b0', dustBox: [34, 26, 30, 22]});
const solid = (color, more = {}) => new THREE.MeshStandardMaterial({color, roughness: .7, ...more});

// ---- the meadow: all of it stays behind the screen, so nothing near is cut by the sides of the panel ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), solid('#2f6a3a')); ground.rotation.x = -Math.PI / 2; ground.position.set(0, GROUND, -55); scene.add(ground);
for (const [x, z, w, h, c] of [[-26, -78, 34, 8, '#3c6f55'], [24, -84, 40, 11, '#466f63'], [2, -70, 26, 4.5, '#357048']]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), solid(c)); m.position.set(x, GROUND, z); m.scale.set(w, h, 14); scene.add(m); }
const blade = (h, lean, turn, x, z) => { const g = new THREE.ConeGeometry(.05, h, 4, 3), p = g.attributes.position; g.translate(0, h / 2, 0); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean * (p.getY(i) / h) ** 2); g.computeVertexNormals(); g.rotateY(turn); return [g, x, 0, z]; };
const tuft = kit.join([blade(1, .3, 0, 0, 0), blade(.8, .35, 2, .12, .05), blade(.9, .28, 4, -.1, .08), blade(.65, .4, 5.2, .04, -.1)]), bud = new THREE.IcosahedronGeometry(.13, 1);
const STRIP = 60, strips = [0, 1].map(k => {   // two lengths of meadow that leapfrog
  const g = new THREE.Group(), at = new THREE.Object3D(), tint = new THREE.Color();
  const sow = (geo, n, place, colors) => { const m = new THREE.InstancedMesh(geo, solid('#ffffff'), n); for (let i = 0; i < n; i++) { place(at); at.updateMatrix(); m.setMatrixAt(i, at.matrix); m.setColorAt(i, tint.set(pick(colors)).multiplyScalar(rand(.7, 1.15))); } m.frustumCulled = false; g.add(m); };
  sow(tuft, 230, o => { o.position.set(rand(-15, 15), GROUND, -rand(0, STRIP)); o.rotation.y = rand(0, 6.28); o.scale.set(1.3, rand(.5, 1.1), 1.3); }, ['#4f9a4a', '#6fb04e', '#357a48', '#8cba55']);
  sow(tuft, 64, o => { o.position.set(rand(3.4, 9) * pick([-1, 1]), GROUND, -rand(0, STRIP)); o.rotation.y = rand(0, 6.28); o.scale.set(2.4, rand(4, 9), 2.4); }, ['#5d9d4c', '#3e8550', '#86ac50']);
  sow(bud, 90, o => { o.position.set(rand(-13, 13), GROUND + rand(.4, 1), -rand(0, STRIP)); o.scale.setScalar(rand(.6, 1.3)); }, ['#fff1cf', '#ff9db0', '#ffd45c', '#b9a5ff']);
  g.position.z = -k * STRIP + 4; scene.add(g); return g;
});

// ---- flowers: a cup of glass petals that springs open when it is pollinated -----------------------------------
const petals = (n, w, l, cup) => kit.join(Array.from({length: n}, (_, i) => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(w, l, .055); g.translate(0, l * .92 + .06, 0); g.rotateX(cup); g.rotateZ(i / n * Math.PI * 2); return [g]; }));
const KINDS = [   // told apart by shape as well as colour
  {color: '#ff7fa8', n: 8, w: .13, l: .3},
  {color: '#ffb52e', n: 4, w: .29, l: .3},
  {color: '#8f86ff', n: 5, w: .19, l: .32},
].map(k => ({...k, cup: petals(k.n, k.w, k.l, .75), open: petals(k.n, k.w * 1.1, k.l, .15), dull: kit.glass(k.color, {tint: .72, thick: .35, glow: .12, rim: .35}), lit: kit.glass(k.color, {tint: .8, thick: .35, glow: .42, rim: .6})}));
const stemGeo = new THREE.CylinderGeometry(.035, .06, 9, 8).translate(0, -4.5, 0), stemMat = solid('#4e9a4b'), leafGeo = new THREE.SphereGeometry(1, 12, 8).scale(.36, .035, .13).translate(.34, 0, 0);
const coreGeo = new THREE.SphereGeometry(.15, 18, 12), coreDull = solid('#ffd873', {emissive: '#7a4a08'}), coreLit = solid('#fff3c0', {emissive: '#ffb52e', emissiveIntensity: .9});
const flowers = Array.from({length: 14}, () => {
  const f = new THREE.Group(), head = new THREE.Mesh(KINDS[0].cup, KINDS[0].dull), core = new THREE.Mesh(coreGeo, coreDull), stem = new THREE.Mesh(stemGeo, stemMat), leaf = new THREE.Mesh(leafGeo, stemMat);
  stem.position.z = -.16; leaf.position.set(0, -1.3, -.16); leaf.rotation.z = .5; f.add(stem, leaf, head, core); f.visible = false; scene.add(f);
  return Object.assign(f, {head, core, kind: 0, done: false, pop: 0, phase: rand(0, 6)});
});
const ahead = () => flowers.filter(f => f.visible && !f.done && f.position.z < -.1).sort((a, b) => b.position.z - a.position.z);

// ---- rain: a drop on course to hit you lights up -------------------------------------------------------------
const dropGeo = new THREE.LatheGeometry([[0, -.24], [.1, -.225], [.18, -.16], [.215, -.06], [.2, .05], [.14, .18], [.075, .31], [.03, .43], [0, .5]].map(p => new THREE.Vector2(...p)), 20);
const calmDrop = kit.glass('#6cc3ff', {tint: .5, thick: .7, rim: .8, glow: .1}), hotDrop = kit.glass('#e8f8ff', {tint: .55, thick: .7, rim: 1, glow: .4});
const drops = Array.from({length: 20}, () => { const m = new THREE.Mesh(dropGeo, calmDrop), halo = kit.glow('#bfeaff', 1.5, 0); m.add(halo); m.visible = false; scene.add(m); return Object.assign(m, {halo, v: new THREE.Vector3()}); });
const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, 1.5, .03), new THREE.MeshBasicMaterial({color: '#cfe9ff', transparent: true, opacity: 0, toneMapped: false}), 90);   // far-off rain, only for show
{ const at = new THREE.Object3D(); for (let i = 0; i < 90; i++) { at.position.set(rand(-13, 13), (i % 45) / 45 * 30 - 15 + (i < 45 ? 0 : 30), rand(-10, 6)); at.updateMatrix(); streaks.setMatrixAt(i, at.matrix); } streaks.position.z = -22; streaks.frustumCulled = false; scene.add(streaks); }

// ---- the bee --------------------------------------------------------------------------------------------------
const bee = new THREE.Group(), tail = new THREE.Group(), dark = solid('#2a1a10'), fuzz = solid('#f0a828', {roughness: 1, emissive: '#5a3200'}); scene.add(bee);
const ball = (r, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); m.position.set(x, y, z); return m; };
bee.add(ball(.2, fuzz, 0, .03, -.1), ball(.14, dark, 0, .08, -.32), tail); tail.position.set(0, -.02, .04); tail.rotation.x = .62;
tail.add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18).scale(.21, .2, .35).translate(0, 0, .2), kit.glass('#ffb81f', {tint: .85, thick: .3, glow: .3, rim: .5})));
for (const z of [.08, .22, .36]) { const m = new THREE.Mesh(new THREE.TorusGeometry(.205 * Math.sqrt(1 - ((z - .2) / .35) ** 2), .032, 10, 32), dark); m.position.z = z; tail.add(m); }
{ const m = new THREE.Mesh(new THREE.ConeGeometry(.03, .12, 8).rotateX(Math.PI / 2), dark); m.position.z = .58; tail.add(m); }
for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .24, 6), dark); m.position.set(s * .08, .26, -.36); m.rotation.set(-.4, 0, -s * .4); bee.add(m, ball(.028, dark, s * .125, .37, -.4)); }
const wings = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12).scale(.3, .014, .15).translate(s * .32, 0, .05), kit.glass('#e4f5ff', {tint: .16, thick: .25, rim: .7, glow: .05})); m.position.set(s * .07, .18, -.08); m.rotation.set(.55, -s * .25, 0); bee.add(m); return m; });
const pollenMat = solid('#ffffff', {emissiveIntensity: .5}), pollen = [-1, 1].map(s => { const m = ball(.075, pollenMat, s * .17, -.2, .02); bee.add(m); return m; });
const aim = new THREE.Mesh(new THREE.TorusGeometry(.46, .018, 8, 44), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .8, toneMapped: false})); scene.add(aim);   // hangs at the next flower's distance, straight ahead of you

// ---- the round -------------------------------------------------------------------------------------------------
let g;
const pace = () => Math.min(8.5, 4.6 + g.time * .035);
function hud() {
  dw.text('score', g.score, {x: -1, y: .97, align: 'left'});
  dw.text('lives', '●'.repeat(Math.max(0, g.lives)), {x: 1, y: .97, align: 'right', size: .06, color: '#ffc83d'});
  dw.text('chain', g.chain > 1 ? '×' + g.chain : null, {x: -1, y: -.96, align: 'left', size: .1 + .05 * g.bump, color: g.carry < 0 ? '#ffffff' : KINDS[g.carry].color});
}
const say = (words, secs = 2.4) => { dw.text('mid', words, {y: .8, size: .08}); g.said = secs; };

function plant(kind, x, y, z) {
  const f = flowers.find(q => !q.visible); if (!f) return;
  f.visible = true; f.done = false; f.pop = 0; f.kind = kind; f.head.geometry = KINDS[kind].cup; f.head.material = KINDS[kind].dull; f.core.material = coreDull; f.head.rotation.z = rand(0, 6); f.position.set(x, y, z);
}
function sow(z) {   // one flower, or two of different colours so there is a choice to make
  g.planted++; const lead = g.planted <= 3 ? g.first : Math.random() < .5 ? g.last : Math.floor(rand(0, 3));
  g.fx = clamp(g.fx + rand(.5, 1.5) * pick([-1, 1]), -1.05, 1.05); g.fy = clamp(g.fy + rand(.5, 1.9) * pick([-1, 1]), -1.9, 1.9); plant(lead, g.fx, g.fy, z); g.last = lead;
  if (g.planted > 4 && Math.random() < .42) plant((lead + pick([1, 2])) % 3, clamp(-g.fx + rand(-.3, .3), -1.05, 1.05), clamp(g.fy + (g.fy > 0 ? -1 : 1) * rand(1.6, 2.6), -1.9, 1.9), z - 1.3);
}
function reset() {
  g = {score: 0, lives: LIVES, time: 0, x: 0, y: -2, carry: -1, chain: 0, bump: 0, safe: 0, gap: 0, planted: 0, first: Math.floor(rand(0, 3)), last: 0, fx: .2, fy: 0, rain: 7, shower: 0, nextShower: 20, said: 0, rained: false, visits: 0};
  for (const o of [...flowers, ...drops]) o.visible = false; streaks.material.opacity = 0; kit.clear(); for (let z = -14; z > -FAR; z -= 5.2) sow(z); g.gap = 5.2; hud();
}
function visit(f) {
  const k = KINDS[f.kind]; f.done = true; f.pop = 1; f.head.geometry = k.open; f.head.material = k.lit; f.core.material = coreLit;
  g.chain = f.kind === g.carry ? Math.min(MAX_CHAIN, g.chain + 1) : 1; g.carry = f.kind; g.score += 10 * g.chain; g.bump = 1; g.visits++;
  if (g.chain === 2 && !g.taught) { g.taught = true; say('Same colour!'); }
  kit.shatter(f.position, '#ffe08a', {n: 9, size: .07, speed: 2.2, fall: 1.5, life: .8}); dw.sfx('bell', {at: f.position, freq: NOTES[g.chain - 1], gain: .4}); dw.buzz(45, .25);
}
function soak(d) {
  g.lives--; g.safe = 2.2; g.chain = 0; g.carry = -1; kit.shatter(d.position, '#bfe8ff', {n: 20, size: .13, speed: 3.2}); dw.sfx('glass', {at: d.position, freq: 260, gain: .6}); dw.sfx('thud', {gain: .5, bend: .5}); dw.buzz(280, .7);
}
function letFall() {
  const d = drops.find(q => !q.visible); if (!d) return; const vz = pace() * 1.2, t = 25 / vz, near = Math.random() < .45;   // chosen by where it will cross your path, then wound back
  d.v.set(g.shower > 0 ? g.wind : 0, -rand(1.9, 2.9), vz); const x = near ? g.x + rand(-.3, .3) : rand(-BX, BX), y = near ? g.y + rand(-.4, .4) : rand(-BY, BY);
  d.position.set(x - d.v.x * t, y - d.v.y * t, -25); d.visible = true; d.size = rand(.85, 1.2); d.missed = false;
}
const crossing = d => { const t = -d.position.z / d.v.z; return {t, x: d.position.x + d.v.x * t, y: d.position.y + d.v.y * t}; };

const passed = (z, end = 1.15) => clamp((end - z) / .8, 0, 1);   // 1 until it goes by, then down to 0 before it is too close to look at, or nearer than the words for long
function drift(dt, v, end) {   // the meadow and its flowers come towards you
  for (const s of strips) { s.position.z += v * dt; if (s.position.z > STRIP + 4) s.position.z -= STRIP * 2; }
  for (const f of flowers) { if (!f.visible) continue; f.position.z += v * dt; f.pop = Math.max(0, f.pop - dt * 3); const fade = passed(f.position.z, end); f.scale.setScalar(Math.max(.001, fade * (1 + .16 * Math.sin(f.pop * Math.PI)))); f.head.rotation.z += dt * (f.done ? 1.6 : .15); f.rotation.z = dw.calm ? 0 : Math.sin(dw.time * 1.3 + f.phase) * .05; if (fade <= 0) f.visible = false; }
  if ((g.gap -= v * dt) <= 0) { sow(-FAR); g.gap = rand(4.6, 6); }
}
function draw(dt, px = g.x, py = g.y) {
  const beat = dw.calm ? .25 : .55 * Math.sin(dw.time * 62); wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (.35 + beat); });
  bee.position.set(g.x, g.y + (dw.calm ? 0 : Math.sin(dw.time * 5) * .03), 0); bee.rotation.set(clamp((g.y - py) / dt * .05, -.4, .4), clamp((px - g.x) / dt * .06, -.4, .4), clamp((px - g.x) / dt * .08, -.45, .45));
  bee.visible = g.safe <= 0 || Math.floor(g.safe * 9) % 2 === 0; for (const p of pollen) { p.visible = g.carry >= 0; p.scale.setScalar(.7 + .15 * g.chain + .4 * g.bump); } if (g.carry >= 0) { pollenMat.color.set(KINDS[g.carry].color); pollenMat.emissive.set(KINDS[g.carry].color); }
  const k = Math.min(1, dt * 4); camera.position.x += (g.x * .3 - camera.position.x) * k; camera.position.y += (g.y * .3 - camera.position.y) * k;
  const list = ahead(), on = f => Math.hypot(f.position.x - g.x, f.position.y - g.y) < .62, t = list.find(f => f.position.z > -16 && on(f)) || list[0]; aim.visible = dw.state === 'play' && !!t; if (t) { aim.position.set(g.x, g.y, t.position.z + .1); const lit = on(t); aim.material.color.set(lit ? '#ffe27a' : '#ffffff'); aim.material.opacity = lit ? 1 : .55; aim.scale.setScalar(lit ? 1.25 : 1); }
  streaks.material.opacity += ((g.shower > 0 ? .5 : 0) - streaks.material.opacity) * Math.min(1, dt * 1.5); streaks.visible = streaks.material.opacity > .02; streaks.position.y -= 17 * dt; if (streaks.position.y < -30) streaks.position.y += 30; kit.update(dt);
}

dw.run({
  scene, camera, reset,
  update(dt, input) {
    g.time += dt; g.safe -= dt; g.bump = Math.max(0, g.bump - dt * 4); const px = g.x, py = g.y, k = Math.min(1, dt * 10);
    g.x += (input.point.x * BX - g.x) * k; g.y += (input.point.y * BY - g.y) * k; if (g.time < dt * 1.5) say('Find flowers', 3); if ((g.said -= dt) <= 0) dw.text('mid', null);
    const v = pace(), before = new Map(flowers.map(f => [f, f.position.z])); drift(dt, v);
    for (const f of flowers) if (f.visible && !f.done && before.get(f) < .25 && f.position.z >= -.3 && Math.hypot(f.position.x - g.x, f.position.y - g.y) < .72) visit(f);

    if (g.shower > 0) { if ((g.shower -= dt) <= 0) { g.nextShower = 17; if (g.lives < LIVES) { g.lives++; say('Dry again'); } else say('Sunshine'); for (let i = 0; i < 4; i++) dw.sfx('bell', {freq: 392 * [1, 1.25, 1.5, 2][i], wait: i * .09, gain: .22}); } }
    else if ((g.nextShower -= dt) <= 0) { g.shower = 8; g.wind = pick([-1, 1]) * rand(.2, .6); say('Shower!'); dw.sfx('whoosh', {gain: .5}); }
    if ((g.rain -= dt) <= 0) { letFall(); if (!g.rained) { g.rained = true; say('Dodge the rain'); } g.rain = Math.max(.42, 1.5 - g.time * .008) * (g.shower > 0 ? .5 : 1) * rand(.7, 1.3); }
    for (const d of drops) {
      if (!d.visible) continue; const old = d.position.z; d.position.addScaledVector(d.v, dt); const c = crossing(d), off = Math.hypot(c.x - g.x, c.y - g.y), hot = c.t > 0 && c.t < 1.5 && off < .62, fade = passed(d.position.z);
      d.material = hot ? hotDrop : calmDrop; d.halo.material.opacity += ((hot ? .8 : 0) - d.halo.material.opacity) * Math.min(1, dt * 10); d.scale.setScalar(Math.max(.001, d.size * fade)); if (fade <= 0 || d.position.y < GROUND) { d.visible = false; continue; }
      const gap = Math.hypot(d.position.x - g.x, (d.position.y - g.y) * .8); if (old < .28 && d.position.z > -.28 && gap < .4 && g.safe <= 0) { d.visible = false; soak(d); if (g.lives <= 0) { hud(); draw(dt, px, py); dw.over(g.score, 'Rained out'); return; } }
      else if (!d.missed && d.position.z > 0) { d.missed = true; if (gap < 1) dw.sfx('whoosh', {at: d.position, gain: .16}); }
    }
    hud(); draw(dt, px, py);
  },
  attract(dt) {
    drift(dt, 3.2, -.2); for (const d of drops) d.visible = false; g.safe = 0; g.shower = 0; const px = g.x, py = g.y, k = Math.min(1, dt * 2);
    g.x += (Math.sin(dw.time * .6) * .8 - g.x) * k; g.y += (-2.1 + Math.sin(dw.time * .9) * .2 - g.y) * k; draw(dt, px, py);
  },
  state: () => ({score: g.score, lives: g.lives, chain: g.chain, visits: g.visits, time: Math.round(g.time)}),
  bot() {   // make for the next flower, a matching one if there is a choice, and step round any drop about to arrive
    const list = ahead(), first = list[0], t = first && (list.find(f => f.kind === g.carry && f.position.z > first.position.z - 2) || first), tx = t ? t.position.x : 0, ty = t ? t.position.y : 0, soon = drops.filter(d => d.visible).map(crossing).filter(c => c.t > -.1 && c.t < .8); let best = null;
    for (let x = -BX; x <= BX + .01; x += BX / 5) for (let y = -BY; y <= BY + .01; y += BY / 8) { const cost = Math.hypot(x - tx, y - ty) + .15 * Math.hypot(x - g.x, y - g.y) + soon.reduce((s, c) => s + 9 * Math.max(0, .85 - Math.hypot(x - c.x, y - c.y)), 0); if (!best || cost < best.cost) best = {cost, x, y}; }
    const free = !soon.some(c => Math.hypot(tx - c.x, ty - c.y) < .85); return {point: free ? {x: tx / BX, y: ty / BY} : {x: best.x / BX, y: best.y / BY}};
  },
});
