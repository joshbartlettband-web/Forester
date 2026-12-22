/* The Wander, drawn: a biome you walk in portrait, loaded from the files the Blender scripts export (tools/blender).
   In it: you (people.js), whoever's on the road, the tellers waiting at the ways out, the animals that live there
   (animals.js), grass that moves in the wind and parts around your legs, weather, long shadows as the day goes.
   land.js draws the ground, the sky and the plants.
   inkpass.js prints all of it in the inks of the hour with a pen line round everything solid.
   Tap the ground to walk there; drag to turn. Walk up to something and the game asks what you'll do
   (wander-rules.js decides what happens). If a phone can't keep up, the picture steps down a level (LEVELS).
   Uses Three.js r128 + GLTFLoader (loaded by the page) and HWALK. Exposes window.HWANDER. */
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, RM = matchMedia('(prefers-reduced-motion: reduce)').matches, T2 = Math.PI * 2;
const near2 = a => ((a + Math.PI * 3) % T2 + T2) % T2 - Math.PI;       // an angle, the short way round
let THREE;

function loadGLB(url) { return new Promise((res, rej) => new THREE.GLTFLoader().load(url, res, undefined, rej)); }
/* the published game carries each biome as embedded glTF (.json); a local checkout has the .glb */
async function loadBiome(url) { try { return await loadGLB(url.replace(/\.glb$/, '.json')); } catch (e) { return loadGLB(url); } }
const imgs = {}, image = src => imgs[src] || (imgs[src] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
async function inkTex(src) {      // your drawings are ink on white: the paper becomes clear, the ink stays; cutouts keep their alpha
  const im = await image(src); if (!im) return null; if (!src.startsWith('sketches/')) { const t = new THREE.Texture(im); t.needsUpdate = true; return t; }
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const a = 255 - (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11); q[i] = q[i + 1] = q[i + 2] = 20; q[i + 3] = a < 18 ? 0 : Math.min(255, a * 1.3); } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c);
}

/* the grass of each country: height in meters, tone, how thick */
const GRASS = { forest: [.34, .42, .55], sandhills: [.62, .56, 1], loup: [.66, .5, 1], platte: [.70, .52, 1], pivots: [.40, .60, .8], bluffs: [.80, .46, .9],
  pineridge: [.36, .52, .75], shortgrass: [.24, .60, .8], niobrara: [.50, .48, .8], rainwater: [.62, .54, 1], loess: [.56, .54, 1], saline: [.60, .56, .95] };
/* what a slow phone gives up, a step at a time: pixel density, share of the grass, shadows */
const LEVELS = [{ dpr: 1.5, grass: 1, shadow: true }, { dpr: 1.15, grass: .6, shadow: true }, { dpr: 1, grass: .35, shadow: false }, { dpr: .8, grass: .12, shadow: false }];

async function mount(cv, opt) {
  THREE = root.THREE; if (!THREE || !THREE.GLTFLoader) throw new Error('no 3D');
  const HW = root.HWALK, HP = root.HPEOPLE, HA = root.HANIMALS, HL = root.HLAND, R = HW.rng(opt.seed || 1), biome = opt.biome || (opt.url.match(/([\w-]+)\.glb$/) || [])[1];
  const [gltf] = await Promise.all([loadBiome(opt.url), HP.load('wander/people.glb'), HL.load(loadBiome)]); HL.use(THREE);   // no people, no walk: the page falls back to the fork
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 9 / 16, .25, 1000);
  const world = gltf.scene, U = { t: { value: 0 }, wind: { value: 1 }, shade: { value: 1 }, cam: { value: new THREE.Vector3() } }; scene.add(world);
  const ink = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  let terrain = null; const slots = [], paths = [], given = {}; let landmark = null;
  world.traverse(o => {
    if (o.isMesh) { const n = o.name + ' ' + (o.parent ? o.parent.name : ''); o.material = ink; o.receiveShadow = true; o.castShadow = /landmark|belt/.test(n); if (/landmark/.test(n)) landmark = o; if (/water/.test(n)) { o.material = HL.waterMaterial(U); }
      if (/terrain/.test(n)) terrain = o; if (/path/.test(n)) { paths.push(o); o.visible = false; } }
    if (o.userData && o.userData.halsey_plants) given[o.userData.halsey_kit] = o.userData.halsey_plants;
    const k = o.userData && o.userData.halsey_kind;
    if (k) slots.push({ kind: k, slot: o.userData.halsey_slot ?? 0, id: o.userData.halsey_id, prop: o.userData.halsey_prop, radius: o.userData.halsey_radius || 6, pos: o.getWorldPosition(new THREE.Vector3()) });
  });
  world.updateMatrixWorld(true);
  if (!terrain) throw new Error('the biome has no terrain');
  const tUD = (terrain.userData && terrain.userData.halsey_size) ? terrain.userData : (terrain.parent && terrain.parent.userData) || {};
  const S = tUD.halsey_size || 240, half = S / 2, WATER = tUD.halsey_water ?? -999;

  /* heights: binned from the terrain's own vertices (works after hand sculpting too) */
  const GN = tUD.halsey_grid || 128, G1 = GN + 1, hmap = new Float32Array(G1 * G1).fill(NaN), bald = new Float32Array(G1 * G1);
  { const p = terrain.geometry.attributes.position, col = terrain.geometry.attributes.color, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(terrain.matrixWorld); const gx = Math.round((v.x + half) / S * GN), gz = Math.round((v.z + half) / S * GN);
      if (gx >= 0 && gx <= GN && gz >= 0 && gz <= GN) { const k = gz * G1 + gx; hmap[k] = isNaN(hmap[k]) ? v.y : Math.max(hmap[k], v.y); if (col) bald[k] = clamp(1 - col.getZ(i) / Math.max(.01, col.getX(i)), 0, 1); } }      // how bare the ground is rides in the blue
    for (let pass = 0; pass < 6; pass++) for (let z = 0; z <= GN; z++) for (let x = 0; x <= GN; x++) { const k = z * G1 + x; if (!isNaN(hmap[k])) continue;
      let s = 0, n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx < 0 || zz < 0 || xx > GN || zz > GN) continue; const q = hmap[zz * G1 + xx]; if (!isNaN(q)) { s += q; n++; } } if (n) hmap[k] = s / n; } }
  const map = HL.pathMap(paths, S); terrain.material = HL.groundMaterial(U, map, S, WATER, biome);      // where feet and wheels have worn the grass away
  const hAt = (x, z) => { const u = clamp((x + half) / S * GN, 0, GN - .001), w = clamp((z + half) / S * GN, 0, GN - .001), i = u | 0, j = w | 0, fx = u - i, fz = w - j, g = (a, b) => hmap[b * G1 + a] || 0;
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fz) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fz; };

  const bareAt = (x, z) => bald[clamp(Math.round((z + half) / S * GN), 0, GN) * G1 + clamp(Math.round((x + half) / S * GN), 0, GN)];

  scene.background = new THREE.Color(.92, .9, .85); scene.fog = new THREE.Fog(scene.background.clone(), 26, 230);
  const amb = new THREE.AmbientLight(0xffffff, .5), sun = new THREE.DirectionalLight(0xffffff, .8), SUN = new THREE.Vector3(-.7, .6, .35).normalize(); scene.add(amb, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04;
  const lamp = new THREE.PointLight(0xffffff, 0, 20, 1.5); scene.add(lamp);
  const press = root.HINK.make(THREE, renderer, { seed: opt.seed || 1, light: opt.light });

  /* ---------- grass: one patch that travels with you, each tuft rooted where it is ---------- */
  const [gH, gTone, gThick] = GRASS[biome] || [.6, .5, .8], GL = 42, GMAX = Math.round(6300 * gThick); let grass = null;
  { const rgba = new Float32Array(G1 * G1 * 4); for (let i = 0; i < G1 * G1; i++) { rgba[i * 4] = hmap[i] || 0; rgba[i * 4 + 1] = bald[i]; }
    const tex = new THREE.DataTexture(rgba, G1, G1, THREE.RGBAFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), pos = [];
    for (let k = 0; k < 6; k++) { const a = k * 2.4 + 1, l = .05 + (k % 3) * .06, c = Math.cos(a), s = Math.sin(a), w = .034, h = .62 + ((k * 7) % 5) * .095, b = .16 + (k % 2) * .16; pos.push(c * l - s * w, 0, s * l + c * w, c * l + s * w, 0, s * l - c * w, c * (l + b), h, s * (l + b)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const off = new Float32Array(GMAX * 2), va = new Float32Array(GMAX * 4);
    for (let i = 0; i < GMAX; i++) { off[i * 2] = R(); off[i * 2 + 1] = R(); va.set([R() * T2, .65 + R() * .75, .62 + R() * .80, R()], i * 4); }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(va, 4)); g.instanceCount = GMAX;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uH: { value: tex }, uMap: { value: map.tex }, uShade: U.shade, uC: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector3() }, uT: U.t, uWind: U.wind, uSun: { value: SUN }, uL: { value: new THREE.Vector2(.5, .8) }, uTone: { value: gTone }, uHt: { value: gH }, uFog: { value: new THREE.Color() }, uFar: { value: new THREE.Vector2(26, 230) }, uLamp: { value: new THREE.Vector4() }, uWater: { value: WATER } },
      vertexShader: `attribute vec2 aOff;attribute vec4 aV;uniform sampler2D uH,uMap;uniform float uShade;${HL.SHADE}uniform vec2 uC,uL,uFar;uniform vec3 uP,uSun;uniform vec4 uLamp;uniform float uT,uWind,uTone,uHt,uWater;varying float vL,vF;
        vec2 cell(vec2 i){return texture2D(uH,(i+.5)/${G1}.).xy;}
        vec2 ground(vec2 w){vec2 u=clamp((w+${half.toFixed(1)})/${(S / GN).toFixed(5)},0.,${GN - .01}),i=floor(u),f=u-i;return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+1.),f.x),f.y);}
        void main(){vec2 w=uC+(fract(aOff-uC/${GL}.+.5)-.5)*${GL}.;vec2 g=ground(w);float hx=ground(w+vec2(1.2,0.)).x-g.x,hz=ground(w+vec2(0.,1.2)).x-g.x;
          float s=(1.-smoothstep(.15,.6,g.y))*(1.-smoothstep(${(GL * .38).toFixed(1)},${(GL * .5).toFixed(1)},length(w-uC)));float sd=(texture2D(uMap,w/${S.toFixed(1)}+.5).r-.5)*7.97;s*=max(smoothstep(-.1,1.1,sd),.42*(1.-smoothstep(-1.45,-1.1,sd)));s*=smoothstep(uWater+.08,uWater+.4,g.x);s*=1.-smoothstep(.7,1.2,length(vec2(hx,hz))/1.2);if(max(abs(w.x),abs(w.y))>${(half - 2).toFixed(1)})s=0.;
          float patchy=.72+.28*sin(w.x*.13+sin(w.y*.09)*2.)*sin(w.y*.17+1.3);float h=aV.y*uHt*s*patchy;
          float c=cos(aV.x),n=sin(aV.x),y=position.y;vec3 p=vec3(position.x*c-position.z*n,y,position.x*n+position.z*c);p.xz*=.55+.6*uHt;p*=vec3(min(s*2.,1.),1.,min(s*2.,1.));
          float gust=pow(.5+.5*sin(dot(w,vec2(.12,.05))-uT*1.5+sin(w.y*.07)*1.4),3.);float sway=(.06+.10*sin(uT*2.4+aV.w*6.3)+.42*gust)*uWind;
          vec3 o=vec3(w.x+p.x,g.x-.03+y*h,w.y+p.z);o.xz+=vec2(.94,.34)*sway*y*y*h;o.y-=sway*sway*y*h*.35;
          vec2 d=o.xz-uP.xz;float q=1.-smoothstep(.1,.85,length(d));o.xz+=normalize(d+1e-4)*q*y*.42;o.y-=q*y*h*.5;
          vec3 nn=normalize(vec3(-hx,1.2,-hz));float li=uL.x+uL.y*max(dot(nn,uSun),0.);float lm=uLamp.w*max(0.,1.-length(o-uLamp.xyz)/15.);
          vL=(uTone*aV.z*(li+lm*lm)*(.55+.62*y)+gust*y*.20*uWind*uL.y)*(1.-.3*uShade*cloudOver(w,uT));vec4 mv=viewMatrix*vec4(o,1.);vF=smoothstep(uFar.x,uFar.y,-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'uniform vec3 uFog;varying float vL,vF;void main(){gl_FragColor=vec4(mix(vec3(vL),uFog,vF),0.);}' });
    grass = new THREE.Mesh(g, m); grass.frustumCulled = false; grass.userData.tex = tex; scene.add(grass); }
  const lmSlot = slots.find(s => s.kind === 'landmark'), rocks = landmark && lmSlot ? (HL.ROCK[lmSlot.prop] || []).map(([x, z, rr]) => { const q = landmark.localToWorld(new THREE.Vector3(x, 0, z)); return [q.x, q.z, rr]; }) : [];
  const heaven = HL.sky(scene, U, biome, opt.seed || 1), flora = await HL.plant({ scene, U, R, biome, S, hAt, map, slots, water: WATER, given, bareAt, solid: rocks, loader: loadBiome });
  if (landmark && lmSlot && lmSlot.prop === 'falls') await HL.cascade(landmark, U, loadBiome);
  const wheel = landmark && lmSlot && /windmill|stock-tank/.test(lmSlot.prop) ? await HL.rotor(landmark, ink, loadBiome) : null;

  /* ---------- weather ---------- */
  const clouds = new THREE.Group(); scene.add(clouds); clouds.visible = false;
  if (opt.storm) for (let k = 0; k < 7; k++) { const t = await inkTex(`sketches/${['cloud-long', 'cloud-tall', 'cloud-small', 'cloud-low'][k % 4]}.png`); if (!t) continue;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0x111111, transparent: true, depthWrite: false, fog: false })); const a = t.image.width / t.image.height, h = 30 + R() * 30;
    sp.scale.set(h * a, h, 1); sp.position.set(-40 - R() * 40, 40 + R() * 40, (R() - .5) * 400); clouds.add(sp); }
  let falling = null, stormKind = 'thunderstorm';      // rain, hail or snow in a box that goes where you go
  function weather(kind) { stormKind = kind || stormKind; if (falling) { scene.remove(falling); falling.geometry.dispose(); falling.material.dispose(); falling = null; } if (stormKind === 'fog') return;
    const snow = stormKind === 'blizzard', dust = stormKind === 'dust', n = snow ? 1500 : dust ? 900 : 800, len = snow || dust ? 0 : stormKind === 'hail' ? .22 : .8, a = [], e = []; for (let i = 0; i < n; i++) { const p = [R(), R(), R()]; a.push(...p); e.push(0); if (!(snow || dust)) { a.push(...p); e.push(1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.t, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uG: { value: snow ? 1 : .04 }, uPx: { value: 3 } },
      vertexShader: `attribute float e;uniform float uT,uPx;uniform vec3 uC;void main(){vec3 B=vec3(26.,15.,26.),v=vec3(${snow ? '5.,-3.4,1.6' : dust ? '11.,-.4,2.' : '2.2,-17.,.6'}),p=position*B+v*uT*(.8+.4*fract(position.x*37.));p=uC+(fract((p-uC)/B+.5)-.5)*B;p-=normalize(v)*e*${len.toFixed(2)};${snow ? 'p.x+=sin(uT*2.+position.z*40.)*.4;' : ''}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=uPx*(10./max(2.,gl_Position.w))+1.;}`,
      fragmentShader: 'uniform float uA,uG;void main(){gl_FragColor=vec4(vec3(uG),uA);}' });
    falling = snow || dust ? new THREE.Points(g, m) : new THREE.LineSegments(g, m); falling.frustumCulled = false; falling.visible = false; scene.add(falling); }

  /* ---------- what stands at the slots ---------- */
  const solid = (g, tone) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(tone, tone, tone), side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m; };
  /* your arches, stood up in the round: the cutout, repeated through its own thickness so there's an inside to walk past */
  async function arch(src, x, z, h) { const t = await inkTex(src); if (!t) return null; const a = t.image.width / t.image.height, G = new THREE.Group(), geo = new THREE.PlaneGeometry(h * a, h), N = 11, D = h * .16;
    const face = new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide }), core = new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, color: 0x6a6a6a }), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .5, side: THREE.DoubleSide });
    for (let i = 0; i < N; i++) { const m = new THREE.Mesh(geo, i === 0 || i === N - 1 ? face : core); m.position.set(0, h / 2, (i / (N - 1) - .5) * D); if (i === 0 || i === N >> 1) { m.castShadow = true; m.customDepthMaterial = dm; } G.add(m); }
    G.position.set(x, hAt(x, z) - .25, z); G.rotation.y = Math.atan2(-x, half - z) * .55; scene.add(G); return G; }
  /* the line shack: board walls, a pitched roof, a stovepipe with something burning under it */
  const smoke = [];
  function shack(x, z) { const g = new THREE.Group(), w = 3.4, d = 2.9, h = 2.2; const wall = (W, H, px, py, pz, ry, tone) => { const m = solid(new THREE.BoxGeometry(W, H, .1), tone); m.position.set(px, py, pz); m.rotation.y = ry; g.add(m); return m; };
    for (let i = 0; i < 7; i++) { const bx = (i - 3) * w / 7; if (i !== 4 && i !== 5) wall(w / 7 - .03, h, bx, h / 2, d / 2, 0, .42 + (i % 3) * .07); wall(w / 7 - .03, h, bx, h / 2, -d / 2, 0, .4 + (i % 2) * .08); } wall(d, h, w / 2, h / 2, 0, Math.PI / 2, .34); wall(d, h, -w / 2, h / 2, 0, Math.PI / 2, .5);
    const door = wall(w * 2 / 7, 1.95, 4.5 / 7 * w - w / 2 + .42, .98, d / 2 + .38, -1.0, .24); door.castShadow = false; const gab = new THREE.Shape(); gab.moveTo(-w / 2, 0); gab.lineTo(w / 2, 0); gab.lineTo(0, 1.05); for (const s of [1, -1]) { const m = solid(new THREE.ShapeGeometry(gab), .46); m.position.set(0, h, s * d / 2); g.add(m); }
    for (const s of [1, -1]) { const m = solid(new THREE.BoxGeometry(2.25, .09, d + .7), .2 + (s > 0 ? .1 : 0)); m.position.set(s * .93, h + .5, 0); m.rotation.z = -s * .555; g.add(m); } const pipe = solid(new THREE.CylinderGeometry(.09, .09, 1.5, 8), .12); pipe.position.set(-1, h + 1.1, -.5); g.add(pipe);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(.62, .55), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); win.position.set(-.85, 1.35, d / 2 + .07); g.add(win); const bar = solid(new THREE.BoxGeometry(.05, .6, .04), .1); bar.position.set(-.85, 1.35, d / 2 + .1); g.add(bar); const glow = new THREE.Mesh(new THREE.PlaneGeometry(.94, 1.9), new THREE.MeshBasicMaterial({ color: 0xffffff })); glow.position.set(.73, .96, d / 2 - .2); g.add(glow);
    const wood = new THREE.CylinderGeometry(.09, .09, .5, 6); for (let i = 0; i < 9; i++) { const m = solid(wood, .5 + (i % 3) * .12); m.rotation.x = Math.PI / 2; m.position.set(-w / 2 - .3 + (i % 3) * .19 - .2, .09 + (i / 3 | 0) * .17, 1 + (i / 3 | 0) * .01); g.add(m); }
    const a = Math.atan2(-x * .4, half - z); g.position.set(x, hAt(x, z) - .1, z); g.rotation.y = a; scene.add(g);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(.3, 1), root.HINK.noLine(new THREE.MeshLambertMaterial({ color: 0xdddddd }))); g.add(s); smoke.push({ s, k: i / 6, at: pipe.position }); } return g; }
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,120,1)'); g.addColorStop(.35, 'rgba(255,210,90,.6)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glints = [], marks = {}, folk = [], exitsShown = opt.exits ?? 3, jobs = [], wet = (x, z) => hAt(x, z) < WATER + .05;
  /* somebody standing (or sitting) somewhere: t is a teller, or {drawing, id} */
  const stand = async (s, t, x, z, how) => { const f = await HP.teller(t), g = f.group; g.position.set(x, hAt(x, z), z); g.rotation.order = 'YXZ'; const home = Math.atan2(P.x - x, P.z - z); g.rotation.y = home; scene.add(g); f.extras['seat-crate'] && (f.extras['seat-crate'].visible = how === 'sit'); f.play(how, { at: R() });
    const o = { f, s, x, z, how, home, head: home, waved: false, near: false, look: 0 }; folk.push(o); s.who = o; if (s.kind === 'person') marks[s.key] = g; return o; };
  /* the collector */
  const spawn = slots.find(s => s.kind === 'spawn'), P = new THREE.Vector3(spawn ? spawn.pos.x : 0, 0, spawn ? spawn.pos.z : half - 12); P.y = hAt(P.x, P.z);
  for (const s of slots) {
    const { x, z } = s.pos, key = s.key = `${s.kind}.${s.slot}`;
    if (s.kind === 'find' || s.kind === 'minigame') { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.set(x, hAt(x, z) + .7, z); g.scale.set(2.2, 2.2, 1); scene.add(g); glints.push({ g, k: R() * 9 }); marks[key] = g; }
    if (s.kind === 'person' && opt.person) jobs.push(stand(s, opt.person, x, z, ['idle', 'look', 'sit'][Math.floor(R() * 3)]));
    if (s.kind === 'exit' && s.slot < exitsShown) { jobs.push(arch(`objects/${(opt.arches || [])[s.slot] || 'arch-white'}.png`, x, z, 6.4)); const t = (opt.waiting || [])[s.slot]; if (t) { const side = x > 0 ? -1 : 1; jobs.push(stand(s, t, x + side * 3.1, z + 2.6, ['sit', 'idle', 'look', 'sit'][Math.floor(R() * 4)])); } }
    if (s.kind === 'shelter') marks[key] = shack(x, z);
    if (s.kind === 'hazard') { const ring = new THREE.Mesh(new THREE.RingGeometry(s.radius * .55, s.radius, 28), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, hAt(x, z) + .15, z); scene.add(ring); marks[key] = ring; }
  }
  const me = await HP.collector(opt.me || { name: 'the collector', age: 34 }, opt.runSeed || 1); me.group.rotation.order = 'YXZ'; scene.add(me.group); me.play('idle'); let myHead = Math.PI, stoopBy = 0;
  await Promise.all(jobs.map(j => j.catch(e => console.warn('figure', e))));

  /* ---------- the animals: they arrive once the land is up ---------- */
  const beasts = [], env = { hAt, wet, half: half - 3 }; let alive = true;
  const clear = (x, z, r) => Math.abs(x) < half - 10 && Math.abs(z) < half - 10 && !wet(x, z) && slots.every(s => Math.hypot(s.pos.x - x, s.pos.z - z) > r) && Math.abs(hAt(x + 1, z) - hAt(x - 1, z)) + Math.abs(hAt(x, z + 1) - hAt(x, z - 1)) < 1.6;
  async function herd(kind, x, z, n, spread, shy) { const K = HA.KINDS[kind]; for (let k = 0; k < n && alive; k++) { let ax = x, az = z; for (let q = 0; q < 8; q++) { ax = x + (R() - .5) * spread; az = z + (R() - .5) * spread; if (!wet(ax, az) || kind === 'crane') break; } const f = await HA.make(kind, (opt.seed || 1) * 7 + k * 131 + beasts.length); if (!alive) return f.dispose(); scene.add(f.group); const b = HA.live(f, env, ax, az, R); if (shy !== undefined) b.shy = shy; beasts.push(b); } }
  async function populate() { if (!HA) return; const m = slots.find(s => s.kind === 'minigame');
    if (opt.cranes && m) { await herd('crane', m.pos.x, m.pos.z, 7, 13); flora.hide('crane'); }
    const pool = [...(HA.RANGE[biome] || [])].sort(() => R() - .5), kinds = [...new Set(pool)].filter(k => !(opt.cranes && k === 'crane')).slice(0, 3);
    for (const k of kinds) for (let q = 0; q < 50; q++) { const a = (R() - .5) * 1.5, d = 20 + R() * 62, x = P0x + Math.sin(a) * d, z = P0z - Math.cos(a) * d; if (!clear(x, z, 11)) continue; const [lo, hi] = HA.KINDS[k].herd; await herd(k, x, z, lo + Math.floor(R() * (hi - lo + 1)), 9); break; } }
  const P0x = P.x, P0z = P.z; populate().catch(e => console.warn('animals', e));

  /* ---------- the hour ---------- */
  let sit = null, level = 0, target = null, yaw = 0, paused = false, onArrive = null, dayFrac = 1, stormP = 0, night = false, focus = null; const near = new Set();
  function resize() { const r = cv.getBoundingClientRect(), dpr = Math.min(LEVELS[level].dpr, root.devicePixelRatio || 1); if (!r.width) return; renderer.setPixelRatio(dpr); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; if (sit) sit.tight = r.height < 200; camera.fov = sit ? (sit.tight ? 19 : 32) : camera.aspect < .8 ? 58 : 46; if (sit) sit.cut = true; camera.updateProjectionMatrix(); press.resize(Math.round(r.width * dpr), Math.round(r.height * dpr), dpr); }
  function setHour() { const { k, sky } = press.hour(dayFrac, night, stormP); scene.background = sky; scene.fog.color = sky.clone(); scene.fog.far = (night ? 95 : 230) - stormP * (stormKind === 'fog' || stormKind === 'blizzard' ? 165 : 80); scene.fog.near = Math.max(4, 26 - stormP * 18);
    amb.intensity = night ? .30 : .50 - k * .06 + stormP * .02; sun.intensity = night ? .34 : .80 - stormP * .42; lamp.intensity = night ? 1.5 : 0; const el = night ? .8 : lerp(.72, .27, clamp(1 - dayFrac, 0, 1)); SUN.set(-Math.cos(el) * .86, Math.sin(el), Math.cos(el) * .5).normalize();
    const u = grass.material.uniforms; u.uFog.value.copy(sky); u.uFar.value.set(scene.fog.near, scene.fog.far); u.uL.value.set(amb.intensity, sun.intensity * 1.1); U.wind.value = .7 + stormP * 1.5; U.shade.value = night ? 0 : 1 - stormP;
    const q = heaven.u; q.uSky.value.copy(sky); q.uSun.value.copy(SUN); q.uGold.value = k; q.uNight.value = night ? 1 : 0; q.uStorm.value = stormP;
    for (const f of [me, ...folk.map(o => o.f)]) if (f.extras['carry-lantern']) f.extras['carry-lantern'].visible = night; }
  function setLevel(n) { level = clamp(n, 0, LEVELS.length - 1); const L = LEVELS[level]; grass.geometry.instanceCount = Math.round(GMAX * L.grass); sun.castShadow = L.shadow; resize(); }
  const ro = new ResizeObserver(resize); ro.observe(cv); resize(); setHour();

  /* input: tap to walk (or tap a marker), drag to turn */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  const onDown = e => { down = { x: e.clientX, y: e.clientY, yaw, t: performance.now() }; };
  const onMove = e => { if (!down || paused) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 8) yaw = down.yaw - dx * .006; };
  const onUp = e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 400; down = null;
    if (moved > 10 || !quick || paused) return;
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(terrain, true)[0]; if (hit) walkTo(hit.point.x, hit.point.z); };
  cv.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  function walkTo(x, z, then) { target = new THREE.Vector3(clamp(x, -half + 6, half - 6), 0, clamp(z, -half + 6, half - 6)); onArrive = then || null; }

  /* ---------- the loop ---------- */
  let last = performance.now(), acc = 0, pace = 0, still = 0, slow = 0, frames = 0, hurting = false, transitioning = false, closing = 0;
  const dev = opt.dev || {}, v3 = new THREE.Vector3(), camAt = new THREE.Vector3(), camTo = new THREE.Vector3(), wantAt = new THREE.Vector3(), wantTo = new THREE.Vector3(); let camSet = false;
  function step1(step) {      // one step of walking; returns false when there's nowhere to put a foot
    const d = v3.set(target.x - P.x, 0, target.z - P.z), dist = d.length(); if (dist < .4) { target = null; if (onArrive) { const f = onArrive; onArrive = null; f(); } return; }
    d.normalize(); const top = (dist < 4 ? 2.2 + dist * .6 : 4.6) * (dev.speed || 1); pace += clamp(top - pace, -14 * step, 7 * step); const len = Math.min(dist, pace * step); let moved = false, why = '';
    /* steer around what you can't cross: straight on if you can, else up to 75 degrees either side */
    for (const turn of [0, .45, -.45, .9, -.9, 1.3, -1.3]) {
      const c = Math.cos(turn), sn = Math.sin(turn), dx = d.x * c - d.z * sn, dz = d.x * sn + d.z * c, nx = P.x + dx * len, nz = P.z + dz * len, ny = hAt(nx, nz);
      if (Math.abs(nx) > half - 5 || Math.abs(nz) > half - 5) { why = 'edge'; continue; }
      if (ny < WATER - .25 && !dev.noclip) { why = 'water'; continue; }
      if ((ny - P.y) / Math.max(.01, len) > 1.1 && !dev.noclip) { why = 'steep'; continue; }
      if (!dev.noclip && flora.blocked(nx, nz, P.x, P.z)) { why = 'trees'; continue; }
      P.set(nx, ny, nz); if (!down) yaw += near2(Math.atan2(-dx, -dz) - yaw) * Math.min(1, step * 2.0); myHead += clamp(near2(Math.atan2(dx, dz) - myHead), -9 * step, 9 * step); moved = true; break; }
    if (!moved) { target = null; opt.onBlocked && opt.onBlocked(why === 'water' ? 'The water’s too deep here.' : why === 'trees' ? 'No way through the trees here.' : why === 'edge' ? 'That’s as far as this place goes.' : 'Too steep to climb here.'); } }
  /* ---------- sitting across from somebody: the same person, on the same ground, for as long as the cards take ----------
     sit: { o the teller, seat are they on a crate, warm 0..1 toward the threshold, kind what they'll do today, met have you answered it, re a reaction } */
  const ease = k => k * k * (3 - 2 * k), hump = (k, a = .2, b = .7) => ease(clamp(k / a, 0, 1)) * (1 - ease(clamp((k - b) / (1 - b), 0, 1)));
  function across(o, step) {
    const z = sit, f = o.f, S_ = n => z.seat ? `sit-${n}` : n, to = Math.atan2(P.x - o.x, P.z - o.z); z.soft += (z.warm - z.soft) * Math.min(1, step * 1.2); z.told = Math.max(0, z.told - step);
    /* the body: turned a little away until you've earned it */
    const off = z.end === 'lost' ? (z.seat ? .8 : 2.5) : z.end === 'won' ? 0 : (1 - z.soft) * .42 * z.side; o.head += clamp(near2(to + off - o.head), -2.2 * step, 2.2 * step); f.group.rotation.y = o.head;
    const wary = z.kind === 'doubt' && !z.met, base = z.end ? (z.seat ? 'sit' : 'idle') : z.told > 0 ? S_('talk') : wary ? S_('cross') : z.soft > .42 || z.kind === 'ask' ? S_('listen') : z.seat ? 'sit' : 'idle';
    if (!z.busy) f.play(base, { fade: .45 });
    let yaw = clamp(near2(to - o.head) * 57.3, -75, 75), pitch = 0, lean = z.soft * 7 - 2;
    if (z.kind === 'quiet' && !z.end) { yaw += 26 * z.side; pitch += 15; } if (wary) lean -= 3; if (z.end === 'lost') { yaw *= z.seat ? .1 : 0; pitch += 12; }
    if (z.re) { const q = z.re; q.t += step; const k = q.t / q.d; if (k >= 1) z.re = null; else if (k > 0) {
      if (q.k === 'nod') pitch += 13 * Math.max(0, Math.sin(k * Math.PI * 4)) * (1 - k * .5); if (q.k === 'shake') yaw += 15 * Math.sin(k * Math.PI * 5) * (1 - k);
      if (q.k === 'away') { yaw += 46 * z.side * hump(k); pitch += 7 * hump(k); lean -= 5 * hump(k); } if (q.k === 'lean') { lean += 13 * hump(k, .25, .6); pitch += 9 * Math.max(0, Math.sin(k * Math.PI * 3)) * k; }
      if (q.k === 'start') { const a = hump(k, .08, .22), b = hump(clamp((k - .2) / .8, 0, 1), .3, .6); pitch -= 14 * a; lean += 15 * b - 11 * a; } } }
    o.look += (yaw - o.look) * Math.min(1, step * 6); z.lean += (lean - z.lean) * Math.min(1, step * 7); z.pitch += (pitch - z.pitch) * Math.min(1, step * 12); f.pose(f.stoop + z.lean, o.look, z.pitch - (z.seat ? 4 : 0)); f.update(step); }
  /* the camera: over your shoulder, a little closer as they warm to you */
  function shot(t) { const z = sit, o = z.o, H = o.f.height, y = hAt(o.x, o.z), h = Math.tan(camera.fov * Math.PI / 360), wide = h * camera.aspect, D = 2.62 - .32 * z.soft - (z.telling > 0 ? .10 : 0), side = z.tight ? 1.15 : .98, low = z.seat ? .47 : 0, br = RM ? 0 : Math.sin(t * .5) * .03;
    wantAt.set(o.x + z.ux * D + z.px * (side + br), y + H * .87 - low + br * .4, o.z + z.uz * D + z.pz * (side + br));
    /* where they sit in the frame: left of the middle, and below the captions in a short one */
    const far = Math.hypot(D, side), aim = far * wide * (z.tight ? -.38 : camera.aspect > 2 ? -.10 : -.02), up_ = y + H * .925 - low - far * h * (z.tight ? .04 : .34); wantTo.set(o.x + z.px * aim * .95 + z.ux * aim * .3, up_, o.z + z.pz * aim * .95 + z.uz * aim * .3); }
  /* the light goes over while a day passes */
  function hourPass(step) { const z = sit; z.gust = Math.max(0, z.gust - step * .8); U.wind.value = .7 + z.gust * 2.6; if (!z.day) return; const q = z.day; q.t += step / 1.7; const k = Math.min(1, q.t);
    if (k >= 1) { dayFrac = q.f; night = q.n; z.day = null; } else if (k < .38) { dayFrac = q.n ? 0 : q.f * (1 - k / .38); night = q.n; } else if (k < .66) { night = !q.n; dayFrac = q.n ? .8 : 0; } else { night = q.n; dayFrac = q.n ? 0 : q.f * ease((k - .66) / .34); }
    setHour(); }
  function tick(now) {
    if (!alive) return; requestAnimationFrame(tick);
    const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now; acc += dt; if (acc < (sit ? (sit.quiet ? .16 : 1 / 25) : 1 / 31)) return; const step = acc; acc = 0; const t = now / 1000; U.t.value = t % 1000;
    /* keeping up? */
    frames++; if (frames > 20 && raw < .5 && !opt.steady && !document.hidden) { slow = lerp(slow, step, .06); if (slow > (sit ? .075 : .055) && !(sit && sit.quiet) && level < LEVELS.length - 1) { setLevel(level + 1); slow = 0; frames = 0; } }
    if (target && !paused) step1(step); else if (!closing) pace = Math.max(0, pace - 16 * step);
    /* someone to talk to: come up close, and stop where you'd stop */
    if (sit) hourPass(step);
    else if (focus && focus.who) { const w = focus.who, dx = w.x - P.x, dz = w.z - P.z, d = Math.hypot(dx, dz); myHead += clamp(near2(Math.atan2(dx, dz) - myHead), -8 * step, 8 * step); if (d > 1.75) { closing = 1; const l = Math.min(d - 1.7, 3.2 * step); P.x += dx / d * l; P.z += dz / d * l; P.y = hAt(P.x, P.z); pace = 3.2; } else { closing = 0; pace = 0; } } else closing = 0;
    // proximity: walking up to something asks what you'll do
    if (!paused) for (const s of slots) {
      if (s.kind === 'spawn' || (s.kind === 'exit' && s.slot >= exitsShown) || (opt.isDone && opt.isDone(s.key))) continue;
      const d = Math.hypot(P.x - s.pos.x, P.z - s.pos.z);
      if (d < s.radius && !near.has(s.key)) { near.add(s.key); target = null; opt.onNear && opt.onNear(s); break; }
      if (d > s.radius + 4) near.delete(s.key); }
    /* you */
    still = pace > .2 ? 0 : still + step; const c = me.clip, crouch = focus && focus.kind === 'find';
    if (sit) { if (sit.telling > 0) { sit.telling -= step; me.play(sit.seat ? 'sit-talk' : 'talk', { fade: .25 }); } else me.play(sit.seat ? 'sit-listen' : 'listen', { fade: .4 }); }
    else if (!hurting) { if (pace > .2) me.play(stormP > .55 || (night && stormP > .2) ? 'brace' : pace > 2.9 ? 'hurry' : 'walk', { fade: .18, speed: stormP > .55 ? pace / 2.6 : pace > 2.9 ? pace / 3.3 : Math.max(.6, pace / 1.7) }); else if (crouch) me.play('crouch', { fade: .35 }); else if (focus && focus.who) me.play('listen', { fade: .3 }); else if (still > 9 && still % 16 > 9) me.play('look', { fade: .5 }); else if (c !== 'idle') me.play('idle', { fade: .22 }); }
    me.group.position.set(P.x, P.y, P.z); me.group.rotation.y = myHead; me.pose(me.stoop + stoopBy, 0, crouch ? 10 : 0); me.update(step);
    /* them */
    for (const o of folk) { if (sit && o === sit.o) { across(o, step); continue; } const d = Math.hypot(P.x - o.x, P.z - o.z); o.f.group.visible = d < 120 && !o.gone; if (!o.f.group.visible) continue; const to = Math.atan2(P.x - o.x, P.z - o.z), talking = focus && focus.who === o;
      if (d < 20 && !o.waved && o.how !== 'sit') { o.waved = true; o.f.once('wave'); } if (d < 13 || talking) o.head += clamp(near2(to - o.head), -2.4 * step, 2.4 * step) * (o.how === 'sit' ? .5 : 1); o.f.group.rotation.y = o.head;
      const want = d < 26 ? clamp(near2(to - o.head) * 57.3, -75, 75) : 0; o.look += (want - o.look) * Math.min(1, step * 4); if (talking && d < 3 && o.how !== 'sit') o.f.play('talk', { fade: .3 }); else if (!talking && o.f.clip === 'talk') o.f.play(o.how, { fade: .4 }); o.f.pose(o.f.stoop, o.look, talking && o.how === 'sit' ? -14 : 0); if (d < 60) o.f.update(step); }
    for (const b of beasts) { const d = Math.hypot(P.x - b.x, P.z - b.z); if (!b.gone) b.f.group.visible = d < 125; b.update(step, P); if (!b.seen && d < 27 && !paused) { v3.set(b.x, hAt(b.x, b.z) + .5, b.z).project(camera); if (v3.z < 1 && Math.abs(v3.x) < .9 && Math.abs(v3.y) < .95) { beasts.forEach(q => { if (q.f.kind === b.f.kind) q.seen = true; }); opt.onSee && opt.onSee(b.f.kind, b.f.label); } } if (b.spooked) { b.spooked = false; for (const q of beasts) if (q !== b && q.f.kind === b.f.kind && Math.hypot(q.x - b.x, q.z - b.z) < 16) setTimeout(() => alive && q.startle(P), 80 + R() * 500); } }
    // camera: at your shoulder, looking where you're headed (portrait: the horizon sits high); closer when someone's talking
    const bx = Math.sin(yaw), bz = Math.cos(yaw);
    if (sit) shot(t);
    else if (focus && focus.who) { const w = focus.who, dx = P.x - w.x, dz = P.z - w.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, seat = w.how === 'sit' ? .46 : 0, H = w.f.height, y = hAt(w.x, w.z), k = opt.wide || camera.aspect > .8 ? .8 : 1; wantAt.set(w.x + ux * 2.55 * k - uz * .78, y + H * .93 - seat * .8, w.z + uz * 2.55 * k + ux * .78); wantTo.set(w.x, y + H * .60 - seat, w.z); }
    else if (focus) { wantAt.set(P.x + bx * 3.6 + bz * 1.1, P.y + 2.0, P.z + bz * 3.6 - bx * 1.1); wantTo.set(P.x - bx * .8, P.y + .25, P.z - bz * .8); }
    else { wantAt.set(P.x + bx * 5.9 + bz * .55, P.y + 2.95, P.z + bz * 5.9 - bx * .55); wantTo.set(P.x - bx * 9, P.y + .75, P.z - bz * 9); }
    wantAt.y = Math.max(wantAt.y, hAt(wantAt.x, wantAt.z) + (sit ? .55 : focus ? .8 : 1.5)); if (sit && sit.cut) { camSet = false; sit.cut = false; } const ck = camSet && !RM ? 1 - Math.exp(-step * (sit ? 2.4 : focus ? 4.2 : 7)) : 1; camAt.lerp(wantAt, ck); camTo.lerp(wantTo, ck); camSet = true;
    if (dev.cam === 'top') { camera.position.set(P.x + bx * .01, P.y + 150, P.z + bz * .01); camera.lookAt(P.x, P.y, P.z); }
    else if (dev.cam === 'high') { camera.position.set(P.x + bx * 34, P.y + 26, P.z + bz * 34); camera.lookAt(P.x - bx * 10, P.y, P.z - bz * 10); }
    else { camera.position.copy(camAt); camera.lookAt(camTo); }
    if (dev.cam && dev.cam !== 'follow') scene.fog.far = 1000; camera.updateMatrixWorld();
    /* light: the shadows cover the ground ahead of you, moved in whole texels so they don't crawl */
    const tx = 52 / 1024, q = 16; v3.set(P.x - bx * q, 0, P.z - bz * q); v3.x = Math.round(v3.x / tx) * tx; v3.z = Math.round(v3.z / tx) * tx; v3.y = hAt(v3.x, v3.z); sun.target.position.copy(v3); sun.position.copy(v3).addScaledVector(SUN, 80);
    if (night) { if (sit) lamp.position.set(lerp(P.x, sit.o.x, .55) - sit.px * .45, P.y + .75, lerp(P.z, sit.o.z, .55) - sit.pz * .45); else if (focus && focus.who) lamp.position.set((P.x + focus.who.x) / 2 - bz * .5, P.y + 1.5, (P.z + focus.who.z) / 2 + .3); else lamp.position.set(P.x + Math.cos(myHead) * .4 + Math.sin(myHead) * .5, P.y + 1.0, P.z - Math.sin(myHead) * .4 + Math.cos(myHead) * .5); }
    const gu = grass.material.uniforms; gu.uP.value.copy(P); gu.uC.value.set(P.x - bx * GL * .26, P.z - bz * GL * .26); gu.uLamp.value.set(lamp.position.x, lamp.position.y, lamp.position.z, night ? 1.3 : 0);
    for (const g of glints) { const f = .85 + .15 * Math.sin(t * 4 + g.k); g.g.scale.set(2.2 * f, 2.2 * f, 1); }
    for (const m of smoke) { const k = (t * .16 + m.k) % 1; m.s.position.set(m.at.x + k * k * 2.2 * U.wind.value, m.at.y + .8 + k * 2.6, m.at.z + Math.sin(k * 5 + m.k * 9) * .2); m.s.scale.setScalar((.4 + k * 1.5) * (1 - k * .75)); }
    if (clouds.visible) { clouds.position.x = -340 + stormP * 300; clouds.children.forEach((q, i) => q.position.z += Math.sin(t * .2 + i) * .02); }
    if (falling) { const a = clamp((stormP - .45) / .5, 0, 1); falling.visible = clouds.visible && a > .02; const f = falling.material.uniforms; f.uA.value = a * .85; f.uC.value.copy(camera.position); }
    flora.update(P, yaw, 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)), !!focus || (dev.cam && dev.cam !== 'follow')); heaven.follow(camera); U.cam.value.copy(camera.position); if (wheel) wheel.rotation.z -= step * U.wind.value * 1.9;
    renderer.info.reset();
    if (dev.raw) { renderer.setRenderTarget(null); renderer.render(scene, camera); }      // dev: the land without the print
    else press.render(scene, camera, now);
    const fade = press.uniforms.fade; if (fade.value > 0 && !transitioning) fade.value = Math.max(0, fade.value - .06);
    // pins over what you can see
    const r = cv.getBoundingClientRect();
    for (const s of slots) { const el = opt.pins && opt.pins[s.key]; if (!el) continue; const done = opt.isDone && opt.isDone(s.key);
      v3.set(s.pos.x, s.pos.y + (s.kind === 'exit' ? 7.4 : s.kind === 'shelter' ? 4 : s.kind === 'person' ? 2.6 : 2.2), s.pos.z).project(camera); const dist = Math.hypot(P.x - s.pos.x, P.z - s.pos.z);
      const vis = !focus && v3.z < 1 && Math.abs(v3.x) < 1.1 && v3.y < 1.1 && !done && (dev.far || (dist < (night ? 45 : 130) && !(s.kind === 'hazard' && night)));
      el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis ? 'auto' : 'none';
      el.style.transform = `translate(${((v3.x + 1) / 2 * r.width).toFixed(0)}px,${((1 - v3.y) / 2 * r.height).toFixed(0)}px) translate(-50%,-100%)`; }
  }
  if (opt.steady) setLevel(opt.steady - 1); weather(typeof opt.storm === 'string' ? opt.storm : 'thunderstorm'); requestAnimationFrame(tick);
  return {
    canvas: cv, slots, size: S, beasts, folk, me, herd, flora, map, hAt,
    debug() { return { P: [P.x, P.y, P.z].map(v => +v.toFixed(1)), target: target && [target.x, target.z].map(v => +v.toFixed(1)), paused, level, frame: +(slow * 1000).toFixed(0), tris: renderer.info.render.triangles, calls: renderer.info.render.calls, beasts: beasts.map(b => `${b.f.kind}:${b.state}:${Math.round(b.x)},${Math.round(b.z)}`), folk: folk.map(o => `${o.s.key}:${o.how}`), slots: slots.map(s => [s.key, +s.pos.x.toFixed(0), +s.pos.z.toFixed(0), +Math.hypot(P.x - s.pos.x, P.z - s.pos.z).toFixed(0)]) }; },
    devChanged() { setHour(); }, setLevel,
    teleport(key, dx = 3, dz = 3) { const s = slots.find(q => q.key === key); if (!s) return; P.set(s.pos.x + dx, hAt(s.pos.x + dx, s.pos.z + dz), s.pos.z + dz); target = null; camSet = false; near.delete(key); },
    place(x, z, y) { P.set(x, hAt(x, z), z); if (y !== undefined) { yaw = y; myHead = y + Math.PI; } target = null; camSet = false; },
    walkToSlot(key) { const s = slots.find(q => q.key === key); if (!s) return; near.delete(key); walkTo(s.pos.x, s.pos.z); },
    /* sit down with whoever waits at a slot; the canvas can be moved into another box first */
    sit(key, { warm = 0, kind = 'ask', met = false } = {}) { const s = slots.find(q => q.key === key), o = s && s.who; if (!o) return false; const l = Math.hypot(P.x - o.x, P.z - o.z) || 1, seat = o.how === 'sit', ux = (P.x - o.x) / l, uz = (P.z - o.z) / l, gap = seat ? 1.55 : 1.5;
      focus = { kind: s.kind, who: o }; paused = true; target = null; pace = closing = 0; hurting = false; stormP = 0; clouds.visible = false; if (falling) falling.visible = false;
      sit = { o, seat, ux, uz, px: -uz, pz: ux, side: -1, tight: false, warm, soft: warm, kind, met, re: null, end: null, told: kind === 'own' ? 3.4 : 0, telling: 0, busy: false, lean: 0, pitch: 0, gust: 0, day: null, quiet: false, cut: true };
      P.set(o.x + ux * gap, 0, o.z + uz * gap); P.y = hAt(P.x, P.z); myHead = Math.atan2(-ux, -uz); yaw = Math.atan2(ux, uz); stoopBy = Math.min(stoopBy, 8); if (me.extras['seat-crate']) me.extras['seat-crate'].visible = seat;
      for (const f of [o.f, me]) for (const n in f.extras) if (/^carry-(?!lantern|strap|satchel)/.test(n)) f.extras[n].visible = false;      // they put down what they were carrying
      for (const b of beasts) if (Math.hypot(b.x - P.x, b.z - P.z) < 5) { b.gone = true; b.f.group.visible = false; }
      press.slip(0); transitioning = false; press.uniforms.fade.value = RM ? 0 : 1; resize(); setHour(); return true; },
    get sitting() { return !!sit; }, set quiet(v) { if (sit) sit.quiet = v; },
    /* what they'll do today, and whether you've given them what they wanted */
    intent(kind, met, warm) { if (!sit) return; if (warm < sit.warm) sit.warm = warm; if (sit.kind !== kind && kind === 'own') sit.told = 3.4; if (met && !sit.met && sit.kind === kind && kind === 'doubt') sit.re = { k: 'nod', t: 0, d: 1.3 }; sit.kind = kind; sit.met = met; },
    /* you've told them something. big: its size against what they need to hear, 0..1; warm: how far along they are now */
    told({ big = 0, warm = 0, answer = false }) { if (!sit) return; const z = sit; z.warm = clamp(warm, 0, 1); z.telling = 1.5; z.told = 0; z.gust = clamp(big * 2.2, .1, 1);
      if (big > .42 && !RM) { z.re = { k: 'start', t: -.45, d: 2.2 }; setTimeout(() => { if (alive && sit && !z.end && !z.busy) { z.busy = true; z.o.f.once(z.seat ? 'sit-laugh' : 'laugh', () => { z.busy = false; }, .3); setTimeout(() => { z.busy = false; }, 3200); } }, 1500); }
      else z.re = { k: answer || big > .2 ? 'lean' : big > .07 ? 'nod' : 'away', t: -.45, d: big > .2 ? 2.2 : big > .07 ? 1.3 : 2.0 }; },
    /* a day goes by over the two of you */
    pass(let_down) { if (!sit) return; if (let_down) sit.re = { k: 'shake', t: 0, d: 1.5 }; if (!RM && !sit.day) sit.day = { t: 0, f: dayFrac, n: night }; },
    end(how) { if (!sit) return; const z = sit; z.end = how; z.re = null; if (how === 'won') { z.warm = 1; z.re = { k: 'nod', t: 0, d: 1.4 }; } },
    hand() { if (sit && !RM) sit.o.f.once(sit.seat ? 'sit-give' : 'give', null, .25); },
    /* where their face is on the page, for whatever wants to fly to it */
    faceRect() { if (!sit) return null; const r = cv.getBoundingClientRect(); sit.o.f.bones.head.getWorldPosition(v3); v3.y += .1; v3.project(camera); const w = r.height * .28, x = r.left + (v3.x + 1) / 2 * r.width, y = r.top + (1 - v3.y) / 2 * r.height; return { left: x - w / 2, right: x + w / 2, top: y - w / 2, bottom: y + w / 2, width: w, height: w, x: x - w / 2, y: y - w / 2 }; },
    pause(v) { if (sit) return; paused = v; if (v) target = null; else focus = null; },
    /* move in on what you've walked up to: the person's face, or you kneeling over the thing */
    focus(key) { const s = slots.find(q => q.key === key); if (s && s.kind !== 'minigame') focus = { kind: s.kind, who: s.who && !s.who.gone ? s.who : null }; },
    startle(kind) { beasts.forEach(b => { if (b.f.kind === kind) setTimeout(() => alive && b.startle(P), R() * 700); }); },
    hurt() { if (hurting) return; hurting = true; const c = me.clip; me.once('hurt', () => { hurting = false; }); setTimeout(() => { hurting = false; }, 1600); },
    /* how you carry yourself: 0 upright .. 1 nearly struck from the record */
    burden(k) { stoopBy = clamp(k, 0, 1) * 16; },
    release(key) { /* step back out of a slot's circle so declining doesn't re-ask at once */ near.add(key); },
    hide(key) { const s = slots.find(q => q.key === key); if (s && s.who) return;     /* people stay where they are when you've finished with them */ if (marks[key] && s && s.kind !== 'shelter') marks[key].visible = false; },
    setDay(frac, n) { dayFrac = frac; night = !!n; setHour(); },
    setStorm(p, on, kind) { if (kind && kind !== stormKind) weather(kind); stormP = on ? clamp(p, 0, 1) : 0; clouds.visible = !!on; setHour(); },
    flash() { if (RM) return; press.uniforms.fade.value = .7; },
    /* into a sitting: the inks slide out of register and the land drains to one ink */
    misregister(ms = 750) { transitioning = true; return new Promise(res => { const t0 = performance.now(); const go = now => { const k = Math.min(1, (now - t0) / (RM ? 1 : ms)); press.slip(k * k);
      press.uniforms.fade.value = Math.max(0, (k - .55) / .45); if (k < 1) requestAnimationFrame(go); else res(); }; requestAnimationFrame(go); }); },
    destroy() { alive = false; ro.disconnect(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); me.dispose(); folk.forEach(o => o.f.dispose()); beasts.forEach(b => b.f.dispose()); grass.userData.tex.dispose(); press.dispose(); map.tex.dispose(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
root.HWANDER = { mount, GRASS, LEVELS };
})(typeof window !== 'undefined' ? window : globalThis);
