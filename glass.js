// Glass for Double Wide: every pane bends what is really behind it, worked out separately for each eye. Optional; any three.js scene works without it.
//   const kit = new Glass(scene, {low: '#0b2a33', high: '#f2b36b'});
//   const pane = new THREE.Mesh(kit.box(1, .4, .2), kit.glass('#7fe0c8'));
//   kit.update(dt) once a frame.
// Panes are drawn far to near, and the picture so far is copied before each depth, so glass seen through glass is right.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const LIGHT = /* glsl */`
uniform vec3 low, mid, high, sun; uniform float lamp, sunSize;
// a smooth sky with a low sun straight ahead, so the light comes through the glass towards you
vec3 sky(vec3 d){ float h=smoothstep(-.62,.62,d.y); vec3 c=h<.5?mix(low,mid,smoothstep(0.,1.,h*2.)):mix(mid,high,smoothstep(0.,1.,h*2.-1.)); float a=max(0.,-d.z); return c+sun*(.30*pow(a,12./sunSize)+.45*pow(a,55./sunSize)+.5*pow(a,420./sunSize)); }
float pane(vec2 p, vec2 s, float e){ vec2 q=smoothstep(s+e,s-e,abs(p)); return q.x*q.y; }
// a tall window with a bar across it, a long lamp overhead and a low strip behind: the light glass needs to look like glass
vec3 room(vec3 d){
  vec3 c=sky(d); float k=0.;
  if(d.x<-.05){ vec2 p=d.zy/-d.x-vec2(-.35,.45); k+=pane(p,vec2(.50,.72),.05)*smoothstep(.02,.05,abs(p.x))*smoothstep(.02,.05,abs(p.y-.12))*1.5; }
  if(d.y>.05){ vec2 p=d.xz/d.y-vec2(.35,-.2); k+=pane(p,vec2(1.3,.22),.09)*1.7; }
  if(d.x>.05){ vec2 p=d.zy/d.x-vec2(.2,.1); k+=pane(p,vec2(.12,.9),.05)*.8; }
  if(d.z>.05){ vec2 p=d.xy/d.z-vec2(-.42,.50); k+=pane(p,vec2(.34,.46),.035)*smoothstep(.012,.03,abs(p.x))*smoothstep(.012,.03,abs(p.y-.06))*1.1; }   // the window behind you, with its cross
  return c+vec3(1.,.97,.90)*k*lamp;
}`;

const VERT = /* glsl */`
varying vec3 vp, vn, wn, wp;
void main(){ vec4 w=modelMatrix*vec4(position,1.); wp=w.xyz; vec4 v=viewMatrix*w; vp=v.xyz; vn=normalMatrix*normal; wn=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*v; }`;

const FRAG = /* glsl */`
varying vec3 vp, vn, wn, wp; uniform sampler2D grab; uniform vec4 port; uniform vec2 full; uniform mat4 projectionMatrix;
uniform vec3 color; uniform float tint, thick, spread, frost, glow, rim;
${LIGHT}
vec3 behind(vec2 u){ u=clamp(u,.003,.997)*port.zw/full; return pow(texture2D(grab,u).rgb,vec3(2.2)); }
vec3 seen(vec2 u, vec2 o){ return vec3(behind(u+o*(1.-spread)).r, behind(u+o).g, behind(u+o*(1.+spread)).b); }
void main(){
  vec3 n=normalize(vn), v=normalize(vp); if(!gl_FrontFacing) n=-n; float nv=clamp(-dot(n,v),0.,1.);
  vec2 u=(gl_FragCoord.xy-port.xy)/port.zw; vec3 r=refract(v,n,.68); vec2 o=(r.xy/max(.2,-r.z)-v.xy/max(.2,-v.z))*thick*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.5/max(.1,-vp.z);
  vec3 c=vec3(0.); if(frost>0.){ float a=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)*6.283; for(int i=0;i<8;i++){ float t=a+float(i)*2.4; c+=seen(u,o+vec2(cos(t),sin(t)*port.z/port.w)*frost*sqrt((float(i)+.5)/8.)); } c/=8.; } else c=seen(u,o);
  float edge=pow(1.-nv,2.2), a1=clamp(tint+edge*.5,0.,1.); vec3 own=mix(color,color*color,edge); c=mix(c,mix(c*own,own*(dot(c,vec3(.30,.50,.20))*2.3+.10),.78),a1);   // stained glass keeps its own colour, even over its opposite
  vec3 N=normalize(wn); if(!gl_FrontFacing) N=-N; vec3 V=normalize(wp-cameraPosition), R=reflect(V,N); float f=.05+.95*pow(1.-nv,5.);
  vec3 lights=max(vec3(0.),room(R)-sky(R)); c=mix(c,room(R),f*.85)+lights*(.16+.5*edge); c+=color*(tint*(.05+.09*max(0.,N.y))+edge*rim+glow);
  gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;

const none = () => {};
export class Glass {
  /** @param o {low, mid, high: sky colours from below to above, sun: a glow straight ahead, sunSize about .3 to 3, lamp: brightness of the window light, dust: how many soft lights hang in the distance} */
  constructor(scene, {low = '#0a1f29', mid = '#2c5a66', high = '#c9e4dc', sun = '#000000', sunSize = 1, lamp = 1, dust = 0, dustColor = '#ffd9a0', dustBox = [30, 24, 40, 14]} = {}) {
    const c = v => ({value: new THREE.Color(v)}); this.scene = scene; this.grabs = 0; this.shards = []; this._mats = new Map(); this._boxes = new Map(); this._v = new THREE.Vector4(); this._p = new THREE.Vector3(); this._at = new THREE.Vector2();
    this.u = {low: c(low), mid: c(mid), high: c(high), sun: c(sun), sunSize: {value: sunSize}, lamp: {value: lamp}, grab: {value: null}, port: {value: new THREE.Vector4()}, full: {value: new THREE.Vector2(1, 1)}};
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({uniforms: this.u, side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 d; ${LIGHT} void main(){ vec3 c=sky(normalize(d)); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(pow(c,vec3(1./2.2))+(n-.5)/255.,1.); }`})); dome.frustumCulled = false; dome.renderOrder = -1e6; scene.add(dome); this.dome = dome;
    const key = new THREE.DirectionalLight('#fff3df', 2.4 * lamp); key.position.set(-4, 7, 5); scene.add(key, new THREE.HemisphereLight(high, low, 1.6)); this.key = key;   // for ordinary solid materials
    for (let i = 0; i < dust; i++) { const s = this.glow(dustColor, .5 + Math.random() * 1.4, .10 + Math.random() * .25, true); s.position.set((Math.random() - .5) * dustBox[0], (Math.random() - .5) * dustBox[1], -dustBox[3] - Math.random() * dustBox[2]); scene.add(s); }
    scene.onBeforeRender = (r, _, cam) => this._sort(r, cam);
  }
  /** tint 0 clear to 1 stained. thick: how strongly it bends. frost: 0 clear, .03 bathroom window. glow: lit from inside. Same options give the same material. */
  glass(color = '#a8dcf0', {tint = .55, thick = .35, spread = .10, frost = 0, glow = 0, rim = .18, side = THREE.FrontSide} = {}) {
    const key = [color, tint, thick, spread, frost, glow, rim, side].join(); let m = this._mats.get(key); if (m) return m; const v = value => ({value});
    m = new THREE.ShaderMaterial({uniforms: {...this.u, color: v(new THREE.Color(color)), tint: v(tint), thick: v(thick), spread: v(spread), frost: v(frost), glow: v(glow), rim: v(rim)}, vertexShader: VERT, fragmentShader: FRAG, side, transparent: true, blending: THREE.NoBlending, depthWrite: true, toneMapped: false}); m.isPane = true; m.tone = color; this._mats.set(key, m); return m;
  }
  /** A box with rounded edges, which is where glass shows itself. */
  box(w, h, d, round = Math.min(w, h, d) * .18, smooth = 4) { const k = [w, h, d, round, smooth].join(); let g = this._boxes.get(k); if (!g) this._boxes.set(k, g = new RoundedBoxGeometry(w, h, d, smooth, round)); return g; }
  /** Several shapes as one: [[geometry, x, y, z], ...]. One shape is one draw, and glass inside glass looks wrong. */
  join(parts) { const pos = [], nor = []; for (const [g0, x = 0, y = 0, z = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o; }
  /** A lump of cut glass, different for every seed. */
  rock(size = 1, seed = 1, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = Math.sin(v.x * 2.1 + seed * 7.3) * .16 + Math.sin(v.y * 2.7 + seed * 3.1) * .15 + Math.sin(v.z * 2.3 + seed * 5.7) * .16; v.multiplyScalar(size * (1 + k)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
  /** A soft light. */
  glow(color, size = 1, strength = 1, disc = false) { const k = disc ? '_disc' : '_soft', t = Glass[k] ??= spot(disc), s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, color, opacity: strength, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false})); s.scale.setScalar(size); return s; }
  /** The edges of a room in thin glowing rods, open at the front, with a hoop every so often so its depth reads. Centre of the opening is at 0, 0, 0; it runs away from you. */
  court(w, h, d, color = '#ffffff', {hoops = 4, thin = .022, strength = .5} = {}) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({color, transparent: true, opacity: strength, toneMapped: false}), rod = (x, y, z, a, b, c) => { const r = new THREE.Mesh(this._rod ??= new THREE.BoxGeometry(1, 1, 1), m); r.position.set(x, y, z); r.scale.set(a, b, c); g.add(r); };
    for (const x of [-1, 1]) for (const y of [-1, 1]) rod(x * w / 2, y * h / 2, -d / 2, thin, thin, d); for (let i = 0; i <= hoops; i++) { const z = -d * i / hoops, t = i % hoops ? thin * .7 : thin * 1.5; for (const y of [-1, 1]) rod(0, y * h / 2, z, w + t, t, t); for (const x of [-1, 1]) rod(x * w / 2, 0, z, t, h + t, t); } return g;
  }
  /** Break something: glass splinters fly from a point and fall. */
  shatter(at, color, {n = 12, speed = 2.6, size = .12, fall = 5, life = 1.1, along = null} = {}) {
    for (let i = 0; i < n; i++) { let s = this.shards.find(q => !q.alive); if (!s) { if (this.shards.length >= 72) s = this.shards.reduce((a, b) => a.t > b.t ? a : b); else { s = {m: new THREE.Mesh(splinters[this.shards.length % splinters.length]), v: new THREE.Vector3(), w: new THREE.Vector3()}; this.shards.push(s); this.scene.add(s.m); } }
      const r = () => Math.random() * 2 - 1; s.alive = true; s.t = 0; s.life = life * (.6 + Math.random() * .6); s.fall = fall; s.size = size * (.5 + Math.random()); s.m.visible = true; s.m.material = this.glass(color, {tint: .6, thick: .1, glow: .12, side: THREE.DoubleSide}); s.m.position.copy(at); s.v.set(r(), r(), r()).normalize().multiplyScalar(speed * (.35 + Math.random())); if (along) s.v.addScaledVector(along, .6); s.w.set(r(), r(), r()).multiplyScalar(9); s.m.rotation.set(r() * 3, r() * 3, r() * 3); s.m.scale.setScalar(s.size); }
  }
  update(dt) { for (const s of this.shards) { if (!s.alive) continue; s.t += dt; if (s.t > s.life) { s.alive = s.m.visible = false; continue; } s.v.y -= s.fall * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.scale.setScalar(s.size * Math.min(1, 3 * (1 - s.t / s.life))); } }
  clear() { for (const s of this.shards) s.alive = s.m.visible = false; }

  // put see-through things in order, far to near, and decide which of them need a fresh copy of the picture behind
  _sort(r, cam) {
    const list = [], w = cam.matrixWorldInverse; this.scene.traverseVisible(o => { const m = o.material; if (!m || o === this.dome) return; if (m.isPane || (m.transparent && (o.isSprite || o.isMesh))) { this._p.setFromMatrixPosition(o.matrixWorld).applyMatrix4(w); list.push([o, -this._p.z + (o.userData.behind || 0), m.isPane]); } });
    list.sort((a, b) => b[1] - a[1]); r.getCurrentViewport(this._v); this.u.port.value.copy(this._v); const panes = list.filter(q => q[2]).map(q => q[1]), copies = gap => { let last = Infinity, n = 0; for (const z of panes) if (last - z > gap) { last = z; n++; } return n; };
    let gap = Math.max(.02, (panes.at(-1) || 1) * .03); while (copies(gap) > 9) gap *= 1.4;   // at most nine copies an eye
    const real = r.getRenderTarget() === null; let last = Infinity; this.grabs = 0; list.forEach(([o, z, isPane], i) => { o.renderOrder = i + 1; if (!isPane) return; const take = real && last - z > gap; o.onBeforeRender = take ? this._grab : none; if (take) { last = z; this.grabs++; } });
  }
  _grab = (r, _s, _c, _g, material) => {
    const p = this.u.port.value, f = this.u.full.value, W = Math.ceil(p.z / 128) * 128, H = Math.ceil(p.w / 128) * 128; if (!this.tex || f.x !== W || f.y !== H) { this.tex?.dispose(); this.tex = new THREE.FramebufferTexture(W, H); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; f.set(W, H); this.u.grab.value = this.tex; }
    r.copyFramebufferToTexture(this.tex, this._at.set(p.x, p.y)); material.uniformsNeedUpdate = true;
  };
}
function spot(disc) { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'), g = k.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of disc ? [[0, .7], [.7, .8], [.86, .9], [.95, .3], [1, 0]] : [[0, 1], [.12, .75], [.3, .28], [.6, .06], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${b})`); k.fillStyle = g; k.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const splinters = [0, 1, 2, 3].map(i => { const a = [[0, 1], [.8, -.5], [-.6, -.7], [.3, -1]].map(([x, y]) => [x * (.7 + .2 * i), y * (1.2 - .15 * i)]), s = new THREE.Shape(a.slice(0, 3).map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, {depth: .12, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1}).center(); });
