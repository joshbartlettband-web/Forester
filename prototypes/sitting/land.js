/* The country itself: ground, sky and everything that grows, for the Wander (wander.js).
   ground  the terrain from Blender keeps its own shading; on top of it go worn wheel tracks along the paths, sand
           ripples, crop rows, needle litter, wet banks, and the shadows of clouds passing over.
   sky     clouds that drift, a low sun, a moon and stars, a storm that builds in the west, and the far country
           beyond the edge of the patch, in the outline of that part of the state.
   plants  what grows where. Trees and yucca stand where Blender put them; the rest is sown fresh each walk from SOWN.
           Detailed models near you, light ones far off, all from wander/flora.glb (tools/blender/halsey_flora.py).
   Gray only, like everything in the scene: inkpass.js decides the inks. Uses Three.js r128. Exposes window.HLAND. */
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), T2 = Math.PI * 2;

/* ground: which marks the land carries. far: the horizon [height, bumpiness, how ragged with trees] */
const LAND = {
  forest: { litter: 1, far: [.030, 1.2, 1] }, sandhills: { sand: 1, far: [.055, 2.2, .06] }, loup: { far: [.050, 1.4, .35] },
  platte: { far: [.016, .8, .8] }, pivots: { rows: 1, far: [.012, .5, .45] }, bluffs: { litter: .5, far: [.070, 1.7, .7] },
  pineridge: { litter: .6, strata: .7, far: [.085, 2.6, .8] }, shortgrass: { strata: 1, crack: .6, far: [.060, 3.4, 0] }, niobrara: { litter: .5, strata: .5, far: [.060, 1.5, .8] },
  rainwater: { crack: 1, far: [.010, .4, .4] }, loess: { steps: 1, far: [.075, 2.4, .3] }, saline: { crack: 1, far: [.014, .7, .6] } };
/* sown each walk: [plant, how many, where]. clump: grows in patches of about that many; near: only within that many
   meters of the path; wet: at the water's edge; sand: on open sand; bare: only where nothing else will grow (clay, salt, burned
   ground); field: planted in rows, off the path */
const SOWN = {
  forest: [['seedling', 90, { rows: 2.4, near: 26 }], ['stump', 26, {}], ['log', 16, {}], ['coneflower', 60, { clump: 5, near: 14 }], ['bluestem', 90, { clump: 4 }]],
  sandhills: [['bluestem', 240, { clump: 6 }], ['sunflower', 190, { clump: 7, near: 22 }], ['penstemon', 60, { clump: 4, sand: 1 }], ['pricklypear', 60, { clump: 3 }]],
  loup: [['cattail', 200, { clump: 9, wet: 1 }], ['milkweed', 110, { clump: 5, near: 26 }], ['bluestem', 220, { clump: 6 }], ['coneflower', 110, { clump: 6, near: 18 }], ['stone', 26, {}]],
  platte: [['cattail', 260, { clump: 10, wet: 1 }], ['bluestem', 260, { clump: 7 }], ['milkweed', 90, { clump: 5, near: 26 }], ['log', 14, { wet: 1 }]],
  pivots: [['corn', 1500, { field: 1 }], ['sunflower', 150, { clump: 7, near: 8 }], ['bale', 20, {}], ['milkweed', 60, { clump: 4, near: 10 }]],
  bluffs: [['bluestem', 260, { clump: 7 }], ['coneflower', 150, { clump: 7, near: 20 }], ['milkweed', 70, { clump: 4 }], ['log', 26, {}], ['stone', 40, { clump: 2 }]],
  pineridge: [['bluestem', 150, { clump: 5 }], ['yucca', 60, { clump: 3 }], ['slab', 46, { clump: 2 }], ['log', 34, {}], ['seedling', 60, { clump: 5, near: 30 }], ['coneflower', 60, { clump: 5, near: 16 }]],
  shortgrass: [['mound', 40, { clump: 5, near: 34 }], ['pricklypear', 120, { clump: 4 }], ['slab', 44, { clump: 2 }], ['stone', 60, { clump: 3 }]],
  niobrara: [['fern', 260, { clump: 9 }], ['cattail', 90, { clump: 7, wet: 1 }], ['bluestem', 140, { clump: 5 }], ['stone', 70, { clump: 3 }], ['log', 24, {}], ['coneflower', 60, { clump: 5, near: 16 }]],
  rainwater: [['cattail', 420, { clump: 11, wet: 1 }], ['corn', 620, { field: 1 }], ['milkweed', 80, { clump: 5, near: 26 }], ['sunflower', 90, { clump: 6, near: 16 }], ['bluestem', 140, { clump: 6 }]],
  loess: [['bluestem', 240, { clump: 6 }], ['yucca', 80, { clump: 3 }], ['sunflower', 80, { clump: 5, near: 20 }], ['stump', 34, {}], ['log', 16, { bare: 1 }], ['bluestem', 26, { bare: 1 }]],
  saline: [['saltwort', 460, { clump: 12, bare: 1 }], ['cattail', 160, { clump: 9, wet: 1 }], ['bluestem', 200, { clump: 6 }], ['milkweed', 60, { clump: 4, near: 20 }], ['sunflower', 60, { clump: 5, near: 14 }]] };
const FENCED = { sandhills: ['fence'], loup: ['fence'], pivots: ['fence', 'poles'], shortgrass: ['fence'], rainwater: ['fence', 'poles'], loess: ['fence'], saline: ['poles'] };
/* how far off each thing is drawn, in meters: [detailed, at all] */
const REACH = { tree: [21, 215], yucca: [0, 52], corn: [0, 21], bale: [0, 130], stone: [0, 60], log: [0, 70], stump: [0, 55], crane: [0, 130], fencepost: [0, 95], pole: [0, 215], farmstead: [0, 400], mound: [0, 75], slab: [0, 90], sage: [0, 60], herb: [0, 38] };
const TREE = { pine: 1, cedar: 1, cottonwood: 1, oak: 1, birch: 1, snag: 1 };

const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}`;
/* the shadow of a cloud passing over: 0 in the sun, 1 under it */
const SHADE = `float cloudOver(vec2 w,float t){vec2 q=(w-vec2(t*2.2,t*.8))*.019;return smoothstep(.22,.42,sin(q.x+sin(q.y*1.7)*1.3)*sin(q.y*1.3+sin(q.x*.9)*1.1));}`;

let THREE, kit = null;
/* the plant kit, once per visit; a failed download is tried again next walk */
function load(loader) { return kit || (kit = loader('wander/flora.glb').then(g => { const m = {}; g.scene.traverse(o => { if (o.isMesh) m[o.name.replace(/\W/g, '')] = o.geometry; }); return m; }).catch(e => { kit = null; throw e; })); }

/* how far each spot is from the edge of the path (inside is negative), painted from the path ribbons */
function pathMap(paths, S, N = 512) {
  const half = S / 2, C = S / N, inn = new Uint8Array(N * N), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const m of paths) { const q = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : q.count;
    for (let i = 0; i < n; i += 3) { v.forEach((p, k) => p.fromBufferAttribute(q, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld)); const [a, b, c] = v.map(p => [(p.x + half) / C - .5, (p.z + half) / C - .5]), D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) { const s = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / D, t = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / D; if (s > -.02 && t > -.02 && s + t < 1.02) inn[y * N + x] = 1; } } }
  const spread = want => { const d = new Float32Array(N * N); for (let i = 0; i < d.length; i++) d[i] = inn[i] === want ? 0 : 1e6; const r2 = Math.SQRT2;
    const at = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 1e6 : d[y * N + x];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x; d[k] = Math.min(d[k], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + r2, at(x + 1, y - 1) + r2); }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const k = y * N + x; d[k] = Math.min(d[k], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + r2, at(x - 1, y + 1) + r2); } return d; };
  const out = spread(1), ins = spread(0), sd = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
  for (let i = 0; i < sd.length; i++) sd[i] = (out[i] > 0 ? out[i] - .5 : .5 - ins[i]) * C;
  const tmp = new Float32Array(N * N), W = [.06, .24, .40, .24, .06];      // soften the steps of the grid
  for (const [from, to, dx, dy] of [[sd, tmp, 1, 0], [tmp, sd, 0, 1], [sd, tmp, 1, 0], [tmp, sd, 0, 1]]) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let q = 0; for (let k = -2; k <= 2; k++) q += W[k + 2] * from[clamp(y + k * dy, 0, N - 1) * N + clamp(x + k * dx, 0, N - 1)]; to[y * N + x] = q; }
  for (let i = 0; i < sd.length; i++) { px[i * 4] = clamp(127.5 + sd[i] * 32, 0, 255); px[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, at: (x, z) => sd[clamp((z + half) / C | 0, 0, N - 1) * N + clamp((x + half) / C | 0, 0, N - 1)] };
}

/* world position and normal (and, through U.cam, the camera: r128 doesn't tell a Lambert material where it is), handed to the fragment shader */
const pass = (s, extra = '') => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW,vN3;void main() {').replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra}vW=(modelMatrix*vec4(transformed,1.)).xyz;vN3=normalize(mat3(modelMatrix)*normal);`); };

function groundMaterial(U, map, S, water, biome) { const L = LAND[biome] || {}, f = n => Number(n || 0).toFixed(2);
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uT = U.t; s.uniforms.uCam = U.cam; s.uniforms.uShade = U.shade; s.uniforms.uMap = { value: map.tex }; pass(s);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vW,vN3;uniform vec3 uCam;uniform float uT,uShade;uniform sampler2D uMap;${NOISE}${SHADE}
      float land(float g,float bare){vec2 w=vW.xz;float far=length(vW-uCam),near=1.-smoothstep(9.,34.,far),mid=1.-smoothstep(45.,110.,far);
        float sd=(texture2D(uMap,w/${S.toFixed(1)}+.5).r-.5)*7.97,slope=1.-normalize(vN3).y,n1=vn(w*.11),n2=vn(w*.75);
        g*=.86+.28*n1;
        float sand=${f(L.sand)}*smoothstep(.020,.050,slope);
        g=mix(g,.88,sand*.8);g-=sand*near*.13*smoothstep(.1,.8,sin(dot(w,vec2(3.9,7.2))+n2*4.+n1*9.));
        float rows=${f(L.rows)};if(rows>0.){vec2 q=step(.5,fract((floor(w.x/62.)+floor(w.y/54.))*.5))>.5?w.yx:w;float pass_=step(.5,fract(q.x/18.));g*=1.+rows*mid*(pass_*.20-.10);float r=abs(fract(q.x/.76)-.5)*2.;g*=1.-rows*near*.34*smoothstep(.45,.75,r)*(.6+.6*vn(q*vec2(1.3,5.)));}
        float lit=${f(L.litter)};g*=1.-lit*near*.20*step(.62,vn(w*vec2(5.,2.3)+n2*3.));
        /* bare ground: clay in its beds, mud and salt in their cracks, a burn in its ash */
        float beds=${f(L.strata)}*smoothstep(.06,.20,slope)*max(bare,.35+.65*smoothstep(.12,.3,slope));if(beds>0.){float h=vW.y+n1*.55+(n2-.5)*.10;float b=fract(h*.62),thin=fract(h*1.9+.3);g=mix(g,.86-.34*smoothstep(.46,.54,b)+.16*step(.80,thin)-.10*near*step(.6,vn(vec2(dot(w,vec2(1.,1.)),h*.4)*3.)),beds*.85);}
        float cr=${f(L.crack)}*bare*near;if(cr>0.){vec2 q=w*1.25+vec2(n2,n1)*.5,i0=floor(q),f0=fract(q);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),pt=o+vec2(h2(i0+o),h2(i0+o+31.))*.8+.1-f0;float dd=dot(pt,pt);if(dd<d1){d2=d1;d1=dd;}else if(dd<d2)d2=dd;}g-=cr*.34*(1.-smoothstep(.02,.10,sqrt(d2)-sqrt(d1)));}
        float cat=${f(L.steps)}*(1.-bare)*smoothstep(.16,.30,slope)*mid;if(cat>0.){float h=fract(vW.y*1.25+n1*.9);g*=1.-cat*(.30*smoothstep(.62,.74,h)*(1.-smoothstep(.88,.98,h)));}
        /* tufts too far off to stand up: a scatter of short marks */
        vec2 c=w/1.35,ci=floor(c),cf=fract(c)-.5;float hh=h2(ci);cf-=vec2(h2(ci+7.),h2(ci+13.))*.5-.25;g*=1.-(1.-sand)*(1.-bare)*(1.-rows*.8)*mid*smoothstep(12.,26.,far)*.36*step(.42,hh)*(1.-smoothstep(.10,.20,length(cf*vec2(.7,1.3))));
        /* the road: two worn tracks with grass between, ragged at the edges */
        float e=sd+(vn(w*.33)-.5)*.8+(vn(w*2.6)-.5)*.40*near,worn=1.-smoothstep(-.20,.40,e),crown=1.-smoothstep(-1.38,-1.02,sd+(vn(w*1.7)-.5)*.22);
        float road=.90-.10*n2-near*.16*step(.70,vn(w*6.5));road=mix(road,g*.94,crown*.72);
        g=mix(g*(1.-.20*(1.-smoothstep(.2,1.5,e))),road,worn);
        /* wet ground along the water */
        float up=vW.y-(${f(water)});g=mix(g,.42,(1.-smoothstep(.02,.34,up+(n2-.5)*.2))*.85);g-=(1.-smoothstep(.3,1.1,up))*near*.10*smoothstep(.2,.8,sin(up*26.+n2*4.));
        return clamp(g,.04,1.)*(1.-.30*uShade*cloudOver(w,uT));}
      void main() {`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=vec3(land(diffuseColor.r,clamp(1.-diffuseColor.b/max(diffuseColor.r,.01),0.,1.)));'); };
  return m; }

function waterMaterial(U) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uT = U.t; s.uniforms.uCam = U.cam; s.uniforms.uShade = U.shade; pass(s);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vW,vN3;uniform vec3 uCam;uniform float uT,uShade;${NOISE}${SHADE}void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 v=normalize(uCam-vW);vec2 w=vW.xz;float graze=pow(1.-abs(v.y),2.2),a=vn(w*vec2(.55,.16)+vec2(uT*.12,uT*.55)),b=vn(w*vec2(1.9,.42)+vec2(-uT*.25,uT*.9));
       float g=mix(.46,.90,graze);g-=.26*smoothstep(.55,.72,a)*(1.-graze*.6);g+=.34*smoothstep(.70,.80,b*.6+a*.4);diffuseColor.rgb=vec3(g*(1.-.2*uShade*cloudOver(w,uT)));}`); };
  return m; }

/* leaves and stems: they lean with the gusts, and no two plants are the same tone */
function plantMaterial(U, tree, reach) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uT = U.t; s.uniforms.uCam = U.cam; s.uniforms.uWind = U.wind; s.uniforms.uShade = U.shade;
    s.vertexShader = s.vertexShader.replace('void main() {', `uniform vec3 uCam;uniform float uT,uWind,uShade;varying float vTone;varying vec3 vP;${SHADE}void main() {`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {vec2 o=instanceMatrix[3].xz;float sz=length(instanceMatrix[1].xyz),y=max(0.,transformed.y),k=fract(sin(dot(floor(o*10.),vec2(12.98,78.23)))*43758.5);
       float gust=pow(.5+.5*sin(dot(o,vec2(.12,.05))-uT*1.5+sin(o.y*.07)*1.4),3.);float d=(${tree ? '.0012*y*y*(1.+2.6*gust+.5*sin(uT*1.7+k*6.3))+.03*step(3.,y)*sin(uT*3.1+transformed.x*2.+transformed.z*3.)' : '.10*y*y*(.5+2.2*gust+.5*sin(uT*2.6+k*6.3))'})*uWind;
       transformed+=(vec3(.94,0.,.34)*mat3(instanceMatrix))/(sz*sz)*d;
       ${tree ? '' : `transformed*=1.-smoothstep(${(reach * .78).toFixed(1)},${reach.toFixed(1)},distance(o,uCam.xz));`}
       vTone=(.80+.42*k)*(1.-.28*uShade*cloudOver(o,uT));}
      vP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
      vTone=1.;vP=vec3(0.);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vTone;varying vec3 vP;uniform vec3 uCam;void main() {${tree ? 'if(distance(vP,uCam)<5.4)discard;' : ''}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTone;'); /* nothing grows between you and the camera */ };
  m.customProgramCacheKey = () => 'plant' + (tree ? 'T' : 'h' + reach); return m; }

/* ---------- the sky ---------- */
function sky(scene, U, biome, seed) { const far = (LAND[biome] || LAND.loup).far;
  const u = { uT: U.t, uV: { value: new THREE.Matrix4() }, uF: { value: new THREE.Vector2(1, 1) }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uGold: { value: 0 }, uNight: { value: 0 }, uStorm: { value: 0 }, uSeed: { value: (seed % 97) * 1.7 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'uniform mat4 uV;uniform vec2 uF;varying vec3 vD;void main(){vD=mat3(uV)*vec3(position.xy*uF,-1.);gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `uniform vec3 uSky,uSun;uniform float uT,uGold,uNight,uStorm,uSeed;varying vec3 vD;${NOISE}
      float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+9.)*.17;}
      float ridge(vec2 a,float k){return fb(a*${far[1].toFixed(2)}*(3.+k*2.)+uSeed+k*17.);}
      void main(){vec3 d=normalize(vD);float e=d.y;vec3 c=uSky*(1.-.34*uStorm);vec2 a=normalize(d.xz+1e-5);
        if(uNight<.5){c*=1.-mix(.30,.20,uGold)*smoothstep(.06,.50,e);
          float s=acos(clamp(dot(d,uSun),-1.,1.));c=mix(c,vec3(1.,.97,.86),(1.-smoothstep(.06,.34+.2*uGold,s))*.7*(1.-uStorm));
          float disc=(1.-smoothstep(.046,.050,s))*(1.-uStorm);c=mix(c,vec3(1.,.86,.22),disc);}
        else{vec2 q=vec2(atan(d.x,-d.z)*34.,e*40.),i=floor(q),f=fract(q)-.5;float h=h2(i+uSeed);vec2 o=(vec2(h2(i+3.),h2(i+5.))-.5)*.6;float tw=.75+.25*sin(uT*(1.+h*3.)+h*40.);
          float band=smoothstep(.35,.0,abs(dot(d,normalize(vec3(.62,.35,.45)))))*fb(d.xy*7.+4.);c+=band*.16;c+=step(.80-band*.25,h)*(1.-smoothstep(.03,.05+h*.06,length((f-o)*vec2(max(.3,1.-e*.6),1.))))*tw*(1.-uStorm);
          vec3 M=normalize(vec3(.30,.34,-.86));float r=acos(clamp(dot(d,M),-1.,1.));c+=(1.-smoothstep(.0,.30,r))*.11;c=mix(c,vec3(.98)-vec3(.35)*smoothstep(.5,.6,fb(d.xy*42.)),1.-smoothstep(.050,.054,r));}
        /* fair-weather clouds: white on top, flat and shaded beneath */
        if(e>.015){vec2 p=d.xz/(e+.16)*1.05+vec2(-uT*.010,uT*.003)+uSeed;float n=fb(p),up=fb(p+a*.16),cover=.545-uStorm*.24;float puff=smoothstep(cover,cover+.035,n)*smoothstep(.015,.07,e);
          float under=smoothstep(-.02,.13,up-n+.03),rim=puff*(1.-smoothstep(cover+.03,cover+.055,n));vec3 cl=uNight<.5?mix(vec3(1.),vec3(.66),under*.8)*(1.-uStorm*(.35+.3*under))-rim*.16:vec3(.17-under*.08);c=mix(c,cl,puff*(uNight<.5?.94:.85));}
        /* the storm: a wall in the west, coming over */
        if(uStorm>0.){float w=fb(vec2(atan(d.z,-d.x)*2.6,e*4.)+vec2(uT*.05,0.)+uSeed),front=-a.x*.75+.25+uStorm*.9-e*1.1+w*.55;float wall=smoothstep(.80,1.05,front);c=mix(c,uNight<.5?vec3(.20+.34*w):vec3(.02+.07*w),wall*.92*min(1.,uStorm*2.));}
        /* the country beyond */
        for(int k=2;k>=0;k--){float K=float(k),H=${far[0].toFixed(3)}*(.45+K*.42)*(.35+1.25*ridge(a,K))-.004;if(k==0)H+=${(far[2] * .016).toFixed(4)}*pow(vn(a*vec2(90.)+uSeed),1.5);if(e<H)c=uNight<.5?uSky*(.84-.13*(2.-K)-.07*uGold)*(1.-uStorm*.12):uSky*(.72-.2*(2.-K));}
        gl_FragColor=vec4(c,0.);}` });
  const g = new THREE.PlaneGeometry(2, 2), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);
  return { u, follow(cam) { const t = Math.tan(cam.fov * Math.PI / 360); u.uF.value.set(t * cam.aspect, t); u.uV.value.copy(cam.matrixWorld); } }; }

/* ---------- planting ---------- */
async function plant(o) { const { scene, U, R, biome, S, hAt, map, slots, water, given, loader, bareAt = () => 0, solid = [] } = o, G = await load(loader), half = S / 2, items = {}, wires = [];
  const add = (k, x, z, s, yaw) => (items[k] = items[k] || []).push({ x, z, y: hAt(x, z), s: s ?? .8 + R() * .5, yaw: yaw ?? R() * T2, v: R() < .5 ? 0 : 1 });
  const slope = (x, z) => Math.hypot(hAt(x + 1, z) - hAt(x - 1, z), hAt(x, z + 1) - hAt(x, z - 1)) / 2, clear = (x, z, r) => Math.abs(x) < half - 3 && Math.abs(z) < half - 3 && slots.every(s => Math.hypot(s.pos.x - x, s.pos.z - z) > r);
  for (const k in given) { const p = given[k]; for (let i = 0; i < p.length; i += 5) add(k, p[i], -p[i + 1], p[i + 4], p[i + 3]); }
  for (const [k, n, w] of SOWN[biome] || []) {
    if (w.field) { const x0 = map.at(24, 10) > 8 ? 9 : -46, z0 = -34; let c = 0; for (let x = x0; x < x0 + 56 && c < n; x += 1.52) for (let z = z0; z < z0 + 62 && c < n; z += 1.15) if (map.at(x, z) > 3.4 && clear(x, z, 7.5)) { c++; add(k, x + (R() - .5) * .12, z + (R() - .5) * .2, .82 + R() * .3); } continue; }
    let left = n; for (let q = 0; q < n * 14 && left > 0; q++) { let x = (R() - .5) * (S - 8), z = (R() - .5) * (S - 8); if (w.rows) x = Math.round(x / w.rows) * w.rows + (R() - .5) * .3; const m = w.clump ? 1 + Math.floor(R() * w.clump * 1.6) : 1, sp = w.clump ? 1.1 + m * .22 : 0;
      for (let j = 0; j < m && left > 0; j++) { const a = R() * T2, d = Math.sqrt(R()) * sp, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, sd = map.at(px, pz), up = hAt(px, pz) - water;
        if (sd < (k === 'log' || k === 'bale' || k === 'stone' ? 2 : .55) || (w.near && sd > w.near) || !clear(px, pz, 3.2) || (w.wet ? up < -.12 || up > .75 : up < .3) || (w.sand ? slope(px, pz) < .19 : slope(px, pz) > .55) || (w.bare ? bareAt(px, pz) < .6 : !w.wet && k !== 'slab' && k !== 'stone' && bareAt(px, pz) > .35)) continue; add(k, px, pz); left--; } } }
  /* fences and line poles, from edge to edge, with a gap where the road goes through */
  for (const kind of FENCED[biome] || []) { const pole = kind === 'poles', gap = pole ? 34 : 4.2, k = pole ? 'pole' : 'fencepost', tops = pole ? [8.3] : [.45, .8, 1.15], along = pole ? half - 14 : 10 + R() * 16, tilt = (R() - .5) * .12; let last = null;
    for (let t = -half + 5; t < half - 4; t += gap) { const x = pole ? along : t, z = pole ? t : along + t * tilt; if (map.at(x, z) < (pole ? 2 : 1.6) || !clear(x, z, pole ? 3 : 5) || hAt(x, z) < water + .2) { last = pole ? last : null; continue; } const yaw = pole ? 0 : R() * T2; add(k, x, z, 1, yaw); const p = [x, hAt(x, z), z];
      if (last) for (const h of tops) for (const dx of pole ? [-.95, 0, .95] : [0]) { let q = [last[0] + dx, last[1] + h, last[2]]; const N = pole ? 7 : 1; for (let i = 1; i <= N; i++) { const f = i / N, sag = pole ? -Math.sin(f * Math.PI) * 1.1 : 0, r = [last[0] + (p[0] - last[0]) * f + dx, last[1] + (p[1] - last[1]) * f + h + sag, last[2] + (p[2] - last[2]) * f]; wires.push(...q, ...r); q = r; } } last = p; } }
  if (biome === 'pivots') for (const [x, z] of [[-half + 26, -half + 30], [half - 40, half - 44]]) if (clear(x, z, 16) && map.at(x, z) > 14) add('farmstead', x, z, 1, R() * T2);
  if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const l = new THREE.LineSegments(g, root.HINK.noLine(new THREE.LineBasicMaterial({ color: 0x1c1c1c }))); scene.add(l); }

  /* one instanced mesh per model; which plants are in it is worked out again as you move */
  const kinds = [], proxy = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3(), mats = { tree: plantMaterial(U, true, 0) };
  const inst = (geo, mat, n, cast, get) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = get; m.count = 0; scene.add(m); return m; };
  for (const k in items) { const n = items[k].length, tree = !!TREE[k], [near, far] = REACH[k] || (tree ? REACH.tree : REACH.herb), stiff = ['bale', 'stone', 'log', 'stump', 'fencepost', 'pole', 'farmstead', 'mound', 'slab'].includes(k); if (!G[k + '0']) continue;
    const mat = tree ? mats.tree : stiff ? (mats.stiff = mats.stiff || plantMaterial({ ...U, wind: { value: 0 } }, true, 0)) : (mats[far] = mats[far] || plantMaterial(U, false, far));
    kinds.push(tree ? { k, tree, near, far, list: items[k], m: [inst(G[k + '0'], mat, n, false, false), inst(G[k + '1'], mat, n, false, false), inst(G[k + 'far'], mat, n, false, false), inst(G[k + 'far'], proxy, n, true, false)] } : { k, near, far, list: items[k], m: [inst(G[k + '0'], mat, n, stiff || k === 'yucca', true)] }); }
  const trunks = [...solid]; for (const [k, w] of [['pine', .55], ['cedar', 1.15], ['cottonwood', .95], ['oak', .85], ['birch', .4], ['snag', .4]]) for (const p of items[k] || []) trunks.push([p.x, p.z, w * p.s]);
  let px = 1e9, pz = 0, pyaw = 0, pwide = 0;
  return { items, blocked: (x, z, ox, oz) => trunks.some(t => { const d = Math.hypot(t[0] - x, t[1] - z); return d < t[2] + .3 && d < Math.hypot(t[0] - ox, t[1] - oz); }),      // a trunk in the way (you can always walk out of one)
    counts: () => kinds.map(q => [q.k, q.m.map(m => m.count).join("+")].join(" ")), hide(k) { kinds.forEach(q => { if (q.k === k) { q.list = []; } }); px = 1e9; },
    update(P, yaw, wide, all) { if (Math.hypot(P.x - px, P.z - pz) < 2.5 && Math.abs(Math.atan2(Math.sin(yaw - pyaw), Math.cos(yaw - pyaw))) < .10 && wide === pwide) return; px = P.x; pz = P.z; pyaw = yaw; pwide = wide;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cx = P.x - fx * 6, cz = P.z - fz * 6, cone = all ? -2 : Math.cos(wide / 2 + .30);
      for (const q of kinds) { const c = [0, 0, 0, 0]; for (const p of q.list) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d > q.far + 8) continue; const seen = d < 9 || (dx * fx + dz * fz) / d > cone, casts = q.tree && d < 34; if (!seen && !casts) continue;
          M.compose(at.set(p.x, p.y - (q.tree ? .15 : .02), p.z), Q.setFromAxisAngle(UP, p.yaw), sc.setScalar(p.s)); if (seen) { const j = !q.tree ? 0 : d < q.near ? p.v : 2; q.m[j].setMatrixAt(c[j]++, M); } if (casts) q.m[3].setMatrixAt(c[3]++, M); }
        q.m.forEach((m, j) => { m.count = c[j]; m.visible = c[j] > 0; m.instanceMatrix.needsUpdate = true; }); } } }; }

/* the wheel of a windmill, hung on its tower and turning with the wind */
async function rotor(tower, material, loader) { const G = await load(loader), m = new THREE.Mesh(G.windmillrotor, material); m.position.set(0, 11, .62); m.castShadow = true; tower.add(m); return m; }

/* spring water coming down the face at the falls */
async function cascade(rock, U, loader) { const G = await load(loader), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uT = U.t; pass(s); s.vertexShader = s.vertexShader.replace('vN3=normalize(mat3(modelMatrix)*normal);', 'vN3=position;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vW,vN3;uniform float uT;${NOISE}void main() {`).replace('#include <color_fragment>', '#include <color_fragment>\n{float a=vn(vec2(vN3.x*7.,vN3.y*.55+uT*2.6)),b=vn(vec2(vN3.x*17.+3.,vN3.y*1.1+uT*4.2));if(a*.6+b*.4<.30)discard;diffuseColor.rgb=vec3(.74+.26*smoothstep(.36,.56,a*.55+b*.45));}'); };
  const w = new THREE.Mesh(G.fallswater, m); rock.add(w); return w; }

/* rock you can't walk through, in the landmark's own meters: [x, z, radius] (z is toward the path) */
const ROCK = { butte: [[0, -15, 8.6], [-6, -15, 6], [6, -15, 6]], falls: [[-6.4, -14, 6.4], [6.6, -14.2, 6.6], [0, -16.6, 6]], toadstool: [[-1.8, -6.2, 1.5], [2.9, -7.6, 1.2], [6.2, -5.4, .8], [-5.6, -4.4, 1.5]], burnline: [[-.4, -4.4, 1.2], [1.4, -4.4, 1.2], [3, -4.4, 1.1]] };

root.HLAND = { use(T) { THREE = T; }, load, pathMap, groundMaterial, waterMaterial, sky, plant, rotor, cascade, ROCK, LAND, SOWN, SHADE };
})(typeof window !== 'undefined' ? window : globalThis);
