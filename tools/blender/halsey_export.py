"""Check a Wander biome against the phone budget, then export it for the game.

In Blender: Text Editor, open this file, set OUT, Run Script. Headless:
    blender -b art/wander/sandhills.blend -P tools/blender/halsey_export.py -- --out prototypes/sitting/wander/sandhills.glb

Exports everything in the "wander" and "slots" collections (not the kit) as one .glb, with modifiers applied
(so each scatter object becomes one mesh), vertex colors, and custom properties as glTF extras (the game
reads halsey_* properties off the slot empties).

The budget, for a mid-range phone at 30 fps under the print shader:
  triangles  80,000 at most (warns from 60,000)
  meshes     40 at most (each is a draw call; one material, "ink", on everything)
  file       5 MB at most
  slots      a spawn, at least two exits, a person, two finds, a landmark, a hazard
"""
import os, sys
import bpy

LIMITS = {"tris": 80000, "tris_warn": 60000, "meshes": 40, "mb": 5.0}
NEED = {"spawn": 1, "exit": 2, "person": 1, "find": 2, "landmark": 1, "hazard": 1}
OUT = "//wander.glb"         # used when run from the Text Editor ("//" = next to the .blend)

def exportable():
    obs = []
    for cname in ("wander", "slots"):
        c = bpy.data.collections.get(cname)
        if c: obs += list(c.all_objects)
    return obs

def check():
    """Returns (ok, report lines)."""
    dg = bpy.context.evaluated_depsgraph_get(); tris = meshes = 0; kinds = {}; lines = []
    for ob in exportable():
        if ob.type == "MESH":
            ev = ob.evaluated_get(dg); m = ev.to_mesh()
            t = sum(len(p.vertices) - 2 for p in m.polygons); ev.to_mesh_clear()
            tris += t; meshes += 1 if t else 0
            if t > 25000: lines.append(f"  heavy: {ob.name} has {t:,} triangles")
        k = ob.get("halsey_kind")
        if k: kinds[k] = kinds.get(k, 0) + 1
    ok = True
    lines.insert(0, f"triangles {tris:,} (limit {LIMITS['tris']:,}), meshes {meshes} (limit {LIMITS['meshes']})")
    if tris > LIMITS["tris"]: ok = False; lines.append("  over the triangle budget: lower scatter density (Density Max in the scatter node) or simplify props")
    elif tris > LIMITS["tris_warn"]: lines.append("  near the triangle budget")
    if meshes > LIMITS["meshes"]: ok = False; lines.append("  too many meshes: join static props into one object")
    for k, n in NEED.items():
        if kinds.get(k, 0) < n: ok = False; lines.append(f"  missing slots: need {n} '{k}', have {kinds.get(k, 0)}")
    return ok, lines

def gltf_options():
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    o = {"export_format": "GLB", "use_selection": True, "export_extras": True, "export_apply": True, "export_yup": True}
    if "export_vertex_color" in props: o["export_vertex_color"] = "ACTIVE"        # Blender 4.2+
    elif "export_colors" in props: o["export_colors"] = True
    if "export_all_vertex_colors" in props: o["export_all_vertex_colors"] = False
    if "export_animations" in props: o["export_animations"] = False
    if "export_cameras" in props: o["export_cameras"] = False
    if "export_lights" in props: o["export_lights"] = False
    return o

def export(path, force=False):
    ok, lines = check()
    print("\n".join(lines))
    if not ok and not force:
        print("not exported: fix the problems above (or pass --force)"); return False
    if bpy.context.object and bpy.context.object.mode != "OBJECT": bpy.ops.object.mode_set(mode="OBJECT")
    for ob in bpy.context.view_layer.objects: ob.select_set(False)
    for ob in exportable():
        if ob.name in bpy.context.view_layer.objects: ob.select_set(True)
    path = bpy.path.abspath(path); os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, **gltf_options())
    mb = os.path.getsize(path) / 1e6
    print(f"exported {path}: {mb:.2f} MB" + ("  (over the 5 MB budget)" if mb > LIMITS["mb"] else ""))
    return True

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = a[a.index("--out") + 1] if "--out" in a else OUT
    export(out, force="--force" in a)
