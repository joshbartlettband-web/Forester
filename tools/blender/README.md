# The Wander, in Blender

Scripts that build each Wander biome as a gray-box you refine by hand, then export for the phone. They're written for Blender 4.2 or newer and tested headless on Blender 5.3.

| File | Runs in | What it does |
|---|---|---|
| `fetch_dem.py` | plain Python (numpy, Pillow) | Fetches real elevation from USGS 3DEP for each biome's spot in `biomes.json`. Writes `prototypes/sitting/wander/dem/<biome>.png` (16-bit) and `.json` (the real meters). |
| `halsey_flora.py` | Blender | The plants, trees and landmarks. Plants and trees go to one shared file, `flora.glb`, that every biome plants from. |
| `halsey_kit.py` | Blender | Puts a copy of each plant and landmark a biome needs in its `kit` collection. Its own simple props are only a fallback now. |
| `halsey_build.py` | Blender | Builds one biome: terrain, path and forks, water, slots, scatter. |
| `halsey_export.py` | Blender | Checks the phone budget, then exports `prototypes/sitting/wander/<biome>.glb`. |
| `halsey_loft.py` | Blender | Shared helpers for bodies: lofted shapes, skeletons, movements, export. |
| `halsey_people.py` | Blender | The people kit: one skeleton, 49 parts, 19 movements. |
| `halsey_animals.py` | Blender | Eleven animals with their own skeletons and movements. |
| `glb_to_json.py` | Python | Converts .glb to embedded glTF (`<biome>.json`) for publishing; the artifact host won't serve .glb. The game tries `.json` first, then `.glb`. |

The biomes, their facts and their dangers are in `prototypes/sitting/wander/biomes.json`, shared with the game. The `.blend` files are in `art/wander/`.

## Refining a biome

1. Open `art/wander/<biome>.blend`.
2. **Landmarks:** edit them in the `kit` collection, keeping the name. Rebuilding keeps your edits. **Trees and plants** are shared by every biome, so edit those in `flora.blend` (next section): the biome file only says where they stand.
3. **Where things grow:** each kit has a density attribute on the terrain, `d_pine`, `d_tuft` and so on. Paint it in Weight Paint mode: select the terrain, pick the attribute in Object Data > Attributes. Or change Density Max in the `scatter.<kit>` object's Geometry Nodes.
4. **Slots:** the empties in the `slots` collection are where the game puts things each run: `spawn`, `exit.0`–`exit.2`, `person`, `find.0`–`find.2`, `landmark`, `hazard.0`–`hazard.1`, `shelter`, `minigame`. Move them anywhere. Their custom properties are read by the game:
   - `halsey_kind` and `halsey_radius` (how close you must walk)
   - `halsey_id` on a find pins one particular find from `biomes.json` to that spot
   - `halsey_prop` on the landmark names the kit prop shown there
5. **Ground:** sculpt or edit the terrain freely, moving points up and down. The path ribbons aren't drawn: the game wears two soft tracks into the ground wherever they lie, so move or widen them to move the road. Keep the paths and slot pads walkable: the game walks you over the terrain and won't climb steep slopes or wade deep water.
6. **Export:** in the Text Editor, open `halsey_export.py`, set `OUT` to `../../prototypes/sitting/wander/<biome>.glb` (relative to the .blend), and Run Script. It refuses to export over budget and tells you what's heavy.

## Refining the trees and plants

1. Open `art/wander/flora.blend`. Edit any mesh and keep its name. `pine.0` and `pine.1` are the two pines you see up close; `pine.far` is the light one for the distance. `yucca.0`, `sunflower.0` and the rest have one version.
2. Export without rebuilding, so your edits are kept:
   ```
   blender -b art/wander/flora.blend -P tools/blender/halsey_flora.py -- --keep --export prototypes/sitting/wander/flora.glb
   ```
3. Keep a near tree under about 1,100 triangles, a far one under 210 and a small plant under 220.

Small plants are drawn heavier than life (`BOLD` and `GROWN` in the script), or they vanish into the grass on a phone. Which flowers, reeds and crops are sown, and how many, is `SOWN` in `prototypes/sitting/land.js`; fences and line poles are `FENCED`.

## Refining the people and animals

1. Open `art/wander/people.blend` (or `animals.blend`).
2. Edit any part's mesh and keep its name: the game picks parts by name (`hair-bob`, `top-coat`, `hat-western`).
3. Weights and movements can be edited too. Keep the bone names and the action names (`walk`, `sit`, `listen`).
4. Export without rebuilding, so your edits are kept:
   ```
   blender -b art/wander/people.blend -P tools/blender/halsey_people.py -- --keep --export prototypes/sitting/wander/people.glb
   ```
   Running the script **without** `--keep` rebuilds the whole kit and replaces your edits.
5. To change who wears what, edit `LOOKS` in `prototypes/sitting/people.js`. Check it on the turntable, `prototypes/sitting/cast.html`, from a local server.

## Rebuilding from scratch (headless)

```
python3 tools/blender/fetch_dem.py sandhills
blender -b -P tools/blender/halsey_build.py -- --biome sandhills --save art/wander/sandhills.blend --export prototypes/sitting/wander/sandhills.glb
```

Options: `--seed N` lays out a different path and slots. `--keep-slots` leaves your hand-placed slot empties where they are.

## The budget

The game runs this on a mid-range phone at 30 frames a second, under the ink-print shader:

| Limit | Value |
|---|---|
| Triangles | 80,000 at most; it warns from 60,000 |
| Meshes | 40 at most, one draw call each |
| Material | one, `ink`, using the vertex color |
| File size | 5 MB at most (the built ones are about 0.5 MB) |

Color is only gray: the game prints brightness in the inks of the hour (dawn, day, gold, night), so light parts print pale and dark parts print in the darkest ink.

The check counts the land and landmarks. Plants are added by the game, which draws only those in view, detailed ones close by and light ones beyond. All told a frame runs from about 90,000 to 150,000 triangles counting people, grass and shadows, the most in the forest and beside the corn.

The `tuft` scatter is only for looking at in Blender. The game grows its own grass around you, which costs nothing to download.

Draco compression is off. If your Blender has it, the export is smaller, but the game would then need the Draco decoder; ask before turning it on.

## The biomes

Land and landmarks only; the game adds the plants.

| Biome | File | Triangles | Size |
|---|---|---|---|
| The planted forest (Halsey) | `forest` | 18,970 | 0.48 MB |
| The Sandhills (near Thedford) | `sandhills` | 19,780 | 0.53 MB |
| The Loup valleys (near Burwell) | `loup` | 19,702 | 0.50 MB |
| The Platte (near Gibbon) | `platte` | 19,130 | 0.47 MB |
| The farm country (near York) | `pivots` | 20,848 | 0.53 MB |
| The Missouri bluffs (Ponca) | `bluffs` | 19,124 | 0.47 MB |
| Shortgrass and badlands | `shortgrass` | 19,860 | 0.52 MB |
| The Pine Ridge | `pineridge` | 19,933 | 0.55 MB |
| The Niobrara valley | `niobrara` | 21,096 | 0.63 MB |
| The Loess Canyons | `loess` | 19,432 | 0.50 MB |
| The Rainwater Basin | `rainwater` | 19,320 | 0.47 MB |
| The salt marshes at Lincoln | `saline` | 19,632 | 0.50 MB |

All twelve are in the game. Each Survey's road passes through nine of them (`route` in `prototypes/sitting/gen.js`).

**Bare ground** (badlands clay, salt, burned slopes, lakebeds) is painted into the terrain's vertex color: red and green hold the shade, and blue is lowered where nothing should grow. Paint blue down in Vertex Paint to clear a patch.
