# Der Figuren-Baukasten: Körper, Köpfe, Frisuren, Bärte, Kopfbedeckungen, Outfits und Waffen.
# Aufruf: python3 tools/figuren/modelle.py [m|f|w] [gruppe ...]   Farben mit @ sind später im Spiel einstellbar.
import sys
from figuren import *
GOLD, STEEL, DSTEEL, LEATHER, DARK = '#d9a441', '#b9c0cc', '#5b6270', '#4a2f22', '#24222c'

def hairline(q, t0=.128): return t0 - q[:, 1] + np.clip(q[:, 0], 0, .1) * .82 - np.clip(-q[:, 0], 0, .1) * .85  # < 0: Haar
def weapon(s, f, col, h, rough, metal, tris, glow=0): s.add(s.r.on('wp', f), col, h, rough, metal, glow, tris, ['wp'], cover=False, var=.03)

M = dict(sh=.208, hip=.092, chest=1.07, waist=.95, arm=1.14, leg=1.08, neck=1.12, hips=1, fem=False, head=dict(jaw=1.04, brow=1.15, nose=1.05))
F = dict(sh=.17, hip=.088, chest=.9, waist=.84, arm=.9, leg=1.03, neck=.86, hips=1.03, fem=True, head=dict(jaw=.86, brow=.66, nose=.74))

def faces(s, name, B):
    fem = B['fem']
    for i, sm in enumerate((0, .55, 1)):
        k = Figure(name, {**B, 'head': {**B['head'], 'smile': sm}}); k.cur = f'kopf{i}'; k.face('@skin', '@hair*.8', '#b05a55' if fem else '#9a5a4a', '@eye'); s.parts += k.parts
def body(s):
    s.cur = 'hals'; s.skin('@skin', ['neck'], tris=700); s.cur = 'arme'; s.skin('@skin', ['upper', 'fore'], tris=6800); s.cur = 'torso'; s.skin('@skin', ['torso'], tris=7000); s.cur = 'haende'; s.hands('@skin')

def hairs(s):
    L, H = s.local, s.headf; yes = lambda p: np.full(len(p), -1.); hd = lambda *f, k=.02: s.r.on('hd', union(list(f), k)); col = '@hair'
    def base(group, t, amp, freq, t0=.128, tris=1700): s.cur = group; s.add(s.cloth(H, t, L('hd', lambda q: smax(hairline(q, t0), -9 + 0 * q[:, 0], .01)), amp, freq, 3, .004), col, .0036, .85, tris=tris, bones=['hd'])
    # Strähnen: dicke, spitz zulaufende Büschel, die der Kopfform folgen. th = Winkel vom Wirbel nach unten, ph = Richtung (0 = Stirn, 90 = rechts)
    def at(th, ph, o): a, b = np.radians(th), np.radians(ph); return np.array([-.014, .150, 0]) + np.array([.102, .099, .084]) * (1 + o) * np.array([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)])
    def lock(th0, th1, ph0, ph1, r, o=.05, lift=.1, n=5, tip=.0015, bend=0):
        P = [at(th0 + (th1 - th0) * t, ph0 + (ph1 - ph0) * t ** 1.4 + bend * np.sin(t * np.pi), o + lift * t ** 2) for t in np.linspace(0, 1, n + 1)]; R_ = [r * (.62 + .38 * np.sin(min(1, t * 2.2) * np.pi / 2)) * (1 - t ** 2.4) + tip for t in np.linspace(0, 1, n + 1)]
        return union([cone(P[k], P[k + 1], R_[k], R_[k + 1]) for k in range(n)], .003)
    def spike(th, ph, L_, r, up=0, back=.25, bend=.3):  # freistehende Zacke
        c = at(th, ph, -.06); d = at(th, ph, 1) - at(th, ph, 0); d /= np.linalg.norm(d); d = d * (1 - .45 * back) + np.array([-back * 1.25, up + .25 * back, 0]); d /= np.linalg.norm(d); m = c + d * L_ * .5; e = c + d * L_ + np.array([-back * .8, bend * .5, 0]) * L_ * bend
        return union([cone(c, m, r, r * .72), cone(m, e, r * .72, .0012)], .004)
    gloss = lambda p, c: c * (.72 + .55 * np.clip((s.r.loc('hd', p)[:, 1] - .10) / .14, 0, 1))[:, None]
    def tufts(group, T, tris, k=.0035): s.cur = group; s.add(hd(*T, k=k), col, .0036, .5, tris=tris, bones=['hd'], cover=False, tint=gloss)
    # Fade: kurze Seiten, oben gewellte Büschel nach vorn und zur Seite
    base('fade', .0045, .0012, 260); rs = np.random.RandomState(4); T = [ell((-.02, .216, 0), (.084, .028, .062)), ell((-.075, .185, 0), (.04, .045, .055))]
    for k in range(34):
        x, z = rs.uniform(-.09, .062), rs.uniform(-.056, .056); c = np.array([x, .232 - z * z * 7 - max(0, -x - .03) * .5, z]); d = np.array([.6 + rs.uniform(-.2, .3), .34 + rs.uniform(0, .3), z * 7 + rs.uniform(-.4, .4)]); d /= np.linalg.norm(d); L_ = rs.uniform(.034, .058); m = c + d * L_ * .55; T.append(union([cone(c - d * .01, m, .0135, .011), cone(m, m + d * L_ * .5 + np.array([.012, -.012, 0]), .011, .0012)], .003))
    tufts('fade_oben', T, 5200)
    # Wild: zerzaust, viele Strähnen in Schichten, Fransen in die Stirn
    base('wild', .009, .0025, 200); rs = np.random.RandomState(9); T = []
    for th, n, L_, r in ((6, 3, .085, .021), (24, 8, .09, .021), (44, 11, .092, .02), (64, 11, .088, .019), (84, 9, .08, .018), (102, 7, .072, .016)):
        for k in range(n):
            ph = (k + rs.uniform(-.25, .25)) / n * 360 + th * 2
            if th > 40 and abs((ph + 180) % 360 - 180) < 52 + (th - 40) * .6: continue
            T.append(spike(th + rs.uniform(-5, 5), ph, L_ * rs.uniform(.75, 1.25), r, .15 - th * .004, .55, .55))
    for ph0, ph1, th1, r in ((-56, -66, 98, .0145), (-42, -54, 88, .0155), (-28, -42, 80, .016), (-13, -26, 75, .0165), (2, -12, 78, .0165), (17, 6, 73, .0165), (31, 26, 82, .016), (45, 44, 87, .0155), (58, 62, 98, .0145)): T.append(lock(12, th1, ph0, ph1, r, .07, .13))
    tufts('wild_oben', T, 8200)
    # Zöpfe
    s.cur = 'zopf'
    def braid(p): q = s.r.loc('hd', p); return .0042 * np.cos(q[:, 2] * 235) - .0016 * np.abs(np.sin(q[:, 0] * 120 + q[:, 1] * 60))
    cap = lambda p: smax(H(p) - .0085 - braid(p), s.local('hd', lambda q: hairline(q, .132))(p), .004); cap.b = (H.b[0] - .02, H.b[1] + .02); s.add(cap, '@hair', .0034, .7, tris=4200, bones=['hd'])
    s.cur = 'zopf_hinten'; s.add(s.r.on('hd', torus((-.09, .165, 0), .022, .009, 0)), GOLD, .003, .3, .95, tris=350, bones=['hd'], cover=False); T = []
    for j, (z, x) in enumerate(((-.022, 0), (0, -.012), (.022, 0))): T += [ell((x - .012 - i * .004, -.005 - i * .036, z * (1 + i * .1) + .005 * np.sin(i * 2 + j)), (.0155 - i * .0004, .024, .0155 - i * .0004)) for i in range(10)]
    s.add(s.r.on('tail', union(T, .004)), '@hair', .0045, .7, tris=2600, bones=['tail'], cover=False); s.add(s.r.on('tail', union([torus((x - .053, -.355, z * 2), .0125, .005) for z, x in ((-.022, 0), (0, -.012), (.022, 0))], .001)), GOLD, .003, .3, .95, tris=500, bones=['tail'], cover=False)
    # Pferdeschwanz und Dutt: nach hinten gekämmt, Pony und zwei lange Strähnen vorn
    strands = lambda p, a=.0030: a * np.sin(np.arctan2(s.r.loc('hd', p)[:, 2], s.r.loc('hd', p)[:, 1] - .12) * 26)
    sleek = lambda p: smax(H(p) - .0105 - strands(p), L('hd', lambda q: hairline(q, .13))(p), .004); sleek.b = (H.b[0] - .02, H.b[1] + .02)
    pony = [lock(8, th1, ph0, ph1, r, .08, .10) for ph0, ph1, th1, r in ((64, 70, 108, .0125), (52, 60, 98, .0135), (40, 50, 90, .0145), (28, 40, 84, .015), (17, 28, 79, .015), (8, 14, 74, .0145), (-2, -16, 76, .0145), (-13, -32, 83, .015), (-26, -45, 91, .0145), (-40, -56, 99, .0135), (-54, -68, 108, .0125))]
    side = [union([lock(40, 112, q * 66, q * 72, .017, .10, .05), cone(at(108, q * 72, .13), at(150, q * 62, .30), .0115, .0012)], .006) for q in (-1, 1)]
    s.cur = 'pferd'; s.add(sleek, col, .0036, .45, tris=2600, bones=['hd'], tint=gloss); tufts('pferd_oben', pony + side, 6500)
    s.cur = 'pferd_hinten'; s.add(s.r.on('hd', torus((-.1, .185, 0), .022, .010, 0)), GOLD, .003, .3, .95, tris=350, bones=['hd'], cover=False); T = [ell((-.03, .0, 0), (.044, .045, .038))]
    for z, x, L_ in ((0, 0, .44), (-.026, .006, .36), (.026, .006, .38), (0, -.032, .36), (-.016, .03, .32), (.016, .03, .29), (-.016, -.02, .41), (.018, -.02, .4), (-.03, -.012, .3), (.03, -.012, .33)): T.append(union([cone((-.035, .0, z * .6), (-.062 + x, -.10, z * 1.3), .018, .02), cone((-.062 + x, -.10, z * 1.3), (-.058 + x, -L_ * .62, z * 1.7), .02, .016), cone((-.058 + x, -L_ * .62, z * 1.7), (-.02 + x * 1.5, -L_, z * 1.2), .016, .0012)], .008))
    s.add(s.r.on('tail', union(T, .004)), col, .004, .5, tris=4600, bones=['tail'], cover=False)
    s.cur = 'dutt'; s.add(sleek, col, .0036, .45, tris=2600, bones=['hd'], tint=gloss); bun = lambda p: ell((-.066, .258, 0), (.052, .046, .052))(p) - .0045 * np.sin(np.arctan2(p[:, 2], p[:, 0] + .066) * 5 + p[:, 1] * 120); bun.b = (np.array([-.13, .2, -.07]), np.array([0, .315, .07])); tufts('dutt_oben', pony + side, 6500)
    s.add(s.r.on('hd', bun), col, .0042, .5, tris=1200, bones=['hd'], cover=False); s.add(s.r.on('hd', torus((-.055, .226, 0), .034, .008)), GOLD, .003, .3, .95, tris=350, bones=['hd'], cover=False)
    # Lang und offen: Kappe, lange Strähnen über Schultern und Rücken, Pony
    s.cur = 'lang'; s.add(sleek, col, .0036, .45, tris=2600, bones=['hd'], tint=gloss); T = [ell((-.035, .14, 0), (.09, .1, .09))]
    rs = np.random.RandomState(2)
    for ph, L_, r in [(q * a_, .2 + (a_ - 74) * .0014 + rs.uniform(-.025, .03), .0165 + (a_ - 74) * .00004) for a_ in (74, 84, 95, 106, 118, 130, 143, 156, 169) for q in (-1, 1)] + [(180, .34, .019)]:
        a, m = at(38, ph, .06), at(98, ph, .13); b = m + np.array([-.012, -L_ * .5, np.sign(np.sin(np.radians(ph))) * .008]); e = b + np.array([.012, -L_ * .5, 0]); T.append(union([cone(a, m, r * .8, r), cone(m, b, r, r * .85), cone(b, e, r * .85, .0015)], .01))
    s.add(hd(*T, k=.004), col, .0044, .5, tris=8000, bones=['hd'], tint=gloss); tufts('lang_oben', pony, 5600)
    # Locken: viele kleine Kugeln
    s.cur = 'locken'; rs = np.random.RandomState(5); P = []
    while len(P) < 150:
        d = rs.normal(size=3); d /= np.linalg.norm(d); c = np.array([-.018, .155, 0]) + d * np.array([.112, .098, .098])
        if hairline(c[None], .15)[0] < 0 and (c[1] > .1 or c[0] < -.02): P.append(ell(c, (rs.uniform(.021, .029),) * 3))
    s.add(hd(ell((-.02, .16, 0), (.108, .096, .092)), *P, k=.006), col, .0052, .9, tris=5200, bones=['hd'])

def beards(s):
    L, H = s.local, s.headf; s.cur = 'bart_kurz'
    s.add(s.cloth(H, .005, L('hd', lambda q: np.maximum.reduce([q[:, 1] - .078 + np.clip(.035 - q[:, 0], 0, .05) * -1.4, -.02 - q[:, 0], -(np.hypot((q[:, 1] - .058) * 1.35, q[:, 2]) - .0245) - 9 * (q[:, 0] < .06)])), .0012, 300, 2, .003), '@hair', .0032, .95, tris=1700, bones=['hd'])
    s.cur = 'bart_voll'; rs = np.random.RandomState(3); T = [s.r.on('hd', f) for f in (ell((.05, .034, 0), (.056, .036, .056)), cone((.002, .088, -.079), (.04, .03, -.058), .009, .019), cone((.002, .088, .079), (.04, .03, .058), .009, .019), cone((.1, .0735, -.003), (.088, .056, -.034), .0055, .0085), cone((.1, .0735, .003), (.088, .056, .034), .0055, .0085))]
    for row, (y0_, n, L_, r_) in enumerate(((.07, 11, .034, .0105), (.05, 13, .046, .0115), (.03, 13, .06, .012), (.012, 9, .07, .012))):
        for k in range(n):
            u = (k + .5) / n * 2 - 1 + rs.uniform(-.05, .05); a_ = u * (1.75 - row * .14)
            if row < 2 and abs(a_) < .42: continue
            c = np.array([.022 + np.cos(a_) * (.066 - row * .006), y0_, np.sin(a_) * (.070 - row * .006)]); e = c + np.array([np.cos(a_) * .012 - .006 * row, -L_ * rs.uniform(.8, 1.15) * (.55 + .45 * np.cos(a_ * .8)), -np.sin(a_) * .02]); m = (c + e) / 2 + np.array([np.cos(a_), 0, np.sin(a_)]) * .005; T.append(s.r.on('hd', union([cone(c, m, r_ * .8, r_), cone(m, e, r_, .0012)], .003)))
    T += [s.r.on('hd', union([cone((.1035, .0755, z), (.098, .066, z * 2.1), .0052, .0058), cone((.098, .066, z * 2.1), (.09, .05, z * 2.9), .0058, .001)], .002)) for z in (-.0145, -.010, -.005, .005, .010, .0145)]
    bd = union(T, .0045); mouth = s.r.on('hd', ell((.112, .0575, 0), (.03, .0075, .021))); f = lambda p: smax(bd(p) - .0016 * noise(p * np.array([1, .3, 1]), 420, 4), -mouth(p), .004); f.b = bd.b; s.add(f, '@hair', .0032, .75, tris=8200, bones=['hd'], tint=lambda p, c: c * (.8 + .5 * np.clip((.07 - s.r.loc('hd', p)[:, 1]) / .1, 0, 1))[:, None])
    s.cur = 'schnurrbart'; s.add(s.r.on('hd', union([cone((.1055, .0735, q * .003), (.096, .0665, q * .023), .0058, .0052) for q in (-1, 1)] + [cone((.096, .0665, q * .023), (.086, .058, q * .034), .0052, .0010) for q in (-1, 1)], .003)), '@hair', .0022, .9, tris=500, bones=['hd'], cover=False)

def hats(s):
    L, H = s.local, s.headf; hd = lambda f: s.r.on('hd', f); s.cur = 'hijab'
    # Hijab: liegt eng am Kopf, fällt weich über Hals und Schultern
    hj = union(s.on('hd', ell((-.02, .148, 0), (.112, .108, .094)), ell((-.02, .07, 0), (.09, .1, .084)), ell((-.075, .1, 0), (.06, .075, .065)), cone((.02, .012, 0), (-.01, -.06, 0), .072, .092)) + s.on('ch', ell((.004, .262, 0), (.12, .072, .142)), ell((.03, .2, 0), (.106, .1, .118)), ell((-.045, .2, 0), (.095, .1, .125))), .035)
    hole = s.r.on('hd', ell((.112, .1, 0), (.088, .085, .068)))
    def fold(p): q = s.r.loc('hd', p); a = np.arctan2(q[:, 2], q[:, 0] + .02); lo = np.clip((.06 - q[:, 1]) / .08, 0, 1); return .0055 * np.sin(q[:, 1] * 120 + np.abs(a) * 5 + 1.5 * np.sin(a * 2)) * lo + .0028 * np.sin((q[:, 0] * 75 + q[:, 1] * 95)) * (1 - lo)
    f = lambda p: smax(hj(p) - fold(p), -hole(p), .012); f.b = hj.b; s.add(f, '@second', .005, .85, tris=4600, bones=['hd', 'ch'])
    rim = lambda p: np.maximum(np.abs(hole(p) - .004) - .0045, hj(p) - fold(p) - .0045); rim.b = (hole.b[0] - .02, hole.b[1] + .02); s.add(rim, GOLD, .0036, .4, .8, tris=1100, bones=['hd'], cover=False); s.add(s.r.on('hd', ell((.092, .196, 0), (.008, .013, .011))), '#ffffff', .0026, .25, 0, 1, tris=200, bones=['hd'], cover=False)
    # Strohhut: breite, leicht gewellte Krempe, geflochtene Rillen, Band in der Zweitfarbe
    s.cur = 'strohhut'; weave = lambda q: .0014 * np.sin(np.hypot(q[:, 0] + .012, q[:, 2]) * 700) + .0011 * np.sin(np.arctan2(q[:, 2], q[:, 0] + .012) * 90)
    def brim(q): R = np.hypot((q[:, 0] + .012) * .96, q[:, 2]); a = np.arctan2(q[:, 2], q[:, 0]); y = .2 - .16 * np.clip(R - .1, 0, 1) + .007 * np.sin(a * 3 + 1) * np.clip((R - .12) * 9, 0, 1); return np.maximum.reduce([np.abs(q[:, 1] - y) - .0055 - weave(q), R - .222 - .004 * np.sin(a * 23), .088 - R]) * .9
    brim.b = (np.array([-.26, .15, -.24]), np.array([.24, .225, .24])); s.add(hd(brim), '#d9b35c', .0045, .9, tris=3600, bones=['hd'], cover=False)
    def crown(q): o = ell((-.012, .2, 0), (.112, .098, .103))(q); return np.maximum.reduce([o - weave(q) - .0012 * np.sin(q[:, 1] * 620), .196 - q[:, 1]])
    crown.b = (np.array([-.14, .18, -.12]), np.array([.12, .31, .12])); s.add(hd(crown), '#e0bd68', .0045, .9, tris=2200, bones=['hd'], cover=False); bd_ = lambda q: np.maximum(ell((-.012, .2, 0), (.117, .1, .108))(q), np.abs(q[:, 1] - .218) - .0125); bd_.b = crown.b; s.add(hd(bd_), '@second', .0042, .8, tris=900, bones=['hd'], cover=False)
    s.cur = 'cap'; cp = lambda q: smax(ell((-.012, .165, 0), (.114, .083, .1))(q), .163 - q[:, 1] - q[:, 0] * .1, .004); cp.b = (np.array([-.14, .13, -.12]), np.array([.12, .27, .12])); s.add(hd(cp), '@main', .0045, .85, tris=1700, bones=['hd'], cover=False)
    vis = lambda q: np.maximum.reduce([np.abs(q[:, 1] - .176 + (q[:, 0] - .08) * .22 + q[:, 2] ** 2 * 5) - .005, np.hypot((q[:, 0] - .085) * .95, q[:, 2]) - .088, .07 - q[:, 0]]); vis.b = (np.array([.05, .1, -.1]), np.array([.2, .21, .1])); s.add(hd(vis), '@second', .004, .8, tris=800, bones=['hd'], cover=False); s.add(hd(ell((-.012, .247, 0), (.011, .007, .011))), '@second', .003, .8, tris=150, bones=['hd'], cover=False)
    s.cur = 'muetze'; bn = lambda q: smax(ell((-.016, .165, 0), (.115, .1, .1))(q) - .0022 * np.cos(np.arctan2(q[:, 2], q[:, 0] + .016) * 40), .158 - q[:, 1] - q[:, 0] * .22, .006); bn.b = (np.array([-.15, .1, -.12]), np.array([.12, .29, .12])); s.add(hd(bn), '@main', .0045, .95, tris=2600, bones=['hd'], cover=False)
    cf = lambda q: smax(ell((-.016, .165, 0), (.121, .115, .106))(q) - .0022 * np.cos(np.arctan2(q[:, 2], q[:, 0] + .016) * 40), np.abs(q[:, 1] + q[:, 0] * .22 - .173) - .018, .008); cf.b = (np.array([-.15, .1, -.13]), np.array([.13, .25, .13])); s.add(hd(cf), '@second', .0045, .95, tris=1700, bones=['hd'], cover=False)
    s.cur = 'stirnband'; s.add(s.cloth(H, .0125, L('hd', lambda q: np.abs(q[:, 1] - .177 - q[:, 0] * .08) - .0135)), '@main', .0036, .85, tris=900, bones=['hd'], cover=False); s.add(hd(ell((.09, .184, 0), (.012, .011, .02))), '#ffffff', .0028, .25, 0, 1, tris=200, bones=['hd'], cover=False)
    kn = union([ell((-.018, .012, 0), (.018, .015, .02)), cone((-.02, .005, -.006), (-.06, -.19, -.03), .012, .016), cone((-.02, .005, .006), (-.045, -.23, .022), .012, .016)], .008); kf = lambda p: smax(kn(p), np.maximum(np.abs(p[:, 0] + .024 + (.0 - p[:, 1]) * .14) - .0065, -.012 - p[:, 1]) , .003) if False else kn(p); kf.b = kn.b; s.add(s.r.on('tail', kf), '@main', .004, .85, tris=700, bones=['tail'], cover=False)

def extras(s):  # freischaltbare Kopfteile
    L, H = s.local, s.headf; hd = lambda f: s.r.on('hd', f)
    s.cur = 'krone'
    def kr(q):
        th = np.arctan2(q[:, 2], q[:, 0] + .014); R = np.hypot((q[:, 0] + .014) / 1.1, q[:, 2]); top = .262 + .034 * np.abs(((th / (2 * np.pi) * 8) % 1) * 2 - 1); return np.maximum.reduce([np.abs(R - .1 - (q[:, 1] - .2) * .12) - .0052, .196 - q[:, 1] - q[:, 0] * .1, (q[:, 1] - top) * .7])
    kr.b = (np.array([-.16, .17, -.14]), np.array([.14, .31, .14])); s.add(hd(kr), GOLD, .0036, .25, 1, tris=3000, bones=['hd'], cover=False)
    s.add(hd(union([ell((-.014 + np.cos(i * np.pi / 4) * .113, .222 + np.cos(i * np.pi / 4) * -.012, np.sin(i * np.pi / 4) * .103), (.011, .011, .011)) for i in range(8)], .001)), '#ffffff', .003, .2, 0, 1, tris=900, bones=['hd'], cover=False)
    s.cur = 'brille'; gl = union([box((.106, .1275, q * .034), (.006, .0175, .0265), .006, (0, q * -14, 0)) for q in (-1, 1)], .001); s.add(hd(gl), '#0c0d14', .0026, .08, .4, tris=900, bones=['hd'], cover=False)
    s.add(hd(union([cone((.108, .134, -.012), (.108, .134, .012), .0034)] + [cone((.098, .136, q * .06), (.0, .134, q * .083), .0036) for q in (-1, 1)], .001)), '@second', .0024, .3, .4, tris=500, bones=['hd'], cover=False)
    s.cur = 'maske'; s.add(s.cloth(H, .0095, L('hd', lambda q: np.maximum.reduce([q[:, 1] - .1 - np.clip(.05 - q[:, 0], 0, .2) * .15, -.012 - q[:, 1], -.055 - q[:, 0]])), .0012, 120, 6), '@main', .0036, .8, tris=1900, bones=['hd'], cover=False); s.add(s.cloth(H, .012, L('hd', lambda q: np.maximum(np.abs(q[:, 1] - .094 - np.clip(.05 - q[:, 0], 0, .2) * .15) - .0035, -.055 - q[:, 0]))), GOLD, .003, .3, .9, tris=700, bones=['hd'], cover=False)

def outfits(s):
    L, fem = s.local, s.B['fem']; W = lambda a, b: b if fem else a
    # Klinge: rote Plattenrüstung mit Schal und langem Waffenrock
    s.cur = 'klinge'; s.shirt(DARK, .36 if not fem else .6); s.trousers('#23212b'); s.cuirass('@main*.8', GOLD, lames=.062, rough=.42, ridge=.006, wide=W(.175, .16)); s.pauldron('l', '@main*.9', GOLD, W(1.12, 1.25), 3, metal=.35); s.pauldron('r', '@main*.9', GOLD, W(.98, 1.05), 2, metal=.35)
    s.bracers(LEATHER, GOLD); s.belt('#3a241a', GOLD, 1.0, .03, .034, True); s.skirt('@main*.8', .52, [(0, 25), (180, 32)], trim=GOLD); s.skirt('@main*.5', .68, [(62, 24), (-62, 24), (118, 22), (-118, 22)], nf=9, trim=GOLD, off=-.006); s.boots(LEATHER, '#1d1815', GOLD, .43, plate=DSTEEL)
    sc = s.r.on('ch', union([torus((-.008, .292, 0), .078, .03, 1, (1.08, .85, 1.05)), torus((-.004, .268, 0), .094, .026, 1, (1.08, .8, 1.1))], .012)); s.add(s.cloth(sc, 0, lambda p: np.full(len(p), -1.), .006, 70, 12), '@main*1.05', .006, .95, tris=1500, bones=['ch'])
    tl = s.r.on('ch', union([cone((-.1, .27, .03), (-.17, .02, .06), .03, .045), cone((-.1, .27, -.02), (-.16, -.08, -.03), .03, .05)], .02)); s.add(s.cloth(tl, 0, L('ch', lambda q: np.abs(q[:, 0] + .1 + (.27 - q[:, 1]) * .24) - .009), .004, 60, 3), '@main*1.05', .006, .95, tris=900, bones=['ch'])
    # Berserker: Fellkragen, Stahlschultern, breiter Gürtel. Männer mit freiem Oberkörper, Frauen mit geschlossenem Hemd
    s.cur = 'berserker'
    if fem: s.shirt(DARK, .36); s.cuirass(LEATHER, STEEL, (1.08, 1.42), .02, .15, lames=.09, neck=.1)
    s.trousers('#33302f', .018, .006); s.strap(LEATHER, (0, 1.02, -.13), (0, 1.47, .1), .024, .028); s.strap(LEATHER, (0, 1.02, .13), (0, 1.47, -.1), .024, .028); x = W(.158, .14); s.add(s.r.on('ch', ell((x, .02, 0), (.02, .044, .044))), STEEL, .0045, .3, .95, tris=500, bones=['ch']); s.add(s.r.on('ch', ell((x + .013, .02, 0), (.012, .024, .024))), '#ffffff', .0035, .3, 0, 1, tris=250, bones=['ch'], cover=False)
    fur = s.r.on('ch', union([cone((-.05, .29, -.02), (-.03, .255, -.17), .055, .052), cone((-.05, .29, .02), (-.03, .255, .17), .055, .052), cone((-.03, .255, -.17), (.075, .19, -.13), .055, .038), cone((-.03, .255, .17), (.075, .19, .13), .055, .038)], .03)); ff = lambda p: fur(p) - .013 * np.abs(noise(p, 105, 6)) - .005 * noise(p, 260, 2); ff.b = (fur.b[0] - .02, fur.b[1] + .02); s.add(ff, '#6b5646', .0058, 1, tris=4200, bones=['ch', 'sl', 'sr'], tint=lambda p, c: c * (1 + .5 * noise(p, 120, 3))[:, None])
    for k in 'lr': s.pauldron(k, DSTEEL, STEEL, W(1.3, 1.3), 3, 3 if k == 'l' else 1)
    s.bracers(DSTEEL, STEEL, .015, -.03, -.225, metal=.9, rough=.4); s.belt('#3a271b', STEEL, 1.02, .048, .03, True); s.skirt(LEATHER, .62, [(0, 180)], strips=20, folds=.002, trim=STEEL, y0=1.0, r0=(.156, .19)); s.skirt('@main*.8', .5, [(0, 17), (180, 24)], trim=GOLD, off=.014, r0=(.156, .19)); s.boots('#3d2a1e', '#1d1815', '#6b5646', .43, .024, plate=DSTEEL)
    # Wache: Schuppenpanzer über langem Gewand
    s.cur = 'wache'; s.shirt('#e9dfcd', .64, .015, .0045, .95); s.trousers('@second*.8', .018, .006); s.cuirass('#c0762e', GOLD, (1.1, 1.38), .026, W(.17, .15), metal=.75, rough=.38, scales=.034, neck=.0); s.pauldron('l', '@main', GOLD, 1.12, 3, metal=.3); s.pauldron('r', '@main', GOLD, 1.12, 3, metal=.3)
    s.bracers('@second*.8', GOLD, .02); s.belt('#5b2f1d', GOLD, 1.03, .034, .034, True); s.skirt('@main', .4, [(0, 30), (180, 60)], .3, trim=GOLD, nf=13); s.skirt('#e9dfcd', .46, [(75, 46), (-75, 46)], .3, off=-.012, nf=15, trim='@second*.8'); s.boots('#5b2f1d', '#1d1815', GOLD, .4, plate='#c0762e')
    # Jagd: leichte Lederrüstung
    s.cur = 'jagd'; s.shirt('#2a2734', .62, .011, .0035, .95, 1.52); s.trousers('#2a2734', .011, .0035); s.cuirass('@main*.85', GOLD, (1.07, 1.44), .024, W(.17, .15), lames=.075, rough=.45, ridge=.004, neck=.115); s.pauldron('l', '@main*.85', GOLD, 1.3, 3, metal=.35); s.pauldron('r', '@main*.85', GOLD, .95, 2, metal=.35)
    s.bracers('#5a3a26', GOLD, .014); s.belt('#5a3a26', GOLD, 1.0, .028, .034, True); s.skirt('@main*.85', .6, [(0, 21), (180, 36)], trim=GOLD); s.skirt('#5a3a26', .72, [(68, 28), (-68, 28), (125, 20), (-125, 20)], off=-.004, trim=GOLD, folds=.003); s.boots('#5a3a26', '#1d1815', GOLD, .45, plate='@main*.85')
    # Kampfanzug: weiter Trainingsanzug mit dunklem Revers, Stoffgürtel und weichen Stiefeln (eigenes Design, ohne Zeichen)
    s.cur = 'kampfanzug'; s.shirt('@second*.8', W(.33, .36), .009, .002, .95, 1.5)
    B_ = union(s.g['torso'] + s.g['upper'], .03); vee = lambda p: np.where(p[:, 0] > -.02, np.minimum((p[:, 1] - 1.2) * .36, .084) - np.abs(p[:, 2]), -np.hypot(p[:, 1] - 1.56, p[:, 2]) + .09 - 9 * (p[:, 1] < 1.44)); jc = lambda p: np.maximum.reduce([np.abs(p[:, 2]) - W(.36, .335), .97 - p[:, 1], vee(p)])
    def jk(p): sl = np.clip((np.abs(p[:, 2]) - .2) / .15, 0, 1); return smax(B_(p) - .022 - .02 * sl - .0065 * noise(p * np.array([1, .6, 1]), 52, 21), jc(p), .006)
    jk.b = (B_.b[0] - .05, B_.b[1] + .05); s.add(jk, '@main', .0068, .92, tris=3600, bones=['ch', 'sp', 'pel', 'sl', 'sr']); lp = lambda p: np.maximum.reduce([B_(p) - .029, np.abs(vee(p) + .017) - .0165, 1.02 - p[:, 1], np.abs(p[:, 2]) - .17]); lp.b = jk.b; s.add(lp, '#1f1c26', .0058, .8, tris=1700, bones=['ch', 'sp', 'pel'])
    cu = lambda p: np.maximum(jk(p) - .005, np.abs(np.abs(p[:, 2]) - W(.352, .327)) - .011); cu.b = jk.b; s.add(cu, '#1f1c26', .006, .8, tris=900, bones=['sl', 'sr', 'el', 'er']); s.trousers('@main', .034, .011, .3); tb = lambda p: np.maximum(union(s.g['shin'], .02)(p) - .036, np.abs(p[:, 1] - .325) - .017); tb.b = (np.array([-.2, .28, -.3]), np.array([.2, .37, .3])); s.add(tb, '#1f1c26', .006, .8, tris=700, bones=['kl', 'kr'])
    s.belt('#1f1c26', '#1f1c26', 1.0, .032, .034); xb = .148; s.add(s.r.on('pel', union([ell((xb, .045, .0), (.022, .026, .034)), cone((xb, .03, .012), (xb + .03, -.2, .05), .012, .021), cone((xb, .03, -.012), (xb + .024, -.15, -.045), .012, .02)], .01)), '#1f1c26', .0048, .9, tris=900, bones=['pel', 'hl', 'hr'], cover=False); s.bracers('@second*.8', '#1f1c26', .012, -.09, -.225); s.boots('@second*.8', '#1d1815', '#1f1c26', .275, .018)

def outfits2(s):  # freischaltbare Outfits
    L, fem = s.local, s.B['fem']; W = lambda a, b: b if fem else a
    # Schatten: enger dunkler Anzug mit Kapuzenkragen, leichter Brustplatte und leuchtenden Bändern
    s.cur = 'schatten'; s.shirt('#1b1a24', .64, .012, .003, .95, 1.53); s.trousers('#1b1a24', .014, .005); s.cuirass('@main*.55', '#2c2b3a', (1.12, 1.43), .022, W(.16, .145), rough=.6, ridge=.005, neck=.1); s.pauldron('l', '@main*.55', '#2c2b3a', W(1.0, 1.1), 2, metal=.2); s.bracers('@main*.55', '#2c2b3a', .013, -.02, -.225); s.belt('#2c2b3a', DSTEEL, 1.0, .026, .03, True)
    s.skirt('@main*.6', .58, [(0, 14), (180, 40)], folds=.009, nf=9); s.boots('#23222e', '#0f0e14', '@main*.6', .44, .018, plate='#2c2b3a'); hood = s.r.on('ch', union([torus((-.02, .285, 0), .1, .034, 1, (1.05, .8, 1.1)), ell((-.105, .25, 0), (.05, .07, .1))], .03)); s.add(s.cloth(hood, 0, lambda p: np.full(len(p), -1.), .007, 60, 9), '@main*.6', .006, .95, tris=1700, bones=['ch'])
    for k in ('l', 'r'): s.add(s.cloth(union(s.g['thigh'], .02), .021, lambda p, k=k: np.maximum(np.abs(p[:, 1] - .72) - .012, p[:, 2] if k == 'l' else -p[:, 2])), '#ffffff', .005, .4, 0, 1, tris=350, bones=['h' + k])
    # Champion: prunkvolle Goldrüstung mit Umhang
    s.cur = 'champion'; s.shirt('@second*.8', W(.36, .6)); s.trousers('@second*.7', .014, .005); s.cuirass(GOLD, '#f4e2b0', (1.08, 1.475), .026, W(.175, .16), lames=.09, metal=.95, rough=.24, ridge=.01); s.pauldron('l', GOLD, '#f4e2b0', W(1.25, 1.3), 3, 2, metal=.95, rough=.24); s.pauldron('r', GOLD, '#f4e2b0', W(1.25, 1.3), 3, 2, metal=.95, rough=.24)
    s.bracers(GOLD, '#f4e2b0', .015, -.03, -.22, metal=.95, rough=.24); s.belt('#5b2f1d', GOLD, 1.02, .05, .034, True); s.skirt('@main', .5, [(0, 30), (180, 60)], trim=GOLD, nf=13); s.boots(GOLD, '#1d1815', '#f4e2b0', .43, plate=GOLD); s.add(s.r.on('ch', ell((W(.152, .14), .06, 0), (.016, .03, .03))), '#ffffff', .0035, .25, 0, 1, tris=300, bones=['ch'], cover=False)
    cp = lambda p: np.maximum.reduce([np.abs(p[:, 0] + .155 + (1.46 - p[:, 1]) * .16 + .014 * np.sin(p[:, 2] * 46) * np.clip((1.46 - p[:, 1]) * 3, 0, 1)) - .007, np.abs(p[:, 2]) - .15 - (1.46 - p[:, 1]) * .16, p[:, 1] - 1.475, .5 - p[:, 1]]) * .85; cp.b = (np.array([-.36, .48, -.33]), np.array([-.1, 1.49, .33])); s.add(cp, '@main', .0085, .9, tris=2600, bones=['ch', 'pel'], cover=False)

def quiver(s):
    s.cur = 'koecher'; s.strap('#5a3a26', (0, 1.04, -.13), (0, 1.46, .1), .015, .046)
    # Köcher mit Pfeilen
    qa, qb = np.array([-.165, -.12, -.07]), np.array([-.165, .23, .08]); s.add(s.r.on('ch', cone(qa, qb, .042, .052)), '#5a3a26', .006, .6, tris=700, bones=['ch'], cover=False); s.add(s.r.on('ch', union([cone(qb - (qb - qa) * .06, qb, .056), cone(qa, qa + (qb - qa) * .06, .047)], .001)), GOLD, .005, .3, .95, tris=500, bones=['ch'], cover=False); d = (qb - qa) / np.linalg.norm(qb - qa); A, F = [], []
    for i in range(6): o = np.array([np.cos(i * 1.05) * .027, 0, np.sin(i * 1.05) * .027]); e = qb + o + d * (.12 + .02 * (i % 3)); A.append(cone(qb + o, e, .0045)); F += [box(e - d * .03, (.017, .034, .0022), .001, (np.degrees(np.arctan2(d[2], d[1])), 0, 0)), box(e - d * .03, (.0022, .034, .017), .001, (np.degrees(np.arctan2(d[2], d[1])), 0, 0))]
    s.add(s.r.on('ch', union(A, .001)), '#c9a877', .0035, .8, tris=700, bones=['ch'], cover=False); s.add(s.r.on('ch', union(F, .001)), '#ffffff', .0032, .6, 0, 1, tris=1300, bones=['ch'], cover=False)

def weapons(s):
    s.cur = 'schwert'
    # Schwert: breite Klinge mit leuchtender Rinne
    def blade(p): x = np.clip(p[:, 0], .1, 1.12); w = np.where(x < .95, .034 + .012 * np.sin(x * 3.1), .034 * np.sqrt(np.clip((1.12 - x) / .17, 0, 1)) + .0005); return np.maximum.reduce([(np.hypot(p[:, 1], p[:, 2] * 3.6) - w) / 2.6, .1 - p[:, 0], p[:, 0] - 1.12])
    blade.b = (np.array([.09, -.06, -.02]), np.array([1.13, .06, .02])); weapon(s, blade, '#cfd6e2', .0034, .2, 1, 3600)
    weapon(s, box((.52, 0, 0), (.36, .0055, .0095), .003), '#ffffff', .0035, .3, 0, 500, 1); g = union([cone((.085, -.115, 0), (.1, 0, 0), .011, .018), cone((.1, 0, 0), (.085, .115, 0), .018, .011), ell((.075, -.122, 0), (.02, .016, .016)), ell((.075, .122, 0), (.02, .016, .016)), ell((.1, 0, 0), (.03, .034, .024))], .012); weapon(s, g, GOLD, .004, .3, .95, 900); weapon(s, ell((.112, 0, 0), (.016, .016, .028)), '#ffffff', .0032, .2, 0, 200, 1)
    grip = lambda p: cone((-.14, 0, 0), (.08, 0, 0), .0155)(p) - .0016 * np.sin(p[:, 0] * 260 + np.arctan2(p[:, 2], p[:, 1])); grip.b = cone((-.14, 0, 0), (.08, 0, 0), .018).b; weapon(s, grip, '#3a1c1c', .0034, .8, 0, 600); weapon(s, ell((-.155, 0, 0), (.022, .025, .025)), GOLD, .004, .3, .95, 250)
    s.cur = 'hammer'
    # Kriegshammer
    shaft = lambda p: cone((-.42, 0, 0), (.74, 0, 0), .0165)(p) - .0018 * np.maximum(np.sin(p[:, 0] * 130), 0) * (p[:, 0] < .3); shaft.b = cone((-.42, 0, 0), (.74, 0, 0), .02).b; weapon(s, shaft, '#4a3020', .0045, .75, 0, 900)
    hd = union([box((.72, 0, 0), (.085, .16, .08), .018), box((.72, .165, 0), (.105, .032, .1), .012), box((.72, -.165, 0), (.105, .032, .1), .012)], .006); weapon(s, hd, '#7c8492', .006, .35, .95, 1500); weapon(s, union([box((.72, .105, 0), (.09, .012, .086), .004), box((.72, -.105, 0), (.09, .012, .086), .004), cone((.8, 0, 0), (.9, 0, 0), .03, .002), torus((.62, 0, 0), .02, .012, 0)], .004), GOLD, .0045, .3, .95, 900)
    weapon(s, union([box((.72, 0, .078), (.045, .05, .006), .003, (0, 0, 45)), box((.72, 0, -.078), (.045, .05, .006), .003, (0, 0, 45))], .001), '#ffffff', .0042, .3, 0, 500, 1); weapon(s, ell((-.43, 0, 0), (.035, .03, .03)), STEEL, .0045, .3, .95, 250)
    s.cur = 'stab'
    # Kampfstab
    shaft = lambda p: cone((-.92, 0, 0), (.92, 0, 0), .0145)(p) - .0014 * np.maximum(np.sin(p[:, 0] * 150), 0) * (np.abs(p[:, 0]) < .26); shaft.b = cone((-.92, 0, 0), (.92, 0, 0), .018).b; weapon(s, shaft, '#3b2230', .0045, .55, 0, 1300)
    for q in (-1, 1): weapon(s, union([cone((q * .72, 0, 0), (q * .93, 0, 0), .021, .023), ell((q * .7, 0, 0), (.014, .029, .029)), ell((q * .95, 0, 0), (.03, .031, .031))], .008), GOLD, .004, .28, .95, 700); weapon(s, union([torus((q * .8, 0, 0), .021, .0065, 0), torus((q * .85, 0, 0), .021, .0065, 0)], .001), '#ffffff', .003, .3, 0, 500, 1); weapon(s, cone((q * .3, 0, 0), (q * .33, 0, 0), .019), GOLD, .004, .3, .95, 200)
    s.cur = 'bogen'
    # Bogen: Griff an x = 0, Arme nach oben und unten, Sehne auf der Seite des Körpers (+y im Waffengelenk)
    pts = lambda q: [(q * .05, 0, 0), (q * .2, -.045, 0), (q * .4, -.05, 0), (q * .58, .03, 0), (q * .68, .13, 0), (q * .735, .115, 0)]; R_ = [.0165, .017, .0145, .0115, .009, .007]; limb = []
    for q in (-1, 1): P = pts(q); limb += [cone(P[i], P[i + 1], R_[i], R_[i + 1]) for i in range(5)]
    weapon(s, union(limb + [cone((-.07, 0, 0), (.07, 0, 0), .0175)], .012), '#6b3f22', .0045, .45, 0, 1700); weapon(s, union([cone((q * .195, -.044, 0), (q * .225, -.0455, 0), .0215) for q in (-1, 1)] + [ell((q * .735, .115, 0), (.016, .016, .012)) for q in (-1, 1)] + [torus((q * .085, -.012, 0), .015, .006, 0) for q in (-1, 1)], .003), GOLD, .0038, .3, .95, 1000)
    weapon(s, union([cone((q * .27, -.063, 0), (q * .4, -.0635, 0), .0055) for q in (-1, 1)], .001), '#ffffff', .003, .3, 0, 400, 1); weapon(s, cone((-.055, 0, 0), (.055, 0, 0), .0195), '#2a1a14', .0038, .85, 0, 300)

def gloves(s):
    s.cur = 'boxhandschuhe'
    for k, m in (('L', 1), ('R', -1)):
        b = 'hand' + k; s.add(s.r.on(b, union([ell((.0, -.082, m * .006), (.068, .076, .062)), ell((.012, -.055, m * .014), (.06, .06, .056)), cone((0, .05, 0), (0, -.03, 0), .05, .05)], .02)), '@main*1.1', .0052, .28, tris=1700, bones=[b, 'el' if k == 'L' else 'er'], cover=False); s.add(s.r.on(b, union([cone((.045, -.02, m * .03), (.05, -.075, m * .046), .024, .021)], .001)), '@main*1.05', .0045, .28, tris=500, bones=[b], cover=False)
        cf = lambda q: np.maximum(np.hypot(q[:, 0], q[:, 2]) - .0555, np.abs(q[:, 1] - .048) - .026); cf.b = (np.array([-.06, .015, -.06]), np.array([.06, .08, .06])); s.add(s.r.on(b, cf), '#f1ece2', .0045, .7, tris=600, bones=[b], cover=False); gl = lambda q: np.maximum(np.hypot(q[:, 0], q[:, 2]) - .0585, np.abs(q[:, 1] - .048) - .008); gl.b = cf.b; s.add(s.r.on(b, gl), '#ffffff', .0042, .3, 0, 1, tris=350, bones=[b], cover=False)

which, only = sys.argv[1:2] or ['m', 'f', 'w'], sys.argv[2:]
for n, B in (('m', M), ('f', F)):
    if n in which: s = Figure(n, B); faces(s, n, B); body(s); hairs(s); (beards(s) if n == 'm' else None); hats(s); extras(s); outfits(s); outfits2(s); quiver(s); gloves(s); s.build(n, only)
if 'w' in which: s = Figure('w', M); weapons(s); s.build('w', only)
