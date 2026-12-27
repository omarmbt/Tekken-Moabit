# Werkzeugkasten: Formen als Abstandsfelder (SDF) in Knochen-Koordinaten, daraus ein glattes Netz mit Knochengewichten.
import numpy as np, struct
from skimage.measure import marching_cubes
import fast_simplification

def rot(rx=0, ry=0, rz=0):
    rx, ry, rz = np.radians([rx, ry, rz]); cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); Y = np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]); Z = np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return X @ Y @ Z   # wie three.js, Reihenfolge XYZ

# ---- Grundformen: p ist (n,3) ----
def ell(c, r, R=(0,0,0)):
    c, r, M = np.array(c, float), np.array(r, float), rot(*R)
    def f(p):
        q = (p - c) @ M; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r*r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    f.b = (c - r.max(), c + r.max()); return f
def cone(a, b, r1, r2=None):
    a, b = np.array(a, float), np.array(b, float); r2 = r1 if r2 is None else r2; ab = b - a; L = ab @ ab
    def f(p):
        t = np.clip(((p - a) @ ab) / L, 0, 1); return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (r1 + (r2 - r1) * t)
    m = max(r1, r2); f.b = (np.minimum(a, b) - m, np.maximum(a, b) + m); return f
def box(c, h, r=.004, R=(0,0,0)):
    c, h, M = np.array(c, float), np.array(h, float) - r, rot(*R)
    def f(p):
        q = np.abs((p - c) @ M) - h; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
    m = np.linalg.norm(h + r); f.b = (c - m, c + m); return f
def torus(c, R0, r, axis=1, s=(1,1,1)):
    c, s = np.array(c, float), np.array(s, float)
    def f(p):
        q = (p - c) / s; o = [i for i in range(3) if i != axis]; return (np.hypot(np.hypot(q[:, o[0]], q[:, o[1]]) - R0, q[:, axis]) - r) * s.min()
    m = (R0 + r) * s.max(); f.b = (c - m, c + m); return f
def half(n, d):  # Halbraum n·p < d
    n = np.array(n, float); n /= np.linalg.norm(n); return lambda p: p @ n - d
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)

class Rig:
    def __init__(s, joints, bind):  # joints: name -> (eltern, pos), bind: name -> rotation
        s.names = list(joints); s.M = {}
        for n, (par, pos) in joints.items():
            m = np.eye(4); m[:3, :3] = rot(*bind.get(n, (0,0,0))); m[:3, 3] = pos; s.M[n] = m if par is None else s.M[par] @ m
        s.joints, s.bind = joints, bind
    def loc(s, bone, p): M = s.M[bone]; return (p - M[:3, 3]) @ M[:3, :3]
    def world(s, bone, q): M = s.M[bone]; return np.atleast_2d(q) @ M[:3, :3].T + M[:3, 3]
    def on(s, bone, f):  # Form in Knochen-Koordinaten -> Weltkoordinaten
        g = lambda p: f(s.loc(bone, p))
        if hasattr(f, 'b'):
            lo, hi = f.b; c = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]); w = s.world(bone, c); g.b = (w.min(0), w.max(0))
        return g

def union(fs, k=.02):
    def f(p):
        d = np.full(len(p), 9.0)
        for g in fs:
            lo, hi = g.b; far = np.maximum(np.maximum(lo - p, p - hi), 0); near = np.linalg.norm(far, axis=1) < .12
            v = np.full(len(p), 9.0)
            if near.any(): v[near] = g(p[near])
            v[~near] = np.linalg.norm(far[~near], axis=1); d = smin(d, v, k)
        return d
    f.b = (np.min([g.b[0] for g in fs], 0), np.max([g.b[1] for g in fs], 0)); return f

def mesh(f, bounds, h):
    lo, hi = np.array(bounds[0]) - 2.5 * h, np.array(bounds[1]) + 2.5 * h; n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    # erst grob, dann nur nahe der Oberfläche fein auswerten
    c = 4; cx = [a[::c] for a in ax]; G = np.stack(np.meshgrid(*cx, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(q) for q in np.array_split(G, max(1, len(G) // 200000))]).reshape([len(a) for a in cx])
    V = np.repeat(np.repeat(np.repeat(D, c, 0), c, 1), c, 2)[:n[0], :n[1], :n[2]].copy(); pad = [(0, n[i] - V.shape[i]) for i in range(3)]; V = np.pad(V, pad, mode='edge')
    near = np.abs(V) < h * c * 2.2; I = np.argwhere(near); P = lo + I * h
    V[near] = np.concatenate([f(q) for q in np.array_split(P, max(1, len(P) // 200000))]) if len(P) else 0
    if V.min() > 0 or V.max() < 0: return np.zeros((0, 3)), np.zeros((0, 3), int)
    v, t, _, _ = marching_cubes(V, 0, spacing=(h, h, h)); return v + lo, t[:, ::-1]

def grad(f, p, e=.0012):
    g = np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def simplify(v, t, target):
    if len(t) <= target: return v, t
    v2, t2 = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_reduction=1 - target / len(t), agg=4); return v2.astype(float), t2

def segdist(p, a, b): ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); return np.linalg.norm(p - a - t[:, None] * ab, axis=1)
