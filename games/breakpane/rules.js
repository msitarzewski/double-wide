// The rules of Breakpane, and of Lantern Break before it, with no drawing in them, so they can be run and checked on their own.
// Positions are (across, up, away) in metres from the middle of the paddle's plane.
export const W = 2.8, H = 4.9, L = 6.2, R = .11, BOX = .7, DEEP = .9, COLS = 4, ROWS = 7, FRONT = 3.1;   // layers stand a little apart, but too close for the ball to slip between
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const LEVELS = [
  (c, r, l) => l < 2 && (c + r + l) % 2 === 0,
  (c, r, l) => r > 0 && r < 6 && (c === 0 || c === 3 || l === 0),
  (c, r, l) => Math.abs(r - 3) + Math.abs(c - 1.5) <= 3.5 - l,
  (c, r, l) => r % 2 === 0,
  () => true];

export function create(rand = Math.random) {
  const g = {state: 'title', level: 1, lives: 4, score: 0, best: 0, streak: 0, hits: 0, wait: 0, boxes: [], balls: [], ev: [], aim: {u: 0, v: 0}, pad: {u: 0, v: 0, half: .7}};
  const tell = (k, p, o) => g.ev.push({k, p: [...p], ...o});
  g.speed = () => Math.min(7.6, (3.4 + .4 * (g.level - 1)) * (1 + .008 * Math.min(g.hits, 40)));   // gentle at first: holding relaxed eyes is work too
  const build = () => { g.hits = 0; g.pad.half = Math.max(.46, .70 - .05 * (g.level - 1)); g.boxes = []; const want = LEVELS[(g.level - 1) % LEVELS.length]; for (let l = 0; l < 3; l++) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (want(c, r, l)) g.boxes.push({p: [(c - 1.5) * BOX, (r - 3) * BOX, FRONT + BOX / 2 + l * DEEP], l, gold: false});
    const deep = g.boxes.filter(b => b.l > 0); if (deep.length) deep[Math.floor(rand() * deep.length)].gold = true; };
  const serve = () => { g.streak = 0; g.balls = [{p: [g.pad.u, g.pad.v, R], v: [0, 0, 0]}]; g.state = 'serve'; };
  g.start = () => { g.level = 1; g.lives = 4; g.score = 0; build(); serve(); };
  g.press = () => { if (g.state === 'title' || g.state === 'over') g.start(); else if (g.state === 'pause') g.state = g.held; else if (g.state === 'serve') { const S = g.speed(), a = (rand() - .5) * .5, b = (rand() - .5) * .5; g.balls[0].v = [a * S, b * S, Math.sqrt(1 - a * a - b * b) * S]; g.state = 'play'; tell('pad', g.balls[0].p); } };
  g.pause = () => { if (g.state === 'pause') g.state = g.held; else if (g.state === 'play' || g.state === 'serve') { g.held = g.state; g.state = 'pause'; } };
  // keep the speed exact and never let the ball rattle between the side walls for long
  const trim = v => { const S = g.speed(), n = Math.hypot(...v) || 1; for (let i = 0; i < 3; i++) v[i] *= S / n; const least = .42 * S; if (Math.abs(v[2]) < least) { const side = Math.hypot(v[0], v[1]) || 1, k = Math.sqrt(S * S - least * least) / side; v[0] *= k; v[1] *= k; v[2] = v[2] < 0 ? -least : least; } };
  function fly(b, h) {
    const {p, v} = b; for (let i = 0; i < 3; i++) p[i] += v[i] * h;
    for (const [i, m] of [[0, W / 2 - R], [1, H / 2 - R]]) if (Math.abs(p[i]) > m) { const s = Math.sign(p[i]); p[i] = s * m; if (v[i] * s > 0) { v[i] = -v[i]; if (!b.past) tell('wall', p, {axis: i, s}); } }
    if (p[2] > L - R) { p[2] = L - R; v[2] = -Math.abs(v[2]); tell('wall', p, {axis: 2, s: 1}); }
    if (p[2] > FRONT - R) {                                       // nearest box touched, if any
      let hit = null, near = R; for (const x of g.boxes) { const d = p.map((q, i) => q - clamp(q, x.p[i] - BOX / 2, x.p[i] + BOX / 2)), n = Math.hypot(...d); if (n < near) { near = n; hit = {x, d}; } }
      if (hit) { let {x, d} = hit; if (near < 1e-6) d = p.map((q, i) => (q - x.p[i]) * (BOX / 2)); let a = 0; for (let i = 1; i < 3; i++) if (Math.abs(d[i]) > Math.abs(d[a])) a = i; const s = Math.sign(d[a]) || -1; v[a] = s * Math.abs(v[a]); p[a] = x.p[a] + s * (BOX / 2 + R);
        g.boxes.splice(g.boxes.indexOf(x), 1); g.streak++; g.score += 10 * (x.l + 1) * g.streak; tell('box', x.p, {l: x.l, gold: x.gold, n: g.streak});
        if (x.gold) { const S = g.speed(), n = {p: [...x.p], v: [(rand() - .5) * S, (rand() - .5) * S, -S]}; trim(n.v); g.balls.push(n); } trim(v); } }
    if (v[2] < 0 && p[2] <= R && !b.past) {
      const a = (p[0] - g.pad.u) / (g.pad.half + .1), c = (p[1] - g.pad.v) / (g.pad.half + .1);
      if (Math.abs(a) <= 1 && Math.abs(c) <= 1) { g.hits++; g.streak = 0; const S = g.speed(); const most = Math.min(.7, .52 + .04 * g.level); let x = a * .52 + v[0] / S * .25 + (rand() - .5) * .05, y = c * .52 + v[1] / S * .25 + (rand() - .5) * .05; const n = Math.hypot(x, y); if (n > most) { x *= most / n; y *= most / n; } v[0] = x * S; v[1] = y * S; v[2] = Math.sqrt(1 - x * x - y * y) * S; p[2] = R; tell('pad', p); }
      else b.past = true; }
  }
  g.step = dt => {
    if (g.state === 'pause' || g.state === 'title') return; const q = g.pad, m = 1 - Math.exp(-dt * 30), hu = W / 2 - q.half, hv = H / 2 - q.half; g.aim.u = clamp(g.aim.u, -hu, hu); g.aim.v = clamp(g.aim.v, -hv, hv); q.u += (g.aim.u - q.u) * m; q.v += (g.aim.v - q.v) * m;
    if (g.state === 'serve') g.balls[0].p = [q.u, q.v, R];
    if (g.state === 'clear' && (g.wait -= dt) <= 0) { g.level++; build(); serve(); }
    if (g.state !== 'play') return;
    const n = Math.max(1, Math.ceil(g.speed() * dt / (R * .5))); for (let i = 0; i < n; i++) for (const b of [...g.balls]) fly(b, dt / n);
    g.balls = g.balls.filter(b => b.p[2] > -2.6);
    if (!g.boxes.length) { g.state = 'clear'; g.wait = 1.8; g.balls = []; g.score += 100 * g.level; tell('clear', [0, 0, 0]); }
    else if (!g.balls.length) { g.lives--; tell('miss', [0, 0, 0]); if (g.lives > 0) serve(); else g.state = 'over'; }
    g.best = Math.max(g.best, g.score);
  };
  return g;
}

/** A simple player, for the checker: meet the nearest ball, not quite in the middle. */
export function bot(g, time) { const b = g.balls.filter(q => !q.past).sort((a, b) => a.p[2] - b.p[2])[0]; return {fire: g.state === 'serve' && Math.floor(time * 4) % 2 === 0, point: b ? {x: b.p[0] / (W / 2) + Math.sin(time) * .2, y: b.p[1] / (H / 2) + Math.cos(time * 1.3) * .1} : {x: 0, y: 0}}; }
