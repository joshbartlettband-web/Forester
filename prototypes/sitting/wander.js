/* The Wander, drawn: a biome you walk in portrait, loaded from the .glb the Blender scripts export
   (tools/blender), printed in the inks of the hour like the walk (walk.js supplies the print pass).
   Tap the ground to walk there; drag to turn. Walk up to something and the game asks what you'll do
   (wander-rules.js decides what happens). The light falls as daylight is spent; weather builds in the west.
   Uses Three.js r128 + GLTFLoader (loaded by the page) and HWALK. Exposes window.HWANDER. */
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let THREE;

function loadGLB(url) { return new Promise((res, rej) => new THREE.GLTFLoader().load(url, res, undefined, rej)); }
/* the published game carries each biome as embedded glTF (.json); a local checkout has the .glb */
async function loadBiome(url) { try { return await loadGLB(url.replace(/\.glb$/, '.json')); } catch (e) { return loadGLB(url); } }
const texCache = {};
function inkTex(src) {      // your drawings are ink on white: the paper becomes clear, the ink stays; cutouts keep their alpha
  return texCache[src] || (texCache[src] = new Promise(res => { const im = new Image(); im.onload = () => {
    let t; if (src.startsWith('sketches/')) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const a = 255 - (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11); q[i] = q[i + 1] = q[i + 2] = 20; q[i + 3] = a < 18 ? 0 : Math.min(255, a * 1.3); } x.putImageData(d, 0, 0); t = new THREE.CanvasTexture(c); }
    else { t = new THREE.Texture(im); t.needsUpdate = true; }
    res(t); }; im.onerror = () => res(null); im.src = src; }));
}
const mixHex = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return A.lerp(B, t); };

async function mount(cv, opt) {
  THREE = root.THREE; if (!THREE || !THREE.GLTFLoader) throw new Error('no 3D');
  const HW = root.HWALK, R = HW.rng(opt.seed || 1);
  const gltf = await loadBiome(opt.url);
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'low-power' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 9 / 16, .3, 1000);
  const world = gltf.scene; scene.add(world);
  const ink = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  let terrain = null; const slots = [];
  world.traverse(o => {
    if (o.isMesh) { o.material = ink; if (o.name === 'terrain' || (o.parent && o.parent.name === 'terrain')) terrain = o; }
    const k = o.userData && o.userData.halsey_kind;
    if (k) slots.push({ kind: k, slot: o.userData.halsey_slot ?? 0, id: o.userData.halsey_id, prop: o.userData.halsey_prop, radius: o.userData.halsey_radius || 6, pos: o.getWorldPosition(new THREE.Vector3()) });
  });
  world.updateMatrixWorld(true);
  if (!terrain) throw new Error('the biome has no terrain');
  const tUD = (terrain.userData && terrain.userData.halsey_size) ? terrain.userData : (terrain.parent && terrain.parent.userData) || {};
  const S = tUD.halsey_size || 240, half = S / 2, WATER = tUD.halsey_water ?? -999;

  /* heights: binned from the terrain's own vertices (works after hand sculpting too) */
  const GN = 128, hmap = new Float32Array((GN + 1) * (GN + 1)).fill(NaN);
  { const p = terrain.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(terrain.matrixWorld); const gx = Math.round((v.x + half) / S * GN), gz = Math.round((v.z + half) / S * GN);
      if (gx >= 0 && gx <= GN && gz >= 0 && gz <= GN) { const k = gz * (GN + 1) + gx; hmap[k] = isNaN(hmap[k]) ? v.y : Math.max(hmap[k], v.y); } }
    for (let pass = 0; pass < 6; pass++) for (let z = 0; z <= GN; z++) for (let x = 0; x <= GN; x++) { const k = z * (GN + 1) + x; if (!isNaN(hmap[k])) continue;
      let s = 0, n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, zz = z + dz; if (xx < 0 || zz < 0 || xx > GN || zz > GN) continue; const q = hmap[zz * (GN + 1) + xx]; if (!isNaN(q)) { s += q; n++; } } if (n) hmap[k] = s / n; } }
  const hAt = (x, z) => { const u = clamp((x + half) / S * GN, 0, GN - .001), w = clamp((z + half) / S * GN, 0, GN - .001), i = u | 0, j = w | 0, fx = u - i, fz = w - j, g = (a, b) => hmap[b * (GN + 1) + a] || 0;
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fz) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fz; };

  /* the hour: inks drift from the start light toward gold and night as daylight is spent */
  const P0 = HW.INKS[opt.light] || HW.INKS.day, PG = HW.INKS.gold, PN = HW.INKS.night;
  scene.background = new THREE.Color(.92, .9, .85); scene.fog = new THREE.Fog(scene.background.clone(), 30, 230);
  const amb = new THREE.AmbientLight(0xffffff, .62), sun = new THREE.DirectionalLight(0xffffff, .75); sun.position.set(-60, 60, -40); scene.add(amb, sun);
  const lamp = new THREE.PointLight(0xffe0a0, 0, 26, 1.6); scene.add(lamp);

  /* grass of our own, cheap and free to download */
  { const g = new THREE.BufferGeometry(), pos = [];
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, ca = Math.cos(a) * .2, sa = Math.sin(a) * .2; pos.push(-ca, 0, -sa, ca, 0, sa, ca * .3, .6, sa * .3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const n = 2600, im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x5a5a5a, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const x = (R() - .5) * S * .95, z = (R() - .5) * S * .95, y = hAt(x, z); if (y < WATER + .1) { M.makeScale(0, 0, 0); im.setMatrixAt(i, M); continue; } q.setFromAxisAngle(up, R() * 6.28); const h = .7 + R() * .9; s.set(h, h, h); p.set(x, y - .05, z); M.compose(p, q, s); im.setMatrixAt(i, M); }
    scene.add(im); }

  /* what stands at the slots: figures, glints, arches at the exits, a lean-to for shelter, cranes */
  const sprites = [];
  const sprite = async (src, x, z, h, opts = {}) => { const t = await inkTex(src); if (!t) return null; const a = t.image.width / t.image.height;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: true, opacity: opts.opacity ?? 1 })); sp.scale.set(h * a, h, 1); sp.center.set(.5, 0); sp.position.set(x, hAt(x, z) + (opts.y || 0), z); scene.add(sp); sprites.push(sp); return sp; };
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,120,1)'); g.addColorStop(.35, 'rgba(255,210,90,.6)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glints = [];
  const marks = {};
  for (const s of slots) {
    const { x, z } = s.pos, key = `${s.kind}.${s.slot}`; s.key = key;
    if (s.kind === 'find' || s.kind === 'minigame') { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.set(x, hAt(x, z) + .7, z); g.scale.set(2.2, 2.2, 1); scene.add(g); glints.push({ g, k: R() * 9 }); marks[key] = g; }
    if (s.kind === 'person') marks[key] = await sprite(`sketches/${opt.figure || 'traveler'}.png`, x, z, 3.4);
    if (s.kind === 'exit') marks[key] = await sprite(`objects/${(opt.arches || [])[s.slot] || 'arch-white'}.png`, x, z, 7.5);
    if (s.kind === 'minigame' && opt.cranes) for (let k = 0; k < 7; k++) await sprite(`sketches/${['crane-standing', 'crane-step', 'crane-small'][k % 3]}.png`, x + (R() - .5) * 9, z + (R() - .5) * 9, 1.6 + R() * .5);
    if (s.kind === 'shelter') { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x8a8a8a, side: THREE.DoubleSide }); const roof = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), m); roof.rotation.x = -1.0; roof.position.y = 2.1; g.add(roof);
      for (const sx of [-2.3, 2.3]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 2.6, .2), new THREE.MeshLambertMaterial({ color: 0x333333 })); post.position.set(sx, 1.3, -1); g.add(post); } g.position.set(x, hAt(x, z), z); scene.add(g); marks[key] = g; }
    if (s.kind === 'hazard') { const ring = new THREE.Mesh(new THREE.RingGeometry(s.radius * .55, s.radius, 28), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, hAt(x, z) + .15, z); scene.add(ring); marks[key] = ring; }
  }
  const exitsShown = opt.exits ?? 3;
  for (const s of slots) if (s.kind === 'exit' && s.slot >= exitsShown && marks[s.key]) marks[s.key].visible = false;

  /* weather in the west: your cloud drawings, darkened, coming on as daylight runs down */
  const storm = new THREE.Group(); scene.add(storm); storm.visible = false;
  if (opt.storm) for (let k = 0; k < 7; k++) { const t = await inkTex(`sketches/${['cloud-long', 'cloud-tall', 'cloud-small', 'cloud-low'][k % 4]}.png`); if (!t) continue;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0x111111, transparent: true, depthWrite: false, fog: false })); const a = t.image.width / t.image.height, h = 30 + R() * 30;
    sp.scale.set(h * a, h, 1); sp.position.set(-40 - R() * 40, 40 + R() * 40, (R() - .5) * 400); storm.add(sp); }

  /* the collector */
  const me = await sprite('sketches/traveler.png', 0, 0, 1.9);
  const spawn = slots.find(s => s.kind === 'spawn'); const P = new THREE.Vector3(spawn ? spawn.pos.x : 0, 0, spawn ? spawn.pos.z : half - 12); P.y = hAt(P.x, P.z);
  let target = null, yaw = 0, paused = false, alive = true, near = new Set(), onArrive = null;

  /* the print pass */
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tooth = new THREE.CanvasTexture(HW.toothCanvas()); tooth.wrapS = tooth.wrapT = THREE.RepeatWrapping;
  const offs0 = [0, 1, 2, 3, 4].map(i => new THREE.Vector2(i ? (R() - .5) * 3 : 0, i ? (R() - .5) * 3 : 0));
  const post = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tPaper: { value: null }, tTooth: { value: tooth }, res: { value: new THREE.Vector2(1, 1) }, inks: { value: P0.inks.map(c => new THREE.Color(c)) },
    th: { value: [.08, .3, .5, .68, .86] }, offs: { value: offs0.map(v => v.clone()) }, angles: { value: [.26, 1.31, 0, .79, .52] }, soft: { value: .09 }, cell: { value: 4.5 }, invert: { value: 0 }, tooth: { value: .35 }, fade: { value: 1 }, spotCol: { value: new THREE.Color(P0.spot) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: HW.FRAG });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  let rt = null, paperT = null, curPaper = null;
  function setPaper(pal) { const r = cv.getBoundingClientRect(), dpr = Math.min(1.5, root.devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!w) return; const key = pal.paper.join() + w; if (curPaper === key) return; curPaper = key;
    if (paperT) paperT.dispose(); paperT = new THREE.CanvasTexture(HW.paperCanvas(Math.min(1024, w), Math.min(1600, h), pal.paper, opt.seed || 1)); post.uniforms.tPaper.value = paperT; }
  function resize() { const r = cv.getBoundingClientRect(), dpr = Math.min(1.5, root.devicePixelRatio || 1); if (!r.width) return; renderer.setPixelRatio(dpr); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h); post.uniforms.tScene.value = rt.texture; post.uniforms.res.value.set(w, h); post.uniforms.cell.value = 4.5 * dpr; curPaper = null; setPaper(pal); }
  let pal = P0, dayFrac = 1, stormP = 0;
  function setInks(f, night) {      // f: daylight left, 1..0
    const t = night ? 1 : clamp(1 - f, 0, 1), base = night ? PN : t < .5 ? P0 : PG, from = night ? PN : t < .5 ? P0 : P0, to = night ? PN : PG, k = night ? 1 : clamp((t - .25) / .5, 0, 1);
    pal = night ? PN : k > .5 ? PG : P0;
    for (let i = 0; i < 5; i++) post.uniforms.inks.value[i].copy(night ? new THREE.Color(PN.inks[i]) : mixHex(from.inks[i], to.inks[i], k));
    post.uniforms.spotCol.value.set(pal.spot); post.uniforms.invert.value = night ? 1 : 0;
    post.uniforms.th.value = night ? [.06, .16, .3, .5, .74] : [.08, .3, .5, .68, .86];
    const sky = night ? new THREE.Color(.1, .13, .22) : mixHex('#ece6da', '#e8c79a', k); scene.background = sky; scene.fog.color = sky.clone(); scene.fog.far = night ? 120 : 230 - stormP * 90;
    amb.intensity = night ? .5 : .62 - k * .12 - stormP * .15; sun.intensity = night ? .55 : .75 - stormP * .3; lamp.intensity = night ? 1.4 : 0;
    setPaper(pal);
  }
  const ro = new ResizeObserver(resize); ro.observe(cv); resize(); setInks(1, false);

  /* input: tap to walk (or tap a marker), drag to turn */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  const onDown = e => { down = { x: e.clientX, y: e.clientY, yaw, t: performance.now() }; };
  const onMove = e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 8) yaw = down.yaw - dx * .006; };
  const onUp = e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 400; down = null;
    if (moved > 10 || !quick || paused) return;
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(terrain, true)[0]; if (hit) walkTo(hit.point.x, hit.point.z); };
  cv.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  function walkTo(x, z, then) { target = new THREE.Vector3(clamp(x, -half + 6, half - 6), 0, clamp(z, -half + 6, half - 6)); onArrive = then || null; }

  /* the loop */
  let last = performance.now(), acc = 0, blocked = '';
  const dev = opt.dev || {};    // dev mode (sitting.html): speed, noclip, cam ('follow' | 'high' | 'top'), raw, far
  const v3 = new THREE.Vector3();
  function tick(now) {
    if (!alive) return; requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt; if (acc < 1 / 30) return; const step = acc; acc = 0; const t = now / 1000;
    if (target && !paused) {
      const d = v3.set(target.x - P.x, 0, target.z - P.z), dist = d.length();
      if (dist < .4) { target = null; if (onArrive) { const f = onArrive; onArrive = null; f(); } }
      else {
        d.normalize(); const len = Math.min(dist, 5.2 * step * (dev.speed || 1));
        /* steer around what you can't cross: straight on if you can, else up to 75 degrees either side */
        let moved = false, why = '';
        for (const turn of [0, .45, -.45, .9, -.9, 1.3, -1.3]) {
          const c = Math.cos(turn), sn = Math.sin(turn), dx = d.x * c - d.z * sn, dz = d.x * sn + d.z * c;
          const nx = P.x + dx * len, nz = P.z + dz * len, ny = hAt(nx, nz);
          if (Math.abs(nx) > half - 5 || Math.abs(nz) > half - 5) { why = 'edge'; continue; }
          if (ny < WATER - .25 && !dev.noclip) { why = 'water'; continue; }
          if ((ny - P.y) / Math.max(.01, len) > 1.1 && !dev.noclip) { why = 'steep'; continue; }
          P.set(nx, ny, nz); yaw += ((Math.atan2(-dx, -dz) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, step * 2.2); moved = true; break;
        }
        if (!moved) { target = null; opt.onBlocked && opt.onBlocked(why === 'water' ? 'The water’s too deep here.' : why === 'edge' ? 'That’s as far as this place goes.' : 'Too steep to climb here.'); }
      }
    }
    // proximity: walking up to something asks what you'll do
    if (!paused) for (const s of slots) {
      if (s.kind === 'spawn' || (s.kind === 'exit' && s.slot >= exitsShown) || (opt.isDone && opt.isDone(s.key))) continue;
      const d = Math.hypot(P.x - s.pos.x, P.z - s.pos.z);
      if (d < s.radius && !near.has(s.key)) { near.add(s.key); target = null; opt.onNear && opt.onNear(s); break; }
      if (d > s.radius + 4) near.delete(s.key);
    }
    if (me) { me.position.set(P.x, P.y, P.z); me.position.y += Math.abs(Math.sin(t * 9)) * (target ? .08 : 0); }
    // camera: behind and above, looking a little ahead (portrait: the horizon sits high)
    const back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    if (dev.cam === 'top') { camera.position.set(P.x + back.x * .01, P.y + 150, P.z + back.z * .01); camera.lookAt(P.x, P.y, P.z); }
    else if (dev.cam === 'high') { camera.position.set(P.x + back.x * 34, P.y + 26, P.z + back.z * 34); camera.lookAt(P.x - back.x * 10, P.y, P.z - back.z * 10); }
    else { camera.position.set(P.x + back.x * 9, P.y + 4.6, P.z + back.z * 9); camera.lookAt(P.x - back.x * 16, P.y + 1.2, P.z - back.z * 16); }
    if (dev.cam && dev.cam !== 'follow') scene.fog.far = 1000;
    lamp.position.set(P.x, P.y + 2.2, P.z);
    for (const g of glints) { const f = .85 + .15 * Math.sin(t * 4 + g.k); g.g.scale.set(2.2 * f, 2.2 * f, 1); }
    if (storm.visible) { storm.position.x = -340 + stormP * 300; storm.children.forEach((c, i) => c.position.z += Math.sin(t * .2 + i) * .02); }
    if (dev.raw) { renderer.setRenderTarget(null); renderer.render(scene, camera); }      // dev: the land without the print
    else { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
    if (post.uniforms.fade.value > 0 && !transitioning) post.uniforms.fade.value = Math.max(0, post.uniforms.fade.value - .06);
    // pins over what you can see
    const r = cv.getBoundingClientRect();
    for (const s of slots) { const el = opt.pins && opt.pins[s.key]; if (!el) continue; const done = opt.isDone && opt.isDone(s.key);
      v3.set(s.pos.x, s.pos.y + (s.kind === 'exit' ? 9 : s.kind === 'person' ? 4.4 : 2.6), s.pos.z).project(camera); const dist = Math.hypot(P.x - s.pos.x, P.z - s.pos.z);
      const vis = v3.z < 1 && Math.abs(v3.x) < 1.1 && v3.y < 1.1 && !done && (dev.far || (dist < (pal === PN ? 45 : 130) && !(s.kind === 'hazard' && pal === PN)));
      el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis ? 'auto' : 'none';
      el.style.transform = `translate(${((v3.x + 1) / 2 * r.width).toFixed(0)}px,${((1 - v3.y) / 2 * r.height).toFixed(0)}px) translate(-50%,-100%)`; }
  }
  let transitioning = false;
  requestAnimationFrame(tick);
  return {
    slots, size: S,
    debug() { return { P: [P.x, P.y, P.z].map(v => +v.toFixed(1)), target: target && [target.x, target.z].map(v => +v.toFixed(1)), paused, slots: slots.map(s => [s.key, +s.pos.x.toFixed(0), +s.pos.z.toFixed(0), +Math.hypot(P.x - s.pos.x, P.z - s.pos.z).toFixed(0)]) }; },
    devChanged() { setInks(dayFrac, pal === PN); },
    teleport(key) { const s = slots.find(q => q.key === key); if (!s) return; P.set(s.pos.x + 3, hAt(s.pos.x + 3, s.pos.z + 3), s.pos.z + 3); target = null; near.delete(key); },
    walkToSlot(key) { const s = slots.find(q => q.key === key); if (!s) return; near.delete(key); walkTo(s.pos.x, s.pos.z); },
    pause(v) { paused = v; if (v) target = null; },
    release(key) { /* step back out of a slot's circle so declining doesn't re-ask at once */ near.add(key); },
    hide(key) { if (marks[key]) marks[key].visible = false; },
    setDay(frac, night) { dayFrac = frac; setInks(frac, night); },
    setStorm(p, on) { stormP = clamp(p, 0, 1); storm.visible = !!on; setInks(dayFrac, pal === PN); },
    flash() { if (RM) return; post.uniforms.fade.value = .7; },
    /* into a sitting: the inks slide out of register and the land drains to one ink */
    misregister(ms = 750) { transitioning = true; return new Promise(res => { const t0 = performance.now(); const go = now => { const k = Math.min(1, (now - t0) / (RM ? 1 : ms)), e = k * k;
      post.uniforms.offs.value.forEach((v, i) => v.set(offs0[i].x + (i ? (i % 2 ? 1 : -1) * e * 42 : 0), offs0[i].y + (i ? (i > 2 ? 1 : -1) * e * 26 : 0)));
      post.uniforms.fade.value = Math.max(0, (k - .55) / .45); if (k < 1) requestAnimationFrame(go); else res(); }; requestAnimationFrame(go); }); },
    destroy() { alive = false; ro.disconnect(); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); renderer.dispose(); renderer.forceContextLoss(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); },
  };
}
root.HWANDER = { mount };
})(typeof window !== 'undefined' ? window : globalThis);
