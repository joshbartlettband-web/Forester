/* Animals that live in the Wander: wander/animals.glb (tools/blender/halsey_animals.py), and what they do all day.
   They graze, dance and doze on their own; walk up and each does what it does. Cranes and larks go up, pronghorn and
   hares run, prairie dogs go down their holes, a coyote trots off and looks back, bison turn to face you, a box turtle keeps on being a box turtle.
   None of them costs or pays anything: they're there to be seen. Uses Three.js r128 and HPEOPLE. window.HANIMALS */
(function (root) {
'use strict';
const URL_ = 'wander/animals.glb', T2 = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/* shy: how near you get before it minds. walk, run: meters a second. herd: how many together. does: what it does when left alone, with weights */
const KINDS = {
  crane: { fact: 'They dance to court, to keep a bond that lasts for life, and to talk to the flock. On the Platte in spring they fatten on corn left in the fields.', src: 'National Geographic; Audubon', label: 'Sandhill crane', height: 1.25, tone: 1, shy: 8, walk: .7, run: 9.5, flee: 'fly', herd: [4, 8], roam: 7, does: { peck: 5, idle: 3, walk: 4, dance: 2.2, call: 1 } },
  lark: { fact: 'The state bird since 1929. It nests on the ground under a dome of woven grass, sometimes with a grass tunnel for a front hall.', src: 'Nebraska statutes and Blue Book', label: 'Western meadowlark', height: .22, tone: 1, shy: 6, walk: 0, run: 8, flee: 'fly', herd: [1, 1], roam: 0, does: { peck: 3, idle: 2, call: 5 } },
  bison: { fact: 'Fort Niobrara’s herd began in January 1913 with six from a Nebraskan named Gilbert and two bulls from Yellowstone. About 350 live there now.', src: 'National Park Service; U.S. Fish and Wildlife Service', label: 'Bison', height: 1.65, tone: 1, shy: 9, walk: .8, run: 6, flee: 'face', herd: [3, 5], roam: 8, does: { graze: 7, idle: 3, walk: 2 } },
  coyote: { fact: 'At home in nearly every kind of Nebraska country. It wants nothing to do with you: attacks on people are very rare.', src: 'Outforia; Nebraska Game and Parks', label: 'Coyote', height: .85, tone: 1, shy: 20, walk: 1.5, run: 9, flee: 'run', herd: [1, 1], roam: 16, does: { walk: 5, idle: 3, howl: 1.2 } },
  hare: { fact: 'The ears are radiators: more blood through them on a hot day, less on a cold night. Found across Nebraska, mostly in the center and west.', src: 'NEBRASKAland Magazine; The Nature Conservancy', label: 'Black-tailed jackrabbit', height: .55, tone: 1, shy: 7, walk: 0, run: 10, flee: 'run', herd: [1, 2], roam: 0, does: { idle: 1 } },
  pronghorn: { fact: 'The fastest land animal in North America, near 60 miles an hour for half a mile. The Panhandle is its Nebraska stronghold.', src: 'National Park Service; Outforia', label: 'Pronghorn', height: 1.25, tone: 1, shy: 21, walk: 1.1, run: 12, flee: 'run', herd: [3, 4], roam: 9, does: { graze: 6, idle: 3, walk: 2 } },
  turtle: { fact: 'In winter it digs down, or borrows a burrow somebody else dug, and sleeps three to five months.', src: 'NEBRASKAland Magazine', label: 'Ornate box turtle', height: .09, tone: 1, shy: 0, walk: .07, run: 0, flee: 'none', herd: [1, 1], roam: 3, does: { walk: 4, idle: 3 } },
  sheep: { fact: 'A big ram’s horns can weigh 30 pounds, as much as all the bones in the rest of him.', src: 'National Wildlife Federation; National Park Service', label: 'Bighorn sheep', height: 1.25, tone: 1, shy: 15, walk: .8, run: 8, flee: 'run', herd: [2, 4], roam: 7, does: { graze: 5, idle: 4, walk: 2 } },
  dog: { fact: 'When one throws itself upright and yips, the others follow, down the whole town. One idea is that it’s testing how alert its neighbors are.', src: 'Royal Society; Scientific American', label: 'Black-tailed prairie dog', height: .34, tone: 1, shy: 9, walk: 0, run: 3.5, flee: 'dive', herd: [5, 8], roam: 0, does: { graze: 4, idle: 5, yip: 1.6 } },
  goose: { fact: 'White snow geese and dark “blue geese” were once thought to be two species. They’re one, in two colors.', src: 'U.S. Geological Survey; Missouri Department of Conservation', label: 'Snow goose', height: .66, tone: 1, shy: 11, walk: .5, run: 9, flee: 'fly', herd: [7, 10], roam: 6, does: { peck: 5, idle: 3, walk: 3, call: 1.5 } },
  owl: { fact: 'It lines its burrow with dung to bait beetles, and hisses like a rattlesnake at whatever looks in.', src: 'Nature (2004); Audubon', label: 'Burrowing owl', height: .27, tone: 1, shy: 7, walk: 0, run: 7, flee: 'fly', herd: [1, 3], roam: 0, does: { idle: 1 } },
};
/* who lives where */
const RANGE = {
  forest: ['coyote', 'hare', 'lark'], sandhills: ['pronghorn', 'lark', 'turtle', 'hare', 'bison'], loup: ['lark', 'coyote', 'turtle', 'hare'],
  platte: ['crane', 'crane', 'lark', 'coyote'], pivots: ['crane', 'lark', 'coyote', 'hare'], bluffs: ['coyote', 'lark'],
  pineridge: ['sheep', 'sheep', 'coyote', 'hare', 'lark'], shortgrass: ['dog', 'dog', 'owl', 'pronghorn', 'hare'], niobrara: ['bison', 'lark', 'coyote', 'turtle'], rainwater: ['goose', 'goose', 'lark', 'coyote'], loess: ['lark', 'coyote', 'turtle', 'hare'], saline: ['goose', 'lark', 'coyote'],
};
async function make(kind, seed = 1) {
  const K = KINDS[kind], kit = await root.HPEOPLE.load(URL_), r = root.HPEOPLE.rnd(seed), f = root.HPEOPLE.assemble(kit, [{ name: kind, tone: K.tone * (.92 + r() * .12) }]), pre = kind + '_';
  const { play, once, length } = f; f.play = (n, o) => play(pre + n, o); f.once = (n, t, d) => once(pre + n, t, d); f.length = n => length(pre + n); f.kind = kind; f.label = K.label;
  f.clips = Object.keys(kit.clips).filter(c => c.startsWith(pre)).map(c => c.slice(pre.length)); const s = .93 + r() * .14; f.group.scale.setScalar(s); f.height = K.height * s; f.group.rotation.order = 'YXZ'; return f;
}

/* an animal with somewhere to be. env: {hAt(x,z), wet(x,z), half} */
function live(f, env, x, z, r) {
  const K = KINDS[f.kind], g = f.group, home = { x, z }, names = Object.keys(K.does), sum = names.reduce((s, n) => s + K.does[n], 0); let st = 'calm', t = 0, head = r() * T2, to = null, alt = 0, turn = 0, slope = 0;
  const a = { f, get x() { return x; }, get z() { return z; }, get state() { return st; }, get gone() { return st === 'gone'; }, seen: false, busy: false };
  const face = (h, dt, k = 5) => { const d = ((h - head + Math.PI * 3) % T2) - Math.PI; head += clamp(d, -k * dt, k * dt); return Math.abs(d); };
  const pick = () => { let q = r() * sum, n = names[0]; for (const m of names) { q -= K.does[m]; if (q <= 0) { n = m; break; } } to = null; if (n === 'walk') { const b = r() * T2, d = 1 + r() * K.roam; to = { x: home.x + Math.sin(b) * d, z: home.z + Math.cos(b) * d }; if (env.wet(to.x, to.z) && f.kind !== 'crane') to = null; if (!to) n = names[0] === 'walk' ? 'idle' : names[0]; } t = n === 'dance' || n === 'call' || n === 'howl' || n === 'yip' ? f.length(n) * (n === 'dance' ? 1 + Math.floor(r() * 3) : 1) : 4 + r() * 7; f.play(n, { at: n === 'howl' || n === 'call' || n === 'yip' ? 0 : r(), fade: .5, speed: .9 + r() * .2 }); };
  const place = () => { const y = env.hAt(x, z), k = .4; slope += ((env.hAt(x + Math.sin(head) * k, z + Math.cos(head) * k) - y) / k - slope) * .1; g.position.set(x, y + alt, z); g.rotation.set(alt > .5 ? 0 : -Math.atan(clamp(slope, -.7, .7)) * .8, head, 0); };
  a.startle = P => { if (st !== 'calm' || K.flee === 'none' || K.flee === 'face') return; head += 0; const away = Math.atan2(x - P.x, z - P.z); turn = away + (r() - .5) * .9; st = K.flee; t = K.flee === 'fly' ? 40 : 2.5 + r() * 2.5; f.play(K.flee === 'dive' ? 'run' : K.flee, { fade: .18, at: r() }); if (st === 'dive') { turn = Math.atan2(home.x - x, home.z - z); t = .9; } };
  a.update = (dt, P) => {
    if (st === 'gone') return; const d = P ? Math.hypot(P.x - x, P.z - z) : 99; t -= dt;
    if (st === 'calm') { if (d < K.shy) { if (K.flee === 'face') { face(Math.atan2(P.x - x, P.z - z), dt, 1.6); if (f.clip !== 'bison_idle') f.play('idle', { fade: .4 }); t = Math.max(t, 1.5); } else if (K.flee !== 'none') { a.startle(P); a.spooked = true; } }
      else { if (t <= 0) pick(); if (to) { const q = face(Math.atan2(to.x - x, to.z - z), dt, 1.8); if (q < 1) { x += Math.sin(head) * K.walk * dt; z += Math.cos(head) * K.walk * dt; } if (Math.hypot(to.x - x, to.z - z) < .4) t = Math.min(t, 0); } } }
    else if (st === 'dive') { if (t > .35) { x += Math.sin(head) * K.run * dt * .6; z += Math.cos(head) * K.run * dt * .6; face(turn, dt, 9); } else alt -= dt * .9; if (t < 0) { st = 'gone'; g.visible = false; } }      // down the hole
    else { face(turn, dt, 6); const q = K.run * (st === 'fly' ? Math.min(1, .35 + alt * .16) : 1); x += Math.sin(head) * q * dt; z += Math.cos(head) * q * dt;
      if (st === 'fly') { alt += dt * (alt < 2 ? 2.2 : 1.7); turn += dt * .10; if (d > 95 || t < 0) { st = 'gone'; g.visible = false; } }
      else { if (Math.abs(x) > env.half || Math.abs(z) > env.half) { st = 'gone'; g.visible = false; } else if (env.wet(x + Math.sin(head) * 3, z + Math.cos(head) * 3)) turn += dt * 5; if (t < 0 && d > K.shy * 1.2) { st = 'calm'; home.x = x; home.z = z; f.play('idle', { fade: .3 }); turn = 0; head = Math.atan2(P.x - x, P.z - z) + .5; t = 3; } } }
    place(); if (d < 70 || !P) f.update(dt); };
  pick(); t = r() * 6; place(); return a;
}
root.HANIMALS = { KINDS, RANGE, make, live, URL: URL_ };
})(typeof window !== 'undefined' ? window : globalThis);
