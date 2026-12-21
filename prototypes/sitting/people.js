/* People in three dimensions, built to match the drawings.
   wander/people.glb (tools/blender/halsey_people.py) holds one skeleton, a wardrobe of parts and the clips. This file
   picks the parts for a look, shapes them (broad, slight, stooped, young), tones them, joins them into one mesh, and
   lays the drawn face on the head. LOOKS says which parts go with which drawing: edit it to redress anybody.
   A teller from one of the nations is dressed like anyone else on the road: the look comes from the drawing alone.
   Uses Three.js r128 + GLTFLoader. Exposes window.HPEOPLE. */
(function (root) {
'use strict';
let THREE; const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ---------- a kit: parts, bones and clips out of a .glb ---------- */
const kits = {};
function load(url) {
  THREE = root.THREE; const get = u => new Promise((res, rej) => new THREE.GLTFLoader().load(u, res, undefined, rej));
  return kits[url] || (kits[url] = get(url.replace(/\.glb$/, '.json')).catch(() => get(url)).then(g => {
    const parts = {}, rigs = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isSkinnedMesh) return;
      let rig = rigs.find(r => r.bones[0].name === o.skeleton.bones[0].name);
      if (!rig) { const b = o.skeleton.bones; let top = b[0]; while (top.parent && top.parent.isBone) top = top.parent; rigs.push(rig = { bones: b, inverses: o.skeleton.boneInverses, top, names: b.map(x => x.name) }); }
      parts[o.name] = { geo: o.geometry, rig }; });
    /* clips turn the bones; only the topmost ones also move, so bodies can be reshaped freely */
    const clips = {}; for (const c of g.animations) { c.tracks = c.tracks.filter(t => /quaternion$/.test(t.name) || (/position$/.test(t.name) && /(hips|root|body|shell|turtle_head)\.position$/i.test(t.name))); clips[c.name] = c; }
    return { parts, clips, rigs };
  }).catch(e => { delete kits[url]; throw e; }));
}

/* one body from a list of parts: [{name, tone}]. shape(v, boneName, rest) may move a vertex. Returns a posable figure */
const lambert = map => { const m = new THREE.MeshLambertMaterial({ vertexColors: !map, map: map || null, side: THREE.DoubleSide, skinning: true }); return m; };
function assemble(kit, list, { shape, face, extra = [] } = {}) {
  const use = list.filter(p => kit.parts[p.name]); if (!use.length) throw new Error('no such parts: ' + list.map(p => p.name)); const rig = kit.parts[use[0].name].rig;
  const group = new THREE.Group(), map = new Map();
  const copy = b => { const n = new THREE.Bone(); n.name = b.name; n.position.copy(b.position); n.quaternion.copy(b.quaternion); n.scale.copy(b.scale); map.set(b, n); b.children.forEach(c => c.isBone && n.add(copy(c))); return n; };
  const top = copy(rig.top); group.add(top);
  const bones = rig.bones.map(b => map.get(b)), skel = new THREE.Skeleton(bones, rig.inverses.map(m => m.clone())), byName = {}; bones.forEach(b => { byName[b.name] = b; });
  group.updateMatrixWorld(true); const restQ = {}; bones.forEach(b => { restQ[b.name] = b.parent.getWorldQuaternion(new THREE.Quaternion()); });
  const join = ps => {
    let n = 0, m = 0; for (const p of ps) { const g = kit.parts[p.name].geo; n += g.attributes.position.count; m += g.index.count; }
    const G = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), ix = new Uint32Array(m), v = new THREE.Vector3(); let o = 0, q = 0;
    for (const p of ps) { const g = kit.parts[p.name].geo, a = g.attributes, c = a.color, k = a.position.count, t = p.tone ?? 1;
      for (let i = 0; i < k; i++) { v.fromBufferAttribute(a.position, i); let b = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = a.skinWeight.array[i * 4 + j]; if (w > bw) { bw = w; b = a.skinIndex.array[i * 4 + j]; } }
        if (shape) shape(v, rig.names[b], p.name);
        pos.set([v.x, v.y, v.z], (o + i) * 3); const s = c ? c.getX(i) * t : t; col.set([s, s, s], (o + i) * 3); if (a.uv) uv.set([a.uv.getX(i), a.uv.getY(i)], (o + i) * 2);
        for (let j = 0; j < 4; j++) { si[(o + i) * 4 + j] = a.skinIndex.array[i * 4 + j]; sw[(o + i) * 4 + j] = a.skinWeight.array[i * 4 + j]; } }
      /* weights and colors may be stored as normalized bytes or shorts */
      nor.set(a.normal.array.length === k * 3 ? a.normal.array : new Float32Array(k * 3), o * 3); for (let i = 0; i < g.index.count; i++) ix[q + i] = g.index.array[i] + o; o += k; q += g.index.count; }
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < 4; j++) s += sw[i * 4 + j]; if (s > 0) for (let j = 0; j < 4; j++) sw[i * 4 + j] /= s; }
    if (col.some(x => x > 4)) { const mx = col.reduce((x, y) => Math.max(x, y), 0) > 300 ? 65535 : 255; for (let i = 0; i < col.length; i++) col[i] /= mx; }
    G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setIndex(new THREE.BufferAttribute(ix, 1)); return G; };
  const mats = [], add = (ps, map) => { const mt = lambert(map), me = new THREE.SkinnedMesh(join(ps), mt); me.bind(skel, new THREE.Matrix4()); me.castShadow = true; me.frustumCulled = false; group.add(me); mats.push(mt); return me; };
  const faced = face ? use.filter(p => p.name === face.part) : []; const body = add(use.filter(p => !faced.includes(p))); if (faced.length) add(faced, face.map);
  const extras = {}; for (const e of extra) if (kit.parts[e.name]) { extras[e.name] = add([e]); extras[e.name].visible = !!e.on; }

  const mixer = new THREE.AnimationMixer(group), acts = {}, base = {}; let cur = null, once = null;
  const act = n => acts[n] || (kit.clips[n] && (acts[n] = mixer.clipAction(kit.clips[n])));
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Quaternion();
  const fig = { group, restQ, bones: byName, mixer, body, extras, height: 1.8, bends: {}, yaw: 0, triangles: use.reduce((s, p) => s + kit.parts[p.name].geo.index.count / 3, 0),
    seek(t) { if (cur) { cur.a.time = t * cur.a.getClip().duration; fig.update(0); } return fig; },
    length: n => kit.clips[n] ? kit.clips[n].duration : 0,
    get clip() { return cur && cur.name; },
    play(name, { fade = .3, speed = 1, at } = {}) { const a = act(name); if (!a) return fig; a.setEffectiveTimeScale(speed); if (cur && cur.a === a) return fig; a.enabled = true; a.setLoop(THREE.LoopRepeat); a.reset().setEffectiveWeight(1).play(); if (at !== undefined) a.time = at * a.getClip().duration; if (cur) { if (fade) a.crossFadeFrom(cur.a, fade, false); else cur.a.stop(); } cur = { name, a }; return fig; },
    once(name, then, fade = .15) { const a = act(name), back = cur; if (!a || once) return fig; once = a; a.reset().setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.setEffectiveWeight(1).play(); if (back) a.crossFadeFrom(back.a, fade, false); cur = { name, a };
      const done = e => { if (e.action !== a) return; mixer.removeEventListener('finished', done); once = null; if (cur && cur.a === a && back) { back.a.enabled = true; back.a.setEffectiveWeight(1).play(); back.a.crossFadeFrom(a, .3, false); cur = back; } then && then(); }; mixer.addEventListener('finished', done); return fig; },
    /* lean a bone on top of whatever the clip is doing: degrees about the figure's own axes (x: forward, y: turn, z: tilt) */
    bend(bone, x = 0, y = 0, z = 0) { fig.bends[bone] = [x, y, z]; return fig; },
    update(dt) { for (const n in base) byName[n].quaternion.copy(base[n]); mixer.update(dt); for (const n in fig.bends) { const b = byName[n], e = fig.bends[n]; if (!b) continue; (base[n] || (base[n] = new THREE.Quaternion())).copy(b.quaternion); if (!(e[0] || e[1] || e[2])) continue; Q.setFromEuler(E.set(e[0] * .01745, e[1] * .01745, e[2] * .01745, 'YXZ')); A.copy(restQ[n]).invert().multiply(Q).multiply(restQ[n]); b.quaternion.premultiply(A); } },
    dispose() { mixer.stopAllAction(); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); if (skel.dispose) skel.dispose(); if (group.parent) group.parent.remove(group); } };
  return fig;
}

/* ---------- looks ----------
   Tones are gray: 0 dark, 1 pale. build -1 slight to 1 broad; belly 0..1; stoop in degrees; tall is a scale; headed: head size.
   face: where the face sits in the drawing, as fractions of its width and height: middle x, eye line, chin, half the
   width of the face at the eyes. A profile drawing has no front to lay on the head, so it gets a plain drawn one. */
const LOOKS = {
  priya: { face: [0.471, 0.405, 0.572, 0.139], skin: .60, hair: ['braid', .16], hat: ['wide', .82], top: ['shirt', .78], bottom: ['trousers', .34], feet: 'boots', build: -.3 },
  frank: { face: [0.526, 0.368, 0.565, 0.136], skin: .84, hair: ['crop', .80], beard: ['full', .92], hat: ['cap', .38], top: ['jacket', .56], bottom: ['trousers', .24], feet: 'boots', build: .5, belly: .5, stoop: 9 },
  tomas: { face: [0.500, 0.420, 0.562, 0.109], skin: .66, hair: ['short', .10], beard: ['short', .12], top: ['jacket', .30], bottom: ['trousers', .44], feet: 'boots', carry: ['shovel', .55], build: .35 },
  ada: { face: [0.571, 0.462, 0.657, 0.168], skin: .82, hair: ['bob', .09], top: ['sweater', .72], bottom: ['slim', .20], feet: 'shoes', build: -.7, tall: .93, headed: 1.1 },
  gus: { face: [0.507, 0.449, 0.625, 0.152], skin: .86, hair: ['messy', .56], top: ['jacket', .46], bottom: ['trousers', .36], feet: 'boots', build: -.7, tall: .82, headed: 1.2 },
  marisol: { face: [0.498, 0.560, 0.767, 0.172], skin: .60, hair: ['bun', .58], top: ['coat', .34], over: ['scarf', .84], bottom: ['slim', .2], feet: 'shoes', build: .15, belly: .3, stoop: 7, tall: .95 },
  odette: { face: [0.554, 0.397, 0.579, 0.157], skin: .54, hair: ['crop', .78], glasses: true, top: ['jacket', .70], bottom: ['trousers', .26], feet: 'shoes', build: .1, belly: .25 },
  imani: { face: [0.515, 0.433, 0.691, 0.210], skin: .50, hat: ['flat', .72], hair: ['crop', .10], top: ['jacket', .62], bottom: ['trousers', .22], feet: 'shoes', build: .45 },
  lou: { face: [0.533, 0.464, 0.635, 0.137], skin: .80, hair: ['crop', .62], top: ['sweater', .62], over: ['skirt', .28], bottom: ['slim', .5], feet: 'boots', build: 0, belly: .3, stoop: 12, tall: .94 },
  cal: { face: [0.504, 0.428, 0.588, 0.132], skin: .86, hair: ['messy', .72], top: ['shirt', .80], bottom: ['wide', .40], feet: 'boots', carry: ['shovel', .4], build: -.3 },
  lan: { face: [0.473, 0.407, 0.652, 0.195], skin: .78, hair: ['short', .10], top: ['coat', .22], bottom: ['slim', .3], feet: 'boots', build: -.1 },
  maeve: { face: [0.591, 0.455, 0.705, 0.180], skin: .86, hair: ['curls', .90], top: ['coat', .60], over: ['scarf', .36], bottom: ['slim', .7], feet: 'shoes', build: .3, belly: .4, stoop: 8, tall: .94 },
  nadia: { face: [0.553, 0.491, 0.674, 0.154], skin: .70, hair: ['tail', .14], top: ['jacket', .40], bottom: ['slim', .16], feet: 'boots', build: -.2 },
  bettina: { face: [0.496, 0.418, 0.579, 0.137], skin: .84, hair: ['bob', .42], goggles: true, top: ['shirt', .74], over: ['bib', .42], bottom: ['wide', .42], feet: 'boots', build: 0 },
  abuk: { face: [0.504, 0.394, 0.583, 0.171], skin: .47, hair: ['crop', .06], top: ['hood', .58], bottom: ['trousers', .20], feet: 'shoes', build: -.4, tall: 1.04 },
  femi: { face: [0.506, 0.359, 0.575, 0.172], skin: .50, hair: ['crop', .06], beard: ['short', .08], top: ['shirt', .88], bottom: ['trousers', .30], feet: 'shoes', build: .1, tall: 1.05 },
  dot: { face: [0.511, 0.385, 0.686, 0.246], skin: .86, hair: ['curls', .82], top: ['blouse', .86], over: ['longskirt', .30], feet: 'shoes', build: .2, belly: .4, stoop: 14, tall: .90 },
  ruth: { face: [0.503, 0.289, 0.474, 0.127], skin: .84, hair: ['short', .74], top: ['jacket', .66], bottom: ['trousers', .30], feet: 'boots', carry: ['book', .5], build: .4, belly: .4, stoop: 6 },
  face1: { face: [0.474, 0.422, 0.990, 0.398], skin: .82, hair: ['crop', .20], top: ['coat', .16], bottom: ['trousers', .3], feet: 'shoes', build: .2, headed: 1.16, tall: 1.04 },
  face2: { face: [0.495, 0.408, 0.953, 0.443], skin: .84, hair: ['fringe', .22], top: ['coat', .48], bottom: ['trousers', .22], feet: 'shoes', build: .5, belly: .8, headed: 1.14, tall: .97 },
  face3: { face: [0.523, 0.386, 0.897, 0.484], skin: .58, hair: ['crop', .12], top: ['shirt', .40], over: ['apron', .84], bottom: ['trousers', .24], feet: 'boots', build: .8, headed: 1.12 },
  'face-curls': { face: [0.390, 0.337, 0.695, 0.215], skin: .50, hair: ['curls', .14], top: ['blouse', .92], over: ['skirt', .42], bottom: ['slim', .3], feet: 'shoes', build: .3, belly: .3, headed: 1.12 },
  'face-spikes': { skin: .80, hair: ['spiky', .08], top: ['hood', .24], bottom: ['slim', .12], feet: 'boots', build: -.8, tall: 1.05, headed: 1.08 },
  'face-grin': { face: [0.412, 0.378, 0.978, 0.394], skin: .92, hair: null, top: ['sweater', .30], bottom: ['wide', .62], feet: 'shoes', build: -.2, headed: 1.3, tall: .92 },
  'face-bun': { skin: .82, hair: ['bun', .08], top: ['sweater', .18], over: ['longskirt', .62], feet: 'shoes', build: -.5, tall: 1.03 },
  'face-bald': { skin: .86, hair: null, top: ['shirt', .84], over: ['bib', .24], bottom: ['wide', .24], feet: 'boots', build: 1, belly: 1, headed: 1.12 },
  sheriff: { face: [0.433, 0.272, 0.400, 0.124], skin: .78, hat: ['sheriff', .66], hair: ['crop', .3], top: ['coat', .44], bottom: ['wide', .74], feet: 'boots', build: .3, tall: 1.06 },
};
const nameOf = src => (src || '').split('/').pop().replace(/\.(png|jpg)$/, '').replace(/^drawn-/, '');

/* the drawn face, lifted off its paper and laid on a tone of skin */
const FW = 256, Zt = 1.82, Zs = .3, EYE = 1.690, CHIN = 1.545, HALF = .080;        // must match halsey_people.py
const imgs = {}, image = src => imgs[src] || (imgs[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
const yOf = z => (Zt - z) / Zs * FW, xOf = x => (x / .2 + .5) * FW;
async function faceMap(src, L, seed) {
  const c = document.createElement('canvas'); c.width = c.height = FW; const x = c.getContext('2d'), s = Math.round(clamp(L.skin, .2, 1) * 255); x.fillStyle = `rgb(${s},${s},${s})`; x.fillRect(0, 0, FW, FW);
  const im = L.face && await image(src);
  if (im) {
    const [cx, ey, ch, hw] = L.face, d = document.createElement('canvas'); d.width = d.height = FW; const g = d.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, FW, FW);
    const sx = (xOf(HALF) - xOf(0)) / (hw * im.width), sy = (yOf(CHIN) - yOf(EYE)) / ((ch - ey) * im.height); g.setTransform(sx, 0, 0, sy, xOf(0) - cx * im.width * sx, yOf(EYE) - ey * im.height * sy); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0);
    const q = g.getImageData(0, 0, FW, FW).data, lum = new Float32Array(FW * FW), I = new Float64Array((FW + 1) * (FW + 1)); for (let i = 0; i < lum.length; i++) lum[i] = (q[i * 4] * .3 + q[i * 4 + 1] * .59 + q[i * 4 + 2] * .11) / 255;
    for (let y = 0; y < FW; y++) { let r = 0; for (let k = 0; k < FW; k++) { r += lum[y * FW + k]; I[(y + 1) * (FW + 1) + k + 1] = I[y * (FW + 1) + k + 1] + r; } }
    const out = x.getImageData(0, 0, FW, FW), o = out.data, W = 34, ink = new Float32Array(FW * FW);
    for (let y = 0; y < FW; y++) for (let k = 0; k < FW; k++) { const a = Math.max(0, k - W), b = Math.min(FW, k + W), e = Math.max(0, y - W), f = Math.min(FW, y + W), paper = Math.min(1, (I[f * (FW + 1) + b] - I[e * (FW + 1) + b] - I[f * (FW + 1) + a] + I[e * (FW + 1) + a]) / ((b - a) * (f - e)) + .05); ink[y * FW + k] = clamp((paper - lum[y * FW + k] - .05) * 3.4, 0, 1); }
    const cy = (yOf(1.762) + yOf(CHIN)) / 2, ry = (yOf(CHIN) - yOf(1.762)) / 2 * 1.02, rx = xOf(HALF) - xOf(0);
    for (let y = 1; y < FW - 1; y++) for (let k = 1; k < FW - 1; k++) { const i = y * FW + k, e = Math.hypot((k - FW / 2) / rx, (y - cy) / ry), m = clamp((1.02 - e) / .14, 0, 1); if (!m) continue;
      const v = Math.max(ink[i], ink[i - 1] * .8, ink[i + 1] * .8, ink[i - FW] * .8, ink[i + FW] * .8) * m; o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = Math.round(lerp(s, 12, v)); }
    x.putImageData(out, 0, 0);
  } else {
    const r = rnd(seed), j = () => (r() - .5) * 3; x.strokeStyle = x.fillStyle = '#0c0c0c'; x.lineCap = 'round'; x.lineWidth = 4.5;
    const stroke = p => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](xOf(a) + j(), yOf(b) + j())); x.stroke(); };
    for (const k of [-1, 1]) { x.beginPath(); x.ellipse(xOf(k * .036), yOf(1.688), 7, 5 + r() * 2, 0, 0, 7); x.fill(); stroke([[k * .058, 1.708], [k * .038, 1.716], [k * .018, 1.710]]); }
    stroke([[.004, 1.67], [.016, 1.632], [-.004, 1.628]]); const u = (r() - .5) * .012; stroke([[-.028, 1.594 + u], [0, 1.590 - u * .5], [.028, 1.594 + u]]);
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}

/* a look, made flesh */
const NAMES = { hair: 'hair', beard: 'beard', hat: 'hat', top: 'top', over: 'over', bottom: 'bottom' };
async function person(look, { src = '', seed = 1 } = {}) {
  const kit = await load(url), r = rnd(seed), L = look, j = t => clamp(t + (r() - .5) * .10, .06, .95), list = [{ name: 'body-head', tone: 1 }, { name: 'body-hands', tone: L.skin }];
  for (const k in NAMES) if (L[k]) list.push({ name: `${NAMES[k]}-${L[k][0]}`, tone: k === 'hair' || k === 'beard' ? L[k][1] : j(L[k][1]) });
  if (L.also) for (const [n, t] of L.also) list.push({ name: n, tone: t });
  list.push({ name: `feet-${L.feet || 'shoes'}`, tone: .14 }); if (L.hat && L.hair && ['curls', 'messy', 'spiky', 'bun'].includes(L.hair[0])) list.find(p => p.name.startsWith('hair-')).name = 'hair-crop';
  if (L.goggles) list.push({ name: 'wear-goggles', tone: .9 }); if (L.glasses) list.push({ name: 'wear-glasses', tone: 1 });
  const B = L.build || 0, belly = L.belly || 0, wide = 1 + B * .13, deep = 1 + B * .12, limb = 1 + B * .16;
  /* shape: torsos widen about the spine; limbs thicken about their own bones */
  const rig = kit.parts['body-head'].rig, at = {}; { const m = new THREE.Matrix4(); rig.names.forEach((n, i) => { m.copy(rig.inverses[i]).invert(); at[n] = new THREE.Vector3().setFromMatrixPosition(m); }); }
  const next = { armL: 'foreL', armR: 'foreR', foreL: 'handL', foreR: 'handR', thighL: 'shinL', thighR: 'shinR', shinL: 'footL', shinR: 'footR' }, d = new THREE.Vector3(), c = new THREE.Vector3();
  const shape = (v, b, part) => {
    if (part.startsWith('seat') || part.startsWith('carry-s') && part !== 'carry-strap' && part !== 'carry-satchel') return;
    if (/^(hips|spine|chest)$/.test(b) || (/^(thigh|shin)/.test(b) && part.startsWith('over')) || part === 'top-coat' && /^thigh/.test(b)) { v.x *= wide; v.z *= deep; if (belly && v.z > 0 && !part.startsWith('carry-sat')) v.z += belly * .075 * Math.exp(-(((v.y - 1.08) / .16) ** 2)) * clamp(1 - Math.abs(v.x) / .22, 0, 1) ** .5; return; }
    if (next[b]) { const p = at[b], q = at[next[b]]; d.subVectors(q, p); const t = clamp(c.subVectors(v, p).dot(d) / d.lengthSq(), 0, 1); c.copy(p).addScaledVector(d, t); v.sub(c).multiplyScalar(limb).add(c); } };
  const extra = [{ name: 'carry-lantern', tone: 1 }, { name: 'seat-crate', tone: .8 }]; if (L.carry) extra.push({ name: `carry-${L.carry[0]}`, tone: L.carry[1], on: true });
  const f = assemble(kit, list, { shape, face: { part: 'body-head', map: await faceMap(src, L, seed) }, extra });
  for (const [n, k] of [['armL', 1], ['armR', -1]]) f.bones[n].position.add(new THREE.Vector3(k * .185 * (wide - 1), 0, 0).applyQuaternion(f.restQ[n].clone().invert()));      // broad people have broad shoulders
  f.bones.head.scale.setScalar((L.headed || 1) * 1.08); const tall = L.tall || 1; f.group.scale.setScalar(tall); f.height = 1.8 * tall; f.look = L; f.stoop = L.stoop || 0;
  f.pose = (stoop = f.stoop, yaw = f.yaw, pitch = 0) => { const y = clamp(yaw, -80, 80); f.yaw = yaw; f.bend('spine', stoop * .55, y * .10); f.bend('chest', stoop * .65, y * .16); f.bend('neck', stoop * .2 + pitch * .3, y * .28); f.bend('head', -stoop * .95 + pitch * .7, y * .42); return f; }; f.pose();
  return f;
}
let url = 'wander/people.glb';

/* who you are: a coat, a bag that fills as the deck does, gray as the years go by, bent as your standing falls */
function collectorLook(me, seed) {
  const r = rnd(hash(me.name) ^ (seed || 0)), pick = a => a[Math.floor(r() * a.length)], age = me.age || 30, gray = clamp((age - 45) / 30, 0, 1), young = age < 20;
  const hair = pick(['short', 'bob', 'tail', 'braid', 'crop', 'messy', 'curls', 'long']), h = lerp(pick([.07, .10, .14, .34, .5]), .82, gray);
  return { skin: pick([.46, .54, .62, .70, .80, .86]), hair: [hair, h], hat: r() < .62 ? [pick(['wide', 'western', 'flat', 'knit', 'cap']), pick([.24, .5, .7])] : null, top: [pick(['coat', 'coat', 'jacket', 'hood']), pick([.16, .22, .30])], bottom: ['trousers', pick([.34, .5, .62])], feet: 'boots',
    over: r() < .35 ? ['scarf', .88] : null, also: [['carry-strap', .95], ['carry-satchel', .72]], build: (r() - .5) * 1.1, belly: gray * r() * .5, stoop: gray * 10, tall: young ? .90 : .96 + r() * .08, headed: young ? 1.08 : 1 };
}
const lookFor = src => LOOKS[nameOf(src)] || LOOKS['face-spikes'];
const teller = T => person(lookFor(T.drawing), { src: T.drawing, seed: hash(T.id + T.name) });
const collector = (me, seed) => person(collectorLook(me, seed), { seed: hash(me.name) });

root.HPEOPLE = { load, assemble, person, teller, collector, collectorLook, lookFor, nameOf, LOOKS, hash, rnd, set url(u) { url = u; } };
})(typeof window !== 'undefined' ? window : globalThis);
