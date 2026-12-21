/* The print pass for the 3D country: the five inks and halftone from walk.js, plus a pen line.
   The line is found in the depth of the scene. Over any flat surface 1/depth changes evenly across the screen, so
   where it doesn't (an edge, a crease, someone standing in front of a hill) there's a contour, and it gets inked:
   heavier up close, broken by the paper's tooth, wandering a little and redrawn six times a second like a hand would.
   A material that shouldn't be outlined (grass) writes alpha 0; see HINK.noLine.
   Uses Three.js r128 and HWALK. Exposes window.HINK. */
(function (root) {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (THREE, a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function frag(base) {
  return base.replace('varying vec2 vUv;', `varying vec2 vUv;uniform sampler2D tDepth;uniform float line,boil,lineFar,dpr;uniform vec2 clip;
  float inv(vec2 uv){return 1./clip.x-texture2D(tDepth,uv).x*(1./clip.x-1./clip.y);}
  float contour(vec2 uv){
    vec2 px=uv*res;vec2 n=texture2D(tTooth,px/(1400.*dpr)+boil*.137).aa;n.y=texture2D(tTooth,px.yx/(1100.*dpr)+boil*.311).a;
    uv+=(n-.5)*1.3*dpr/res;
    float c=inv(uv),z=1./max(c,1e-5);vec2 w=clamp(17./z,.75,1.9)*dpr/res;
    float l=inv(uv-vec2(w.x,0.)),r=inv(uv+vec2(w.x,0.)),d=inv(uv-vec2(0.,w.y)),u=inv(uv+vec2(0.,w.y));
    float near=max(c,max(max(l,r),max(d,u)));
    float e=max(abs(l+r-2.*c),abs(d+u-2.*c))/near;
    float m=texture2D(tScene,uv).a;if(l>=near)m=texture2D(tScene,uv-vec2(w.x,0.)).a;if(r>=near)m=texture2D(tScene,uv+vec2(w.x,0.)).a;if(d>=near)m=texture2D(tScene,uv-vec2(0.,w.y)).a;if(u>=near)m=texture2D(tScene,uv+vec2(0.,w.y)).a;
    float zn=1./near;float pen=.82+.36*(n.x-.3);
    return smoothstep(.035,.11,e)*m*pen*exp(-max(0.,zn-6.)/lineFar);}`)
    .replace('col=mix(col,col*(.78', 'if(line>0.){float L=clamp(contour(vUv)*line,0.,1.);col=mix(col,inks[4],L);}\n    col=mix(col,col*(.78');
}

/* make(renderer, {camera, seed, light}): draws a scene through the press */
function make(THREE, renderer, opt) {
  const HW = root.HWALK, R = HW.rng(opt.seed || 1), P0 = HW.INKS[opt.light] || HW.INKS.day, PG = HW.INKS.gold, PN = HW.INKS.night;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tooth = new THREE.CanvasTexture(HW.toothCanvas()); tooth.wrapS = tooth.wrapT = THREE.RepeatWrapping;
  const offs0 = [0, 1, 2, 3, 4].map(i => new THREE.Vector2(i ? (R() - .5) * 3 : 0, i ? (R() - .5) * 3 : 0));
  const u = { tScene: { value: null }, tPaper: { value: null }, tTooth: { value: tooth }, tDepth: { value: null }, res: { value: new THREE.Vector2(1, 1) }, inks: { value: P0.inks.map(c => new THREE.Color(c)) }, clip: { value: new THREE.Vector2(.3, 1000) }, line: { value: 1 }, boil: { value: 0 }, lineFar: { value: 55 }, dpr: { value: 1 },
    th: { value: [.08, .3, .5, .68, .86] }, offs: { value: offs0.map(v => v.clone()) }, angles: { value: [.26, 1.31, 0, .79, .52] }, soft: { value: .09 }, cell: { value: 4.5 }, invert: { value: 0 }, tooth: { value: .35 }, fade: { value: 1 }, spotCol: { value: new THREE.Color(P0.spot) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag(HW.FRAG) });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  let rt = null, paperT = null, key = '', pal = P0;
  const api = {
    uniforms: u, get pal() { return pal; }, get night() { return pal === PN; },
    resize(w, h, dpr) {
      if (rt) { rt.depthTexture.dispose(); rt.dispose(); }
      rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
      u.tScene.value = rt.texture; u.tDepth.value = rt.depthTexture; u.res.value.set(w, h); u.cell.value = 4.5 * dpr; u.dpr.value = dpr; key = ''; api.paper(w, h);
    },
    paper(w = u.res.value.x, h = u.res.value.y) { const k = pal.paper.join() + w; if (k === key) return; key = k; if (paperT) paperT.dispose(); paperT = new THREE.CanvasTexture(HW.paperCanvas(Math.min(1024, w), Math.min(1600, h), pal.paper, opt.seed || 1)); u.tPaper.value = paperT; },
    /* the hour: from the starting light through gold to night. f: daylight left, 1..0. Returns the sky color */
    hour(f, night, storm = 0) {
      const t = night ? 1 : clamp(1 - f, 0, 1), k = night ? 1 : clamp((t - .25) / .5, 0, 1); pal = night ? PN : k > .5 ? PG : P0;
      for (let i = 0; i < 5; i++) u.inks.value[i].copy(night ? new THREE.Color(PN.inks[i]) : mix(THREE, P0.inks[i], PG.inks[i], k));
      u.spotCol.value.set(pal.spot); u.invert.value = night ? 1 : 0; u.th.value = night ? [.06, .16, .3, .5, .74] : [.08, .3, .5, .68, .86]; u.lineFar.value = night ? 16 : 55 - storm * 25; api.paper();
      return { k, sky: night ? new THREE.Color(.05, .07, .13) : mix(THREE, '#ece6da', '#e8c79a', k).lerp(new THREE.Color(.42, .42, .42), storm * .55) };
    },
    render(world, camera, now = 0) {
      u.clip.value.set(camera.near, camera.far); if (!RM) u.boil.value = Math.floor(now / 170) % 7;
      renderer.setRenderTarget(rt); renderer.render(world, camera); renderer.setRenderTarget(null); renderer.render(scene, cam);
    },
    slip(e) { u.offs.value.forEach((v, i) => v.set(offs0[i].x + (i ? (i % 2 ? 1 : -1) * e * 42 : 0), offs0[i].y + (i ? (i > 2 ? 1 : -1) * e * 26 : 0))); },   // the inks out of register
    dispose() { if (rt) { rt.depthTexture.dispose(); rt.dispose(); } if (paperT) paperT.dispose(); tooth.dispose(); mat.dispose(); },
  };
  return api;
}
/* leave this material out of the pen line (grass, rain) */
function noLine(m, amount = 0) { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev && prev.call(m, s, r); s.fragmentShader = s.fragmentShader.replace(/}\s*$/, `gl_FragColor.a=${amount.toFixed(2)};}`); }; return m; }

root.HINK = { make, noLine };
})(typeof window !== 'undefined' ? window : globalThis);
