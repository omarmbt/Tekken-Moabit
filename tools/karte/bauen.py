# Baut aus freien Kartendaten (siehe holen.py) einen Kiez für „Schattentore“: js/data/karten/<id>.js
# Aufruf: python3 bauen.py <ordner mit .pq> <id>   (braucht pyarrow, shapely, numpy). Kieze und ihre Grenzen: kieze.json
# Alles in Zehntelmetern, Mitte des Kiezes = 0/0, x nach Osten, z nach Süden. Echte Lage, echte Größe, nichts gedreht.
import collections, json, math, os, random, sys
import pyarrow.parquet as pq, shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

ORT, ID = sys.argv[1], sys.argv[2]; HIER = os.path.dirname(os.path.abspath(__file__)); ALLE = json.load(open(f'{HIER}/kieze.json')); K = ALLE[ID]
LON, LAT = K['mitte']; HX, HZ = K['halb']; LX, LZ = K['lage']; RAND = 130; KX, KY = 111320 * math.cos(math.radians(LAT)), 111195; random.seed(5)
def kasten(k, r=0): (x, z), (a, b) = k['lage'], k['halb']; return box(x - a - r, z - b - r, x + a + r, z + b + r)
zone, feld = kasten(K, RAND), kasten(K) # lage = Mitte des Kiezes in Metern ab dem gemeinsamen Nullpunkt (mitte), alle Kieze teilen sich eine Karte
# Wem gehört welche Stelle? Jeder Kiez zeichnet sich selbst und seinen Rand, aber nie das Gebiet eines anderen. Am Rand gilt: Wer in kieze.json zuerst steht.
eigen = zone
for i, k in ALLE.items(): eigen = eigen.difference(kasten(k)) if i != ID else eigen
for i, k in ALLE.items():
    if i == ID: break
    eigen = eigen.difference(kasten(k, RAND).difference(feld))
mein = lambda x, z: eigen.covers(Point(x, z))
geo = lambda r: shapely.make_valid(shapely.transform(shapely.force_2d(shapely.from_wkb(r['geometry'])), lambda c: (c - [LON, LAT]) * [KX, -KY]))
def lade(n): return [(r, g) for r in pq.read_table(f'{ORT}/{n}.pq').to_pylist() for g in [geo(r)] if g.intersects(zone)]
def polys(g): return [p for q in getattr(g, 'geoms', [g]) for p in (polys(q) if hasattr(q, 'geoms') else [q] if q.geom_type == 'Polygon' else []) if p.area > .5]
def linien(g): return [p for q in getattr(g, 'geoms', [g]) for p in (linien(q) if hasattr(q, 'geoms') else [q] if q.geom_type == 'LineString' else []) if p.length > .3]
d = lambda v: round(v * 10)
flach = lambda L: [n for x, z in L for n in (d(x), d(z))]
name = lambda r: (r['names'] or {}).get('primary') if r.get('names') else None

# ---- Häuser. Höhe: gemessen, sonst Stockwerke, sonst wie die Nachbarn ----
roh = lade('building'); teile = lade('building_part'); H = []
def hoehe(r):
    if r['height'] and r['sources'][0]['dataset'] == 'OpenStreetMap' and not any('height' in (s['property'] or '') for s in r['sources']): return float(r['height'])
    if r['num_floors']: return r['num_floors'] * (3.65 if r.get('class') in ('apartments', None, 'residential') and r['num_floors'] in (4, 5, 6) else 3.4) + 1.2
    return float(r['height']) if r['height'] else None
for r, g in roh:
    if r['is_underground'] or r['class'] in ('houseboat', 'roof', 'bridge_structure'): continue
    T = [(q, p) for q, p in teile if r['has_parts'] and q['building_id'] == r['id'] and not q['is_underground'] and not q['min_height']] if r['has_parts'] else []
    if T and unary_union([p for _, p in T]).area > g.area * .85: H += [dict(r=r, g=p, h=hoehe(q) or hoehe(r)) for q, p in T]
    else: H.append(dict(r=r, g=g, h=hoehe(r)))
quelle = collections.Counter('bekannt' if o['h'] else 'geschätzt' for o in H if o['g'].intersects(feld))
H = [dict(o, g=p.simplify(.22)) for o in H for p in polys(o['g']) if p.area > 7]; mitte = STRtree([o['g'].centroid for o in H])
for o in H:
    if o['h'] is None:
        L = sorted(H[i]['h'] for i in mitte.query(o['g'].centroid, 'dwithin', 70) if H[i]['h'] and H[i]['g'].area > 90); m = L[len(L) // 2] if L else 17
        o['neu'] = 2.8 if o['g'].area < 45 else min(m, 7) if o['g'].area < 90 else m
# Amtliche Höhen (hoehen.py) gehen vor: Traufe für die Wand, flach = Dach ohne Schräge
amt = f'{ORT}/hoehen_{ID}.json'
if os.path.exists(amt):
    A = [(t, f, shapely.make_valid(Polygon(r))) for t, f, r in json.load(open(amt)) if len(r) > 3]; netz = STRtree([a[2] for a in A]); quelle = collections.Counter(); ab = []
    for o in H:
        L = sorted((A[i][0], A[i][1], A[i][2].intersection(o['g']).area) for i in netz.query(o['g'], 'intersects')); S = sum(l[2] for l in L); innen_ = o['g'].intersects(feld)
        if S < o['g'].area * .35: quelle['ohne amtliche Höhe'] += innen_; continue
        m = 0; t, f = next((t, f) for t, f, a in L if (m := m + a) >= S / 2); quelle['amtlich'] += innen_
        if innen_: ab.append((round((o['h'] or o['neu']) - t, 1), bool(o['h']), round(t, 1), round(f, 1), name(o['r'])))
        o['h'] = max(2.2, t); o['flach'] = f - t < 1.2
    for w, b in (('aus Stockwerken', True), ('geschätzt', False)): V = sorted(abs(x[0]) for x in ab if x[1] is b); print('Abweichung bisher,', w, len(V), 'Mitte', V[len(V) // 2], 'm, 9 von 10 unter', V[len(V) * 9 // 10], 'm')
    print('größte', sorted(ab, key=lambda x: -abs(x[0]))[:8], 'mit Namen', [x for x in ab if x[4]][:30])
for o in H: o['h'] = K.get('hoehen', {}).get(name(o['r']), o['h'] or o['neu'])
alle = unary_union([o['g'] for o in H]); block = alle.buffer(.6, join_style='mitre').buffer(-.6, join_style='mitre'); voll = unary_union([Polygon(p.exterior) for p in polys(block)]) # Höfe ohne Zugang zählen mit
baum = STRtree([o['g'] for o in H]); print('Häuser', len(H), dict(quelle))

# ---- Straßen, Wege, Plätze, Parks, Wasser: jede Stelle gehört genau einer Fläche ----
BREIT = dict(secondary=7.4, tertiary=8.5, residential=8.4, unclassified=7, living_street=6.5, pedestrian=6, service=3.6)
S = [(r, g) for r, g in lade('segment') if r['subtype'] == 'road' and r['class'] and not any(f['values'] and 'is_tunnel' in f['values'] for f in r['road_flags'] or [])]
def breite(r): W = [w['value'] for w in r['width_rules'] or [] if w['value']]; return min(14, max(W)) if W and r['class'] in BREIT else BREIT.get(r['class'], 2.2)
auto = [(r, g) for r, g in S if r['class'] in ('secondary', 'tertiary', 'residential', 'unclassified', 'living_street')]
strasse = unary_union([g.buffer(breite(r) / 2, cap_style='flat') for r, g in auto] + [Point(c).buffer(breite(r) / 2) for r, g in auto for c in (g.coords[0], g.coords[-1])]).buffer(1.6).buffer(-1.6).difference(alle.buffer(1.2))
LU = lade('land_use'); art = lambda *k: unary_union([g for r, g in LU if r['class'] in k and polys(g)] or [Polygon()])
bruecken = unary_union([g.buffer(breite(r) / 2 + 2.6, cap_style='flat') for r, g in S if any(f['values'] and 'is_bridge' in f['values'] for f in r['road_flags'] or [])] or [Polygon()])
wasser = unary_union([g for r, g in lade('water') if polys(g)] or [Polygon()]).difference(bruecken).difference(alle).buffer(-.2).simplify(.4)
gruen = art('park', 'grass', 'cemetery', 'grave_yard', 'garden', 'flowerbed', 'meadow'); platz = art('plaza', 'pedestrian'); spiel = art('playground'); sport = art('pitch')
wege = unary_union([g.buffer(1.1) for r, g in S if r['class'] in ('footway', 'path', 'cycleway', 'service')]).intersection(unary_union([gruen, spiel]).buffer(1))
rest = zone.difference(voll).difference(wasser); boden = {}
for k, g in (('asphalt', strasse), ('weg', wege), ('sport', sport), ('spiel', spiel), ('park', gruen), ('platz', platz)): boden[k] = rest.intersection(g).buffer(-.15).buffer(.15, join_style='mitre').simplify(.18); rest = rest.difference(boden[k])
boden['gehweg'] = rest; ZELLE = 80; B = []
for k, g in boden.items():
    for i in range(math.floor((LX - HX - RAND) / ZELLE), math.ceil((LX + HX + RAND) / ZELLE)):
        for j in range(math.floor((LZ - HZ - RAND) / ZELLE), math.ceil((LZ + HZ + RAND) / ZELLE)):
            for p in polys(shapely.make_valid(g.intersection(eigen).intersection(box(i * ZELLE, j * ZELLE, (i + 1) * ZELLE, (j + 1) * ZELLE)))): B.append([k, i, j, *[flach(q.coords[:-1]) for q in [p.exterior, *p.interiors] if len(q.coords) > 3]])
kante = [flach(l.coords) for g in polys(boden['asphalt'].simplify(.2)) for q in [g.exterior, *g.interiors] for l in linien(LineString(q.coords).intersection(zone.buffer(-1)).intersection(eigen))]
ufer = [flach(l.coords) for g in polys(wasser) for q in [g.exterior, *g.interiors] for l in linien(LineString(q.coords).difference(bruecken.buffer(.6)).intersection(zone.buffer(-1)).intersection(eigen))]

# ---- Wände: nur was man von außen sieht. vorn = zeigt zur Straße (Läden, Stuck), sonst Hof oder Brandwand ----
offen, innen = unary_union([strasse, platz, gruen]), voll.buffer(-1.2); W = []; ziegel = ('church', 'cathedral', 'chapel')
for o in H:
    if not mein(*o['g'].representative_point().coords[0]): continue
    p = shapely.geometry.polygon.orient(o['g'], 1); nah = [H[i] for i in baum.query(p.buffer(.6)) if H[i] is not o]; walls = []
    for ring in [p.exterior, *p.interiors]:
        C = list(ring.coords)
        for a, b in zip(C, C[1:]):
            L = LineString([a, b]); n = L.length
            if n < .25: continue
            nx, nz = (b[1] - a[1]) / n, -(b[0] - a[0]) / n; rest_ = L
            for q in sorted(nah, key=lambda q: -q['h']):
                zu = rest_.intersection(q['g'].buffer(.45)); zu = [l for l in linien(zu) if l.length > .5]
                if not zu: continue
                rest_ = rest_.difference(unary_union(zu).buffer(.01))
                if q['h'] < o['h'] - .4: walls += [[l, q['h'], 0] for l in zu]
            for l in linien(rest_):
                m = l.interpolate(.5, normalized=True); vorn = 0
                if innen.contains(m): continue # geschlossener Hof, sieht niemand
                if l.length > 2:
                    blick = LineString([(m.x + nx * .4, m.y + nz * .4), (m.x + nx * 15, m.y + nz * 15)]); hit = blick.intersection(offen)
                    if not hit.is_empty: frei = LineString([(m.x + nx * .4, m.y + nz * .4), hit.interpolate(0) if hit.geom_type == 'LineString' else Point(shapely.get_coordinates(hit)[0])]); vorn = 0 if any(H[i]['g'].intersects(frei) for i in baum.query(frei)) else 1
                walls.append([l, 0, vorn])
    stil = 1 if o['r']['class'] in ziegel or name(o['r']) in K.get('ziegel', []) else 2 if o['r']['class'] in ('commercial', 'office', 'retail', 'hospital') or o['r']['roof_shape'] == 'flat' and (o['r']['num_floors'] or 0) > 5 else 3 if o['h'] < 5 else 0
    W.append([d(o['h']), stil, [n for l, y, v in walls for n in (*flach([l.coords[0], l.coords[-1]]), d(y) * 2 + v)]] + [1] * bool(o.get('flach')))

# ---- Wo man nicht durchkommt: Häuserblöcke (Lücken unter einem Meter zu, Höfe ohne Zugang voll), Wasser ----
fb = feld.buffer(6)
BL = [flach(Polygon(p.exterior).simplify(.25).exterior.coords[:-1]) for p in polys(voll.intersection(fb))]; WA = [flach(q.coords[:-1]) for p in polys(wasser.intersection(fb)) for q in [p.exterior]]

# ---- Straßennamen, Schilder an den Ecken, Mittellinien, Übergänge ----
NAM = collections.defaultdict(list)
for r, g in S:
    if name(r) and r['class'] in ('secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian'): NAM[name(r)] += [l for l in linien(g.intersection(feld))]
strassen = [[n, *[flach(l.simplify(1).coords) for l in linien(shapely.line_merge(unary_union(L)))]] for n, L in sorted(NAM.items()) if sum(l.length for l in L) > 40]
mast = []; geh = boden['gehweg']
for i, (a, A) in enumerate(sorted(NAM.items())):
    for b, Q in sorted(NAM.items())[i + 1:]:
        x = unary_union(A).intersection(unary_union(Q))
        for q in getattr(x, 'geoms', [x]):
            if q.geom_type != 'Point': continue
            c = min(((geh.distance(Point(q.x + math.cos(w) * e, q.y + math.sin(w) * e)), e, w) for e in (7, 8.5, 10, 12) for w in (.8, 2.35, 3.9, 5.5)), key=lambda t: (t[0] > 0, t[1])); P = Point(q.x + math.cos(c[2]) * c[1], q.y + math.sin(c[2]) * c[1])
            if c[0] > 0 or voll.distance(P) < .8 or any(Point(m[0], m[1]).distance(P) < 14 for m in mast): continue
            def winkel(L): l = min(L, key=lambda l: l.distance(q)); s = l.project(q); u, v = l.interpolate(max(0, s - 6)), l.interpolate(min(l.length, s + 6)); return math.atan2(v.y - u.y, v.x - u.x)
            mast.append([P.x, P.y, a, winkel(A), b, winkel(Q)])
mitte_ = [flach(l.simplify(.4).coords) for r, g in auto if r['class'] in ('secondary', 'tertiary') and breite(r) > 6 for l in linien(g.intersection(zone.buffer(-4)).intersection(eigen))]
IN = lade('infrastructure'); L_auto = STRtree([g for _, g in auto]); zebra = []
for r, g in IN:
    if r['class'] != 'crossing' or g.geom_type != 'Point' or not zone.contains(g): continue
    i = L_auto.nearest(g); q, l = auto[i]
    if l.distance(g) > 2 or q['class'] not in ('secondary', 'tertiary') or any(math.hypot(z[0] - g.x, z[1] - g.y) < 5 for z in zebra): continue
    s = l.project(g); u, v = l.interpolate(max(0, s - 1.5)), l.interpolate(min(l.length, s + 1.5)); zebra.append([g.x, g.y, math.atan2(v.y - u.y, v.x - u.x), breite(q)])

# ---- Bäume, Laternen, Bänke: echte Standorte ----
voll2 = voll.buffer(.5); ok = lambda g: g.geom_type == 'Point' and all(math.hypot(q[0] - g.x, q[1] - g.y) > q[2] for q in K['frei']) and zone.contains(g) and not voll2.contains(g) and not wasser.contains(g)
baeume = [[g.x, g.y] for r, g in lade('land') if r['class'] == 'tree' and ok(g) and boden['asphalt'].distance(g) > .1]
pkt = lambda k: [[g.x, g.y] for r, g in IN if r['class'] == k and ok(g)]
laternen = [p for p in pkt('street_lamp') if feld.buffer(40).contains(Point(p)) and boden['asphalt'].distance(Point(p)) > .1]
# Straßen ohne eingetragene Laternen: alle 28 m eine an den Rand
for r, g in auto:
    for l in linien(g.intersection(feld.buffer(30))):
        for k in range(1, int(l.length / 28) + 1):
            a, b = l.interpolate(k * 28 - 14), l.interpolate(k * 28 - 13.5); w = math.atan2(b.y - a.y, b.x - a.x) + math.pi / 2 * (1 if k % 2 else -1); e = breite(r) / 2 + .9; P = Point(a.x + math.cos(w) * e, a.y + math.sin(w) * e)
            if ok(P) and boden['asphalt'].distance(P) > .3 and all(math.hypot(q[0] - P.x, q[1] - P.y) > 17 for q in laternen): laternen.append([P.x, P.y])
baenke = pkt('bench')
# ---- Parkende Autos am Rand der Nebenstraßen: [x, z, Winkel in Grad, Farbe] ----
autos = []; knoten = STRtree([Point(c) for _, g in auto for c in (g.coords[0], g.coords[-1])]); kn = [Point(c) for _, g in auto for c in (g.coords[0], g.coords[-1])]
for r, g in auto:
    if r['class'] not in ('residential', 'living_street', 'unclassified') : continue
    for l in linien(g.intersection(feld.buffer(20))):
        for seite in (1, -1):
            s = 9
            while s < l.length - 9:
                a, b = l.interpolate(s), l.interpolate(s + .5); w = math.atan2(b.y - a.y, b.x - a.x); e = breite(r) / 2 - 1.05; P = Point(a.x - math.sin(w) * e * seite, a.y + math.cos(w) * e * seite)
                if random.random() < K.get('autos', .3) and boden['asphalt'].contains(P.buffer(.8)) and len(knoten.query(P, 'dwithin', 9)) == 0 and all(math.hypot(q[0] - P.x, q[1] - P.y) > 5.6 for q in autos) and not any(math.hypot(q[0] - P.x, q[1] - P.y) < q[2] + 3 for q in K['frei']): autos.append([P.x, P.y, math.degrees(w) + (180 if seite < 0 else 0), random.randrange(6)])
                s += 6

# ---- Läden: nur die Art, nie echte Namen. An der nächsten Wand zur Straße ----
ART = {'DÖNER': ['doner', 'kebab', 'turkish'], 'PIZZA': ['pizza', 'italian'], 'APOTHEKE': ['pharmacy', 'drugstore'], 'BÄCKER': ['bakery'], 'FRISEUR': ['hair', 'barber', 'beauty', 'nail'], 'SPÄTI': ['convenience', 'liquor', 'tobacco', 'kiosk'], 'CAFÉ': ['cafe', 'coffee', 'tea'], 'BAR': ['bar', 'pub', 'lounge'], 'GEMÜSE': ['grocery', 'supermarket', 'fruit'], 'BLUMEN': ['florist', 'flower'], 'HANDY': ['mobile_phone', 'electronics', 'computer'], 'IMBISS': ['restaurant', 'fast_food', 'food'], 'WASCHSALON': ['laund', 'dry_clean'], 'FAHRRAD': ['bicycle', 'bike'], 'BUCHLADEN': ['book'], 'SHISHA': ['hookah', 'smoke'], 'MODE': ['clothing', 'fashion', 'shoe']}
LAD = []; fronten = [(LineString([(w[i] / 10, w[i + 1] / 10), (w[i + 2] / 10, w[i + 3] / 10)])) for ho, st, w, *_ in W if st in (0, 2) and ho >= 50 for i in range(0, len(w), 5) if w[i + 4] == 1]; FT = STRtree(fronten); arten = list(ART)
for r, g in lade('place'):
    c = ' '.join([str((r.get('categories') or {}).get('primary') or ''), str(r.get('basic_category') or '')]); k = next((a for a in arten if any(q in c for q in ART[a])), None)
    if not k or not feld.buffer(20).contains(g): continue
    l = fronten[FT.nearest(g)]
    if l.distance(g) > 18 or l.length < 4.4: continue
    P = l.interpolate(min(max(l.project(g), 2.1), l.length - 2.1)); (a, b), (e, f) = l.coords; n = l.length
    if any(math.hypot(q[0] - P.x, q[1] - P.y) < 5.2 for q in LAD): continue
    LAD.append([P.x, P.y, math.degrees(math.atan2(a - e, f - b)), arten.index(k)]) # Winkel der Blickrichtung nach außen
zehn = lambda L, w=(): [[d(v) if i not in w else round(v) for i, v in enumerate(p)] for p in L]
zebra, mast, baeume, laternen, baenke, LAD = ([p for p in L if mein(p[0], p[1])] for L in (zebra, mast, baeume, laternen, baenke, LAD)); parkt = [p for p in autos if mein(p[0], p[1])]
W = [w for w in W if w[2]]
# Zwei Dateien: was die Regeln brauchen (klein, immer geladen) und was man nur zum Zeichnen braucht (wird erst in der Nähe geholt)
regeln = dict(id=ID, lage=[LX, LZ], halb=[HX, HZ], block=BL, wasser=WA, strassen=strassen, autos=zehn(parkt, (2, 3)))
aus = dict(id=ID, haeuser=W, boden=B, kante=kante, ufer=ufer, wasser=[flach(p.exterior.coords[:-1]) for p in polys(wasser.intersection(eigen))], linien=mitte_, zebra=[[d(a), d(b), round(math.degrees(c)), d(e)] for a, b, c, e in zebra],
    schilder=[[d(x), d(z), a, round(math.degrees(w)), b, round(math.degrees(v))] for x, z, a, w, b, v in mast], baeume=zehn(baeume), laternen=zehn(laternen), baenke=zehn(baenke), laeden=zehn(LAD, (2, 3)), arten=arten)
for datei, was in ((ID, regeln), (ID + '_bild', aus)):
    ziel = f'{HIER}/../../js/data/karten/{datei}.js'; os.makedirs(os.path.dirname(ziel), exist_ok=True)
    open(ziel, 'w').write('// Von tools/karte/bauen.py gebaut, nicht von Hand ändern. Kartendaten: © OpenStreetMap-Mitwirkende, Overture Maps Foundation, Lizenz ODbL (openstreetmap.org/copyright)\nexport default ' + json.dumps(was, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(datei, {k: len(v) for k, v in was.items() if hasattr(v, '__len__')}, os.path.getsize(ziel) // 1024, 'KB')
print('freie Plätze', [(p, round(voll.distance(Point(p[:2])), 1)) for p in K['frei']])
