// Bot playtester for the generated Survey: `node tools/playtest/walk-bot.js [runs]`
// Same play as sitting-bot.js, but on the generated walk: at each fork it prefers a sitting when standing is
// healthy and an arch or the road when it isn't. Reports win rates by stop, drift, and what the collector became.
for (const f of ['game.js', 'history.js', 'gen.js', 'wander-rules.js']) require('../../prototypes/sitting/' + f);
const K = globalThis.SITTING, H = globalThis.HGEN, WR = globalThis.HWANDER_RULES;
WR.setBiomes(require('../../prototypes/sitting/wander/biomes.json'));
/* the Wander between sittings: WANDER=off|cautious|balanced|greedy (default balanced) */
const STYLE = process.env.WANDER || 'balanced';
const WS = { hurt: 0, cards: 0, n: 0, storms: 0, nights: 0, beds: 0, bought: 0 };
function wander(G) {
  if (STYLE === 'off') return;
  const reg = H.regionAt(G, G.walk.i); if (!reg.wander) return;
  const W = WR.start(G, reg.wander, H.forks(G)[0]); WS.n++;
  const knows = !!W.storm;                                     // the player can see weather coming in the sky
  const greedy = STYLE === 'greedy', cautious = STYLE === 'cautious';
  const hz = W.slots.filter(s => s.kind === 'hazard'), rest = W.slots.filter(s => !['spawn', 'hazard'].includes(s.kind)).sort(() => G.r() - .5);
  const shelter = rest.find(s => s.kind === 'shelter');
  const face = h => WR.act(G, W, h, (cautious || W.day >= 3) ? 0 : 1);
  face(hz[0]);                                                 // one hazard lies on the way
  if (knows && shelter) { const bed = G.standing <= 6 && G.purse >= K.PRICE.bed; WR.act(G, W, shelter, bed ? 1 : 0); if (bed) WS.beds++; }   // a storm in view: get under cover first
  let stops = 0;
  for (const s of rest) {
    if (G.over) break;
    const stopAt = greedy ? 0 : cautious ? 2 : 1;
    if (W.day <= stopAt) break;
    const low = G.standing <= (cautious ? 6 : 5) && G.purse >= K.PRICE.bed;      // the purse: a bed when standing runs low
    if (s.kind === 'shelter') { if (low) { WR.act(G, W, s, 1); WS.beds++; } else if (knows && !W.gotStorm) WR.act(G, W, s, 0); continue; }
    let choice = 0;
    if (s.kind === 'person' && G.purse >= K.PRICE.story + (greedy ? 0 : cautious ? 300 : 150)) { choice = 1; WS.bought++; }
    if (s.kind === 'find' && s.find.risk) choice = (greedy || (!cautious && G.standing >= 7)) ? 0 : 1;
    if (s.kind === 'minigame' && cautious) choice = 1;
    const res = WR.act(G, W, s, choice, G.r());
    for (const o of res) { if (o.t === 'card') WS.cards++; if (o.t === 'storm') WS.storms++; }
    if (++stops === 2 && hz[1] && !cautious) face(hz[1]);     // going further afield means the second hazard too
  }
  if (W.night) WS.nights++;
  WR.leave(G, W); WS.hurt += W.hurt;
}
const runs = +process.argv[2] || 400;
function combos(h) { const o = []; for (let i = 0; i < h.length; i++) { o.push([h[i]]); for (let j = i + 1; j < h.length; j++) { o.push([h[i], h[j]]); for (let k = j + 1; k < h.length; k++) o.push([h[i], h[j], h[k]]); } } return o; }
function playTurn(G) {
  const S = G.S;
  for (let guard = 0; guard < 6; guard++) {
    let best = null;
    for (const c of combos(S.hand)) {
      if (!K.canTell(S, c)) continue;
      const e = K.evaluate(S, c);
      const val = e.total + (e.answer ? 25 : 0) + (e.wants && S.intent.kind === 'doubt' ? S.intent.n + 20 : 0) + e.standing * 40 + e.draw * 6;
      const per = val / Math.max(1, e.cost);
      if (!best || per + val * .02 > best.per + best.val * .02) best = { c, val, per };
    }
    if (!best) break;
    K.tell(G, best.c); if (G.over) return;
  }
}
let drift = 0, heard = 0, sittings = 0, struck = 0, finals = [], ranks = {}, became = {}, found = {};
const byStop = {};
let past = [];
for (let n = 0; n < runs; n++) {
  const G = H.newRun(9000 + n, past.slice(-6)); G.wander = STYLE !== 'off';
  while (!G.over) {
    wander(G); if (G.over) break;
    const opts = H.forks(G);
    const pref = nd => nd.kind === 'bridge' ? 0 : G.standing >= 7 ? ({ sitting: 1, holdout: G.standing >= 9 ? 0 : 3, courthouse: 2, road: 4, arch: 5 })[nd.kind] : ({ arch: 1, road: 2, courthouse: 3, sitting: 4, holdout: 6 })[nd.kind];
    const node = [...opts].sort((a, b) => pref(a) - pref(b))[0];
    H.go(G, node);
    if (node.teller) {
      K.startSitting(G, node); sittings++; heard += !!G.S.heard;
      let out; do { playTurn(G); if (G.over) break; out = K.endTurn(G); } while (!out.result && !G.over);
      if (out && out.drift) drift += out.drift.length;
      if (!G.over || G.S.result) H.afterSitting(G);
      const h = G.history[G.history.length - 1];
      if (h) { const k = 'stop' + String(node.stop).padStart(2, '0') + (node.kind !== 'sitting' ? ' ' + node.kind : ''); (byStop[k] ||= { won: 0, n: 0, thr: h.threshold }); byStop[k].n++; if (h.result === 'won') byStop[k].won++; }
      if (G.S.result === 'won' && !G.over) {
        const offs = K.offers(G); for (const c of offs) found[c.found || 'generated'] = (found[c.found || 'generated'] || 0) + 1;
        const best = offs.sort((a, b) => K.strength(b) - K.strength(a))[0], worst = [...G.deck].sort((a, b) => K.strength(a) - K.strength(b))[0];
        K.trade(G, K.draftValue(G, best) > 0 ? best : null, G.deck.length > 8 && K.draftValue(G, worst) < 0 ? worst : null);
        if (node.kind === 'holdout') K.takeKeep(G, K.keepOffer(G, 1)[0]);
      }
      if (node.kind === 'bridge') { G.ending = 'sign'; break; }
    }
    if (node.kind === 'arch') { if (G.standing < 8) K.arch(G, 'rest'); else K.arch(G, 'retell', [...G.deck].sort((a, b) => K.strength(b) - K.strength(a))[0]); }
    if (node.kind === 'road') { const ev = K.ROAD[node.road]; const i = ev.choices.findIndex(c => (c.standing || 0) > 0); K.roadChoose(G, ev, ev.choices[G.standing < 7 && i >= 0 ? i : 0]); }
    if (node.kind === 'courthouse') { const f = [...G.deck].filter(c => K.canFile(G, c)).sort((a, b) => K.strength(a) - K.strength(b)).slice(0, 2); K.file(G, f); K.takeKeep(G, K.keepOffer(G, 2)[0]); }
  }
  if (G.struck) struck++;
  finals.push(K.finalScore(G)); const r = K.rank(G); ranks[r] = (ranks[r] || 0) + 1;
  became[G.me.becoming || 'nothing yet'] = (became[G.me.becoming || 'nothing yet'] || 0) + 1;
  past.push(H.memorial(G));
}
finals.sort((a, b) => a - b);
console.log(`runs ${runs}, struck ${(100 * struck / runs).toFixed(0)}%, sittings ${sittings}, drift per sitting ${(drift / sittings).toFixed(2)}, heard-of-you ${(100 * heard / sittings).toFixed(0)}%`);
for (const k of Object.keys(byStop).sort()) { const s = byStop[k]; console.log(`${k.padEnd(16)} threshold ${String(s.thr).padStart(4)}  won ${(100 * s.won / s.n).toFixed(0).padStart(3)}%  (${s.n})`); }
console.log('final score: p10', finals[Math.floor(runs * .1)], 'median', finals[runs >> 1], 'p90', finals[Math.floor(runs * .9)]);
if (STYLE !== 'off') console.log(`wander (${STYLE}): ${WS.n} walked, standing lost ${(WS.hurt / WS.n).toFixed(2)} each, cards ${(WS.cards / WS.n).toFixed(2)} each, caught by storms ${(100 * WS.storms / WS.n).toFixed(0)}%, out after dark ${(100 * WS.nights / WS.n).toFixed(0)}%, beds ${(WS.beds / runs).toFixed(2)} a run, stories bought ${(WS.bought / runs).toFixed(2)} a run`);
console.log('ranks', ranks); console.log('became', became); console.log('offers', found);
