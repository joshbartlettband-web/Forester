/* The generated Survey: no map and no fixed cast. You walk east from Halsey to the Missouri; at each fork you
   choose what you can see from the road, and the people there are made up as you meet them.
   - The collector is generated too, and is the one constant: they age, they become what they tell, and what
     people say about them builds up. When a Survey ends, the collector joins the pool, and a later collector
     may meet them on the road and hear what they kept.
   - Tellers are made from a name, a kind of work in a world after the government, a place, a want and a
     reservation. Their stories come from a grammar, plus, now and then, a found story: a real Nebraska
     story from history.js, or one of the written cards.
   - Stories you carry and don't tell drift (SITTING.weather in game.js).
   Uses SITTING (game.js) and HISTORY (history.js). Exposes window.HGEN. */
(function (root) {
'use strict';
const K = root.SITTING, HIST = root.HISTORY || [];
Object.assign(K.PLACE, { loesscanyons: 'the Loess Canyons', rainwater: 'the Rainwater Basin', saltmarsh: 'the salt flats', agate: 'Agate', northplatte: 'North Platte', republican: 'the Republican', fortrob: 'Fort Robinson', kimball: 'Kimball County', sidney: 'Sidney', alliance: 'Alliance',
  hudsonmeng: 'Hudson-Meng', blackbird: 'Blackbird Hill', winnebago: 'Winnebago', santee: 'Santee', genoa: 'Genoa', neligh: 'Neligh', bigblue: 'the Big Blue', walthill: 'Walthill', macy: 'Macy' });
const pick = (a, r) => a[Math.floor(r() * a.length)];
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- the land, west to east ---------- */
const REGIONS = [      // west to east, more or less the way you'd drive it; each Survey's road takes about nine of the twelve (see route)
  { name: 'the planted forest', wander: 'forest', places: ['halsey'], biome: 'forest' },
  { name: 'the badlands', wander: 'shortgrass', places: ['toadstool', 'scottsbluff'], biome: 'dunes', near: ['hudsonmeng', 'agate', 'kimball', 'sidney'], nations: ['Lakota'] },
  { name: 'the Pine Ridge', wander: 'pineridge', places: ['fortrob'], biome: 'forest', near: ['hudsonmeng', 'agate', 'toadstool'], nations: ['Lakota', 'Northern Cheyenne'] },
  { name: 'the Niobrara', wander: 'niobrara', places: ['niobrara', 'oneill', 'ashfall'], biome: 'river', near: ['neligh', 'santee'], nations: ['Lakota', 'Ponca'] },
  { name: 'the Sandhills', wander: 'sandhills', places: ['sandhills', 'thedford', 'dismal'], biome: 'dunes', near: ['fortrob', 'agate', 'alliance'], nations: ['Lakota'] },
  { name: 'the Loup valleys', wander: 'loup', places: ['loup', 'brokenbow'], biome: 'river', near: ['genoa'], nations: ['Pawnee'] },
  { name: 'the Loess Canyons', wander: 'loess', places: ['loesscanyons'], biome: 'dunes', near: ['northplatte', 'republican'], nations: ['Pawnee'] },
  { name: 'the Platte', wander: 'platte', places: ['platte', 'kingsley', 'lexington'], biome: 'river', near: ['republican', 'northplatte'], nations: ['Pawnee'] },
  { name: 'the Rainwater Basin', wander: 'rainwater', places: ['rainwater'], biome: 'fields', near: ['bigblue', 'republican'], nations: ['Pawnee'] },
  { name: 'the farm country', wander: 'pivots', places: ['columbus', 'mainstreet', 'archway'], biome: 'fields', near: ['genoa', 'bigblue'], nations: ['Pawnee', 'Otoe-Missouria'] },
  { name: 'the salt marshes', wander: 'saline', places: ['saltmarsh', 'capitol'], biome: 'fields', near: ['bigblue', 'nebraskacity'], nations: ['Otoe-Missouria'] },
  { name: 'toward the river', wander: 'bluffs', places: ['capitol', 'nebraskacity', 'omaha', 'ponca'], biome: 'town', near: ['macy', 'walthill', 'winnebago', 'santee', 'blackbird', 'neligh', 'niobrara'], nations: ['Omaha', 'Ho-Chunk', 'Ponca', 'Santee Dakota'] },
];
const STOPS = 12, LVL = +(root.HALSEY_LVL || .72);   // how fast thresholds climb per stop
/* the road is different every Survey: out from Halsey, always through the Sandhills, always ending at the river, and six of the
   other nine between them. Nine landscapes over twelve stops, so the river and two others last two stops each. */
const FIXED = ['forest', 'sandhills', 'bluffs'];
function route(r) {
  const rest = REGIONS.map((g, k) => k).filter(k => !FIXED.includes(REGIONS[k].wander));
  while (rest.length > 6) rest.splice(Math.floor(r() * rest.length), 1);
  const way = REGIONS.map((g, k) => k).filter(k => FIXED.includes(REGIONS[k].wander) || rest.includes(k)), twice = new Set([way.length - 1]);
  while (twice.size < STOPS - way.length) twice.add(1 + Math.floor(r() * (way.length - 2)));
  return way.flatMap((k, j) => twice.has(j) ? [k, k] : [k]);
}
const regionAt = (G, i) => REGIONS[G.walk.route[Math.min(STOPS - 1, i)]];
const IMG = { halsey: 'halsey-rows', sandhills: 'sandhills-windmill', thedford: 'thedford', dismal: 'dismal', loup: 'loup-fog', brokenbow: 'broken-bow', platte: 'platte-cranes', kingsley: 'kingsley',
  lexington: 'lexington', columbus: 'columbus', mainstreet: 'mainstreet', archway: 'archway', capitol: 'capitol', nebraskacity: 'nebraskacity', omaha: 'omaha', ponca: 'ponca', bridge: 'bridge',
  courthouse: 'courthouse', niobrara: 'niobrara', scottsbluff: 'scottsbluff', toadstool: 'toadstool', oneill: 'oneill', ashfall: 'ashfall', techhigh: 'techhigh', fortrob: 'pineridge', loesscanyons: 'loess-canyons', rainwater: 'rainwater', saltmarsh: 'salt-marsh' };
const PLACE_PHRASE = { /* how a teller says where it happened */ halsey: 'in the rows at Halsey', sandhills: 'out in the Sandhills', thedford: 'outside Thedford', dismal: 'down on the Dismal', loup: 'on the North Loup', brokenbow: 'in Broken Bow',
  platte: 'on the Platte', kingsley: 'at Kingsley Dam', lexington: 'in Lexington', columbus: 'in Columbus', mainstreet: 'on Main Street', archway: 'under the Archway', capitol: 'in Lincoln',
  nebraskacity: 'in Nebraska City', omaha: 'in Omaha', ponca: 'up at Ponca', bridge: 'at the river', fortrob: 'up at Fort Robinson', toadstool: 'out at Toadstool', scottsbluff: 'under Scotts Bluff', niobrara: 'on the Niobrara', oneill: 'in O’Neill', ashfall: 'up by Ashfall',
  loesscanyons: 'down in the Loess Canyons', rainwater: 'in the Rainwater Basin', saltmarsh: 'out on the salt flats' };

/* ---------- people ---------- */
const FIRST = ['Ada', 'Abuk', 'Agnes', 'Alma', 'Amos', 'Anh', 'Arlo', 'Bao', 'Beatriz', 'Bettina', 'Bo', 'Cal', 'Calla', 'Dalia', 'Deshawn', 'Dorothy', 'Duc', 'Edda', 'Eli', 'Elena', 'Emmett', 'Esperanza',
  'Ezra', 'Faye', 'Femi', 'Frances', 'Gus', 'Hattie', 'Hiro', 'Ilse', 'Imani', 'Iris', 'Ivo', 'Jonas', 'Josefa', 'June', 'Kaveh', 'Khalid', 'Lan', 'Lena', 'Lior', 'Lou', 'Luz', 'Mabel', 'Mae', 'Malik',
  'Marisol', 'Marta', 'Mateo', 'Mina', 'Nadia', 'Nils', 'Noor', 'Odette', 'Oskar', 'Otto', 'Pearl', 'Priya', 'Quinn', 'Rafael', 'Rosa', 'Ruth', 'Sam', 'Sigrid', 'Silas', 'Soren', 'Tam', 'Tomás',
  'Ulla', 'Vera', 'Walt', 'Wren', 'Yusuf', 'Zora'];
const LAST = ['Ahmed', 'Alvarez', 'Andersen', 'Arriaga', 'Bauer', 'Becker', 'Berg', 'Brandt', 'Carlson', 'Cerny', 'Deng', 'Dvorak', 'Ebersole', 'Eriksen', 'Flores', 'Garang', 'Gonzalez', 'Hansen',
  'Hartmann', 'Hoang', 'Holm', 'Jelinek', 'Jensen', 'Johnson', 'Kaiser', 'Kovar', 'Krause', 'Lindqvist', 'Majok', 'Mendoza', 'Meyer', 'Murphy', 'Nguyen', 'Novak', 'Nyberg', 'Okafor', 'Okamoto',
  'Olsen', 'Ortega', 'Pham', 'Price', 'Quinn', 'Raman', 'Reyes', 'Rasmussen', 'Ruiz', 'Schmidt', 'Shah', 'Simmons', 'Sorensen', 'Svoboda', 'Thao', 'Tran', 'Vasquez', 'Vogel', 'Walsh', 'Weber',
  'Whitfield', 'Yilmaz', 'Zeman'];
/* plain, common surnames for tellers of the nations: common across the country, so none points at a real family */
const PLAIN = ['Walker', 'Parker', 'Grant', 'Harris', 'Thomas', 'Robinson', 'Miller', 'Carter', 'Allen', 'Young', 'Hill', 'Brooks', 'Fisher', 'Mitchell', 'Taylor', 'Wilson', 'Clark', 'Turner'];
const WORK = [
  ['keeps the lamp at the crossing', 'Light'], ['walks the pivots in the morning', 'Work'], ['counts cranes for the record', 'Animals'], ['copies the deed books by hand', 'Work'],
  ['fixes windmills nobody else will climb', 'Weather'], ['keeps bees', 'Weather'], ['runs the ferry', 'Water'], ['sweeps the empty elevator', 'Work'], ['teaches the six kids left in the school', 'Kin'],
  ['cuts cedar back from the river', 'Water'], ['reads the river for the Easement', 'Water'], ['bakes for the church sales', 'Kin'], ['mends fence nobody uses', 'Work'], ['keeps the seed library', 'Kin'],
  ['listens to the radio at night', 'Strange'], ['meets every walker on the road', 'Leaving'], ['sits up with the dying', 'Kin'], ['keeps the weather book', 'Weather'], ['finds what the river leaves', 'Water'],
  ['rings the school bell at noon for nobody', 'Strange'], ['tends the cemetery', 'Kin'], ['drives the slow truck that stops for everything', 'Leaving'], ['watches the lights in the north', 'Light']];
const THEMES = ['Weather', 'Kin', 'Work', 'Animals', 'Strange', 'Water', 'Light', 'Leaving'];
const ERAS = ['Deep time', 'Trail years', 'Sod years', 'Planting years', 'Dust years', 'War years', 'Pivot years', 'Flood years', 'Later'];
/* the written cards' eras, folded into the same buckets so "same era" still links them */
const ERA_OF = { '1888': 'Sod years', '1903': 'Planting years', '1919': 'Planting years', '1926': 'Planting years', '1950': 'Pivot years', '1974': 'Pivot years', '2000': 'Flood years', 'Later': 'Later' };
const LINES = {
  Weather: ['Sit where you can see the sky. It’s about to say something.', 'I write down the weather. Somebody has to.', 'Wind’s from the south. That means stories.'],
  Kin: ['Whose are you? Start there.', 'I know everybody’s people. Tell me yours.', 'Sit down. Everybody’s related if you go back far enough.'],
  Work: ['Talk while I work. I hear better with my hands busy.', 'Nobody pays for any of it now. We do it anyway.', 'You can tell a lot about a person by what they keep doing.'],
  Animals: ['Don’t move. It’s still watching you.', 'The animals were here first. They tell it better.', 'Sit slow. They’re used to me, not you.'],
  Strange: ['I don’t say this to everybody.', 'You’ll want to write this down and you’ll want not to.', 'Out here you see things. I stopped pretending I don’t.'],
  Water: ['The river moved again. Sit on this side.', 'Water remembers. Ask it anything.', 'Everything ends up in the river, eventually.'],
  Light: ['I keep it lit. Nobody asked me to.', 'Wait for dark. It’s better in the dark.', 'There’s a light out there nobody owns.'],
  Leaving: ['Everybody passes through. Some of you stop.', 'I’ve seen a lot of you go east. Fewer come back.', 'You walking all the way to the river?'] };
const RESERVE = {
  Weather: 'Won’t trust someone who hasn’t watched a storm come in', Kin: 'Wants to know whose child you are', Work: 'Only trusts people who’ve worked with their hands',
  Animals: 'Won’t talk to someone who’s never stopped for an animal', Strange: 'Only listens to something strange', Water: 'Doesn’t trust anyone who hasn’t been on the river',
  Light: 'Waits to see if you’ll keep a light going', Leaving: 'Doesn’t talk to people who’ve never left' };

/* ---------- stories: a grammar ---------- */
const W = {
  animal: ['coyote', 'owl', 'badger', 'jackrabbit', 'heron', 'turtle', 'crane', 'mule deer', 'bobcat', 'meadowlark', 'pelican', 'porcupine'],
  animals: ['cranes', 'pelicans', 'swallows', 'geese', 'bison', 'mule deer', 'turkeys', 'starlings', 'bats'],
  kin: ['my aunt', 'my grandfather', 'my sister', 'my cousin', 'my mother', 'the neighbor girl', 'my uncle', 'my grandmother', 'my brother', 'our hired man'],
  thing: ['a lantern', 'a fiddle', 'a ledger', 'a seed packet', 'a radio', 'a pocket watch', 'a hymnal', 'a tin cup', 'a pair of boots', 'a jar of buttons', 'a map', 'a key'],
  weather: ['hail', 'a dust storm', 'the blizzard', 'fog', 'a green sky', 'a wind that didn’t stop', 'lightning', 'the drought'],
  color: ['green', 'pink', 'copper', 'white', 'gray-blue', 'the color of a bottle'],
  num: ['three', 'seven', 'eleven', 'forty', 'a hundred and twelve', 'four hundred', 'nine'],
  time: ['one August', 'the winter I was nine', 'the year the pivots stopped', 'every Sunday that spring', 'the night before the Survey', 'right after the flood', 'the last dry summer'],
  feature: ['the windmill', 'the culvert', 'the old school', 'the elevator', 'the lookout', 'the stock tank', 'the bridge', 'the sod house', 'the church', 'the cemetery', 'the pivot', 'the depot'] };
const TPL = {
  Weather: [['The {weather} at {feature}', 'We stood in {feature} and counted to {num}.'], ['A sky the color of {color}', 'The {animals} went quiet first.'], ['{Weather} came {time}', '{Kin} said it would. Nobody listened.'],
    ['What the wind took', 'Half the fence and {thing}. It brought back the fence.'], ['Waiting it out in {feature}', 'A stranger shared it with us. We never got a name.'], ['The weather book', '{Num} years, every day. One page is just a drawing.']],
  Kin: [['{Kin}’s {thing}', 'Still in the drawer. Nobody opens the drawer.'], ['Who was at the table', '{Num} of us that Christmas. Some only initials now.'], ['{Kin} and the {animal}', 'They understood each other. Nobody else did.'],
    ['The name on the wall', 'Somebody wrote it in {feature}. It’s {kin}’s.'], ['Cousins on both sides', 'Half signed, half didn’t. We still eat together.'], ['How {kin} said goodbye', 'Didn’t. Just set down {thing} and walked east.']],
  Work: [['{Num} rows by noon', 'My hands still count them.'], ['Fixing {feature}', 'Nobody asked. It’s just that somebody should.'], ['The tally book', 'Every day, {time} on. My hand’s in it longer than I’ll be.'],
    ['Climbing {feature} in the wind', 'You learn where to put your feet or you don’t.'], ['What {kin} taught me about work', 'Do it like you’ll be here when it’s done.'], ['Sweeping out {feature}', 'They left the broom. So I keep sweeping.']],
  Animals: [['The {animal} at {feature}', 'It came every day {time}. Then it brought another one.'], ['{Num} {animals}', 'Then they all stood up and I lost count.'], ['A {animal} walked me home', 'At the gate it sat down and let me go in.'],
    ['We stopped for the {animal}', 'Sat down in the road and waited. It took all afternoon.'], ['The {animals} came back', 'Nobody knows where they went. They don’t say.'], ['Naming the {animal}', 'We named it after {kin}. It didn’t answer to anything.']],
  Strange: [['The light past {feature}', 'It went out when I stopped walking.'], ['Something walked the rows', 'Every row had the same track down the middle.'], ['It counted', 'To a number that doesn’t exist. {Kin} heard it too.'],
    ['The door in {feature}', 'Lit inside. It isn’t for me yet.'], ['The {animal} that wasn’t', 'It stood up wrong. Then it was a {animal} again.'], ['{Thing} that came back', 'We buried it {time}. It was on the porch in the morning.']],
  Water: [['The river moved {num} feet', 'It doesn’t ask. I just move the post.'], ['What the river keeps', '{Thing}, a dog’s collar, a whole canoe. I keep a shelf.'], ['Ice thick enough to walk', 'We walked it anyway, in the dark, listening.'],
    ['The flood {time}', 'You could row from {feature} to the church.'], ['Where two rivers argue', 'For a mile they won’t mix.'], ['The well that went sweet', 'Sixty years of pennies. Then it didn’t.']],
  Light: [['The lamp at {feature}', 'Nobody pays for it. It’s in the agreement.'], ['Lights in the north', '{Kin} said, remember this. I have.'], ['When the power came', 'We stood in the yard looking at the house.'],
    ['A lamp on a fence post', 'Out in the middle of nowhere, lit.'], ['The {color} light', 'It was over {feature} {num} nights running.'], ['Reading by the stock tank', 'The moon on the water was enough.']],
  Leaving: [['The ones who took the water', 'They waved from the middle like it was nothing.'], ['{Kin} went east', 'Sent one postcard. It just said, the river.'], ['Ruts in the grass', 'Everybody who ever left went by here. You can see where they leaned.'],
    ['When I’m old enough', 'I’m going too.'], ['The bag by the mile marker', 'Zipped, set down neatly, facing east.'], ['More come back than you’d think', 'They come back carrying something.']] };
function fill(s, r, used) {
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    const key = k.toLowerCase(), list = W[key] || ['something'];
    let v = used[key] || pick(list, r); used[key] = v;
    return k[0] === k[0].toUpperCase() ? cap(v) : v;
  });
}
/* art: a drawing or a photograph that suits the theme, or the place itself */
const ART = {
  Weather: ['cloud-long', 'cloud-tall', 'cloud-small', 'cloud-low', 'stars'], Kin: ['traveler', 'dancer', 'sk-buggy', 'sk-school'], Work: ['tower', 'obj-piano-stool', 'bin-walker', 'sk-chain'],
  Animals: ['crane-standing', 'crane-step', 'crane-wings', 'bird-gull', 'bird-plover', 'critter', 'coneflower'], Strange: ['chandelier', 'bird-woman', 'faint-figure', 'critter', 'bird-head'],
  Water: ['bluffs', 'sk-modelt'], Light: ['bulb', 'stars', 'tower'], Leaving: ['traveler', 'sk-studebaker', 'sk-baldy'] };
const IGART = { Weather: ['above-clouds', 'culvert-pipe'], Water: ['canal', 'drain-ice'], Leaving: ['road-out', 'framed-desert'], Strange: ['bloom-in-snow', 'speckled-forms'], Kin: ['swaddles'], Animals: ['marbles'] };
function artFor(theme, place, r) {
  const x = r();
  if (x < .42 && IMG[place]) return { kind: 'render', src: `img/${IMG[place]}.jpg`, over: r() < .5 ? `sketches/${pick(ART[theme], r)}.png` : undefined };
  if (x < .58 && IGART[theme]) return { kind: 'painting', src: `img/ig-${pick(IGART[theme], r)}.jpg` };
  return { kind: 'drawing', src: `sketches/${pick(ART[theme], r)}.png` };
}
const EVENTS = ['Find', 'Chain', 'Risk', 'Spare', 'Repeat'];
let gid = 0;
function story(r, { theme, place, era, rarity = 'uncommon', people = [], cost, avoid }) {
  let [t, q] = pick(TPL[theme], r); const used = {};
  for (let k = 0; avoid && avoid.has(t) && k < 8; k++) [t, q] = pick(TPL[theme], r);
  if (avoid) avoid.add(t);
  const title = fill(t, r, used), quote = fill(q, r, used);
  const event = pick(EVENTS, r);
  cost = cost ?? (rarity === 'rare' ? 2 : rarity === 'basic' ? (r() < .2 ? 0 : 1) : (r() < .25 ? 2 : 1));
  const v = rarity === 'basic' ? 1 : rarity === 'rare' ? 3 : 1 + (r() < .55 ? 1 : 0);
  const c = { id: `g${++gid}-${Math.floor(r() * 1e6).toString(36)}`, title, quote, theme, place, era, event, cost, v, w: 2, art: artFor(theme, place, r), people: [...people], rarity, rare: rarity === 'rare', gen: true };
  K.price(c); return c;
}
function fromHistory(h, r) {
  const credit = h.nation ? `${h.nation} history` : 'From the record';
  const c = { id: `${h.id}-${Math.floor(r() * 1e5).toString(36)}`, title: h.title, quote: h.quote, theme: h.theme, place: h.place, era: h.era, year: h.year, event: h.event,
    cost: 1, v: 2, w: 2, people: [], rarity: 'uncommon', found: 'history', fact: h.fact, src: h.src, nation: h.nation,
    art: IMG[h.place] ? { kind: 'render', src: `img/${IMG[h.place]}.jpg`, over: `sketches/${pick(ART[h.theme], r)}.png`, credit } : { kind: 'drawing', src: `sketches/${pick(ART[h.theme], r)}.png`, credit } };
  return K.price(c);
}
function found(r, { place, theme, region, nation }) {
  const own = nation ? HIST.filter(h => h.nation === nation) : [];
  if (own.length && r() < .8) return fromHistory(pick(own, r), r);
  /* a real Nebraska story, or one of the written cards: places on this stretch of the road first */
  const near = HIST.filter(h => region.places.includes(h.place) || (region.near || []).includes(h.place) || h.theme === theme);
  if (near.length && r() < .65) return fromHistory(pick(near, r), r);
  const written = K.CARDS.filter(c => !c.small && !c.gen && !c.found && c.rarity !== 'basic' && !/^(metta|velzoe)/.test(c.id) && (region.places.includes(c.place) || c.theme === theme));
  if (!written.length) return null;
  const w = pick(written, r);
  return { ...w, id: `${w.id}~${Math.floor(r() * 1e5).toString(36)}`, era: ERA_OF[w.era] || w.era, people: [], found: 'written' };
}
/* the Brown family's own words turn up rarely, as finds from their pages */
function family(r) {
  const b = K.CARDS.filter(c => /^(metta|velzoe)/.test(c.id) && c.id !== 'metta-sand');
  if (!b.length) return null;
  const w = pick(b, r);
  return { ...w, id: `${w.id}~${Math.floor(r() * 1e5).toString(36)}`, era: ERA_OF[w.era] || 'Planting years', people: [], found: 'family', art: { ...w.art, credit: 'In her own words' } };
}

/* ---------- faces: your drawings (the Browns' portraits are theirs alone and never reused) ---------- */
const FACES = [
  ...['ruth', 'priya', 'frank', 'tomas', 'ada', 'gus', 'marisol', 'odette', 'imani', 'lou', 'cal', 'lan', 'maeve', 'nadia', 'bettina', 'abuk', 'femi', 'dot'].map(n => ({ d: `sketches/drawn-${n}.png`, p: `img/cast-${n}.jpg` })),
  ...[1, 2, 3].map(n => ({ d: `sketches/face${n}.png`, p: `img/face${n}-photo.jpg` })),
  ...['face-curls', 'face-spikes', 'face-grin', 'face-bun', 'face-bald', 'sheriff'].map(n => ({ d: `sketches/${n}.png`, p: null })) ];

function teller(G, { place, kind, stop, region, past }) {
  const r = G.r, used = G.walk.names;
  let name; do { name = `${pick(FIRST, r)} ${pick(LAST, r)}`; } while (used.has(name)); used.add(name);
  const [job, lean] = pick(WORK, r);
  const want = r() < .6 ? lean : pick(THEMES, r);
  let rtheme = pick(THEMES.filter(t => t !== want), r);
  const faces = FACES.filter(f => !G.walk.faces.has(f.d)), face = pick(faces.length ? faces : FACES, r); G.walk.faces.add(face.d);
  const id = `t${++gid}`;
  const T = { id, name, place, placeName: cap(K.PLACE[place] || place), img: `img/${IMG[place] || 'halsey-rows'}.jpg`,
    drawing: face.d, photo: face.p || `img/${IMG[place] || 'halsey-rows'}.jpg`, job, want, line: pick(LINES[want], r), gen: true,
    reservation: { text: RESERVE[rtheme], tag: ['theme', rtheme] }, stories: [] };
  /* about one in five people met near a nation's homeland are of that nation; Pawnee and Otoe-Missouria
     people come up from Oklahoma, where their nations were removed to */
  if (region.nations && kind !== 'bridge' && r() < (region.nations.length > 2 ? .35 : .2)) {
    T.nation = pick(region.nations, r); T.visiting = ['Pawnee', 'Otoe-Missouria'].includes(T.nation);
    used.delete(name); do { name = `${pick(FIRST, r)} ${pick(PLAIN, r)}`; } while (used.has(name)); used.add(name); T.name = name;
  }
  const n = Math.round(10 + stop * 1.6);
  T.intents = [{ kind: 'ask', tag: ['theme', want], label: `Asks about ${want.toLowerCase()}` }, { kind: 'doubt', n }, { kind: 'own' },
    r() < .5 ? { kind: 'quiet' } : { kind: 'ask', tag: ['place', place], label: `Asks about ${K.PLACE[place] || place}` }];
  if (kind === 'holdout') { T.holdout = true; T.line = 'I never signed. You can write it down. It won’t count.'; T.intents = [{ kind: 'doubt', n: n + 8 }, T.intents[0], { kind: 'doubt', n: n + 8 }, { kind: 'own' }]; T.reservation = { text: 'Not signed: only listens to something strange', tag: ['theme', 'Strange'] }; }
  if (kind === 'bridge') { T.boss = true; T.job = 'keeps the bridge over the Missouri'; T.line = 'Everybody ends here. Tell me what you carried.'; T.intents = [{ kind: 'own' }, { kind: 'doubt', n: 30 }, T.intents[0], { kind: 'doubt', n: 30 }]; }
  /* their stories: three in their voice, and maybe a find */
  const cards = [];
  const themes = [want, lean, pick(THEMES, r), pick(THEMES, r)];
  const avoid = new Set();
  for (let i = 0; i < 3; i++) cards.push(story(r, { theme: themes[i], place, era: pick(ERAS.slice(3), r), rarity: i === 0 && r() < .3 ? 'rare' : 'uncommon', people: [id], avoid }));
  const f = !T.nation && r() < .08 ? family(r) : found(r, { place, theme: want, region, nation: T.nation });
  if (f && !cards.some(c => c.title === f.title)) cards.push(f);
  if (past) {   // a collector from an earlier Survey: their stories are the ones they kept
    T.name = past.name; T.job = `made the Survey before you, and ${past.ending ? { sign: 'signed', refuse: 'refused, and stayed', water: 'came back from the water' }[past.ending] : 'never finished'}`;
    T.line = past.line || 'I walked this road once. Sit down, I’ll tell you what I kept.'; T.past = true;
    cards.length = 0; for (const c of past.cards.slice(0, 4)) cards.push({ ...c, id: `${c.id}^${Math.floor(r() * 1e5).toString(36)}`, people: [id], retold: past.name });
  }
  if (kind === 'holdout') cards.forEach(c => { c.holdout = true; });
  K.register({ cards, tellers: [T] });
  T.stories = cards.map(c => c.id);
  return T;
}

/* ---------- the collector ---------- */
const BECOMING = { Weather: 'who watches the sky', Kin: 'who knows everybody’s people', Work: 'who notices the work', Animals: 'who stops for animals', Strange: 'who has seen something',
  Water: 'who reads the river', Light: 'who keeps a light going', Leaving: 'who is already halfway gone' };
function collector(r) {
  const age = pick([16, 17, 19, 23, 28, 34, 41, 52, 63, 71, 78], r);
  return { name: `${pick(FIRST, r)} ${pick(LAST, r)}`, age, startAge: age, days: 0, from: 'Halsey', told: {}, said: [], becoming: null };
}
function becoming(me) {
  const e = Object.entries(me.told).sort((a, b) => b[1] - a[1]);
  me.becoming = e.length && e[0][1] >= 3 ? e[0][0] : null;
  return me.becoming && BECOMING[me.becoming];
}

/* ---------- a run ---------- */
function newRun(seed, past = []) {
  const G = K.newRun(seed), r = G.r;
  G.map = null; G.at = null; G.visited = [];
  G.walk = { i: 0, N: STOPS, nodes: {}, names: new Set(), faces: new Set(), past: past.slice(), met: [], route: route(r) };
  G.me = collector(r); G.walk.names.add(G.me.name);
  /* your own stories from home: small talk and eight things from Halsey and the Sandhills */
  const home = [];
  const themes = ['Work', 'Weather', 'Strange', 'Animals', 'Kin', 'Light', 'Water', 'Leaving'];
  const avoid = new Set();
  themes.forEach((th, i) => home.push(story(r, { avoid, theme: th, place: i < 5 ? 'halsey' : 'sandhills', era: i % 3 ? 'Later' : pick(['Planting years', 'Pivot years', 'Flood years'], r), rarity: 'basic', cost: i === 3 ? 2 : undefined })));
  home.forEach(c => { if (c.cost === 2) { c.rarity = 'basic'; K.price(c); } });
  K.register({ cards: home });
  G.deck = [K.inst('talk-weather'), K.inst('talk-kin'), ...home.map(c => K.inst(c.id))];
  return G;
}
/* what you can see from the road: two or three ways on */
const SEEN = {
  sitting: ['A lit window', 'Smoke from a chimney', 'Someone on a porch', 'A truck stopped for nothing', 'A figure by the fence', 'Someone working in a field'],
  holdout: ['A gate shut and chained'], road: ['Something on the road ahead'], arch: ['An arch in the grass'], courthouse: ['A courthouse dome'], bridge: ['The bridge'] };
function forks(G, force) {      // force: a list of kinds (dev mode), replacing whatever the road had
  const W = G.walk, r = G.r, i = W.i;
  if (!force && W.forks && W.forks.i === i) return W.forks.list;
  const region = regionAt(G, i);
  let kinds;
  if (force) kinds = force;
  else if (i >= W.N - 1) kinds = ['bridge'];
  else if (i === 0) kinds = ['sitting', 'sitting'];
  else {
    const n = r() < .5 ? 3 : 2; kinds = ['sitting'];
    const extra = i % 4 === 3 ? ['courthouse'] : [];
    while (kinds.length + extra.length < n) {
      const x = r(); let k = x < .45 ? 'sitting' : x < .65 ? 'road' : x < .82 ? 'arch' : x < .92 && i > 2 && !W.held ? 'holdout' : 'courthouse';
      if (kinds.includes(k) && k !== 'sitting') k = 'sitting';
      kinds.push(k);
    }
    kinds = [...kinds, ...extra];
  }
  const c = Math.min(7, Math.round(i / (W.N - 1) * 7));
  const list = kinds.map((kind, j) => {
    const place = kind === 'bridge' ? 'bridge' : kind === 'courthouse' ? 'courthouse' : pick(region.places, r);
    const node = { id: `w${i}-${j}`, kind, c, lvl: Math.round(i * LVL * 10) / 10, stop: i, place, seen: pick(SEEN[kind], r), region: region.name, biome: kind === 'bridge' ? 'river' : region.biome, side: j };
    if (kind === 'sitting' || kind === 'holdout' || kind === 'bridge') {
      const past = kind === 'sitting' && W.past.length && r() < .25 ? W.past.splice(Math.floor(r() * W.past.length), 1)[0] : null;
      const T = teller(G, { place, kind, stop: i, region, past });
      node.teller = T.id; node.seen = past ? 'Someone who looks like they’ve walked a long way' : node.seen;
    }
    if (kind === 'road') { const ok = K.ROAD.map((e, k) => k).filter(k => !K.ROAD[k].near || K.ROAD[k].near.includes(region.name)); node.road = pick(ok, r); }
    W.nodes[node.id] = node; return node;
  });
  W.forks = { i, list };
  return list;
}
function go(G, node) {
  const W = G.walk; G.at = node.id; G.visited.push(node.id); W.i++; W.forks = null;
  if (node.kind === 'holdout') W.held = true;
  if (node.teller) W.met.push(node.teller);
  const d = 3 + Math.floor(G.r() * 7); G.me.days += d;
  if (W.i > 1 && !G.wander) G.standing = Math.min(K.MAX_STANDING, G.standing + 1);   // a night on the road restores a little; with the Wander, resting is the shelter's job
  if (G.me.days > 365 * (G.me.age - G.me.startAge + 1)) G.me.age++;
  return node;
}
/* after a sitting: what you told shapes who you are; what they say about you is kept */
const SAID = {
  won: ['{T} says you listen like you mean it.', '{T} says you can tell a story.', '{T} gave you something to carry.', '{T} says you remind them of somebody.'],
  lost: ['{T} says you talk too much.', '{T} didn’t believe you, and said so to the next person.', '{T} says you’re in a hurry.', '{T} says you’ll learn.'] };
function afterSitting(G) {
  const S = G.S, me = G.me;
  for (const l of S.log) if (l.t === 'tell') for (const c of l.cards) me.told[c.theme] = (me.told[c.theme] || 0) + 1;
  const T = S.T, line = pick(SAID[S.result === 'won' ? 'won' : 'lost'], G.r).replace('{T}', T.name.split(' ')[0]);
  me.said.push(line);
  becoming(me);
  return line;
}
/* the collector's reputation travels ahead: a teller whose reservation is what you've become has heard of you */
function heardOf(G, T) { return G.me.becoming && T.reservation && T.reservation.tag[1] === G.me.becoming; }
/* a finished Survey joins the pool of past collectors */
function memorial(G) {
  const kept = [...G.deck].filter(c => !c.small).sort((a, b) => b.w * b.v - a.w * a.v).slice(0, 4).map(c => ({ id: c.id.split(/[~^]/)[0], title: c.title, quote: c.quote, theme: c.theme, place: c.place, era: c.era,
    event: c.event, cost: c.cost, w: c.w, v: c.v, art: c.art, people: [], rarity: c.rarity || 'uncommon', drift: c.drift || [] }));
  return { name: G.me.name, ending: G.ending || null, line: G.me.said.length ? `They used to say: ${G.me.said[G.me.said.length - 1].replace(/^\w+ says /, '')}` : null, cards: kept };
}
root.HGEN = { REGIONS, STOPS, ERAS, THEMES, BECOMING, route, regionAt, newRun, forks, go, afterSitting, heardOf, becoming, memorial, story };
})(typeof window !== 'undefined' ? window : globalThis);
