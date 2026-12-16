/* The walk between encounters: generated country in 3D, printed in ink on paper every frame.
   Each leg starts by walking through one of your arches, crosses the land of that stretch of the state
   (planted forest, Sandhills, river valleys, pivots and fields, towns), and ends at a fork. At the fork you
   can see where each road goes: a lit window, smoke, a figure by a fence, an arch, a courthouse dome, a gate
   chained shut, the bridge. Pick one and the walk carries you down it.
   Your cloud drawings hang in the sky; your birds and creatures stand in the land.
   Uses Three.js r128 (loaded by the page). Exposes window.HWALK. */
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise2(seed) {   // smooth value noise for hills
  const R = rng(seed), g = new Float32Array(256 * 256); for (let i = 0; i < g.length; i++) g[i] = R();
  const at = (x, y) => g[(y & 255) * 256 + (x & 255)], sm = t => t * t * (3 - 2 * t);
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy; };
}
/* inks per hour of the day: five layers, darkest last; the spot ink prints lit windows and lamps */
const INKS = {
  dawn: { inks: ['#f2b48a', '#d9775f', '#7a5a7e', '#2e2f4e', '#16131c'], paper: ['#f3e6d6', '#cdb497'], spot: '#f2c35a', sky: [.75, .9, .98] },
  day: { inks: ['#c9d8c0', '#8fb4c9', '#3a6aa8', '#2e2f4e', '#16131c'], paper: ['#f0e8d6', '#c6b797'], spot: '#e9b53a', sky: [.62, .82, .97] },
  gold: { inks: ['#efc66a', '#d9874a', '#9c4a33', '#3b2a3e', '#16131c'], paper: ['#f2e3c4', '#c9a877'], spot: '#f7d36a', sky: [.7, .86, .97] },
  night: { inks: ['#1f2d4e', '#2a4a6e', '#2c6f7c', '#7fb3c4', '#efe4c8'], paper: ['#141a2e', '#0a0d18'], spot: '#f2c35a', sky: [.1, .22, .45], dark: true } };
function paperCanvas(w, h, [base, dark], seed) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), R = rng(seed);
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const px = R() * w, py = R() * h, r = 30 + R() * 140, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, dark + '22'); g.addColorStop(1, dark + '00'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  x.lineCap = 'round'; for (let i = 0; i < w * h / 160; i++) { const px = R() * w, py = R() * h, a = R() * TAU, l = 2 + R() * R() * 10; x.strokeStyle = (R() < .6 ? dark : '#ffffff') + '33'; x.lineWidth = .6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return c;
}
function toothCanvas() { const s = document.createElement('canvas'); s.width = s.height = 80; const x = s.getContext('2d'), d = x.createImageData(80, 80), R = rng(31); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = R() * 255; } x.putImageData(d, 0, 0); return s; }
const FRAG = `precision highp float;uniform sampler2D tScene,tPaper,tTooth;uniform vec2 res;uniform vec3 inks[5];uniform float th[5];uniform vec2 offs[5];uniform float angles[5];uniform float soft,cell,invert,tooth,fade;uniform vec3 spotCol;varying vec2 vUv;
  float dotScreen(vec2 px,float ang,float cov){float s=sin(ang),c=cos(ang);vec2 p=vec2(c*px.x-s*px.y,s*px.x+c*px.y)/cell;vec2 f=fract(p)-.5;float thr=min(1.,3.14159*dot(f,f));return smoothstep(thr-.06,thr+.06,cov);}
  void main(){vec2 px=vUv*res;vec3 paper=texture2D(tPaper,vUv).rgb;vec3 col=paper;float tv=texture2D(tTooth,px/160.).a;
    for(int k=0;k<5;k++){vec2 uv=vUv+offs[k]/res;float l=dot(texture2D(tScene,uv).rgb,vec3(.3,.55,.15));float t=invert>.5?l:1.-l;float cov=clamp((t-th[k])/soft+.5,0.,1.);
      float a=dotScreen(px+offs[k],angles[k],cov);a*=1.-smoothstep(.62,.8,tv)*tooth;col=mix(col,inks[k],a*.95);}
    vec3 c3=texture2D(tScene,vUv+offs[2]/res).rgb;float sp=clamp((c3.r+c3.g)*.5-c3.b*1.1,0.,1.)*1.6;float sa=dotScreen(px,.6,sp);col=mix(col,spotCol,clamp(sa,0.,1.)*(1.-smoothstep(.62,.8,tv)*tooth));
    col=mix(col,col*(.78+.44*dot(paper,vec3(.333))),.3);gl_FragColor=vec4(mix(col,paper,fade),1.);}`;

/* ---------- small geometry kit ---------- */
let THREE;
function merge(list) { const pos = [], nor = []; for (const g of list) { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o; }
const at = (g, x, y, z, sx = 1, sy = 1, sz = 1) => { g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const pine = () => merge([at(new THREE.CylinderGeometry(.03, .045, .22, 5), 0, .11, 0), ...[0, 1, 2, 3].map(i => at(new THREE.ConeGeometry(.3 * (1 - i * .19), .36, 7), 0, .3 + i * .19, 0))]);
const cedar = () => merge([at(new THREE.SphereGeometry(.36, 8, 6), 0, .32, 0, 1, 1.1, 1), at(new THREE.ConeGeometry(.36, .8, 8), 0, .62, 0)]);
const cotton = () => merge([at(new THREE.CylinderGeometry(.05, .08, .5, 5), 0, .25, 0), at(new THREE.SphereGeometry(.42, 8, 6), 0, .78, 0, 1.15, .8, 1.15), at(new THREE.SphereGeometry(.3, 7, 5), .28, .62, .1)]);
const fencePost = () => at(new THREE.BoxGeometry(.12, 1.3, .12), 0, .65, 0);
function house(mat, roofMat) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 5), mat); b.position.y = 2; g.add(b);
  const r = new THREE.Mesh(new THREE.ConeGeometry(4.7, 2.6, 4), roofMat); r.position.y = 5.3; r.rotation.y = Math.PI / 4; r.scale.set(1, 1, .8); g.add(r);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(.7, 2, .7), mat); ch.position.set(1.6, 5.6, .5); g.add(ch); return g; }
function strip(points, w, y = .03) {   // a flat ribbon along a path
  const pos = [], idx = [];
  points.forEach((p, i) => { const q = points[Math.min(points.length - 1, i + 1)], o = points[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    pos.push(p[0] + nx, (p[2] || 0) + y, p[1] + nz, p[0] - nx, (p[2] || 0) + y, p[1] - nz); if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

/* ---------- a leg of the walk ---------- */
const L = 70, BR = 55;   // the road to the fork, then each branch
async function mount(cv, opt, onPick) {
  THREE = root.THREE; if (!THREE) throw new Error('no three');
  const R = rng(opt.seed), H = noise2(opt.seed + 7), biome = opt.biome, P = INKS[opt.light] || INKS.day, night = !!P.dark;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'low-power' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .1, 600);
  const tex = {}, loadTex = src => tex[src] || (tex[src] = new Promise(res => { const im = new Image(); im.onload = () => {
    /* your drawings are ink on white paper: the paper becomes clear, the ink stays */
    let t; if (src.startsWith('sketches/')) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const a = 255 - (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11); q[i] = q[i + 1] = q[i + 2] = 20; q[i + 3] = a < 18 ? 0 : Math.min(255, a * 1.3); } x.putImageData(d, 0, 0); t = new THREE.CanvasTexture(c); }
    else { t = new THREE.Texture(im); t.needsUpdate = true; }
    res(t); }; im.onerror = () => res(null); im.src = src; }));
  const n = opt.forks.length, bx = j => (j - (n - 1) / 2) * (n === 3 ? 34 : 40);
  const roadX = z => 0;   // the road runs straight east to the fork
  const amp = { forest: 1.2, dunes: 7, river: 1.6, fields: .9, town: .6 }[biome] ?? 2;
  const flat = (x, z) => { let d = Math.abs(x - roadX(z)); if (z < -L + 4) for (let j = 0; j < n; j++) { const t = clamp((-L - z) / BR, 0, 1); d = Math.min(d, Math.abs(x - bx(j) * t)); } return clamp((d - 3) / 14, 0, 1); };
  const hgt = (x, z) => (H(x * .035 + 40, z * .035 + 40) * amp + H(x * .1, z * .1) * amp * .25) * flat(x, z) + (biome === 'river' && x > 18 && x < 40 ? -1.2 : 0);
  const mat = (c, two) => new THREE.MeshLambertMaterial({ color: c, side: two ? THREE.DoubleSide : THREE.FrontSide }), lane = mat(0xcfcfcf, true), dark = mat(0x2a2a2a), darker = mat(0x1c1c1c), mid = mat(0x6a6a6a), light = mat(0xd8d8d8);
  /* ground */
  const gw = 260, gd = 340, gseg = 90, gg = new THREE.PlaneGeometry(gw, gd, gseg, gseg); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -gd / 2 + 40);
  const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, hgt(gp.getX(i), gp.getZ(i))); gg.computeVertexNormals();
  scene.add(new THREE.Mesh(gg, mat(biome === 'fields' ? 0x9a9a9a : biome === 'dunes' ? 0xb0b0b0 : 0x8a8a8a)));
  /* the road, then the branches */
  const road = []; for (let z = 40; z >= -L; z -= 4) road.push([0, z, hgt(0, z)]);
  scene.add(new THREE.Mesh(strip(road, 4.2), lane));
  const branches = opt.forks.map((f, j) => { const pts = []; for (let k = 0; k <= 14; k++) { const t = k / 14, x = bx(j) * t, z = -L - BR * t; pts.push([x, z, hgt(x, z)]); } scene.add(new THREE.Mesh(strip(pts, 3.4), lane)); return pts; });
  if (biome === 'river') { const w = []; for (let z = 40; z >= -260; z -= 6) w.push([29 + Math.sin(z * .03) * 5, z, -.6]); scene.add(new THREE.Mesh(strip(w, 20, 0), mat(0xf6f6f6, true))); }
  /* things in the land */
  const inst = (geo, m, list) => { const im = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    list.forEach(([x, z, h, w = h], i) => { q.setFromAxisAngle(up, R() * TAU); s.set(w, h, w); p.set(x, hgt(x, z) - .1, z); M.compose(p, q, s); im.setMatrixAt(i, M); }); scene.add(im); return im; };
  const clear = (x, z) => flat(x, z) > .55;
  const scatter = (k, f) => { const out = []; for (let i = 0; i < k * 4 && out.length < k; i++) { const x = (R() - .5) * gw * .9, z = 40 - R() * (gd - 20); if (clear(x, z)) { const v = f(x, z); if (v) out.push(v); } } return out; };
  if (biome === 'forest') {
    const rows = []; for (let side of [-1, 1]) for (let i = 0; i < 9; i++) for (let z = 36; z > -260; z -= 3.4) { const x = side * (8 + i * 3.4); if (clear(x, z) && R() > .08) rows.push([x + (R() - .5) * .3, z, 10 + R() * 3, 9]); }
    inst(pine(), dark, rows); inst(cedar(), darker, scatter(160, () => [0, 0, 3 + R() * 4]).map(([, , h], i) => { const x = (R() < .5 ? -1 : 1) * (40 + R() * 80), z = 30 - R() * 280; return [x, z, h, h * .75]; }));
  } else {
    inst(cedar(), darker, scatter(biome === 'dunes' ? 70 : 30, () => [0, 0, 2 + R() * 4]).map(([, , h]) => { const x = (R() - .5) * 220, z = 30 - R() * 290; return clear(x, z) ? [x, z, h, h * .75] : [999, 0, .01]; }));
  }
  if (biome === 'river' || biome === 'town' || biome === 'fields') inst(cotton(), dark, scatter(biome === 'river' ? 90 : 30, (x, z) => (biome !== 'river' || Math.abs(x - 29) < 22) ? [x, z, 7 + R() * 6] : null));
  // grass: tufts everywhere the road isn't, so the ground prints with texture
  const tuft = () => merge([0, 1, 2].map(k => at(new THREE.ConeGeometry(.12, 1, 3), (k - 1) * .12, .5, (k % 2) * .1, 1, 1 + k * .2, 1)));
  { const tf = []; for (let i = 0; i < (biome === 'town' ? 900 : 2600); i++) { const x = (R() - .5) * 200 * Math.pow(R(), .5) * 1.2, z = 36 - R() * 240; if (flat(x, z) > .2) tf.push([x, z, .5 + R() * .9, .7 + R() * .6]); } inst(tuft(), biome === 'dunes' ? mid : dark, tf); }
  // fence posts along the road
  const posts = []; for (let z = 36; z > -L; z -= 4.5) for (const s of [-1, 1]) if (R() > .15) posts.push([s * 4.4, z, 1, 1]);
  if (biome !== 'forest') inst(fencePost(), darker, posts);
  // a windmill or a pivot or an elevator, as landmarks
  const landmark = (x, z) => {
    const g = new THREE.Group(), y = hgt(x, z);
    if (biome === 'dunes' || (biome === 'river' && R() < .5)) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 12, 4), dark); l.position.set(a * .9, 6, b * .9); l.rotation.z = -a * .06; l.rotation.x = b * .06; g.add(l); }
      const wheel = new THREE.Group(); for (let k = 0; k < 14; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.8, .04), dark); v.position.y = 1.1; const a = new THREE.Group(); a.rotation.z = k / 14 * TAU; a.add(v); wheel.add(a); } wheel.position.set(0, 12.4, .8); g.add(wheel); g.userData.spin = wheel;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.2, 2.4), dark); tail.position.set(0, 12.4, -1.4); g.add(tail); }
    else if (biome === 'fields') { const arm = new THREE.Group(); for (let k = 0; k < 7; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 9), dark); t.position.set(0, 3, -4.5 - k * 9); arm.add(t); const w = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .3, 10), darker); w.rotation.z = Math.PI / 2; w.position.set(0, .9, -9 - k * 9); arm.add(w); const tw = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.4, 3), dark); tw.position.set(0, 2, -9 - k * 9); arm.add(tw); } g.add(arm); g.userData.pivot = arm; }
    else if (biome === 'town' || biome === 'forest') { for (let k = 0; k < (biome === 'town' ? 4 : 1); k++) { const e = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 22, 12), light); e.position.set(k * 4.8, 11, 0); g.add(e); } const hd = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 5), mid); hd.position.set(biome === 'town' ? 7 : 0, 25, 0); g.add(hd); }
    g.position.set(x, y, z); scene.add(g); return g; };
  const marks = [landmark(-30 - R() * 20, -20 - R() * 30), landmark(30 + R() * 30, -90 - R() * 60)];
  /* drawings in the world: clouds in the sky, birds and creatures in the land, an arch to walk through */
  const sprites = [], glows = [];
  const sprite = async (src, x, y, z, h, { fog = true, ground = true, opacity = 1 } = {}) => { const t = await loadTex(src); if (!t) return null; const a = t.image.width / t.image.height;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog, opacity, depthWrite: false })); s.scale.set(h * a, h, 1); s.center.set(.5, ground ? 0 : .5); s.position.set(x, ground ? hgt(x, z) + y : y, z); scene.add(s); sprites.push(s); return s; };
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,120,1)'); g.addColorStop(.3, 'rgba(255,210,90,.7)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glow = (x, y, z, s) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.scale.set(s, s, 1); g.position.set(x, y, z); scene.add(g); glows.push({ g, s, k: R() * 9 }); return g; };
  const clouds = ['cloud-long', 'cloud-tall', 'cloud-small', 'cloud-low'];
  for (let i = 0; i < 5; i++) sprite(`sketches/${clouds[i % 4]}.png`, (R() - .5) * 300, 50 + R() * 40, -120 - R() * 200, 26 + R() * 20, { fog: false, ground: false, opacity: night ? .35 : .8 });
  if (opt.arch) sprite(`objects/${opt.arch}.png`, 0, 0, 18, 9);
  for (const b of opt.creatures || []) { const x = (R() < .5 ? -1 : 1) * (10 + R() * 25), z = -10 - R() * 50; sprite(b, x, 0, z, 2 + R() * 2); }
  /* the destinations at the end of each branch */
  const dest = opt.forks.map((f, j) => {
    const x = bx(j), z = -L - BR - 8, y = hgt(x, z), g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    const k = f.kind, seen = f.seen || '';
    if (k === 'arch') sprite(`objects/${f.arch || 'arch-white'}.png`, x, 0, z, 12);
    else if (k === 'courthouse') { const b = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 10), light); b.position.y = 4; g.add(b); const d = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4, 12), light); d.position.y = 10; g.add(d); const dm = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8, 0, TAU, 0, Math.PI / 2), mid); dm.position.y = 12; g.add(dm); glow(x, y + 5, z + 5.2, 3); }
    else if (k === 'bridge') { for (let s = 0; s < 6; s++) { const span = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 14), dark); span.position.set(0, 4, -s * 14); g.add(span); for (const sx of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(.3, 6, .3), dark); tr.position.set(sx * 1.2, 6, -s * 14); g.add(tr); } } }
    else if (k === 'holdout') { for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 4, .5), darker); p.position.set(sx * 3, 2, 0); g.add(p); } for (let r = 0; r < 4; r++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(6, .2, .2), dark); bar.position.y = .8 + r * .8; g.add(bar); } }
    else if (k === 'road') { sprite(`sketches/${f.thing || 'traveler'}.png`, x, 0, z, 3.2); glow(x, y + 1.5, z + .5, 2); }
    else {   // a sitting: a house, and what you can see
      const h = house(light, dark); h.position.set(4, 0, -3); g.add(h);
      if (/window|porch/i.test(seen)) glow(x + 4, y + 2, z - .4, night ? 5 : 3.4);
      if (/smoke/i.test(seen)) for (let s = 0; s < 6; s++) { const sm = sprite(`sketches/${clouds[s % 4]}.png`, x + 5.6 + s * .6, 7.5 + s * 1.6, z - 2.5, 1.2 + s * .5, { ground: true, opacity: .7 - s * .09 }); }
      if (/figure|someone|walked/i.test(seen)) sprite(`sketches/${f.figure || 'traveler'}.png`, x - 3, 0, z + 2, 3.4);
      if (/truck/i.test(seen)) { const t = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 5), dark); t.position.set(-4, 1.3, 3); g.add(t); glow(x - 4, y + 1.2, z + 5.6, 2); }
      if (/working|field/i.test(seen)) sprite('sketches/bin-walker.png', x - 8, 0, z + 6, 3.4);
    }
    return { x, y, z, g };
  });
  /* light and air */
  const sky = P.sky; scene.background = new THREE.Color(sky[0] * .6 + .4 * (night ? .1 : .95), sky[1] * .6 + .4 * (night ? .12 : .95), sky[2] * .6 + .4 * (night ? .2 : .95));
  scene.fog = new THREE.Fog(scene.background.clone(), 20, night ? 150 : 240);
  scene.add(new THREE.AmbientLight(0xffffff, night ? .5 : .62)); const sun = new THREE.DirectionalLight(0xffffff, night ? .55 : .75); sun.position.set(-60, opt.light === 'gold' || opt.light === 'dawn' ? 18 : 60, -40); scene.add(sun);
  if (night) { const lamp = new THREE.PointLight(0xffe0a0, 1.4, 22, 1.6); scene.add(lamp); camera.userData.lamp = lamp; for (let i = 0; i < 40; i++) glow((R() - .5) * 400, 60 + R() * 80, -200 - R() * 100, .6 + R()); }
  /* the print pass */
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tooth = new THREE.CanvasTexture(toothCanvas()); tooth.wrapS = tooth.wrapT = THREE.RepeatWrapping;
  const post = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tPaper: { value: null }, tTooth: { value: tooth }, res: { value: new THREE.Vector2(1, 1) }, inks: { value: P.inks.map(c => new THREE.Color(c)) },
    th: { value: night ? [.06, .16, .3, .5, .74] : [.08, .3, .5, .68, .86] }, offs: { value: [0, 1, 2, 3, 4].map(i => new THREE.Vector2(i ? (R() - .5) * 3 : 0, i ? (R() - .5) * 3 : 0)) }, angles: { value: [.26, 1.31, 0, .79, .52] },
    soft: { value: .09 }, cell: { value: 4.5 }, invert: { value: night ? 1 : 0 }, tooth: { value: .35 }, fade: { value: 1 }, spotCol: { value: new THREE.Color(P.spot) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  let rt = null, paperT = null;
  function resize() { const r = cv.getBoundingClientRect(), dpr = Math.min(1.5, root.devicePixelRatio || 1); if (!r.width) return; renderer.setPixelRatio(dpr); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.fov = camera.aspect < .8 ? 70 : 58; camera.updateProjectionMatrix();
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h); post.uniforms.tScene.value = rt.texture; post.uniforms.res.value.set(w, h); post.uniforms.cell.value = 4.5 * dpr;
    if (paperT) paperT.dispose(); paperT = new THREE.CanvasTexture(paperCanvas(Math.min(1024, w), Math.min(1024, h), P.paper, opt.seed)); post.uniforms.tPaper.value = paperT; }
  const ro = new ResizeObserver(resize); ro.observe(cv); resize();
  /* the camera: walk to the fork, look, then go down the chosen branch */
  let phase = 'in', t0 = performance.now(), chosen = -1, yaw = 0, pitch = 0, drag = null, alive = true, fadeIn = 0;
  const WALK = RM ? 1 : 5200, GO = RM ? 1 : 2600;
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const camAt = (x, z, lookX, lookZ) => { const y = hgt(x, z) + 1.75; camera.position.set(x, y, z); return Math.atan2(-(lookX - x), -(lookZ - z)); };
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; });
  const onMove = e => { if (!drag) return; yaw = clamp(drag.yaw - (e.clientX - drag.x) * .005, -1.1, 1.1); pitch = clamp(drag.pitch - (e.clientY - drag.y) * .004, -.3, .4); }, onUp = () => { drag = null; };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  const pins = opt.pins || [];
  const v = new THREE.Vector3();
  let last = performance.now(), acc = 0;
  function tick(now) {
    if (!alive) return; requestAnimationFrame(tick);
    const dt = (now - last) / 1000; last = now; acc += dt; if (acc < 1 / 30) return; acc = 0;
    const t = now / 1000; let head = 0;
    if (phase === 'in') { const k = ease(clamp((now - t0) / WALK, 0, 1)), z = 26 - (26 + L - 6) * k; head = camAt(Math.sin(t * .4) * .3, z, 0, z - 20); if (k >= 1) { phase = 'fork'; opt.onArrive && opt.onArrive(); } }
    else if (phase === 'fork') { head = camAt(0, -L + 6, 0, -L - 40) + Math.sin(t * .3) * .05; }
    else if (phase === 'go') { const k = ease(clamp((now - t0) / GO, 0, 1)), pts = branches[chosen], i = Math.min(pts.length - 2, Math.floor(k * .8 * (pts.length - 1))), p = pts[i], q = pts[i + 1];
      head = camAt(p[0], p[1], dest[chosen].x, dest[chosen].z); post.uniforms.fade.value = clamp((k - .7) / .3, 0, 1); if (k >= 1 && phase === 'go') { phase = 'done'; onPick(chosen); } }
    if (!drag) { yaw *= .96; pitch *= .96; }
    camera.rotation.set(pitch + .05, head + yaw, 0, 'YXZ');
    if (camera.userData.lamp) camera.userData.lamp.position.copy(camera.position).add(new THREE.Vector3(.4, -.2, -1.5));
    for (const m of marks) { if (m.userData.spin) m.userData.spin.rotation.z = t * 1.7; if (m.userData.pivot) m.userData.pivot.rotation.y = t * .05; }
    for (const gl of glows) { const f = .88 + .08 * Math.sin(t * 7 + gl.k) + .04 * Math.sin(t * 19 + gl.k); gl.g.scale.set(gl.s * f, gl.s * f, 1); }
    if (fadeIn < 1) { fadeIn = Math.min(1, fadeIn + .06); if (phase !== 'go') post.uniforms.fade.value = 1 - fadeIn; }
    renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    /* the numbered pins over each destination */
    const r = cv.getBoundingClientRect();
    dest.forEach((d, j) => { const el = pins[j]; if (!el) return; v.set(d.x, d.y + 9, d.z).project(camera); const vis = v.z < 1 && phase !== 'go' && phase !== 'in';
      el.style.opacity = vis ? 1 : 0; el.style.transform = `translate(${((v.x + 1) / 2 * r.width).toFixed(0)}px,${((1 - v.y) / 2 * r.height).toFixed(0)}px) translate(-50%,-100%)`; });
  }
  requestAnimationFrame(tick);
  return {
    pick(j) { if (phase !== 'fork' && phase !== 'in') return; chosen = j; phase = 'go'; t0 = performance.now(); },
    skip() { if (phase === 'in') t0 = performance.now() - WALK; },
    destroy() { alive = false; ro.disconnect(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); renderer.dispose(); renderer.forceContextLoss(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); Object.values(tex).forEach(p => p.then(t => t && t.dispose())); },
  };
}
root.HWALK = { mount, INKS, FRAG, paperCanvas, toothCanvas, rng };
})(typeof window !== 'undefined' ? window : globalThis);
