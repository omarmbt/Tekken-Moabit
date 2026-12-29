# Zuschauer: acht sparsame Leute in fertiger Haltung, dazu sechs mit hängenden Armen als Passanten für die offene Welt (passanten.bin), x = seitlich, y = oben, z = vorn. Ergebnis: assets/figuren/leute.bin
# Farbplätze: 0 fest, 1 Haut, 2 Oberteil, 3 Hose, 4 Haar, 5 Akzent (Tuch, Mütze). aufruf: python3 tools/figuren/leute.py
import gzip
import json, os, struct
import numpy as np
from sdf import *
A = np.array

def wrinkle(p, s=1):  # Falten im Stoff
    return .0045 * s * (np.sin(p[:, 1] * 62 + p[:, 0] * 25) * np.sin(p[:, 0] * 31 - p[:, 1] * 17 + p[:, 2] * 40) + .6 * np.sin(p[:, 1] * 105 + p[:, 2] * 60 - p[:, 0] * 45))
def cloth(f, s=1): g = lambda p: f(p) + wrinkle(p, s); g.b = (f.b[0] - .01, f.b[1] + .01); return g
def cutby(f, *hs): g = lambda p: np.maximum.reduce([f(p)] + [h(p) for h in hs]); g.b = f.b; return g

class Mensch:
    def __init__(s): s.P = []
    def add(s, f, slot, col, tris, h=.011, arm=None):
        v, t = mesh(f, f.b, h); v, t = simplify(v, t, tris); n = grad(f, v, .006); ao = np.clip(.5 + .5 * np.minimum(f(v + n * .05) / .05, 1), .25, 1); c = np.array([int(col[i:i+2], 16) for i in (1, 3, 5)], float) if slot == 0 else np.full(3, 128.)
        s.P.append((v, n, np.clip(c * (.45 + .55 * ao)[:, None], 0, 255), np.full(len(v), slot), np.zeros(len(v)) if arm is None else arm(v), t))

def person(top='hoodie', hair='kurz', fem=False, L=((.27, 1.16, .02), (.22, .93, .13)), R=None, beard=False, coat=False, phone=False, hood=False, mouth=True, stance=.1):
    s = Mensch(); R = R or L; sw = .165 if fem else .195; sy = 1.415; raised = lambda e: e[1] > sy
    # Beine und Schuhe
    legs = []
    for q in (-1, 1): hip, kn, an = A([q * .085, .88, 0]), A([q * (.095 + stance * .2), .49, .03 if q > 0 else .015]), A([q * (.1 + stance * .5), .09, -.02]); legs += [cone(hip, kn, .092 if fem else .088, .062), cone(kn, an, .064, .053)]
    legs.append(ell((0, .93, -.01), (.165 if fem else .155, .12, .115))); s.add(cloth(union(legs, .03), 1.3), 3, '', 330)
    for q in (-1, 1): x = q * (.1 + stance * .5); s.add(cutby(union([ell((x + q * .012, .05, .055), (.05, .05, .135)), cone((x, .05, -.02), (x, .13, -.02), .053)], .03), half((0, -1, 0), 0)), 0, '#e6e2da' if not beard else '#26262b', 70, .012)
    # Rumpf mit Oberteil
    low = .52 if coat else .9; T = [ell((0, 1.24, .005), (.155 if fem else .172, .24, .115)), ell((0, 1.38, -.005), (sw, .085, .095)), cone((0, 1.0, 0), (0, 1.12, 0), .125, .125)]
    if fem: T += [ell((q * .062, 1.27, .075), (.062, .066, .058)) for q in (-1, 1)]
    if coat: T.append(cone((0, low, 0), (0, 1.0, 0), .205, .14))
    T.append(cone((0, 1.40, -.01), (0, 1.475, -.005), .1, .062)); body = [cutby(union(T, .05), half((0, -1, 0), -low))]; body[0].b = union(T, .05).b
    if top == 'hoodie': body += [torus((0, 1.475, -.045), .083, .036, 1, (1, .9, 1)), ell((0, 1.42, -.115), (.105, .085, .05)), box((0, 1.07, .125), (.1, .055, .02), .015)]
    if top == 'jacke': body += [torus((0, 1.475, -.005), .072, .021), torus((0, .925, 0), .13, .03, 1, (1.1, 1, .85))]
    s.add(cloth(union(body, .02)), 2, '', 430 if not coat else 520)
    if top == 'jacke': s.add(box((0, 1.2, .112), (.006, .25, .012), .002), 0, '#8a8d95', 12, .005)
    # Arme
    for q, (el, ha) in ((-1, L), (1, R)):
        el, ha = A([q * el[0], *el[1:]]), A([q * ha[0], *ha[1:]]); sh = A([q * sw * 1.02, sy - .015, -.005]); d = (ha - el) / np.linalg.norm(ha - el); mask = (lambda v, sh=sh: np.clip((np.linalg.norm(v - sh, axis=1) - .05) / .1, 0, 1)) if raised(ha) or L is AB else None
        s.add(cloth(union([cone(sh, el, .066 if not fem else .055, .053 if not fem else .046), cone(el, ha - d * .05, .054 if not fem else .046, .043 if not fem else .038), torus(ha - d * .06, .0, .043, 1)], .02), 1.2), 2, '', 190, arm=mask)
        s.add(union([ell(ha + d * .02, (.036, .042, .034)), cone(ha + d * .03, ha + d * .075, .024, .018), cone(ha + A([-q * .03, .0, .01]), ha + A([-q * .034, 0, .02]) + d * .035, .013, .011)], .02), 1, '', 74, .009, mask)
    # Hals und Kopf
    k = .93 if fem else 1; hd = lambda x, y, z: (x * k, 1.62 + (y - .1) * k, z * k)
    face = [ell(hd(0, .125, -.012), (.077 * k, .098 * k, .094 * k)), ell(hd(0, .058, .022), ((.05 if fem else .058) * k, .056 * k, .064 * k)), cone(hd(0, .1, .083), hd(0, .068, .098), .009, .0145), cone((0, 1.44, -.012), hd(0, .05, -.012), .05 if fem else .058, .048 if fem else .056)] + [ell(hd(q * .079, .09, -.01), (.012, .026, .018)) for q in (-1, 1)] + [ell(hd(q * .034, .112, .072), (.027, .009, .012)) for q in (-1, 1)]
    s.add(union(face, .022), 1, '', 420, .0072)
    for q in (-1, 1): s.add(ell(hd(q * .031, .094, .0745), (.0155, .0085, .008)), 0, '#e4ddd6', 20, .0045); s.add(ell(hd(q * .031, .094, .0815), (.0075, .0085, .0045)), 0, '#120c0a', 16, .004); s.add(ell(hd(q * .033, .117, .0835), (.021, .0045, .006), (0, 0, q * 7)), 4, '', 20, .004)
    s.add(ell(hd(0, .031 if mouth else .036, .083), (.021, .0125 if mouth else .004, .008)), 0, '#4a1414' if mouth else '#8a4a40', 24, .004)
    if beard: s.add(cutby(union([ell(hd(0, .036, .026), (.064, .05, .066)), ell(hd(0, .052, .085), (.03, .006, .012))], .01), lambda p: (p[:, 1] - 1.62 + (.02 + .05 * np.clip((p[:, 2]) / .08, 0, 1))) * .8 * 1.0 - .0 if False else p[:, 1] - 1.59 - .035 * np.clip(1 - p[:, 2] / .06, 0, 1)), 4, '', 110, .007)
    cap = lambda r, y0, z0: cutby(ell(hd(0, .135, -.02), (.086 * k * r, .103 * k * r, .102 * k * r)), lambda p: -(p[:, 1] - 1.62 - y0 + (p[:, 2] - z0) * -.9), )
    if hair == 'kurz': s.add(union([cap(1.04, .035, .075), ell(hd(0, .215, .035), (.06, .024, .05))], .02), 4, '', 170, .009)
    if hair == 'locken': r = np.random.RandomState(3); s.add(union([cap(1.03, .035, .08)] + [ell(hd(np.sin(a) * .07 * m, .15 + .075 * (1 - m) + r.rand() * .02, -.02 + np.cos(a) * .075 * m), (.032, .03, .032)) for m in (1, .55) for a in np.arange(0, 6.2, .8)], .012), 4, '', 330, .009)
    if hair == 'lang': s.add(union([cap(1.06, .035, .078), ell((0, 1.5, -.09), (.088, .2, .042))] + [cone(hd(q * .072, .15, .02), (q * .088, 1.4, .035), .026, .016) for q in (-1, 1)], .03), 4, '', 260, .009)
    if hair == 'dutt': s.add(union([cap(1.04, .035, .078), ell(hd(0, .215, -.095), (.045, .042, .042))], .015), 4, '', 190, .009)
    if hair == 'tuch':
        op = ell(hd(0, .088, .09), (.058, .078, .085)); w = union([ell(hd(0, .12, -.02), (.094, .115, .112)), ell((0, 1.49, .005), (.1, .075, .09)), ell((0, 1.41, .045), (.13, .085, .085))], .04); g = lambda p: np.maximum(w(p) + wrinkle(p, .8), -op(p)); g.b = w.b; s.add(g, 5, '', 420, .009)
    if hair == 'cap': s.add(cap(1.02, .04, .0), 4, '', 110, .009); s.add(union([cap(1.1, .115, .1), cutby(ell(hd(0, .142, .1), (.075, .012, .085)), half((0, 0, -1), -.02))], .008), 5, '', 170, .009)
    if hair == 'muetze': w = cap(1.12, .03, .078); g = lambda p: w(p) + .002 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 42); g.b = w.b; s.add(union([g, torus(hd(0, .14, -.015), .088, .014, 1, (1, 1.6, 1.1))], .01), 5, '', 230, .009)
    if phone: s.add(box((0, 1.64, .33), (.038, .075, .005), .004), 0, '#14151a', 24, .01, lambda v: np.ones(len(v)))
    return s.P

UP = lambda x, z=.03: ((x, 1.58, z + .02), (x + .03, 1.86, z + .03))
FLAG = ((.285, 1.62, .04), (.31, 1.9, .05)); DOWN = ((.25, 1.16, -.01), (.235, .93, .1))
LEUTE = [ # Haltung, Fahne in der rechten Hand?
    (dict(top='hoodie', hair='kurz', L=UP(.27), R=UP(.3, .07)), 0), (dict(top='jacke', hair='kurz', beard=True, L=((.27, 1.17, .08), (-.06, 1.18, .19)), R=((.27, 1.17, .08), (-.06, 1.13, .2)), mouth=False), 0),
    (dict(top='jacke', hair='lang', fem=True, L=((.23, 1.2, .1), (.03, 1.32, .27)), R=((.23, 1.2, .1), (.03, 1.34, .27))), 0), (dict(top='shirt', hair='tuch', fem=True, coat=True, L=DOWN, R=FLAG), 1),
    (dict(top='hoodie', hair='cap', L=((.23, 1.27, .17), (.045, 1.58, .32)), R=((.23, 1.27, .17), (.045, 1.58, .32)), phone=True, mouth=False), 0), (dict(top='jacke', hair='muetze', beard=True, L=DOWN, R=FLAG), 1),
    (dict(top='hoodie', hair='dutt', fem=True, L=UP(.24), R=FLAG), 1), (dict(top='jacke', hair='locken', L=((.26, 1.25, .1), (.1, 1.5, .16)), R=((.26, 1.25, .1), (.1, 1.5, .16))), 0)]
AB = ((.225, 1.15, -.01), (.225, .92, .05)) # Passanten: Arme und Beine schwingt der Grafikchip (js/render/passanten.js)
GEHER = [(dict(L=AB, R=AB, mouth=False, stance=.0, **k), 0) for k in (dict(top='hoodie', hair='kurz'), dict(top='jacke', hair='lang', fem=True), dict(top='jacke', hair='muetze', beard=True), dict(top='shirt', hair='dutt', fem=True), dict(top='jacke', hair='locken', coat=True), dict(top='hoodie', hair='cap'))]
for name, L_ in (('leute.bin', LEUTE), ('passanten.bin', GEHER)):
    out, blob, o = [], b'', 0
    for kw, flag in L_:
        P = person(**kw); n = sum(len(p[0]) for p in P); v = np.concatenate([p[0] for p in P]); nn = np.concatenate([p[1] for p in P]); c = np.concatenate([p[2] for p in P]); sl = np.concatenate([p[3] for p in P]); ar = np.concatenate([p[4] for p in P]); t, b = [], 0
        for p in P: t.append(p[5][:, ::-1] + b); b += len(p[0])
        t = np.concatenate(t); V = np.zeros((n, 4), np.int16); V[:, :3] = np.round(v * 10000); V[:, 3] = np.round(ar * 1000); N = np.zeros((n, 4), np.int8); N[:, :3] = np.round(nn * 127); C = np.zeros((n, 4), np.uint8); C[:, :3] = c; C[:, 3] = sl
        T = t.astype(np.uint16).tobytes(); T += b'\0' * (-len(T) % 4); out.append({'n': n, 't': len(t), 'flag': flag, 'fem': int(kw.get('fem', False))}); blob += V.tobytes() + N.tobytes() + C.tobytes() + T; print(kw['hair'], n, len(t))
    h = json.dumps(out).encode(); h += b' ' * (-len(h) % 4); open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/figuren/' + name), 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob, 9, mtime=0)); print(len(blob))
