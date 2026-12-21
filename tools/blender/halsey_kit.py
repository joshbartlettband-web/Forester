"""The Wander's prop kit: low-poly, gray, built by code so you can refine it by hand.

Every prop is one mesh in the "kit" collection, standing on the origin, about real size in meters, with a
gray vertex color ("Col"). The game prints everything in five inks by brightness, so gray is all a prop
needs: light parts print pale, dark parts print in the darkest ink. Keep props small: the whole patch has
to fit a phone (see halsey_export.py for the budget).

Refining: edit any kit object in Blender, keeping its name. halsey_build.py only builds a kit object when it
doesn't exist yet, so your edits survive rebuilding the biome. Run alone (Text Editor > Run Script) to
(re)build the whole kit in the open file.
"""
import math, random
import bpy, bmesh

KIT = "kit"

def _coll():
    c = bpy.data.collections.get(KIT)
    if not c:
        c = bpy.data.collections.new(KIT); bpy.context.scene.collection.children.link(c)
    c.hide_render = True
    return c

def ink_material():
    """One material for everything: the vertex color, nothing else. glTF carries it as COLOR_0."""
    m = bpy.data.materials.get("ink")
    if m: return m
    m = bpy.data.materials.new("ink"); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes.get("Principled BSDF")
    attr = nt.nodes.new("ShaderNodeVertexColor"); attr.layer_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 1.0
    return m

def _finish(name, bm, shade):
    """bmesh -> object in the kit, with a gray per-corner color: shade(face_center_z, normal_z) -> 0..1."""
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly in me.polygons:
        cz = sum(me.vertices[v].co.z for v in poly.vertices) / len(poly.vertices)
        g = max(0.0, min(1.0, shade(cz, poly.normal.z)))
        for li in poly.loop_indices: col.data[li].color = (g, g, g, 1.0)
    me.materials.append(ink_material())
    ob = bpy.data.objects.new(name, me); _coll().objects.link(ob)
    return ob

def _cyl(bm, r1, r2, h, seg, z=0.0, x=0.0, y=0.0):
    ret = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, verts=ret["verts"], vec=(x, y, z + h / 2))
    return ret["verts"]

def _box(bm, sx, sy, sz, x=0.0, y=0.0, z=0.0):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=ret["verts"], vec=(sx, sy, sz)); bmesh.ops.translate(bm, verts=ret["verts"], vec=(x, y, z + sz / 2))
    return ret["verts"]

# ---------- plants ----------
def tuft():          # three crossed blades: cheap grass that prints as hatching
    bm = bmesh.new()
    for k in range(3):
        a = k * math.pi / 3; ca, sa = math.cos(a) * .18, math.sin(a) * .18
        v = [bm.verts.new((-ca, -sa, 0)), bm.verts.new((ca, sa, 0)), bm.verts.new((ca * .3, sa * .3, .55))]
        bm.faces.new(v)
    return _finish("tuft", bm, lambda z, n: .32 + z * .5)
def yucca():
    bm = bmesh.new()
    for k in range(7):
        a = k / 7 * math.tau; bm.faces.new([bm.verts.new((0, 0, 0)), bm.verts.new((math.cos(a) * .08, math.sin(a) * .08, 0)), bm.verts.new((math.cos(a) * .45, math.sin(a) * .45, .6))])
    _cyl(bm, .02, .015, 1.4, 4)
    return _finish("yucca", bm, lambda z, n: .45 + z * .2)
def pine():
    bm = bmesh.new(); _cyl(bm, .18, .12, 2.5, 5)
    for i in range(4): _cyl(bm, 2.4 * (1 - i * .2), 0.05, 3.2, 7, z=2 + i * 2.1)
    return _finish("pine", bm, lambda z, n: .16 + max(0, n) * .12)
def cedar():
    bm = bmesh.new(); _cyl(bm, 1.3, .05, 4.2, 8, z=.4); _cyl(bm, .12, .1, .6, 4)
    return _finish("cedar", bm, lambda z, n: .12 + max(0, n) * .08)
def _canopy(name, r, h, trunk, light):
    bm = bmesh.new(); _cyl(bm, trunk, trunk * .7, h * .55, 6)
    for (x, y, z, s) in [(0, 0, h * .62, 1), (r * .45, .2, h * .52, .7), (-r * .4, -.3, h * .55, .75), (.1, r * .4, h * .72, .6)]:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * s)
        bmesh.ops.scale(bm, verts=ret["verts"], vec=(1, 1, .8)); bmesh.ops.translate(bm, verts=ret["verts"], vec=(x, y, z))
    return _finish(name, bm, lambda z, n: light + max(0, n) * .18 - (0.1 if z < h * .5 else 0))
def cottonwood(): return _canopy("cottonwood", 4.2, 16, .45, .3)
def oak(): return _canopy("oak", 3.4, 11, .5, .22)
def birch(): return _canopy("birch", 1.6, 9, .14, .55)
def shelterbelt():   # a row segment of mixed trees, 30 m long
    bm = bmesh.new()
    for i in range(10): _cyl(bm, 1.6, .1, 6 + (i % 3), 6, x=i * 3 - 13.5, z=.5); _cyl(bm, .14, .1, .6, 4, x=i * 3 - 13.5)
    return _finish("shelterbelt", bm, lambda z, n: .2 + max(0, n) * .1)

# ---------- people's things ----------
def fencepost():
    bm = bmesh.new(); _box(bm, .12, .12, 1.3)
    return _finish("fencepost", bm, lambda z, n: .3)
def windmill():
    bm = bmesh.new()
    for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        v = _box(bm, .12, .12, 11)
        for vv in v:
            t = vv.co.z / 11; vv.co.x += a * 1.1 * (1 - t); vv.co.y += b * 1.1 * (1 - t)
    for k in range(16):
        ang = k / 16 * math.tau; v = _box(bm, .05, .5, 1.6, z=-.8)
        bmesh.ops.rotate(bm, verts=v, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(ang, 3, "Y"))
        bmesh.ops.translate(bm, verts=v, vec=(0, .7, 11.6))
    _box(bm, .05, 2.6, 1.2, y=-1.4, z=11)
    return _finish("windmill", bm, lambda z, n: .25 if z < 10.5 else .4)
def stock_tank():
    bm = bmesh.new(); _cyl(bm, 2.6, 2.6, .8, 16)
    return _finish("stock-tank", bm, lambda z, n: .55 if n > .9 else .35)
def lookout():
    bm = bmesh.new()
    for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        v = _box(bm, .25, .25, 18)
        for vv in v: t = vv.co.z / 18; vv.co.x += a * 2.4 * (1 - t * .6); vv.co.y += b * 2.4 * (1 - t * .6)
    _box(bm, 3.2, 3.2, 2.4, z=18); _cyl(bm, 2.6, .1, 1.4, 4, z=20.4)
    return _finish("lookout", bm, lambda z, n: .2 if z < 17 else .45)
def pivot():         # one tower and 50 m of pipe; the game turns it
    bm = bmesh.new(); _box(bm, 50, .35, .35, x=25, z=3.4)
    for i in range(1, 5):
        x = i * 12; _cyl(bm, .1, .1, 3.4, 4, x=x - .9); _cyl(bm, .1, .1, 3.4, 4, x=x + .9)
        w = _cyl(bm, .8, .8, .3, 10, x=x); bmesh.ops.rotate(bm, verts=w, cent=(x, 0, .15), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "Y"))
    _cyl(bm, .5, .4, 4, 8)
    return _finish("pivot", bm, lambda z, n: .45)
def elevator():
    bm = bmesh.new()
    for i in range(4): _cyl(bm, 2.6, 2.6, 26, 14, x=i * 5.2)
    _box(bm, 5, 5, 8, x=-5, z=20); _box(bm, 4, 6, 6, x=-5)
    return _finish("elevator", bm, lambda z, n: .75 if n < .5 else .6)
def house():
    bm = bmesh.new(); _box(bm, 7, 6, 4)
    v = _cyl(bm, 5.4, .1, 2.8, 4, z=4); bmesh.ops.rotate(bm, verts=v, cent=(0, 0, 4), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 4, 3, "Z"))
    _box(bm, .8, .8, 2.2, x=1.8, y=.8, z=5)
    return _finish("house", bm, lambda z, n: .7 if z < 4 else .28)
def nursery_shed():
    bm = bmesh.new(); _box(bm, 10, 5, 3); _box(bm, 10.4, 5.4, .3, z=3)
    return _finish("nursery-shed", bm, lambda z, n: .6)
def lodge_ring():    # the ring left by an earth lodge: a low circular mound
    bm = bmesh.new(); ret = bmesh.ops.create_circle(bm, cap_ends=False, segments=24, radius=6)
    v = ret["verts"]; ring = bmesh.ops.extrude_edge_only(bm, edges=bm.edges[:])["geom"]
    for e in ring:
        if isinstance(e, bmesh.types.BMVert): e.co *= 1.25; e.co.z = .6
    return _finish("earthlodge-ring", bm, lambda z, n: .5)
def blind():
    bm = bmesh.new(); _box(bm, 4, 2.5, 2.2); _box(bm, 4.4, 2.9, .2, z=2.2)
    return _finish("blind", bm, lambda z, n: .35)
def bridge_pier():
    bm = bmesh.new(); _box(bm, 2, 2, 7); _box(bm, 2.4, 30, .8, z=7)
    return _finish("bridge-pier", bm, lambda z, n: .55)
def rock(name="butte", h=14, r=9, seed=3):
    bm = bmesh.new(); random.seed(seed); _cyl(bm, r, r * .65, h, 9)
    for v in bm.verts: v.co.x += random.uniform(-1, 1); v.co.y += random.uniform(-1, 1)
    return _finish(name, bm, lambda z, n: .65 - (z / h) * .2)
def toadstool(): return rock("toadstool", 5, 3, 7)
def crane():
    bm = bmesh.new(); _cyl(bm, .03, .03, .8, 4, x=.05); _cyl(bm, .03, .03, .8, 4, x=-.05)
    b = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.32)["verts"]; bmesh.ops.scale(bm, verts=b, vec=(1.6, .8, .8)); bmesh.ops.translate(bm, verts=b, vec=(0, 0, 1.0))
    _cyl(bm, .04, .03, .7, 4, x=.42, z=1.0)
    return _finish("crane", bm, lambda z, n: .6 if z < 1.5 else .3)
def overlook():
    bm = bmesh.new(); _box(bm, 6, 3, .3, z=1); [_box(bm, .15, .15, 1, x=x, y=y) for x in (-2.8, 2.8) for y in (-1.3, 1.3)]
    return _finish("overlook", bm, lambda z, n: .5)
def old_oak():
    o = _canopy("old-oak", 6.5, 17, 1.1, .18); return o
def falls(): return rock("falls", 6, 5, 11)
def saltflat():
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=16, radius=8)
    return _finish("saltflat", bm, lambda z, n: .9)
def burnline():
    bm = bmesh.new(); _box(bm, 40, 3, .05)
    return _finish("burnline", bm, lambda z, n: .08)

BUILDERS = {"tuft": tuft, "yucca": yucca, "pine": pine, "cedar": cedar, "cottonwood": cottonwood, "oak": oak, "birch": birch, "shelterbelt": shelterbelt,
            "fencepost": fencepost, "windmill": windmill, "stock-tank": stock_tank, "lookout": lookout, "pivot": pivot, "elevator": elevator, "house": house,
            "nursery-shed": nursery_shed, "earthlodge-ring": lodge_ring, "blind": blind, "bridge-pier": bridge_pier, "butte": rock, "toadstool": toadstool,
            "crane": crane, "overlook": overlook, "old-oak": old_oak, "falls": falls, "saltflat": saltflat, "burnline": burnline}

def get(name):
    """The kit object called name, built if it isn't in the file yet (your hand edits are kept)."""
    ob = bpy.data.objects.get(name)
    if ob: return ob
    import halsey_flora as FL                                    # trees, plants and landmarks are drawn there
    made = FL.TREES.get(name) or FL.SMALL.get(name) or FL.LANDMARKS.get(name)
    if made:
        ob = FL.mesh(name, made()); c = bpy.data.collections.get(KIT)
        if not c: c = bpy.data.collections.new(KIT); bpy.context.scene.collection.children.link(c)
        c.objects.link(ob); ob.hide_render = True; return ob
    if name not in BUILDERS: raise KeyError(f"no kit builder for {name!r}")
    ob = BUILDERS[name](); ob.name = name
    return ob

if __name__ == "__main__":
    for n in BUILDERS: get(n)
    print(f"kit: {len(BUILDERS)} props in the '{KIT}' collection")
