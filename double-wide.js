// Double Wide: real 3D on an ordinary screen, no glasses. Two pictures side by side, one per eye.
// You bring a three.js scene, a camera and an update function. This file does the two views, keeps the depth
// comfortable, hangs words inside the 3D, reads every kind of input, and runs title, pause and game over.
// Read AGENTS.md first. MIT licence.
import * as THREE from 'three';

// ---- the numbers that make it comfortable ------------------------------------------------------------------
// Relaxed eyes can look straight ahead but not outwards, so matching points in the two pictures must never be
// farther apart than the viewer's eyes (about 63 mm). That caps the panel width; height is free.
const FAR = 0.092;      // the farthest point sits 9.2% of a panel wider apart than the panels themselves
const FOCUS = 1.5;      // the picture plane sits 1.5 times as far away as the nearest thing, which leaves near things 4.6% in front
const TALL = 1.95;      // panel height over panel width
const RETINA = (globalThis.devicePixelRatio || 1) >= 1.5;
const START = RETINA ? 250 : 194, GROWN = RETINA ? 288 : 214;   // CSS px from one panel to the next: at first, and once eyes have locked
const PAGE = 1024;      // canvas pixels across one panel, for words

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const stored = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const need = (ok, message) => { if (!ok) throw new Error('Double Wide: ' + message); };

export class DoubleWide {
  /** @param o {name, title, nearest, tagline?, controls?, home?, page?, ink?, accent?, card?, font?, canvas?, lesson?, embed?} */
  constructor(o = {}) {
    need(o.name, "pass a short name, for example {name: 'ring-toss'}. Best scores are saved under it.");
    need(o.nearest > 0, "pass nearest: how far, in your scene's units, the closest thing usually is from the camera. If the player's piece is 6 units in front of the camera, nearest is 6.");
    this.o = {title: o.name, tagline: '', controls: [['Move', 'mouse or arrows', 'stick'], ['Act', 'click or space', 'A']], page: '#0d1a17', ink: '#fbf3df', accent: '#ffc772', card: 'rgba(12,16,22,.86)', font: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif', lesson: true, ...o};
    this.nearest = this._near = o.nearest;
    this.view = {step: START, sized: false, wide: 0, margin: 34, depth: 1, crossed: false, flat: false, muted: false, learned: false, ...stored('double-wide')};
    if (!this.view.sized) this.view.step = START;
    this.best = stored('double-wide:' + o.name)?.best || 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.state = 'loading'; this.time = 0; this.score = 0;

    this.canvas = o.canvas || document.body.appendChild(document.createElement('canvas'));
    if (!o.canvas) { this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none'; document.body.style.cssText += ';margin:0;overflow:hidden;background:' + this.o.page; }
    try { this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, antialias: true, powerPreference: 'high-performance'}); }
    catch (e) { const p = document.body.appendChild(document.createElement('p')); p.textContent = 'This needs WebGL 2, which this browser has turned off or does not support.'; p.style.cssText = 'position:fixed;inset:40% 10%;color:#fff;font:18px system-ui;text-align:center'; throw e; }
    this.renderer.setPixelRatio(1); this.renderer.shadowMap.autoUpdate = false;

    this.panel = {w: 1, h: 1, y: 0, x: [0, 0], W: 1, H: 1, dpr: 1};
    this.eyes = [0, 1].map(() => { const c = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; return c; });
    this.overlay = new THREE.Scene(); this._labels = new Map(); this._boardKey = '';
    if (this.o.embed) return;   // just the surface: call render(scene, camera) yourself, inside any page
    this.input = new Input(this); this.sound = new Sound(this);
    if (this.o.home) this._back();
    globalThis.__doubleWide = this;   // what check.mjs talks to
  }

  /** @param g {scene, camera, update(dt, input), reset?(), attract?(dt), state?(), bot?(input)} */
  run(g) {
    need(!this.o.embed, 'an embedded surface has no game loop. Call render(scene, camera) once a frame instead of run().');
    need(g?.scene?.isScene, 'run() needs scene, a THREE.Scene.');
    need(g.camera?.isPerspectiveCamera, 'run() needs camera, a THREE.PerspectiveCamera. Its fov is the vertical angle; 60 to 75 suits these tall panels.');
    need(typeof g.update === 'function', 'run() needs update(dt, input), called once a frame while playing.');
    this.game = g; g.reset?.();
    this.state = this.o.lesson && !this.view.learned && !this.view.flat ? 'lesson' : 'title'; if (this.state === 'lesson') this._learn = {step: 0, right: 0, wrong: 0, pick: -1};
    let last = performance.now();
    const loop = now => { this._raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!this.manual) this.tick(dt); };
    this._raf = requestAnimationFrame(loop);
    return this;
  }

  /** End the round. Shows the score and best, then plays again on the next press. */
  over(score = this.score, line = 'Game over') {
    if (this.state !== 'play') return; this.score = score; this.newBest = score > this.best; if (this.newBest) { this.best = score; stored('double-wide:' + this.o.name, {best: score}); }
    this._line = line; this.state = 'over'; this._since = 0; this.buzz(260, .5);
  }

  /** Words that hang in the scene as a matched pair. Call it any time with the same id to change it; pass null to remove it.
   *  x and y run from -1 to 1 across the panel. size is the letter height as a share of the panel's width (0.06 is the smallest that reads well). */
  text(id, words, {x = 0, y = .9, size = .085, color = this.o.ink, align = 'center', weight = 700, alpha = 1} = {}) {
    let l = this._labels.get(id); if (words === null || words === undefined || words === '') { if (l) { l.mesh.removeFromParent(); l.tex.dispose(); l.mesh.material.dispose(); this._labels.delete(id); } return; }
    words = String(words); if (!l) { l = this._label(); this._labels.set(id, l); }
    const key = [words, size, color, weight].join('|'); l.x = x; l.y = y; l.align = align; l.mesh.material.opacity = alpha; if (l.key === key) return; l.key = key; l.size = size; l.words = words;
    const px = Math.round(size * PAGE * 1.36), c = l.ctx, font = `${weight} ${px}px ${this.o.font}`; c.font = font; const w = Math.ceil(c.measureText(words).width + px * .5), h = Math.ceil(px * 1.35);
    this._paint(l, w, h, k => { k.font = font; k.textBaseline = 'middle'; k.textAlign = 'center'; k.shadowColor = 'rgba(0,0,0,.7)'; k.shadowBlur = px * .16; k.fillStyle = color; k.fillText(words, w / 2, h / 2); });
  }

  /** Shorthand for a sound at a place. kind: glass, wood, bell, thud, zap, whoosh. */
  sfx(kind, o) { this.sound.play(kind, o); }
  /** Rumble the controller, where there is one. */
  buzz(ms = 60, strength = .3) { this.input.rumble(ms, strength); }
  /** How far a depth pushes the two pictures apart, as a share of the panel's width. Minus is in front of the screen. */
  shift(z) { return FAR * this.view.depth * (1 - FOCUS * this._near / z); }

  // ---- one frame --------------------------------------------------------------------------------------------
  tick(dt) {
    this.time += dt; this._since = (this._since || 0) + dt; this._near += (this.nearest - this._near) * Math.min(1, dt * 2);
    const i = this.input, g = this.game; i.poll(dt); this._keys(dt);
    if (this.state === 'play') { if (i.hit('KeyP') || i.hit('Escape') || i.padHit(9)) this.pause(); else { g.update(dt, i); if (!this.view.sized && !this.view.crossed && this.view.step < GROWN) this.view.step = Math.min(GROWN, this.view.step + dt * 4); } }
    else {
      const go = i.pressed || i.hit('Enter') || i.padHit(9);
      if (this.state === 'lesson') this._lesson(dt, go);
      else if (this.state === 'pause') { if (go || i.hit('KeyP') || i.hit('Escape')) this.state = 'play'; }
      else { g.attract?.(dt); if (go && this._since > .5) this.start(); }
    }
    for (const a of this._links || []) { const show = this.state !== 'play'; a.style.opacity = show ? .75 : 0; a.style.visibility = show ? 'visible' : 'hidden'; } this.canvas.style.cursor = this.state === 'play' || this.state === 'lesson' ? 'none' : 'default';
    this._board(); i.done(); if (!this._skip) this.render(g.scene, g.camera);
  }
  start() { this.score = 0; this.newBest = false; this._labels.forEach((_, id) => this.text(id, null)); this.game.reset?.(); this.state = 'play'; this.input.forget(); }
  pause() { if (this.state === 'play') { this.state = 'pause'; this.input.forget(); } }

  _keys(dt) {
    const i = this.input, v = this.view, size = d => { if (v.flat) return; if (v.crossed) v.wide = clamp((v.wide || this.panel.w / this.panel.dpr) + d, 130, 900); else { v.sized = true; v.step = clamp(v.step + d, 130, 460); } }; let changed = true;
    if (i.hit('Equal') || i.hit('NumpadAdd')) size(5); else if (i.hit('Minus') || i.hit('NumpadSubtract')) size(-5); else if (i.hit('Period')) v.margin = clamp(v.margin + 3, 8, 120); else if (i.hit('Comma')) v.margin = clamp(v.margin - 3, 8, 120);
    else if (i.hit('BracketRight')) v.depth = clamp(v.depth + .05, 0, 1.4); else if (i.hit('BracketLeft')) v.depth = clamp(v.depth - .05, 0, 1.4); else if (i.hit('KeyX') || i.padHit(2)) v.crossed = !v.crossed; else if (i.hit('KeyF')) { v.flat = !v.flat; if (this.state === 'lesson') { this.state = 'title'; this._since = 0; } }
    else if (i.hit('KeyM') || i.padHit(8)) v.muted = !v.muted; else if (i.hit('KeyH') && this.state !== 'play') { v.flat = false; this.state = 'lesson'; this._learn = {step: 0, right: 0, wrong: 0, pick: -1}; }
    else if (i.wheel) { size(clamp(-i.wheel * .08, -20, 20)); i.wheel = 0; }
    else { const p = k => i.pad(k), a = p(12) - p(13), b = p(15) - p(14), c = p(5) - p(4); if (a) size(a * dt * 45); if (b) v.depth = clamp(v.depth + b * dt * .8, 0, 1.4); if (c) v.margin = clamp(v.margin + c * dt * 40, 8, 120); changed = a || b || c; }
    if (changed && !this.manual) this._keep(); this.sound.hush(v.muted);
  }
  _keep() { stored('double-wide', this.view); }

  // ---- two eyes --------------------------------------------------------------------------------------------
  _layout() {
    const r = this.canvas.getBoundingClientRect(), v = this.view, p = this.panel, dpr = Math.min(globalThis.devicePixelRatio || 1, 3), W = Math.max(2, Math.round(r.width * dpr)), H = Math.max(2, Math.round(r.height * dpr));
    if (p.W !== W || p.H !== H) { this.renderer.setSize(W, H, false); p.W = W; p.H = H; }
    const room = r.height - (v.flat && this._links ? 84 : 16), half = (r.width - 8) / 2 - 10, w = Math.max(40, v.flat ? Math.min(room / TALL, r.width - 16) : v.crossed ? Math.min(v.wide || room / TALL, half - v.margin) : Math.min(v.step, half + 10) - v.margin), h = Math.min(room, w * TALL);
    p.dpr = dpr; p.w = Math.round(w * dpr); p.h = Math.round(h * dpr); p.y = Math.round((H - p.h) / 2);
    const apart = v.flat ? 0 : Math.round((w + v.margin * (v.crossed ? 2 : 1)) * dpr), x0 = Math.round((W - apart - p.w) / 2); p.x = v.crossed && !v.flat ? [x0 + apart, x0] : [x0, x0 + apart];
    if (this._links) { const low = p.y / dpr, under = low >= 38, key = [r.left, r.bottom, low, under, v.flat, ...p.x].join(); if (key !== this._linked) { this._linked = key; this._links.forEach((a, k) => { a.style.display = k && (v.flat || !under) ? 'none' : ''; a.style.left = under ? r.left + (p.x[k] + p.w / 2) / dpr + 'px' : r.left + 12 + 'px'; a.style.top = under ? r.bottom - low + 4 + 'px' : r.bottom - 40 + 'px'; a.style.transform = under ? 'translateX(-50%)' : 'none'; }); } }
  }
  /** The camera for one eye. side runs from -0.5 (left) to 0.5 (right); 0 is the point between them. */
  _eye(eye, camera, side) {
    const near = camera.near, top = near * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), right = top * this.panel.w / this.panel.h, plane = FOCUS * this._near, gap = this.view.flat ? 0 : FAR * this.view.depth * plane * 2 * right / near, o = side * gap, s = o * near / plane;
    eye.projectionMatrix.makePerspective(-right - s, right - s, top, -top, near, camera.far); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    eye.matrixWorld.copy(camera.matrixWorld).multiply(shiftX.makeTranslation(o, 0, 0)); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.near = near; eye.far = camera.far; eye.layers.mask = camera.layers.mask; return eye;
  }
  render(scene, camera) {
    this._layout(); const r = this.renderer, p = this.panel; r.setRenderTarget(null); r.setScissorTest(false); r.setViewport(0, 0, p.W, p.H); r.autoClear = true; r.setClearColor(this.o.page, 1); r.clear();
    camera.aspect = p.w / p.h; camera.updateProjectionMatrix(); camera.updateWorldMatrix(true, false); this._hang(camera); r.shadowMap.needsUpdate = true; r.info.autoReset = false; r.info.reset();
    for (const k of this.view.flat ? [0] : [0, 1]) {
      const side = this.view.flat ? 0 : k - .5; r.setViewport(p.x[k], p.y, p.w, p.h); r.setScissor(p.x[k], p.y, p.w, p.h); r.setScissorTest(true);
      r.autoClear = true; r.render(scene, this._eye(this.eyes[k], camera, side));
      r.autoClear = false; r.clearDepth(); origin.fov = camera.fov; r.render(this.overlay, this._eye(this.eyes[k], origin, side)); r.autoClear = true;
    }
    r.setScissorTest(false);
  }

  // ---- words and boards, hung at the distance of the nearest thing ------------------------------------------
  _label() { const cv = document.createElement('canvas'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const mesh = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true})); this.overlay.add(mesh); return {cv, ctx: cv.getContext('2d'), tex, mesh, x: 0, y: 0, align: 'center', key: ''}; }
  _paint(l, w, h, draw) { if (l.cv.width !== w || l.cv.height !== h) { l.cv.width = w; l.cv.height = h; l.tex.dispose(); } l.ctx.setTransform(1, 0, 0, 1, 0, 0); l.ctx.clearRect(0, 0, w, h); l.ctx.shadowBlur = 0; draw(l.ctx); l.w = w / PAGE; l.h = h / PAGE; l.tex.needsUpdate = true; }
  _hang(camera) {
    const half = this._near * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * this.panel.w / this.panel.h, tall = half * this.panel.h / this.panel.w, safe = .93;   // the last few percent of each side are seen by one eye only
    const put = (l, order) => { const fit = Math.min(1, safe / l.w), w = l.w * fit, h = l.h * fit, room = Math.max(0, safe - w), x = l.align === 'left' ? l.x * safe + w : l.align === 'right' ? l.x * safe - w : l.x * safe; l.fit = fit; l.mesh.renderOrder = order; l.mesh.scale.set(w * 2 * half, h * 2 * half, 1); l.mesh.position.set(clamp(x, -room, room) * half, clamp(l.y * tall / half, -tall / half + h, tall / half - h) * half, -this._near); };
    let n = 0; for (const l of this._labels.values()) put(l, n++); if (this._card) put(this._card, 1000); const busy = !!this._card?.mesh.visible; for (const l of this._labels.values()) l.mesh.visible = this.game ? !/lesson|title/.test(this.state) && (!busy || Math.abs(l.y) >= .6) : true;   // a board covers the middle, so words there step aside
  }
  _board() {
    const o = this.o, dev = this.input.device, go = {pad: 'A', touch: 'Tap'}[dev] || 'Click or space'; let b = null;
    if (this.state === 'title') b = {title: o.title, lines: [o.tagline], rows: o.controls, button: go + ' to play'};
    else if (this.state === 'pause') b = {title: 'Paused', rows: [...o.controls, ['Size', '+ and −', 'D-pad'], ['Margin', ', and .', 'bumpers'], ['Flat', 'F', ''], ['Sound', 'M', 'View']], button: go + ' to go on'};
    else if (this.state === 'over') b = {title: this._line, big: String(this.score), lines: [this.newBest ? 'Your best yet' : 'Best ' + this.best], button: go + ' to play again'};
    else if (this.state === 'lesson') b = this._learn.step === 0 ? {title: 'Look through', lines: ['Relax your eyes, as if you', 'were looking at something far', 'behind the screen.', '', 'Two pictures become three.', 'Watch the middle one.'], button: go + ' when it pops', low: 'Too wide? Press −.  No luck? Press F.'} : {title: 'Which is closest?', lines: [this._learn.say || 'Pick the disc that floats nearest.'], button: dev === 'pad' ? 'Stick, then A' : dev === 'keys' ? 'Arrow, then space' : 'Point, then click', top: true};
    const key = JSON.stringify(b); if (key === this._boardKey) return; this._boardKey = key; const l = this._card ??= this._label(); l.mesh.visible = !!b; l.words = ''; if (!b) return;
    const W = 880, line = 60, f = (w, px) => `${w} ${px}px ${o.font}`, lines = (b.lines || []).filter(s => s !== null && s !== undefined && !(s === '' && b.lines.length === 1)), rows = b.rows || [], H = 172 + (b.big ? 170 : 0) + lines.length * line + (lines.length ? 22 : 0) + rows.length * 60 + (rows.length ? 24 : 0) + 84 + (b.low ? 56 : 0);
    this._paint(l, W, H, c => {
      const fit = (s, w, px, max) => { c.font = f(w, px); const m = c.measureText(s).width; if (m > max) c.font = f(w, Math.floor(px * max / m)); }; c.fillStyle = o.card; c.beginPath(); c.roundRect(3, 3, W - 6, H - 6, 44); c.fill(); c.strokeStyle = o.accent; c.lineWidth = 4; c.globalAlpha = .7; c.stroke(); c.globalAlpha = 1; c.textBaseline = 'middle'; c.textAlign = 'center';
      let y = 96; fit(b.title, 800, 108, W - 90); c.fillStyle = o.accent; c.fillText(b.title, W / 2, y); y += 76; if (b.big) { fit(b.big, 800, 170, W - 90); c.fillStyle = o.ink; c.fillText(b.big, W / 2, y + 76); y += 170; }
      c.fillStyle = o.ink; for (const s of lines) { fit(s, 600, 50, W - 80); c.fillText(s, W / 2, y + line / 2); y += line; } if (lines.length) y += 22;
      for (const [a, k, p] of rows) { c.font = f(600, 44); c.textAlign = 'left'; c.globalAlpha = .7; c.fillText(a, 46, y + 30); c.globalAlpha = 1; fit(k || '', 600, 44, 390); c.fillText(k || '', 262, y + 30); c.textAlign = 'right'; fit(p || '', 600, 44, 180); c.fillText(p || '', W - 46, y + 30); y += 60; } if (rows.length) y += 24;
      c.textAlign = 'center'; c.fillStyle = o.accent; fit(b.button, 800, 54, W - 80); c.fillText(b.button, W / 2, y + 26); y += 70; if (b.low) { c.fillStyle = o.ink; c.globalAlpha = .8; fit(b.low, 600, 42, W - 70); c.fillText(b.low, W / 2, y + 22); c.globalAlpha = 1; }
    }); l.x = 0; l.y = b.top ? .82 : 0;
  }

  // ---- the lesson: teach the eyes, then prove it. Someone crossing their eyes sees depth backwards, so the answer tells us which way they look --------
  _lesson(dt, go) {
    const L = this._learn, i = this.input; if (!this._discs) { this._discs = [0, 1, 2, 3].map(() => { const m = new THREE.Group(), a = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({color: this.o.accent, toneMapped: false, transparent: true, depthTest: false})), b = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({color: this.o.ink, toneMapped: false, transparent: true, depthTest: false})); m.add(a, b); this.overlay.add(m); return m; }); }
    if (L.step === 0) { this._discs.forEach(d => { d.visible = false; }); if (go && this._since > .3) { L.step = 1; this._deal(); } return; }
    const x = i.x, y = i.y; if (Math.hypot(x, y) > .3) L.pick = Math.abs(x) > Math.abs(y) ? (x < 0 ? 0 : 1) : y > 0 ? 2 : 3;
    this._discs.forEach((d, k) => { d.visible = true; const z = L.z[k], f = z / this._near, s = this._near * Math.tan(THREE.MathUtils.degToRad(this.game.camera.fov / 2)) * this.panel.w / this.panel.h, at = [[-.52, -.34], [.52, -.34], [0, .02], [0, -.70]][k]; d.position.set(at[0] * s * f, at[1] * s * f, -z); d.scale.setScalar(s * f * .19); d.children[1].visible = L.pick === k; });
    if (!go || L.pick < 0) return;
    if (L.pick === L.near) { L.right++; L.say = L.right < 2 ? 'Yes. Once more to be sure.' : ''; if (L.right >= 2) { this.view.learned = true; this._keep(); this._discs.forEach(d => { d.visible = false; }); this.state = 'title'; this._since = 0; this.sfx('bell'); return; } this.sfx('glass'); }
    else if (L.pick === L.far) { this.view.crossed = !this.view.crossed; L.right = 0; L.say = this.view.crossed ? 'You cross your eyes. Fine! Again.' : 'Eyes relaxed now. Again.'; this.sfx('wood'); }
    else { L.wrong++; L.right = 0; L.say = L.wrong > 1 ? 'Not yet. Try −, or F to play flat.' : 'Not that one. Look again.'; this.sfx('thud'); }
    this._deal();
  }
  _deal() { const L = this._learn, plane = FOCUS * this._near, z = d => plane / (1 - d / FAR); L.near = Math.floor(Math.random() * 4); L.far = (L.near + 1 + Math.floor(Math.random() * 3)) % 4; L.pick = -1; L.z = [0, 1, 2, 3].map(k => k === L.near ? z(-.06) : k === L.far ? z(.055) : plane); }
  /** The way back: one link under each picture, the same distance apart as the pictures, so relaxed eyes see a single one. In a corner if there is no room underneath. */
  _back() { this._links = [0, 1].map(k => { const a = document.body.appendChild(document.createElement('a')); a.href = this.o.home; a.textContent = '← All games'; a.dataset.doubleWide = 'back'; a.style.cssText = `position:fixed;padding:7px 12px;font:600 15px/20px ${this.o.font};color:${this.o.ink};text-decoration:none;white-space:nowrap;transition:opacity .3s,visibility .3s`; if (k) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); } return a; }); }

  // ---- for check.mjs: step the game by hand and measure the depth that was really drawn ------------------------
  step(dt, fake, draw = true) { this.manual = true; this._skip = !draw; this.input.fake = fake || null; this.tick(dt); this._skip = false; }
  measure() {
    const N = 90, M = Math.round(N * TALL), r = this.renderer, g = this.game, q = this._probe ??= {depth: new THREE.WebGLRenderTarget(N, M, {depthTexture: new THREE.DepthTexture(N, M, THREE.FloatType)}), out: new THREE.WebGLRenderTarget(N, M, {type: THREE.FloatType, depthBuffer: false}), eye: new THREE.PerspectiveCamera(), scene: new THREE.Scene(), px: new Float32Array(N * M * 4)};
    q.eye.matrixAutoUpdate = q.eye.matrixWorldAutoUpdate = false; if (!q.mat) { q.mat = new THREE.ShaderMaterial({uniforms: {d: {value: q.depth.depthTexture}, n: {value: 1}, f: {value: 2}}, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy*2.,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D d; uniform float n,f; void main(){ float k=texture2D(d,u).r; gl_FragColor=vec4(k>=1.?-1.:n*f/(f-k*(f-n)),0.,0.,1.); }', depthTest: false, toneMapped: false}); q.scene.add(new THREE.Mesh(quad, q.mat)); q.scene.children[0].frustumCulled = false; }
    q.mat.uniforms.n.value = g.camera.near; q.mat.uniforms.f.value = g.camera.far; this._eye(q.eye, g.camera, 0); r.autoClear = true; r.setRenderTarget(q.depth); r.render(g.scene, q.eye); r.setRenderTarget(q.out); r.render(q.scene, q.eye); r.readRenderTargetPixels(q.out, 0, 0, N, M, q.px); r.setRenderTarget(null);
    const z = new Float32Array(N * M); for (let i = 0; i < z.length; i++) z[i] = q.px[i * 4] < 0 ? Infinity : q.px[i * 4]; const s = [...z].sort((a, b) => a - b), at = k => s[Math.floor(k * (s.length - 1))], pct = v => +(100 * this.shift(v)).toFixed(1);
    let edge = 0; for (let y = 0; y < M; y++) for (const x of [0, 1, N - 2, N - 1]) if (this.shift(z[y * N + x]) < -.03) edge++;
    const px = this.panel.w / this.panel.dpr, hw = this._near * Math.tan(THREE.MathUtils.degToRad(g.camera.fov / 2)), wide = hw * this.panel.w / this.panel.h;
    // words are drawn over everything, so count how much of each word lies on something nearer than the word is
    const under = l => { const {position: p, scale: s} = l.mesh, c = (v, h, n) => clamp(Math.round((v / h + 1) / 2 * n), 0, n); let k = 0, n = 0; for (let y = c(p.y - s.y / 2, hw, M); y < c(p.y + s.y / 2, hw, M); y++) for (let x = c(p.x - s.x / 2, wide, N); x < c(p.x + s.x / 2, wide, N); x++) { n++; if (z[y * N + x] < this._near * .97) k++; } return n && l.mesh.visible ? Math.round(100 * k / n) : 0; };
    const small = [...this._labels].map(([id, l]) => ({id, words: l.words, px: +(l.size * l.fit * px).toFixed(1), under: under(l)}));
    return {N, M, z, nearest: at(.003), near: pct(at(.003)), middle: pct(at(.5)), far: pct(at(.99)), tooNear: +(100 * s.filter(v => this.shift(v) < -.12).length / s.length).toFixed(1), edge: +(100 * edge / (M * 4)).toFixed(1), text: small};
  }
  /** A picture of the depth: warm is in front of the screen, white is level with it, blue is behind. */
  depthPicture() { const m = this.measure(), c = document.createElement('canvas'); c.width = m.N; c.height = m.M; const k = c.getContext('2d'), im = k.createImageData(m.N, m.M); for (let y = 0; y < m.M; y++) for (let x = 0; x < m.N; x++) { const d = this.shift(m.z[(m.M - 1 - y) * m.N + x]) / FAR, a = clamp(Math.abs(d), 0, 1), i = (y * m.N + x) * 4, t = d < 0 ? [235, 74, 30] : [28, 66, 190]; for (let j = 0; j < 3; j++) im.data[i + j] = 255 + (t[j] - 255) * a; im.data[i + 3] = 255; } k.putImageData(im, 0, 0); return c; }
}
const shiftX = new THREE.Matrix4(), origin = new THREE.PerspectiveCamera(70, 1, .05, 1e4), quad = new THREE.PlaneGeometry(1, 1), disc = new THREE.CircleGeometry(.8, 48), ring = new THREE.RingGeometry(1, 1.16, 48);

// ---- mouse, keys, touch and Xbox controller, as one thing ------------------------------------------------------
// x, y        -1 to 1: where the player is pushing. Arrows, WASD, left stick, or how far the pointer is from the middle.
// z           -1 to 1: towards you (Q, left trigger) or away (E, right trigger).
// point       {x, y} -1 to 1: a spot on the panel. The pointer sets it; keys and sticks slide it.
// fire, alt   held. pressed, altPressed: this frame only. Click, space, A or tap; right-click, shift or B.
// step        {x, y, z}: one whole step the moment a direction is pressed, then repeating. For grid games. Swipes count.
class Input {
  constructor(dw) {
    Object.assign(this, {dw, x: 0, y: 0, z: 0, point: {x: 0, y: 0}, step: {x: 0, y: 0, z: 0}, fire: false, pressed: false, alt: false, altPressed: false, device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', wheel: 0, fake: null}); this._down = new Set(); this._hit = new Set(); this._was = []; this._mouse = {x: 0, y: 0, fire: false, alt: false}; this._rep = {}; this._swipe = {x: 0, y: 0};
    const el = dw.canvas, on = (t, n, f, o) => t.addEventListener(n, f, o), spot = e => { const k = Math.min(innerWidth, innerHeight) * .32; this._mouse.x = clamp((e.clientX - innerWidth / 2) / k, -1, 1); this._mouse.y = clamp((innerHeight / 2 - e.clientY) / k, -1, 1); this.device = e.pointerType === 'touch' ? 'touch' : 'mouse'; }; let from = null;
    on(window, 'pointermove', e => { spot(e); if (from && e.pointerType === 'touch') { const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.hypot(dx, dy) > 34) { this._swipe = Math.abs(dx) > Math.abs(dy) ? {x: Math.sign(dx), y: 0} : {x: 0, y: -Math.sign(dy)}; from = {x: e.clientX, y: e.clientY, moved: true}; } } });
    on(el, 'pointerdown', e => { dw.sound.wake(); spot(e); from = {x: e.clientX, y: e.clientY}; if (e.button === 2) { this._mouse.alt = true; this._hit.add('alt'); } else if (e.button === 0) { this._mouse.fire = true; this._hit.add('fire'); } });
    on(window, 'pointerup', () => { from = null; this._mouse.fire = this._mouse.alt = false; dw.sound.wake(); }); on(window, 'pointercancel', () => { from = null; this._mouse.fire = this._mouse.alt = false; }); on(el, 'contextmenu', e => e.preventDefault()); on(el, 'wheel', e => { e.preventDefault(); this.wheel += e.deltaY; }, {passive: false});
    on(window, 'keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; dw.sound.wake(); if (!e.repeat) { this._down.add(e.code); this._hit.add(e.code); } else if (/Equal|Minus|Comma|Period|Bracket/.test(e.code)) this._hit.add(e.code); if (/^(Arrow|Key[WASD]|Space|Enter)/.test(e.code)) this.device = 'keys'; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); });
    on(window, 'keyup', e => this._down.delete(e.code)); on(window, 'blur', () => { this.forget(); if (!dw.manual) dw.pause(); }); on(document, 'visibilitychange', () => { this.forget(); if (document.hidden && !dw.manual) dw.pause(); dw.sound.rest(document.hidden); });
  }
  key(code) { return this._down.has(code); }
  hit(code) { return this._hit.has(code); }
  pad(i) { return this._pad?.buttons[i]?.value || 0; }
  padHit(i) { return this.pad(i) > .5 && !(this._was[i] > .5); }
  rumble(ms, s) { try { this._pad?.vibrationActuator?.playEffect?.('dual-rumble', {duration: ms, strongMagnitude: s * .5, weakMagnitude: s})?.catch?.(() => {}); } catch { /* no motor */ } }
  forget() { this._down.clear(); this._hit.clear(); this._mouse.fire = this._mouse.alt = false; this.pressed = this.fire = this.alt = this.altPressed = false; }
  done() { this._hit.clear(); this._swipe = {x: 0, y: 0}; this._was = this._pad ? this._pad.buttons.map(b => b.value) : []; this.wheel = 0; }
  poll(dt) {
    const f = this.fake; if (f) { const was = this.fire, wasAlt = this.alt; Object.assign(this, {x: f.x || 0, y: f.y || 0, z: f.z || 0, fire: !!f.fire, alt: !!f.alt}); this.pressed = this.fire && !was; this.altPressed = this.alt && !wasAlt; this.point = f.point ? {...f.point} : {x: this.x, y: this.y}; this._steps(dt); return; }
    try { this._pad = [...navigator.getGamepads()].filter(p => p?.connected && p.axes.length >= 2).sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard') || b.timestamp - a.timestamp)[0] || null; } catch { this._pad = null; }
    const k = (...c) => c.some(q => this._down.has(q)) ? 1 : 0, ax = i => { const v = this._pad?.axes[i] || 0, a = Math.abs(v); return a < .14 ? 0 : Math.sign(v) * ((a - .14) / .86) ** 1.4; }, split = this.dw.o.depthStick, lx = ax(0), ly = -ax(1), deep = split && Math.abs(ly) > Math.abs(lx) ? ly : 0;   // depthStick: the left stick's forward and back go into the picture and out of it
    const px = clamp((deep ? 0 : lx) + ax(2), -1, 1), py = clamp((split ? 0 : ly) - ax(3), -1, 1); if (px || py || deep || this.pad(0) > .5) this.device = 'pad';
    const kx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), ky = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS'), ease = Math.min(1, dt * 14), pointer = this.device === 'mouse' || this.device === 'touch', tx = pointer ? this._mouse.x : px || kx, ty = pointer ? this._mouse.y : py || ky;
    this.x += (tx - this.x) * ease; this.y += (ty - this.y) * ease; this.z = clamp(k('KeyE') - k('KeyQ') + this.pad(7) - this.pad(6) + deep, -1, 1); if (pointer) this.point = {x: this._mouse.x, y: this._mouse.y}; else this.point = {x: clamp(this.point.x + (px || kx) * dt * 2.4, -1, 1), y: clamp(this.point.y + (py || ky) * dt * 2.4, -1, 1)};
    this.fire = this._mouse.fire || !!k('Space') || this.pad(0) > .5; this.alt = this._mouse.alt || !!k('ShiftLeft', 'ShiftRight') || this.pad(1) > .5; this.pressed = this.hit('fire') || this.hit('Space') || this.padHit(0); this.altPressed = this.hit('alt') || this.hit('ShiftLeft') || this.hit('ShiftRight') || this.padHit(1);
    const main = (v, w) => Math.abs(v) > .5 && (!split || Math.abs(v) >= Math.abs(w)) ? Math.sign(v) : 0; this._steps(dt, {x: kx || main(px, py), y: ky || main(py, px), z: Math.abs(this.z) > .5 ? Math.sign(this.z) : 0});
  }
  _steps(dt, d = {x: Math.abs(this.x) > .5 ? Math.sign(this.x) : 0, y: Math.abs(this.y) > .5 ? Math.sign(this.y) : 0, z: Math.abs(this.z) > .5 ? Math.sign(this.z) : 0}) {
    for (const a of ['x', 'y', 'z']) { const r = this._rep[a] ??= {v: 0, t: 0}; this.step[a] = 0; if (d[a] !== r.v) { r.v = d[a]; r.t = .24; this.step[a] = d[a]; } else if (d[a] && (r.t -= dt) <= 0) { r.t = .085; this.step[a] = d[a]; } } if (this._swipe.x) this.step.x = this._swipe.x; if (this._swipe.y) this.step.y = this._swipe.y;
  }
}

// ---- sound: made on the spot, placed left, right, near or far -----------------------------------------------------
const KINDS = {glass: [880, [[1, .7, .5], [2.76, .3, .28], [5.4, .12, .12]], .15], wood: [330, [[1, 1, .4], [2, .22, .25], [3.93, .2, .09]], .3], bell: [523, [[1, 1, 1.5], [2, .35, .9], [3.01, .12, .5]], 0], thud: [110, [[1, 1, .28], [1.6, .4, .12]], .6], zap: [900, [[1, .7, .16], [1.5, .2, .1]], .1, .25], whoosh: [600, [[1, .02, .3]], 1.6]};
class Sound {
  constructor(dw) { this.dw = dw; this.ctx = null; this.voices = 0; this.muted = dw.view.muted; }
  wake() { try { if (!this.ctx) this._build(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch { this.ctx = null; } }   // browsers allow sound only after a click, tap or key
  rest(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  hush(m) { if (m === this.muted) return; this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .9, this.ctx.currentTime, .03); }
  _build() {
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'interactive'}); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .9; const limit = c.createDynamicsCompressor(), trim = c.createGain(); limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = .002; limit.release.value = .18; trim.gain.value = .8; this.out.connect(limit); limit.connect(trim); trim.connect(c.destination);
    const n = c.sampleRate * 2, b = c.createBuffer(2, n, c.sampleRate); for (const k of [0, 1]) { const d = b.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * .25; d[i] = low * (1 - i / n) ** 3.2; } } this.room = c.createConvolver(); this.room.buffer = b; this.room.connect(this.out); this.puff = c.createBuffer(1, c.sampleRate * .4, c.sampleRate); const d = this.puff.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.5;
  }
  /** at: a Vector3 in the scene. freq in Hz, gain about 0 to 1, bend is where the pitch ends as a multiple of where it starts. */
  play(kind, {at = null, freq, gain = .3, bend, wet = .25, wait = 0} = {}) {
    const c = this.ctx, k = KINDS[kind]; if (!k) throw new Error(`Double Wide: no sound called "${kind}". There are: ${Object.keys(KINDS).join(', ')}.`); if (!c || this.muted || this.voices > 28 || this.dw.manual) return; const f = freq || k[0], t = c.currentTime + wait; let pan = 0, far = 1; bend ??= k[3] || 1;
    if (at) { spotAt.copy(at).applyMatrix4(this.dw.eyes[0].matrixWorldInverse); const z = Math.max(.1, -spotAt.z); pan = clamp(spotAt.x / z * 1.9, -.9, .9); far = clamp(this.dw._near * 1.4 / Math.hypot(spotAt.x, spotAt.y, z), .12, 1); }
    const p = c.createStereoPanner(), send = c.createGain(); p.pan.value = pan; send.gain.value = wet * (1.6 - far); p.connect(this.out); p.connect(send); send.connect(this.room); this.voices++; let last, longest = 0;
    for (const [ratio, share, decay] of k[1]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * ratio, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * ratio * bend, t + decay); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * share * far, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .004 + decay); o.connect(g); g.connect(p); o.start(t); o.stop(t + decay + .05); if (decay > longest) { longest = decay; last = o; } }
    if (k[2]) { const s = c.createBufferSource(), g = c.createGain(), q = c.createBiquadFilter(); s.buffer = this.puff; q.type = 'bandpass'; q.frequency.value = Math.min(6000, f * 2.6); q.Q.value = .8; g.gain.value = gain * k[2] * far; s.connect(q); q.connect(g); g.connect(p); s.start(t); }
    last.onended = () => { this.voices--; p.disconnect(); send.disconnect(); };
  }
}
const spotAt = new THREE.Vector3();
