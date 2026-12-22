"""The people of the Survey: one skeleton, a wardrobe of parts, and the clips they move by.

    blender -b -P tools/blender/halsey_people.py -- --save art/wander/people.blend --export prototypes/sitting/wander/people.glb

Nobody is modelled whole. The game (people.js) builds each person from these parts to match one of the drawings:
the drawn face goes on the head, and the hair, hat, beard, coat and build are picked to fit it. Tone and body shape
(slight, broad, stooped, tall) are set per person in the game, so one kit makes everybody.

Refining by hand: open art/wander/people.blend, edit any part or clip, keep the names, then run this file with
--export only and --keep, which exports the file as it stands instead of rebuilding it:
    blender -b art/wander/people.blend -P tools/blender/halsey_people.py -- --keep --export prototypes/sitting/wander/people.glb

Part names are group-variant ("hair-bun", "hat-cap"). Add "hair-something" and it's available to the looks table in
people.js. Weight a new part to the bones you want it to follow (a hat: all to "head").
"""
import math, os, random, sys
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//../../tools/blender")
sys.path.insert(0, HERE)
from halsey_loft import *

# ---------- the skeleton (meters; 1.80 tall) ----------
BONES = [
    ("root", (0, 0, 0), (0, .2, 0), None),
    ("hips", (0, 0, .95), (0, 0, 1.06), "root"), ("spine", (0, 0, 1.06), (0, .005, 1.26), "hips"), ("chest", (0, .005, 1.26), (0, .015, 1.47), "spine"),
    ("neck", (0, .015, 1.47), (0, .01, 1.555), "chest"), ("head", (0, .01, 1.555), (0, 0, 1.82), "neck"),
    ("armL", (.185, .01, 1.42), (.285, .02, 1.155), "chest"), ("foreL", (.285, .02, 1.155), (.365, -.015, .915), "armL"), ("handL", (.365, -.015, .915), (.395, -.03, .81), "foreL"),
    ("thighL", (.095, 0, .93), (.108, -.01, .50), "hips"), ("shinL", (.108, -.01, .50), (.112, .015, .09), "thighL"), ("footL", (.112, .015, .09), (.118, -.14, .03), "shinL"),
]
ARM_IN = .024        # how far the arms are drawn in from where they were modelled: narrower shoulders for everybody
_in = lambda p, n: (p[0] - ARM_IN, p[1], p[2]) if n[:3] in ("arm", "for", "han") else p
BONES = [(n, _in(h, n), _in(t, n), p) for n, h, t, p in BONES]
BONES += [(n[:-1] + "R", (-h[0], h[1], h[2]), (-t[0], t[1], t[2]), p[:-1] + "R" if p[-1] == "L" else p) for n, h, t, p in BONES if n[-1] == "L"]

# ---------- the head, as a function, so hair and beards can sit on it ----------
HEAD = [(1.540, -.050, .030, .028), (1.555, -.042, .050, .050), (1.585, -.020, .066, .078), (1.625, -.002, .077, .097), (1.675, .004, .085, .104), (1.725, .008, .087, .106),
        (1.765, .012, .081, .098), (1.798, .014, .060, .074), (1.815, .014, .030, .038), (1.820, .014, .004, .004)]      # z, center y, half width, half depth
def head_at(z):
    z = max(HEAD[0][0], min(HEAD[-1][0], z))
    for a, b in zip(HEAD, HEAD[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0]); t2 = t * t * (3 - 2 * t) * .4 + t * .6; return [lerp(a[i], b[i], t2) for i in (1, 2, 3)]
    return HEAD[-1][1:]
def on_head(th, z, off=0.0, zr=None):
    """A point on the head at angle th (0 front) and height z, pushed out by off. zr: take the radius from another height."""
    cy, a, b = head_at(z if zr is None else zr); return Vector((math.sin(th) * (a + off), cy - math.cos(th) * (b + off), z))
H1 = {"head": 1}

EYE_Z, CHIN_Z, FACE_HALF = 1.690, 1.543, .083        # people.js places the drawn face by these
def head():
    P = Part(); seg = 20; zs = [1.540, 1.548, 1.560, 1.575, 1.592, 1.610, 1.630, 1.652, 1.675, 1.700, 1.725, 1.748, 1.768, 1.786, 1.802, 1.814, 1.820]
    rows = [[P.vert(on_head(k / seg * math.tau, z), H1) for k in range(seg)] for z in zs]
    # the brow, the sockets, the cheekbones: just enough to catch the light
    for i, z in enumerate(zs):
        for k in range(seg):
            th = k / seg * math.tau; th = th - math.tau if th > math.pi else th; v = P.v[rows[i][k]]; a = abs(th)
            if a < 1.0:
                v.y -= .007 * math.exp(-((z - 1.712) / .012) ** 2) * (1 - a * .6)                        # brow
                v.y += .009 * math.exp(-((z - 1.686) / .013) ** 2) * math.exp(-((a - .42) / .2) ** 2)      # sockets
                v.y -= .005 * math.exp(-((z - 1.592) / .010) ** 2) * math.exp(-(a / .35) ** 2)             # lips
    uv = lambda v: (.5 + v.x / .2, (v.z - 1.52) / .3)       # flat from the front: the drawing lies on it like a mask
    for i in range(len(zs) - 1):
        for k in range(seg):
            q = (rows[i][k], rows[i][(k + 1) % seg], rows[i + 1][(k + 1) % seg], rows[i + 1][k]); th = (k + .5) / seg * math.tau; th = th - math.tau if th > math.pi else th
            P.face(q, 1, [uv(P.v[j]) for j in q] if abs(th) < 1.5 else [(.02, .02)] * 4)
    # nose: a wedge that carries the drawing too
    tip, top, l, r, base = [P.vert(p, H1) for p in ((0, -.133, 1.636), (0, -.103, 1.700), (.017, -.098, 1.628), (-.017, -.098, 1.628), (0, -.108, 1.618))]
    for f in ((top, tip, l), (top, r, tip), (tip, base, l), (tip, r, base)): P.face(f, 1, [uv(P.v[j]) for j in f])
    for s in (1, -1): P.add(ball((s * .089, .018, 1.668), .02, H1, .9, 6, 4, (.45, .8, 1.35)))        # ears
    P.add(loft([ring((0, .012, 1.43), .062, .058, {"chest": 1}, .9), ring((0, .012, 1.50), .050, .052, {"neck": 1}, .8), ring((0, .006, 1.575), .050, .056, {"neck": .4, "head": .6}, .7)], 12, 2, cap=(False, False)))
    for k in range(len(P.f)):
        if k not in P.uv: P.uv[k] = [(.02, .02)] * len(P.f[k])
    return P

def shell(lo, hi=lambda th: 1.822, off=lambda th, v: .012, seg=22, rows=7, arc=math.pi, g=1.0, zmin=1.65, jag=0.0, seed=1):
    """A layer over the head: from height lo(th) to hi(th), pushed out by off(th, v). Below zmin it hangs straight."""
    P = Part(); R = random.Random(seed); grid = []; closed = arc >= math.pi - 1e-6; n = seg if closed else seg + 1
    for k in range(n):
        th = -arc + 2 * arc * k / seg; col = []; a, b = lo(th) + R.uniform(-jag, jag), hi(th)
        for i in range(rows + 1):
            v = i / rows; z = lerp(a, b, v ** .85); o = off(th, v)
            p = on_head(th, z, o, max(z, zmin)) if z < 1.80 else on_head(th, z, o * .8); p.z += o * max(0, (z - 1.74) / .08); col.append(P.vert(p, H1))
        grid.append(col)
    for k in range(n if closed else n - 1):
        k2 = (k + 1) % n
        for i in range(rows): P.face((grid[k][i], grid[k2][i], grid[k2][i + 1], grid[k][i + 1]), g * (.86 if (k + i) % 2 else 1))
    return P
def hairline(front, temple, side, back):
    pts = [(0, front), (.7, temple), (1.35, side), (2.0, (side + back) / 2), (math.pi, back)]
    def f(th):
        a = abs(th)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if a <= x1: t = (a - x0) / (x1 - x0); return lerp(y0, y1, t * t * (3 - 2 * t))
        return back
    return f

def hair():
    R = random.Random(4); out = {}
    crop = lambda o=.009, j=.004: shell(hairline(1.772, 1.745, 1.690, 1.600), off=lambda th, v: o, jag=j)
    out["hair-crop"] = crop(.007, .002)
    out["hair-short"] = shell(hairline(1.768, 1.738, 1.672, 1.580), off=lambda th, v: .013 + .008 * v, jag=.007)
    out["hair-bob"] = shell(hairline(1.752, 1.735, 1.562, 1.545), off=lambda th, v: .014 + .014 * math.sin(v * math.pi) * (abs(th) > .8), rows=9, zmin=1.675)
    P = crop(.012)
    for i in range(46):
        th = R.uniform(-math.pi, math.pi); a = abs(th); lo = 1.765 if a < .7 else 1.66 if a < 1.7 else 1.62; z = R.uniform(lo, 1.825); P.add(ball(on_head(th, z, .018), R.uniform(.024, .034), H1, R.uniform(.8, 1), 6, 4))
    out["hair-curls"] = P
    P = crop(.010); P.add(ball((0, .035, 1.850), .048, H1, .95, 10, 6, (1.1, 1.1, .85))); P.add(ball((0, .035, 1.862), .026, H1, .75, 8, 5)); out["hair-bun"] = P
    P = crop(.010); P.add(loft([ring((0, .115, 1.745), .022, .022, H1), ring((0, .165, 1.70), .032, .030, {"head": .9, "neck": .1}), ring((0, .165, 1.58), .034, .028, {"head": .5, "chest": .5}, .9), ring((0, .150, 1.45), .026, .022, {"chest": 1}), ring((0, .145, 1.34), .008, .008, {"chest": 1})], 8, 2)); out["hair-tail"] = P
    P = shell(hairline(1.768, 1.725, 1.60, 1.56), off=lambda th, v: .012 + .006 * v, rows=8, zmin=1.67)
    for i in range(8): P.add(ball((.092 - i * .002, -.012 - i * .012, 1.585 - i * .043), .025 - i * .0012, {"head": max(0, 1 - i * .3), "chest": min(1, i * .3)}, .8 if i % 2 else 1, 7, 4, (1, 1, 1.1)))
    out["hair-braid"] = P
    P = shell(hairline(1.765, 1.735, 1.672, 1.585), off=lambda th, v: .012, jag=.012)
    for i in range(30):
        th = R.uniform(-math.pi, math.pi); z = R.uniform(1.775 if abs(th) < .8 else 1.70, 1.82); a = on_head(th, z, 0); d = (a - Vector((0, .014, 1.70))).normalized(); d.z += .35
        P.add(rod(a, a + d * R.uniform(.045, .085), .014, H1, R.uniform(.75, 1), 4, .001))
    out["hair-spiky"] = P
    # tousled: locks lying over the scalp, each going more or less its own way
    def locks(base, n, seed, lift, length, wob):
        R = random.Random(seed)
        for i in range(n):
            th = R.uniform(-math.pi, math.pi); a = abs(th); z0 = R.uniform(1.780, 1.815); z1 = max({0: 1.735, 1: 1.68, 2: 1.60, 3: 1.585}[min(3, int(a))], z0 - R.uniform(*length)); t2 = th + R.uniform(-wob, wob)
            q = [on_head(lerp(th, t2, k / 3), lerp(z0, z1, k / 3), lift * (.7 + .9 * math.sin(k / 3 * math.pi)) + R.uniform(0, .004)) for k in range(4)]; g = R.uniform(.72, 1)
            base.add(loft([ring(c, r, r * .55, H1, g) for c, r in zip(q, (.013, .019, .015, .003))], 5, 1, front=(math.sin(th), -math.cos(th), .3)))
        return base
    out["hair-messy"] = locks(shell(hairline(1.765, 1.735, 1.672, 1.585), off=lambda th, v: .012, jag=.010), 44, 9, .020, (.05, .14), .5)
    out["hair-short"] = locks(out["hair-short"], 26, 5, .017, (.05, .12), .22)
    out["hair-fringe"] = _fringe()
    out["hair-long"] = shell(hairline(1.772, 1.735, 1.46, 1.42), off=lambda th, v: .012 + .012 * (1 - v), rows=11, zmin=1.665)
    for i, w in enumerate(out["hair-long"].w):
        z = out["hair-long"].v[i].z
        if z < 1.56: k = min(1, (1.56 - z) / .12); out["hair-long"].w[i] = {"head": 1 - k * .7, "chest": k * .7}
    return out
def _fringe():      # bald on top: hair round the back and sides only
    P = Part(); seg, rows, a0 = 16, 4, 1.25; grid = []
    for k in range(seg + 1):
        th = a0 + (math.tau - 2 * a0) * k / seg; grid.append([P.vert(on_head(th, lerp(1.600, 1.722, i / rows), .013 * math.sin(math.pi * (.1 + .8 * i / rows))), H1) for i in range(rows + 1)])
    for k in range(seg):
        for i in range(rows): P.face((grid[k][i], grid[k + 1][i], grid[k + 1][i + 1], grid[k][i + 1]), .85 if (k + i) % 2 else 1)
    return P

def beards():
    def b(drop, thick, jag=.0, arc=1.42):
        P = Part(); seg, rows = 14, 5; grid = []; R = random.Random(2)
        for k in range(seg + 1):
            th = -arc + 2 * arc * k / seg; a = abs(th) / arc; hi = 1.578 + .095 * a ** 1.6; lo = 1.543 - drop * (1 - a ** 2) + .05 * a + R.uniform(-jag, jag)
            grid.append([P.vert(on_head(th, lerp(lo, hi, i / rows), thick * math.sin(math.pi * (.18 + .82 * i / rows)) + .003, max(1.585, lerp(lo, hi, i / rows))), H1) for i in range(rows + 1)])
        for k in range(seg):
            for i in range(rows): P.face((grid[k][i], grid[k + 1][i], grid[k + 1][i + 1], grid[k][i + 1]), .82 if (k + i) % 2 else 1)
        return P
    return {"beard-short": b(.006, .010), "beard-full": b(.055, .022, .008)}

def brim(z, r, w=.0, dip=.0, g=.9, cy=.012, thick=.006, sq=1.12):
    """A hat brim: a disc with a hole for the head, curled up at the sides by w and down at the front by dip."""
    P = Part(); seg = 24; ro = []; ri = []
    for k in range(seg):
        th = k / seg * math.tau; x, y = math.sin(th), -math.cos(th); up = w * abs(x) ** 2.2 - dip * max(0, -y) ** 2
        ri.append((P.vert((x * .088, cy + y * .108, z), H1), P.vert((x * .088, cy + y * .108, z + thick), H1))); ro.append((P.vert((x * r, cy + y * r * sq, z + up), H1), P.vert((x * r, cy + y * r * sq, z + up + thick), H1)))
    for k in range(seg):
        j = (k + 1) % seg; P.face((ri[k][0], ri[j][0], ro[j][0], ro[k][0]), g * .55); P.face((ri[k][1], ro[k][1], ro[j][1], ri[j][1]), g); P.face((ro[k][0], ro[j][0], ro[j][1], ro[k][1]), g * .7)
    return P
def crown(z0, h, top, pinch=0, g=1.0, band=True, a=.092, b=.112):
    keys = [ring((0, .012, z0), a, b, H1, .35 if band else g), ring((0, .012, z0 + .022), a, b, H1, g), ring((0, .012, z0 + h * .7), a * .93, b * .93, H1, g), ring((0, .012, z0 + h), a * top, b * top, H1, g)]
    P = loft(keys, 16, 2, cap=(False, True))
    if pinch:
        for v in P.v:
            if v.z > z0 + h * .6: v.z -= pinch * math.exp(-(v.x / .03) ** 2); v.x *= 1 - .25 * max(0, -(v.y - .012) / .1)
    return P
def hats():
    out = {}
    P = shell(lambda th: 1.742, off=lambda th, v: .016 + .01 * math.sin(v * 3), rows=5); bill = Part(); n = 8; a = []; b = []
    for k in range(n + 1):
        th = -.95 + 1.9 * k / n; a.append(bill.vert(on_head(th, 1.745, .014), H1)); q = on_head(th, 1.745, .012); q.y -= .075 * math.cos(th * 1.35); q.z -= .014; b.append(bill.vert(q, H1))
    for k in range(n): bill.face((a[k], b[k], b[k + 1], a[k + 1]), .7)
    out["hat-cap"] = P.add(bill).add(ball((0, .012, 1.846), .010, H1, .6, 6, 4))
    P = shell(lambda th: 1.738, off=lambda th, v: .020 + .030 * math.sin(min(1, v * 1.3) * math.pi) , rows=6)
    for v in P.v: v.y -= max(0, 1.80 - v.z) * .35 * (v.y < 0); v.z -= max(0, -v.y - .06) * .18
    out["hat-flat"] = P
    out["hat-wide"] = crown(1.742, .095, .82).add(brim(1.742, .225, 0, .02))
    out["hat-western"] = crown(1.742, .135, .78, .022).add(brim(1.742, .195, .055, .02))
    P = crown(1.742, .205, .62, .03).add(brim(1.742, .205, .015, .01)); P.add(ball((0, -.105, 1.80), .020, H1, 1.0, 5, 3, (1, .3, 1))); out["hat-sheriff"] = P
    out["hat-knit"] = shell(lambda th: 1.725 if abs(th) < 1 else 1.69, off=lambda th, v: .020 if v < .22 else .013, rows=8).add(ball((0, .012, 1.850), .024, H1, .9, 7, 5))
    P = shell(hairline(1.768, 1.72, 1.545, 1.50), off=lambda th, v: .014 + .006 * math.sin(v * 9), rows=10, zmin=1.66); P.add(ball((0, -.066, 1.522), .024, {"head": .5, "neck": .5}, .8, 6, 4, (1.4, .8, .8))); out["hat-scarf"] = P
    # goggles pushed up over the hair; glasses
    G = loft([ring((0, .010, 1.752), .108, .124, H1, .3), ring((0, .010, 1.772), .106, .122, H1, .3)], 20, 1, cap=(False, False))
    for s in (1, -1): G.add(ball((s * .042, -.122, 1.768), .032, H1, .95, 8, 4, (1.15, .5, .8)))
    out["wear-goggles"] = G
    G = Part()
    for s in (1, -1):
        c = Vector((s * .038, -.112, 1.690)); pts = [G.vert(c + Vector((math.sin(k / 10 * math.tau) * r * 1.15, -.002 * i, math.cos(k / 10 * math.tau) * r)), H1) for i, r in enumerate((.021, .027)) for k in range(10)]
        for k in range(10): G.face((pts[k], pts[(k + 1) % 10], pts[10 + (k + 1) % 10], pts[10 + k]), .15)
        G.add(rod((s * .065, -.110, 1.694), (s * .090, .010, 1.690), .003, H1, .15, 4))
    out["wear-glasses"] = G.add(rod((-.014, -.116, 1.692), (.014, -.116, 1.692), .003, H1, .15, 4))
    return out

# ---------- clothes ----------
HP, SP, CH = {"hips": 1}, {"spine": 1}, {"chest": 1}
def torso(hem=.86, flare=1.0, thick=0.0, panel=None, g=1.0, collar=False):
    k = [ring((0, .002, hem), .182 * flare + thick, .128 * flare + thick, HP, g * .8), ring((0, 0, .94), .176 + thick, .122 + thick, HP, g), ring((0, -.004, 1.06), .160 + thick, .112 + thick, {"hips": .4, "spine": .6}, g),
         ring((0, 0, 1.20), .172 + thick, .122 + thick, {"spine": .6, "chest": .4}, g), ring((0, .004, 1.32), .182 + thick, .126 + thick, CH, g), ring((0, .010, 1.40), .172 + thick, .104 + thick, CH, g),
         ring((0, .014, 1.462), .110 + thick, .082 + thick, CH, g), ring((0, .014, 1.492), .066 + thick, .064 + thick, {"chest": .7, "neck": .3}, g)]
    P = loft(k, 18, 2, cap=(True, False), tone=(lambda u, th: panel[1] if abs(th) < panel[0] and u > panel[2] else None) if panel else None)
    if collar:
        c = loft([ring((0, .008, 1.470), .070 + thick, .070 + thick, CH, g * .8), ring((0, .008, 1.512), .082 + thick, .086 + thick, {"chest": .6, "neck": .4}, g * .8)], 18, 1, cap=(False, False), tone=lambda u, th: None)
        c.f, c.g = zip(*[(f, x) for i, (f, x) in enumerate(zip(c.f, c.g)) if 1 <= i % 18 < 17]); c.f, c.g = list(c.f), list(c.g); P.add(c)
    return P
def sleeves(r=1.0, cuff=1.0, g=1.0, end=.93):
    A = loft([ring((.125, .010, 1.418), .048 * r, .060 * r, CH, g), ring((.196, .012, 1.378), .057 * r, .062 * r, {"chest": .35, "armL": .65}, g), ring((.250, .016, 1.265), .054 * r, .056 * r, {"armL": 1}, g),
              ring((.287, .020, 1.155), .048 * r, .050 * r, {"armL": .5, "foreL": .5}, g), ring((.328, .002, 1.035), .045 * r, .047 * r, {"foreL": 1}, g), ring((.360, -.013, end + .02), .041 * r * cuff, .043 * r * cuff, {"foreL": 1}, g * .75), ring((.364, -.015, end), .042 * r * cuff, .044 * r * cuff, {"foreL": 1}, g * .75)], 10, 2)
    return A.both()
def hands():
    h = {"handL": 1}
    A = loft([ring((.352, -.009, .955), .026, .026, {"foreL": 1}), ring((.366, -.015, .912), .025, .029, {"foreL": .5, "handL": .5}), ring((.378, -.022, .875), .022, .040, h), ring((.390, -.030, .832), .018, .036, h), ring((.396, -.034, .800), .010, .022, h)], 8, 2)
    return A.add(loft([ring((.370, -.045, .893), .012, .013, h), ring((.374, -.070, .858), .010, .011, h), ring((.378, -.076, .838), .006, .007, h)], 6, 1)).both()
def legs(r=1.0, ankle=1.0, end=.10, g=1.0):
    P = loft([ring((0, .004, .80), .110, .100, HP, g), ring((0, .004, .87), .165 * (.6 + .4 * r), .118, HP, g), ring((0, 0, .97), .160, .112, HP, g), ring((0, 0, 1.045), .156, .108, {"hips": .5, "spine": .5}, g * .5)], 16, 2)
    L = loft([ring((.088, .002, .90), .086 * r, .096 * r, {"hips": .5, "thighL": .5}, g), ring((.095, 0, .80), .084 * r, .092 * r, {"hips": .15, "thighL": .85}, g), ring((.104, -.006, .62), .068 * r, .076 * r, {"thighL": 1}, g), ring((.108, -.010, .50), .060 * r, .066 * r, {"thighL": .5, "shinL": .5}, g),
              ring((.110, .010, .34), .056 * r * ankle, .062 * r * ankle, {"shinL": 1}, g), ring((.112, .015, end + .03), .050 * r * ankle, .056 * r * ankle, {"shinL": 1}, g * .8), ring((.112, .015, end), .051 * r * ankle, .057 * r * ankle, {"shinL": 1}, g * .8)], 12, 2)
    return P.add(L.both())
def boots(tall=False):
    L = loft([ring((.112, .018, .30 if tall else .17), .054, .062, {"shinL": 1}), ring((.112, .018, .10), .048, .056, {"shinL": .6, "footL": .4}), ring((.113, .020, .052), .046, .060, {"footL": 1})], 10, 2, cap=(True, True))
    S = loft([ring((.112, .080, .045), .036, .040, {"footL": 1}, 1), ring((.113, .030, .050), .045, .050, {"footL": 1}, 1), ring((.116, -.060, .044), .052, .044, {"footL": 1}, 1), ring((.119, -.130, .036), .048, .036, {"footL": 1}, .9), ring((.121, -.172, .028), .026, .024, {"footL": 1}, .9)], 10, 2, front=(0, 0, 1))
    for v in S.v: v.z = max(.0, v.z)
    return L.add(S).both()
def skirt_w(p):         # cloth below the hips follows both thighs, blended across the middle
    k = min(1, max(0, (.93 - p.z) / .28)) * .75; s = .5 + max(-.5, min(.5, p.x / .22)); shin = min(1, max(0, (.52 - p.z) / .3)) * .35
    if p.z > .97: return {"hips": max(0, 1 - (p.z - .97) / .12), "spine": min(1, (p.z - .97) / .12)}
    return {"hips": 1 - k, "thighL": k * s * (1 - shin), "thighR": k * (1 - s) * (1 - shin), "shinL": k * s * shin, "shinR": k * (1 - s) * shin}
def skirt(hem, flare, g=1.0, slit=False, top=1.02):
    keys = [ring((0, .005, hem), .205 * flare, .170 * flare, HP, g * .8), ring((0, .004, lerp(hem, .9, .5)), .195 * (flare * .5 + .5), .152 * (flare * .5 + .5), HP, g), ring((0, .002, .90), .184, .132, HP, g), ring((0, 0, top), .166, .117, HP, g)]
    return loft(keys, 20, 3, cap=(False, False), wfn=skirt_w, tone=(lambda u, th: .25 if slit and abs(th) < .17 and u < .8 else (g * .82 if int((th + 9) * 4) % 3 == 0 and u < .8 else None)))
def strap(w=.022, g=.5, thick=.014):
    """A bag strap: over the left shoulder, down to the right hip, front and back."""
    P = Part(); rows = []; n = 22
    for i in range(n):
        a = i / n * math.tau; x = lerp(-.175, .125, (math.cos(a) + 1) / 2); z = lerp(.93, 1.455, (math.cos(a) + 1) / 2); side = -1 if a < math.pi else 1; f = math.sin(a if a < math.pi else a - math.pi)
        half = .115 + .012 * math.sin((z - .9) * 6); depth = half * math.sqrt(max(0, 1 - (x / .205) ** 2)) + thick; y = side * depth * min(1, f * 2.2) + .004
        ww = {"chest": 1} if z > 1.28 else {"spine": 1} if z > 1.08 else {"hips": 1}; rows.append([P.vert((x - w * .5, y, z - w * .5), ww), P.vert((x + w * .5, y, z + w * .5), ww)])
    for i in range(n): a, b = rows[i], rows[(i + 1) % n]; P.face((a[0], a[1], b[1], b[0]), g)
    return P
def wardrobe():
    o = {}
    o["top-shirt"] = torso(.90, 1.0, 0, (.06, .55, .1)).add(sleeves(.92, 1.0)); o["top-jacket"] = torso(.845, 1.06, .012, (.2, 1.35, .30), .78, True).add(sleeves(1.08, 1.08, .78))
    o["top-sweater"] = torso(.87, 1.0, .010).add(sleeves(1.05, .9)).add(loft([ring((0, .012, 1.475), .068, .070, CH, .85), ring((0, .008, 1.535), .064, .068, {"neck": 1}, .75)], 14, 1, cap=(False, False)))
    o["top-hood"] = torso(.86, 1.04, .014).add(sleeves(1.1, .95)).add(loft([ring((0, .050, 1.440), .125, .070, CH, .8), ring((0, .060, 1.500), .110, .070, CH, .9), ring((0, .055, 1.545), .078, .045, {"chest": .6, "neck": .4}, .7)], 14, 2)).add(rod((.03, -.118, 1.45), (.034, -.142, 1.30), .004, CH, .2, 4)).add(rod((-.03, -.118, 1.45), (-.034, -.142, 1.32), .004, CH, .2, 4))
    o["top-coat"] = torso(.90, 1.02, .016, (.17, 1.35, .45), .78, True).add(sleeves(1.12, 1.12, .78)).add(skirt(.47, 1.16, .78, True)); o["top-blouse"] = torso(.90, 1.0, .002, (.05, .6, .1)).add(sleeves(1.02, .8)).add(loft([ring((0, .008, 1.468), .072, .072, CH, 1), ring((0, .004, 1.490), .092, .092, CH, 1)], 14, 1, cap=(False, False)))
    o["bottom-trousers"] = legs(1.0); o["bottom-wide"] = legs(1.16, 1.18); o["bottom-slim"] = legs(.80, .74, .12); o["bottom-shorts"] = legs(1.1, 1.0, .10)
    o["over-skirt"] = skirt(.40, 1.28); o["over-longskirt"] = skirt(.16, 1.42)
    bib = Part(); rows = [[bib.vert((math.sin(t) * lerp(.172, .15, i / 4), -math.cos(t) * lerp(.136, .146, i / 4) + .002, lerp(1.0, 1.33, i / 4)), SP if i < 3 else CH) for t in [-.72 + 1.44 * k / 6 for k in range(7)]] for i in range(5)]
    for i in range(4):
        for k in range(6): bib.face((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]), .7 if i == 2 and 1 <= k <= 4 else 1)
    for s in (1, -1): bib.add(loft([ring((s * .085, -.142, 1.32), .016, .004, CH, .8), ring((s * .088, -.105, 1.435), .016, .004, CH, .8), ring((s * .080, .015, 1.480), .016, .004, CH, .8), ring((s * .060, .115, 1.40), .016, .004, CH, .8), ring((s * .03, .135, 1.20), .016, .004, SP, .8), ring((s * .02, .125, 1.02), .016, .004, HP, .8)], 4, 2))
    o["over-bib"] = bib
    ap = Part(); rows = [[ap.vert((math.sin(t) * lerp(.215, .170, i / 5), -math.cos(t) * lerp(.185, .128, i / 5) + .002, lerp(.58, 1.04, i / 5)), {}) for t in [-.85 + 1.7 * k / 6 for k in range(7)]] for i in range(6)]
    for i, v in enumerate(ap.v): ap.w[i] = skirt_w(v)
    for i in range(5):
        for k in range(6): ap.face((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]), 1)
    o["over-apron"] = ap
    o["over-scarf"] = loft([ring((0, .006, 1.462), .085, .088, CH), ring((0, .004, 1.492), .096, .100, CH, .8), ring((0, .004, 1.530), .080, .086, {"neck": 1})], 14, 2, cap=(False, False)).add(loft([ring((.05, -.100, 1.49), .024, .014, CH), ring((.065, -.140, 1.36), .030, .010, CH, .8), ring((.070, -.145, 1.20), .030, .008, {"chest": .5, "spine": .5}, 1)], 8, 2))
    o["feet-boots"] = boots(True); o["feet-shoes"] = boots(False); o["body-hands"] = hands()
    # things people carry
    o["carry-strap"] = strap(); hipw = {"hips": .85, "spine": .15}
    o["carry-satchel"] = box((-.245, .02, .84), (.10, .26, .20), hipw, .9).add(box((-.302, .02, .885), (.012, .27, .12), hipw, .65)).add(box((-.310, .02, .835), (.008, .04, .03), hipw, 1.0))
    o["carry-papers"] = rod((-.24, -.06, .93), (-.20, -.10, 1.16), .022, hipw, 1.0, 8).add(rod((-.25, .03, .93), (-.27, .05, 1.10), .018, hipw, .85, 8)).add(box((-.245, .06, .965), (.055, .11, .07), hipw, 1.0))
    hr, hl = {"handR": 1}, {"handL": 1}
    o["carry-staff"] = rod((-.398, -.045, .04), (-.372, -.045, 1.62), .015, hr, .8, 6, .012); o["carry-shovel"] = rod((-.398, -.045, .24), (-.372, -.045, 1.45), .015, hr, .8, 6).add(box((-.402, -.045, .13), (.17, .02, .24), hr, .5))
    o["carry-book"] = box((.402, -.045, .80), (.045, .15, .20), hl, .5).add(box((.402, -.052, .80), (.036, .15, .185), hl, 1.0))
    o["carry-lantern"] = loft([ring((.398, -.034, .56), .045, .045, hl, .3), ring((.398, -.034, .59), .036, .036, hl, 1), ring((.398, -.034, .67), .036, .036, hl, 1), ring((.398, -.034, .69), .042, .042, hl, .3), ring((.398, -.034, .72), .016, .016, hl, .3)], 8, 1).add(rod((.398, -.034, .72), (.396, -.034, .82), .004, hl, .2, 4))
    o["seat-crate"] = box((0, .06, .215), (.50, .40, .43), {"root": 1}, .55, 1.4).add(box((0, -.145, .30), (.50, .012, .05), {"root": 1}, .9)).add(box((0, -.145, .12), (.50, .012, .05), {"root": 1}, .9))
    return o

# ---------- the clips ----------
S, C, TAU = math.sin, math.cos, math.tau
def walk(t, amp=1.0, lift=1.0, lean=4, arm=1.0, bob=.022):
    p = t * TAU; o = {}
    for s, ph in (("L", 0), ("R", math.pi)):
        a = p + ph; sw = C(a); o["thigh" + s] = (-4 - 27 * amp * sw, 0, 0); kn = max(0, S(a + math.pi + .35)) ** 1.3        # forward at a = 0; the knee folds on the way through
        o["shin" + s] = (6 + 58 * lift * kn, 0, 0); o["foot" + s] = (-10 * sw * amp + 14 * max(0, S(a + .6)) * amp - 6 * kn, 0, 0)
        b = a + math.pi; o["arm" + s] = (-24 * arm * C(b), 0, (-3 if s == "L" else 3)); o["fore" + s] = (-16 - 12 * arm * max(0, C(b)), 0, 0)
    o["hips"] = (lean * .4, 3 * S(p), 6 * C(p) * amp); o["spine"] = (lean * .5, -2 * S(p), -5 * C(p) * amp); o["chest"] = (lean * .4, -1 * S(p), -6 * C(p) * amp); o["neck"] = (-lean * .5, 0, 3 * C(p) * amp); o["head"] = (-lean * .4, 0, 2 * C(p) * amp)
    o["@hips"] = (0, 0, -bob * 1.3 + bob * C(2 * p + math.pi) * 1.0 - .012 * amp); return o
def hurry(t): return {**walk(t, 1.42, 1.35, 11, 1.5, .036)}
def idle(t, br=1.0):
    p = t * TAU; b = S(p * 2) * br
    return {"@hips": (.012 * S(p), 0, -.006), "hips": (0, 1.6 * S(p), 2 * S(p)), "spine": (1 + .8 * b, -1.5 * S(p), 0), "chest": (1.2 * b, -.8 * S(p), -1.5 * S(p)), "neck": (1, 0, 0), "head": (1.5 * S(p + 1), 0, 7 * S(p) + 3 * S(p * 3)),
            "armL": (-2 + b, 4, 0), "armR": (-2 + b, -4, 0), "foreL": (-14 - 2 * b, 0, 0), "foreR": (-14 - 2 * b, 0, 0), "thighL": (-1, -1.6 * S(p), 0), "thighR": (1, -1.6 * S(p), 0), "shinL": (2, 0, 0), "shinR": (1, 0, 0)}
def talk(t):
    p = t * TAU; o = idle(t); o["head"] = (4 * S(p * 4) * (.6 + .4 * S(p)), 3 * S(p * 2), 8 * S(p)); o["armR"] = (-22 - 16 * max(0, S(p * 2)), -8 - 6 * S(p), 0); o["foreR"] = (-72 - 26 * S(p * 2 + .6), 0, 16 * S(p * 4)); o["handR"] = (-8, 18 * S(p * 4), 0)
    o["armL"] = (-10 - 12 * max(0, S(p * 2 + 2)), 6, 0); o["foreL"] = (-46 - 24 * max(0, S(p * 2 + 2.4)), 0, -10 * S(p * 4 + 1)); o["chest"] = (3, 0, 6 * S(p)); return o
def listen(t):
    p = t * TAU; o = idle(t); o["head"] = (3 + 4 * max(0, S(p * 3)) ** 3, 9 + 2 * S(p), -4); o["neck"] = (3, 3, 0); o["armL"] = (-14, 18, 0); o["foreL"] = (-86, 0, -34); o["armR"] = (-16, -16, 0); o["foreR"] = (-90, 0, 34); return o
def sit(t):
    p = t * TAU; b = S(p * 2)
    return {"@hips": (0, .06, -.455), "hips": (-4, 0, 0), "spine": (10 + b, 0, 0), "chest": (8 + b, 0, 2 * S(p)), "neck": (-4, 0, 0), "head": (-6 + 2 * S(p), 0, 9 * S(p)), "thighL": (-86, 0, 8), "thighR": (-86, 0, -8), "shinL": (84, 0, 0), "shinR": (78, 0, 0),
            "armL": (-34, 4, 0), "armR": (-34, -4, 0), "foreL": (-46, 0, -16), "foreR": (-44, 0, 16), "footL": (2, 0, 0), "footR": (6, 0, 0)}
def wave(t):
    p = t * TAU; o = idle(t); k = min(1, 6 * t, 6 * (1 - t)); k = k * k * (3 - 2 * k); o["armR"] = (lerp(-2, -30, k), lerp(-4, 116, k), 0); o["foreR"] = (lerp(-14, -20, k), k * (34 + 24 * S(p * 5)), 0); o["head"] = (-3 * k, -4 * k, 3 * S(p)); o["chest"] = (0, -4 * k, 0); return o
def crouch(t):
    p = t * TAU; b = S(p * 2)
    return {"@hips": (0, .05, -.47), "hips": (22, 0, 0), "spine": (16 + b, 0, 0), "chest": (12 + b, 0, 3 * S(p)), "neck": (6, 0, 0), "head": (6, 0, 9 * S(p)), "thighL": (-112, 0, 6), "thighR": (-28, 0, -4), "shinL": (100, 0, 0), "shinR": (106, 0, 0), "footL": (-8, 0, 0), "footR": (-56, 0, 0),
            "armL": (-46, 4, 0), "foreL": (-52, 0, -10), "armR": (-62 + 5 * S(p), -4, 0), "foreR": (-24 - 8 * S(p * 2), 0, 0)}
def look(t):
    p = t * TAU; o = idle(t); o["armR"] = (-62, -34, 0); o["foreR"] = (-112, 0, 52); o["handR"] = (0, 0, 20); o["head"] = (-4, 0, 26 * S(p)); o["neck"] = (0, 0, 8 * S(p)); o["chest"] = (-3, 0, 12 * S(p)); return o
def hurt(t):
    k = S(min(1, t * 1.25) * math.pi) ** .7; w = S(t * TAU * 2) * k; e = lambda a: a * k
    return {"@hips": (.05 * w, .10 * k, -.14 * k), "hips": (e(16), 5 * w, 8 * w), "spine": (e(20), 0, 0), "chest": (e(14), 4 * w, 0), "neck": (e(6), 0, 0), "head": (e(16), 6 * w, 0), "thighL": (e(-46), 0, 0), "thighR": (e(-14), 0, 0), "shinL": (e(44), 0, 0), "shinR": (e(40), 0, 0), "footR": (e(-22), 0, 0),
            "armL": (e(-40), e(-26), 0), "armR": (e(-34), e(24), 0), "foreL": (e(-84), 0, 0), "foreR": (e(-92), 0, 0)}
def brace(t):           # leaning into weather, an arm up
    p = t * TAU; o = walk(t, .7, .8, 24, .4, .014); o["armR"] = (-88 + 4 * S(p), -10, 0); o["foreR"] = (-78, 0, 40); o["head"] = (8, 0, 6 * S(p)); return o
# the sitting across from you: every one of these has a chair version, because half of them are on a crate
def up(x): return max(0, x)
ARMS = lambda o: {k: v for k, v in o.items() if k[:3] in ("arm", "for", "han")}
def folded(o, b=0): o.update({"armL": (-34 + b, 6, 0), "armR": (-30 + b, -6, 0), "foreL": (-82, 0, -66), "foreR": (-92, 0, 62), "handL": (0, 0, -10), "handR": (0, 0, 14)}); return o
def cross(t):           # arms folded, weight on one leg: not convinced
    p = t * TAU; o = folded(idle(t), S(p * 2)); o["spine"] = (-3, 0, 0); o["chest"] = (-4 + .8 * S(p * 2), 0, 3 * S(p)); o["head"] = (2, 7, 4 * S(p)); return o
def sit_cross(t):
    p = t * TAU; o = folded(sit(t), S(p * 2)); o["spine"] = (-1, 0, 0); o["chest"] = (0, 0, 2 * S(p)); o["head"] = (4, 7, 4 * S(p)); return o
def sit_talk(t):
    p = t * TAU; o = sit(t); k = talk(t); o.update(ARMS(k)); o["armR"] = (k["armR"][0] - 16, k["armR"][1], 0); o["armL"] = (-34, 4, 0); o["foreL"] = (-50 - 12 * up(S(p * 2 + 2)), 0, -16); o["head"] = (k["head"][0] - 4, k["head"][1], k["head"][2]); return o
def sit_listen(t):      # elbows on knees, chin toward you
    p = t * TAU; b = S(p * 2); o = sit(t); o["spine"] = (18 + b, 0, 0); o["chest"] = (12, 0, 0); o["neck"] = (-8, 0, 0); o["head"] = (-12 + 3 * up(S(p * 3)) ** 3, 7, -3); o["armL"] = (-40, 2, 0); o["armR"] = (-40, -2, 0); o["foreL"] = (-62, 0, -34); o["foreR"] = (-62, 0, 34); return o
def laughing(o, t):
    k = S(min(1, t * 1.02) * math.pi) ** .6; w = S(t * TAU * 7) * k; h = o.get("head", (0, 0, 0)); c = o.get("chest", (0, 0, 0)); o["head"] = (h[0] - 20 * k + 3 * w, h[1], h[2] + 4 * w); o["chest"] = (c[0] - 7 * k + 3 * w, c[1], c[2]); o["armR"] = lp(o["armR"], (-26, -18, 0), k); o["foreR"] = lp(o["foreR"], (-104, 0, 52), k); return o
def lp(a, b, k): return tuple(lerp(x, y, k) for x, y in zip(a, b))
def laugh(t): return laughing(idle(t), t)
def sit_laugh(t): return laughing(sit(t), t)
def giving(o, t):       # something small held out to you, and a nod after
    k = up(min(1, t * 3.2, (1 - t) * 4)); k = k * k * (3 - 2 * k); o["armR"] = lp(o["armR"], (-58, 4, 0), k); o["foreR"] = lp(o["foreR"], (-34, 0, 14), k); o["handR"] = (8 * k, 0, 70 * k); c = o["chest"]; o["chest"] = (c[0] + 9 * k, c[1], c[2] + 7 * k); h = o["head"]; o["head"] = (h[0] + 10 * up(S(t * TAU * 2 - 1.2)) * k, h[1], h[2] * (1 - k)); return o
def give(t): return giving(idle(t), t)
def sit_give(t): return giving(sit(t), t)
CLIPS = [("walk", 28, walk, 2), ("hurry", 20, hurry, 1), ("idle", 120, idle, 5), ("talk", 96, talk, 3), ("listen", 120, listen, 5), ("sit", 120, sit, 5), ("wave", 60, wave, 2), ("crouch", 96, crouch, 4), ("look", 110, look, 4), ("hurt", 26, hurt, 2), ("brace", 34, brace, 2),
         ("cross", 120, cross, 5), ("sit-cross", 120, sit_cross, 5), ("sit-talk", 96, sit_talk, 3), ("sit-listen", 120, sit_listen, 5), ("laugh", 52, laugh, 2), ("sit-laugh", 52, sit_laugh, 2), ("give", 60, give, 2), ("sit-give", 60, sit_give, 2)]

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = 24
    c = collection("people"); arm = armature("person", BONES, c)
    parts = {"body-head": head(), **hair(), **beards(), **hats(), **wardrobe()}
    for P in parts.values():
        for v, w in zip(P.v, P.w):
            for b, x in w.items():
                if b[:3] in ("arm", "for", "han"): v.x += (-ARM_IN if b[-1] == "L" else ARM_IN) * x
    for n, P in parts.items(): to_object(n, P, arm, c)
    for n, fr, fn, st in CLIPS: clip(arm, n, fr, fn, st)
    print(f"people: {len(parts)} parts, {len(CLIPS)} clips, {len(BONES)} bones")

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--keep" not in a: build()
    if "--save" in a: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[a.index("--save") + 1]), compress=True)
    if "--export" in a: export(os.path.abspath(a[a.index("--export") + 1]), [collection("people")])
