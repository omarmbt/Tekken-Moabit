# Löwe und Löwin für die Löwenhöhle: ein Netz mit Knochen, z zeigt nach vorn. Ergebnis: assets/figuren/loewe.bin
# Aufbau: Länge des Kopfteils (uint32), JSON [{n, t}], dann je Form pos i16x4 (geteilt durch scale), nor i8x4, col u8x4, bone u8x4, weight u8x4, tri u16. Aufruf: python3 tools/figuren/loewe.py
import gzip
import json, os, struct
import numpy as np
from sdf import *
A = np.array; SCALE = 12000
J = {'huefte': (0, .90, -.52), 'mitte': (0, .94, -.12), 'brust': (0, .95, .28), 'hals': (0, 1.04, .5), 'kopf': (0, 1.22, .8), 'kiefer': (0, 1.18, .9), 'schwanz1': (0, .96, -.76), 'schwanz2': (0, .7, -.98), 'schwanz3': (0, .42, -1.08)}
for s, q in (('l', 1), ('r', -1)):
    J |= {'v1' + s: (q * .15, .86, .36), 'v2' + s: (q * .165, .52, .28), 'v3' + s: (q * .165, .22, .35), 'v4' + s: (q * .165, .07, .37), 'h1' + s: (q * .14, .86, -.5), 'h2' + s: (q * .165, .54, -.34), 'h3' + s: (q * .165, .3, -.64), 'h4' + s: (q * .165, .07, -.58)}
NAMES = list(J); P = {k: A(v, float) for k, v in J.items()}
SEG = {'huefte': ('huefte', 'mitte'), 'mitte': ('mitte', 'brust'), 'brust': ('brust', 'hals'), 'hals': ('hals', 'kopf'), 'schwanz1': ('schwanz1', 'schwanz2'), 'schwanz2': ('schwanz2', 'schwanz3')}
for s in 'lr':
    for a in 'vh':
        for i in (1, 2, 3): SEG[f'{a}{i}{s}'] = (f'{a}{i}{s}', f'{a}{i+1}{s}')
def seg(n):
    if n == 'kopf': return P['kopf'], A([0, 1.22, 1.05])
    if n == 'kiefer': return P['kiefer'], A([0, 1.13, 1.05])
    if n == 'schwanz3': return P[n], A([0, .2, -1.16])
    if n[1:2] == '4': return P[n], P[n] + A([0, -.02, .08])
    return P[SEG[n][0]], P[SEG[n][1]]
def weights(v, only=None):
    D = np.full((len(v), len(NAMES)), 9.)
    for i, n in enumerate(NAMES):
        if only and n not in only: continue
        d = segdist(v, *seg(n)); w = {'huefte': .19, 'mitte': .2, 'brust': .22, 'hals': .16, 'kopf': .12}.get(n, .05); d = np.maximum(d - w, 0) + .035 + d * .12
        if n[-1] in 'lr' and n[0] in 'vh': d = d + np.maximum(0, .05 - v[:, 0] * (1 if n[-1] == 'l' else -1)) * 3
        if n in ('v1l', 'v1r', 'h1l', 'h1r'): d = d + np.maximum(0, v[:, 1] - .86) * 1.4
        if n == 'kiefer': d += 9
        D[:, i] = d
    W = 1 / D ** 2.3; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1); return o, w
hexa = lambda c: A([int(c[i:i+2], 16) for i in (1, 3, 5)], float)
def blend(a, b, k): k = np.clip(k, 0, 1)[:, None]; return a * (1 - k) + b * k

def lion(male):
    parts = []
    def put(f, tris, h, color, only=None):
        v, t = mesh(f, f.b, h); v, t = simplify(v, t, tris); n = grad(f, v, .005); ao = np.clip(.45 + .55 * np.minimum(f(v + n * .06) / .06, 1), .3, 1); c = color(v, n) if callable(color) else np.tile(hexa(color), (len(v), 1)); parts.append((v, n, np.clip(c * (.5 + .5 * ao)[:, None], 0, 255), *weights(v, only), t))
    fur, light, dark = hexa('#c47e2c' if male else '#cf8f3e'), hexa('#ecca92'), hexa('#7a4a20')
    body = [ell((0, .85, .24), (.2, .28, .33)), ell((0, .84, -.1), (.185, .235, .42)), ell((0, .89, -.5), (.175, .22, .27)), ell((0, 1.03, .3), (.12, .1, .2)), cone((0, .98, .4), (0, 1.25, .84), .165, .108)]
    for q in (-1, 1):
        s = 'l' if q > 0 else 'r'; p = lambda k: P[k + s]
        body += [ell((q * .15, .76, .33), (.085, .2, .13), (8, 0, 0)), cone(p('v1'), p('v2'), .088, .068), cone(p('v2'), p('v3'), .064, .047), cone(p('v3'), p('v4'), .047, .05), ell((q * .165, .052, .41), (.068, .05, .095))]
        body += [ell((q * .145, .73, -.47), (.09, .2, .17), (-16, 0, 0)), cone(p('h1'), p('h2'), .11, .078), cone(p('h2'), p('h3'), .068, .04), cone(p('h3'), p('h4'), .042, .044), ell((q * .165, .048, -.53), (.062, .046, .092))]
        body += [cone((q * (.165 + d), .035, .44), (q * (.165 + d), .034, .49), .023) for d in (-.04, 0, .04)] + [cone((q * (.165 + d), .033, -.49), (q * (.165 + d), .032, -.45), .021) for d in (-.037, 0, .037)]
    def coat(v, n): c = blend(np.tile(fur, (len(v), 1)), light, (.72 - v[:, 1]) * 2.4 * (n[:, 1] < -.2) + (-n[:, 1] - .45) * 1.2); c = blend(c, dark, (n[:, 1] - .72) * 1.2 * (v[:, 1] > .9)); return c * (1 + .05 * np.sin(v[:, 2] * 40 + v[:, 1] * 23) * np.sin(v[:, 0] * 31))[:, None]
    B = union(body, .055); g = lambda p: np.maximum(B(p), -p[:, 1] + .002); g.b = B.b; put(g, 2300, .017, coat)
    tail = union([cone(P['schwanz1'] + A([0, -.02, .06]), P['schwanz2'], .042, .03), cone(P['schwanz2'], P['schwanz3'], .03, .024), cone(P['schwanz3'], (0, .3, -1.12), .024, .022)], .02); put(tail, 150, .013, coat, ('schwanz1', 'schwanz2', 'schwanz3', 'huefte')); put(ell((0, .22, -1.15), (.045, .11, .05), (12, 0, 0)), 70, .014, '#4a2c18', ('schwanz3',))
    # Kopf
    hd = [ell((0, 1.27, .86), (.118, .112, .14)), ell((0, 1.215, 1.0), (.072, .058, .115)), cone((0, 1.32, .92), (0, 1.262, 1.07), .046, .036)] + [ell((q * .07, 1.225, .92), (.062, .062, .085)) for q in (-1, 1)] + [ell((q * .034, 1.196, 1.065), (.042, .036, .046)) for q in (-1, 1)] + [ell((q * .055, 1.325, .95), (.042, .022, .035)) for q in (-1, 1)]
    ears = [ell((q * .105, 1.375, .82), (.044, .055, .024), (0, q * 25, q * -24)) for q in (-1, 1)]
    def face(v, n): c = blend(np.tile(fur, (len(v), 1)), light, (1.228 - v[:, 1]) * 16 + (v[:, 2] - 1.02) * 5 - np.maximum(0, v[:, 1] - 1.25) * 40); c = blend(c, light, .8 * (np.abs(np.abs(v[:, 0]) - .05) < .035) * (np.abs(v[:, 1] - 1.31) < .012) * (v[:, 2] > .94)); c = blend(c, dark, (np.abs(v[:, 1] - 1.176) < .008) * (v[:, 2] > .98) * .9); return blend(c, hexa('#5a3820'), (np.abs(v[:, 0]) > .085) * (v[:, 1] > 1.36) * (n[:, 2] < 0) * .8)
    put(union(hd + ears, .025), 950, .0095, face, ('kopf',))
    put(union([ell((0, 1.158, .985), (.05, .028, .085)), ell((0, 1.156, 1.042), (.034, .028, .028))], .02), 130, .009, lambda v, n: blend(np.tile(light * .8 + fur * .2, (len(v), 1)), hexa('#5a2420'), (n[:, 1] - .5) * 3), ('kiefer',)); parts[-1] = (*parts[-1][:3], np.full((len(parts[-1][0]), 4), NAMES.index('kiefer')) * A([1, 0, 0, 0]), np.tile([255, 0, 0, 0], (len(parts[-1][0]), 1)), parts[-1][5])
    put(union([ell((0, 1.258, 1.108), (.034, .02, .018)), ell((0, 1.243, 1.108), (.016, .02, .014))], .01), 60, .006, '#2c1a18', ('kopf',))
    for q in (-1, 1):
        put(ell((q * .056, 1.291, .983), (.025, .016, .014), (0, q * 18, q * 10)), 40, .005, '#1c1210', ('kopf',)); put(ell((q * .057, 1.292, .991), (.0165, .0125, .011), (0, q * 18, 0)), 34, .0035, '#ffbe3a', ('kopf',)); put(ell((q * .057, 1.292, 1.0005), (.0055, .0095, .004)), 20, .0025, '#120a08', ('kopf',))
        put(cone((q * .032, 1.18, 1.07), (q * .032, 1.138, 1.075), .011, .004), 26, .004, '#f4ecd8', ('kopf',))
    if male:
        rnd = np.random.RandomState(4); M = [ell((0, 1.18, .7), (.245, .27, .17)), ell((0, 1.34, .74), (.17, .125, .13)), ell((0, 1.0, .5), (.27, .3, .22)), ell((0, 1.1, .36), (.2, .17, .27)), ell((0, .7, .52), (.14, .18, .15))]
        for ring, (y, z, r, l) in enumerate(((1.25, .84, .175, .1), (1.2, .75, .25, .14), (1.1, .62, .285, .17), (.97, .48, .285, .17))):
            for k in range(13 if ring else 11):
                a = k / (13 if ring else 11) * 2 * np.pi + ring * .3; d = A([np.sin(a), np.cos(a), 0]); p = A([0, y, z]) + d * r * (A([.95, 1.1, 1]) if ring else 1); M.append(cone(p, p + d * l * rnd.uniform(.7, 1.1) * .62 + A([0, -.05, -l * .8]), .05 if ring else .036, .012))
        W = union(M, .035); cut = ell((0, 1.245, 1.02), (.122, .13, .17)); g = lambda p: np.maximum(W(p) + .006 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 1.12) * 26 + p[:, 2] * 18), -cut(p)); g.b = W.b
        put(g, 1900, .0165, lambda v, n: blend(blend(np.tile(hexa('#a85a1c'), (len(v), 1)), hexa('#4a2614'), (.86 - v[:, 2]) * 3.2), hexa('#26140c'), (.95 - v[:, 1]) * 2 + .22 * np.sin(np.arctan2(v[:, 0], v[:, 1] - 1.12) * 26)), ('kopf', 'hals', 'brust'))
    o = 0; out = [[] for _ in range(6)]
    for v, n, c, b, w, t in parts:
        for l, x in zip(out, (v, n, c, b, w, t[:, ::-1] + o)): l.append(x)
        o += len(v)
    return [np.concatenate(l) for l in out]

head, blob_ = [], b''
for male in (True, False):
    v, n, c, b, w, t = lion(male); k = len(v); pad = lambda a, ty: np.concatenate([a, np.zeros((k, 1))], 1).astype(ty).tobytes()
    head.append({'n': k, 't': len(t)}); raw = pad(np.round(v * SCALE), '<i2') + pad(np.round(n * 127), 'i1') + pad(np.round(c), 'u1') + b.astype('u1').tobytes() + w.astype('u1').tobytes() + t.astype('<u2').tobytes(); blob_ += raw + b'\0' * (-len(raw) % 4)
h = json.dumps({'scale': SCALE, 'joints': {k: [round(x, 4) for x in v] for k, v in J.items()}, 'forms': head}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/figuren/loewe.bin'); open(out, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob_, 9, mtime=0)); print(head, os.path.getsize(out) // 1024, 'KB')
