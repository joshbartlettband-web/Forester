/* The Wander's rules: what happens when you walk a biome between sittings, and what can go wrong.
   Pure logic (no drawing), so the game and the bot (tools/playtest/walk-bot.js) share it.

   Daylight is what you spend: DAY actions a Wander. Walking is free; stopping for something costs one.
   Failure is always near:
   - When daylight runs out you're out after dark: every further stop costs 1 standing, and if you're still
     out when you leave, the night costs 1 more. Something keeps pace with you in the dark.
   - A storm may be coming (each biome its own weather: hail, blizzard, fog, ice). It hits when daylight
     falls to its mark. Be at the shelter when it does, or pay: hail and blizzard cost 2 standing, the others 1
     (fog loses you a daylight instead).
   - Hazards are real dangers of the place (a blowout's lip, soft sand, a moved channel). Walk into one and
     you choose: go around (1 daylight) or push through (35% chance of 1 standing; otherwise you save time).
   - The longer you stay, the more something notices you: every stop after the first carries a growing
     chance (NOTICE per stop) that it costs 1 standing. It never shows itself; you only see where it was.
   - Risky finds pay better (a rare story, sometimes a keepsake) but 35% of the time they hurt (1 standing).
   Getting through a Wander unhurt restores 1 standing; the walk restores nothing else.
   The purse (cred won in sittings, PRICE in game.js) buys a story from the person on the road, or a bed at the
   line shack (+1 standing for sure).
   Rewards: finds become stories in your deck and pages in the Field Guide; the person met on the road gives
   a story or a warning; the landmark shows you what's ahead (the storm, and who waits at each fork); the
   minigame pays by how well you do.
   Uses SITTING (game.js) and HGEN (gen.js). Exposes window.HWANDER_RULES. */
(function (root) {
'use strict';
const K = root.SITTING, H = root.HGEN;
const DAY = 4, RISK_HURT = .35, HAZARD_HURT = .35, NOTICE = +(root.HALSEY_NOTICE || .07);
const STORM_HIT = { hail: 2, blizzard: 2, 'ice storm': 2, thunderstorm: 1, dust: 1, fog: 0 };
const STORM_WORDS = {
  hail: ['The west goes green', 'Hail the size of walnuts comes across the grass in a wall.'],
  blizzard: ['The light goes flat', 'Snow comes sideways. You can’t see your own hand.'],
  'ice storm': ['Rain that freezes where it lands', 'Every branch is glass. The path is glass.'],
  thunderstorm: ['A dark shelf in the west', 'Lightning walks across the hills toward you.'],
  dust: ['A brown wall on the horizon', 'The sun goes out at noon.'],
  fog: ['The low places fill with white', 'You can hear the river and not see it.'] };
const pick = (a, r) => a[Math.floor(r() * a.length)];
const NOTICED = ['When you look up, the grass around you is pressed flat in a circle.', 'Footprints beside yours, the same size, going the same way.',
  'The birds all stop at once.', 'Your name, said once, behind you. Nobody there.', 'Something stood where you’re standing. The ground is still warm.'];

let BIOMES = null;
function setBiomes(b) { BIOMES = b; }

/* begin a Wander in this biome, for the stop the collector is at */
function start(G, biomeId, node, slots) {
  const r = G.r, cfg = BIOMES.biomes[biomeId];
  slots = slots || defaultSlots();
  const finds = [...cfg.finds].sort(() => r() - .5), hazards = [...cfg.hazards].sort(() => r() - .5);
  G.walk.regionPlace = (node && node.place && node.place !== 'courthouse' && node.place !== 'bridge') ? node.place : (H.regionAt(G, G.walk.i).places[0]);
  const W = { biome: biomeId, cfg, node, day: DAY, night: false, done: new Set(), log: [], sheltered: false, gotStorm: false, hurt: 0, gained: [] };
  // fill the slots: each find slot gets one of the biome's finds (a pinned id wins)
  W.slots = slots.map((s, i) => {
    const o = { ...s, key: `${s.kind}.${s.slot ?? i}` };
    if (s.kind === 'find') o.find = (s.id && cfg.finds.find(f => f.id === s.id)) || finds.shift() || pick(cfg.finds, r);
    if (s.kind === 'hazard') o.hazard = hazards.shift() || pick(cfg.hazards, r);
    if (s.kind === 'landmark') o.prop = s.prop || pick(cfg.landmarks, r);
    return o;
  });
  // the weather: whether it comes, and when (it hits when daylight falls to this)
  const st = cfg.storm || { chance: 0 };
  W.storm = r() < st.chance + G.walk.i * .015 ? { kind: st.kind, at: 1 + Math.floor(r() * 2), words: STORM_WORDS[st.kind] || STORM_WORDS.thunderstorm } : null;
  return W;
}
function defaultSlots() {
  const s = [{ kind: 'spawn' }, { kind: 'person' }, { kind: 'landmark' }, { kind: 'shelter' }, { kind: 'minigame' }];
  for (let k = 0; k < 3; k++) s.push({ kind: 'find', slot: k });
  for (let k = 0; k < 2; k++) s.push({ kind: 'hazard', slot: k });
  return s;
}

/* spend daylight; the storm and the dark come on their own */
function spend(G, W, n, out) {
  for (let k = 0; k < n; k++) {
    W.day--;
    if (W.storm && !W.gotStorm && W.day <= W.storm.at) {
      W.gotStorm = true;
      if (W.sheltered) out.push({ t: 'storm-safe', text: `${W.storm.words[0]}. You wait it out under cover.` });
      else {
        const hit = STORM_HIT[W.storm.kind] ?? 1;
        if (hit) { G.standing -= hit; W.hurt += hit; out.push({ t: 'storm', standing: -hit, text: W.storm.words[1] }); }
        else { W.day--; out.push({ t: 'storm', day: -1, text: W.storm.words[1] }); }
      }
    }
    if (W.day <= 0 && !W.night) { W.night = true; out.push({ t: 'dusk', text: 'The light goes. You’re still out here.' }); }
  }
  W.sheltered = false;
  if (G.standing <= 0) { G.over = true; G.struck = true; }
}

/* what a slot offers before you commit: the game shows this when you walk up to it */
function offer(G, W, slot) {
  if (W.done.has(slot.key)) return null;
  const costs = W.night ? 'It’s dark: stopping costs 1 standing.' : 'Stopping costs 1 daylight.';
  switch (slot.kind) {
    case 'find': return { title: slot.find.title, text: slot.find.risk || '', risky: !!slot.find.risk, choices: slot.find.risk ? ['Take the risk', 'Leave it'] : ['Look closer', 'Walk on'], costs };
    case 'hazard': return { title: slot.hazard.title, text: slot.hazard.text, choices: ['Go around (1 daylight)', 'Push through'], costs: '' };
    case 'person': return { title: 'Someone on the road', text: 'They have a story they’d sell you.', choices: ['Stop and talk', `Buy their story (${K.PRICE.story} cred)`, 'Nod and walk on'], price: [0, K.PRICE.story, 0], costs };
    case 'landmark': return { title: (BIOMES.landmarkNames || {})[slot.prop] || slot.prop, text: 'From up there you could see what’s coming.', choices: ['Climb up and look', 'Walk on'], costs };
    case 'shelter': return { title: 'A line shack', text: (W.storm && !W.gotStorm ? 'The sky in the west is wrong. You could wait here. ' : '') + 'The stove’s warm and there’s a coffee can for money.', choices: ['Wait it out here', `Pay for a bed (${K.PRICE.bed} cred)`, 'Walk on'], price: [0, K.PRICE.bed, 0], costs: 'Waiting costs 1 daylight. A bed: +1 standing.' };
    case 'minigame': return { title: (BIOMES.minigames || {})[W.cfg.minigame] || 'Something to count', text: '', choices: ['Try it', 'Walk on'], costs, minigame: W.cfg.minigame };
    default: return null;
  }
}

/* the player chose (0 = the first choice). score: a minigame's result, 0..1. Returns what happened. */
function act(G, W, slot, choice, score) {
  const r = G.r, out = [];
  if (W.done.has(slot.key)) return out;
  const stop = () => {
    W.stops = (W.stops || 0) + 1;
    if (W.night) { G.standing -= 1; W.hurt++; out.push({ t: 'dark', standing: -1, text: 'Something keeps pace with you in the dark.' }); }
    else if (W.stops > 1 && r() < NOTICE * (W.stops - 1)) { G.standing -= 1; W.hurt++; W.noticed = true; out.push({ t: 'noticed', standing: -1, text: pick(NOTICED, r) }); }
    spend(G, W, 1, out);
  };
  if (slot.kind === 'hazard') {
    W.done.add(slot.key);
    if (choice === 0) { spend(G, W, 1, out); out.push({ t: 'around', text: 'You go the long way around.' }); }
    else if (r() < HAZARD_HURT) { G.standing -= 1; W.hurt++; out.push({ t: 'hurt', standing: -1, text: slot.hazard.text || 'It goes badly.' }); }
    else { W.day = Math.min(DAY, W.day + 1); out.push({ t: 'through', day: 1, text: 'You get through, and you’re ahead of the light.' }); }
    if (G.standing <= 0) { G.over = true; G.struck = true; }
    return out;
  }
  const paid = (slot.kind === 'person' || slot.kind === 'shelter') && choice === 1;
  if (paid && !K.spend(G, slot.kind === 'person' ? K.PRICE.story : K.PRICE.bed)) return out;   // can't afford it: nothing happens
  if (choice !== 0 && !paid) { W.done.add(slot.key); return out; }      // walked on: free
  W.done.add(slot.key);
  if (paid) out.push({ t: 'paid', cred: -(slot.kind === 'person' ? K.PRICE.story : K.PRICE.bed) });
  if (slot.kind === 'shelter') {   // wait here until the storm has passed (or rest an hour if none comes)
    const pending = W.storm && !W.gotStorm;
    W.sheltered = true; spend(G, W, pending ? Math.max(1, W.day - W.storm.at) : 1, out);
    if (paid) { G.standing = Math.min(K.MAX_STANDING, G.standing + 1); out.push({ t: 'rest', standing: 1, text: pending ? 'You sleep through the worst of it in a real bed.' : 'You sleep in a real bed. You wake up yourself again.' }); }
    else if (!pending && r() < .5) { G.standing = Math.min(K.MAX_STANDING, G.standing + 1); out.push({ t: 'rest', standing: 1, text: 'You rest out of the wind.' }); }
    else if (!pending) out.push({ t: 'rest', text: 'You rest. Nothing comes.' });
    return out;
  }
  stop();
  if (G.over) return out;
  if (slot.kind === 'find') {
    const f = slot.find;
    if (f.risk && r() < RISK_HURT) { G.standing -= 1; W.hurt++; out.push({ t: 'hurt', standing: -1, text: 'It costs you.' }); if (G.standing <= 0) { G.over = true; G.struck = true; } return out; }
    const c = findCard(G, W, f, f.risk ? 'rare' : 'uncommon');
    out.push({ t: 'card', card: c, guide: f.fact ? `${W.biome}:${f.id}` : null, text: f.risk ? 'It was worth it.' : '' });
    if (f.risk && r() < .25) { const k = K.keepOffer(G, 1)[0]; if (k) { K.takeKeep(G, k); out.push({ t: 'keep', keep: k }); } }
  } else if (slot.kind === 'person' && paid) {   // a bought story: always rare, and they still tell you what's coming
    const c = H.story(G.r, { theme: pick(['Kin', 'Work', 'Weather', 'Strange', 'Leaving'], r), place: G.walk.regionPlace || 'halsey', era: 'Later', rarity: 'rare' }); K.register({ cards: [c] }); const i = K.inst(c.id); G.deck.push(i);
    out.push({ t: 'card', card: i, text: 'They count the money twice, then tell it like they mean it.' });
    if (W.storm && !W.gotStorm) out.push({ t: 'warn', text: `“And weather’s coming: ${W.storm.words[0].toLowerCase()}.”`, storm: true });
  } else if (slot.kind === 'person') {
    const x = r();
    if (x < .6) { const c = H.story(G.r, { theme: pick(['Kin', 'Work', 'Weather', 'Strange', 'Leaving'], r), place: G.walk.regionPlace || 'halsey', era: 'Later', rarity: 'uncommon' }); K.register({ cards: [c] }); const i = K.inst(c.id); G.deck.push(i); out.push({ t: 'card', card: i, text: 'They tell you something on the way.' }); }
    else out.push({ t: 'warn', text: W.storm && !W.gotStorm ? `“Weather’s coming: ${W.storm.words[0].toLowerCase()}. Get under something.”` : '“Don’t stay out after dark. Not here.”', storm: !!W.storm });
  } else if (slot.kind === 'landmark') {
    out.push({ t: 'look', text: W.storm && !W.gotStorm ? `${W.storm.words[0]}: it’ll be here soon.` : 'Clear in every direction. You can see where each road goes.', reveal: true });
    if (r() < .35) { G.standing = Math.min(K.MAX_STANDING, G.standing + 1); out.push({ t: 'rest', standing: 1, text: 'The view settles you.' }); }
  } else if (slot.kind === 'minigame') {
    const s = score ?? 0;
    if (s >= .85) { const c = findCard(G, W, { id: 'count', title: 'A count that held', theme: 'Animals', fact: '' }, 'rare'); out.push({ t: 'card', card: c, text: 'A good count. People will repeat it.' }); }
    else if (s >= .55) { const c = findCard(G, W, { id: 'count', title: 'A count, close enough', theme: 'Animals', fact: '' }, 'uncommon'); out.push({ t: 'card', card: c, text: 'Close enough to write down.' }); }
    else out.push({ t: 'miss', text: 'Way off. You write it down anyway, and cross it out.' });
  }
  return out;
}

/* a find becomes a story card: its fact (if real) goes on the card, sourced */
function findCard(G, W, f, rarity) {
  const place = G.walk.regionPlace || 'halsey';
  const c = H.story(G.r, { theme: f.theme || 'Strange', place, era: f.fact ? 'Later' : 'Later', rarity });
  c.title = f.title; c.found = f.fact ? 'field' : undefined;
  if (f.fact) { c.fact = f.fact; c.src = f.src; c.art = { ...c.art, credit: 'Field Guide' }; }
  K.register({ cards: [c] }); const i = K.inst(c.id); G.deck.push(i); W.gained.push(i);
  return i;
}

/* leaving by an exit: the dark costs 1 if you stayed out in it */
function leave(G, W) {
  const out = [];
  if (W.night) { G.standing -= 1; W.hurt++; out.push({ t: 'dark', standing: -1, text: 'You walk the last of it in the dark.' }); }
  else if (W.storm && !W.gotStorm && W.day <= W.storm.at + 1 && G.r() < .5) {    // it catches you at the edge
    W.gotStorm = true; const hit = Math.max(1, (STORM_HIT[W.storm.kind] ?? 1) - 1); G.standing -= hit; W.hurt += hit; out.push({ t: 'storm', standing: -hit, text: `It catches you at the edge. ${W.storm.words[1]}` });
  }
  if (!W.hurt && !out.length) { G.standing = Math.min(K.MAX_STANDING, G.standing + 1); out.push({ t: 'clean', standing: 1, text: 'You walk it clean. It steadies you.' }); }   // only an unhurt Wander restores
  if (G.standing <= 0) { G.over = true; G.struck = true; }
  return out;
}

root.HWANDER_RULES = { DAY, setBiomes, start, offer, act, leave, defaultSlots, STORM_HIT, STORM_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
