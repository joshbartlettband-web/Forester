"""Build one Wander biome in Blender: real terrain, a path to the forks, the slots the game fills, and scatter.

Headless:
    blender -b -P tools/blender/halsey_build.py -- --biome sandhills --save art/wander/sandhills.blend --export prototypes/sitting/wander/sandhills.glb
In Blender: open the Text Editor, open this file, set BIOME below, Run Script. Then refine by hand and export
with halsey_export.py (it checks the phone budget first).

What it makes (Blender: X east, Y north, Z up; the player starts at the south edge and walks north):
  terrain      real elevation from wander/dem/<biome>.png (tools/blender/fetch_dem.py), scaled into a square
               patch `size` meters across and exaggerated by `relief`; procedural if there's no DEM yet.
               Gray vertex color: path pale, slopes and hollows darker. Float attributes d_<kit> hold the
               scatter density (0..1), painted from the rules in biomes.json; paint them by hand to move things.
  path         a ribbon from the start to a fork, then one branch to each exit. The game doesn't draw the ribbon:
               it wears two soft tracks into the ground where the ribbon lies, so move or widen it freely.
  water        a flat ribbon at the river's level, if the biome has a river; a round sheet if it has a lake (a playa).
               terrain options in biomes.json: river, lake, salt (white pans), burn (black ground past the landmark).
               The terrain's blue channel is low where the ground is bare: the game grows no grass or plants there.
  scatter.<kit> one object per kit: Geometry Nodes scatters the kit prop over the terrain by d_<kit> and
               realizes it. The export sends only the places; the game plants them from flora.glb.
  slots        empties the game fills each run: spawn, exit.0-2, person, find.0-2, landmark, hazard.0-1,
               minigame, shelter. Custom properties (exported as glTF extras): halsey_kind, halsey_slot,
               halsey_radius; landmarks also halsey_prop. Move them anywhere; set halsey_id on a find to pin
               a particular find from biomes.json there.
  landmark     the landmark prop, standing at its slot.
Re-running rebuilds everything except the kit (your edited props are kept); hand-moved slots are rebuilt
too, so save a copy, or pass --keep-slots to leave existing slot empties where you put them.
"""
import json, math, os, random, sys
import bpy, bmesh
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else os.path.dirname(bpy.data.texts[0].filepath) if bpy.data.texts else "."
sys.path.insert(0, HERE)
import halsey_kit as KIT

ROOT = os.path.dirname(os.path.dirname(HERE))
WANDER = os.path.join(ROOT, "prototypes", "sitting", "wander")
BIOME = "sandhills"          # used when run from the Text Editor
GRID = 96                    # terrain quads per side (96 -> about 18,000 triangles)

# ---------- helpers ----------
def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)

def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared))); return (p - (a + ab * t)).length

def poly_dist(p, pts):
    return min(seg_dist(p, pts[i], pts[i + 1]) for i in range(len(pts) - 1))

def load_dem(name):
    png, meta = os.path.join(WANDER, "dem", f"{name}.png"), os.path.join(WANDER, "dem", f"{name}.json")
    if not (os.path.exists(png) and os.path.exists(meta)): return None
    img = bpy.data.images.load(png, check_existing=True); img.colorspace_settings.name = "Non-Color"
    w, h = img.size; px = list(img.pixels)
    grid = [[px[(y * w + x) * 4] for x in range(w)] for y in range(h)]
    return grid, json.load(open(meta))

def sample(grid, u, v):     # bilinear, u,v in 0..1 (v=0 south)
    h, w = len(grid), len(grid[0]); x, y = u * (w - 1), v * (h - 1)
    x0, y0 = int(x), int(y); x1, y1 = min(w - 1, x0 + 1), min(h - 1, y0 + 1); fx, fy = x - x0, y - y0
    return (grid[y0][x0] * (1 - fx) + grid[y0][x1] * fx) * (1 - fy) + (grid[y1][x0] * (1 - fx) + grid[y1][x1] * fx) * fy

def clear():
    for ob in list(bpy.data.objects):
        if ob.users_collection and any(c.name == KIT.KIT for c in ob.users_collection): continue
        bpy.data.objects.remove(ob, do_unlink=True)
    for ng in list(bpy.data.node_groups):
        if ng.name.startswith("halsey_scatter"): bpy.data.node_groups.remove(ng)

def coll(name):
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    return c

# ---------- the build ----------
def build(biome, seed=7, keep_slots=False):
    B = json.load(open(os.path.join(WANDER, "biomes.json")))
    cfg, SLOTS = B["biomes"][biome], B["slots"]
    R = random.Random(seed); S = cfg["size"]; T = cfg["terrain"]; half = S / 2
    if not keep_slots: clear()
    dem = load_dem(biome)

    # the river, if any: north-south down the east side; the path keeps west of it
    river = None
    if T.get("river"):
        wid = 34 if T["style"] == "braided" else 14
        rx = lambda y: S * .3 + math.sin(y * .021 + seed) * 10
        river = {"x": rx, "w": wid, "d": lambda x, y: abs(x - rx(y))}
    if T.get("lake"):            # a playa: round, shallow, and off to one side. d is measured so its shore is at w / 2, like a river's
        lc, lr = Vector((S * .29, -S * .06)), S * .155
        def lake_d(x, y):
            q = Vector(((x - lc.x) * 1.12, (y - lc.y) * .82)); a = math.atan2(q.y, q.x); return max(0, q.length - lr * (1 + .10 * math.sin(a * 2 + seed) + .06 * math.sin(a * 5))) + (7 if q.length > lr * .5 else 0)
        river = {"d": lake_d, "w": 14, "lake": (lc, lr)}

    # the path: start at the south edge, a fork past the middle, one branch to each exit
    n_exit = SLOTS["exit"]
    start, fork = Vector((0, -half + 12)), Vector((R.uniform(-12, 12), S * .12))
    mid = [Vector((R.uniform(-18, 18), -half * .45)), Vector((R.uniform(-14, 14), 0))]
    trunk = [start, *mid, fork]
    xs = [-S * .3, -S * .02, S * .16] if river else [-S * .3, 0, S * .3]
    exits = [Vector((xs[j] + R.uniform(-6, 6), half - 12)) for j in range(n_exit)]
    branches = [[fork, fork.lerp(e, .5) + Vector((R.uniform(-8, 8), 0)), e] for e in exits]
    paths = [trunk] + branches

    # heights
    N = GRID; verts = []
    ground = dem[1]["ground_m"] if dem else 1000
    scale_h = (S / ground) * cfg.get("relief", 1)
    for j in range(N + 1):
        for i in range(N + 1):
            x, y = -half + S * i / N, -half + S * j / N
            if dem:
                g, meta = dem; z = (sample(g, i / N, j / N) * (meta["max_m"] - meta["min_m"])) * scale_h
            else:
                z = noise.fractal(Vector((x * T["scale"], y * T["scale"], seed)), 1.0, 2.0, 4) * T["amp"]
                if T["style"] == "dunes": z = abs(z) * 1.4
            z += noise.noise(Vector((x * .09, y * .09, seed + 3))) * .35        # small texture under foot
            verts.append([x, y, z])
    # river channel
    if river:
        if "lake" in river: h_lake = min(v[2] for v in verts)          # the basin is the lowest ground there is
        for v in verts:
            d = river["d"](v[0], v[1])
            if "lake" in river: v[2] = v[2] * smooth(7, 34, d) + (h_lake - .75 * (1 - smooth(6.9, 13, d)) + .25 * noise.noise(Vector((v[0] * .05, v[1] * .05, seed)))) * (1 - smooth(7, 34, d))
            else: v[2] -= 2.2 * (1 - smooth(river["w"] * .5, river["w"] * .5 + 9, d))
    # flatten along the path toward its own smoothed height, so walking feels level
    def h_at(x, y):
        i = max(0, min(N, round((x + half) / S * N))); j = max(0, min(N, round((y + half) / S * N))); return verts[j * (N + 1) + i][2]
    for v in verts:
        p = Vector((v[0], v[1])); d = min(poly_dist(p, pts) for pts in paths)
        w = 1 - smooth(2.5, 11, d)
        if w > 0:
            near = sum(h_at(v[0] + dx, v[1] + dy) for dx in (-6, 0, 6) for dy in (-6, 0, 6)) / 9
            v[2] = v[2] * (1 - w) + near * w
    zmin = min(v[2] for v in verts)
    for v in verts: v[2] -= zmin
    water_level = None
    if river:
        bed = [v[2] for v in verts if river["d"](v[0], v[1]) < river["w"] * (.3 if "lake" not in river else .55)]
        water_level = (min(bed) if bed else 0) + (.55 if "lake" not in river else .62)

    # slots: spawn, exits, then the rest placed by rule, spaced apart
    taken = [start, fork, *exits]
    def ok(p, lo, hi, spacing=22):
        if abs(p.x) > half - 10 or abs(p.y) > half - 10: return False
        if p.y < start.y + 18 or p.y > fork.y + 25: return False
        d = min(poly_dist(p, pts) for pts in paths)
        if not (lo <= d <= hi): return False
        if river and river["d"](p.x, p.y) < river["w"] * .5 + 4: return False
        return all((p - q).length >= spacing for q in taken)
    def place(lo, hi, prefer=None, tries=400):
        best = None
        for _ in range(tries):
            p = Vector((R.uniform(-half, half), R.uniform(-half, half)))
            if not ok(p, lo, hi): continue
            if prefer is None: best = p; break
            if best is None or prefer(p) > prefer(best): best = p
        if best is None: best = Vector((R.uniform(-30, 30), R.uniform(-half * .5, fork.y)))
        taken.append(best); return best
    slots = [("spawn", 0, start), *[("exit", j, e) for j, e in enumerate(exits)]]
    slots.append(("landmark", 0, place(8, 45, prefer=lambda p: h_at(p.x, p.y))))     # on a rise, seen from the path
    slots.append(("person", 0, place(3, 12)))
    for k in range(SLOTS["find"]): slots.append(("find", k, place(6, 38)))
    for k in range(SLOTS["hazard"]): slots.append(("hazard", k, place(4, 30)))
    slots.append(("shelter", 0, place(4, 22)))
    mg = place(4, 40, prefer=(lambda p: -river["d"](p.x, p.y)) if river else None)
    slots.append(("minigame", 0, mg))
    # badlands: gullied clay standing up wherever you don't need to walk
    def near_path(p):
        best = None
        for pts in paths:
            for a, b in zip(pts, pts[1:]):
                ab = b - a; q = a + ab * max(0, min(1, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
                if best is None or (p - q).length < (p - best).length: best = q
        return best
    clay = [0.0] * len(verts)
    if T["style"] == "badlands":
        lanes = [(p, near_path(p)) for _, _, p in slots]
        for idx, v in enumerate(verts):
            p = Vector((v[0], v[1])); keep = min(smooth(7, 19, min(poly_dist(p, pts) for pts in paths)), min(smooth(5, 15, seg_dist(p, a, b)) for a, b in lanes))
            if keep <= 0: continue
            q = Vector((v[0] * T["scale"], v[1] * T["scale"], seed)); big = noise.noise(q) * .5 + .5; rill = 1 - abs(noise.noise(q * 2.7 + Vector((9, 4, 0)))) * 2.1
            clay[idx] = keep * max(0, big * 1.35 - .30) * (.45 + .55 * max(0, rill)); v[2] += T["amp"] * 1.5 * clay[idx]
    # a level pad under each slot
    for kind, k, p in slots:
        for v in verts:
            d = math.hypot(v[0] - p.x, v[1] - p.y)
            if d < 7: v[2] = v[2] * smooth(3, 7, d) + h_at(p.x, p.y) * (1 - smooth(3, 7, d))

    # terrain mesh
    me = bpy.data.meshes.new("terrain"); bm = bmesh.new()
    bv = [bm.verts.new(v) for v in verts]
    for j in range(N):
        for i in range(N):
            a = j * (N + 1) + i; bm.faces.new((bv[a], bv[a + 1], bv[a + N + 2], bv[a + N + 1]))
    bm.to_mesh(me); bm.free(); me.shade_smooth()
    terrain = bpy.data.objects.new("terrain", me); coll("wander").objects.link(terrain)
    me.materials.append(KIT.ink_material())
    # shade: pale path and sand, darker slopes and hollows
    nrm = [v.normal.z for v in me.vertices]
    pd = [min(poly_dist(Vector((v.co.x, v.co.y)), pts) for pts in paths) for v in me.vertices]
    lmp = next(p for kind, _, p in slots if kind == "landmark"); away = (lmp - near_path(lmp)).normalized()
    def burned(x, y):            # past the burn line, away from the path, everything is black
        if not T.get("burn"): return 0
        s = (Vector((x, y)) - lmp).dot(away) + 5 * noise.noise(Vector((x * .06, y * .06, 2))) - 1.5; side = abs((Vector((x, y)) - lmp).cross(away)); return smooth(-1.2, 1.2, s) * (1 - smooth(58, 64, s)) * (1 - smooth(62, 72, side + 8 * noise.noise(Vector((x * .05, y * .05, 8)))))
    shade = []; bare = []
    for idx, v in enumerate(me.vertices):
        g = .52 - (1 - nrm[idx]) * 1.4
        i, j = idx % (N + 1), idx // (N + 1)
        if 0 < i < N and 0 < j < N:
            nb = (verts[idx - 1][2] + verts[idx + 1][2] + verts[idx - N - 1][2] + verts[idx + N + 1][2]) / 4
            g += max(-.15, min(.12, (v.co.z - nb) * .6))
        if T["style"] in ("dunes", "badlands") and nrm[idx] < .93: g += .12            # blowouts and bare slopes show pale
        if water_level is not None and v.co.z < water_level + .4: g = .78                 # sandbars and banks
        x, y = v.co.x, v.co.y; b = 0                                                     # bare: how far nothing grows here
        if T["style"] == "badlands": b = smooth(.02, .16, clay[idx]); g = g * (1 - b) + .80 * b
        if T.get("salt"):
            up_ = v.co.z - water_level; b = (1 - smooth(1.0, 1.7, up_)) * smooth(-.12, .05, noise.noise(Vector((x * .045, y * .045, 5)))) * smooth(1.2, 2.5, pd[idx])
            b = max(b, 1 - smooth(9, 13, (v.co.xy - lmp).length + 3 * noise.noise(Vector((x * .2, y * .2, 1))))); g = g * (1 - b) + .94 * b
        if T.get("lake"): b = (1 - smooth(.12, .34, v.co.z - water_level)) * (1 - smooth(16, 24, river["d"](x, y))); g = g * (1 - b) + .60 * b
        if T.get("burn"): b = burned(x, y); g = g * (1 - b) + .10 * b
        shade.append(max(.05, min(.95, g))); bare.append(b)
    col = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for idx, g in enumerate(shade): col.data[idx].color = (g, g, g * (1 - bare[idx]), 1)       # blue carries the bare ground: the game grows nothing there
    # scatter density attributes, one per kit
    pads = [p for _, _, p in slots]
    for rule in cfg["scatter"]:
        if rule.get("density", 0) <= 0: continue
        a = me.attributes.new(f"d_{rule['kit']}", "FLOAT", "POINT")
        for idx, v in enumerate(me.vertices):
            x, y = v.co.x, v.co.y; d = 1.0
            d *= smooth(rule.get("min_path", 3), rule.get("min_path", 3) + 2, pd[idx])
            if any(math.hypot(x - p.x, y - p.y) < 6 for p in pads): d = 0
            if "near_water" in rule: d *= (1 - smooth(rule["near_water"] * .6, rule["near_water"], river["d"](x, y))) if river else 0
            if bare[idx] > .3 and not rule.get("burned"): d = 0
            if rule.get("burned"): d *= burned(x, y)
            if river and river["d"](x, y) < river["w"] * .5 and not rule.get("on_sandbar"): d = 0
            if rule.get("on_sandbar"): d = d if (river and river["d"](x, y) < river["w"] * .45 and v.co.z > water_level - .1) else 0
            if "slope_max" in rule and (1 - nrm[idx]) > rule["slope_max"]: d = 0
            if "slope_min" in rule and (1 - nrm[idx]) < rule["slope_min"]: d *= .2
            a.data[idx].value = d
    terrain["halsey_biome"] = biome; terrain["halsey_size"] = S; terrain["halsey_grid"] = N
    if water_level is not None: terrain["halsey_water"] = round(water_level, 2)

    # path ribbon and water
    def ribbon(name, pts, width, z_of, g, step=3.0):
        dense = []
        for a, b in zip(pts, pts[1:]):
            n = max(1, int((b - a).length / step))
            dense += [a.lerp(b, t / n) for t in range(n)]
        dense.append(pts[-1])
        bm = bmesh.new(); prev = None
        for k, p in enumerate(dense):
            q = dense[min(len(dense) - 1, k + 1)] - dense[max(0, k - 1)]; nrm2 = Vector((-q.y, q.x)).normalized() * width / 2
            l = bm.verts.new((p.x + nrm2.x, p.y + nrm2.y, z_of(p) + .06)); r = bm.verts.new((p.x - nrm2.x, p.y - nrm2.y, z_of(p) + .06))
            if prev: bm.faces.new((prev[0], prev[1], r, l))
            prev = (l, r)
        m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free()
        c = m.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        for d in c.data: d.color = (g, g, g, 1)
        m.materials.append(KIT.ink_material())
        o = bpy.data.objects.new(name, m); coll("wander").objects.link(o); return o
    def zf(p):   # terrain height under a point, bilinear
        u, v = (p.x + half) / S * N, (p.y + half) / S * N; i, j = max(0, min(N - 1, int(u))), max(0, min(N - 1, int(v))); fx, fy = u - i, v - j
        g = lambda a, b: verts[b * (N + 1) + a][2]
        return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy
    for k, pts in enumerate(paths): ribbon(f"path.{k}", pts, 3.2 if k == 0 else 2.6, zf, .84)
    if river and "lake" in river:
        bm = bmesh.new(); c, R0 = river["lake"]; n = 40; rows = [[bm.verts.new((c.x + math.cos(k / n * math.tau) * R0 * q / 1.12, c.y + math.sin(k / n * math.tau) * R0 * q / .82, water_level - .06)) for k in range(n)] for q in (.02, .3, .6, .9, 1.35)]
        for a, b in zip(rows, rows[1:]):
            for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
        m = bpy.data.meshes.new("water"); bm.to_mesh(m); bm.free(); col2 = m.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        for d in col2.data: d.color = (.93, .93, .93, 1)
        m.materials.append(KIT.ink_material()); coll("wander").objects.link(bpy.data.objects.new("water", m))
    elif river:
        ys = [-half + 4 * t for t in range(int(S / 4) + 1)]
        ribbon("water", [Vector((river["x"](y), y)) for y in ys], river["w"], lambda p: water_level - .06, .93, step=4)

    # slots as empties (+ the landmark prop)
    sc = coll("slots")
    if not keep_slots or not sc.objects:
        for ob in list(sc.objects): bpy.data.objects.remove(ob, do_unlink=True)
        for kind, k, p in slots:
            e = bpy.data.objects.new(f"{kind}.{k}" if kind not in ("spawn", "person", "landmark", "shelter", "minigame") else kind, None)
            e.empty_display_type = "SPHERE" if kind != "exit" else "SINGLE_ARROW"; e.empty_display_size = 2.5
            e.location = (p.x, p.y, zf(p)); sc.objects.link(e)
            e["halsey_kind"], e["halsey_slot"], e["halsey_radius"] = kind, k, 6.0 if kind != "exit" else 9.0
            if kind == "landmark":
                prop = R.choice(cfg["landmarks"]); e["halsey_prop"] = prop
                lm = bpy.data.objects.new(f"landmark.{prop}", KIT.get(prop).data); lm.location = e.location; lm.rotation_euler.z = R.uniform(0, math.tau)
                if prop in ("butte", "falls", "toadstool", "saltflat", "burnline"): lm.rotation_euler.z = math.atan2(-away.x, away.y)     # these have a front: it faces the path
                coll("wander").objects.link(lm)

    # scatter: Geometry Nodes per kit, realized, one mesh each
    for rule in cfg["scatter"]:
        if rule.get("density", 0) > 0: scatter(terrain, rule, seed)
    if "lines" in [k for r in cfg["scatter"] for k in r]:
        for k in range(2):     # shelterbelts along field edges
            sb = bpy.data.objects.new(f"belt.{k}", KIT.get("shelterbelt").data); x = (-.42 + .84 * k) * S; y = R.uniform(-half * .4, half * .4)
            sb.location = (x, y, zf(Vector((x, y)))); sb.rotation_euler.z = math.pi / 2; coll("wander").objects.link(sb)
    bpy.context.view_layer.update()
    print(f"built {biome}: {S} m patch, {'real elevation' if dem else 'procedural terrain'}, {len(slots)} slots")
    return terrain

def scatter(terrain, rule, seed):
    kit = KIT.get(rule["kit"]); kit.hide_viewport = False
    name = f"halsey_scatter.{rule['kit']}"
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; L = ng.links
    out = N.new("NodeGroupOutput"); ter = N.new("GeometryNodeObjectInfo"); ter.inputs["Object"].default_value = terrain; ter.transform_space = "RELATIVE"
    dens = N.new("GeometryNodeInputNamedAttribute"); dens.data_type = "FLOAT"; dens.inputs["Name"].default_value = f"d_{rule['kit']}"
    dist = N.new("GeometryNodeDistributePointsOnFaces"); dist.distribute_method = "POISSON"
    small = rule["kit"] in ("tuft", "yucca", "crane", "sage"); big = rule["kit"] in ("oak", "cottonwood", "birch")
    dist.inputs["Distance Min"].default_value = .35 if small else 6.5 if big else 2.6
    dist.inputs["Density Max"].default_value = rule["density"]; dist.inputs["Seed"].default_value = seed
    kob = N.new("GeometryNodeObjectInfo"); kob.inputs["Object"].default_value = kit
    inst = N.new("GeometryNodeInstanceOnPoints")
    rz = N.new("FunctionNodeRandomValue"); rz.data_type = "FLOAT"; rz.inputs["Max"].default_value = math.tau
    comb = N.new("ShaderNodeCombineXYZ")
    rs = N.new("FunctionNodeRandomValue"); rs.data_type = "FLOAT"; rs.inputs["Min"].default_value = .75; rs.inputs["Max"].default_value = 1.3
    real = N.new("GeometryNodeRealizeInstances")
    L.new(ter.outputs["Geometry"], dist.inputs["Mesh"]); L.new(dens.outputs["Attribute"], dist.inputs["Density Factor"])
    L.new(dist.outputs["Points"], inst.inputs["Points"]); L.new(kob.outputs["Geometry"], inst.inputs["Instance"])
    L.new(rz.outputs["Value"], comb.inputs["Z"]); L.new(comb.outputs["Vector"], inst.inputs["Rotation"]); L.new(rs.outputs["Value"], inst.inputs["Scale"])
    L.new(inst.outputs["Instances"], real.inputs["Geometry"]); L.new(real.outputs["Geometry"], out.inputs["Geometry"])
    me = bpy.data.meshes.new(f"scatter.{rule['kit']}")
    ob = bpy.data.objects.new(f"scatter.{rule['kit']}", me); coll("wander").objects.link(ob)
    if "rows" in rule: ob["halsey_rows"] = rule["rows"]              # hand-planted: the export pulls each tree onto its row
    mod = ob.modifiers.new("scatter", "NODES"); mod.node_group = ng
    me.materials.append(KIT.ink_material())
    return ob

def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {"biome": BIOME, "seed": 7, "save": None, "export": None, "keep_slots": False}
    k = 0
    while k < len(a):
        if a[k] == "--keep-slots": out["keep_slots"] = True; k += 1; continue
        out[a[k].lstrip("-").replace("-", "_")] = a[k + 1]; k += 2
    out["seed"] = int(out["seed"]); return out

if __name__ == "__main__":
    A = args()
    build(A["biome"], A["seed"], A["keep_slots"])
    if A["save"]:
        os.makedirs(os.path.dirname(os.path.abspath(A["save"])), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A["save"]))
    if A["export"]:
        import halsey_export
        halsey_export.export(os.path.abspath(A["export"]))
