# Bausteine für den Figuren-Baukasten. Jede Gruppe (Kopf, Frisur, Outfit, ...) wird eine eigene Datei: assets/figuren/<m|f|w>/<gruppe>.bin
# Maße in Metern, x = vorn, y = oben, z = rechts. Gebaut in T-Haltung, Gelenke wie in js/render/fighter.js.
import sys, json, struct, os, zlib
import numpy as np
from sdf import *

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../assets/figuren'); QUALITY = .8
def hexc(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float) / 255
def noise(p, s, seed=0):
    r = np.random.RandomState(seed); d = np.zeros(len(p))
    for k in range(9):
        v = r.normal(size=3); v *= s * (.6 + .25 * k) / np.linalg.norm(v); d += np.sin(p @ v + r.rand() * 6.3) / (1 + .25 * k)
    return d / 4

class Figure:
    def __init__(s, name, B):
        s.name, s.B, s.parts, s.cur, s.want = name, B, [], '', set()
        sh, hw = B['sh'], B['hip']
        s.joints = {'pel': (None, (0, .96, 0)), 'sp': ('pel', (0, .1, 0)), 'ch': ('sp', (0, .17, 0)), 'hd': ('ch', (0, .34, 0)), 'tail': ('hd', (-.095, .16, 0)),
            'sl': ('ch', (0, .235, -sh)), 'el': ('sl', (0, -.28, 0)), 'handL': ('el', (0, -.25, 0)), 'sr': ('ch', (0, .235, sh)), 'er': ('sr', (0, -.28, 0)), 'handR': ('er', (0, -.25, 0)),
            'hl': ('pel', (0, -.04, -hw)), 'kl': ('hl', (0, -.42, 0)), 'al': ('kl', (0, -.41, 0)), 'hr': ('pel', (0, -.04, hw)), 'kr': ('hr', (0, -.42, 0)), 'ar': ('kr', (0, -.41, 0))}
        s.bind = {'sl': (84, 0, 0), 'sr': (-84, 0, 0), 'hl': (6, 0, 0), 'hr': (-6, 0, 0), 'al': (-6, 0, 0), 'ar': (6, 0, 0)}
        s.joints['wp'] = ('handR', (0, -.088, -.018))
        s.r = Rig(s.joints, s.bind); s.anatomy()
    def on(s, b, *f): return [s.r.on(b, g) for g in f]
    def both(s, b, fn): return s.on(b + 'l' if b != 'e' else 'el', *fn(-1)) + s.on(b + 'r' if b != 'e' else 'er', *fn(1))

    def anatomy(s):
        B = s.B; c, w, a, l, n, fem = B['chest'], B['waist'], B['arm'], B['leg'], B['neck'], B['fem']; g = {}
        T = s.on('ch', ell((-.005, .07, 0), (.118 * c, .19, .15 * c)), ell((-.012, .165, 0), (.1 * c, .105, .165 * c)), cone((-.02, .30, 0), (-.018, .235, -.13 * c), .05 * n, .042 * c), cone((-.02, .30, 0), (-.018, .235, .13 * c), .05 * n, .042 * c))
        for q in (-1, 1):
            T += s.on('ch', ell((.058 * c, .125 if not fem else .1, q * .07 * c), (.062 * c, .062, .082 * c) if not fem else (.066, .062, .07)), ell((-.05, .05, q * .1 * c), (.068 * c, .13, .062 * c)), ell((-.062 * c, .13, q * .062 * c), (.05 * c, .115, .07 * c)))
        T += s.on('sp', ell((0, .06, 0), (.1 * w, .15, .128 * w)), ell((.035 * w, .05, -.03), (.066 * w, .13, .05)), ell((.035 * w, .05, .03), (.066 * w, .13, .05)))
        T += s.on('pel', ell((-.004, .0, 0), (.108 * B['hips'], .105, .148 * B['hips'])), ell((-.045, -.05, -.07), (.088, .092, .08)), ell((-.045, -.05, .07), (.088, .092, .08)))
        g['torso'] = T
        g['neck'] = s.on('ch', cone((-.012, .27, 0), (-.002, .43, 0), .06 * n, .053 * n)) + ([] if fem else s.on('ch', cone((.03, .29, -.02), (.0, .41, -.045), .016 * n, .016), cone((.03, .29, .02), (.0, .41, .045), .016 * n, .016)))
        arm = lambda q: [ell((0, -.012, 0), (.064 * a, .088 * a, .062 * a)), cone((0, .0, 0), (0, -.28, 0), .046 * a, .036 * a), ell((.02, -.135, 0), (.043 * a, .085, .04 * a)), ell((-.022, -.12, 0), (.04 * a, .1, .042 * a))]
        fore = lambda q: [cone((0, .0, 0), (0, -.245, 0), .036 * a, .026 * a), ell((.006, -.075, 0), (.043 * a, .085, .045 * a))]
        g['upper'] = s.on('sl', *arm(-1)) + s.on('sr', *arm(1)); g['fore'] = s.on('el', *fore(-1)) + s.on('er', *fore(1))
        def hand(m):
            H = [box((0, -.047, -m * .008), (.04, .044, .016), .013), cone((0, .01, 0), (0, -.03, 0), .026 * a ** .5, .027)]
            for i, x in enumerate((-.031, -.0105, .0105, .031)):
                e = (.0, .004, .003, -.003)[i]; k = [(x, -.09, -m * .01), (x, -.112 - e, m * .012), (x, -.094, m * .043), (x, -.07, m * .035)]
                H += [cone(k[j], k[j + 1], .0106 - j * .0007, .0098 - j * .0006) for j in range(3)] + [ell(k[0], (.0114, .0116, .0118)), ell(k[1], (.0106, .0106, .0106))] + [cone((x * .5, -.02, -m * .019), (x, -.082, -m * .0215), .0034, .0042)]
            k = [(.038, -.03, m * .008), (.043, -.066, m * .038), (.016, -.092, m * .056)]; H += [cone(k[0], k[1], .015, .0125), cone(k[1], k[2], .0125, .011)]; return H
        g['hands'] = s.on('handL', *hand(1)) + s.on('handR', *hand(-1))
        thigh = lambda q: [cone((0, .02, 0), (0, -.42, 0), .082 * l, .05 * l), ell((.024, -.16, q * .006), (.07 * l, .175, .07 * l)), ell((-.03, -.18, 0), (.055 * l, .165, .06 * l))]
        shin = lambda q: [ell((.012, .0, 0), (.05 * l, .055, .049 * l)), cone((0, .0, 0), (0, -.4, 0), .046 * l, .033 * l), ell((-.02, -.12, q * .004), (.052 * l, .125, .052 * l))]
        g['thigh'] = s.on('hl', *thigh(-1)) + s.on('hr', *thigh(1)); g['shin'] = s.on('kl', *shin(-1)) + s.on('kr', *shin(1))
        s.g = g; h = B['head']; s.k = h
        # Kopf
        H = s.on('hd', ell((-.012, .148, 0), (.096, .098, .078)), ell((.028, .105, 0), (.066, .086, .064)), ell((.032, .058, 0), (.062, .045, .05 * h['jaw'])), ell((.076, .034, 0), (.022, .02, .024 * h['jaw'])), cone((.0, .062, -.053 * h['jaw']), (.07, .036, -.018), .018, .016), cone((.0, .062, .053 * h['jaw']), (.07, .036, .018), .018, .016),
            ell((.064, .096, -.04), (.027, .018, .022)), ell((.064, .096, .04), (.027, .018, .022)), ell((.05, .07, -.036 * h['jaw']), (.034, .034, .02)), ell((.05, .07, .036 * h['jaw']), (.034, .034, .02)), cone((.083, .149, -.012), (.071, .147, -.05), .011 * h['brow'], .009), cone((.083, .149, .012), (.071, .147, .05), .011 * h['brow'], .009),
            cone((.09, .142, 0), (.11 + h['nose'] * .006, .1, 0), .0085, .0118 * h['nose']), ell((.1, .096, -.0115 * h['nose']), (.0105, .0085, .008)), ell((.1, .096, .0115 * h['nose']), (.0105, .0085, .008)), ell((.088, .062, 0), (.02, .021, .031)))
        skull = union(H, .0165); sock = [s.r.on('hd', ell((.094, .1255, q * .0325), (.0155, .0135, .0195))) for q in (-1, 1)]
        ear = union(s.on('hd', ell((-.01, .11, -.077), (.02, .031, .0095), (0, 14, 12)), ell((-.01, .11, .077), (.02, .031, .0095), (0, -14, 12))), .004)
        sm = h.get('smile', 0)  # Mundwinkel nach oben und außen
        mz, my = .019 + .006 * sm, .0585 + .0075 * sm; mouth = union(s.on('hd', cone((.1035, my, -mz), (.108, .0578, 0), .0022), cone((.1035, my, mz), (.108, .0578, 0), .0022)), .001)
        def head(p):
            d = smin(skull(p), ear(p), .008)
            if sm: q_ = s.r.loc('hd', p); d = d - .0045 * sm * np.exp(-(((q_[:, 0] - .082) / .02) ** 2 + ((np.abs(q_[:, 2]) - .034) / .014) ** 2 + ((q_[:, 1] - .078) / .016) ** 2))
            for q in sock: d = smax(d, -q(p), .012)
            return smax(d, -mouth(p), .004)
        head.b = skull.b; s.headf = head
        s.es = 1.2 if fem else 1.1; s.eyec = lambda q: np.array([.0765, .1255, q * .0325])

    def relief(s, p):  # > 0: Rille, < 0: Wölbung (Meter). Muskelzeichnung auf Haut und enger Kleidung
        fem = s.B['fem']; k = .75 if fem else 1.45; G = lambda x, w: np.exp(-(x / w) ** 2); d = np.zeros(len(p)); q = s.r.loc('ch', p); x, y, z = q.T; az = np.abs(z); fr = 1 / (1 + np.exp(-(x - .035) * 90)); bk = 1 / (1 + np.exp((x + .03) * 90)); c = s.B['chest']
        on = (az < .2) & (y > -.42) & (y < .33)
        pec = .068 + 1.5 * (az - .075) ** 2 * (az > .075) - .15 * np.clip(.03 - az, 0, 1); W = G(np.clip(np.abs(y - .13) - .1, 0, 1), .03)
        d += fr * on * (.0125 * (0 if fem else 1) * G(y - pec, .011) * G(np.clip(az - .115 * c, 0, 1), .02) + .0095 * (0 if fem else 1) * G(z, .009) * G(np.clip(np.abs(y - .15) - .07, 0, 1), .02))  # Brust: Unterkante, Mitte
        d += fr * on * .006 * G(z, .0065) * G(np.clip(np.abs(y + .1) - .13, 0, 1), .025) * k; rows = (.03, -.035, -.1, -.165)  # Bauch: Mittellinie, Reihen, Seiten
        for i, yy in enumerate(rows): d += fr * on * k * .0062 * G(y - yy - .01 * (i == 0), .0065) * G(np.clip(az - .044, 0, 1), .009)
        d += fr * on * k * .0062 * G(az - .057 + .05 * np.clip(-.1 - y, 0, 1), .0075) * G(np.clip(np.abs(y + .08) - .11, 0, 1), .025); d -= fr * on * k * .003 * G(az - .028, .018) * G(np.clip(np.abs(y + .07) - .1, 0, 1), .02)
        for i in range(4): d += on * k * .0022 * G(y - (.03 - i * .038) + .55 * (az - .125), .0065) * G(x - .035, .035) * G(az - .13, .022)  # Sägemuskel
        d += bk * on * k * (.0075 * G(z, .011) + .0055 * G(y - .05 - .7 * (az - .06), .012) * G(az - .085, .05) + .0045 * G(az - .062, .01) * G(y - .16, .06))  # Rücken: Wirbelsäule, Schulterblatt
        for n, o in (('sl', 'el'), ('sr', 'er')):
            q = s.r.loc(n, p); X, Y, Z = q.T; a = (Y < .06) & (Y > -.27) & (np.hypot(X, Z) < .11); th = np.arctan2(Z, X); side = np.abs(np.abs(th) - 1.45)  # Linie zwischen Bizeps und Trizeps
            d += a * k * (.0062 * G(side, .16) * G(np.clip(np.abs(Y + .155) - .075, 0, 1), .02) + .0055 * G(Y + .073 - .028 * np.cos(th * 2), .0095) + .003 * G(np.abs(th) - 2.6, .2) * G(Y + .13, .05)) - a * k * .0062 * G(Y + .14, .045) * (G(th, .8) + .8 * G(np.abs(th) - np.pi, .8)) - a * k * .0035 * G(Y + .02, .035)
            q = s.r.loc(o, p); X, Y, Z = q.T; a = (Y < .02) & (Y > -.25) & (np.hypot(X, Z) < .08); th = np.arctan2(Z, X)
            d += a * k * .0042 * (G(th - .5, .15) + G(th + 1.1, .15) + G(np.abs(th) - 2.5, .16)) * G(Y + .09, .075) - a * k * .0032 * G(Y + .07, .04)
        return d
    def carved(s, f, k=1):
        g = lambda p: f(p) + s.relief(p) * k; g.b = f.b; return g
    def add(s, f, color, h=.007, rough=.8, metal=0, glow=0, tris=1200, bones=None, cut=None, tint=None, cover=True, k=1, var=.05, bounds=None):
        zone = 0
        if color[0] == '@': zone, color = {'@skin': 1, '@hair': 2, '@main': 3, '@second': 4, '@eye': 5}[color.split('*')[0]], '#%02x%02x%02x' % ((int(round(128 * float((color + '*1').split('*')[1]))),) * 3)
        s.parts.append(dict(group=s.cur, zone=zone, f=f, color=color, h=h, rough=rough, metal=metal, glow=glow, tris=tris, bones=bones, cut=cut, tint=tint, cover=cover, var=var, b=bounds or f.b))
    def cloth(s, base, t, cut, folds=0, freq=60, seed=1, k=.006):  # Kleidung: Körper plus Dicke, zugeschnitten
        def f(p):
            d = base(p) - t
            if folds: d = d - folds * noise(p * np.array([1, .55, 1]), freq, seed)
            return smax(d, cut(p), k)
        f.b = (base.b[0] - t - .01, base.b[1] + t + .01); return f
    def local(s, bone, fn): return lambda p: fn(s.r.loc(bone, p))

    # ---- Bausteine ----
    def face(s, skin, brow, lip, iris, tint=None):
        s.add(s.headf, skin, .0027, .5, tris=8000, bones=['hd'], tint=tint, var=.03)
        for q in (-1, 1):
            c, k_ = s.eyec(q), s.es; s.add(s.r.on('hd', ell(c, (.0165 * (.5 + .5 * k_),) * 3)), '#f4efe8', .0022, .15, tris=140, bones=['hd'], cover=False, var=0)
            s.add(s.r.on('hd', ell(c + [.0085 + (k_ - 1) * .004, 0, -q * .001], (.0091 * k_,) * 3)), '@eye', .0014, .12, tris=110, bones=['hd'], cover=False, var=0); s.add(s.r.on('hd', ell(c + [.0133 + (k_ - 1) * .009, 0, -q * .0013], (.0048 * k_,) * 3)), '#0c0a0c', .001, .08, tris=70, bones=['hd'], cover=False, var=0)
            r_ = .0186 * (.5 + .5 * k_); sph = ell(c, (r_, r_, r_)); op = .0076 * k_; up = lambda p, q=q: .1255 + op + .16 * (np.abs(p[:, 2]) - .03) - ((np.abs(p[:, 2]) - .0325) ** 2) * 14 - p[:, 1]
            lid = lambda p, sph=sph, up=up: np.minimum(smax(sph(p), up(p), .002), smax(sph(p), p[:, 1] - .1175 - ((np.abs(p[:, 2]) - .0325) ** 2) * 9, .002)); lid.b = sph.b
            s.add(s.r.on('hd', lid), skin, .0017, .55, tris=420, bones=['hd'], cover=False, glow=.012, var=.02, tint=lambda p, col, up=up: col * np.where((np.abs(up(s.r.loc('hd', p))) < .0017 * k_)[:, None], .16, 1.0))
        b, sm, fl = s.B['head']['brow'], s.B['head'].get('smile', 0), .0012 if s.B['fem'] else 0; H = s.headf; T = lambda q: np.clip((np.abs(q[:, 2]) - .011) / .046, 0, 1)
        s.add(s.cloth(H, .0024, s.local('hd', lambda q: np.maximum.reduce([np.abs(q[:, 1] - .1478 - .0165 * T(q) + .0125 * T(q) ** 2) - .0041 * b * (1.05 - .72 * T(q)), np.abs(np.abs(q[:, 2]) - .034) - .0225, .02 - q[:, 0]])), .0006, 420, 5, .0014), brow, .0021, .9, tris=800, bones=['hd'], cover=False)
        mz, my = .0215 + .007 * sm, .0095 * sm; Z = lambda q: np.clip(np.abs(q[:, 2]) / mz, 0, 1.2); mid = lambda q: .0588 + my * Z(q) ** 2
        s.add(s.cloth(H, .0016, s.local('hd', lambda q: np.maximum.reduce([q[:, 1] - mid(q) - (.0064 + fl) * (1 - Z(q) ** 2) + .0016 * np.exp(-(q[:, 2] / .004) ** 2), mid(q) - (.0082 + fl) * (1 - Z(q) ** 2) - q[:, 1], np.abs(q[:, 2]) - mz, .05 - q[:, 0]])), k=.0016), lip, .0018, .42, tris=900, bones=['hd'], cover=False, var=.02, tint=lambda p, c: c * np.where(np.abs(s.r.loc('hd', p)[:, 1] - mid(s.r.loc('hd', p)))[:, None] < .0011, .35, 1))
        mi = ell((.078, .05, 0), (.0225, .026, .0255)); s.add(s.r.on('hd', mi), '#3a0a10', .0024, .4, 0, .02, tris=500, bones=['hd'], cover=False, var=0)  # Mundhöhle, erst bei offenem Mund zu sehen
        if sm > .8 and False: s.add(s.cloth(H, .0024, s.local('hd', lambda q: np.maximum.reduce([np.abs(q[:, 1] - mid(q) - .0004) - .0026 * (1 - (Z(q) * 1.12) ** 2), np.abs(q[:, 2]) - mz * .9, .05 - q[:, 0]])), k=.0008), '#f7f3ec', .0014, .25, tris=420, bones=['hd'], cover=False, var=0)
    def skin(s, col, keys, tint=None, tris=2600): s.add(s.carved(union(sum([s.g[k] for k in keys], []), .017)), col, .0048, .5, tris=tris, tint=lambda p, c: c * np.clip(1 - np.clip(s.relief(p), 0, .01)[:, None] * np.array([42, 58, 62]), .4, 1), var=.03)
    def hands(s, col):
        s.add(union(s.g['hands'], .0036), col, .0029, .5, tris=6200, bones=['handL', 'handR', 'el', 'er'], var=.03, tint=lambda p, c: c * s.crease(p)[:, None] ** np.array([1, 1.25, 1.3])); N = []
        for b, m in (('handL', 1), ('handR', -1)): N += s.on(b, *[ell((x, -.0985, m * .0535), (.0052, .0058, .0024), (m * -10, 0, 0)) for x in (-.031, -.0105, .0105, .031)])
        s.add(union(N, .0005), '@skin*1.16', .0018, .25, tris=500, bones=['handL', 'handR'], cover=False, var=0)
    def crease(s, p):  # dunkle Falten zwischen den Fingern
        d = np.ones(len(p))
        for b in ('handL', 'handR'):
            q = s.r.loc(b, p); a = (q[:, 1] < -.066) & (q[:, 1] > -.16) & (np.abs(q[:, 0]) < .05) & (np.abs(q[:, 2]) < .08)
            for x in (-.0208, 0, .0208): d -= a * .5 * np.exp(-((q[:, 0] - x) / .0026) ** 2)
        return np.clip(d, .4, 1)
    def trousers(s, col, t=.014, folds=.0045, low=.405): s.add(s.cloth(union(s.g['thigh'] + s.g['shin'] + s.on('pel', ell((-.01, -.0, 0), (.112 * s.B['hips'], .1, .15 * s.B['hips'])), ell((-.045, -.05, -.07), (.09, .092, .08)), ell((-.045, -.05, .07), (.09, .092, .08))), .03), t, lambda p: np.maximum(low - p[:, 1], p[:, 1] - 1.02), folds, 62), col, .008, .92, tris=2600)
    def boots(s, col, sole, trim, top=.42, t=.02, plate=None):
        F = lambda q: [ell((.075, -.042, 0), (.115, .04, .046)), ell((.0, -.03, 0), (.062, .05, .043)), cone((0, .06, 0), (0, -.02, 0), .046, .045)]
        base = union(s.g['shin'] + s.on('al', *F(-1)) + s.on('ar', *F(1)), .03); s.add(s.cloth(base, t * .55, lambda p: np.maximum(p[:, 1] - top, .012 - p[:, 1]), .0025, 80, 5), col, .0065, .6, tris=2400, bones=['kl', 'kr', 'al', 'ar'])
        so = lambda q: [ell((.07, -.078, 0), (.135, .02, .054)), box((-.03, -.078, 0), (.045, .017, .04), .012)]; s.add(s.cloth(union(s.on('al', *so(-1)) + s.on('ar', *so(1)), .02), 0, lambda p: .0 - p[:, 1]), sole, .006, .85, tris=700, bones=['al', 'ar'])
        s.add(s.cloth(union(s.g['shin'], .02), t * .55 + .009, lambda p: np.abs(p[:, 1] - top + .012) - .014), trim, .006, .5, tris=700, bones=['kl', 'kr'])
        for k in ('l', 'r'):
            st = s.local('a' + k, lambda q: np.abs(q[:, 1] - .035 - q[:, 0] * .3) - .011); s.add(s.cloth(union(s.g['shin'] + s.on('al', *F(-1)) + s.on('ar', *F(1)), .03), t * .55 + .006, lambda p, st=st: np.maximum(st(p), -p[:, 2] if k == 'r' else p[:, 2])), trim, .006, .55, tris=350, bones=['kl', 'kr', 'al', 'ar'])
            if plate:
                cut = s.local('k' + k, lambda q: np.maximum.reduce([-q[:, 0] + .008, q[:, 1] + .02 + q[:, 2] ** 2 * 6, -.33 - q[:, 1], np.abs(q[:, 2]) - .05])); s.add(s.cloth(union(s.g['shin'], .02), t * .55 + .016, cut, k=.004), plate, .005, .35, .9, tris=700, bones=['k' + k])
                s.add(s.r.on('k' + k, ell((.045, .01, 0), (.032, .05, .046))), plate, .005, .35, .9, tris=350, bones=['k' + k])
    def bracers(s, col, trim, t=.013, y0=-.05, y1=-.215, glow=True, metal=0, rough=.55):
        for k in ('l', 'r'):
            b = union(s.on('e' + k, *[f for f in (cone((0, 0, 0), (0, -.25, 0), .036 * s.B['arm'], .028 * s.B['arm']), ell((.006, -.075, 0), (.043 * s.B['arm'], .085, .045 * s.B['arm'])))]), .02); L = lambda fn, k=k: s.local('e' + k, fn)
            s.add(s.cloth(b, t, L(lambda q: np.maximum(q[:, 1] - y0, y1 - q[:, 1]))), col, .005, rough, metal, tris=900, bones=['e' + k])
            for y in (y0 - .012, y1 + .012): s.add(s.cloth(b, t + .006, L(lambda q, y=y: np.abs(q[:, 1] - y) - .008)), trim, .0045, .35, .9, tris=350, bones=['e' + k])
            if glow: s.add(s.cloth(b, t + .004, L(lambda q: np.abs(q[:, 1] - (y0 + y1) / 2) - .009)), '#ffffff', .0045, .4, 0, 1, tris=300, bones=['e' + k])
    def belt(s, col, buckle, y=1.0, w=.028, t=.03, glow=False):
        b = union(s.g['torso'], .035); s.add(s.cloth(b, t, lambda p: np.abs(p[:, 1] - y - p[:, 0] * .06) - w), col, .006, .55, tris=900, bones=['pel', 'sp'])
        x = .108 * max(s.B['waist'], s.B['hips']) + t * .8; s.add(s.r.on('pel', box((x, y - .954, 0), (.014, w * 1.25, w * 1.35), .006)), buckle, .004, .3, .95, tris=300, bones=['pel']); s.add(s.r.on('pel', ell((x + .012, y - .954, 0), (.008, w * .62, w * .62))), '#ffffff' if glow else buckle, .003, .25, 0 if glow else .95, 1 if glow else 0, tris=200, bones=['pel'])
    def skirt(s, col, y1, sectors, flare=.36, r0=(.152, .186), thick=.006, folds=.007, nf=11, trim=None, y0=1.0, strips=0, off=0):  # sectors: [(Mitte, halbe Breite)] in Grad, 0 = vorn
        def base(p):
            u = np.maximum(y0 - p[:, 1], 0); th = np.arctan2(p[:, 2], p[:, 0]); k = flare * u; ax, az = r0[0] * s.B['hips'] + off + k * .75, r0[1] * s.B['hips'] + off + k * .62
            R = np.hypot(p[:, 0], p[:, 2]); e = 1 / np.sqrt((np.cos(th) / ax) ** 2 + (np.sin(th) / az) ** 2); wob = folds * np.sin(th * nf + 1.3) * np.minimum(u * 5, 1.4); return (R - e - wob) * .9, th, u
        def f(p, ylo=y1, t=thick, sh=0):
            d, th, u = base(p); c = np.full(len(p), 9.); R = np.maximum(np.hypot(p[:, 0], p[:, 2]), .02)
            for m, w in sectors: a = np.abs((np.degrees(th) - m + 180) % 360 - 180); c = np.minimum(c, np.radians(a - w + sh) * R)
            if strips: c = np.maximum(c, .0035 - np.abs((np.degrees(th) / strips) % 1 - .5) * np.radians(strips) * R * 1.0 if False else np.abs(((np.degrees(th) / strips) % 1) - .5) * np.radians(strips) * R - np.radians(strips) * R * .5 + .0035)
            yl = ylo + (.02 * np.cos(np.radians((np.degrees(th)) % 360) * 2) if not strips else 0); return smax(smax(np.abs(d) - t, c, .004), np.maximum(yl - p[:, 1], p[:, 1] - y0), .004)
        f.b = (np.array([-.42, y1 - .03, -.42]), np.array([.42, y0 + .01, .42])); s.add(f, col, .0068, .9, tris=2600, bones=['pel', 'hl', 'hr'], cover=False)
        if trim:
            g = lambda p: np.maximum(f(p, t=thick + .003), p[:, 1] - y1 - .03 - (.02 * np.cos(np.arctan2(p[:, 2], p[:, 0]) * 2) if not strips else 0)); g.b = (f.b[0], np.array([.42, y1 + .06, .42])); s.add(g, trim, .006, .5, .4, tris=900, bones=['pel', 'hl', 'hr'], cover=False)
    def pauldron(s, k, col, trim, size=1, layers=3, spikes=0, metal=.85, rough=.38):
        a = s.B['arm'] * size; q = -1 if k == 'l' else 1; parts = []
        for i in range(layers):
            c, r = (0, .012 - i * .036 * size, 0), np.array([.088, .062, .088]) * a * (1 - .07 * i); o, inn = ell(c, r), ell((c[0], c[1] - .009, 0), r * .9)
            fn = lambda p, o=o, inn=inn, c=c: smax(smax(o(p), -inn(p), .004), c[1] - .022 * size - p[:, 1], .003); fn.b = o.b; s.add(s.r.on('s' + k, fn), col, .0048, rough, metal, tris=800, bones=['s' + k], cover=False)
            rim = lambda p, o=o, inn=inn, c=c: np.maximum.reduce([o(p) - .004, -inn(p) - .002, np.abs(p[:, 1] - c[1] + .018 * size) - .0055]); rim.b = (o.b[0] - .005, o.b[1] + .005); s.add(s.r.on('s' + k, rim), trim, .0042, .3, .95, tris=500, bones=['s' + k], cover=False)
        for i in range(spikes):
            an = np.radians(-50 + 100 * i / max(1, spikes - 1)) if spikes > 1 else 0; d = np.array([np.sin(an) * .75, .55, q * np.cos(an) * .55]); d /= np.linalg.norm(d); st = np.array([0, .012, 0]) + d * np.array([.088, .062, .088]) * a * .92; parts.append(cone(st, st + d * .075 * size, .017 * size, .002))
        if parts: s.add(s.r.on('s' + k, union(parts, .003)), trim, .004, .3, .95, tris=600, bones=['s' + k], cover=False)
    def cuirass(s, col, trim, y=(1.1, 1.475), t=.024, wide=.175, lames=0, metal=0, rough=.5, neck=.1, scales=0, ridge=0):
        b = union(s.g['torso'], .035)
        def cut(p): return smax(smax(smax(p[:, 1] - y[1], y[0] - p[:, 1] - .03 * np.cos(p[:, 2] * 14) * (p[:, 0] > 0), .01), np.abs(p[:, 2]) - wide * s.B['chest'] - np.maximum(1.33 - p[:, 1], 0) * .5, .015), -(np.hypot((p[:, 1] - 1.555) * .85, p[:, 2]) - neck * s.B['neck']), .01)
        def f(p):
            d = b(p) - t
            if lames: d = d + .0045 * (1 - np.minimum(np.abs(((p[:, 1] - y[0]) / lames) % 1 - .02) * 7, 1)) - .004 * (((p[:, 1] - y[0]) / lames) % 1)
            if scales:
                u, v = p[:, 2] / scales, p[:, 1] / scales * 1.15; row = np.floor(v); uu = (u + .5 * (row % 2)) % 1 - .5; vv = v - row; d = d - .006 * np.maximum(1 - np.hypot(uu * 1.7, vv - .0) ** 2 * .9, -.3)
            if ridge: d = d - ridge * np.exp(-(p[:, 2] / .014) ** 2) * (p[:, 0] > 0)
            return smax(d, cut(p), .005)
        f.b = (b.b[0] - t, b.b[1] + t); s.add(f, col, .0058 if not scales else .005, rough, metal, tris=3600 if scales else 2600, bones=['ch', 'sp', 'pel'])
        lim = wide * s.B['chest'] - .012; r = lambda p: np.maximum.reduce([b(p) - t - .006, np.abs(cut(p) + .008) - .0085, np.abs(p[:, 2]) - lim]); r.b = f.b; s.add(r, trim, .0055, .32, .92, tris=1700, bones=['ch', 'sp', 'pel'])
    def shirt(s, col, sleeve, t=.011, folds=.003, y0=.95, collar=1.5):  # sleeve: bis zu welchem Abstand von der Körpermitte
        b = union(s.g['torso'] + s.g['upper'] + s.g['fore'], .03); s.add(s.cloth(b, t, lambda p: np.maximum.reduce([np.abs(p[:, 2]) - sleeve, y0 - p[:, 1], p[:, 1] - collar - np.abs(p[:, 2]) * .25]), folds, 66, 3), col, .0072, .92, tris=3000, bones=['ch', 'sp', 'pel', 'sl', 'sr', 'el', 'er'])
    def strap(s, col, a, b, w=.02, t=.032, trim=None):  # Riemen quer über den Oberkörper, Ebene durch a und b
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); n = np.cross(d, [1, 0, 0]); n /= np.linalg.norm(n); B_ = union(s.g['torso'], .035); lo, hi = min(a[1], b[1]), max(a[1], b[1])
        s.add(s.cloth(B_, t, lambda p: np.maximum.reduce([np.abs((p - a) @ n) - w, lo - p[:, 1], p[:, 1] - hi])), col, .006, .6, tris=900, bones=['ch', 'sp', 'pel'])

    # ---- Netz bauen, Gewichte, Verdeckung, Speichern ----
    def bones(s):
        J = lambda n, q=(0, 0, 0): s.r.world(n, q)[0]; sh = s.B['sh']
        return {'pel': [(J('pel', (0, .06, 0)), J('pel', (0, -.03, -.05)), .12), (J('pel', (0, .06, 0)), J('pel', (0, -.03, .05)), .12)], 'sp': [(J('sp', (0, .02, 0)), J('sp', (0, .13, 0)), .1)], 'ch': [(J('ch', (0, .02, 0)), J('ch', (0, .27, 0)), .12), (J('ch', (0, .22, 0)), J('ch', (0, .225, -sh * .55)), .06), (J('ch', (0, .22, 0)), J('ch', (0, .225, sh * .55)), .06)],
            'hd': [(J('hd', (0, .04, 0)), J('hd', (0, .16, 0)), .07)], **{k: [(J(k), J(e), .045)] for k, e in (('sl', 'el'), ('sr', 'er'), ('el', 'handL'), ('er', 'handR'))}, **{h: [(J(h), J(h, (0, -.09, 0)), .03)] for h in ('handL', 'handR')},
            **{k: [(J(k, (0, -.03, 0)), J(e), .06)] for k, e in (('hl', 'kl'), ('hr', 'kr'), ('kl', 'al'), ('kr', 'ar'))}, **{k: [(J(k), J(k, (.12, -.05, 0)), .04)] for k in ('al', 'ar')}, 'tail': [(J('tail'), J('tail', (0, -.3, 0)), .03)], 'wp': [(J('wp'), J('wp', (.5, 0, 0)), .03)]}
    def build(s, folder, only=None):
        names = s.r.names; seg = s.bones(); total = 0
        for grp in dict.fromkeys(P['group'] for P in s.parts):
            if only and grp not in only: continue
            mine = [P for P in s.parts if P['group'] == grp]; body = [P for P in s.parts if P['group'] in ('kopf0', 'hals', 'arme', 'torso', 'haende') and P['cover'] and P['group'] != grp and not (grp.startswith('kopf') and P['group'].startswith('kopf'))]
            V, N, C, M, I, W, T = [], [], [], [], [], [], []; base = 0
            for n, P in enumerate(mine):
                v, t = mesh(P['f'], P['b'], P['h'])
                if not len(t): print('  leer:', grp, n, P['color']); continue
                v, t = simplify(v, t, int(P['tris'] * QUALITY)); g = grad(P['f'], v); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); flip = np.sum(fn * g[t].mean(1), 1) < 0; t[flip] = t[flip][:, ::-1]
                cover = np.full(len(v), 9.)
                for m, Q in enumerate(mine):
                    if m == n or not Q['cover']: continue
                    lo, hi = Q['b']; near = np.all((v > lo - .02) & (v < hi + .02), 1)
                    if near.any(): cover[near] = np.minimum(cover[near], Q['f'](v[near]))
                t = t[~(cover < -.0045)[t].all(1)]; used = np.unique(t); mp = -np.ones(len(v), int); mp[used] = np.arange(len(used)); v, g, t = v[used], g[used], mp[t]
                if not len(t): continue
                col = np.tile(hexc(P['color']) if P['zone'] else hexc(P['color']) ** 2.2, (len(v), 1))
                if P['tint']: col = P['tint'](v, col)
                if P['var']: col *= (1 + P['var'] * (noise(v, 42, n) + .7 * noise(v, 190, n + 9)))[:, None]
                occ = np.zeros(len(v))
                for d, w in ((.012, .4), (.035, .4), (.08, .35)):
                    q = v + g * d; m = np.full(len(v), d)
                    for Q in mine + (body if grp != 'waffe' else []):
                        lo, hi = Q['b']; near = np.all((q > lo - d) & (q < hi + d), 1)
                        if near.any(): m[near] = np.minimum(m[near], Q['f'](q[near]))
                    occ += w * np.clip(d - m, 0, d * 1.6) / d
                if P['glow'] < .5: col *= np.clip(1 - occ * .72, .22, 1)[:, None]
                use = P['bones'] or [b for b in names if b not in ('tail', 'wp')]; D = np.stack([np.min([segdist(v, a, b) - r for a, b, r in seg[b_]], 0) for b_ in use], 1); w = np.maximum(1 - (D - D.min(1, keepdims=True)) / .062, 0) ** 2
                if set(use) == {'pel', 'hl', 'hr'}: u = np.clip((.99 - v[:, 1]) / .3, 0, 1) * .82; side = np.clip(.5 + v[:, 2] / .16, 0, 1); w = np.stack([1 - u, u * (1 - side), u * side], 1)
                o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); idx = np.array([names.index(b) for b in use])[o]
                if ww.shape[1] < 4: z = 4 - ww.shape[1]; ww = np.pad(ww, ((0, 0), (0, z))); idx = np.pad(idx, ((0, 0), (0, z)))
                ww = ww / ww.sum(1, keepdims=True); q = np.round(ww * 255); q[:, 0] += 255 - q.sum(1)
                V.append(v); N.append(g); C.append(np.clip(col, 0, 1) if P['zone'] else np.clip(col, 0, 1) ** (1 / 2.2)); M.append(np.tile([P['rough'] * 255, P['metal'] * 255, P['glow'] * 255, P['zone']], (len(v), 1))); I.append(idx); W.append(q); T.append(t + base); base += len(v)
            V, N, C, M, I, W, T = map(np.concatenate, (V, N, C, M, I, W, T)); lo, hi = V.min(0), V.max(0); sc = (hi - lo) / 65535
            head = json.dumps(dict(n=len(V), t=len(T), lo=lo.round(6).tolist(), sc=sc.tolist())).encode(); head += b' ' * (-len(head) % 4)
            buf = [np.round((V - lo) / sc).astype('<u2'), np.round(N * 127).astype('i1'), np.round(C * 255).astype('u1'), np.round(M).astype('u1'), I.astype('u1'), W.astype('u1')]
            pad4 = lambda a: np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1); data = struct.pack('<I', len(head)) + head + b''.join(pad4(a).tobytes() if a.shape[1] == 3 else a.tobytes() for a in buf) + T.astype('<u2' if len(V) < 65536 else '<u4').tobytes()
            os.makedirs(os.path.join(OUT, folder), exist_ok=True); open(os.path.join(OUT, folder, grp + '.bin'), 'wb').write(data); total += len(zlib.compress(data)); print(f'{folder}/{grp:12} {len(T):6} Dreiecke {len(zlib.compress(data)) // 1024:4} KB')
        json.dump(dict(names=names, joints={k: [p, list(q)] for k, (p, q) in s.joints.items()}, bind=s.bind), open(os.path.join(OUT, folder, 'gelenke.json'), 'w')); print(folder, 'zusammen', total // 1024, 'KB')
