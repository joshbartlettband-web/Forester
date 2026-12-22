# The Wander

Between sittings you walk a real Nebraska landscape, in portrait, for two to four minutes. You find things, meet someone, and choose a road at the far edge. Failure is always close.

## A Wander

| Slot | Per Wander | What it does |
|---|---|---|
| Person | 1 | A story card (60%) or a warning about the weather and the dark. |
| Finds | 3 | Each becomes a story card. A find with a real fact also becomes a Field Guide page. Risky finds pay a rare card, sometimes a keepsake, but hurt 35% of the time. |
| Landmark | 1 | Climb and look: shows the storm and the roads ahead; 35% chance of +1 standing. |
| Hazards | 2 | Real dangers of the place. One lies on the way; the second, if you range further. Go around (1 daylight) or push through (35% chance of −1 standing; otherwise you gain daylight). |
| Shelter | 1 | Wait out a storm here, or rest. |
| Mini-game | 0–1 | The crane count, in the river biomes. Others are named in `biomes.json` but not built yet. |
| Exits | 2–3 | The forks: the road you take to the next sitting, holdout, arch or courthouse. |

**Daylight** is 4 stops a Wander. Walking is free; stopping costs one.

**What goes wrong:**
- **Dark.** When daylight runs out, every stop costs 1 standing, and leaving in the dark costs 1 more.
- **Weather.** Each biome has its own: hail, blizzard, ice storm, thunderstorm, dust, fog. It's visible building in the west and hits when daylight falls to its mark. Hail, blizzard and ice cost 2 standing; others 1; fog costs a daylight. The shelter protects you, and it can catch you at the edge as you leave.
- **Being noticed.** Every stop after the first has a growing chance (7% per extra stop) of costing 1 standing. It never shows itself: pressed grass, footprints beside yours, your name said once.
- **Recovery.** Getting through a Wander unhurt restores 1 standing. The road restores nothing else.

## Balance

`WANDER=cautious|balanced|greedy node tools/playtest/walk-bot.js`, 800 runs each, with the generated road:

| Play | Struck from the record | Notes |
|---|---|---|
| No Wander | ~23% | The game without the Wander |
| Cautious | ~20% | Few cards (0.4 a Wander), so a weaker deck |
| Balanced | ~26% | About a quarter of runs end early |
| Greedy | ~83% | Staying out after dark kills |

## The biomes

Nebraska's four ecoregions (tallgrass, mixed-grass, Sandhills, shortgrass), and the landscapes inside them. Each uses real USGS 3DEP elevation for a real spot.

| Biome | On the road | Finds with facts (sourced in `biomes.json`) |
|---|---|---|
| The planted forest | yes | Hand-planted from 1902; the green glacier of redcedar; 25,000 acres |
| The Sandhills | yes | Blowout penstemon; Sandhills lakes as the aquifer at the surface; prairie rattlesnakes in prairie dog towns |
| The Loup valleys | yes | Pawnee earth lodge villages |
| The Platte | yes | 80% of the world's sandhill cranes; the braided river |
| The farm country | yes | Center pivots; Minuteman launch facilities |
| The Missouri bluffs | yes | 350-year-old bur oaks; eastern deciduous forest at its western edge |
| The badlands | yes | Toadstool's trackways; the locked mammoths; prairie dog towns |
| The Pine Ridge | yes | Bighorn sheep brought back; the Belmont tunnel; the pines and the fires |
| The Niobrara valley | yes | Spring-fed waterfalls; where eastern and western trees meet; otters |
| The Loess Canyons | yes | Wind-laid silt; neighbors burning back redcedar together; the burying beetle |
| The Rainwater Basin | yes | Playas on the flyway; the wartime airfields |
| The salt marshes at Lincoln | yes | Saline wetlands and what lives only there |

## The road

Each Survey draws its own road (`route` in `gen.js`): it always starts in the planted forest, always goes through the Sandhills, and always ends at the river. Six of the other nine landscapes lie between, in the order you'd come to them. That's nine landscapes over twelve stops, so the river and two others last two stops. Each landscape has its own places, nearby histories and nations.

## The people

Everyone you meet is a 3D figure built from one kit: one skeleton, 49 parts (hair, hats, coats, aprons, boots, things to carry) and 19 movements. The kit is one 1.4 MB file, however many people there are.

- **The face is your drawing.** The ink is lifted off the paper and laid on the 3D head, lined up at the eyes, chin and sides.
- **The body follows the drawing.** `LOOKS` in `prototypes/sitting/people.js` says, for each drawing, what they wear, how they're built and how they stand. Skin, build, stoop and pace vary a little with each generated person.
- **You** are generated the same way from the collector's name and age, seen from behind. Low standing bends your back, and you flinch when you're hurt.
- **The people waiting at the roads' ends** are the tellers you'd sit with, so you can see who's there before you choose.
- Tellers from Native nations wear the same contemporary clothes as everyone else. Their look comes only from the drawing.

`cast.html` is a turntable of every person, animal and movement, opened from the dev panel (**The cast, up close**). It isn't part of play.

## The animals

Crane, meadowlark, bison, coyote, jackrabbit, pronghorn, box turtle, bighorn sheep, prairie dog, burrowing owl and snow goose, each only in the biomes where it belongs (`RANGE` in `animals.js`). They graze, look up, and run or fly if you come too close. Seeing one adds a Field Guide page with a sourced fact. They cost no daylight and change no odds.

## The land

- **Ground:** worn wheel tracks along the roads, bare sand on the dunes, crop rows in the farm country, needle litter under the pines, wet banks by the rivers, cloud shadows passing over.
- **Sky:** drifting clouds, a low sun in the southwest, a moon and stars at night, a storm that builds in the west, and the far country on the horizon in the outline of that part of the state.
- **What grows there:** ponderosa and redcedar, cottonwood, bur oak. Then, sown fresh each walk: seedlings, stumps and logs in the planted forest; yucca, sunflowers, prickly pear and blowout penstemon in the Sandhills; cattails and milkweed on the rivers; standing corn and bales in the farm country; bluestem and coneflowers on the bluffs. Fences and line poles where they'd be.
- Trees stop you, and you go around. Plants don't. None of it changes the odds.

`land.js` draws all of this. The models come from `tools/blender/halsey_flora.py`.

**The six newer ones** add banded clay and caprock (badlands), burned snags (Pine Ridge), a waterfall that moves (Niobrara), a hillside just burned (Loess Canyons), a shallow lake (Rainwater Basin) and a cracked salt pan (salt marshes). Bare ground is painted into the terrain's vertex color: wherever blue is lower than red, the game grows nothing.

## Sitting with someone

The Wander doesn't end when you sit down. Its canvas moves into the frame above your cards: the same person, in the same place, seen over your shoulder.

- **What they'll do today shows in how they sit.** Doubt folds their arms, until you give them what they wanted. Asking leans them in. Quiet looks away. When they tell one of theirs, they talk with their hands.
- **They answer the size of a telling.** A weak one and they look off; a fair one gets a nod; a strong one leans them in; a very strong one makes them start, then laugh.
- **They warm up.** They begin turned a little away and come round to you as cred nears the threshold. The camera comes closer.
- **A day passes** over the two of you: gold, night, morning.
- **Won:** they hand you something when you trade. **Lost:** they turn away.
- **The photograph is on the back.** Tap the place name to turn the picture over. If the 3D can't load, the sitting uses the photograph.

`sit`, `told`, `intent`, `pass`, `end` and `hand` in `wander.js` do this; the stage code is near the top of the script in `sitting.html`. The postures are clips in `halsey_people.py`, each with a seated version.

## The picture

- Shadows, a pen line around shapes, grass that bends in the wind and around your legs, water, smoke and falling weather.
- The camera follows over your shoulder and moves in when you stop to talk.
- If a phone can't keep up, the picture steps down one level at a time: resolution, then grass, then shadows (`LEVELS` in `wander.js`).
- If the 3D files don't load, that stop uses the older fork screen, and the next stop tries again.

## Transitions

- **Into a sitting:** the camera holds on the teller's face, then the five inks slide out of register, and come back together with the two of you in the frame above your cards.
- **Into the crane count:** the print peels up off the press, and the count is underneath.
- **Back to the land:** the print settles back down.
- **Between Wanders:** the next place prints in from paper.

## Building it

`tools/blender/README.md`. The game reads `prototypes/sitting/wander/<biome>.glb` plus `biomes.json` (the published copy carries each model as `<biome>.json`, made with `tools/blender/glb_to_json.py`). `wander-rules.js` decides what happens, and `wander.js` draws it.

## Dev mode

Menu → **Dev mode** (on a computer, the footer button), or add `#dev` to the address. It's remembered on that device. A pink **DEV** tab on the right edge opens the panel:

- **Go to a stop** (1–12), **Wander in** any of the twelve biomes, or **go straight to** a sitting, holdout, road event, arch, courthouse or the bridge.
- **Camera and walking:** behind / high / overhead, 1×, 3× or 8× speed, walk anywhere (through water and up cliffs), show all markers, and see the land without the print shader.
- **Jump to** the person, a find, the landmark, the shelter, a hazard, the cranes or an exit.
- **Weather and light:** full daylight, make it dark, bring a storm, clear the sky.
- **You:** can't be struck (standing never drops below 1), full standing, +100 cred, win the current sitting, fill the Field Guide, new run.
