"""Fetch real elevation for a Wander biome from the USGS 3D Elevation Program (3DEP).

    python3 tools/blender/fetch_dem.py sandhills            # one biome, using its "dem" spot in biomes.json
    python3 tools/blender/fetch_dem.py --all                 # every biome
    python3 tools/blender/fetch_dem.py sandhills --lat 41.95 --lon -100.6 --km 1.5 --px 256

Runs with ordinary Python (not inside Blender); needs numpy and Pillow. Writes
prototypes/sitting/wander/dem/<biome>.png, a 16-bit grayscale heightmap (black = lowest, white = highest),
and <biome>.json with the real lowest and highest elevation in meters and the ground size, which
halsey_build.py reads. 3DEP is public domain (USGS); where 1-meter lidar exists the service resamples it.
"""
import argparse, io, json, math, os, sys, urllib.parse, urllib.request
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WANDER = os.path.join(ROOT, "prototypes", "sitting", "wander")
SERVICE = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage"

def fetch(lat, lon, km, px):
    dlat = km / 2 / 111.32
    dlon = km / 2 / (111.32 * math.cos(math.radians(lat)))
    q = {"bbox": f"{lon - dlon},{lat - dlat},{lon + dlon},{lat + dlat}", "bboxSR": 4326, "size": f"{px},{px}",
         "format": "tiff", "pixelType": "F32", "interpolation": "RSP_BilinearInterpolation", "f": "image"}
    url = SERVICE + "?" + urllib.parse.urlencode(q)
    with urllib.request.urlopen(url, timeout=60) as r:
        data = r.read()
    a = np.array(Image.open(io.BytesIO(data)), dtype=np.float32)
    if a.ndim != 2 or not np.isfinite(a).any():
        raise RuntimeError("the elevation service returned no usable data for that spot")
    a[~np.isfinite(a) | (a < -1000)] = np.nanmedian(a[np.isfinite(a)])
    return a

def save(name, a, km, lat, lon):
    os.makedirs(os.path.join(WANDER, "dem"), exist_ok=True)
    lo, hi = float(a.min()), float(a.max())
    n = (a - lo) / max(1e-6, hi - lo)
    Image.fromarray((n * 65535).round().astype(np.uint16)).save(os.path.join(WANDER, "dem", f"{name}.png"))
    meta = {"min_m": round(lo, 2), "max_m": round(hi, 2), "ground_m": km * 1000, "px": a.shape[0], "lat": lat, "lon": lon,
            "source": "USGS 3D Elevation Program (3DEP), public domain"}
    json.dump(meta, open(os.path.join(WANDER, "dem", f"{name}.json"), "w"), indent=1)
    print(f"{name}: {a.shape[0]} px over {km} km, {lo:.1f} to {hi:.1f} m ({hi - lo:.1f} m of relief)")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("biome", nargs="?"); ap.add_argument("--all", action="store_true")
    ap.add_argument("--lat", type=float); ap.add_argument("--lon", type=float); ap.add_argument("--km", type=float); ap.add_argument("--px", type=int, default=192)
    a = ap.parse_args()
    biomes = json.load(open(os.path.join(WANDER, "biomes.json")))["biomes"]
    names = list(biomes) if a.all else [a.biome]
    if not names or names == [None]: ap.error("name a biome, or --all")
    for n in names:
        d = biomes[n]["dem"]
        lat, lon, km = a.lat or d["lat"], a.lon or d["lon"], a.km or d["km"]
        try: save(n, fetch(lat, lon, km, a.px), km, lat, lon)
        except Exception as e: print(f"{n}: {e}", file=sys.stderr)

if __name__ == "__main__":
    main()
