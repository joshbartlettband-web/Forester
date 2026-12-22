"""The plants, trees and landmarks of the Wander: what the kit props are made of, and the shared file the game plants from.

    blender -b -P tools/blender/halsey_flora.py -- --save art/wander/flora.blend --export prototypes/sitting/wander/flora.glb

Every biome file only says WHERE things grow (one small marker per plant, see halsey_export.py). WHAT grows comes from
flora.glb, once, for every biome: `pine.0`, `pine.1` are variants seen up close, `pine.far` is the light version
for the distance. The game mixes them by distance, turns and scales them, and moves them in the wind.

Refining by hand: open art/wander/flora.blend, edit any mesh and keep its name, then run with --keep --export.
Keep a near tree under about 1,100 triangles, a far one under 210, and a small plant under 220.
Real sizes in meters, standing on the origin. Gray only: 0 prints darkest, 1 is bare paper.
"""
import math, os, random, sys
import bpy
from mathutils import Vector, noise
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//../../tools/blender")
sys.path.insert(0, HERE)
from halsey_loft import Part, ring, loft, ball, box, lerp
import halsey_loft
BOLD = 1.0                    # small plants are drawn heavier than life, or they vanish into the grass on a phone
def rod(a, b, r, w, g=1.0, seg=6, r2=None): return halsey_loft.rod(a, b, r * BOLD, w, g, seg, (r2 or r) * BOLD)
S, C, TAU = math.sin, math.cos, math.tau
W = {}                        # nothing here has bones
clampf = lambda x, a, b: max(a, min(b, x))

# ---------- shapes ----------
def clump(P, c, r, g, R, seg=8, rows=5, rough=.22, flat=.8, dark=.16):
    """A mass of leaves: a lumpy ball, pale where the sky hits it, dark underneath."""
    c = Vector(c); k = R.random() * 50; idx = []
    for j in range(rows + 1):
        ph = j / rows * math.pi; row = []
        for i in range(seg if 0 < j < rows else 1):
            th = (i + .5 * (j % 2)) / seg * TAU; d = Vector((S(ph) * C(th), S(ph) * S(th), C(ph)))
            q = 1 + rough * 1.7 * noise.noise(d * 1.9 + Vector((k, 0, 0))) + rough * (R.random() - .5)
            v = d * r * q; v.z *= flat; row.append(P.vert(c + v, W))
        idx.append(row)
    for j in range(rows):
        a, b = idx[j], idx[j + 1]; up = 1 - (j + .5) / rows * 2
        for i in range(seg):
            t = clampf(g + dark * up + (R.random() - .5) * .07, .03, .97)
            if len(a) == 1: P.face((a[0], b[i], b[(i + 1) % seg]), t)
            elif len(b) == 1: P.face((a[i], b[0], a[(i + 1) % seg]), t)
            else:
                i2 = (i + 1) % seg
                P.face((a[i], b[i], b[i2], a[i2]) if j % 2 == 0 else (a[i], b[i], b[i2], a[i2]), t)
    return P

def bough(P, c, r, g, R, seg=9, droop=.32, lift=.22):
    """A pine bough seen from outside: a ragged umbrella of needles, dark on its underside."""
    c = Vector(c); top = P.vert(c + Vector((0, 0, r * lift)), W); a0 = R.random() * TAU; rim = []
    for i in range(seg * 2):
        a = a0 + i / (seg * 2) * TAU; q = r * ((1.0 if i % 2 == 0 else .62) + (R.random() - .5) * .22)
        rim.append(P.vert(c + Vector((C(a) * q, S(a) * q, -r * droop * (1.0 if i % 2 == 0 else .55) + (R.random() - .5) * r * .1)), W))
    low = P.vert(c + Vector((0, 0, -r * .06)), W)
    for i in range(seg * 2):
        i2 = (i + 1) % (seg * 2); P.face((top, rim[i], rim[i2]), clampf(g + (R.random() - .5) * .12, .04, .9)); 
        if i % 2 == 0: P.face((low, rim[(i + 2) % (seg * 2)], rim[i]), g * .35)
    return P

def trunk(P, pts, r0, r1, g=.3, seg=6, stripe=.10):
    """A trunk or limb through the points, tapering, its bark in long plates."""
    n = len(pts) - 1; keys = [ring(p, lerp(r0, r1, (i / n) ** .8), lerp(r0, r1, (i / n) ** .8), W, g) for i, p in enumerate(pts)]
    P.add(loft(keys, seg, 2, front=(0, -1, 0) if abs((Vector(pts[-1]) - Vector(pts[0])).normalized().y) < .9 else (0, 0, 1), tone=lambda u, th: g + stripe * (1 if int((th + 9) * 1.6) % 2 else -1))); return P

def blade(P, a, r, h, w, g, lean=.3, g2=None, seg=2):
    """One leaf from the root: a tapering strip that arcs over."""
    d = Vector((C(a), S(a), 0)); s = Vector((-S(a), C(a), 0)); prev = None; w *= BOLD
    for k in range(seg + 1):
        t = k / seg; p = d * (r * .1 + r * (t ** 1.6) + lean * r * t * t) + Vector((0, 0, h * (t - .30 * lean * t ** 3)))
        if k == seg: row = (P.vert(p, W),)
        else: q = s * w * (1 - .5 * t); row = (P.vert(p - q, W), P.vert(p + q, W))
        if prev: P.face((prev[0], prev[1], row[1], row[0]) if len(row) == 2 else (prev[0], prev[1], row[0]), lerp(g, g if g2 is None else g2, t))
        prev = row
    return P

def disc(P, c, n, r, g, seg=8, hub=None, jag=1.0):
    """A flower head facing n: petals round a hub."""
    c = Vector(c); n = Vector(n).normalized(); s = n.cross(Vector((0, 0, 1))); s = s.normalized() if s.length > .1 else Vector((1, 0, 0)); u = s.cross(n); m = P.vert(c + n * r * .12, W)
    rim = [P.vert(c + (s * C(k / (seg * 2) * TAU) + u * S(k / (seg * 2) * TAU)) * r * (1 if k % 2 == 0 else jag), W) for k in range(seg * 2)]
    for k in range(seg * 2): P.face((m, rim[k], rim[(k + 1) % (seg * 2)]), g)
    if hub:
        rh = [P.vert(c + n * r * .16 + (s * C(k / 6 * TAU) + u * S(k / 6 * TAU)) * r * hub[0], W) for k in range(6)]; P.face(rh, hub[1])
    return P

# ---------- trees ----------
def pine(v=0, far=False):         # ponderosa: a bare orange trunk, then boughs in ragged tiers
    R = random.Random(31 + v * 7); P = Part(); H = 13.5 + v * 1.5; lean = .35 * (R.random() - .5)
    at = lambda t: Vector((lean * t * t * 3, .4 * S(t * 3 + v) * t, H * t))
    if far:
        trunk(P, [at(0), at(.5)], .24, .16, .34, 4)
        for i in range(7): t = .30 + i * .108; bough(P, at(t) + Vector((R.random() - .5, R.random() - .5, 0)) * .5, 2.35 * (1 - (i / 7.4) ** 1.2) * (.82 + .36 * R.random()), .25 + .02 * i, R, 5, .52, .60)
        return P
    trunk(P, [at(0), at(.3), at(.65), at(.98)], .27, .05, .42, 7, .11); base = .26 if v == 0 else .40
    for i in range(7):
        t = base + (1 - base) * i / 7.2; rad = 2.5 * (1 - (i / 7.6) ** 1.25) * (.86 + .3 * R.random()); n = 4 if i < 4 else 3
        for k in range(n):
            a = k / n * TAU + i * 1.1 + R.random() * .5; o = rad * .52; q = at(t) + Vector((C(a) * o, S(a) * o, R.random() * .7 - rad * .10))
            bough(P, q, rad * .62, .24 + .05 * i / 7, R, 6, .40, .34)
            if i < 4 and k % 2 == 0: P.add(rod(at(t - .02), q, .05, W, .25, 3, .02))
    for k in range(3): a = k * 2.2 + v; t = base - .05 - k * .07; P.add(rod(at(t), at(t) + Vector((C(a) * .8, S(a) * .8, .18)), .035, W, .3, 3, .01))    # dead snags low down
    bough(P, at(1.0), .55, .34, R, 6, .9, 1.4); return P

def cedar(v=0, far=False):        # eastern redcedar: a dark flame, wider than you remember
    R = random.Random(71 + v * 5); P = Part(); H = 4.6 + v * .9; seg = 6 if far else 11; rows = 4 if far else 9; idx = []
    for j in range(rows + 1):
        t = j / rows; r = 1.45 * (S(min(1, t * 2.2 + .28) * math.pi / 2)) * (1 - t ** 1.7) + .03; row = []
        for i in range(seg):
            a = (i + .5 * (j % 2)) / seg * TAU; q = r * (1 + (.0 if far else (.24 if (i + j) % 2 else -.16)) + (R.random() - .5) * .22); row.append(P.vert((C(a) * q, S(a) * q, .12 + H * t + (0 if far or (i + j) % 2 == 0 else .22)), W))
        idx.append(row)
    for j in range(rows):
        for i in range(seg):
            i2 = (i + 1) % seg; g = clampf(.13 + .10 * ((i + j) % 2) + .10 * j / rows + (R.random() - .5) * .06, .03, .5); P.face((idx[j][i], idx[j][i2], idx[j + 1][i2], idx[j + 1][i]), g)
    if not far: P.add(rod((0, 0, -.1), (0, 0, .5), .13, W, .35, 5, .11))
    return P

def broadleaf(H, spread, r0, g, limbs, seed, far=False, clumps=12, flat=.78, low=.42):
    R = random.Random(seed); P = Part(); fork = Vector((.2 * (R.random() - .5) * 2, .3 * (R.random() - .5), H * low * .72))
    if far:
        trunk(P, [(0, 0, 0), fork, (0, 0, H * .6)], r0, r0 * .5, .24, 4, .03)
        for k in range(4): a = k * 1.9 + seed; o = spread * (.5 if k else 0); clump(P, (C(a) * o, S(a) * o, H * (.72 if k else .84)), spread * (.52 if k else .6), g + (.05 if k == 0 else 0), R, 7, 4, .3, flat, .18)
        return P
    trunk(P, [(0, 0, -.2), (0, 0, .35), fork * .6, fork], r0 * 1.45, r0 * .8, .26, 8, .09); tips = []
    for k in range(limbs):
        a = k / limbs * TAU + R.random() * .7; o = spread * (.55 + .25 * R.random()); z = H * (.60 + .20 * R.random()); mid = fork.lerp(Vector((C(a) * o, S(a) * o, z)), .5) + Vector((0, 0, -H * .03)) + Vector((R.random() - .5, R.random() - .5, 0)) * spread * .14; tip = Vector((C(a) * o, S(a) * o, z)); trunk(P, [fork - Vector((0, 0, .3)), mid, tip], r0 * .55, r0 * .14, .22, 5, .07); tips.append((mid, tip))
    pts = [(tip, .44) for _, tip in tips] + [(Vector((0, 0, H * .86)), .50)]
    while len(pts) < clumps: a = R.random() * TAU; o = spread * (.25 + .72 * R.random()); pts.append((Vector((C(a) * o, S(a) * o, H * (.66 + .24 * R.random() - .10 * (o / spread) ** 2))), .30 + .14 * R.random()))
    for c, q in pts: clump(P, c, spread * q, g + .10 * (c.z / H - .75), R, 7, 5, .26, flat, .15)
    return P
def cottonwood(v=0, far=False): return broadleaf(17 + v, 5.6, .62, .40, 4, 11 + v * 9, far, 13, .82, .40)
def oak(v=0, far=False): return broadleaf(11.5 - v, 5.4, .52, .27, 5, 41 + v * 9, far, 13, .66, .34)
def birch(v=0, far=False):
    P = broadleaf(9.5, 1.9, .13, .50, 3, 23 + v, far, 8, 1.05, .55); return P
def snag(v=0, far=False):         # a pine the fire went through: black, bare, still up
    R = random.Random(17 + v * 6); P = Part(); H = 9.5 - v * 2.6; tip = Vector((.5 - v, .35, H))
    trunk(P, [(0, 0, -.2), (tip.x * .2, .1, H * .4), tip], .21, .05, .11, 4 if far else 7, .05)
    for k in range(5 if far else 13):
        t = .34 + .60 * k / (5 if far else 13); a = k * 2.4 + v; l = (1 - t) * 2.5 + .3; q = Vector((tip.x * t * t, .1 + tip.y * t * .5, H * t)); e = q + Vector((C(a) * l, S(a) * l, l * (.10 + .3 * R.random())))
        P.add(rod(q, e, .05, W, .10 if k % 3 else .16, 3, .012))
        if not far and k % 2 == 0: m = q.lerp(e, .6); P.add(rod(m, m + Vector((C(a + .9) * l * .4, S(a + .9) * l * .4, l * .2)), .022, W, .12, 3, .006))
    return P
def old_oak(): return broadleaf(16, 9.2, 1.15, .24, 7, 5, False, 19, .62, .30)

# ---------- what grows underfoot ----------
def yucca():                       # soapweed: a ball of swords, last year's stalk still standing
    R = random.Random(3); P = Part()
    for k in range(17): a = k * 2.4; e = R.random(); blade(P, a, .22 + .32 * (k % 3) / 2, .52 - .30 * (k % 3) / 2 + e * .1, .024, .12, .10, .34, 1)
    P.add(rod((0, 0, 0), (.05, .02, 1.15), .014, W, .34, 4, .010))
    for k in range(6): a = k * 2.1; z = .72 + k * .075; P.add(ball((.04 + C(a) * .055, .02 + S(a) * .055, z),   .055, W, .98, 5, 3))
    return P
def sunflower():
    R = random.Random(8); P = Part(); P.add(rod((0, 0, 0), (.05, 0, .82), .013, W, .30, 4, .009))
    for k in range(6): a = k * 2.4; q = Part(); blade(q, a, .20, .10, .055, .34, .3, .48, 2); P.add(q.moved((0, 0, .16 + k * .10)))
    for (x, y, z, r, d) in ((.05, 0, .84, .125, (.35, -.7, .6)), (.17, .04, .62, .085, (.8, .1, .5)), (-.12, .06, .56, .08, (-.8, -.3, .5))): P.add(rod((.02, 0, z - .16), (x, y, z), .008, W, .3, 3, .006)); disc(P, (x, y, z), d, r, .97, 8, (.42, .10), .62)
    return P
def bluestem():                    # taller than the grass around it, and gone to seed: the turkey foot
    R = random.Random(5); P = Part()
    for k in range(9): blade(P, k * 2.4 + R.random(), .30 + .22 * R.random(), .85 + .4 * R.random(), .014, .30, .3, .58, 2)
    for k in range(4):
        a = k * 1.7 + .4; x, y, z = C(a) * .16, S(a) * .16, 1.42 + .2 * R.random(); P.add(rod((0, 0, .1), (x, y, z), .007, W, .4, 3, .005))
        for j in (-1, 0, 1): b = a + j * .8; P.add(rod((x, y, z), (x + C(b) * .09, y + S(b) * .09, z + .15), .008, W, .22, 3, .004))
    return P
def coneflower():
    R = random.Random(2); P = Part()
    for k in range(5): blade(P, k * 2.4, .16, .16, .03, .32, .4, .44, 1)
    for k in range(4):
        a = k * 1.9; x, y, z = C(a) * .13, S(a) * .13, .50 + .15 * R.random(); P.add(rod((0, 0, 0), (x, y, z), .008, W, .34, 3, .006)); top = P.vert((x, y, z + .02), W)
        rim = [P.vert((x + C(j / 7 * TAU) * .095, y + S(j / 7 * TAU) * .095, z - .05), W) for j in range(7)]
        for j in range(7): P.face((top, rim[j], rim[(j + 1) % 7]), .74 if j % 2 else .60)
        P.add(ball((x, y, z + .025), .036, W, .10, 5, 3))
    return P
def penstemon():                   # blowout penstemon: only on open sand, and only in a handful of places on earth
    P = Part()
    for s in range(3):
        a = s * 2.1; x, y = C(a) * .09, S(a) * .09; P.add(rod((x * .3, y * .3, 0), (x * 1.6, y * 1.6, .52), .011, W, .5, 4, .007))
        for k in range(4): blade(P, a + k * 1.6, .13, .07 + k * .03, .035, .58, .2, .7, 1)
        for k in range(6): b = k * 2.2 + s; z = .22 + k * .054; t = z / .52; cx, cy = x * (.3 + 1.3 * t), y * (.3 + 1.3 * t); P.add(ball((cx + C(b) * .04, cy + S(b) * .04, z), .032, W, .80 if k % 2 else .66, 3, 2))
    return P
def milkweed():
    P = Part(); P.add(rod((0, 0, 0), (.03, 0, .85), .012, W, .40, 4, .009))
    for k in range(8): a = k * math.pi / 2 + (k // 2) * .5; q = Part(); blade(q, a, .18, .08, .042, .42, .15, .60, 2); P.add(q.moved((.01, 0, .12 + (k // 2) * .17)))
    P.add(ball((.03, 0, .90), .075, W, .72, 7, 4)); P.add(ball((.07, .05, .72), .05, W, .64, 6, 3)); return P
def cattail():
    R = random.Random(6); P = Part()
    for k in range(9): blade(P, k * 2.4, .16 + .12 * R.random(), 1.35 + .5 * R.random(), .016, .34, .25, .56, 2)
    for k in range(3): a = k * 2.2; x, y, z = C(a) * .10, S(a) * .10, 1.30 + .18 * k; P.add(rod((x * .3, y * .3, 0), (x, y, z), .008, W, .4, 3, .006)); P.add(rod((x, y, z), (x * 1.08, y * 1.08, z + .19), .024, W, .10, 6, .022)); P.add(rod((x * 1.08, y * 1.08, z + .19), (x * 1.1, y * 1.1, z + .30), .005, W, .5, 3, .003))
    return P
def pricklypear():
    P = Part()
    for x, y, z, r, a in ((0, 0, .10, .12, .2), (.12, .03, .24, .10, .5), (-.12, .02, .22, .10, -.4), (.03, -.02, .30, .095, 1.2), (.22, .0, .12, .09, 1.0)):
        u = Vector((C(a), S(a), 0)); n = Vector((-S(a), C(a), .1)); q = Part(); c = Vector((x, y, z)); f = q.vert(c + n * r * .25, W); b = q.vert(c - n * r * .25, W); rim = [q.vert(c + (u * C(k / 8 * TAU) + Vector((0, 0, 1.2)) * S(k / 8 * TAU)) * r, W) for k in range(8)]
        for k in range(8): q.face((f, rim[k], rim[(k + 1) % 8]), .44 if k % 2 else .36); q.face((b, rim[(k + 1) % 8], rim[k]), .30)
        P.add(q)
    P.add(ball((.04, -.02, .43), .035, W, .95, 5, 3)); return P
def corn():
    R = random.Random(4); P = Part(); P.add(rod((0, 0, 0), (.02, 0, 1.95), .018, W, .40, 4, .010))
    for k in range(7): q = Part(); blade(q, k * math.pi + .3 * R.random(), .52, .30, .045, .32, .9, .52, 3); P.add(q.moved((0, 0, .25 + k * .21)))
    for k in range(4): a = k * 1.6; P.add(rod((.02, 0, 1.93), (.02 + C(a) * .13, S(a) * .13, 2.18), .007, W, .82, 3, .004))
    P.add(rod((.02, 0, .95), (.10, .02, 1.20), .035, W, .74, 5, .016)); return P
def seedling():                    # a hand-planted pine, three years on
    R = random.Random(9); P = Part(); P.add(rod((0, 0, 0), (0, 0, .5), .016, W, .4, 4, .01))
    for i in range(4): bough(P, (0, 0, .14 + i * .15), .26 * (1 - i * .2), .32, R, 5, .5, .7)
    return P
def log():
    P = Part(); trunk(P, [(-1.5, 0, .19), (-.4, .10, .2), (.7, .02, .17), (1.7, -.12, .15)], .20, .12, .42, 8, .12); P.add(rod((.2, .05, .28), (.5, .42, .62), .05, W, .36, 4, .02)); P.add(rod((-.7, .06, .3), (-.95, -.35, .52), .04, W, .36, 4, .015)); return P
def stump():
    P = Part(); trunk(P, [(0, 0, -.05), (0, 0, .1), (0, 0, .36)], .30, .21, .36, 9, .10); P.add(disc(Part(), (0, 0, .37), (0, 0, 1), .21, .84, 5, (.4, .62), .98)); return P
def stone():
    P = Part(); clump(P, (0, 0, .10), .34, .52, random.Random(3), 7, 4, .34, .62, .20); clump(P, (.42, .16, .04), .17, .50, random.Random(5), 6, 3, .3, .7, .2); return P
def bale():                        # a round bale, wrapped in its own windings
    P = Part(); K = [ring((x, 0, .78), .78 * q, .78 * q, W, g) for x, q, g in ((-.75, .96, .60), (-.25, 1.0, .50), (.25, 1.0, .60), (.75, .96, .50))]
    P.add(loft(K, 14, 1, front=(0, -1, 0), tone=lambda u, th: .62 if int((th + 9) * 5) % 2 else .50)); return P
def crane():                       # a sandhill crane, roosting: for the far sandbars
    P = Part(); 
    for s in (-1, 1): P.add(rod((s * .055, 0, 0), (s * .06, 0, .66), .012, W, .15, 4, .013))
    P.add(loft([ring((0, .44, .70), .03, .05, W, .4), ring((0, .22, .74), .11, .12, W, .58), ring((0, 0, .76), .14, .15, W, .62), ring((0, -.18, .84), .06, .07, W, .66), ring((0, -.27, 1.0), .032, .036, W, .7), ring((0, -.30, 1.14), .034, .038, W, .7)], 7, 1, front=(0, 0, -1)))
    P.add(ball((0, -.33, 1.18), .046, W, .92, 6, 4)); P.add(rod((0, -.36, 1.18), (0, -.51, 1.15), .013, W, .14, 4, .004))
    for k in range(5): a = -.5 + k * .25; blade_ = Part(); f = [blade_.vert(p, W) for p in ((S(a) * .06 - .03, .32, .78), (S(a) * .06 + .03, .32, .78), (S(a) * .22, .62, .52))]; blade_.face(f, .36); P.add(blade_)
    return P

def sage():                        # sand sagebrush: a gray-green cloud on a few crooked stems
    R = random.Random(12); P = Part()
    for k in range(5): a = k * 1.3; P.add(rod((0, 0, 0), (C(a) * .22, S(a) * .22, .30), .014, W, .22, 3, .008))
    for k in range(26): a = k * 2.4; q = Part(); blade(q, a, .16 + .10 * R.random(), .30 + .16 * R.random(), .012, .66, .3, .82, 1); P.add(q.moved((C(a) * .17 * R.random(), S(a) * .17 * R.random(), .16)))
    return P
def saltwort():                    # jointed fingers, no leaves, red in the fall
    R = random.Random(14); P = Part()
    for k in range(11):
        a = k * 2.4; d = .05 + .15 * (k % 4) / 3; h = .14 + .12 * R.random(); x, y = C(a) * d, S(a) * d; P.add(rod((x * .5, y * .5, 0), (x, y, h), .013, W, .22, 4, .010))
        for j in (-1, 1): P.add(rod((x * .8, y * .8, h * .5), (x + C(a + j) * .06, y + S(a + j) * .06, h * .9), .010, W, .30, 3, .007))
    return P
def fern():
    R = random.Random(15); P = Part()
    for k in range(9):
        a = k * 2.4; d = Vector((C(a), S(a), 0)); s_ = Vector((-S(a), C(a), 0)); L = .52 + .12 * R.random(); pt = lambda t: d * L * t + Vector((0, 0, .62 * t - .52 * t * t))
        for i in range(6):
            t = .18 + i * .14; w = .13 * (1 - t) + .02; c, e = pt(t), pt(t + .10)
            for j in (-1, 1): f = [P.vert(q, W) for q in (c, e, c + s_ * w * j + d * .03)]; P.face(f, .40 + .10 * (i % 2))
        P.add(rod((0, 0, 0), pt(.6), .005, W, .3, 3, .003))
    return P
def mound():                       # the front door of a prairie dog: a crater of dug clay
    R = random.Random(16); P = Part(); n = 14; rows = [[P.vert((C(i / n * TAU) * rr * (1 + .08 * R.random()), S(i / n * TAU) * rr * (1 + .08 * R.random()), z + (.03 * R.random() if z > .1 else 0)), W) for i in range(n)] for rr, z in ((.95, -.04), (.55, .20), (.30, .34), (.17, .30), (.13, .06))]
    for j, g in enumerate((.74, .84, .66, .04)):
        for i in range(n): P.face((rows[j][i], rows[j][(i + 1) % n], rows[j + 1][(i + 1) % n], rows[j + 1][i]), g)
    P.face(list(rows[4]), .02); return P
def rockslab():                    # a cap of sandstone that has come down off its stem
    P = Part(); q = Part(); crag(q, (0, 0, 0), 1.15, .8, .42, random.Random(6), 9, 2, .12, -.2, (.80, .56), .16); P.add(q); q = Part(); crag(q, (1.2, .7, 0), .5, .4, .26, random.Random(8), 7, 2, .2, -.1, (.72, .50), .18); P.add(q); return P

# ---------- stone ----------
def crag(P, c, rx, ry, H, R, seg=14, layers=8, taper=.22, base=-5, tones=(.76, .54), jag=.10, front=None):
    """Bedded rock: beds of different hardness, each stepping in or out from the one below. front: (y, flatness) cuts a face."""
    c = Vector(c); k0 = R.random() * 40; rows = []; zs = [base]; z = 0
    for i in range(layers): zs += [H * i / layers + .02, H * (i + .82) / layers]
    zs.append(H)
    for j, z in enumerate(zs):
        t = max(0, z / H); bed = j // 2; out = 1 - taper * t + (.07 if bed % 2 else -.05) * (1 if 0 < j < len(zs) - 1 else 0) + (.18 if j == 0 else 0); row = []
        for i in range(seg):
            a = i / seg * TAU; d = Vector((C(a), S(a), 0)); q = out * (1 + jag * 2.2 * noise.noise(d * 1.6 + Vector((k0, 0, t * .6))) + jag * .6 * noise.noise(d * 4 + Vector((k0, bed * 3.1, 0)))); x, y = C(a) * rx * q, S(a) * ry * q
            if front is not None: y = max(y, front)
            row.append(P.vert(c + Vector((x, y, z)), W))
        rows.append(row)
    for j in range(len(rows) - 1):
        g = tones[(j // 2) % 2] * (1 if j % 2 or j == 0 else .62)
        for i in range(seg): P.face((rows[j][i], rows[j][(i + 1) % seg], rows[j + 1][(i + 1) % seg], rows[j + 1][i]), clampf(g + (R.random() - .5) * .09, .05, .96))
    top = P.vert(c + Vector((0, max(0, (front or 0) + .4 if front is not None else 0), H * 1.01)), W)
    for i in range(seg): P.face((rows[-1][i], rows[-1][(i + 1) % seg], top), .86)
    return P

# ---------- landmarks (the ones with a front face -Y, and stand behind the spot you walk up to) ----------
def butte():                       # a sandstone butte with pines on its shoulder
    P = Part(); crag(P, (0, 15, 0), 11, 8, 7, random.Random(21), 18, 3, .30, -7, (.66, .56), .16); q = Part(); crag(q, (.8, 15.6, 6.4), 6.6, 4.9, 12, random.Random(22), 16, 8, .16, -1.5, (.84, .60), .12); P.add(q)
    for x, y, z, v in ((-7.4, 12.2, 5.2, 0), (7.8, 13.4, 5.0, 1), (1.6, 15.6, 17.8, 1)): P.add(scaled(pine(v, True), .62 if z > 10 else .8).moved((x, y, z)))
    return P
def scaled(P, k): P.v = [v * k for v in P.v]; return P
def toadstool():                   # sandstone caps on clay stems; one has already come down
    P = Part()
    for x, y, h, rr, sd in ((-1.8, 6.2, 4.3, 2.5, 1), (2.9, 7.6, 3.0, 1.9, 2), (6.2, 5.4, 1.9, 1.25, 3)):
        R = random.Random(sd); q = Part(); q.add(loft([ring((x, y, z), r_ * rr, r_ * rr * .9, W, g) for z, r_, g in ((-1.2, .95, .84), (.2, .62, .80), (h * .5, .34, .70), (h * .82, .30, .62), (h, .44, .44))], 11, 2, tone=lambda u, th: .84 if int(u * 9) % 2 else .66)); P.add(q)
        q = Part(); crag(q, (x + .15 * sd, y, h - .05), rr, rr * .82, rr * .42, R, 13, 2, .10, -.12, (.52, .40), .15); P.add(q)
    q = Part(); crag(q, (-5.6, 4.4, 0), 1.7, 1.2, .7, random.Random(9), 11, 2, .1, -.4, (.52, .42), .15); P.add(q); return P
def falls():                       # spring water over a lip of sandstone, into its own pool (the falling sheet is falls-water)
    P = Part()
    for x, y, rx, ry, h, sd in ((-6.4, 14, 6.6, 6, 12.6, 31), (6.6, 14.2, 6.8, 6, 13.4, 32), (0, 16.6, 6.5, 6, 11.8, 33)): q = Part(); crag(q, (x, y, 0), rx, ry, h, random.Random(sd), 15, 7, .10, -5, (.62, .42), .13); P.add(q)
    n = 18; c = P.vert((0, 7.2, .16), W); rim = [P.vert((C(i / n * TAU) * 4.4, 7.2 + S(i / n * TAU) * 3.0, .12), W) for i in range(n)]
    for i in range(n): P.face((c, rim[i], rim[(i + 1) % n]), .90)
    for i in range(11): a = i / 11 * TAU + .3; q = Part(); clump(q, (C(a) * 4.7, 7.2 + S(a) * 3.3, .1), .42 + .2 * (i % 3), .40, random.Random(i), 6, 3, .3, .6, .2); P.add(q)
    for x, y, z, v in ((-6.6, 13.5, 12.2, 0), (7.2, 14.5, 13.0, 1), (-1.6, 18.5, 11.4, 1)): P.add(scaled(pine(v, True), .7).moved((x, y, z)))
    P.add(scaled(birch(0, True), .8).moved((-5.4, 6.6, 0))); return P
def falls_water():
    P = Part(); rows = [[P.vert((x * w + .12 * S(j * 2 + x * 3), y, z), W) for x in (-1, -.35, .35, 1)] for j, (w, y, z) in enumerate(((.8, 12.4, 11.95), (.95, 10.9, 11.7), (1.1, 10.0, 9.0), (1.35, 9.5, 5.0), (1.75, 9.2, .2)))]
    for j in range(4):
        for i in range(3): P.face((rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]), 1.0)
    return P
def burnline():                    # the burn crew's truck, parked on the black side: a water tank, a hose reel, drip torches
    P = Part(); ox, oy = 1.2, 4.4; at = lambda x, y, z: (ox + x, oy + y, z)
    P.add(slab(at(0, 0, .82), (2.75, .92, .20), .30)); P.add(slab(at(-1.35, 0, 1.30), (.78, .88, .34), .72)); P.add(slab(at(-1.22, 0, 1.92), (.58, .80, .30), .08, .74)); P.add(slab(at(-2.42, 0, 1.18), (.38, .84, .22), .72))
    for x in (-1.8, -.66): P.add(rod(at(x, -.82, 1.6), at(x * .95 - .02, -.80, 2.22), .04, W, .7, 4, .04))
    for y in (-.86, .86): P.add(slab(at(1.05, y, 1.16), (1.62, .05, .20), .66))
    P.add(loft([ring(at(x, 0, 1.62), .62 * q, .62 * q, W, .90) for x, q in ((.02, .5), (.10, .96), (1.70, .96), (1.78, .5))], 12, 1, front=(0, -1, 0), tone=lambda u, th: .92 if abs(th) < 1.2 else .74))
    for x in (-1.75, 1.45):
        for y in (-.84, .84): P.add(tire(at(x, y, .42), .43))
    P.add(tire(at(2.35, -.1, 1.45), .36)); P.add(slab(at(-2.82, -.55, 1.18), (.03, .16, .10), .98)); P.add(slab(at(-2.82, .55, 1.18), (.03, .16, .10), .98))
    for x, y in ((-3.6, -2.2), (-3.1, -2.5)): P.add(rod((x, y + 4, 0), (x, y + 4, .42), .13, W, .62, 8, .13)); P.add(rod((x, y + 4, .42), (x + .30, y + 3.9, .72), .02, W, .2, 4, .02)); P.add(rod((x + .30, y + 3.9, .72), (x + .42, y + 3.85, .66), .03, W, .98, 4, .02))
    for k in range(3): P.add(rod((2.0 + k * .5, 2.6, 0), (2.1 + k * .5, 3.0, 1.55), .02, W, .55, 4, .02)); P.add(slab((2.1 + k * .5, 3.0, 1.62), (.16, .02, .12), .14))
    return P
def tire(c, r):                    # a wheel that rolls along x
    P = Part(); x, y, z = c; n = 12; a = [P.vert((x + C(k / n * TAU) * r, y + dy, z + S(k / n * TAU) * r), W) for dy in (-.12, .12) for k in range(n)]
    for k in range(n): P.face((a[k], a[n + k], a[n + (k + 1) % n], a[(k + 1) % n]), .07)
    P.face(a[:n], .12); P.face(a[n:][::-1], .12)
    for dy in (-.125, .125): h = [P.vert((x + C(k / 8 * TAU) * r * .5, y + dy, z + S(k / 8 * TAU) * r * .5), W) for k in range(8)]; P.face(h if dy < 0 else h[::-1], .66)
    return P
def saltflat():                    # a boardwalk out over the salt, a bench, and one of the old iron kettles
    P = Part()
    for k in range(25): P.add(slab((-1.0 + .02 * (k % 3), 3.4 + k * .56, .42), (.92, .25, .035), .60 + .10 * (k % 2)))
    for k in range(9): P.add(slab((-3.6 + k * .62, 17.8, .42), (.28, 1.15, .035), .60 + .10 * (k % 2)))
    for y in (3.6, 7, 10.4, 13.8, 16.8):
        for x in (-1.85, -.15): P.add(slab((x, y, .5), (.05, .05, .85), .34))
    for x in (-1.85, -.15): P.add(rod((x, 3.6, 1.30), (x, 16.8, 1.30), .035, W, .44, 4, .035)); P.add(rod((x, 3.6, .92), (x, 16.8, .92), .025, W, .44, 4, .025))
    P.add(slab((-1.2, 18.4, .86), (1.1, .20, .04), .66)); P.add(slab((-1.2, 18.62, 1.24), (1.1, .03, .16), .66)); [P.add(slab((x, 18.4, .62), (.05, .18, .22), .3)) for x in (-2.1, -.3)]
    P.add(loft([ring((4.2, 7.6, z), q, q, W, g) for z, q, g in ((.02, .35, .10), (.20, .85, .14), (.62, 1.12, .20), (.92, 1.16, .26), (.90, 1.02, .08), (.50, .86, .05))], 16, 1, tone=lambda u, th: .10 if u < .7 else .05)); P.add(disc(Part(), (4.2, 7.6, .62), (0, 0, 1), .98, .96, 7)); return P
def lattice(P, h, b, t, n, r, g, faces=4):
    """A braced tower: four legs from half-width b to t, crossed n times."""
    cor = lambda z, k: Vector(((-1, 1, 1, -1)[k % 4] * lerp(b, t, z / h), (-1, -1, 1, 1)[k % 4] * lerp(b, t, z / h), z))
    for k in range(4): P.add(rod(cor(0, k), cor(h, k), r, W, g, 4, r * .8))
    zs = [h * (1 - (1 - i / n) ** 1.25) for i in range(n + 1)]
    for i in range(n):
        for k in range(faces): P.add(rod(cor(zs[i], k), cor(zs[i + 1], k + 1), r * .5, W, g, 3, r * .5)); P.add(rod(cor(zs[i], k + 1), cor(zs[i + 1], k), r * .5, W, g, 3, r * .5)); P.add(rod(cor(zs[i + 1], k), cor(zs[i + 1], k + 1), r * .6, W, g, 3, r * .6))
    return P
def windmill():                    # the wheel is a part of its own (windmill-rotor), so it can turn
    P = Part(); lattice(P, 10.6, 1.35, .22, 5, .055, .26); 
    P.add(rod((0, -.55, 11.0), (0, 2.3, 11.0), .06, W, .3, 5, .04)); q = [P.vert(p, W) for p in ((0, 1.5, 10.72), (0, 2.7, 10.45), (0, 2.7, 11.6), (0, 1.5, 11.25))]; P.face(q, .72); P.add(ball((0, -.1, 11.0), .22, W, .3, 7, 5))
    P.add(rod((0, 0, 0), (0, 0, 10.8), .035, W, .4, 4, .03)); return P
def windmill_rotor():
    P = Part()
    for k in range(18):
        a = k / 18 * TAU; u = Vector((C(a), 0, S(a))); s = Vector((-S(a), 0, C(a))); y = Vector((0, .09, 0)); v = [P.vert(p, W) for p in (u * .55 - s * .07 - y * .5, u * .55 + s * .07 + y * .5, u * 1.72 + s * .235 + y, u * 1.72 - s * .235 - y)]; P.face(v, .82 if k % 3 else .58)
        for r in (.62, 1.5): a2 = (k + 1) / 18 * TAU; P.add(rod(u * r, Vector((C(a2), 0, S(a2))) * r, .018, W, .2, 3, .018))
    for k in range(6): a = k / 6 * TAU; P.add(rod((0, 0, 0), (C(a) * .62, 0, S(a) * .62), .025, W, .2, 3, .02))
    P.add(ball((0, -.05, 0), .15, W, .2, 7, 5)); return P
def tank(x=0, y=0):
    P = Part(); n = 20; rows = [[P.vert((x + C(i / n * TAU) * r, y + S(i / n * TAU) * r, z), W) for i in range(n)] for r, z in ((2.35, 0), (2.4, .62), (2.28, .62), (2.28, .46))]
    for j in range(3):
        for i in range(n): P.face((rows[j][i], rows[j][(i + 1) % n], rows[j + 1][(i + 1) % n], rows[j + 1][i]), (.60 if i % 2 else .44) if j == 0 else (.75 if j == 1 else .2))
    P.face(list(rows[3]), .90); return P
def stock_tank():                  # a stock tank has a windmill to fill it
    P = windmill(); P.add(tank(3.4, -1.6)); P.add(rod((.2, -.2, .75), (1.35, -.9, .75), .05, W, .3, 5, .05)); return P
def lookout():                     # a fire tower like the one over the hand-planted forest
    P = Part(); lattice(P, 15, 2.4, 1.45, 5, .10, .30); w = 1.9
    P.add(slab((0, 0, 15.1), (2.5, 2.5, .12), .34)); 
    for k in range(4): 
        a, b = [Vector(((-1, 1, 1, -1)[j % 4] * w, (-1, -1, 1, 1)[j % 4] * w, 0)) for j in (k, k + 1)]; z0, z1, z2 = 15.2, 16.1, 17.5
        for (lo, hi, g) in ((z0, z1, .62), (z1, z2, .10)): P.face([P.vert(p, W) for p in ((a.x, a.y, lo), (b.x, b.y, lo), (b.x, b.y, hi), (a.x, a.y, hi))], g)
        for t in (0, .33, .67, 1): q = a.lerp(b, t) * 1.01; P.add(rod((q.x, q.y, z1), (q.x, q.y, z2), .05, W, .72, 4, .05))
        a2, b2 = a * 1.32, b * 1.32
        for z in (15.6, 16.15): P.add(rod((a2.x, a2.y, z), (b2.x, b2.y, z), .03, W, .3, 3, .03))
    roof(P, 2.45, 17.5, 1.25, .26); P.add(rod((0, 0, 18.7), (0, 0, 20.3), .03, W, .2, 4, .015))
    for i in range(5):             # stairs that turn back on themselves
        z0, z1 = i * 3, i * 3 + 3; s = 1 if i % 2 == 0 else -1; r = lerp(1.7, 1.0, i / 5); P.add(rod((-s * r, .3, z0), (s * r, .3, z1), .09, W, .52, 4, .09)); P.add(rod((-s * r, .3, z0 + .9), (s * r, .3, z1 + .9), .03, W, .4, 3, .03))
    return P
def slab(c, h, g, gt=None):
    """A box from its center and half sizes."""
    P = Part(); c = Vector(c); v = [P.vert(c + Vector((x * h[0], y * h[1], z * h[2])), W) for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for f, t in (((3, 2, 1, 0), .5), ((4, 5, 6, 7), 1.15), ((0, 1, 5, 4), 1), ((1, 2, 6, 5), .82), ((2, 3, 7, 6), .9), ((3, 0, 4, 7), 1.06)): P.face([v[i] for i in f], clampf((gt if gt is not None and f[0] == 4 else g * t), .02, .98))
    return P
def roof(P, w, z, h, g, l=None):
    l = l or w; a = P.vert((0, 0, z + h), W); q = [P.vert((x * w, y * l, z), W) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4): P.face((q[k], q[(k + 1) % 4], a), g * (1 + .25 * (k % 2)))
    P.face(list(reversed(q)), .12)
def gable(P, w, l, z, h, g, over=.3):
    """A ridge roof along y, with its end walls."""
    e = Vector((0, 0, 0)); a = [P.vert(p, W) for p in ((-w - over, -l - over, z - over * h / w), (0, -l - over, z + h), (w + over, -l - over, z - over * h / w), (-w - over, l + over, z - over * h / w), (0, l + over, z + h), (w + over, l + over, z - over * h / w))]
    P.face((a[0], a[1], a[4], a[3]), g); P.face((a[1], a[2], a[5], a[4]), g * 1.5)
    for y, f in ((-l, 1), (l, -1)): t = [P.vert(p, W) for p in ((-w, y, z), (w, y, z), (0, y, z + h * .97))]; P.face(t[::f], .56)
def boards(P, w, l, h, g, n=9):
    """Board walls round a building w by l (half sizes)."""
    for (ax, fixed, half) in (("x", -l, w), ("x", l, w), ("y", -w, l), ("y", w, l)):
        for k in range(n):
            a, b = -half + 2 * half * k / n, -half + 2 * half * (k + 1) / n; f = lambda t, z: (t, fixed, z) if ax == "x" else (fixed, t, z); v = [P.vert(p, W) for p in (f(a, 0), f(b, 0), f(b, h), f(a, h))]; P.face(v if (fixed < 0) == (ax == "x") else v[::-1], g + (.07 if k % 2 else -.04))
def nursery_shed():
    P = Part(); boards(P, 2.6, 5.2, 2.8, .50, 12); gable(P, 2.6, 5.2, 2.8, 1.5, .24)
    for y in (-3.2, 0, 3.2): P.add(slab((-2.63, y, 1.5), (.03, .55, .5), .92)); P.add(slab((-2.66, y, 1.5), (.02, .04, .5), .2)); P.add(slab((2.63, y, 1.5), (.03, .55, .5), .92))
    P.add(slab((0, -5.23, 1.1), (.75, .03, 1.1), .14))
    for k in range(5): P.add(slab((3.6 + (k % 2) * .1, -4 + k * 1.7, .18), (.5, .62, .18), .46, .16))       # flats of seedlings
    return P
def elevator():                    # poured concrete: the tallest thing for twenty miles
    P = Part()
    for i in range(5): P.add(loft([ring((i * 4.9, 0, z), 2.5, 2.5, W, .74) for z in (0, 9, 18, 27)], 14, 1, tone=lambda u, th: .78 if abs(th) < .5 else (.60 if abs(th) > 2.2 else .70)))
    P.add(slab((9.8, 0, 28.6), (12.4, 1.7, 1.6), .66)); P.add(slab((-4.6, 0, 17), (2.2, 2.4, 17), .72)); P.add(slab((-4.6, 0, 35.2), (1.7, 1.8, 1.4), .62))
    for z in (8, 14, 20, 26, 31): P.add(slab((-4.6, -2.42, z), (.45, .04, .7), .10))
    P.add(slab((-9.4, 0, 2.6), (2.7, 3.4, 2.6), .56)); P.add(slab((-9.4, -3.42, 1.9), (1.5, .04, 1.9), .08)); P.add(rod((-4.6, -2.0, 33), (2.0, -4.6, 6), .16, W, .4, 5, .16)); P.add(rod((-6.7, 0, 34), (-14, 0, .5), .05, W, .3, 3, .05)); return P
def pivot():                       # center pivot: four spans on wheels, and the drops hanging under them
    P = Part(); span = 13; z = 3.5; P.add(slab((0, 0, .1), (1.1, 1.1, .1), .7)); lattice(P, 3.9, .75, .3, 2, .06, .4)
    for i in range(4):
        x0, x1 = i * span, (i + 1) * span; prev = None
        for k in range(7):
            t = k / 6; p = Vector((lerp(x0, x1, t), 0, z + .55 * S(t * math.pi))); 
            if prev: P.add(rod(prev, p, .09, W, .72, 5, .09))
            for s in (-1, 1):
                q = Vector((p.x, s * .55 * S(t * math.pi), p.z - .95 * S(t * math.pi))); q0 = q if k == 0 else q
                if prev: P.add(rod(last[s], q, .025, W, .4, 3, .025))
                if 0 < k < 6: P.add(rod(p, q, .02, W, .4, 3, .02))
                if k == 0: last = {**(last if s == 1 else {}), s: q}
                else: last[s] = q
            if 0 < k < 6: P.add(rod((p.x, 0, p.z), (p.x, 0, 1.5), .012, W, .45, 3, .012))
            prev = p
        for s in (-1, 1): P.add(rod((x1, 0, z), (x1, s * 1.7, .6), .055, W, .5, 4, .055)); P.add(wheel((x1, s * 1.75, .62), .62))
        P.add(rod((x1, -1.7, .62), (x1, 1.7, .62), .05, W, .4, 4, .05))
    return P
def wheel(c, r):
    P = Part(); x, y, z = c; n = 12; a = [P.vert((x + dx, y + C(k / n * TAU) * r, z + S(k / n * TAU) * r), W) for dx in (-.13, .13) for k in range(n)]
    for k in range(n): P.face((a[k], a[(k + 1) % n], a[n + (k + 1) % n], a[n + k]), .10 if k % 2 else .24)
    P.face(a[:n][::-1], .3); P.face(a[n:], .3); return P
def lodge_ring():                  # where an earth lodge stood: a low ring, open to the east
    P = Part(); n = 26; rows = []; R = random.Random(4)
    for r, z in ((3.4, .02), (4.4, .10), (5.4, .62), (6.4, .55), (7.8, -.05)): rows.append([P.vert((C(i / n * TAU) * r * (1 + .03 * S(i * 2.1)), S(i / n * TAU) * r, z * (.15 if i in (0, 1, n - 1) else 1) * (.85 + .3 * R.random())), W) for i in range(n)])
    for j in range(4):
        for i in range(n): P.face((rows[j][i], rows[j + 1][i], rows[j + 1][(i + 1) % n], rows[j][(i + 1) % n]), (.44, .36, .54, .48)[j] + (R.random() - .5) * .06)
    P.face(rows[0], .40); return P
def blind():                       # a river blind: boards, and slots to see through at dawn
    P = Part(); boards(P, 3.2, 1.5, 1.35, .44, 11); w, l = 3.2, 1.5
    for x in (-3.15, -1.05, 1.05, 3.15):
        for y in (-1.5, 1.5): P.add(slab((x, y, 1.6), (.08, .08, .32), .34))
    for y in (-l, l): P.add(slab((0, y, 2.05), (w, .05, .16), .48))
    P.add(slab((0, 0, 1.1), (w - .1, .1, .9), .06)); q = Part(); v = [q.vert(p, W) for p in ((-w - .3, -l - .5, 2.2), (w + .3, -l - .5, 2.2), (w + .3, l + .4, 2.75), (-w - .3, l + .4, 2.75))]; q.face(v, .30); P.add(q)
    for k in range(4): P.add(slab((3.9 + k * .8, 1.0, .14), (.36, .5, .05), .58))                             # the boardwalk in
    return P
def bridge_pier():
    P = Part(); P.add(slab((0, 0, 3.4), (.9, 2.2, 3.4), .60)); P.add(slab((0, 0, 7.0), (1.4, 3.0, .35), .68))
    for x in (-1.2, 0, 1.2): P.add(slab((x, 0, 7.8), (.12, 15, .5), .26))
    P.add(slab((0, 0, 8.4), (2.4, 15, .12), .62)); return P
def overlook():
    P = Part()
    for k in range(9): P.add(slab((-2.7 + k * .675, 0, .95), (.31, 1.6, .05), .56 + .08 * (k % 2)))
    for x in (-2.9, 0, 2.9):
        for y in (-1.5, 1.5): P.add(slab((x, y, .95), (.08, .08, 1.05), .34))
    for z in (1.4, 1.95): P.add(rod((-2.9, 1.5, z), (2.9, 1.5, z), .05, W, .4, 4, .05)); P.add(rod((-2.9, -1.5, z), (-2.9, 1.5, z), .05, W, .4, 4, .05)); P.add(rod((2.9, -1.5, z), (2.9, 1.5, z), .05, W, .4, 4, .05))
    P.add(slab((1.2, 1.0, 1.32), (.75, .18, .04), .5)); P.add(slab((-1.6, 1.25, 1.75), (.45, .05, .28), .88)); return P
def fencepost():
    P = Part(); P.add(rod((0, 0, -.1), (.03, .02, 1.25), .06, W, .36, 5, .052)); return P
def pole():                        # a line pole
    P = Part(); P.add(rod((0, 0, -.2), (0, 0, 8.6), .14, W, .24, 6, .10)); P.add(slab((0, 0, 8.0), (1.1, .06, .07), .28)); [P.add(rod((x, 0, 8.07), (x, 0, 8.3), .045, W, .8, 4, .03)) for x in (-.95, 0, .95)]; return P
def farmstead():                   # a house and barn a long way off
    P = Part(); q = Part(); boards(q, 3.2, 4.2, 4.2, .72, 5); gable(q, 3.2, 4.2, 4.2, 2.6, .22); P.add(q); q = Part(); boards(q, 5, 8, 5, .26, 5); gable(q, 5, 8, 5, 4.4, .40); P.add(q.moved((17, 5, 0))); P.add(loft([ring((25, -6, z), r, r, W, .74) for z, r in ((0, 2), (9, 2), (10.4, 1.3), (11, .1))], 10, 1)); return P
def shelterbelt():                 # thirty meters of trees somebody's grandparents planted
    P = Part()
    for i in range(9): q = cedar(i % 2, True) if i % 3 else broadleaf(9, 2.4, .2, .3, 3, 50 + i, True); P.add(q.moved((i * 3.6 - 14.4, (i % 2) * 1.2, 0)))
    return P

TREES = {"pine": pine, "cedar": cedar, "cottonwood": cottonwood, "oak": oak, "birch": birch, "snag": snag}
SMALL = {"yucca": yucca, "sunflower": sunflower, "bluestem": bluestem, "coneflower": coneflower, "penstemon": penstemon, "milkweed": milkweed, "cattail": cattail, "pricklypear": pricklypear,
         "corn": corn, "seedling": seedling, "log": log, "stump": stump, "stone": stone, "bale": bale, "crane": crane, "fencepost": fencepost, "pole": pole, "farmstead": farmstead, "sage": sage, "saltwort": saltwort, "fern": fern, "mound": mound, "slab": rockslab}
LANDMARKS = {"windmill": windmill, "windmill-rotor": windmill_rotor, "stock-tank": stock_tank, "lookout": lookout, "pivot": pivot, "elevator": elevator, "nursery-shed": nursery_shed, "earthlodge-ring": lodge_ring,
             "blind": blind, "bridge-pier": bridge_pier, "overlook": overlook, "old-oak": old_oak, "shelterbelt": shelterbelt,
             "butte": butte, "toadstool": toadstool, "falls": falls, "falls-water": falls_water, "burnline": burnline, "saltflat": saltflat}
STIFF = ("log", "stump", "stone", "bale", "crane", "fencepost", "pole", "farmstead", "mound", "slab")
GROWN = {"yucca": 1.35, "sunflower": 1.45, "coneflower": 1.4, "penstemon": 1.6, "milkweed": 1.25, "pricklypear": 1.4, "cattail": 1.15, "saltwort": 1.7, "sage": 1.3, "fern": 1.2}     # and a little larger

def material():
    from halsey_kit import ink_material
    return ink_material()
def mesh(name, P):
    """A Part as a plain mesh object: per-face gray in the vertex color, no bones."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in P.v], [], P.f); me.update()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly, g in zip(me.polygons, P.g):
        for li in poly.loop_indices: col.data[li].color = (g, g, g, 1)
    me.materials.append(material()); return bpy.data.objects.new(name, me)

def build():
    c = bpy.data.collections.new("flora"); bpy.context.scene.collection.children.link(c); x = 0
    for n, f in TREES.items():
        for tag, P in ((f"{n}.0", f(0)), (f"{n}.1", f(1)), (f"{n}.far", f(0, True))): c.objects.link(mesh(tag, P))
    c.objects.link(mesh("windmill-rotor", windmill_rotor())); c.objects.link(mesh("falls-water", falls_water()))
    global BOLD
    for n, f in SMALL.items():
        BOLD = 1.0 if n in STIFF else 1.9; P = f(); BOLD = 1.0
        if n in GROWN: P.v = [v * GROWN[n] for v in P.v]
        c.objects.link(mesh(f"{n}.0", P))

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; opt = lambda k: a[a.index(k) + 1] if k in a else None
    if "--keep" not in a:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
        build()
    obs = list(bpy.data.collections["flora"].objects); tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("flora:", ", ".join(f"{o.name} {tri(o)}" for o in obs))
    for k, f in LANDMARKS.items(): print(f"  {k}: {sum(len(q) - 2 for q in f().f)}", end="")
    print()
    if opt("--save"): bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt("--save")), compress=True)
    if opt("--export"):
        from halsey_export import gltf_options
        bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in obs]
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(opt("--export")), **gltf_options()); print("exported", opt("--export"), round(os.path.getsize(opt("--export")) / 1e6, 2), "MB")
