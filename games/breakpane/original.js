// Lantern Break: the first game played this way, from the evening the two pictures first worked. Breakpane grew out of it, and they still share rules.js.
// It draws with its own WebGL (lanterns.js), so it is also the example of a game that does: see draw() at the end.
import * as THREE from 'three';
import { DoubleWide } from 'double-wide';
import { create, bot, W, H, L } from './rules.js';
import { painter, tools, COMMON, SKV, SKF, SEV, SEF, SPV, SPF, hourAt } from './lanterns.js';
import { Sound } from './lantern-sound.js';

const NEAR = 4.15, LENS = 1.28, WATER = -H / 2 - .32, DUSK = hourAt(.62), GOLD = '#ffc56b', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
await Promise.all(['600 20px Lantern', '800 20px Lantern'].map(f => document.fonts.load(f).catch(() => {})));   // Gill Sans at the weights it had, where the computer has it
const dw = new DoubleWide({name: 'lantern-break', title: 'Lantern Break', tagline: 'Break every box.', nearest: NEAR, home: '../../', other: {name: 'Back to Breakpane', short: 'New', href: 'index.html'}, page: '#0d1a17', ink: '#f6ead0', accent: GOLD, card: 'rgba(16,20,28,.88)', font: 'Lantern, "Alegreya Sans", "Gill Sans", system-ui, sans-serif', controls: [['Move', 'mouse or arrows', 'stick'], ['Launch', 'click or space', 'A']]});
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(2 * Math.atan(1.95 / 2 / LENS) * 180 / Math.PI, 1, .4, 1500); camera.up.set(0, 0, 1); camera.position.set(-NEAR, 0, 0); camera.lookAt(0, 0, 0);   // the same depth range as COMMON in lanterns.js
const gl = dw.renderer.getContext(), {program, buffer, attr} = tools(gl), none = gl.createVertexArray(), sky = program(SKV(COMMON), SKF(COMMON)), sea = program(SEV(COMMON), SEF(COMMON)), glow = program(SPV(COMMON), SPF), paint = painter(gl);
const SPR = new Float32Array(6 * 12 * 600), QUAD = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]], sprites = gl.createVertexArray(); gl.bindVertexArray(sprites); const spriteData = buffer(SPR, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) attr(i, 4, 48, i * 16); gl.bindVertexArray(null);
const trail = [], lean = [0, 0], set = {ball: [0, 0, -99], lit: 0, water: WATER, haze: DUSK.lo}; let game, snd = null, clock = 0, half = 0, all = 0, wait = 0;

function reset() { game = create(); game.start(); trail.length = 0; wait = 0; words(); }
function words() {
  dw.text('score', game.score, {x: -1, y: .86, align: 'left', size: .062}); dw.text('level', 'Level ' + game.level, {x: 1, y: .86, align: 'right', size: .062}); const clear = game.state === 'clear';
  dw.text('clear', clear ? 'All set free' : null, {y: .09, size: .14, color: GOLD}); dw.text('next', clear ? `Level ${game.level + 1} next` : null, {y: -.05, size: .085});
}
function sprite(n, u, v, s, r, c, core, k) { for (const [a, b] of QUAD) SPR.set([s, -u, v, r, a, b, 0, 0, c[0] * k, c[1] * k, c[2] * k, core], n++ * 12); return n; }

function live(dt) {
  clock += dt; const play = dw.state === 'play', ease = Math.min(1, dt * 5), on = dw.calm || !play ? 0 : 1; lean[0] += (game.pad.u * .30 * on - lean[0]) * ease; lean[1] += (game.pad.v * .22 * on - lean[1]) * ease;   // your head follows your hand a little, so near and far slide apart
  if (dw.sound.ctx && !snd) { snd = Sound({ctx: dw.sound.ctx, muted: dw.view.muted, far: NEAR, depth: L}); snd.wake(); } if (snd && snd.muted !== dw.view.muted) snd.mute();
  for (const e of game.ev.splice(0)) { paint.hear(e); snd?.hear(e, game.level, game.state === 'over'); if (e.k === 'box') dw.buzz(60, .35); else if (e.k === 'pad') dw.buzz(45, .2); else if (e.k === 'miss') dw.buzz(260, .5); else if (e.k === 'clear') dw.buzz(300, .6); }
  paint.ready(game, dt, clock, dw.calm);
  // glows, then the mirror image of each under the water, then the spare fireflies
  const main = game.balls.length ? game.balls.reduce((a, b) => b.p[2] < a.p[2] && !b.past ? b : a) : null, flying = play && game.state === 'play', pulse = dw.calm ? 1 : 1 + .1 * Math.sin(clock * 7); let n = 0; const put = (...a) => { if (n < 1794) n = sprite(n, ...a); };
  snd?.follow(main?.p, flying); set.ball = main ? [main.p[2], -main.p[0], main.p[1]] : [0, 0, -99]; set.lit = main ? .8 : 0;
  for (const l of paint.sky) put(...l.p, .7 + l.p[2] * .035, l.c, 0, .55); if (main) { trail.push([...main.p, flying ? 1 : 0]); if (trail.length > 24) trail.shift(); }
  for (const t of trail) { t[3] -= dt * 1.5; if (t[3] > 0) put(t[0], t[1], t[2], .085 * t[3], [.8, 1, .35], .06, t[3] * .5); }
  for (const b of game.balls) { const k = clamp((b.p[2] + 2.6) / 1.4, 0, 1); put(...b.p, .5 * pulse, [.72, 1, .30], 0, k); put(...b.p, .125, [1, 1, .72], .8, k); } for (const p of paint.sparks) put(...p.p, .07, p.c, .2, (1 - p.t / .8) * .9);
  half = n; for (let i = 0; i < half * 12; i += 12) { const o = half * 12 + i; SPR.copyWithin(o, i, i + 12); SPR[o + 2] = 2 * WATER - SPR[o + 2]; for (let k = 8; k < 11; k++) SPR[o + k] *= .8; }
  n = half * 2; const spare = Math.max(0, game.lives - 1); for (let i = 0; i < spare; i++) put((i - (spare - 1) / 2) * .24, H / 2 + .27, 0, .13, [.8, 1, .4], .12, .9); all = n;
  gl.bindBuffer(gl.ARRAY_BUFFER, spriteData); gl.bufferSubData(gl.ARRAY_BUFFER, 0, SPR.subarray(0, all * 12));
}

dw.run({
  scene, camera, reset,
  update(dt, input) {
    game.aim.u = input.point.x * W / 2; game.aim.v = input.point.y * H / 2; if (input.pressed) game.press(); game.step(dt); live(dt); words();
    if (game.state === 'over' && (wait += dt) > .7) dw.over(game.score, 'The fireflies got away');
  },
  attract: live,
  state: () => ({score: game.score, lives: game.lives, level: game.level, left: game.boxes.length}),
  bot: () => bot(game, dw.time),
  /** One eye. The camera is three's; everything on screen is ours. */
  draw(gl, eye) {
    const m = eye.matrixWorld.elements, p = eye.projectionMatrix.elements, rt = [m[0], m[1], m[2]], up = [m[4], m[5], m[6]], fw = [-m[8], -m[9], -m[10]], at = [0, 1, 2].map(i => m[12 + i] + rt[i] * lean[0] + up[i] * lean[1]), proj = [p[0], p[5], -p[8] + p[0] * lean[0] / NEAR, -p[9] + p[5] * lean[1] / NEAR];
    const use = ({p, u}) => { gl.useProgram(p); for (const [k, v] of [['eye', at], ['rt', rt], ['upv', up], ['fw', fw]]) if (u[k]) gl.uniform3fv(u[k], v); if (u.proj) gl.uniform4fv(u.proj, proj); if (u.T) gl.uniform1f(u.T, clock); return u; };
    const colours = u => { for (const k of ['lo', 'mid', 'hi']) if (u[k]) gl.uniform3fv(u[k], DUSK[k]); if (u.star) gl.uniform1f(u.star, DUSK.star * 1.6); if (u.px) gl.uniform1f(u.px, 1 / (dw.panel.w * LENS)); if (u.water) gl.uniform1f(u.water, WATER); if (u.ball) gl.uniform3fv(u.ball, set.ball); if (u.lit) gl.uniform1f(u.lit, set.lit); };
    const glows = (a, b) => { gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.depthMask(false); use(glow); gl.bindVertexArray(sprites); gl.drawArrays(gl.TRIANGLES, a, b - a); gl.depthMask(true); };
    gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); colours(use(sky)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    paint.draw(0, use, set, 1); glows(half, half * 2);                                                              // the reflections first, seen through the water that is laid over them
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); colours(use(sea)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 6);
    paint.draw(0, use, set); paint.draw(1, use, set); glows(0, half); glows(half * 2, all); paint.draw(2, use, set);
  },
});
