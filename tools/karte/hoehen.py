# Holt die amtlichen Berliner Hausmodelle (LoD2, Geoportal Berlin, Datenlizenz Deutschland Zero 2.0) und legt je Hausteil Grundriss, Traufe und First ab.
# Aufruf: python3 hoehen.py <ordner> <kiez>   (nach holen.py, vor bauen.py). Schreibt <ordner>/hoehen_<kiez>.json in Metern ab der Kartenmitte (x nach Osten, z nach Süden).
import io, json, math, os, sys, urllib.request, zipfile
import xml.etree.ElementTree as ET

ORT, ID = sys.argv[1], sys.argv[2]; K = json.load(open(f'{os.path.dirname(os.path.abspath(__file__))}/kieze.json'))[ID]
LON, LAT = K['mitte']; HX, HZ = K['halb']; LX, LZ = K['lage']; RAND = 130; KX, KY = 111320 * math.cos(math.radians(LAT)), 111195
BASIS = 'https://gdi.berlin.de/data/a_lod2/atom/'; G = '{http://www.opengis.net/gml}'; B = '{http://www.opengis.net/citygml/building/1.0}'


def utm(lon, lat):  # Länge und Breite nach ETRS89 / UTM 33
    a, f, k = 6378137, 1 / 298.257222101, .9996; e = f * (2 - f); p, l = math.radians(lat), math.radians(lon - 15); q = e / (1 - e)
    N = a / math.sqrt(1 - e * math.sin(p) ** 2); T = math.tan(p) ** 2; C = q * math.cos(p) ** 2; A = l * math.cos(p)
    M = a * ((1 - e / 4 - 3 * e**2 / 64 - 5 * e**3 / 256) * p - (3 * e / 8 + 3 * e**2 / 32 + 45 * e**3 / 1024) * math.sin(2 * p) + (15 * e**2 / 256 + 45 * e**3 / 1024) * math.sin(4 * p) - 35 * e**3 / 3072 * math.sin(6 * p))
    return 500000 + k * N * (A + (1 - T + C) * A**3 / 6), k * (M + N * math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A**4 / 24))


# Auf einem Kiez ist die Umrechnung gerade genug: eine kleine Drehung und Streckung
E0, N0 = utm(LON, LAT); ex, nx = (b - a for a, b in zip((E0, N0), utm(LON + 100 / KX, LAT))); ez, nz = (b - a for a, b in zip((E0, N0), utm(LON, LAT - 100 / KY))); D = ex * nz - ez * nx
def ort(e, n): e -= E0; n -= N0; return round(100 * (e * nz - n * ez) / D, 2), round(100 * (n * ex - e * nx) / D, 2)
def ringe(el):
    for r in el.iter(G + 'Polygon'): v = list(map(float, r.find(f'{G}exterior//{G}posList').text.split())); yield list(zip(v[::3], v[1::3], v[2::3]))
def flaeche(p): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:]))) / 2


ecken = [utm(LON + x / KX, LAT - z / KY) for x in (LX - HX - RAND, LX + HX + RAND) for z in (LZ - HZ - RAND, LZ + HZ + RAND)]; aus = []
for e in range(int(min(p[0] for p in ecken) // 1000), int(max(p[0] for p in ecken) // 1000) + 1):
    for n in range(int(min(p[1] for p in ecken) // 1000), int(max(p[1] for p in ecken) // 1000) + 1):
        datei = f'{ORT}/lod2/LoD2_{e}_{n}.zip'; os.makedirs(f'{ORT}/lod2', exist_ok=True)
        if not os.path.exists(datei): daten = urllib.request.urlopen(BASIS + os.path.basename(datei), timeout=120).read(); open(datei, 'wb').write(daten)
        z = zipfile.ZipFile(datei)
        for _, el in ET.iterparse(io.BytesIO(z.read(z.namelist()[0]))):
            if el.tag not in (B + 'Building', B + 'BuildingPart'): continue
            grund = [r for s in el.iter(B + 'GroundSurface') for r in ringe(s)]; dach = [r for s in el.iter(B + 'RoofSurface') for r in ringe(s)]
            if grund and dach:
                unten = min(p[2] for r in grund for p in r); F = [max(.01, flaeche(r)) for r in dach]; S = sum(F)
                traufe, first = (sum(f * g(p[2] for p in r) for f, r in zip(F, dach)) / S - unten for g in (min, max)) # große Dachflächen zählen mehr als kleine Aufbauten
                for r in grund: aus.append([round(traufe, 2), round(first, 2), [ort(*p[:2]) for p in r]])
            el.clear()
json.dump(aus, open(f'{ORT}/hoehen_{ID}.json', 'w')); print(len(aus), 'Hausteile')
