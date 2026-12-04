// Story check: `node tools/check/stories.js`
// No dependencies. Fails (exit 1) if any found story in prototypes/sitting/history.js is missing a source
// or has a broken shape, or if the game's rules and the generated Survey don't load and walk cleanly.
//
// What it checks
//  1. Every HISTORY entry has every field filled in, a unique id and title, a source citation (src),
//     and a theme, era, event and place the game knows. `nation`, when present, is a non-empty name.
//  2. The game's scripts (game.js, history.js, gen.js) load in Node without throwing.
//  3. The generated Survey walks from Halsey to the bridge on many seeds without errors, and every
//     story it hands out from the record still carries its fact and source.
//  4. Every script the game pages load, and every inline <script> in them, parses.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SITTING = path.join(ROOT, 'prototypes', 'sitting');
const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

/* ---------- 2. load the game's scripts ---------- */
for (const f of ['game.js', 'history.js', 'gen.js']) {
  try { require(path.join(SITTING, f)); } catch (e) { fail(`prototypes/sitting/${f}`, `failed to load: ${e.message}`); }
}
const K = globalThis.SITTING, HISTORY = globalThis.HISTORY, HGEN = globalThis.HGEN;
if (!K || !Array.isArray(HISTORY) || !HGEN) {
  report(); // nothing else can be checked
}

/* ---------- 1. the found stories ---------- */
const REQUIRED = ['id', 'title', 'quote', 'theme', 'place', 'era', 'year', 'event', 'fact', 'src'];
const OPTIONAL = ['nation'];
const EVENTS = Object.keys(K.EVMULT);
const ids = new Map(), titles = new Map();
HISTORY.forEach((h, i) => {
  const where = `history.js story ${i + 1}${h && h.id ? ` (${h.id})` : ''}`;
  if (!h || typeof h !== 'object') return fail(where, 'is not an object');
  for (const k of REQUIRED) {
    if (typeof h[k] !== 'string' || !h[k].trim()) fail(where, `missing ${k === 'src' ? 'a source citation (src)' : `"${k}"`}`);
  }
  for (const k of Object.keys(h)) {
    if (!REQUIRED.includes(k) && !OPTIONAL.includes(k)) fail(where, `unknown field "${k}"`);
  }
  if (h.nation !== undefined && (typeof h.nation !== 'string' || !h.nation.trim())) fail(where, '"nation" is set but empty');
  if (typeof h.src === 'string' && h.src.trim() && h.src.split(';').some(s => !s.trim())) fail(where, 'source list has an empty entry (check the semicolons)');
  if (typeof h.id === 'string') {
    if (!/^h-[a-z0-9-]+$/.test(h.id)) fail(where, `id "${h.id}" should look like h-lowercase-words`);
    if (ids.has(h.id)) fail(where, `duplicate id, also story ${ids.get(h.id)}`); else ids.set(h.id, i + 1);
  }
  if (typeof h.title === 'string') {
    if (titles.has(h.title)) fail(where, `duplicate title, also story ${titles.get(h.title)}`); else titles.set(h.title, i + 1);
  }
  if (h.theme && !HGEN.THEMES.includes(h.theme)) fail(where, `theme "${h.theme}" is not one of ${HGEN.THEMES.join(', ')}`);
  if (h.era && !HGEN.ERAS.includes(h.era)) fail(where, `era "${h.era}" is not one of ${HGEN.ERAS.join(', ')}`);
  if (h.event && !EVENTS.includes(h.event)) fail(where, `event "${h.event}" is not one of ${EVENTS.join(', ')}`);
  if (h.place && !K.PLACE[h.place]) fail(where, `place "${h.place}" is not a place the game knows (SITTING.PLACE)`);
});
if (!HISTORY.length) fail('history.js', 'HISTORY is empty');

/* ---------- 3. walk the generated Survey ---------- */
const SEEDS = 200;
let walked = 0, foundHanded = 0;
const seen = new Set(), lost = new Set();
for (let seed = 1; seed <= SEEDS; seed++) {
  try {
    const G = HGEN.newRun(seed, []);
    while (G.walk.i < G.walk.N) {
      const opts = HGEN.forks(G);
      if (!opts.length) throw new Error(`no way on at stop ${G.walk.i}`);
      HGEN.go(G, opts[Math.floor(G.r() * opts.length)]);
    }
    walked++;
  } catch (e) { fail(`Survey seed ${seed}`, `walk threw: ${e.stack.split('\n').slice(0, 2).join(' ')}`); }
}
// every card the record hands out keeps its fact and its source
for (const id of Object.keys(K.CARD || {})) {
  const c = K.CARD[id];
  if (c && c.found === 'history') {
    const base = id.replace(/-[0-9a-z]+$/, '');
    foundHanded++;
    if ((!c.src || !c.fact) && !lost.has(base)) { lost.add(base); fail(`Survey card from ${base}`, 'a story handed out from the record has no fact or source'); }
    seen.add(base);
  }
}

/* ---------- 4. every page script parses ---------- */
const PAGES = ['prototypes/sitting/sitting.html', 'prototypes/survey/survey.html', 'prototypes/collision/collision.html', 'prototypes/collision/guide.html'];
let parsed = 0;
for (const rel of PAGES) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m, n = 0;
  while ((m = re.exec(html))) {
    n++;
    const srcAttr = /\bsrc\s*=\s*["']([^"']+)["']/.exec(m[1]);
    if (srcAttr) {
      if (/^https?:/.test(srcAttr[1])) continue;
      const js = path.join(path.dirname(file), srcAttr[1]);
      if (!fs.existsSync(js)) { fail(rel, `loads ${srcAttr[1]}, which is missing`); continue; }
      try { new vm.Script(fs.readFileSync(js, 'utf8'), { filename: js }); parsed++; } catch (e) { fail(path.relative(ROOT, js), `does not parse: ${e.message}`); }
    } else if (!/type\s*=\s*["'](?!text\/javascript|module)/i.test(m[1]) && m[2].trim()) {
      try { new vm.Script(m[2], { filename: `${rel} inline script ${n}` }); parsed++; } catch (e) { fail(`${rel} inline script ${n}`, `does not parse: ${e.message}`); }
    }
  }
}

console.log(`Stories: ${HISTORY.length} found stories checked, ${ids.size} unique ids.`);
console.log(`Survey: ${walked}/${SEEDS} seeded walks reached the bridge; ${foundHanded} stories handed out from the record (${seen.size} different).`);
console.log(`Pages: ${parsed} scripts parsed.`);
report();

function report() {
  if (errors.length) {
    console.error(`\n${errors.length} problem${errors.length > 1 ? 's' : ''}:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('\nAll checks passed.');
  process.exit(0);
}
