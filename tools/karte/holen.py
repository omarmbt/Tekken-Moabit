# Holt freie Kartendaten (Overture Maps, darin OpenStreetMap, Lizenz ODbL) für ein Rechteck und legt sie als .pq-Dateien ab.
# Aufruf: python3 holen.py <ordner> <lon0> <lat0> <lon1> <lat1>   (braucht pyarrow). Moabit: 13.318 52.516 13.378 52.541
import concurrent.futures as cf, io, os, re, sys, time, urllib.request
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

S3 = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
ORT, BOX = sys.argv[1], tuple(map(float, sys.argv[2:6]))
ARTEN = ['buildings/type=building', 'buildings/type=building_part', 'transportation/type=segment', 'base/type=land_use', 'base/type=water', 'base/type=land', 'base/type=infrastructure', 'places/type=place']


def get(url, head={}):
    for k in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=60).read()
        except Exception as e: err = e; time.sleep(1 + k)
    raise err


class Datei(io.RawIOBase):  # liest nur die Stücke einer großen Datei, die gebraucht werden
    def __init__(s, key, n): s.key, s.n, s.p, s.t = key, n, 0, n - min(n, 400000); s.ende = get(S3 + key, {'Range': f'bytes={s.t}-{n - 1}'})
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = [0, s.p, s.n][w] + o; return s.p
    def read(s, n=-1):
        n = s.n - s.p if n < 0 else n; a = s.p; s.p += n
        if not n: return b''
        return s.ende[a - s.t:a - s.t + n] if a >= s.t else get(S3 + s.key, {'Range': f'bytes={a}-{a + n - 1}'})


def eine(kn):
    m = pq.ParquetFile(Datei(*kn), pre_buffer=False); md = m.metadata; ix = {md.schema.column(i).path: i for i in range(md.num_columns)}; hit = []
    for g in range(md.num_row_groups):
        r = md.row_group(g); st = lambda c: r.column(ix['bbox.' + c]).statistics
        if st('xmin').min <= BOX[2] and st('xmax').max >= BOX[0] and st('ymin').min <= BOX[3] and st('ymax').max >= BOX[1]: hit.append(g)
    if not hit: return None
    t = m.read_row_groups(hit); b = t['bbox'].combine_chunks(); f = b.field
    return t.filter(pc.and_(pc.and_(pc.less_equal(f('xmin'), BOX[2]), pc.greater_equal(f('xmax'), BOX[0])), pc.and_(pc.less_equal(f('ymin'), BOX[3]), pc.greater_equal(f('ymax'), BOX[1]))))


os.makedirs(ORT, exist_ok=True)
stand = sorted(re.findall(r'<Prefix>(release/[^<]+/)</Prefix>', get(S3 + '?list-type=2&prefix=release/&delimiter=/').decode()))[-1]
for art in ARTEN:
    xml = get(f'{S3}?list-type=2&prefix={stand}theme={art}/').decode(); L = [(k, int(n)) for k, n in re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)<', xml) if k.endswith('.parquet')]
    with cf.ThreadPoolExecutor(24) as e: T = pa.concat_tables([t for t in e.map(eine, L) if t is not None and t.num_rows])
    pq.write_table(T, f"{ORT}/{art.split('type=')[1]}.pq"); print(stand, art, T.num_rows, flush=True)
