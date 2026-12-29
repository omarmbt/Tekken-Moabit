// Stimmung je Arena: Farbabstimmung wie im Film, Himmelslicht für Metall und Leder, wild gewachsenes Grün, Sonnenstrahlen und ferne Bauten. Nur Optik.
import * as THREE from 'three';
import { box, cyl, merge, toon, canvasTexture, GRADE, HAUT } from './build.js';

// Farbabstimmung: [Schatten r g b, Lichter r g b, Buntheit, Kontrast, Helligkeit], alles als Abweichung, 0 = unverändert
const FILM = {
  platz: [-.10, -.02, .16, .10, .02, -.10, .16, .16, .06], ubahn: [-.12, .06, .08, .06, .04, -.06, .10, .16, .02], dach: [-.12, -.02, .22, .10, .01, -.02, .18, .18, .08], spree: [-.08, .02, .10, .10, .04, -.10, .20, .16, .04],
  gym: [.02, -.02, .02, .10, .03, -.12, .06, .18, .06], vulkan: [.06, -.06, -.02, .12, .02, -.14, .08, .20, .06], sturm: [-.12, .02, .12, .04, .03, -.02, .16, .18, .08], dschungel: [-.10, .04, .04, .12, .06, -.12, .12, .18, .08],
  dojo: [-.10, -.02, .18, .12, .03, -.08, .16, .16, .06], loewen: [-.02, 0, .10, .10, .04, -.10, .10, .18, .04], stadt: [-.02, 0, .02, .10, .02, -.08, .04, .12, .04],
};
export function film(id) { const F = FILM[id] || FILM.stadt; GRADE.set(F); HAUT.set(F.map((v, i) => i < 6 ? v * .3 : i === 6 ? v * .7 : v)); }
const mild = c => { const q = new THREE.Color(c), l = .21 * q.r + .72 * q.g + .07 * q.b; return '#' + q.lerp(new THREE.Color(l, l, l), .5).getHexString(); }; // halb so bunt, sonst färbt der Himmel die Haut

// Himmelslicht: aus den Farben von Himmel, Haupt- und Gegenlicht der Arena. Gleich hell für alle, damit niemand im Dunkeln steht, und gleich groß, darum ohne neue Grafikprogramme.
export class Himmel {
  constructor(r) { this.pm = new THREE.PMREMGenerator(r); this.D = new Map(); }
  von(id, sky, L) {
    sky = sky?.map(([t, c]) => [t, mild(c)]); L = L.map(v => typeof v === 'string' ? mild(v) : v); let e = this.D.get(id); if (e) { this.D.delete(id); this.D.set(id, e); return e.texture; }
    const hell = new THREE.Color(), S = sky || [[0, L[2]], [.7, L[2]], [1, L[5]]], sc = new THREE.Scene(), lum = c => { hell.set(c); return .21 * hell.r + .72 * hell.g + .07 * hell.b; };
    const k = Math.min(9, .24 / (S.reduce((a, q) => a + lum(q[1]), 0) / S.length + .01)), dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: canvasTexture(64, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); S.forEach(([t, col]) => g.addColorStop(t * .52, col)); g.addColorStop(.56, L[3]); g.addColorStop(1, L[3]); c.fillStyle = g; c.fillRect(0, 0, W, H); }) })); dome.material.color.setScalar(k); sc.add(dome);
    for (const [x, y, z, s, c, p] of [[-7, 7, 8, 4, L[0], 6], [9, 5, 3, 2.4, L[0], 5], [2, 6, -10, 3.4, L[5], 7], [-10, 4, -4, 2.4, L[5], 6]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s * .5, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p) })); m.position.set(x, y, z); sc.add(m); }
    e = this.pm.fromScene(sc, .03); sc.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); this.D.set(id, e);
    if (this.D.size > 4) { const [alt, w] = [...this.D].find(([k]) => k !== 'platz'); /* Platz bleibt, den nutzt auch die Vorschau */ this.D.delete(alt); w.dispose(); } return e.texture;
  }
}

let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], C = new THREE.Color();
// Blätter und Halme direkt als Dreiecke, alles einer Seite in einem Stück
class Gruen {
  constructor() { this.P = []; this.N = []; this.C = []; }
  tri(a, b, c, n, col, k) { C.set(col).multiplyScalar(k); for (const p of [a, b, c]) { this.P.push(...p); this.N.push(...n); this.C.push(C.r, C.g, C.b); } }
  blatt(x, y, z, s, col) { const a = rr(-.9, .9) + Math.PI, c = Math.cos(a), q = Math.sin(a), t = rr(.02, .09), at = (u, v, w) => [x + (u * c - v * q) * s, y + (u * q + v * c) * s, z + w], n = [rr(-.5, .5), rr(-.1, .7), .8], k = rr(.55, 1.15), o = at(0, -.1, .01), e = at(0, 1, t), l = at(-.5, .3, t * .4), r = at(.5, .3, t * .4); this.tri(o, e, l, n, col, k * .86); this.tri(o, r, e, n, col, k); }
  // Ranke klettert von (x, y) nach oben und verzweigt sich
  ranke(x, y, z, hoch, cols, s = .16, dicht = 5) { let a = 0; const top = y + hoch; while (y < top) { a = a * .8 + rr(-.35, .35); x += Math.sin(a) * .09; y += .085; const u = 1 - (top - y) / hoch, w = .34 * (1 - u * .75) * Math.min(1, hoch / 2); for (let i = 0; i < dicht; i++) this.blatt(x + rr(-w, w), y + rr(-.09, .09), z + rr(0, .05), s * rr(.6, 1.15), pick(cols)); if (rnd() < .06 && hoch > 1) this.ranke(x, y, z, hoch * .3, cols, s, dicht - 1); } }
  gras(x, z, h, cols, n = 9) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, px = x + rr(-.13, .13), pz = z + rr(-.13, .13), l = h * rr(.5, 1.15), b = rr(.05, .22) * l, w = .014 + l * .02, dx = Math.cos(a), dz = Math.sin(a), p = [px - dz * w, 0, pz + dx * w], q = [px + dz * w, 0, pz - dx * w], t = [px + dx * b, l, pz + dz * b], c = pick(cols), k = rr(.6, 1.1); this.tri(p, q, t, [0, 1, 0], c, k); this.tri(q, p, t, [0, 1, 0], c, k); } }
  fertig(g, mat) { if (!this.P.length) return; const G = new THREE.BufferGeometry(); for (const [n, a] of [['position', this.P], ['normal', this.N], ['color', this.C]]) G.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(G, mat); g.add(m); return m; }
}
const EFEU = ['#4c7a38', '#5f8f42', '#3a6432', '#6f9a4a'], HERBST = ['#4c7a38', '#7a8a3a', '#b8652e', '#a8402e', '#5f8f42'], MOOS = ['#5a7a4a', '#46684a', '#6f8a58', '#3c5a44'], STEPPE = ['#c8a058', '#a8803e', '#d8b46a', '#8a6a34'];
const strahlTex = () => canvasTexture(64, 128, (c, W, H) => { const I = c.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / (W - 1) * 2 - 1, v = y / (H - 1), k = (1 - u * u) ** 2 * (.72 + .28 * Math.sin(x * .55) * Math.sin(x * .23)) * Math.min(1, v * 5) * Math.min(1, (1 - v) * 7); I.data.set([255, 255, 255, Math.max(0, k) * 255], (y * W + x) * 4); } c.putImageData(I, 0, 0); });
// Schräge Lichtbahnen: [Farbe, Deckkraft, Neigung, Liste aus [x, z, Breite, Höhe]]
const STRAHL = {
  dschungel: ['#ffeaa8', .36, .42, [[-6, -5.5, 2.6, 11], [-1.5, -8.5, 1.7, 12], [3.4, -6.5, 3, 12], [8.4, -7.5, 2, 11], [-8, 5, 2.6, 11], [4, 8, 2.6, 12], [-2, 8.5, 2, 12], [10.5, 1, 2.6, 11], [-10.8, -1, 2.4, 11]]],
  spree: ['#ffe2a8', .22, .7, [[-9, -9.5, 3.6, 12], [-2, -10.5, 2.4, 12], [5.5, -9.5, 4, 12], [-6, 9.5, 3.4, 12], [3, 10, 2.6, 12], [9, 9.5, 3, 12]]],
  dojo: ['#b8ccff', .24, -.5, [[-9.5, -6.5, 2.8, 11], [9.5, -7, 3.2, 11], [-8, 8, 3, 11], [1, 9, 2.4, 11], [8, 8, 3, 11]]],
  gym: ['#ffdca0', .16, .3, [[-6, -6.2, 2.2, 6.2], [0, -6.4, 2.2, 6.2], [6, -6.2, 2.2, 6.2], [-6, 6.2, 2.2, 6.2], [0, 6.4, 2.2, 6.2], [6, 6.2, 2.2, 6.2]]],
};

export function schmuck(id, { scene, anim, wing, CAGE }, o, extra) {
  seed = 5; const mat = toon({ roughness: .85 }), seiten = f => { for (const [rot, half, dist] of [[0, CAGE.x, CAGE.z], [Math.PI, CAGE.x, CAGE.z], [Math.PI / 2, CAGE.z, CAGE.x], [-Math.PI / 2, CAGE.z, CAGE.x]]) { const G = new Gruen(); f(G, half, rot, dist === CAGE.z); if (G.P.length) G.fertig(wing(o, rot, dist).near, mat); } };
  const rand = (n, h, cols, weit = 1) => { const G = new Gruen(); for (let i = 0; i < n; i++) { const lang = rnd() < .6, s = rnd() < .5 ? -1 : 1, x = lang ? rr(-CAGE.x, CAGE.x) : s * (CAGE.x + rr(.08, weit)), z = lang ? s * (CAGE.z + rr(.08, weit)) : rr(-CAGE.z, CAGE.z); G.gras(x, z, h * rr(.6, 1.2), cols); } G.fertig(scene, mat); };
  if (id === 'platz') { // Efeu am Zaun und zwischen den Häusern, Gras in den Ritzen
    seiten((G, h, rot, lang) => { for (const q of [-1, 1]) for (const [d, y] of [[.2, 2.9], [.6, 2.3], [1.1, 1.7], [1.7, .9]]) G.ranke(q * (h - d), 0, .03, y * rr(.8, 1.1), HERBST, .15, 4); if (lang) for (const x of [-10.5, -3.5, 3.5, 10.5]) for (const d of [-.2, .3]) G.ranke(x + d, 0, -10.95, rr(3, 6.5), HERBST, .34, 3); }); rand(120, .24, ['#6a8a3e', '#8a9a48', '#4f7236'], .5);
  }
  if (id === 'dach') seiten((G, h, rot, lang) => { if (lang) for (const x of [-5.2, -4.9, 4.6, 4.85]) G.ranke(x, 0, -1.13, rr(1.2, 2), EFEU, .14, 5); for (const q of [-1, 1]) for (const d of [.1, .7, 1.4]) G.ranke(q * (h - d), 0, -2.08, rr(.7, 1), EFEU, .13, 5); });
  if (id === 'spree') { seiten((G, h, rot, lang) => { if (rot === 0) for (const x of [-9.9, -9.2, -7.5, 7.5, 9.4, 10]) G.ranke(x, 0, Math.abs(x) === 7.5 ? -.12 : .04, Math.abs(x) === 7.5 ? 2.2 : 1.05, EFEU, .13, 5); if (!lang) for (const x of [-6.6, -5.9, 5.8, 6.7]) G.ranke(x, 0, .04, 1.05, EFEU, .13, 5); }); const G = new Gruen(); for (let i = 0; i < 260; i++) G.gras(rr(-14, 14), CAGE.z + rr(4.4, 9), rr(.18, .42), ['#7a9a4a', '#94aa58', '#5f8040'], 7); G.fertig(scene, mat); }
  if (id === 'sturm') { seiten((G, h) => { for (const q of [-1, 1]) for (let i = 0; i < 6; i++) G.ranke(q * h * rr(.52, 1.06), 0, -1.19, rr(.6, 1.6), MOOS, .15, 5); }); rand(110, .3, ['#6a7a5a', '#7e8a66', '#4f6250'], 1.1); }
  if (id === 'loewen') rand(170, .5, STEPPE, 2.4);
  if (id === 'dojo') rand(90, .26, ['#7a9a6a', '#5f8060', '#90a878'], .5);
  if (id === 'sturm') { // Burg auf der Klippe am Horizont, mit Licht in den Fenstern
    const N = [], F = [], st = ['#46545c', '#3c4a52', '#505e64'], turm = (x, z, r, h, dach) => { N.push([cyl(r, r * 1.12, h, 12), pick(st), [x, h / 2, z]], [cyl(r * 1.22, r * 1.05, .5, 12), '#56646a', [x, h, z]]); if (dach) N.push([cyl(.02, r * 1.36, r * 2.5, 12), '#2c3644', [x, h + .25 + r * 1.25, z]]); else for (let i = 0; i < 8; i++) N.push([box(r * .4, .5, r * .3), '#56646a', [x + Math.cos(i * .785) * r * 1.05, h + .45, z + Math.sin(i * .785) * r * 1.05], [0, -i * 45, 0]]); for (let y = h * .45; y < h - .6; y += 1.5) F.push([box(.26, .55, .1), '#ffc870', [x + rr(-.3, .3) * r, y, z + r * 1.06]]); };
    const mauer = (x0, x1, h, z) => { N.push([box(x1 - x0, h, 1), pick(st), [(x0 + x1) / 2, h / 2, z]]); for (let x = x0 + .3; x < x1; x += .8) N.push([box(.44, .42, 1), '#56646a', [x, h + .2, z]]); };
    N.push([cyl(7.4, 11.5, 5, 9), '#333f45', [0, -2.4, -1]], [cyl(4, 6, 2, 8), '#38454b', [5, -.8, 2]]); mauer(-6, 6, 2.8, 1.6); mauer(-3.4, 3.4, 4.6, -1.4); turm(-6, 1.4, 1.1, 5, 1); turm(6, 1.4, 1.1, 4.6, 0); turm(-3, -1.6, 1, 7.2, 1); turm(2.9, -1.8, 1.25, 8.6, 1); turm(.2, -3, 1.6, 6.4, 0); N.push([box(1.5, 1.9, .3), '#1a2024', [0, .95, 2.1]]);
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge(N), mat), new THREE.Mesh(merge(F), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))); g.position.set(-10, -2.2, -50); g.scale.setScalar(.82); g.rotation.y = .2; scene.add(g);
  }
  if (id === 'dojo') { // Turm mit geschwungenen Dächern in der Ferne
    const N = [], F = []; let y = 0; for (let i = 0; i < 5; i++) { const w = 4.4 - i * .62; N.push([box(w, 1.5, w), '#6a4a44', [0, y + .75, 0]], [cyl(w * .52, w * .98, .7, 4), '#2c3450', [0, y + 1.8, 0], [0, 45, 0]], [cyl(w * .98, w * 1.04, .1, 4), '#8a4a3c', [0, y + 1.42, 0], [0, 45, 0]]); for (const x of [-.28, .28]) F.push([box(w * .22, .7, .08), '#ffcf80', [x * w, y + .75, w / 2 + .03]]); y += 2; } N.push([cyl(.03, .12, 2.6, 8), '#c8a45a', [0, y + 1.1, 0]], [cyl(5, 8, 3, 9), '#3a4660', [0, -1.5, 0]]);
    for (const [x, z, k] of [[-17, -34, 1], [20, 36, .9]]) { const g = new THREE.Group(); g.add(new THREE.Mesh(merge(N), mat), new THREE.Mesh(merge(F), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))); g.position.set(x, -.6, z); g.scale.setScalar(k * .72); g.rotation.y = z > 0 ? Math.PI + .3 : .3; scene.add(g); }
  }
  const L = STRAHL[id]; if (L) { // zwei gekreuzte Flächen je Strahl, alles ein einziges Objekt
    const [col, op, neig, liste] = L, P = [], U = [], I = []; for (const [x, z, w, h] of liste) for (const a of [0, 1.25]) { const n = P.length / 3, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2, s = neig * h; P.push(x + s - dx * .55, h, z - dz * .55, x + s + dx * .55, h, z + dz * .55, x - dx, .02, z - dz, x + dx, .02, z + dz); U.push(0, 1, 1, 1, 0, 0, 1, 0); I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: strahlTex(), color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 2; scene.add(m); extra.push(m); anim.push(t => { m.material.opacity = op * (.82 + .18 * Math.sin(t * .5)); });
  }
}
