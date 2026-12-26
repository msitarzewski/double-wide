// Sound for Lantern Break, all made on the spot: nothing to download. Every sound is placed where its thing is, so it comes from the
// left, the right, near or far. The firefly hums: lower as it flies away, higher as it comes back.
export const Sound = ({muted = false, ctx = null, far = 4.15, depth = 6.2} = {}) => {
const SCALE = [0, 2, 4, 7, 9], ROOT = [0, 5, -2, 3, 7], note = (i, level = 1) => 220 * 2 ** ((SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5) + ROOT[(level - 1) % 5]) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), WIDE = 5;   // spread sideways more than the picture is, so left and right are plain on small speakers
let c = null, out, room, fly = null, sea, voices = 0;
const env = (g, t, peak, attack, decay) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); };
const noise = (secs, shape) => { const n = Math.ceil(secs * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (const k of [0, 1]) { const d = b.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * .22; d[i] = low * shape(i / n); } } return b; };
function place(p, wet) {                                        // a spot in the court: across, up, away
  const at = c.createPanner(); at.panningModel = 'equalpower'; at.distanceModel = 'inverse'; at.refDistance = far; at.rolloffFactor = .9; at.positionX.value = p[0] * WIDE; at.positionY.value = p[1]; at.positionZ.value = -(p[2] + far);
  const send = c.createGain(); send.gain.value = wet * (1 + clamp(p[2], 0, depth) / depth); const lift = c.createGain(); lift.gain.value = 1.7; lift.connect(at); at.connect(out); at.connect(send); send.connect(room); return {at, into: lift, off: () => { at.disconnect(); send.disconnect(); }};
}
// a struck thing: some pure tones that fade at their own pace, plus a breath of noise for the knock
function strike(p, freq, loud, parts, {wait = 0, wet = .3, knock = 0, bend = 1} = {}) {
  if (voices > 28) return; voices++; const t = c.currentTime + wait, spot = place(p, wet), longest = Math.max(...parts.map(q => q[2])); let last;
  for (const [ratio, share, decay] of parts) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(freq * ratio, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * ratio * bend, t + decay); env(g, t, loud * share, .004, decay); o.connect(g); g.connect(spot.into); o.start(t); o.stop(t + decay + .05); if (decay === longest) last = o; }
  if (knock) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = place.puff ??= noise(.12, x => (1 - x) ** 3); f.type = 'bandpass'; f.frequency.value = Math.min(5200, freq * 3); f.Q.value = .8; g.gain.value = loud * knock; s.connect(f); f.connect(g); g.connect(spot.into); s.start(t); }
  last.onended = () => { voices--; spot.off(); };
}
const WOOD = [[1, 1, .55], [2, .22, .30], [3.93, .20, .09]], GLASS = [[1, .7, .50], [2.76, .30, .28], [5.40, .12, .12]], BELL = [[1, 1, 1.6], [2, .35, .9], [3.01, .12, .5]];
function build() {
  c = ctx || new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'interactive'}); out = c.createGain(); out.gain.value = muted ? 0 : .9; const limit = c.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = .002; limit.release.value = .18; out.connect(limit); const trim = c.createGain(); trim.gain.value = .8; limit.connect(trim); trim.connect(c.destination);   // after the limiter, so nothing clips
  room = c.createConvolver(); room.buffer = noise(2.6, x => (1 - x) ** 3.2); room.connect(out);
  // still water, breathing slowly
  sea = c.createBufferSource(); sea.buffer = noise(7, x => Math.min(1, x * 14, (1 - x) * 14)); sea.loop = true; const f = c.createBiquadFilter(), g = c.createGain(), wave = c.createOscillator(), swing = c.createGain(); f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = .11; wave.frequency.value = .11; swing.gain.value = .05; wave.connect(swing); swing.connect(g.gain); sea.connect(f); f.connect(g); g.connect(out); sea.start(); wave.start();
  // the firefly: two soft tones a hair apart, with wings
  const a = c.createOscillator(), b = c.createOscillator(), body = c.createGain(), wings = c.createOscillator(), beat = c.createGain(), level = c.createGain(), spot = place([0, 0, 0], .25); a.type = 'triangle'; b.type = 'sine'; body.gain.value = .62; beat.gain.value = .38; wings.frequency.value = 23; level.gain.value = 0; wings.connect(beat); beat.connect(body.gain); a.connect(body); b.connect(body); body.connect(level); level.connect(spot.into); for (const o of [a, b, wings]) o.start(); fly = {a, b, level, at: spot.at};
}
return {
  // browsers only allow sound after a click, tap or key
  wake() { try { if (!c) build(); if (c.state === 'suspended' && !ctx) c.resume(); } catch (e) { console.warn('No sound here:', e.message); c = null; } },
  rest(on) { if (c && !ctx) on ? c.suspend() : c.resume(); },
  get muted() { return muted; }, get running() { return c?.state === 'running'; }, get voices() { return voices; },
  mute() { muted = !muted; if (c) out.gain.setTargetAtTime(muted ? 0 : .9, c.currentTime, .03); return muted; },
  follow(ball, playing) {                                       // ball: [across, up, away] or nothing
    if (!fly) return; const t = c.currentTime, on = playing && ball; fly.level.gain.setTargetAtTime(on ? .085 : 0, t, on ? .05 : .08); if (!ball) return;
    const f = 392 * 2 ** (-clamp(ball[2], -2, depth) / depth); fly.a.frequency.setTargetAtTime(f, t, .02); fly.b.frequency.setTargetAtTime(f * 1.006, t, .02); fly.at.positionX.setTargetAtTime(ball[0] * WIDE, t, .02); fly.at.positionY.setTargetAtTime(ball[1], t, .02); fly.at.positionZ.setTargetAtTime(-Math.max(.4, ball[2] + far), t, .02);
  },
  hear(e, level, over) {
    if (!c || c.state !== 'running') return; const {k, p} = e;
    if (k === 'box') { const i = 5 - e.l * 2 + Math.min(e.n - 1, 12); strike(p, note(i, level), .50, WOOD, {knock: .9, wet: .45}); if (e.gold) for (let j = 1; j < 6; j++) strike(p, note(i + 3 + j, level), .20, BELL, {wait: j * .065, wet: .7}); }   // each box in a row climbs the scale; deeper layers start lower
    else if (k === 'pad') strike(p, 880 * 2 ** (p[1] / 12), .26, GLASS, {knock: .35, wet: .22});
    else if (k === 'wall') strike(p, 300 * 2 ** (-p[2] / 9), .13, [[1, 1, .10], [2.4, .3, .05]], {knock: 1.1, wet: .35});
    else if (k === 'miss') { if (over) [7, 5, 4, 2, 0].forEach((n, j) => strike([0, 0, 1], note(n, level), .30, BELL, {wait: .15 + j * .24, wet: .7})); else strike([0, 0, 0], 330, .34, [[1, 1, .8], [1.5, .3, .6]], {bend: .42, wet: .5}); }
    else if (k === 'clear') [0, 2, 4, 5, 7, 9, 10].forEach((n, j) => strike([(j - 3) * .4, 0, 3 - j * .3], note(n + 3, level), .30, BELL, {wait: j * .1, wet: .8}));
  }
};
};
