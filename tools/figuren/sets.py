# Komplette Sets für den Shop: je ein Outfit und die Kopfbedeckung dazu. Eigene Entwürfe, keine fremden Zeichen, Namen oder Schriftzüge.
# Umayyaden-Krieger und Sultansgarde sind an echte Rüstungen angelehnt: Kettenhemd, Lamellen und weißer Umhang, Spiegelpanzer, Pluderhose und spitzer Helm.
from figuren import *
GOLD, STEEL, DSTEEL, LEATHER = '#d9a441', '#b9c0cc', '#5b6270', '#4a2f22'
INK, CREAM = '#20222e', '#e9e2d2'

def tail(s, col, x, z, L_=.2, bones=('pel', 'hl', 'hr')):  # zwei lose Enden einer Schärpe
    s.add(s.r.on('pel', union([ell((x, .035, z), (.022, .028, .034)), cone((x, .02, z + .012), (x + .03, -L_, z + .045), .013, .023), cone((x, .02, z - .012), (x + .022, -L_ * .75, z - .04), .013, .021)], .01)), col, .005, .9, tris=800, bones=list(bones), cover=False)
def sash(s, col, y=.995, w=.045, t=.034):
    b = union(s.g['torso'], .035); f = s.cloth(b, t, lambda p: np.abs(p[:, 1] - y - p[:, 0] * .06) - w); g = lambda p: f(p) - .0045 * np.sin((p[:, 1] + .25 * p[:, 2] * np.sign(p[:, 0])) * 190); g.b = f.b; s.add(g, col, .006, .92, tris=1500, bones=['pel', 'sp'])
def disc(s, f, col, trim, y, r, t, side=1, glow=True):  # runde Scheibe, die sich an den Oberkörper schmiegt
    b = union(s.g['torso'], .05); R = lambda p: np.hypot(p[:, 2], p[:, 1] - y); at = lambda p: np.maximum(.02 - p[:, 0] * side, t - .014 - b(p))
    d = lambda p: np.maximum(b(p) - t - .004 * np.cos(R(p) * 210), np.maximum(R(p) - r, at(p))); d.b = (b.b[0] - t - .01, b.b[1] + t + .01); s.add(d, col, .0045, .25, .95, tris=1500, bones=['ch', 'sp'])
    e = lambda p: np.maximum(b(p) - t - .007, np.maximum(np.abs(R(p) - r) - .009, at(p))); e.b = d.b; s.add(e, trim, .0045, .35, .95, tris=1000, bones=['ch', 'sp'])
    if glow: c = lambda p: np.maximum(b(p) - t - .010, np.maximum(R(p) - .019, at(p))); c.b = d.b; s.add(c, '#ffffff', .004, .3, 0, 1, tris=250, bones=['ch', 'sp'])
MAIL = .52  # diese Rauheit zusammen mit Metall zeichnet der Grafikchip als Kettengeflecht (model.js)
def cape(s, col, trim, y1=.5, wide=.15):
    def shape(p, t): u = 1.46 - p[:, 1]; return np.maximum.reduce([np.abs(p[:, 0] + .168 + u * .16 + .014 * np.sin(p[:, 2] * 46) * np.clip(u * 3, 0, 1)) - t, np.abs(p[:, 2]) - wide - u * .16, p[:, 1] - 1.475, y1 - p[:, 1]]) * .85
    b = (np.array([-.36, y1 - .02, -.36]), np.array([-.1, 1.49, .36])); c = lambda p: shape(p, .007); c.b = b; s.add(c, col, .0085, .92, tris=2400, bones=['ch', 'pel'], cover=False)
    e = lambda p: np.maximum(shape(p, .010), np.minimum(p[:, 1] - y1 - .045, wide + (1.46 - p[:, 1]) * .16 - .03 - np.abs(p[:, 2]))); e.b = b; s.add(e, trim, .0075, .8, tris=1500, bones=['ch', 'pel'], cover=False)
def feather(a, d, up, L_, w, bend=.25):  # Feder: a = Kiel, d = Richtung, up = breite Seite
    a, d, up = (np.array(v, float) for v in (a, d, up)); d /= np.linalg.norm(d); up -= d * (up @ d); up /= np.linalg.norm(up); n = np.cross(d, up)
    def f(p): q = p - a; u = q @ d / L_; v = q @ up - bend * L_ * np.clip(u, 0, 1.2) ** 2; k = np.clip(u, 0, 1); W = w * np.sqrt(np.clip(np.sin(np.pi * np.clip(k * .93 + .05, 0, 1)), 0, 1)) + .0015; return np.maximum.reduce([np.abs(v) - W * (1 + .10 * np.sin(u * 60 + np.abs(v) * 300)), np.abs(q @ n) - .0042 - .002 * (np.abs(v) < .003), -u * L_, (u - 1) * L_]) * .8
    c = [a, a + d * L_, a + d * L_ + up * bend * L_ * 1.2]; f.b = (np.min(c, 0) - w - .02, np.max(c, 0) + w + .02); return f

def feet(s):  # nackte Unterschenkel und Füße mit Sandalen
    toe = lambda q: [ell((.150 - abs(i) * .008 - (i * q > 0) * i * q * .006, -.060, i * .0165), (.024, .013, .0095)) for i in (-2, -1, 0, 1, 2)]
    F = lambda q: [ell((.07, -.048, 0), (.092, .028, .040)), ell((.03, -.03, 0), (.06, .036, .034)), ell((-.012, -.042, 0), (.04, .036, .031)), cone((0, .06, 0), (0, -.02, 0), .037, .036)] + toe(q)
    al, ar = s.on('al', *F(-1)), s.on('ar', *F(1)); leg = union(s.g['shin'] + s.g['thigh'] + al + ar, .012); s.add(s.cloth(leg, 0, lambda p: p[:, 1] - .66), '@skin', .0048, .5, tris=4200, bones=['hl', 'hr', 'kl', 'kr', 'al', 'ar'], var=.03)
    so = lambda q: [ell((.07, -.082, 0), (.122, .016, .052)), box((-.02, -.082, 0), (.045, .014, .038), .010)]; s.add(union(s.on('al', *so(-1)) + s.on('ar', *so(1)), .02), '#6b4226', .0055, .85, tris=800, bones=['al', 'ar'], cover=False)
    foot = union(al + ar, .012)
    for k in ('l', 'r'):
        cut = s.local('a' + k, lambda q: np.maximum(np.minimum.reduce([np.abs(q[:, 0] - .098) - .013, np.abs(q[:, 1] - .012 + q[:, 0] * .25) - .010, np.maximum(np.abs(q[:, 2]) - .007, np.maximum(q[:, 0] - .1, .02 - q[:, 0]))]), np.abs(q[:, 2]) - .09)); s.add(s.cloth(foot, .0065, cut, k=.003), LEATHER, .0042, .6, tris=900, bones=['a' + k, 'k' + k], cover=False)

def sets(s):
    L, H, fem = s.local, s.headf, s.B['fem']; W = lambda a, b: b if fem else a; hd = lambda f: s.r.on('hd', f); torso = union(s.g['torso'], .035); TB = ['ch', 'sp', 'pel']
    # ---- Strohhut-Pirat: offene rote Weste mit Goldborte, Schärpe, kurze Hose mit hellem Aufschlag, Sandalen, Amulett ----
    s.cur = 'pirat'
    if fem: s.shirt(CREAM, .31, .014, .005, .95, 1.47)
    neck = lambda p: .088 - np.hypot((p[:, 1] - 1.555) * .85, p[:, 2]); gap = lambda p: np.where(p[:, 0] > -.01, W(.060, .056) + .05 * np.clip(p[:, 1] - 1.32, 0, 1) - np.abs(p[:, 2]) + .03 * np.clip(1.1 - p[:, 1], 0, 1), -9.); edge = lambda p: np.maximum.reduce([neck(p), gap(p), .955 - p[:, 1], np.minimum(W(.098, .086) - np.hypot((p[:, 0] + .012) * 1.25, p[:, 1] - 1.435), np.abs(p[:, 2]) - .105)])
    shell = lambda p: W(.010, .017) - torso(p); vest = lambda p: np.maximum(smax(torso(p) - W(.022, .030) - .005 * noise(p * np.array([1, .6, 1]), 50, 8), edge(p), .005), shell(p)); vest.b = (torso.b[0] - .04, torso.b[1] + .04); s.add(vest, '#a32a26', .0062, .92, tris=4200, bones=TB, cover=False)
    hem = lambda p: np.maximum.reduce([torso(p) - W(.027, .035), np.abs(edge(p) + .008) - .0085, shell(p) - .002]); hem.b = vest.b; s.add(hem, GOLD, .0052, .55, .5, tris=2600, bones=TB, cover=False)
    s.add(s.cloth(torso, W(.007, .020), lambda p: np.maximum(np.abs(np.abs(p[:, 2]) - np.clip((p[:, 1] - 1.295) * .42, 0, 1)) - .0035, np.maximum.reduce([1.29 - p[:, 1], p[:, 1] - 1.5, -p[:, 0]])), k=.002), LEATHER, .004, .7, tris=700, bones=['ch'], cover=False)
    s.add(s.cloth(torso, W(.013, .026), lambda p: np.maximum(np.hypot(p[:, 2], p[:, 1] - 1.275) - .025, -p[:, 0]), k=.003), GOLD, .0038, .3, .95, tris=500, bones=['ch'], cover=False); s.add(s.cloth(torso, W(.017, .030), lambda p: np.maximum(np.hypot(p[:, 2], p[:, 1] - 1.275) - .011, -p[:, 0]), k=.002), '#ffffff', .0035, .3, 0, 1, tris=200, bones=['ch'], cover=False)
    s.trousers('#1f4a4e', .034, .009, .585); legs = union(s.g['thigh'], .03); s.add(s.cloth(legs, .042, lambda p: np.abs(p[:, 1] - .598) - .026, .006, 62), '#d8c9a0', .0065, .92, tris=1100, bones=['hl', 'hr', 'kl', 'kr']); sash(s, '@second'); tail(s, '@second', .135, -.075, .24); s.bracers(LEATHER, GOLD, .014, -.135, -.215, glow=False); feet(s)
    # Strohhut mit ausgefranster Krempe, Band in der Hauptfarbe und Feder
    s.cur = 'federhut'; weave = lambda q: .0014 * np.sin(np.hypot(q[:, 0] + .012, q[:, 2]) * 700) + .0011 * np.sin(np.arctan2(q[:, 2], q[:, 0] + .012) * 90)
    def brim(q): R = np.hypot((q[:, 0] + .012) * .96, q[:, 2]); a = np.arctan2(q[:, 2], q[:, 0]); y = .2 - .10 * np.clip(R - .1, 0, 1) + .022 * np.clip(np.abs(q[:, 2]) - .13, 0, 1) * 8 + .006 * np.sin(a * 3) * np.clip((R - .12) * 9, 0, 1); return np.maximum.reduce([np.abs(q[:, 1] - y) - .0055 - weave(q), R - .212 - .005 * np.sin(a * 31) + .035 * np.exp(-((a - .75) / .07) ** 2), .088 - R]) * .85
    brim.b = (np.array([-.25, .15, -.23]), np.array([.23, .25, .23])); s.add(hd(brim), '#cfa450', .0045, .9, tris=3600, bones=['hd'], cover=False)
    crown = lambda q: np.maximum(ell((-.012, .2, 0), (.112, .098, .103))(q) - weave(q) * .6 - .0007 * np.sin(q[:, 1] * 620), .196 - q[:, 1]); crown.b = (np.array([-.14, .18, -.12]), np.array([.12, .31, .12])); s.add(hd(crown), '#d8b25e', .0045, .9, tris=2200, bones=['hd'], cover=False)
    band = lambda q: np.maximum(ell((-.012, .2, 0), (.117, .1, .108))(q), np.abs(q[:, 1] - .220) - .014); band.b = crown.b; s.add(hd(band), '@second', .0042, .8, tris=900, bones=['hd'], cover=False); s.add(hd(ell((.01, .222, .108), (.017, .017, .008))), GOLD, .0035, .3, .95, tris=250, bones=['hd'], cover=False)
    s.add(hd(feather((.01, .222, .112), (-.75, .62, .10), (-.5, -.8, .1), .20, .026, .3)), '@main*1.1', .0036, .85, tris=1100, bones=['hd'], cover=False)

    # ---- Funken-Ninja: kurze Jacke in der Hauptfarbe mit schrägem Verschluss, dunkle Schultern, Bandagen, Schriftrolle ----
    s.cur = 'funken'; s.shirt(INK, .62, .011, .0035, .95, 1.52); B_ = union(s.g['torso'] + s.g['upper'], .03); jc = lambda p: np.maximum.reduce([np.abs(p[:, 2]) - W(.37, .34), .885 - p[:, 1], neck(p) + .012])
    BJ = union(s.g['torso'] + s.g['upper'] + s.on('pel', ell((0, -.04, 0), (.125, .09, .165))), .03); jk = lambda p: smax(BJ(p) - .030 - .010 * np.clip(1.12 - p[:, 1], 0, .2) / .2 - .010 * np.clip((np.abs(p[:, 2]) - .2) / .15, 0, 1) - .0085 * noise(p * np.array([1, .6, 1]), 54, 31), jc(p), .006); jk.b = (B_.b[0] - .05, B_.b[1] + .05); s.add(jk, '@main', .0066, .92, tris=3600, bones=TB + ['sl', 'sr'])
    yoke = lambda p: smax(jk(p) - .004, 1.405 + .045 * np.cos(p[:, 2] * 16) * (np.abs(p[:, 2]) < .2) - p[:, 1], .004); yoke.b = jk.b; s.add(yoke, INK, .0066, .9, tris=2200, bones=TB + ['sl', 'sr'])
    zipl = lambda p: np.maximum.reduce([jk(p) - .007, np.abs(p[:, 2] - .075 + (1.42 - p[:, 1]) * .32) - .009, -p[:, 0]]); zipl.b = jk.b; s.add(zipl, '#f0e6cf', .0052, .7, tris=800, bones=TB)
    cuff = lambda p: np.maximum(jk(p) - .005, np.minimum(np.abs(np.abs(p[:, 2]) - W(.36, .33)) - .011, np.abs(p[:, 1] - .905) - .018)); cuff.b = jk.b; s.add(cuff, INK, .006, .85, tris=1300, bones=TB + ['sl', 'sr', 'el', 'er'])
    side = lambda p: np.maximum.reduce([jk(p) - .003, np.abs(p[:, 0] + .01) - .034 - .10 * np.clip(1.2 - p[:, 1], 0, 1), p[:, 1] - 1.34, np.abs(p[:, 2]) - .215]); side.b = jk.b; s.add(side, INK, .0066, .9, tris=1500, bones=TB)
    cn = union(s.g['neck'], .02); s.add(s.cloth(cn, .036, L('ch', lambda q: np.maximum(np.abs(q[:, 1] - .318) - .046, np.clip(q[:, 0], 0, 1) * .5 + q[:, 1] - .372)), .002, 60, 4), INK, .0052, .9, tris=1300, bones=['ch'])
    s.trousers('#2b2f40', .026, .008, .27); wrap = lambda p: .004 * np.sin((p[:, 1] + p[:, 0] * .12) * 260); th = union(s.g['thigh'], .02); sn = union(s.g['shin'], .02)
    for g, t, cut, n, bn in ((th, .040, lambda p: np.maximum(np.abs(p[:, 1] - .70) - .036, -p[:, 2]), 700, ['hr']), (sn, .037, lambda p: np.abs(p[:, 1] - .275) - .070, 1500, ['kl', 'kr'])): f = s.cloth(g, t, cut); w = lambda p, f=f: f(p) - wrap(p); w.b = f.b; s.add(w, CREAM, .0055, .92, tris=n, bones=bn)
    s.add(s.r.on('hr', union([box((.0, -.215, .098), (.045, .05, .018), .010), box((.0, -.182, .102), (.048, .022, .020), .008)], .003)), INK, .0045, .6, tris=500, bones=['hr'], cover=False)
    s.belt(INK, DSTEEL, 1.0, .026, .046, True); s.add(s.r.on('pel', union([box((-.170, .035, q * .085), (.022, .035, .032), .010) for q in (-1, 1)], .002)), LEATHER, .0048, .6, tris=600, bones=['pel'], cover=False)
    s.add(s.r.on('pel', cone((-.200, .098, -.105), (-.200, .098, .105), .029)), CREAM, .0048, .85, tris=500, bones=['pel'], cover=False); s.add(s.r.on('pel', union([cone((-.200, .098, q * .105), (-.200, .098, q * .125), .033) for q in (-1, 1)] + [cone((-.200, .098, -.012), (-.200, .098, .012), .032)], .001)), '@second', .0045, .6, tris=700, bones=['pel'], cover=False)
    s.bracers(INK, DSTEEL, .014, -.05, -.215); s.boots(INK, '#0f0e14', '#2b2f40', .2, .016)
    # Stirnband mit blanker Stahlplatte, drei schräge Kerben leuchten in der Farbe des Elements
    s.cur = 'funkenband'; yb = lambda q: q[:, 1] - .177 - q[:, 0] * .08; s.add(s.cloth(H, .0125, L('hd', lambda q: np.abs(yb(q)) - .0175)), INK, .0036, .88, tris=1000, bones=['hd'], cover=False)
    s.add(s.cloth(H, .0175, L('hd', lambda q: np.maximum.reduce([np.abs(yb(q)) - .0145, np.abs(q[:, 2]) - .046, -q[:, 0]])), k=.004), STEEL, .0030, .28, .95, tris=900, bones=['hd'], cover=False); s.add(s.cloth(H, .0195, L('hd', lambda q: np.maximum.reduce([np.min([np.abs(q[:, 2] - c - yb(q) * .5) for c in (-.014, 0, .014)], 0) - .0026, np.abs(yb(q)) - .009, -q[:, 0]])), k=.001), '#ffffff', .0022, .3, 0, 1, tris=350, bones=['hd'], cover=False)
    s.add(s.r.on('tail', union([ell((-.018, .012, 0), (.018, .016, .02)), cone((-.02, .005, -.006), (-.075, -.22, -.035), .013, .018), cone((-.02, .005, .006), (-.055, -.28, .026), .013, .018)], .008)), INK, .004, .88, tris=700, bones=['tail'], cover=False)

    # ---- Nachtfalkin (nur Frauen): weites dunkles Gewand, seitlich geschlitzt für Kicks, immer ganz bedeckt ----
    if fem:
        NIGHT, SOFT = '#181722', '#232130'; s.cur = 'nachtfalke'; s.shirt(NIGHT, .665, .018, .006, .95, 1.53); s.trousers(NIGHT, .020, .006, .17); s.parts[-1]['cover'] = False
        tun = s.cloth(torso, .030, lambda p: np.maximum.reduce([.96 - p[:, 1], np.abs(p[:, 2]) - .19, p[:, 1] - 1.51]), .006, 50, 12); s.add(tun, SOFT, .0066, .92, tris=2800, bones=TB + ['sl', 'sr'])
        bor = lambda p: np.maximum.reduce([tun(p) - .004, np.abs(p[:, 2] + .055 - (p[:, 1] - 1.0) * .30) - .0095, -p[:, 0]]); bor.b = tun.b; s.add(bor, '@main', .0054, .8, tris=900, bones=TB)
        s.skirt(NIGHT, .30, [(68, 26), (-68, 26)], .36, off=-.004, nf=9, folds=.009, r0=(.172, .206), thick=.010); s.parts[-1].update(tris=3000); s.skirt(SOFT, .27, [(0, 34), (180, 58)], .34, trim='@main', nf=11, folds=.010, r0=(.172, .206), thick=.010); s.parts[-2].update(tris=4600); sash(s, '@main', w=.040, t=.052); tail(s, '@main', .140, .070, .26)
        s.strap(LEATHER, (0, 1.05, -.13), (0, 1.47, .1), .014, .040); s.bracers('#2c2a3a', STEEL, .018, -.03, -.225); s.boots('#1f1d29', '#0f0e14', '#2c2a3a', .36, .018)
        # Niqab: nur die Augen sind frei, der Stoff fällt weich über Kinn, Schultern und Brust
        s.cur = 'niqab'; hj = union(s.on('hd', ell((-.02, .150, 0), (.114, .111, .098)), ell((-.012, .115, 0), (.075, .06, .106)), ell((-.01, .07, 0), (.095, .1, .090)), ell((-.075, .1, 0), (.06, .075, .065)), cone((.062, .088, 0), (.078, -.03, 0), .062, .074), cone((.02, .012, 0), (-.01, -.06, 0), .074, .094)) + s.on('ch', ell((.004, .262, 0), (.125, .074, .150)), ell((.045, .20, 0), (.112, .115, .122)), ell((-.045, .19, 0), (.1, .115, .130))), .035)
        slit = s.r.on('hd', lambda q: np.maximum(((np.abs(q[:, 1] - .1265 + np.abs(q[:, 2]) * .05) / .0245) ** 3 + (np.abs(q[:, 2]) / .072) ** 3 + 1e-9) ** (1 / 3) * .0245 - .0245, .035 - q[:, 0])); hb = s.r.on('hd', box((.09, .12, 0), (.07, .05, .08)))
        def fold(p): q = s.r.loc('hd', p); a = np.arctan2(q[:, 2], q[:, 0] + .02); lo = np.clip((.07 - q[:, 1]) / .09, 0, 1); return .0065 * np.sin(np.abs(a) * 9 + q[:, 1] * 22) * lo + .0026 * np.sin(q[:, 0] * 75 + q[:, 1] * 95) * (1 - lo) * (q[:, 1] > .15)
        veil = lambda p: smax(hj(p) - fold(p), -slit(p), .008); veil.b = hj.b
        up = lambda p: smax(veil(p), 1.485 + .03 * np.clip(-p[:, 0], 0, .1) * 9 - p[:, 1], .006); up.b = hj.b; s.add(up, NIGHT, .0046, .9, tris=4000, bones=['hd'], cover=False)  # Schleier hängt am Kopf, damit das Gesicht bei jeder Bewegung bedeckt bleibt
        low = lambda p: smax(veil(p) + .007, p[:, 1] - 1.585, .006); low.b = hj.b; s.add(low, NIGHT, .0052, .9, tris=2400, bones=['hd', 'ch'], cover=False)
        rim = lambda p: np.maximum(np.abs(slit(p) - .0035) - .0024, hj(p) - .0030); rim.b = hb.b; s.add(rim, '@main*.9', .0034, .7, tris=900, bones=['hd'], cover=False)
        s.add(s.r.on('ch', union([ell((.150, .165, 0), (.010, .017, .017)), ell((.146, .165, 0), (.008, .024, .024))], .002)), STEEL, .0034, .3, .95, tris=350, bones=['ch'], cover=False)

    # ---- Löwe von Damaskus: Krieger der Umayyadenzeit. Kettenhemd, Lamellenpanzer, weißer Umhang (Weiß war die Farbe der Umayyaden), Schwertgurt ----
    s.cur = 'damaskus'; WHITE = '#ece6d8'; IRON = '#8d95a3'; s.shirt(WHITE, .63, .012, .004, .95); s.trousers('#5a4632', .016, .006); s.parts[-1]['cover'] = False; BU = union(s.g['torso'] + s.g['upper'], .03); mf = s.cloth(BU, .020, lambda p: np.maximum.reduce([np.abs(p[:, 2]) - W(.42, .385), .95 - p[:, 1], p[:, 1] - 1.51 - np.abs(p[:, 2]) * .2])); s.add(mf, IRON, .0062, MAIL, .85, tris=3200, bones=TB + ['sl', 'sr', 'el', 'er'])
    s.cuirass('#7d6a48', GOLD, (1.08, 1.43), .032, W(.165, .148), lames=.046, metal=.9, rough=.36, neck=.112); s.pauldron('l', IRON, GOLD, W(1.18, 1.25), 2); s.pauldron('r', IRON, GOLD, W(1.18, 1.25), 2); disc(s, None, GOLD, '#f4e2b0', 1.325, .046, .046)
    s.skirt(IRON, .66, [(0, 180)], .30, folds=.004, r0=(.156, .19)); s.parts[-1].update(metal=.85, rough=MAIL); s.skirt(WHITE, .43, [(0, 44), (180, 60), (90, 30), (-90, 30)], .30, off=-.012, nf=13, trim='@main', thick=.009); s.parts[-2].update(tris=3200); s.strap('#7c2320', (0, 1.02, .135), (0, 1.47, -.1), .019, .044); s.belt('#7c2320', GOLD, 1.0, .030, .036, True)
    s.bracers(IRON, GOLD, .016, -.03, -.22, metal=.9, rough=.4); s.boots('#5a3a26', '#1d1815', GOLD, .43, plate=IRON); cape(s, WHITE, '@main', .46)
    # Spitzer Helm mit Turbanwicklung und Kettengeflecht um Hals und Nacken
    s.cur = 'turbanhelm'; hl = lambda q: np.maximum(np.hypot((q[:, 0] + .012) / 1.1, q[:, 2]) - .101 * np.sqrt(np.clip(1 - ((q[:, 1] - .16) / .155) ** 2, 0, 1)) - .0022 * np.cos(np.arctan2(q[:, 2], q[:, 0] + .012) * 8) ** 8, np.maximum(.17 - q[:, 1], q[:, 1] - .32)) * .8; hl.b = (np.array([-.14, .15, -.12]), np.array([.12, .33, .12])); s.add(hd(hl), STEEL, .0042, .3, .95, tris=1500, bones=['hd'], cover=False)
    s.add(hd(union([cone((-.012, .30, 0), (-.012, .322, 0), .021, .011), ell((-.012, .331, 0), (.012, .012, .012)), cone((-.012, .335, 0), (-.012, .385, 0), .007, .0015)], .004)), GOLD, .0036, .3, .95, tris=500, bones=['hd'], cover=False)
    def turban(q): a = np.arctan2(q[:, 2], q[:, 0] + .014); R = np.hypot((q[:, 0] + .014) / 1.12, q[:, 2]); y = q[:, 1] - .203 - q[:, 0] * .10; r = np.hypot((R - .097 + .25 * np.clip(y, 0, 1)) / .95, y / 1.55); return (r - .030 - .0050 * np.sin(np.abs(a) * 3.2 + y * 170)) * .7
    turban.b = (np.array([-.19, .13, -.15]), np.array([.17, .28, .15])); s.add(hd(turban), WHITE, .0046, .93, tris=3600, bones=['hd'], cover=False); s.add(hd(ell((.138, .207, 0), (.010, .015, .013))), '#ffffff', .003, .25, 0, 1, tris=200, bones=['hd'], cover=False); s.add(hd(ell((.134, .207, 0), (.009, .021, .019))), GOLD, .0032, .3, .95, tris=300, bones=['hd'], cover=False)
    av = union(s.on('hd', ell((-.02, .13, 0), (.110, .100, .094)), ell((-.02, .07, 0), (.092, .1, .088)), cone((.0, .012, 0), (-.015, -.06, 0), .078, .098)) + s.on('ch', ell((-.012, .262, 0), (.118, .066, .142))), .035); open_ = s.r.on('hd', ell((.115, .072, 0), (.108, .112, .070))); avf = lambda p: np.maximum.reduce([smax(av(p), -open_(p), .008), L('hd', lambda q: q[:, 1] - .19)(p)]); avf.b = av.b; s.add(avf, IRON, .0050, MAIL, .85, tris=2600, bones=['hd', 'ch'])

    # ---- Sultansgarde: osmanischer Krieger. Roter Kaftan mit Goldborte, Spiegelpanzer, Pluderhose, breite Schärpe mit Dolch ----
    s.cur = 'sultan'; RED = '#96202a'; s.shirt(RED, .63, .017, .005, .95, 1.52); sal = union(s.g['thigh'] + s.g['shin'] + s.on('pel', ell((-.01, -.05, 0), (.105, .12, .13)), ell((0, -.19, 0), (.085, .13, .10))), .06); s.add(s.cloth(sal, .056, lambda p: np.maximum(.335 - p[:, 1], p[:, 1] - .99), .012, 46, 14, .03), '#23406b', .0085, .93, tris=3000, bones=['pel', 'hl', 'hr', 'kl', 'kr'], cover=False)
    mv = s.cloth(torso, .026, lambda p: np.maximum.reduce([np.abs(p[:, 2]) - W(.178, .155), .99 - p[:, 1], neck(p) + .004, p[:, 1] - 1.52])); s.add(mv, IRON, .0062, MAIL, .85, tris=2800, bones=TB + ['sl', 'sr'])
    disc(s, None, '#c9ced8', GOLD, 1.29, W(.098, .088), .042); disc(s, None, '#c9ced8', GOLD, 1.29, W(.098, .088), .042, -1, False)
    for y in (1.07, 1.115): s.add(s.cloth(torso, .037, lambda p, y=y: np.maximum(np.abs(p[:, 1] - y) - .008, np.abs(p[:, 2]) - .085)), GOLD, .005, .4, .9, tris=500, bones=['sp', 'ch'])
    s.pauldron('l', '#c9ced8', GOLD, W(1.1, 1.18), 2, metal=.95, rough=.28); s.pauldron('r', '#c9ced8', GOLD, W(1.1, 1.18), 2, metal=.95, rough=.28); s.skirt(RED, .33, [(180, 66), (82, 34), (-82, 34)], .40, r0=(.190, .222), trim=GOLD, nf=12, folds=.010, thick=.010); s.parts[-2].update(tris=4200); sash(s, '@main', w=.052, t=.060); tail(s, '@main', .150, -.075, .22)
    s.add(s.r.on('pel', union([cone((.166, -.02, .075), (.176, .075, -.005), .015, .017)], .001)), '#2a1a14', .004, .5, tris=300, bones=['pel'], cover=False); s.add(s.r.on('pel', union([cone((.176, .075, -.005), (.184, .135, -.050), .011, .010), ell((.186, .142, -.056), (.016, .014, .016)), cone((.175, .068, .001), (.177, .080, -.010), .022), ell((.165, -.03, .083), (.013, .013, .013))], .003)), GOLD, .0036, .3, .95, tris=700, bones=['pel'], cover=False)
    s.bracers('#c9ced8', GOLD, .016, -.02, -.225, metal=.95, rough=.28); s.boots('#3b2219', '#1d1815', GOLD, .40, .018)
    # Spitzer, gerippter Helm mit Stirnschirm, Nasenbügel, Wangenklappen und Federbusch
    s.cur = 'federhelm'
    def dome(q): a = np.arctan2(q[:, 2], q[:, 0] + .012); R = np.hypot((q[:, 0] + .012) / 1.12, q[:, 2]); u = np.clip((q[:, 1] - .165) / .19, 0, 1); return np.maximum(R - .104 * (1 - u ** 2.1) ** .85 - .0035 * np.abs(np.sin(a * 8)) * (1 - u) * (q[:, 1] > .205), np.maximum(.162 - q[:, 1] - q[:, 0] * .06, q[:, 1] - .356)) * .75
    dome.b = (np.array([-.15, .14, -.13]), np.array([.13, .37, .13])); s.add(hd(dome), '#c9ced8', .0042, .26, .95, tris=2600, bones=['hd'], cover=False); gb = lambda q: np.maximum(np.abs(np.hypot((q[:, 0] + .012) / 1.12, q[:, 2]) - .1035) - .0055, np.abs(q[:, 1] - .181 + q[:, 0] * .06) - .0165) * .9; gb.b = dome.b; s.add(hd(gb), GOLD, .0038, .3, .95, tris=1300, bones=['hd'], cover=False)
    s.add(hd(union([cone((-.012, .335, 0), (-.012, .362, 0), .015, .008), ell((-.012, .368, 0), (.011, .011, .011)), cone((-.012, .37, 0), (-.012, .415, 0), .006, .0015)], .003)), GOLD, .0036, .3, .95, tris=450, bones=['hd'], cover=False)
    vis = lambda q: np.maximum.reduce([np.abs(q[:, 1] - .176 + (q[:, 0] - .08) * .32 + q[:, 2] ** 2 * 4) - .0045, np.hypot((q[:, 0] - .085) * 1.15, q[:, 2]) - .084, .075 - q[:, 0]]); vis.b = (np.array([.05, .1, -.1]), np.array([.18, .21, .1])); s.add(hd(vis), GOLD, .0038, .32, .95, tris=900, bones=['hd'], cover=False); s.add(hd(union([box((.128, .150, 0), (.0035, .050, .0055), .002), ell((.129, .100, 0), (.005, .013, .011)), ell((.129, .203, 0), (.005, .016, .014))], .004)), GOLD, .003, .32, .95, tris=500, bones=['hd'], cover=False)
    for q_ in (-1, 1): s.add(s.cloth(H, .0135, L('hd', lambda q, q_=q_: np.maximum.reduce([-q_ * q[:, 2] + .02, np.hypot((q[:, 0] - .012) * 1.35, (q[:, 1] - .105) * .72) - .052, q[:, 1] - .175])), k=.004), '#c9ced8', .0038, .3, .95, tris=700, bones=['hd'], cover=False)
    s.add(s.cloth(H, .017, L('hd', lambda q: np.maximum.reduce([q[:, 0] + .040, .035 - q[:, 1], q[:, 1] - .175])), k=.004), IRON, .0045, .4, .9, tris=900, bones=['hd'], cover=False); s.add(hd(union([ell((.106 * np.cos(a) - .006, .181, .110 * np.sin(a)), (.009, .009, .009)) for a in np.radians((-75, -40, 40, 75))], .001)), '#ffffff', .003, .25, 0, 1, tris=500, bones=['hd'], cover=False)
    s.add(hd(union([cone((.098, .195, .045), (.104, .225, .045), .010, .008)], .001)), GOLD, .0034, .3, .95, tris=200, bones=['hd'], cover=False)
    s.add(hd(feather((.103, .222, .045), (-.12, 1, .10), (-1, 0, 0), .20, .022, .32)), '#f3efe6', .0038, .85, tris=1100, bones=['hd'], cover=False); s.add(hd(feather((.098, .222, .055), (-.25, 1, .28), (-1, 0, .1), .16, .019, .35)), '@main', .0038, .85, tris=900, bones=['hd'], cover=False)

def crew(s):  # Ansager und Schiedsrichter: nur Männer, nicht wählbar (js/render/crew.js). Roh .97 = gestreifter Stoff, die Streifen malt model.js
    arm = lambda k, y, w, t: s.cloth(union(s.on('e' + k, cone((0, 0, 0), (0, -.25, 0), .036 * s.B['arm'], .028 * s.B['arm']), ell((.006, -.075, 0), (.043 * s.B['arm'], .085, .045 * s.B['arm']))), .02), t, s.local('e' + k, lambda q: np.abs(q[:, 1] - y) - w))
    def shoes(col, sole, trim): s.boots(col, sole, trim, .13, .012)
    s.cur = 'anzug'; B_ = union(s.g['torso'] + s.g['upper'] + s.g['fore'], .03); H_ = union(s.g['torso'] + s.g['thigh'] + s.on('pel', ell((-.01, -.07, 0), (.115, .12, .165))), .06)
    s.shirt('#f2efe8', .3, .010, .001, .97, 1.515); s.trousers('#17161f', .016, .003, .075)
    vee = lambda p: np.where(p[:, 0] > -.02, np.minimum((p[:, 1] - 1.13) * .30, .078) - np.abs(p[:, 2]), -np.hypot(p[:, 1] - 1.56, p[:, 2]) + .088 - 9 * (p[:, 1] < 1.44))
    def jk(p): sl = np.clip((np.abs(p[:, 2]) - .2) / .1, 0, 1); pad = .012 * np.exp(-((np.abs(p[:, 2]) - .2) / .05) ** 2) * (p[:, 1] > 1.44); lo = np.clip((1.10 - p[:, 1]) / .1, 0, 1); slit = np.where(p[:, 0] > 0, np.clip(1.10 - p[:, 1], 0, 1) * .22 - .004 - np.abs(p[:, 2]), -9); return smax((B_(p) - .021) * (1 - lo) + np.minimum(B_(p) - .021, H_(p) - .026 - .03 * np.clip(1.0 - p[:, 1], 0, .2)) * lo - .004 * sl - pad - .0018 * noise(p * np.array([1, .6, 1]), 40, 21), np.maximum.reduce([np.abs(p[:, 2]) - .69, .815 - p[:, 1], vee(p), slit]), .005)
    jk.b = (np.minimum(B_.b[0], [-.3, .78, -9]) - .05, B_.b[1] + .05); s.add(jk, '@main', .0066, .90, tris=6200, bones=['ch', 'sp', 'pel', 'sl', 'sr', 'el', 'er', 'hl', 'hr'])
    def lapel(p): w = .016 + .026 * np.clip((p[:, 1] - 1.16) / .2, 0, 1) * (p[:, 1] < 1.40) + .010 * (p[:, 1] >= 1.40); return np.maximum.reduce([B_(p) - .0275, np.abs(vee(p) + w) - w, 1.13 - p[:, 1], np.abs(p[:, 2]) - .16])
    lapel.b = jk.b; s.add(lapel, '#0c0b12', .005, .34, tris=2600, bones=['ch', 'sp', 'pel'])
    x = .150; s.add(s.r.on('sp', ell((x - .006, .045, .004), (.007, .012, .012))), GOLD, .003, .3, .95, tris=200, bones=['sp'], cover=False)
    bow = s.r.on('ch', union([ell((.083, .272, 0), (.012, .012, .012))] + [cone((.084, .272, q * .01), (.080, .272, q * .045), .008, .021) for q in (-1, 1)], .003)); s.add(bow, '@second', .003, .35, .5, tris=700, bones=['ch'], cover=False)
    sq = s.r.on('ch', union([box((.128, .135, -.088), (.012, .017, .021), .003, (0, 28, 12)), cone((.126, .15, -.096), (.128, .172, -.094), .010, .002), cone((.126, .15, -.082), (.130, .168, -.078), .010, .002)], .003)); s.add(sq, '@second', .003, .4, .4, tris=400, bones=['ch'], cover=False)
    for k in ('l', 'r'): s.add(arm(k, -.222, .012, .013), '#f2efe8', .004, .8, tris=500, bones=['e' + k]); s.add(s.r.on('e' + k, ell((.045, -.222, 0), (.007, .007, .007))), GOLD, .002, .3, .95, tris=120, bones=['e' + k], cover=False)
    shoes('#0f0e14', '#0a090d', '#0f0e14')
    s.cur = 'schiri'; s.shirt('#f4f4f0', .40, .015, .003, .985, 1.5)
    s.parts[-1]['rough'] = .97; s.parts[-1]['tris'] = 4200; b = union(s.g['torso'] + s.g['upper'] + s.g['neck'], .03)
    s.add(s.cloth(union(s.g['neck'], .02), .019, lambda p: np.abs(p[:, 1] - 1.520 + p[:, 0] * .35) - .015), '#121118', .0045, .85, tris=900, bones=['ch'])
    cuff = s.cloth(union(s.g['upper'] + s.g['fore'], .02), .0185, lambda p: np.abs(np.abs(p[:, 2]) - .395) - .008); s.add(cuff, '#121118', .0045, .85, tris=600, bones=['sl', 'sr'])
    s.trousers('#15141b', .020, .004, .075); s.belt('#0d0c11', STEEL, 1.0, .021, .036)
    for k in ('l', 'r'): s.add(arm(k, -.205, .022, .010), '#121118', .004, .95, tris=500, bones=['e' + k])
    cord = lambda p: np.maximum.reduce([np.abs(b(p) - .021) - .003, np.abs(np.abs(p[:, 2]) - np.clip((p[:, 1] - 1.27) * .33, 0, .075)) - .0035, 1.27 - p[:, 1], p[:, 1] - 1.52, .0 - p[:, 0]]); cord.b = (b.b[0] - .03, b.b[1] + .03); s.add(cord, '#d8262c', .003, .7, tris=900, bones=['ch'], cover=False)
    s.add(s.r.on('ch', union([ell((.150, .035, 0), (.013, .016, .011)), box((.162, .042, 0), (.014, .006, .007), .002)], .003)), GOLD, .0025, .3, .95, tris=350, bones=['ch'], cover=False)
    shoes('#121118', '#e8e8e8', '#e8e8e8')
