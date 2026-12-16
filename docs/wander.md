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

`WANDER=cautious|balanced|greedy node tools/playtest/walk-bot.js`, 400 to 500 runs each:

| Play | Struck from the record | Notes |
|---|---|---|
| No Wander | 19% | The game before the Wander |
| Cautious | ~22% | Few cards (0.4 a Wander), so a weaker deck |
| Balanced | ~30–33% | About a third of runs end early |
| Greedy | ~92% | Staying out after dark kills |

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
| Pine Ridge, shortgrass and badlands, Niobrara, Rainwater Basin, Loess Canyons, the salt marshes at Lincoln | not yet | One sourced find each so far; built in Blender, ready to export when routes branch north and south |

## Transitions

- **Into a sitting:** the five inks slide out of register and the land drains to paper before the sitting opens.
- **Into the crane count:** the print peels up off the press, and the count is underneath.
- **Back to the land:** the print settles back down.
- **Between Wanders:** the next place prints in from paper.

## Building it

`tools/blender/README.md`. The game reads `prototypes/sitting/wander/<biome>.glb` plus `biomes.json` (the published copy carries each model as `<biome>.json`, made with `tools/blender/glb_to_json.py`). `wander-rules.js` decides what happens, and `wander.js` draws it.

## Dev mode

Menu → **Dev mode** (on a computer, the footer button), or add `#dev` to the address. It's remembered on that device. A pink **DEV** tab on the right edge opens the panel:

- **Go to a stop** (1–12), **Wander in** any of the six built biomes, or **go straight to** a sitting, holdout, road event, arch, courthouse or the bridge.
- **Camera and walking:** behind / high / overhead, 1×, 3× or 8× speed, walk anywhere (through water and up cliffs), show all markers, and see the land without the print shader.
- **Jump to** the person, a find, the landmark, the shelter, a hazard, the cranes or an exit.
- **Weather and light:** full daylight, make it dark, bring a storm, clear the sky.
- **You:** can't be struck (standing never drops below 1), full standing, +100 cred, win the current sitting, fill the Field Guide, new run.
