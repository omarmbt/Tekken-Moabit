// Werkzeuge für Natur-Formen: Felsen, Ranken, Blätter, Berge, Leute in Gewändern. Alles wird zu wenigen Netzen mit Farben je Punkt verschmolzen.
import * as THREE from 'three';
import { blob, cyl, canvasTexture } from './build.js';

let seed = 5; export const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, reseed = n => { seed = n; }, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
export const noise = (x, y, z) => (Math.sin(x * 1.7 + y * 2.3 + 1.1) * Math.sin(y * 1.9 - z * 1.3 + 4.2) + Math.sin(z * 2.1 + x * 1.2 + 2.7) * Math.cos(x * 2.6 - y * .8) + .5 * Math.sin(x * 4.3 + z * 3.7) * Math.sin(y * 4.9 + z * 2.2 + 1)) / 2.5;
const C1 = new THREE.Color(), C2 = new THREE.Color();
export const mix = (a, b, k) => C1.set(a).lerp(C2.set(b), Math.max(0, Math.min(1, k)));

// Wie merge in build.js, aber die Farbe darf eine Funktion (x, y, z, nx, ny, nz) => THREE.Color sein, null behält die Farben der Form
export function fuse(parts) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const [geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), s = Array.isArray(scale) ? scale : [scale, scale, scale];
    m.compose(new THREE.Vector3(...pos), q.setFromEuler(e.set(...rot.map(THREE.MathUtils.degToRad))), new THREE.Vector3(...s)); g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, f = typeof color === 'function'; if (color && !f) c.set(color);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), d = n.getZ(i), o = f ? color(x, y, z, a, b, d) : color ? c : c.setRGB(k.getX(i), k.getY(i), k.getZ(i), THREE.LinearSRGBColorSpace); P.push(x, y, z); N.push(a, b, d); C.push(o.r, o.g, o.b); }
  }
  const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return g;
}
// Netz aus einer Funktion (u, v) => [x, y, z]. twice = auch von hinten sichtbar, hard = kantig wie Fels
export function sheet(nu, nv, f, { twice = false, hard = false, flip = false } = {}) {
  const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (hard) g = g.toNonIndexed(); g.computeVertexNormals(); if (!twice) return g;
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, n = g.attributes.normal.array, L = p.length, P2 = new Float32Array(L * 2), N2 = new Float32Array(L * 2); P2.set(p); N2.set(n);
  for (let i = 0; i < L; i += 9) for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { P2[L + i + k * 3 + q] = p[i + (2 - k) * 3 + q]; N2[L + i + k * 3 + q] = -n[i + (2 - k) * 3 + q]; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P2, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); return o;
}
// Fels: verbeulte Kugel mit harten Kanten
export function rock(w, h, d, { detail = 1, rough = .3, s = rnd() * 50 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.3 + s, y * 1.3 + s * .7, z * 1.3) * rough * 1.6; p.setXYZ(i, x * k * w / 2, y * k * h / 2, z * k * d / 2); } g.computeVertexNormals(); return g;
}
// Schlauch entlang von Punkten, r(u) = Dicke
export function tube(pts, r, n = 10, seg = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), F = c.computeFrenetFrames(n), R = typeof r === 'function' ? r : () => r, v = new THREE.Vector3();
  return sheet(seg, n, (u, w) => { const i = Math.round(w * n), a = -u * Math.PI * 2; c.getPointAt(w, v); const k = R(w), N = F.normals[i], B = F.binormals[i]; return [v.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * k, v.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * k, v.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * k]; });
}
// Blatt entlang +z, hängt nach unten durch
export const leaf = (l, w, droop = .5, n = 4) => sheet(2, n, (u, v) => { const x = (u - .5) * w * Math.sin(Math.min(1, v * 1.06 + .08) * Math.PI) ** .7; return [x, Math.sin(v * 1.9) * l * .34 - v * v * l * droop + Math.abs(u - .5) * w * .3, v * l]; }, { twice: true });
export const fern = (n, l, w, droop) => fuse(Array.from({ length: n }, (_, i) => [leaf(l * rr(.75, 1.1), w, droop * rr(.7, 1.3)), '#ffffff', [0, 0, 0], [rr(-22, 4), i / n * 360 + rr(-14, 14), 0]]));
// Gebirgszug rundherum
export const ridge = (R, h, s, n = 120) => sheet(n, 3, (u, v) => { const a = u * Math.PI * 2, q = Math.max(0, .55 + .45 * noise(Math.cos(a) * 3 + s, s, Math.sin(a) * 3) + .22 * noise(Math.cos(a) * 11, s * 2, Math.sin(a) * 11)); return [Math.cos(a) * (R + v * 7), -3 + q * h * v, Math.sin(a) * (R + v * 7)]; }, { hard: true, flip: true });
// Insel: Platte mit unregelmäßigem Rand und schroffen Wänden nach unten
export const island = (ax, az, h, s = 3) => sheet(72, 7, (u, v) => { const a = u * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), q = (k, r) => Math.sign(k) * Math.abs(k) ** .62 * r, j = Math.round(v * 7), w = j < 2 ? j : 1 + noise(c * 4 + s, j * 1.3, d * 4) * .07 - (j - 2) * .012, k = j < 2 ? 1 + noise(c * 3 + s, 0, d * 3) * .05 * j : w; return [q(c, ax) * (j ? k : 0), j < 2 ? 0 : -(j - 1) / 6 * h, q(d, az) * (j ? k : 0)]; }, { hard: true, flip: true });

// Kachelbares Zellenmuster (Lava, Wasser): ramp(abstand zur Fuge 0..1, zufall der Zelle) => [r, g, b]
export function cells(size, n, ramp, warp = .5) {
  return canvasTexture(size, size, c => {
    const im = c.createImageData(size, size), pts = Array.from({ length: n * n }, (_, i) => [(i % n + .5 + (rnd() - .5) * .9) / n, (Math.floor(i / n) + .5 + (rnd() - .5) * .9) / n, rnd()]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let u = x / size, v = y / size; const T = Math.PI * 2; u += Math.sin((v * 3 + Math.sin(u * T) * .2) * T) * .02 * warp; v += Math.sin((u * 2 + .3) * T) * .03 * warp; let a = 9, b = 9, id = 0; const cx = Math.floor(u * n), cy = Math.floor(v * n);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, p = pts[((gy % n + n) % n) * n + (gx % n + n) % n], dx = p[0] + Math.floor(gx / n) - u, dy = p[1] + Math.floor(gy / n) - v, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; }
      const q = ramp(Math.min(1, (b - a) * n), id, u, v), k = (y * size + x) * 4; im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = 255;
    } c.putImageData(im, 0, 0);
  }, { repeat: [1, 1] });
}
// Unregelmäßiges Wabenpflaster auf die Leinwand: draw(pfad, zufall, x, y). Gleicher Aufruf ergibt immer dasselbe Muster, darum passen Farbe, Glut und Höhe zusammen.
export function honeycomb(c, W, H, size, draw, gap = .06) {
  const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, w = size * Math.sqrt(3), jit = (x, y) => { const a = Math.round(x * 2 / w * 1), b = Math.round(y * 4 / size * .5); return [x + (h(a, b) - .5) * size * .55, y + (h(b + 9, a + 4) - .5) * size * .55]; };
  for (let r = -1; r * size * 1.5 < H + size; r++) for (let q = -1; q * w < W + w; q++) { const x = (q + (r & 1) / 2) * w, y = r * size * 1.5, L = Array.from({ length: 6 }, (_, i) => jit(x + Math.sin(i * Math.PI / 3) * size, y + Math.cos(i * Math.PI / 3) * size)), mx = L.reduce((s, p) => s + p[0], 0) / 6, my = L.reduce((s, p) => s + p[1], 0) / 6; c.beginPath(); for (const [a, b] of L) c.lineTo(a + (mx - a) * gap, b + (my - b) * gap); c.closePath(); draw(h(r + 5, q + 2), mx, my); }
}

// Leute in Gewändern: einfache Figuren für den Hintergrund. arms = [linke, rechte Hand] als [x, y, z]
export function person({ robe = '#4a3a5a', sash = '#c8904a', cape, skin = '#a87850', hair = '#1c1512', hat = '', arms = [[-.3, .95, .16], [.3, .95, .16]], sit = false, trousers = false, beard = '' }) {
  const y = sit ? -.46 : 0, L = [], A = (x, h, z) => [x, h + y, z], lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 14), fold = col => (a, b, d, nx, ny) => mix(col, '#120c14', .34 - .3 * Math.sin(Math.atan2(a, d) * 9) * (b < 1.05 + y ? 1 : .4) - ny * .25);
  if (sit) L.push([blob(.78, .34, .72, .75, 14), fold(robe), [0, .2, .1]]); else if (trousers) for (const q of [-1, 1]) L.push([tube([[q * .1, .95, 0], [q * .2, .5, q * .1], [q * .27, .06, q * .16]], u => .12 - u * .025, 6, 9), fold(robe)], [blob(.13, .1, .28, .7, 8), skin, [q * .27, .05, q * .16 + .05]]); else L.push([lathe([[.001, .02], [.3, .02], [.29, .3], [.22, .8], [.17, 1.02]]), fold(robe)]);
  L.push([lathe([[.17, .92 + y], [.165, 1.05 + y], [.2, 1.3 + y], [.17, 1.42 + y], [.06, 1.5 + y]]), fold(robe)], [cyl(.178, .18, .1, 14), sash, A(0, 1.02, 0)], [cyl(.05, .055, .12, 10), skin, A(0, 1.5, 0)], [blob(.19, .24, .21, .9, 12), skin, A(0, 1.65, .005)], [blob(.205, .17, .22, .9, 12), hair, A(0, 1.71, -.022)], [blob(.03, .04, .04, 1, 6), skin, A(0, 1.645, .11)]);
  arms.forEach(([hx, hy, hz], i) => { const q = i ? 1 : -1, s = [q * .2, 1.36 + y, 0], h = [hx, hy + y, hz], e = [(s[0] + h[0]) / 2 + q * .07, (s[1] + h[1]) / 2 - .06, (s[2] + h[2]) / 2 - .04]; L.push([tube([s, e, h], u => .062 + u * .03, 6, 8), fold(robe)], [blob(.09, .09, .1, .9, 8), skin, h]); });
  if (cape) { L.push([sheet(12, 6, (u, v) => { const a = (u - .5) * 3.5 + Math.PI, r = .2 + v * .24 + Math.sin(u * 26) * .018 * v; return [Math.sin(a) * r, 1.42 + y - v * (sit ? .75 : 1.2) + Math.sin(u * 38) * .025 * v, Math.cos(a) * r * .9]; }, { twice: true }), (a, b, d) => mix(cape, '#0c1210', .3 - .35 * Math.sin((b - y) * 34 + Math.sin(Math.atan2(a, d) * 8) * 2))]); L.push([new THREE.TorusGeometry(.13, .055, 6, 14), cape, A(0, 1.45, -.01), [90, 0, 0]]); }
  if (hat === 'stroh') L.push([cyl(.02, .36, .2, 18), (a, b, d) => mix('#c8a45c', '#7a5a2c', .4 + .4 * Math.sin(Math.hypot(a, d) * 90)), A(0, 1.8, 0)]);
  if (hat === 'kapuze') L.push([blob(.28, .33, .27, .9, 12), cape || robe, A(0, 1.7, -.085)]);
  if (hat === 'blatt') for (let i = 0; i < 7; i++) L.push([leaf(.3, .1, .2, 3), i % 2 ? '#5a9a4a' : '#8ab84a', A(0, 1.77, -.02), [-58, i * 30 - 90, 0]]);
  if (hat === 'knoten') L.push([blob(.1, .1, .1, 1, 8), hair, A(0, 1.83, -.03)], [cyl(.108, .108, .035, 14), sash, A(0, 1.72, 0)]);
  if (hat === 'maske') L.push([blob(.215, .13, .225, .9, 12), robe, A(0, 1.6, .004)], [cyl(.112, .112, .05, 14), sash, A(0, 1.745, 0)]);
  if (beard) L.push([blob(.14, .26, .09, .8, 8), beard, A(0, 1.52, .085)], [blob(.15, .035, .05, .8, 8), beard, A(0, 1.605, .105)]);
  return fuse(L);
}
