"""The animals of the Survey: each with its own skeleton and clips, in the same gray as everything else.

    blender -b -P tools/blender/halsey_animals.py -- --save art/wander/animals.blend --export prototypes/sitting/wander/animals.glb

Crane, meadowlark, bison, coyote, jackrabbit, box turtle, pronghorn, bighorn ram, prairie dog, snow goose, burrowing owl. Real sizes, in meters, standing on the origin facing -Y.
Markings are tone, since the press prints in five inks: the pronghorn's white rump, the jackrabbit's black ear tips,
the coyote's dark tail tip, the meadowlark's black V. The sandhill crane's red crown is set pale, to catch the light.
Clip names are animal_clip ("crane_dance"). Refining by hand: as for the people, open the .blend, keep the names,
and run with --keep --export.
"""
import math, os, sys
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in dir() else bpy.path.abspath("//../../tools/blender")
sys.path.insert(0, HERE)
from halsey_loft import *
S, C, TAU = math.sin, math.cos, math.tau
up = lambda x: max(0, x)

def sides(bones): return bones + [(n[:-1] + "R", (-h[0], h[1], h[2]), (-t[0], t[1], t[2]), p[:-1] + "R" if p and p[-1] == "L" else p) for n, h, t, p in bones if n[-1] == "L"]
def flat(pts, w, g, thick=.004):
    """A thin panel: pts is rows of points (each row the same length); w and g by row."""
    P = Part(); idx = [[P.vert(p, w(i, j) if callable(w) else w) for j, p in enumerate(r)] for i, r in enumerate(pts)]
    for i in range(len(pts) - 1):
        for j in range(len(pts[0]) - 1): P.face((idx[i][j], idx[i][j + 1], idx[i + 1][j + 1], idx[i + 1][j]), g(i, j) if callable(g) else g)
    return P

# ---------- birds: one plan, two sizes ----------
def bird(name, body, neck, legs, wing, beak, tail, tones):
    """body: (y back, y front, z, half width, half height); neck: head point; legs: (x, hip z); wing: (span, chord)."""
    yb, yf, z, a, b = body; hx, hy, hz, hr = neck; lx, lz, lr = legs; span, chord = wing
    B = sides([("root", (0, 0, 0), (0, .1, 0), None), ("body", (0, yb * .4, z), (0, yf, z + b * .3), "root"), ("neck", (0, yf, z + b * .3), (0, lerp(yf, hy, .5), lerp(z, hz, .55)), "body"), ("neck2", (0, lerp(yf, hy, .5), lerp(z, hz, .55)), (0, hy, hz), "neck"), ("head", (0, hy, hz), (0, hy - beak, hz), "neck2"),
        ("tail", (0, yb, z), (0, yb + .15, z - .05), "body"),
        ("wingL", (a * .88, yf * .4, z + b * .1), (a + span * .42, yf * .4, z + b * .1), "body"), ("tipL", (a + span * .42, yf * .4, z + b * .1), (a + span, yf * .4 + .05, z + b * .1), "wingL"), ("legL", (lx, yb * .1, lz), (lx, yb * .1 + .01, lz * .52), "body"), ("shinL", (lx, yb * .1 + .01, lz * .52), (lx, yb * .1, .01), "legL")])
    bw = {"body": 1}; t = tones; P = Part()
    P.add(loft([ring((0, yb, z - b * .1), a * .25, b * .25, {"body": .6, "tail": .4}, t["back"]), ring((0, yb * .6, z), a * .8, b * .85, bw, t["back"]), ring((0, 0, z), a, b, bw, t["back"]), ring((0, yf * .7, z + b * .1), a * .72, b * .8, bw, t["back"]), ring((0, yf * 1.1, z + b * .5), a * .34, b * .42, {"body": .5, "neck": .5}, t["neck"])], 10, 3, front=(0, 0, -1), tone=lambda u, th: t["belly"] if abs(th) < 1.0 else (t.get("breast") if u > .72 and abs(th) < 1.6 and t.get("breast") else None)))
    P.add(loft([ring((0, yf * .9, z + b * .35), a * .40, b * .44, {"body": .5, "neck": .5}, t["neck"]), ring((0, lerp(yf, hy, .35), lerp(z + b * .4, hz, .3)), hr * .85, hr * .9, {"neck": 1}, t["neck"]), ring((0, lerp(yf, hy, .75), lerp(z + b * .4, hz, .72)), hr * .66, hr * .72, {"neck": .2, "neck2": .8}, t["neck"]), ring((0, hy, hz - hr * .3), hr * .72, hr * .8, {"neck2": .4, "head": .6}, t["neck"])], 8, 2))
    h = {"head": 1}; P.add(loft([ring((0, hy + hr * 1.0, hz), hr * .35, hr * .35, h, t["head"]), ring((0, hy + hr * .3, hz + hr * .1), hr * .86, hr * .82, h, t["head"]), ring((0, hy - hr * .7, hz), hr * .58, hr * .5, h, t["crown"]), ring((0, hy - hr * 1.1, hz - hr * .05), hr * .28, hr * .26, h, .25), ring((0, hy - beak, hz - hr * .18), hr * .06, hr * .06, h, .12)], 8, 2, front=(0, 0, -1), tone=lambda u, th: t["crown"] if .3 < u < .62 and abs(th) > 1.9 else (t["cheek"] if .1 < u < .5 and abs(th) < 1.2 else None)))
    for s in (1, -1): P.add(ball((s * hr * .66, hy - hr * .32, hz + hr * .16), hr * .17, h, .02, 5, 4))
    # tail: a fan, or for a crane the drooping bustle
    P.add(flat([[(x * a * w, yb * k, z - d) for x in (-1, -.4, .4, 1)] for k, w, d in ((.86, .45, -.02), (tail[0], tail[1], tail[2]), (tail[3], tail[4], tail[5]))], {"tail": 1}, lambda i, j: t["tail"]))
    # wing: arm and hand panels, folded against the body in the rest clips by rotation
    X = lambda u: a * .88 + span * u; rows = []
    for i in range(9):
        u = i / 8; ch = chord * (1 - .10 * u - .55 * max(0, u - .55) ** 1.4 * 2.0); lead = -chord * (.30 + .10 * S(u * math.pi)) + chord * .25 * max(0, u - .5); rows.append([(X(u), yf * .4 + lead + ch * v, z + b * .1 + b * .13 * S(v * math.pi)) for v in (0, .35, .72, 1.0 + (.10 if i % 2 and u > .5 else 0))])
    W = flat(rows, lambda i, j: {"wingL": 1 - min(1, max(0, (i / 8 - .34) / .16)), "tipL": min(1, max(0, (i / 8 - .34) / .16))}, lambda i, j: t["quill"] if j == 2 or i >= 6 else t["wing"]); P.add(W.both())
    L = Part(); L.add(loft([ring((lx, yb * .1, lz + b * .25), lr * 3.2, lr * 3.6, {"body": .5, "legL": .5}, t["belly"]), ring((lx, yb * .1, lz * .80), lr * 1.6, lr * 1.8, {"legL": 1}, t["belly"]), ring((lx, yb * .1 + .01, lz * .53), lr * 1.25, lr * 1.25, {"legL": .5, "shinL": .5}, .15), ring((lx, yb * .1, .015), lr * .8, lr * .8, {"shinL": 1}, .15)], 6, 1))
    for an in (-.5, 0, .5, math.pi): L.add(rod((lx, yb * .1, .012), (lx + S(an) * lz * .16, yb * .1 - C(an) * lz * .16, .006), lr * .6, {"shinL": 1}, .15, 4, lr * .2))
    P.add(L.both()); return B, P

CRANE = bird("crane", (.42, -.20, .74, .135, .15), (0, -.40, 1.16, .046), (.055, .66, .013), (.92, .40), .175, (1.05, .85, .10, 1.28, .55, .30), dict(back=.60, belly=.72, neck=.70, head=.62, crown=.98, cheek=.95, tail=.42, wing=.62, quill=.22))
LARK = bird("lark", (.075, -.055, .115, .038, .042), (0, -.075, .185, .023), (.015, .085, .0035), (.17, .085), .052, (1.3, .55, .012, 1.9, .5, .030), dict(back=.38, belly=1.0, breast=.10, neck=.92, head=.40, crown=.85, cheek=.98, tail=.75, wing=.42, quill=.26))
def folded(k=1.0):       # wings shut: swung back along the flanks, trailing edge uppermost, and drawn in to the size of the body
    return {"wingL": (74 * k, 0, 86 * k), "wingR": (74 * k, 0, -86 * k), "%wingL": 1 - .45 * k, "%wingR": 1 - .45 * k}
def b_idle(t): p = t * TAU; k = S(p); return {**folded(), "neck": (2 * k, 0, 6 * S(p * 2)), "neck2": (0, 0, 10 * S(p + .5)), "head": (3 * S(p * 2), 0, 22 * S(p) + 8 * S(p * 3)), "body": (1.2 * S(p * 2), 0, 0), "tail": (3 * S(p * 4), 0, 0)}
def b_peck(t):
    p = t * TAU; d = min(1, 3.2 * max(0, S(p) + .35)); d = d * d * (3 - 2 * d); q = d * up(S(p * 7)); return {**folded(), "body": (24 * d, 0, 0), "neck": (62 * d + 9 * q, 0, 8 * S(p * 2)), "neck2": (44 * d, 0, 0), "head": (-14 * d + 10 * q, 0, 14 * (1 - d) * S(p)), "tail": (-14 * d, 0, 0), "legL": (-24 * d, 0, 0), "legR": (-24 * d, 0, 0)}
def b_walk(t):
    p = t * TAU; o = {**folded(), "neck": (6 * S(2 * p), 0, 0), "neck2": (-6 * S(2 * p), 0, 0), "head": (0, 0, 0), "@body": (0, 0, -.010 + .012 * C(2 * p))}
    for s, ph in (("L", 0), ("R", math.pi)): o["leg" + s] = (-24 * C(p + ph) - 16 * up(S(p + ph + math.pi)), 0, 0); o["shin" + s] = (44 * up(S(p + ph + math.pi)), 0, 0)
    return o
def b_fly(t):
    p = t * TAU; f = S(p); return {"body": (10, 0, 0), "@body": (0, 0, -.05 * f), "neck": (62, 0, 0), "neck2": (12, 0, 0), "head": (-60, 0, 0), "wingL": (0, -34 * f - 4, 0), "wingR": (0, 34 * f + 4, 0), "tipL": (0, -26 * S(p - .9) + 2, 0), "tipR": (0, 26 * S(p - .9) - 2, 0), "legL": (78, 0, 0), "legR": (78, 0, 0), "shinL": (4, 0, 0), "shinR": (4, 0, 0), "tail": (8, 0, 0)}
def b_dance(t):         # bow, then leap with the wings thrown open, as cranes do on the Platte in March
    p = t * TAU; bow = up(S(p)) ** 1.4; hop = up(S(p + math.pi)) ** 1.2; f = S(p * 5) * hop; w = folded(1 - min(1, hop * 1.8 + bow * .35)); o = dict(w)
    o["wingL"] = (o["wingL"][0], o["wingL"][1] - 38 * hop - 24 * f, o["wingL"][2]); o["wingR"] = (o["wingR"][0], o["wingR"][1] + 38 * hop + 24 * f, o["wingR"][2]); o["tipL"] = (0, -18 * f, 0); o["tipR"] = (0, 18 * f, 0)
    return {**o, "@body": (0, 0, .42 * hop - .05 * bow), "body": (22 * bow - 24 * hop, 0, 0), "neck": (52 * bow - 12 * hop, 0, 0), "neck2": (34 * bow - 14 * hop, 0, 0), "head": (6 * bow - 34 * hop, 0, 0), "legL": (-18 * bow - 26 * hop, 0, 0), "legR": (-22 * bow + 18 * hop, 0, 0), "shinL": (52 * hop, 0, 0), "shinR": (24 * hop, 0, 0)}
def b_call(t): p = t * TAU; k = min(1, 4 * up(S(p))); q = k * S(p * 9); return {**folded(), "body": (-14 * k, 0, 0), "neck": (-10 * k, 0, 0), "neck2": (-8 * k, 0, 0), "head": (-28 * k + 5 * q, 0, 0), "tail": (6 * q, 0, 0)}

# ---------- four legs ----------
def beast(o):
    """o: spine keys [(y, z, half w, half h, tone, bones)], legs [(x, y, top z, knee z, r1, r2)], head etc. Returns bones, part."""
    H = o["h"]; y0, y1 = o["rear"][1], o["fore"][1]; zb = o["back"]; hx = o["head"]; nk = o["neck"]
    B = [("root", (0, 0, 0), (0, .2, 0), None), ("hips", (0, 0, zb), (0, y0, zb), "root"), ("chest", (0, 0, zb), (0, y1, zb), "root"), ("neck", (0, nk[0], nk[1]), (0, hx[0], hx[1]), "chest"), ("head", (0, hx[0], hx[1]), (0, hx[0] - o["muzzle"], hx[1] - o["drop"]), "neck"), ("tail", (0, o["tail"][0][0], o["tail"][0][1]), (0, o["tail"][-1][0], o["tail"][-1][1]), "hips"), ("earL", (o["ear"][0], hx[0] + o["ear"][1], hx[1] + o["ear"][2]), (o["ear"][0] * 1.4, hx[0] + o["ear"][1], hx[1] + o["ear"][2] + o["ear"][3]), "head")]
    P = Part()
    for nme, par, (x, y, zt, zk, r1, r2) in (("fore", "chest", o["fore"]), ("hind", "hips", o["rear"])):
        kn = o["knee"] * (1 if nme == "hind" else -.35); hock = zk * .5
        B += [(f"{nme}L", (x, y, zt), (x, y - kn, zk), par), (f"{nme}2L", (x, y - kn, zk), (x, y + kn * .5, .02), f"{nme}L")]
        a, b, r = {f"{nme}L": 1}, {f"{nme}2L": 1}, r2; fg = o["leg"]
        P.add(loft([ring((x * .8, y, zt + r1 * .5), r1 * .8, r1 * 1.35, {par: .7, f"{nme}L": .3}, o["tone"]), ring((x, y - kn * .3, lerp(zt, zk, .45)), r1 * .72, r1 * (1.15 if nme == "hind" else .9), a, o["tone"]), ring((x, y - kn, zk), r * 1.35, r * 1.5, {**a, f"{nme}L": .5, f"{nme}2L": .5}, fg), ring((x, y + kn * .35, hock), r, r * 1.1, b, fg), ring((x, y + kn * .45, .06 * H + .02), r * .95, r, b, fg), ring((x, y + kn * .3 - r * .5, .0), r * 1.35, r * 1.7, b, .12)], 7, 2).both())
    P.add(loft([ring((0, y, z), w, h, bn, g, hb, sq) for y, z, w, h, hb, g, bn, sq in o["trunk"]], 14, 3, front=(0, 0, -1), tone=o.get("coat")))
    P.add(loft([ring((0, nk[0] + o.get("nin", .08), nk[1] - o["nr"] * .25), o["nr"] * .9, o["nr"] * 1.35, {"chest": 1}, o["ntone"]), ring((0, lerp(nk[0], hx[0], .55), lerp(nk[1], hx[1], .5)), o["nr"] * .72, o["nr"] * 1.0, {"neck": 1}, o["ntone"]), ring((0, hx[0], hx[1]), o["hr"] * .9, o["hr"], {"neck": .4, "head": .6}, o["htone"])], 10, 2, front=(0, -.7, -.7), tone=o.get("throat")))
    h = {"head": 1}; m, d, r = o["muzzle"], o["drop"], o["hr"]
    P.add(loft([ring((0, hx[0] + r * .8, hx[1] + r * .15), r * .55, r * .55, h, o["htone"]), ring((0, hx[0], hx[1] + r * .1), r, r * 1.02, h, o["htone"]), ring((0, hx[0] - m * .45, hx[1] - d * .42), r * .74, r * .74, h, o["htone"]), ring((0, hx[0] - m * .85, hx[1] - d * .88), r * o["snout"], r * o["snout"], h, o["mtone"]), ring((0, hx[0] - m, hx[1] - d), r * o["snout"] * .6, r * o["snout"] * .6, h, .08)], 10, 2, front=(0, -.2, -1)))
    ex, ey, ez, el, ew = o["ear"]; E = loft([ring((ex, hx[0] + ey, hx[1] + ez - el * .08), ew * .7, ew * .45, {"head": .5, "earL": .5}, o["htone"]), ring((ex * 1.2, hx[0] + ey + el * .06, hx[1] + ez + el * .45), ew, ew * .34, {"earL": 1}, o["etone"]), ring((ex * 1.32, hx[0] + ey + el * .10, hx[1] + ez + el), ew * .18, ew * .14, {"earL": 1}, o.get("etip", o["etone"]))], 7, 2); P.add(E.both())
    for s in (1, -1): P.add(ball((s * r * .80, hx[0] - m * .28, hx[1] - d * .16 + r * .22), r * .15, h, .02, 5, 4))
    P.add(loft([ring((0, y, z), w, w, {"hips": .5, "tail": .5} if i == 0 else {"tail": 1}, g) for i, (y, z, w, g) in enumerate(o["tail"])], 7, 2, front=(0, .5, .8)))
    if "extra" in o: P.add(o["extra"])
    return sides(B), P

K = lambda y, z, w, h, hb, g, bn, sq=2.0: (y, z, w, h, hb, g, bn, sq)
HI, CX, MID = {"hips": 1}, {"chest": 1}, {"hips": .5, "chest": .5}
# bison: the mass is all in front. Shaggy cape and beard darker, hump high over the shoulders
_h = {"head": 1}; bx = Part()
for s in (1,): bx.add(loft([ring((.150, -1.33, 1.13), .045, .045, _h, .2), ring((.255, -1.33, 1.15), .036, .036, _h, .3), ring((.290, -1.35, 1.26), .010, .010, _h, .7)], 7, 3, front=(0, -1, 0)).both())
bx.add(loft([ring((0, -1.36, .80), .12, .13, _h, .12), ring((0, -1.34, .62), .08, .09, _h, .12), ring((0, -1.33, .46), .02, .02, _h, .12)], 8, 2)); bx.add(ball((0, -1.34, 1.16), .17, _h, .16, 9, 5, (1.05, .85, .62)))
BISON = beast(dict(h=1.0, back=1.05, trunk=[K(.98, 1.02, .10, .12, .10, .40, HI), K(.85, 1.02, .24, .28, .22, .40, HI), K(.45, 1.00, .30, .36, .30, .42, HI), K(.0, 1.00, .36, .42, .40, .42, MID), K(-.42, 1.05, .37, .50, .62, .24, CX), K(-.72, 1.02, .33, .48, .58, .20, CX), K(-.98, .98, .24, .36, .34, .18, CX)], coat=None, fore=(.20, -.55, .70, .40, .135, .062), rear=(.17, .68, .86, .46, .15, .052), knee=.07, tone=.30, leg=.22, neck=(-.92, 1.02), head=(-1.28, .98), nr=.27, nin=.1, ntone=.18, htone=.16, hr=.185, muzzle=.27, drop=.33, snout=.62, mtone=.24, ear=(.17, .06, .06, .10, .05), etone=.2, tail=[(.98, 1.08, .035, .3), (1.08, .86, .022, .3), (1.10, .62, .018, .25), (1.10, .48, .045, .12), (1.10, .40, .01, .12)], extra=bx))
COYOTE = beast(dict(h=.6, back=.56, trunk=[K(.36, .56, .04, .05, .05, .6, HI), K(.30, .55, .085, .10, .085, .55, HI), K(.10, .54, .085, .10, .095, .55, HI), K(-.08, .53, .10, .13, .105, .55, MID), K(-.26, .53, .105, .15, .11, .55, CX), K(-.38, .55, .07, .10, .09, .6, CX)], coat=lambda u, th: .95 if abs(th) < .9 else (.32 if abs(th) > 2.6 else None), fore=(.065, -.27, .42, .24, .050, .020), rear=(.065, .27, .46, .25, .060, .019), knee=.05, tone=.62, leg=.80, neck=(-.36, .58), head=(-.52, .74), nr=.085, nin=.06, ntone=.62, htone=.58, hr=.068, muzzle=.20, drop=.05, snout=.36, mtone=.85, ear=(.042, .03, .045, .115, .036), etone=.42, tail=[(.34, .57, .030, .5), (.46, .46, .048, .55), (.55, .32, .052, .5), (.60, .20, .030, .15), (.62, .14, .006, .1)], throat=lambda u, th: .95 if abs(th) < 1 else None))
HARE = beast(dict(h=.3, back=.24, trunk=[K(.17, .20, .03, .03, .04, .9, HI), K(.13, .20, .075, .10, .085, .55, HI), K(.03, .21, .078, .10, .085, .55, HI), K(-.08, .21, .062, .08, .06, .55, CX), K(-.15, .23, .042, .05, .05, .6, CX)], coat=lambda u, th: .98 if abs(th) < .9 else None, fore=(.032, -.10, .16, .09, .020, .010), rear=(.055, .10, .16, .09, .042, .014), knee=.035, tone=.58, leg=.72, neck=(-.14, .25), head=(-.20, .32), nr=.045, nin=.03, ntone=.6, htone=.56, hr=.040, muzzle=.075, drop=.03, snout=.55, mtone=.75, ear=(.018, .03, .03, .185, .022), etone=.72, etip=.02, tail=[(.17, .21, .018, .1), (.20, .215, .024, .95), (.225, .22, .008, .95)]))
px = loft([ring((.038, -.60, .985), .018, .026, _h, .08), ring((.052, -.61, 1.09), .012, .030, _h, .08), ring((.060, -.60, 1.18), .009, .013, _h, .1), ring((.040, -.565, 1.235), .003, .004, _h, .3)], 6, 2).add(loft([ring((.050, -.63, 1.08), .008, .010, _h, .08), ring((.056, -.675, 1.125), .003, .003, _h, .2)], 5, 1)).both()
PRONG = beast(dict(h=.8, back=.80, trunk=[K(.46, .82, .05, .07, .06, 1, HI), K(.38, .80, .125, .15, .12, 1.0, HI), K(.24, .79, .135, .16, .125, .60, HI), K(.0, .77, .14, .17, .13, .60, MID), K(-.24, .77, .125, .19, .13, .60, CX), K(-.40, .82, .07, .13, .10, .62, CX)], coat=lambda u, th: 1.0 if u < .18 or abs(th) < 1.25 else None, fore=(.070, -.26, .62, .36, .060, .019), rear=(.080, .30, .68, .40, .085, .020), knee=.07, tone=.62, leg=.85, neck=(-.38, .86), head=(-.58, 1.11), nr=.10, nin=.05, ntone=.60, htone=.56, hr=.070, muzzle=.20, drop=.11, snout=.48, mtone=.2, ear=(.060, .035, .02, .13, .030), etone=.62, tail=[(.45, .86, .030, .9), (.50, .82, .028, 1), (.53, .77, .006, 1)], extra=px, throat=lambda u, th: (1.0 if int(u * 5) % 2 == 0 else .4) if abs(th) < .9 else None))
def horn():                        # a ram's: back, down and around past the jaw
    q = []
    for i in range(9):
        t = i / 8; a = 1.9 + t * 4.9; rr = .175 * (1 - .10 * t); w = .056 * (1 - t) ** .7 + .008; q.append(ring((.060 + .085 * t ** .7 + .03 * t, -.665 + .060 - C(a) * rr * .95 - .05, 1.105 + S(a) * rr * .95 - .02), w * .8, w, {"head": 1}, .55 if i % 2 else .72))
    return loft(q, 8, 2, front=(0, 0, 1)).both()
SHEEP = beast(dict(h=.95, back=.84, trunk=[K(.52, .86, .06, .08, .07, 1, HI), K(.44, .84, .155, .18, .15, 1.0, HI), K(.28, .82, .175, .20, .16, .42, HI), K(.0, .79, .19, .22, .19, .42, MID), K(-.28, .80, .185, .25, .19, .40, CX), K(-.48, .86, .12, .19, .15, .38, CX)], coat=lambda u, th: 1.0 if u < .16 else (.80 if abs(th) < .6 else None), fore=(.092, -.30, .62, .34, .078, .027), rear=(.098, .34, .70, .40, .110, .028), knee=.07, tone=.42, leg=.34, neck=(-.46, .92), head=(-.665, 1.10), nr=.135, nin=.06, ntone=.38, htone=.40, hr=.082, muzzle=.21, drop=.12, snout=.56, mtone=.95, ear=(.066, .03, .0, .085, .022), etone=.5, tail=[(.52, .90, .030, .3), (.56, .85, .024, .2), (.58, .79, .006, .2)], extra=horn()))
DOG = beast(dict(h=.24, back=.105, trunk=[K(.13, .085, .025, .025, .03, .7, HI), K(.10, .088, .055, .055, .055, .66, HI), K(.02, .090, .060, .060, .060, .66, HI), K(-.06, .095, .048, .050, .045, .66, CX), K(-.11, .105, .030, .036, .034, .68, CX)], coat=lambda u, th: .95 if abs(th) < 1.0 else None, fore=(.032, -.075, .075, .040, .015, .009), rear=(.042, .075, .075, .040, .026, .012), knee=.014, tone=.66, leg=.74, neck=(-.105, .115), head=(-.150, .140), nr=.038, nin=.02, ntone=.68, htone=.64, hr=.034, muzzle=.048, drop=.014, snout=.55, mtone=.8, ear=(.024, .018, .014, .016, .010), etone=.5, tail=[(.13, .09, .014, .6), (.18, .085, .014, .5), (.215, .082, .006, .04)]))
GOOSE = bird("goose", (.26, -.16, .30, .105, .110), (0, -.24, .60, .040), (.050, .22, .012), (.70, .30), .075, (1.15, .75, .02, 1.40, .60, .04), dict(back=.98, belly=.90, neck=.99, head=.99, crown=.99, cheek=.99, tail=.96, wing=.96, quill=.05))
def owl():
    """A burrowing owl: long bare legs, a flat round head, a pale brow, standing up straight at the door."""
    B, P = bird("owl", (.075, -.040, .150, .050, .060), (0, -.030, .235, .044), (.022, .100, .0065), (.24, .125), .050, (1.2, .45, .03, 1.7, .40, .06), dict(back=.42, belly=.84, breast=.55, neck=.5, head=.42, crown=.40, cheek=.92, tail=.36, wing=.44, quill=.30))
    for s in (1, -1): P.add(ball((s * .019, -.073, .243), .0135, {"head": 1}, .97, 7, 5)); P.add(ball((s * .019, -.085, .243), .0070, {"head": 1}, .02, 6, 4))
    return B, P
def o_idle(t): p = t * TAU; k = up(S(p * 2)) ** 6; return {**folded(), "body": (-34, 0, 0), "neck": (22, 0, 0), "head": (10 + 12 * k, 0, 46 * S(p) + 20 * S(p * 2)), "tail": (6, 0, 0), "legL": (34, 0, 0), "legR": (34, 0, 0), "@body": (0, 0, .006 - .030 * k)}
def d_stand(t):         # upright at the door, paws on the belly, looking all round
    p = t * TAU; return {"root": (-66, 0, 0), "@root": (0, -.030, .115), "hindL": (62, 0, 4), "hindR": (62, 0, -4), "foreL": (34, 0, 14), "foreR": (34, 0, -14), "fore2L": (-34, 0, 0), "fore2R": (-34, 0, 0), "neck": (20, 0, 0), "head": (42, 30 * S(p) + 14 * S(p * 2), 0), "tail": (50 + 10 * up(S(p * 6)), 0, 0)}
def d_yip(t):           # the jump-yip: thrown straight up, head back
    p = t * TAU; k = up(S(p)) ** .8; o = d_stand(0); o.update({"root": (-66 - 24 * k, 0, 0), "@root": (0, -.030, .115 + .085 * k), "head": (42 - 62 * k, 0, 0), "foreL": (34 - 110 * k, 0, 20), "foreR": (34 - 110 * k, 0, -20), "fore2L": (-34 + 30 * k, 0, 0), "fore2R": (-34 + 30 * k, 0, 0)}); return o
def q_idle(t): p = t * TAU; return {"chest": (0, .6 * S(p), 0), "neck": (3 * S(p), 0, 9 * S(p)), "head": (2 * S(p * 2), 0, 8 * S(p + .6)), "earL": (0, 10 * up(S(p * 5)) ** 4, 0), "earR": (0, -10 * up(S(p * 3 + 1)) ** 4, 0), "tail": (4 * S(p * 2), 0, 16 * S(p * 3))}
def q_graze(down, dip=2):
    def f(t): p = t * TAU; k = S(p * 6); return {"chest": (dip, 0, 0), "foreL": (-dip, 0, 0), "foreR": (-dip, 0, 0), "neck": (down + 2 * k, 0, 12 * S(p)), "head": (-down * .25 + 5 * k, 0, 6 * S(p * 2)), "tail": (2, 0, 18 * S(p * 4)), "earL": (0, 8 * up(S(p * 4)) ** 3, 0), "earR": (0, -8 * up(S(p * 5)) ** 3, 0)}
    return f
def q_walk(sw, lift, bob):
    def f(t):
        p = t * TAU; o = {"@root": (0, 0, bob * C(2 * p)), "neck": (4 * S(2 * p), 0, 0), "head": (-3 * S(2 * p), 0, 0), "tail": (0, 0, 9 * S(p)), "hips": (0, 2 * S(p), 0), "chest": (0, -2 * S(p), 0)}
        for n, ph in (("hindL", 0), ("foreL", .25), ("hindR", .5), ("foreR", .75)):
            a = p + ph * TAU; fl = up(S(a + math.pi)); s = n[-1]; o[n] = (-sw * C(a), 0, 0); o[n[:-1] + "2" + s] = ((1 if n[0] == "h" else .9) * lift * fl, 0, 0)
        return o
    return f
def q_run(sw, lift, bob, flex):       # gather and stretch
    def f(t):
        p = t * TAU; o = {"@root": (0, 0, bob * up(S(p)) + bob * .4 * up(S(p + math.pi))), "hips": (flex * S(p + .6), 0, 0), "chest": (-flex * .8 * S(p + .6), 0, 0), "neck": (10 * S(p) + 8, 0, 0), "head": (-9 * S(p) - 6, 0, 0), "tail": (-34 + 8 * S(p), 0, 0)}
        for n, ph in (("hindL", 0), ("hindR", .08), ("foreL", .5), ("foreR", .60)): a = p + ph * TAU; o[n] = (-sw * C(a), 0, 0); o[n[:-1] + "2" + n[-1]] = (lift * up(S(a + math.pi)), 0, 0)
        return o
    return f
def h_sit(t): p = t * TAU; return {"hips": (0, 0, 0), "neck": (-8 + 2 * S(p), 0, 8 * S(p)), "head": (3 * S(p * 6), 0, 12 * S(p)), "earL": (5 * S(p), 5 + 14 * up(S(p * 2)) ** 3, 12 * S(p)), "earR": (-5 * S(p), -5 - 14 * up(S(p * 3 + 1)) ** 3, 12 * S(p)), "hindL": (-34, 0, 0), "hindR": (-34, 0, 0), "hind2L": (50, 0, 0), "hind2R": (50, 0, 0), "@root": (0, 0, -.012)}
def h_hop(t):
    p = t * TAU; h = up(S(p)); return {"@root": (0, 0, .16 * h), "hips": (14 * S(p + 2.2), 0, 0), "chest": (-16 * C(p), 0, 0), "neck": (8 * C(p), 0, 0), "head": (6 * C(p), 0, 0), "earL": (26 * h, 4, 0), "earR": (26 * h, -4, 0), "hindL": (58 * C(p + .4), 0, 0), "hindR": (54 * C(p + .4), 0, 0), "hind2L": (40 * up(S(p + math.pi)) + 10, 0, 0), "hind2R": (40 * up(S(p + math.pi)) + 10, 0, 0), "foreL": (-46 * C(p - .3), 0, 0), "foreR": (-40 * C(p - .3), 0, 0), "fore2L": (30 * h, 0, 0), "fore2R": (30 * h, 0, 0)}
def c_howl(t): p = t * TAU; k = min(1, 3.5 * up(S(p / 2))); return {"hips": (0, 0, 0), "chest": (-8 * k, 0, 0), "neck": (-26 * k, 0, 3 * S(p * 3)), "head": (-44 * k, 0, 0), "earL": (24 * k, 0, 0), "earR": (24 * k, 0, 0), "tail": (6, 0, 6 * S(p * 2))}

def turtle():
    B = sides([("root", (0, 0, 0), (0, .05, 0), None), ("shell", (0, 0, .045), (0, -.05, .045), "root"), ("head", (0, -.065, .035), (0, -.115, .045), "shell"), ("foreL", (.040, -.045, .028), (.075, -.065, .004), "shell"), ("hindL", (.040, .045, .028), (.070, .065, .004), "shell")])
    s = {"shell": 1}; P = Part(); seg, rows = 16, 6; g = []
    for i in range(rows + 1):
        f = i / rows * math.pi / 2; r = C(f); g.append([P.vert((S(k / seg * TAU) * .062 * max(.02, r), -C(k / seg * TAU) * .078 * max(.02, r), .026 + .058 * S(f)), s) for k in range(seg)])
    for i in range(rows):
        for k in range(seg): P.face((g[i][k], g[i][(k + 1) % seg], g[i + 1][(k + 1) % seg], g[i + 1][k]), .95 if (k * 3 + i * 5) % 7 in (0, 3) else (.16 if i else .5))          # the ornate rays
    P.add(loft([ring((0, 0, .016), .052, .066, s, .8), ring((0, 0, .028), .063, .079, s, .5)], 16, 1)); h = {"head": 1}; P.add(loft([ring((0, -.055, .034), .013, .012, {"shell": .5, "head": .5}, .6), ring((0, -.085, .042), .013, .013, h, .8), ring((0, -.108, .046), .015, .013, h, .7), ring((0, -.126, .042), .006, .006, h, .5)], 8, 2, front=(0, 0, -1)))
    for n, y0, y1 in (("foreL", -.045, -.068), ("hindL", .045, .066)): P.add(loft([ring((.036, y0, .028), .014, .014, s, .4), ring((.062, lerp(y0, y1, .7), .016), .012, .012, {n: 1}, .55), ring((.074, y1, .004), .013, .010, {n: 1}, .4)], 6, 2, front=(0, 0, 1)).both())
    return B, P
def t_walk(t):
    p = t * TAU; o = {"shell": (0, 2.5 * S(p), 2 * S(p)), "@shell": (0, 0, .002 * S(2 * p)), "head": (3 * S(2 * p), 0, 5 * S(p))}
    for n, ph in (("foreL", 0), ("hindR", .1), ("foreR", .5), ("hindL", .6)): a = p + ph * TAU; k = 1 if n[-1] == "L" else -1; o[n] = (0, -14 * up(S(a)) * k, -26 * C(a) * k)
    return o
def t_idle(t): p = t * TAU; return {"head": (-8 + 6 * S(p), 0, 26 * S(p)), "@head": (0, .012 * (1 + S(p * 2)), 0)}

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = 24
    B = [("idle", 96, b_idle, 4), ("peck", 90, b_peck, 2), ("walk", 30, b_walk, 2), ("fly", 22, b_fly, 1), ("call", 60, b_call, 2)]
    KIT = {"crane": (CRANE, B + [("dance", 54, b_dance, 2)]), "lark": (LARK, [("idle", 60, b_idle, 3), ("peck", 60, b_peck, 2), ("fly", 8, b_fly, 1), ("call", 60, b_call, 2)]),
           "bison": (BISON, [("idle", 120, q_idle, 5), ("graze", 144, q_graze(26), 4), ("walk", 44, q_walk(20, 34, .014), 2), ("run", 18, q_run(38, 60, .10, 7), 1)]),
           "coyote": (COYOTE, [("idle", 96, q_idle, 4), ("walk", 24, q_walk(27, 46, .010), 2), ("run", 13, q_run(50, 70, .07, 14), 1), ("howl", 96, c_howl, 3)]),
           "hare": (HARE, [("idle", 96, h_sit, 3), ("run", 11, h_hop, 1)]), "pronghorn": (PRONG, [("idle", 120, q_idle, 5), ("graze", 120, q_graze(112, 11), 4), ("walk", 32, q_walk(24, 44, .012), 2), ("run", 13, q_run(52, 76, .10, 9), 1)]),
           "sheep": (SHEEP, [("idle", 120, q_idle, 5), ("graze", 132, q_graze(96, 9), 4), ("walk", 38, q_walk(21, 38, .012), 2), ("run", 15, q_run(46, 70, .12, 9), 1)]),
           "dog": (DOG, [("idle", 96, d_stand, 3), ("graze", 80, q_graze(38, 3), 3), ("yip", 34, d_yip, 2), ("run", 10, q_run(48, 60, .03, 12), 1)]),
           "goose": (GOOSE, [("idle", 84, b_idle, 4), ("peck", 84, b_peck, 2), ("walk", 24, b_walk, 2), ("fly", 13, b_fly, 1), ("call", 60, b_call, 2)]),
           "owl": (owl(), [("idle", 110, o_idle, 3), ("fly", 12, b_fly, 1)]),
           "turtle": (turtle(), [("idle", 120, t_idle, 5), ("walk", 48, t_walk, 3)])}
    for n, ((bones, P), clips) in KIT.items():
        c = collection("animals"); arm = armature(n + "_rig", [(n + "_" + b, h, t, p and n + "_" + p) for b, h, t, p in bones], c); P.w = [{n + "_" + b: x for b, x in w.items()} for w in P.w]; to_object(n, P, arm, c)
        for cn, fr, fn, st in clips:
            def named(t, fn=fn, n=n): return {("@" + n + "_" + b[1:]) if b[0] == "@" else n + "_" + b: v for b, v in fn(t).items()}
            clip(arm, f"{n}_{cn}", fr, named, st)
        print(f"{n}: {sum(len(f) - 2 for f in P.f):,} triangles, {len(clips)} clips")

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--keep" not in a: build()
    if "--save" in a: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[a.index("--save") + 1]), compress=True)
    if "--export" in a: export(os.path.abspath(a[a.index("--export") + 1]), [collection("animals")])
