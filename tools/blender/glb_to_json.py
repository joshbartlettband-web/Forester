"""Turn a .glb into an embedded glTF (.json) for hosts that won't serve .glb (the claude.ai artifact host).

    python3 tools/blender/glb_to_json.py prototypes/sitting/wander/*.glb --out /tmp/stage/wander

The binary buffer goes into the JSON as a base64 data URI. Three.js's GLTFLoader reads either form; the
game tries wander/<biome>.json first, then wander/<biome>.glb.
"""
import argparse, base64, json, os, struct

def convert(path, out_dir):
    data = open(path, "rb").read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF": raise ValueError(f"{path} is not a .glb")
    off, js, binc = 12, None, b""
    while off < length:
        clen, ctype = struct.unpack_from("<II", data, off); chunk = data[off + 8: off + 8 + clen]; off += 8 + clen
        if ctype == 0x4E4F534A: js = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942: binc = chunk
    if js.get("buffers"): js["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(binc).decode("ascii")
    os.makedirs(out_dir, exist_ok=True)
    dst = os.path.join(out_dir, os.path.splitext(os.path.basename(path))[0] + ".json")
    json.dump(js, open(dst, "w"), separators=(",", ":"))
    print(f"{dst}: {os.path.getsize(dst) / 1e6:.2f} MB")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("glb", nargs="+"); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    for p in a.glb: convert(p, a.out)
