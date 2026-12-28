# Baut js/data/berlin.js: alle Bezirke und Ortsteile mit Fläche, aus den amtlichen Daten (Geoportal Berlin, Datenlizenz Deutschland Zero 2.0). Aufruf: python3 bezirke.py
import json, math, os, urllib.request
URL = 'https://gdi.berlin.de/services/wfs/alkis_ortsteile?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=alkis_ortsteile:ortsteile&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326'
NAMEN = 'Mitte|Friedrichshain-Kreuzberg|Pankow|Charlottenburg-Wilmersdorf|Spandau|Steglitz-Zehlendorf|Tempelhof-Schöneberg|Neukölln|Treptow-Köpenick|Marzahn-Hellersdorf|Lichtenberg|Reinickendorf'.split('|')
def ring(r): q = [((x - 13.4) * 111.32 * math.cos(math.radians(y)), (y - 52.5) * 111.27) for x, y in r]; return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:]))) / 2 # km²
def flaeche(g): return sum(ring(p[0]) - sum(map(ring, p[1:])) for p in g['coordinates']) # selbst gerechnet, das amtliche Feld ist bei Buch und Blankenfelde falsch
B = [{'name': n, 'teile': {}} for n in NAMEN]
for f in json.load(urllib.request.urlopen(URL, timeout=120))['features']: p = f['properties']; B[int(p['sch'][6:8]) - 1]['teile'][p['nam']] = round(flaeche(f['geometry']), 1) # sch: 110000 + Nummer des Bezirks + Nummer des Ortsteils
for b in B: b['teile'] = dict(sorted(b['teile'].items(), key=lambda t: -t[1]))
Z = ',\n'.join('  ' + json.dumps(b, ensure_ascii=False, separators=(', ', ': ')) for b in B)
open(f'{os.path.dirname(os.path.abspath(__file__))}/../../js/data/berlin.js', 'w').write(f'''// Von tools/karte/bezirke.py gebaut, nicht von Hand ändern. So ist Berlin heute aufgeteilt: Bezirk, Ortsteile mit Fläche in km² (Geoportal Berlin). Die Kieze stehen in welt.js.
export const BEZIRKE = [
{Z}
];
// Bosse (mit dem Besitzer vereinbart): je Kiez ein kleiner, je Ortsteil ein starker, je Bezirk ein Großboss, der erst kommt, wenn alle Ortsteile geschafft sind. Große Ortsteile haben mehr Kieze und damit mehr Bosse. Die Bosse selbst gibt es noch nicht.
export const bezirkVon = teil => BEZIRKE.find(b => teil in b.teile);
export const bosseImBezirk = (b, kieze) => ({ klein: kieze.filter(k => k.teil in b.teile).length, stark: Object.keys(b.teile).length, gross: 1 }); // kieze = KIEZE aus welt.js
''')
print([(b['name'], len(b['teile']), round(sum(b['teile'].values()), 1)) for b in B])
