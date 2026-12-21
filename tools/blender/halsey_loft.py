"""Shared modelling helpers for the people and animal kits: lofted tubes with bone weights, gray per-face tone,
armatures, and clips keyed by function. Blender 4.2+ (tested headless on 5.3).

Conventions (Blender): Z up, a figure stands on the origin facing -Y; its left is +X. In the game that is +Z forward.
Tone is gray only, 0 dark to 1 pale. The game multiplies it by the tone it picks for that part of that person, so
paint detail here (a pale shirt front, a dark cuff), not the color of a coat.
"""
import math
import bpy
from mathutils import Vector, Matrix

def lerp(a, b, t): return a + (b - a) * t

class Part:
    """A mesh in the making: vertices with bone weights, faces with a tone and optional UVs."""
    def __init__(self): self.v, self.w, self.f, self.g, self.uv = [], [], [], [], {}
    def vert(self, p, w): self.v.append(Vector(p)); self.w.append(dict(w)); return len(self.v) - 1
    def face(self, idx, g=1.0, uv=None):
        self.f.append(tuple(idx)); self.g.append(g)
        if uv: self.uv[len(self.f) - 1] = uv
    def add(self, o):
        n = len(self.v); self.v += [v.copy() for v in o.v]; self.w += [dict(w) for w in o.w]
        for k, uv in o.uv.items(): self.uv[len(self.f) + k] = uv
        self.f += [tuple(i + n for i in f) for f in o.f]; self.g += o.g; return self
    def mirrored(self):
        """The same part on the other side: x flipped, L and R bones swapped."""
        o = Part(); o.v = [Vector((-v.x, v.y, v.z)) for v in self.v]
        sw = lambda b: b[:-1] + {"L": "R", "R": "L"}[b[-1]] if b[-1] in "LR" else b
        o.w = [{sw(b): x for b, x in w.items()} for w in self.w]
        o.f = [tuple(reversed(f)) for f in self.f]; o.g = list(self.g); return o
    def both(self): return Part().add(self).add(self.mirrored())
    def moved(self, d):
        for v in self.v: v += Vector(d)
        return self

def ring(c, a, b, w, g=1.0, bk=None, n=2.0):
    """A key ring: center, half width a, half depth b (front) and bk (back), bone weights, tone, squareness n (2 = ellipse)."""
    return {"c": Vector(c), "a": a, "b": b, "bk": b if bk is None else bk, "w": w, "g": g, "n": n}

def loft(keys, seg=12, sub=2, front=(0, -1, 0), cap=(True, True), tone=None, wfn=None):
    """A tube through the key rings, with `sub` smooth steps between them. tone(u, th) may override a face's tone
    (u: 0..1 along, th: 0 at the front, + toward its left). wfn(point) may override weights."""
    P = Part(); F = Vector(front); R = []
    K = len(keys)
    def cr(vals, i, t):       # Catmull-Rom, clamped at the ends
        p0, p1, p2, p3 = vals[max(0, i - 1)], vals[i], vals[i + 1], vals[min(K - 1, i + 2)]
        return .5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
    for i in range(K - 1):
        for s in range(sub):
            t = s / sub; A, B = keys[i], keys[i + 1]
            w = {b: lerp(A["w"].get(b, 0), B["w"].get(b, 0), t) for b in {*A["w"], *B["w"]}}
            R.append({"c": cr([k["c"] for k in keys], i, t), "a": max(.001, cr([k["a"] for k in keys], i, t)), "b": max(.001, cr([k["b"] for k in keys], i, t)),
                      "bk": max(.001, cr([k["bk"] for k in keys], i, t)), "n": lerp(A["n"], B["n"], t), "g": A["g"], "w": w})
    R.append(dict(keys[-1]))
    M = len(R); rows = []
    for i, r in enumerate(R):
        t = (R[min(M - 1, i + 1)]["c"] - R[max(0, i - 1)]["c"]); t = t.normalized() if t.length > 1e-6 else Vector((0, 0, 1))
        s = t.cross(F); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); f = s.cross(t).normalized()
        row = []
        for k in range(seg):
            th = k / seg * math.tau; x, y = math.sin(th), math.cos(th); e = 2 / r["n"]
            x, y = math.copysign(abs(x) ** e, x), math.copysign(abs(y) ** e, y)
            p = r["c"] + s * (x * r["a"]) + f * (y * (r["b"] if y > 0 else r["bk"]))
            row.append(P.vert(p, wfn(p) if wfn else r["w"]))
        rows.append(row)
    for i in range(M - 1):
        for k in range(seg):
            k2 = (k + 1) % seg; th = (k + .5) / seg * math.tau; th = th - math.tau if th > math.pi else th
            g = R[i]["g"]
            if tone: x = tone((i + .5) / (M - 1), th); g = g if x is None else x
            P.face((rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]), g)
    for end, row, flip in ((0, rows[0], True), (1, rows[-1], False)):
        if cap[end]:
            r = R[0 if end == 0 else -1]; c = P.vert(r["c"], P.w[row[0]])
            for k in range(seg):
                a, b = row[k], row[(k + 1) % seg]; P.face((c, b, a) if flip else (c, a, b), r["g"])
    return P

def ball(c, r, w, g=1.0, seg=8, rings=5, sc=(1, 1, 1)):
    c = Vector(c); keys = []
    P = Part(); rows = []
    for i in range(1, rings):
        ph = math.pi * i / rings
        rows.append([P.vert(c + Vector((math.sin(k / seg * math.tau) * math.sin(ph) * r * sc[0], -math.cos(k / seg * math.tau) * math.sin(ph) * r * sc[1], -math.cos(ph) * r * sc[2])), w) for k in range(seg)])
    for i in range(len(rows) - 1):
        for k in range(seg): P.face((rows[i][k], rows[i][(k + 1) % seg], rows[i + 1][(k + 1) % seg], rows[i + 1][k]), g)
    lo, hi = P.vert(c - Vector((0, 0, r * sc[2])), w), P.vert(c + Vector((0, 0, r * sc[2])), w)
    for k in range(seg): P.face((lo, rows[0][(k + 1) % seg], rows[0][k]), g); P.face((hi, rows[-1][k], rows[-1][(k + 1) % seg]), g)
    return P

def box(c, s, w, g=1.0, top=1.0):
    P = Part(); c = Vector(c); h = [Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2)) for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    i = [P.vert(c + v, w) for v in h]
    for f in ((3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): P.face([i[k] for k in f], g)
    P.face([i[k] for k in (4, 5, 6, 7)], g * top); return P

def rod(a, b, r, w, g=1.0, seg=6, r2=None):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); f = (0, 0, 1) if abs(d.y) > .7 else (0, -1, 0)
    return loft([ring(a, r, r, w, g), ring(b, r2 or r, r2 or r, w, g)], seg, 1, front=f)

# ---------- into Blender ----------
def ink_material():
    m = bpy.data.materials.get("ink")
    if m: return m
    m = bpy.data.materials.new("ink"); m.use_nodes = True; nt = m.node_tree
    at = nt.nodes.new("ShaderNodeVertexColor"); at.layer_name = "Col"; b = nt.nodes.get("Principled BSDF")
    nt.links.new(at.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 1.0; return m

def collection(name):
    c = bpy.data.collections.get(name)
    if not c: c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    return c

def to_object(name, P, arm, coll, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in P.v], [], P.f); me.update()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly in me.polygons:
        g = max(0.0, min(1.0, P.g[poly.index])); poly.use_smooth = smooth
        for li in poly.loop_indices: col.data[li].color = (g, g, g, 1)
    if P.uv:
        uv = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            q = P.uv.get(poly.index)
            for j, li in enumerate(poly.loop_indices): uv.data[li].uv = q[j] if q else (.02, .02)
    me.materials.append(ink_material())
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob); ob.parent = arm
    for b in {b for w in P.w for b in w}:
        vg = ob.vertex_groups.new(name=b)
        for i, w in enumerate(P.w):
            if w.get(b, 0) > .001: vg.add([i], w[b], "REPLACE")
    ob.modifiers.new("Armature", "ARMATURE").object = arm
    return ob

def armature(name, bones, coll):
    """bones: [(name, head, tail, parent or None)]"""
    ad = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, ad); coll.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
    for n, h, t, p in bones:
        b = ad.edit_bones.new(n); b.head, b.tail = h, t; b.use_connect = False
        if p: b.parent = ad.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in ob.pose.bones: pb.rotation_mode = "QUATERNION"
    return ob

def clip(arm, name, frames, fn, step=2):
    """A looping (or one-shot) clip. fn(t), t in 0..1, returns {bone: (rx, ry, rz)} in degrees about the armature's own
    axes, plus optional {"@bone": (dx, dy, dz)} offsets and {"%bone": size}. +rx tips an upright thing forward and swings a hanging one back."""
    if not arm.animation_data: arm.animation_data_create()
    act = bpy.data.actions.new(name); arm.animation_data.action = act; act.use_fake_user = True
    rest = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}; prev = {}
    for fr in [*range(0, frames, step), frames]:
        pose = fn(fr / frames)
        for pb in arm.pose.bones:
            r = pose.get(pb.name, (0, 0, 0)); B = rest[pb.name]
            Q = (Matrix.Rotation(math.radians(r[2]), 3, "Z") @ Matrix.Rotation(math.radians(r[1]), 3, "Y") @ Matrix.Rotation(math.radians(r[0]), 3, "X"))
            q = (B.inverted() @ Q @ B).to_quaternion()
            if pb.name in prev and prev[pb.name].dot(q) < 0: q.negate()
            prev[pb.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert("rotation_quaternion", frame=fr)
            d = pose.get("@" + pb.name)
            if d is not None or pb.parent is None:
                pb.location = B.inverted() @ Vector(d or (0, 0, 0)); pb.keyframe_insert("location", frame=fr)
            z = pose.get("%" + pb.name)
            if z is not None: pb.scale = (z, z, z); pb.keyframe_insert("scale", frame=fr)
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name
    arm.animation_data.action = None
    for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)

def export(path, colls):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    n = tris = 0
    for c in colls:
        for o in c.all_objects:
            o.select_set(True)
            if o.type == "MESH": n += 1; tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    o = {"filepath": path, "export_format": "GLB", "use_selection": True, "export_yup": True, "export_animations": True, "export_skins": True, "export_extras": True}
    for k, v in {"export_animation_mode": "NLA_TRACKS", "export_vertex_color": "ACTIVE", "export_all_vertex_colors": False, "export_force_sampling": True, "export_frame_step": 2,
                 "export_optimize_animation_size": True, "export_materials": "PLACEHOLDER", "export_all_influences": False, "export_rest_position_armature": True}.items():
        if k in props: o[k] = v
    bpy.ops.export_scene.gltf(**o)
    import os
    print(f"exported {path}: {n} parts, {tris:,} triangles in the whole kit, {os.path.getsize(path) / 1e6:.2f} MB")
