// What Lantern Break looks like, in plain WebGL: lanterns, rods and the pane of glass here, and the sky and water they stand in.
// Places are (across, up, away) in metres from the middle of the pane, as in rules.js. Drawing uses its own axes: x away, y left, z up.
import { W, H, L, BOX } from './rules.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 eye, rt, upv, fw; uniform vec4 proj; uniform float T;   // proj: focal x, focal y, lens shift across and up
vec4 view(vec3 p){ vec3 d=p-eye; float z=dot(d,fw); return vec4(dot(d,rt)*proj.x+proj.z*z, dot(d,upv)*proj.y+proj.w*z, (z*1500.4-2.*.4*1500.)/1499.6, z); }
vec3 ray(vec2 c){ return fw+rt*(c.x-proj.z)/proj.x+upv*(c.y-proj.w)/proj.y; }
vec3 tone(vec3 c){ c*=.82; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;

export const tools = gl => {
const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return {p, u}; };
const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
const attr = (i, n, stride, off, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, each); };
return {program, buffer, attr};
};

// drawing: boxes, rails and glass are all stretched cubes. Boxes you break float off and stay in the sky
const VS = common => common + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in vec4 a; layout(location=4) in vec4 b; layout(location=5) in vec4 c;   // place and kind, size and opacity, colour and glow
uniform float water, mirror; out vec3 q, wp, vn; flat out vec3 fn; flat out vec4 col; flat out int kind; flat out float al;
void main(){ vec3 k=a.xyz+p*b.xyz*.5; wp=vec3(k.z,-k.x,k.y); fn=n; vn=vec3(n.z,-n.x,n.y); q=p; col=c; kind=int(a.w+.5); al=b.w;
  vec3 w=wp; if(mirror>.5){ w.z=2.*water-w.z; w.y+=sin(w.z*5.+T*1.7+w.x)*.035; } gl_Position=view(w); }`;
const FS = common => common + `
in vec3 q, wp, vn; flat in vec3 fn; flat in vec4 col; flat in int kind; flat in float al; out vec4 o; uniform vec3 ball, haze; uniform float lit;
void main(){
  vec2 e=abs(fn.z)>.5?q.xy:abs(fn.x)>.5?q.zy:q.xz; float d=max(abs(e.x),abs(e.y)), w=max(fwidth(e.x),fwidth(e.y)), rr=dot(e,e);
  if(kind==1){ o=vec4(tone(col.rgb*col.a),al); return; }
  if(kind==2){ float r=sqrt(rr); o=vec4(tone(col.rgb*col.a),al*smoothstep(.62,.9,r)*(1.-smoothstep(.93-w,.96,r))); return; }
  if(kind==3){ float sheen=smoothstep(.22,.10,abs(fract((e.x+e.y)*.5+.2)-.5)); o=vec4(tone(col.rgb*col.a),al*(.10+.09*sheen+.32*smoothstep(.72,1.,d))); return; }
  vec3 k=ball-wp; float near=max(dot(vn,normalize(k))+.2,0.)*lit/(dot(k,k)+.12);
  float frame=smoothstep(.85-w,.85+w,d), rib=smoothstep(.10+w,.02,abs(fract(e.y*2.5+.5)-.5))*.16, side=abs(fn.z)>.5?1.:.55;
  vec3 paper=col.rgb*col.a*(.42+.8*exp(-rr*1.2))*(1.-rib)+vec3(1.,.72,.36)*exp(-rr*5.)*.4*col.a; vec3 c=mix(paper*side,vec3(.030,.018,.012)+col.rgb*.05,frame)+(col.rgb*.5+.04)*vec3(.95,1.,.34)*near;
  o=vec4(mix(tone(c),haze,1.-exp(-length(wp-eye)/320.)),al); }`;
const LAYER = [[1, .47, .11], [.95, .15, .13], [.27, .25, .95]], BRASS = [1, .62, .25], LIME = [.75, 1, .36];

export function painter(gl) {
  const {program, buffer, attr} = tools(gl), prog = program(VS(COMMON), FS(COMMON)), vao = gl.createVertexArray(); gl.bindVertexArray(vao); const V = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = n[a] = s; p[(a + 1) % 3] = x; p[(a + 2) % 3] = y; V.push(...p, ...n); }
  buffer(new Float32Array(V)); attr(0, 3, 24, 0); attr(1, 3, 24, 12); const N = 700, I = new Float32Array(N * 12), ib = buffer(I, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) attr(3 + i, 4, 48, i * 16, 1); gl.bindVertexArray(null);
  let n = 0, solid = 0, back = 0, flash = 0, grow = 0, born = null; const rings = [], sparks = [], sky = [];
  const put = (u, v, s, kind, a, b, c, al, col, k) => { if (n < N) I.set([u, v, s, kind, a, b, c, al, col[0], col[1], col[2], k], n++ * 12); };
  const hoop = (u, v, s, w, h, t, al, col, k) => { put(u, v + h / 2, s, 1, w + t, t, t, al, col, k); put(u, v - h / 2, s, 1, w + t, t, t, al, col, k); put(u - w / 2, v, s, 1, t, h - t, t, al, col, k); put(u + w / 2, v, s, 1, t, h - t, t, al, col, k); };
  return {
    sparks, sky,
    // take what happened and turn it into rings, sparks and lanterns
    hear(e) {
      if (e.k === 'wall') rings.push({...e, t: 0}); else if (e.k === 'pad') flash = 1;
      else if (e.k === 'box') { const c = e.gold ? LIME : LAYER[e.l], far = 60 + Math.random() * 110; for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), k = 1 + Math.random() * 1.6; sparks.push({p: [...e.p], v: [Math.cos(a) * r * k, Math.sin(a) * r * k + .6, z * k - .8], t: 0, c}); }
        sky.push({a: [...e.p], b: [(Math.random() - .5) * .62 * far, (.33 + Math.random() * .25) * far, far], p: [...e.p], t: 0, c, w: Math.random() * 7}); if (sky.length > 44) sky.shift(); }
      if (rings.length > 12) rings.shift(); if (sparks.length > 90) sparks.splice(0, 9); },
    ready(g, dt, T, calm) {
      n = 0; flash *= Math.exp(-dt * 7); if (born !== g.boxes) { born = g.boxes; grow = 0; } grow = Math.min(1, grow + dt * 1.4);
      for (const r of rings) r.t += dt; while (rings.length && rings[0].t > .55) rings.shift(); for (const s of sparks) { s.t += dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; s.v[1] -= dt * 1.2; } while (sparks.length && sparks[0].t > .8) sparks.shift();
      for (const b of g.boxes) { const k = calm ? 1 : clamp(grow * 1.9 - (b.p[1] + 2.1) * .2, 0, 1), z = BOX * .93 * k * (2 - k), wob = calm ? 0 : Math.sin(T * 6 + b.p[0] * 9 + b.p[1] * 5) * .05; if (k > .01) put(...b.p, 0, z, z, z, 1, b.gold ? LIME : LAYER[b.l], b.gold ? 1.5 + .4 * Math.sin(T * 4) : 1.15 + wob); }
      for (const l of sky) { l.t += dt; const k = clamp(l.t / 11, 0, 1), up = k * (2 - k), out = k * k, z = mix(.42, 1.5, out), bob = calm ? 0 : Math.sin(T * .5 + l.w); l.p = [mix(l.a[0], l.b[0], out) + bob * .3 * k, mix(l.a[1], l.b[1], .55 * up * k + .45 * out) + Math.sin(k * Math.PI) * 1.6 + bob * .4 * k, mix(l.a[2], l.b[2], out)]; put(...l.p, 0, z, z * 1.15, z, 1, l.c, 1.5); }
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(u * W / 2, v * H / 2, L / 2, 1, .02, .02, L, 1, BRASS, .42);
      hoop(0, 0, 0, W, H, .034, 1, BRASS, .95); for (let i = 1; i < 4; i++) hoop(0, 0, L * i / 3, W, H, .02, 1, BRASS, .42); solid = n;
      for (const r of rings) { const k = r.t / .55, z = .25 + k * 1.1, s = [z, z, z], p = [...r.p]; s[r.axis] = .004; p[r.axis] = r.axis === 2 ? L - .01 : r.s * (r.axis ? H : W) / 2; put(...p, 2, ...s, (1 - k) * .8, LIME, 1); }
      for (const b of g.balls) if ((g.state === 'play' || g.state === 'pause') && b.p[2] > 0) { hoop(0, 0, b.p[2], W, H, .016, .42, LIME, .8); if (b.v[2] < 0) { const k = 1 - b.p[2] / L, z = .16 + (1 - k) * .5, mu = (W - z) / 2, mv = (H - z) / 2; hoop(clamp(b.p[0], -mu, mu), clamp(b.p[1], -mv, mv), 0, z, z, .014, .15 + .6 * k, LIME, 1); } }   // where it is, and where it will cross
      back = n; if (g.state !== 'title') { const q = g.pad, z = q.half * 2; put(q.u, q.v, 0, 3, z, z, .03, 1, [.75, .95, .92], 1.2 + flash * 2); hoop(q.u, q.v, 0, z, z, .035, 1, [.85, 1, .92], .8 + flash * 1.6); }
      gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.subarray(0, n * 12)); },
    draw(part, use, {ball, lit, water, haze}, mirror = 0) {        // 0: boxes and rails, 1: rings, 2: the pane in front
      const [a, b] = [[0, solid], [solid, back], [back, n]][part]; if (b <= a) return; const u = use(prog); gl.uniform3fv(u.ball, ball); gl.uniform1f(u.lit, lit); gl.uniform3fv(u.haze, haze); gl.uniform1f(u.water, water); gl.uniform1f(u.mirror, mirror);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, a * 48 + i * 16); gl.enable(gl.DEPTH_TEST); gl.depthMask(!part); if (part) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, b - a); gl.depthMask(true); }
  };
}

// ---- sky and water ------------------------------------------------------------------------------------------------
const SKY = `uniform vec3 lo, mid, hi; uniform float star; const vec3 MOON=vec3(.8994,.1530,.4096);
vec3 heaven(float s){ float t=clamp(s*1.5,0.,1.); return t<.45?mix(lo,mid,smoothstep(0.,.45,t)):mix(mid,hi,(t-.45)/.55); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
`;
const SKV = c => c + `out vec3 dir; void main(){ vec2 c=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); dir=ray(c); gl_Position=vec4(c,.99999,1.); }`;
const SKF = c => c + SKY + `
in vec3 dir; out vec4 o; uniform float px;
void main(){ vec3 d=normalize(dir); float below=step(d.z,0.); d.z=abs(d.z); if(below>.5) d.y+=sin(d.z*90.+T*1.3)*.0015*(1.+d.z*20.); float az=atan(d.y,d.x); vec3 c=heaven(d.z);
  vec2 s=vec2(az*26.,asin(clamp(d.z,-1.,1.))*26.), i=floor(s), f=fract(s); float h=hash(i);
  if(h>.45){ vec2 q=vec2(hash(i+7.),hash(i+13.))*.7+.15; float b=pow(hash(i+3.),3.); vec2 g=(f-q)/26.; g.x*=max(cos(s.y/26.),.2); float r=length(g)/px; c+=vec3(1.,.95,.86)*smoothstep(1.3+b,.2,r)*(.25+b)*star*smoothstep(.05,.45,d.z)*(.8+.2*sin(T*(1.+h*2.)+h*90.)); }
  vec2 flat2=d.yz/max(d.x,.05)-MOON.yz/MOON.x; float m=length(flat2); c+=vec3(1.,.86,.66)*(.16*exp(-m*8.)+.10*exp(-m*28.))*(1.-.5*below); if(below<.5) c=mix(c,vec3(1.,.95,.84)*(1.-.10*smoothstep(.012,.0,length(flat2-vec2(.010,.008)))-.08*smoothstep(.009,.0,length(flat2+vec2(.012,.004)))),smoothstep(.034+px,.034-px,m));
  // one headland and one low island, with a few windows lit
  float land=.046*exp(-pow((az-.27)/.13,2.))+.016*exp(-pow((az-.13)/.05,2.))+.014*exp(-pow((az+.20)/.07,2.))-.003+.0012*sin(az*140.)+.0008*sin(az*333.);
  c=mix(c,mix(lo*.42,vec3(.05,.06,.11),.55),smoothstep(-px,px,land-d.z));
  vec2 lamps[8]=vec2[8](vec2(.262,.017),vec2(.292,.026),vec2(.318,.012),vec2(.231,.010),vec2(.142,.007),vec2(.176,.006),vec2(-.196,.006),vec2(-.222,.004));
  for(int k=0;k<8;k++){ float r=length(vec2(az,d.z)-lamps[k])/px; c+=vec3(1.,.66,.30)*(smoothstep(1.9,.4,r)*.9+.10*exp(-r*.35)); }
  o=vec4(c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.,1.); }`;
const SEV = c => c + `out vec3 wp; uniform float water; void main(){ int k=gl_VertexID; vec2 c=vec2(k==1||k==2||k==4?1.:0., k==2||k==4||k==5?1.:0.); wp=vec3(mix(-20.,1400.,c.x), mix(-900.,900.,c.y), water); gl_Position=view(wp); }`;
const SEF = c => c + SKY + `
in vec3 wp; out vec4 o; uniform vec3 ball; uniform float lit;
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float wave(vec2 p){ return noise(p*vec2(.9,.5)+T*.2)*.55+noise(p*vec2(2.3,1.2)-T*.3)*.3+noise(p*vec2(5.1,3.3)+T*.45)*.15; }
void main(){ vec3 E=wp-eye; float d=length(E); vec3 v=E/d; float e=.04+d*.004, amp=.10/(1.+d*.03), h=wave(wp.xy); vec3 n=normalize(vec3(-(wave(wp.xy+vec2(e,0))-h)/e*amp,-(wave(wp.xy+vec2(0,e))-h)/e*amp,1.)), r=reflect(v,n); r.z=abs(r.z);
  float fr=.05+.95*pow(1.-max(dot(-v,n),0.),5.); vec3 c=mix(lo*.10+hi*.14,heaven(r.z),fr);
  c+=vec3(1.,.84,.6)*pow(max(dot(r,MOON),0.),240.)*.55; vec3 k=ball-wp; c+=vec3(.75,1.,.36)*lit*(.05/(dot(k,k)+.5)+pow(max(dot(normalize(k),r),0.),60.)*.10);
  o=vec4(c,mix(.72,.25,smoothstep(14.,500.,d))); }`;                                              // the mirrored court, sky and lanterns show through
const SPV = c => c + `
layout(location=0) in vec4 p; layout(location=1) in vec4 q; layout(location=2) in vec4 c; out vec2 v; out vec4 k;   // p: place and radius
void main(){ v=q.xy; k=c; gl_Position=view(p.xyz+(rt*q.x+upv*q.y)*p.w); }`;
const SPF = `#version 300 es
precision highp float; in vec2 v; in vec4 k; out vec4 o; void main(){ float r=dot(v,v); if(r>1.) discard; o=vec4(k.rgb*(pow(1.-r,2.)*.75/(1.+r*9.)+smoothstep(k.a,k.a*.35,r)),0.); }`;
const KEY = [
  {t: 0,  lo: [.98, .72, .47], mid: [.80, .74, .70], hi: [.42, .55, .74], star: 0},
  {t: .5, lo: [.80, .50, .45], mid: [.44, .39, .56], hi: [.16, .21, .44], star: .2},
  {t: 1,  lo: [.10, .12, .24], mid: [.045, .06, .15], hi: [.012, .018, .055], star: .8}];
const hourAt = t => { const i = t < .5 ? 0 : 1, a = KEY[i], b = KEY[i + 1], k = (t - a.t) * 2, o = {}; for (const n in a) o[n] = Array.isArray(a[n]) ? mix3(a[n], b[n], k) : mix(a[n], b[n], k); return o; };
export {SKV, SKF, SEV, SEF, SPV, SPF, hourAt, LIME};
