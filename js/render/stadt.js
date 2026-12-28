// Die offene Welt „Schattentore“: der Kiez bei Nacht. Karte aus data/welt.js, hier nur Optik.
// Häuserwände zeichnen nur ihre Vorderseite: Steht die Kamera im Haus, sieht man einfach hindurch. Alles Gleiche steckt in einer Form, damit wenig gezeichnet wird.
import * as THREE from 'three';
import { toon, merge, box, cyl, blob, canvasTexture } from './build.js';
import { FLOOR } from './crater.js';
import { Crowd } from './crowd.js';
import { BUILDINGS, facade, sign, glowTex, car, tree, bins } from './arena.js';
import { STADT, HAEUSER, PLAETZE, DINGE, LAGER, SPAETI, TORE } from '../data/welt.js';

let seed = 91; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
const RAND = 1.9, X = STADT.x, Z = STADT.z; // RAND = Gehweg um jeden Block
const inR = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const BLOECKE = [...HAEUSER, ...Object.values(PLAETZE)];

// ---- Böden: jede Stelle gehört genau einer Fläche, sonst flimmern sie ----
const tile = (size, draw) => canvasTexture(size, size, draw, { repeat: [1, 1] });
const speckle = (c, W, n, a, b, s = 2) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(rnd() * W, rnd() * W, s, s); } };
const BODEN = {
  asphalt: [8, () => tile(512, (c, W) => { c.fillStyle = '#4b4a5e'; c.fillRect(0, 0, W, W); speckle(c, W, 9000, 'rgba(190,190,220,.12)', 'rgba(8,6,20,.2)'); for (let i = 0; i < 7; i++) { c.strokeStyle = 'rgba(16,12,26,.5)'; c.lineWidth = 2; c.beginPath(); let x = rnd() * W, y = rnd() * W; c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += rr(-40, 40), y += rr(-40, 40)); c.stroke(); } })],
  gehweg: [3.8, () => tile(256, c => { c.fillStyle = '#3d3a4e'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const v = rnd() * 14; c.fillStyle = `rgb(${108 + v},${102 + v},${120 + v})`; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); } })],
  park: [6, () => tile(512, (c, W) => { c.fillStyle = '#2f4a38'; c.fillRect(0, 0, W, W); for (let i = 0; i < 9000; i++) { const v = rnd(); c.strokeStyle = `rgba(${50 + v * 50},${84 + v * 60},${52 + v * 30},.5)`; c.lineWidth = 1.4; const x = rnd() * W, y = rnd() * W; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-3, 3), y - rr(3, 9)); c.stroke(); } })],
  hof: [6, () => tile(512, (c, W) => { c.fillStyle = '#5c5450'; c.fillRect(0, 0, W, W); for (let i = 0; i < 5000; i++) { const v = rnd() * 60; c.fillStyle = `rgba(${70 + v},${64 + v},${62 + v},.7)`; c.beginPath(); c.arc(rnd() * W, rnd() * W, rr(1, 3.4), 0, 7); c.fill(); } })],
  baustelle: [7, () => tile(512, (c, W) => { c.fillStyle = '#7a6448'; c.fillRect(0, 0, W, W); speckle(c, W, 8000, 'rgba(240,210,160,.13)', 'rgba(40,24,12,.18)', 2.4); for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(50,34,22,.16)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * W, rr(20, 80), rr(8, 26), rnd() * 3, 0, 7); c.fill(); } })],
  bolzplatz: [0, () => canvasTexture(1024, 666, (c, W, H) => { c.fillStyle = '#2466c0'; c.fillRect(0, 0, W, H); speckle(c, W, 9000, 'rgba(255,255,255,.07)', 'rgba(5,15,70,.14)'); c.strokeStyle = '#f2eee0'; c.lineWidth = 6; c.strokeRect(24, 24, W - 48, H - 48); c.beginPath(); c.moveTo(W / 2, 24); c.lineTo(W / 2, H - 24); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 90, 0, 7); c.stroke(); for (const q of [24, W - 174]) c.strokeRect(q, H / 2 - 150, 150, 300); })],
};
function boeden(scene) {
  const black = canvasTexture(2, 2, c => c.fillRect(0, 0, 2, 2)), rau = tile(256, (c, W) => { c.fillStyle = 'rgb(150,205,0)'; c.fillRect(0, 0, W, W); for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${rnd() * 255 | 0},${150 + rnd() * 90 | 0},0,.2)`; c.fillRect(rnd() * W, rnd() * W, 1.6, 1.6); } }), E = 14;
  const cut = (k, a, b, pad) => [...new Set([a, b, ...BLOECKE.flatMap(r => [r[k + '0'] - pad, r[k + '0'], r[k + '1'], r[k + '1'] + pad])])].filter(v => v >= a && v <= b).sort((p, q) => p - q), xs = cut('x', -X - E, X + E, RAND), zs = cut('z', -Z - .4, Z + E, RAND), geo = {};
  const art = (x, z) => { for (const k in PLAETZE) if (inR(PLAETZE[k], x, z)) return k; if (HAEUSER.some(r => inR(r, x, z))) return ''; return BLOECKE.some(r => inR(r, x, z, RAND)) ? 'gehweg' : 'asphalt'; };
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], c = zs[j], d = zs[j + 1], k = art((a + b) / 2, (c + d) / 2); if (!k) continue; const G = geo[k] ||= { p: [], u: [], n: [] }, s = BODEN[k][0], r = PLAETZE[k], uv = (x, z) => s ? [x / s, -z / s] : [(x - r.x0) / (r.x1 - r.x0), 1 - (z - r.z0) / (r.z1 - r.z0)];
    for (const [x, z] of [[a, c], [a, d], [b, c], [b, c], [a, d], [b, d]]) { G.p.push(x, 0, z); G.n.push(0, 1, 0); G.u.push(...uv(x, z)); }
  }
  for (const k in geo) {
    const g = new THREE.BufferGeometry(), G = geo[k]; g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.u, 2));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: BODEN[k][1](), roughnessMap: rau, bumpMap: rau, bumpScale: 1.4, roughness: 1, emissiveMap: black, emissive: '#000000', envMapIntensity: .8 })); m.renderOrder = FLOOR; m.receiveShadow = true; scene.add(m);
  }
}

// ---- Häuserwände: eine Form je Fassade. face = [x, z, nach außen zeigende Richtung, Länge, Höhe] ----
function waende(scene, faces, zier) {
  const mats = BUILDINGS.map(b => new THREE.MeshBasicMaterial({ map: facade(b), color: '#8d88bd' })), G = mats.map(() => ({ p: [], u: [], n: [] })); let last = -1;
  for (const [cx, cz, nx, nz, len, h] of faces) {
    const n = Math.max(1, Math.round(len / 6.8)), w = len / n; for (let i = 0; i < n; i++) {
      let k; do k = Math.floor(rnd() * mats.length); while (k === last); last = k; const g = G[k], q = -len / 2 + i * w, tx = nz, tz = -nx, a = [cx + tx * q, cz + tz * q], b = [cx + tx * (q + w), cz + tz * (q + w)], H = h + ((i + k) % 3) * .5 - .4;
      for (const [[x, z], y, u, v] of [[a, 0, 0, 0], [b, 0, 1, 0], [b, H, 1, 1], [a, 0, 0, 0], [b, H, 1, 1], [a, H, 0, 1]]) { g.p.push(x, y, z); g.n.push(nx, 0, nz); g.u.push(u, v); }
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, B = BUILDINGS[k], quer = nx ? [.5, w] : [w, .5]; zier.push([box(quer[0], .32, quer[1]), B.trim, [mx + nx * .12, H, mz + nz * .12]], [box(nx ? .34 : w, .16, nx ? w : .34), B.trim, [mx + nx * .1, H * .21, mz + nz * .1]]);
      if (k === 2 || k === 4 || k === 1) { const col = { 1: '#2a9d5b', 2: '#c4262e', 4: '#d9a21f' }[k]; for (let s = 0; s < 6; s++) { const o = (s - 2.5) * w / 6.6; zier.push([box(nx ? 1 : w / 6.6, .05, nx ? w / 6.6 : 1), s % 2 ? col : '#d8d0c0', [mx + nx * .55 + tx * o, H * .185, mz + nz * .55 + tz * o], nx ? [0, 0, -nx * 20] : [nz * 20, 0, 0]]); } }
    }
  }
  G.forEach((g, k) => { if (!g.p.length) return; const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); scene.add(new THREE.Mesh(m, mats[k])); });
}

const swirlTex = () => canvasTexture(256, 256, c => { // Strudel im Tor, weiß, wird je Tor eingefärbt
  const g = c.createRadialGradient(128, 128, 4, 128, 128, 126); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.22, 'rgba(255,255,255,.75)'); g.addColorStop(.7, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.lineCap = 'round';
  for (let i = 0; i < 7; i++) for (let k = 0; k < 34; k++) { const p = q => { const a = i / 7 * 6.283 + q * 3.6, r = 8 + q * 112; return [128 + Math.cos(a) * r, 128 + Math.sin(a) * r]; }; c.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.45)'; c.lineWidth = 1 + 9 * Math.sin((k + 1) / 35 * Math.PI); c.beginPath(); c.moveTo(...p(k / 34)); c.lineTo(...p((k + 1) / 34)); c.stroke(); }
});
const saeule = () => canvasTexture(8, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });

export function buildStadt(world, lights) {
  seed = 91; const scene = new THREE.Group(); world.add(scene); const { sun, rim } = lights, extra = [], P = [], add = (...a) => P.push(a);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); for (const q of [[0, '#05040f'], [.4, '#0e0d26'], [.64, '#221a48'], [.8, '#44307a'], [.92, '#5a3f86'], [1, '#2a2350']]) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#e8e6ff'; for (let i = 0; i < 240; i++) c.fillRect(rnd() * W, rnd() * H * .62, 1.8, 1.8);
    const m = c.createRadialGradient(700, 200, 8, 700, 200, 70); m.addColorStop(0, '#f2ecff'); m.addColorStop(.3, '#d9ccff'); m.addColorStop(.36, 'rgba(180,150,255,.35)'); m.addColorStop(1, 'rgba(150,110,255,0)'); c.fillStyle = m; c.fillRect(620, 120, 160, 160);
    for (let i = 0; i < 22; i++) { c.fillStyle = 'rgba(130,100,200,.16)'; c.beginPath(); c.ellipse(rnd() * W, H * rr(.5, .72), rr(60, 160), rr(5, 13), 0, 0, 7); c.fill(); }
  }) })); sky.renderOrder = -2; scene.add(sky); boeden(scene);

  // Häuser und die Straßenzüge ringsum
  const F = []; for (const { x0, x1, z0, z1, h } of HAEUSER) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; F.push([cx, z1, 0, 1, x1 - x0, h], [cx, z0, 0, -1, x1 - x0, h], [x1, cz, 1, 0, z1 - z0, h], [x0, cz, -1, 0, z1 - z0, h]); }
  F.push([0, Z + .55, 0, -1, X * 2 + 1, 13], [-X - .55, .3, 1, 0, Z * 2 + 1.4, 12.5], [X + .55, .3, -1, 0, Z * 2 + 1.4, 12.5]); waende(scene, F, P);
  // Straßenlinien
  const L = [], dash = (x, z, w, d) => L.push([new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#a9a6b8', [x, .008, z]]); for (const z of [-38, -12.5, 12.5, 38]) for (let x = -56; x <= 56; x += 4) if (![-32, 0, 32].some(q => Math.abs(q - x) < 7)) dash(x, z, 1.8, .14); for (const x of [-32, 0, 32]) for (let z = -30; z <= 30; z += 4) if (![-12.5, 12.5].some(q => Math.abs(q - z) < 7)) dash(x, z, .14, 1.8);
  for (const x of [-32, 0, 32]) for (const z of [-12.5, 12.5]) for (const q of [-1, 1]) for (let k = -3; k <= 3; k++) dash(x + q * 5.4, z + k * 1.15, 1.7, .55); // Zebrastreifen
  { const m = new THREE.Mesh(merge(L), toon({ transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = FLOOR + .2; m.receiveShadow = true; scene.add(m); }

  // Spree im Norden: Kaimauer, Geländer, Wasser und das andere Ufer
  add(box(X * 2 + 20, 1.6, .5), '#5a5468', [0, -.79, -Z - .5]); for (let x = -X; x <= X; x += 2) add(cyl(.035, .035, 1.05, 6), '#22283a', [x, .52, -Z - .35]); for (const y of [.55, 1.03]) add(cyl(.03, .03, X * 2, 6), '#22283a', [0, y, -Z - .35], [0, 0, 90]);
  const wasser = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 + 60, 34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 256, (c, W) => { c.fillStyle = '#232a5e'; c.fillRect(0, 0, W, W); for (let i = 0; i < 230; i++) { c.fillStyle = pick(['rgba(140,130,235,.4)', 'rgba(255,205,130,.4)', 'rgba(30,36,90,.6)', 'rgba(90,110,220,.4)']); c.fillRect(rnd() * W, rnd() * W, rr(12, 46), rr(1.5, 3.4)); } }, { repeat: [26, 7] }) })); wasser.position.set(0, -1.3, -Z - 17); wasser.renderOrder = FLOOR; scene.add(wasser);
  { const win = canvasTexture(256, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2c2756'); g.addColorStop(1, '#4a3c78'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let y = 0; y < 18; y++) for (let x = 0; x < 9; x++) { c.fillStyle = rnd() < .2 ? pick(['#ffd98a', '#ffc46b', '#a8d6ff']) : '#28244e'; c.fillRect(8 + x * 28, 6 + y * 28, 13, 17); } }, { repeat: [1, 1] }), g = { p: [], u: [] };
    for (let x = -X - 20; x < X + 20;) { const w = rr(8, 15), h = rr(8, 17), z = -Z - rr(33, 38); for (const [a, y, u, v] of [[x, -2, 0, 0], [x + w, -2, w / 12, 0], [x + w, h, w / 12, h / 26], [x, -2, 0, 0], [x + w, h, w / 12, h / 26], [x, h, 0, h / 26]]) { g.p.push(a, y, z); g.u.push(u, v); } x += w * rr(.8, 1.05); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); scene.add(new THREE.Mesh(m, new THREE.MeshBasicMaterial({ map: win, fog: false, color: '#8f88c8' }))); }

  // Kleinkram: Autos, Container, Bagger, Kran, Späti
  for (const d of DINGE) {
    const x = (d.x0 + d.x1) / 2, z = (d.z0 + d.z1) / 2, w = d.x1 - d.x0, t = d.z1 - d.z0;
    if (d.art === 'auto') car(add, x, z, d.farbe);
    else if (d.art === 'container') { add(box(w, 2.5, t), d.farbe, [x, 1.25, z]); for (let k = 0; k < w / .5 - 1; k++) for (const q of [-1, 1]) add(box(.14, 2.2, .05), '#1c1a28', [d.x0 + .4 + k * .5, 1.25, z + q * (t / 2 + .01)]); add(box(w + .06, .12, t + .06), '#1c1a28', [x, 2.5, z]); }
    else if (d.art === 'bagger') { add(box(2.6, .7, 2.4), '#2a2832', [x, .35, z]); add(box(1.9, 1.2, 1.9), '#e0a41c', [x - .2, 1.3, z]); add(box(.9, 1, 1), '#2c3a55', [x + .3, 2.2, z + .3]); add(box(2.6, .26, .3), '#e0a41c', [x - 1.7, 2.5, z - .2], [0, 0, -28]); add(box(1.9, .22, .26), '#e0a41c', [x - 3.1, 2.1, z - .2], [0, 0, 62]); add(blob(.8, .7, .9, .5, 8), '#3a3844', [x - 3.5, 1.1, z - .2]); }
    else if (d.art === 'kran') { for (let k = 0; k < 12; k++) { for (const [a, b] of [[-.45, -.45], [.45, -.45], [.45, .45], [-.45, .45]]) add(box(.1, 2, .1), '#e0a41c', [x + a, k * 2 + 1, z + b]); add(box(1, .07, 1), '#b8820f', [x, k * 2 + 2, z]); add(box(1.35, .06, .06), '#b8820f', [x, k * 2 + 1, z + .45], [0, 0, k % 2 ? 62 : -62]); } add(box(19, .5, .5), '#e0a41c', [x + 6, 24.2, z]); add(box(2, 1.2, 1), '#5a5468', [x - 3, 23.6, z]); add(cyl(.03, .03, 13, 5), '#1c1a28', [x + 12, 17.6, z]); }
    else if (d.art === 'spaeti') { // Nuris Späti: das letzte Licht im Kiez
      add(box(w, 2.7, t), '#2f5d50', [x, 1.35, z]); add(box(w + .5, .16, t + .7), '#1d3a33', [x, 2.78, z + .15]); add(box(w - .5, .1, .5), '#c9a06a', [x, 1, d.z1 + .2]);
      for (let k = 0; k < 8; k++) add(box(w / 8, .05, 1.1), k % 2 ? '#fff3dc' : '#e5383b', [d.x0 + (k + .5) * w / 8, 2.42, d.z1 + .5], [20, 0, 0]); const s = sign('NURIS SPÄTI', 3.6, .62, '#ffd21f', '#17121f'); s.position.set(x, 3.22, d.z1 + .12); scene.add(s);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w - .7, 1.1), new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(512, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#ffc861'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let r = 0; r < 2; r++) { for (let i = 0; i < 30; i++) { const h = rr(24, 42); c.fillStyle = pick(['#e5383b', '#2a9d5b', '#2f7fd6', '#ffd21f', '#f58b3c', '#8a4fd1', '#fff']); c.fillRect(4 + i * 17, 56 + r * 62 - h, 12, h); } c.fillStyle = '#6b3a2a'; c.fillRect(0, 56 + r * 62, W, 5); } }) })); f.position.set(x, 1.66, d.z1 + .02); scene.add(f);
      for (const [a, c] of [[d.x0 - .5, '#e5383b'], [d.x1 + .5, '#2f7fd6']]) for (let k = 0; k < 3; k++) add(box(.55, .32, .42), k % 2 ? '#c9a06a' : c, [a, .16 + k * .33, d.z1 - .4], [0, k * 9, 0]);
    }
  }
  for (const x of [-19.4, -12.6]) { add(box(1.7, .07, .62), '#b0713a', [x, .74, 1]); for (const q of [-.62, .62]) add(box(1.7, .06, .28), '#b0713a', [x, .44, 1 + q]); for (const a of [-.7, .7]) add(box(.07, .74, 1.4), '#22303a', [x + a, .37, 1]); } // Bierbänke
  // Lichterkette rund ums Lager
  const Q = [], ring = (n, r, f) => { for (let i = 0; i < n; i++) f(LAGER.x + Math.cos(i / n * 6.283 + .39) * r, LAGER.z + Math.sin(i / n * 6.283 + .39) * r * .72, i); }; ring(8, 6.8, (x, z) => add(cyl(.045, .06, 3.3, 8), '#22303a', [x, 1.65, z]));
  ring(64, 6.8, (x, z, i) => Q.push([blob(.13, .17, .13, 1, 6), ['#ffd98a', '#ffb347', '#ff9ac0', '#a8f0ff'][i % 4], [x, 3.2 - Math.sin((i % 8) / 8 * Math.PI) * .6, z]])); { const m = new THREE.Mesh(merge(Q), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(m); }
  // Bäume, Tonnen, Tore, Bauzaun
  const T = PLAETZE.park; for (const [x, z] of [[T.x0 + 1.4, T.z0 + 1.2], [T.x1 - 1.5, T.z0 + 1.4], [T.x0 + 1.6, T.z1 - 1.3], [T.x1 - 1.4, T.z1 - 1.5], [T.x0 + .9, 0], [T.x1 - .9, .4]]) tree(add, x, z, 1.25); for (const x of [-52, -40, 8, 24, 40, 54]) tree(add, x, -Z + .8, 1.05); for (const [x, z] of [[-36.7, -16], [36.7, -24], [-36.7, 26], [4.6, -26], [4.6, 3], [36.7, 2]]) tree(add, x, z, .9);
  bins(add, -40, 33); bins(add, 52, -7.6); bins(add, 9, -33.2); const S = PLAETZE.bolzplatz, stahl = '#3a62b4';
  for (const q of [S.x0 + .1, S.x1 - .1]) { const n = q < 45 ? -1 : 1; for (const z of [23.5, 26.5]) add(cyl(.05, .05, 2, 8), '#f2eee6', [q, 1, z]); add(cyl(.05, .05, 3.05, 8), '#f2eee6', [q, 2, 25], [90, 0, 0]); for (let k = 0; k < 11; k++) add(box(.02, 1.95, .02), '#c9d2e6', [q + n * .6, 1, 23.5 + k * .3]); }
  for (const x of [S.x0, S.x1]) for (const z of [S.z0, S.z1]) for (const [a, b] of [[x < 45 ? 1 : -1, 0], [0, z < 25 ? 1 : -1]]) { for (let k = 0; k < 3; k++) add(cyl(.05, .05, 3.4, 8), stahl, [x + a * k * 1.6, 1.7, z + b * k * 1.6]); for (const y of [.3, 1.8, 3.3]) add(box(a ? 3.2 : .05, .05, b ? 3.2 : .05), stahl, [x + a * 1.6, y, z + b * 1.6]); } // Zaunecken, dazwischen offen
  const B = PLAETZE.baustelle; for (let x = B.x0 + 1.5; x < B.x1; x += 4.4) for (const z of [B.z0, B.z1]) { add(box(1.7, .9, .08), '#fff3dc', [x, .75, z]); for (let k = 0; k < 3; k++) add(box(.32, .92, .1), '#e5383b', [x - .56 + k * .56, .75, z], [0, 0, 22]); for (const a of [-.7, .7]) add(box(.1, .4, .5), '#3a3844', [x + a, .2, z]); } for (const [x, z, h] of [[8.4, 30, 1.1], [10, 21.4, .8], [22.6, 20.6, 1.3]]) add(new THREE.ConeGeometry(h * 1.7, h, 14), '#94794f', [x, h / 2, z]);
  for (let k = 0; k < 9; k++) add(box(.16, .1, 1.5), '#4a3a2c', [-53 + k * 1.3, .05, -21.2]); for (const q of [-.5, .5]) add(box(12, .12, .08), '#8a8a96', [-47.8, .12, -21.2 + q]); // altes Gleis im Güterhof
  { const m = new THREE.Mesh(merge(P), toon()); m.receiveShadow = true; scene.add(m); }

  // ---- Laternen: Anfangs brennt nur das Licht am Späti. Mit jedem geschlossenen Tor geht ein Viertel wieder an. ----
  const gt = glowTex(), ort = []; for (const r of BLOECKE) for (const [x, z] of [[r.x0 - 1.4, r.z0 - 1.4], [r.x1 + 1.4, r.z1 + 1.4], [(r.x0 + r.x1) / 2, r.z1 + 1.5], [(r.x0 + r.x1) / 2 + 2, r.z0 - 1.5]]) if (Math.abs(x) < X && Math.abs(z) < Z && !(r === PLAETZE.park && z > 0 && x < r.x1)) ort.push([x, z]); // vor dem Lager steht keine, sonst verdeckt sie die Sicht for (let x = -58; x <= 60; x += 14.5) ort.push([x, -Z + .5]);
  const gruppen = [0, 1, 2, 3, 4].map(() => ({ mast: [], o: [] })); for (const [x, z] of ort) { let k = 4; if (Math.hypot(x - LAGER.x, z - LAGER.z) > 15) { let d = 1e9; TORE.forEach((t, i) => { const v = Math.hypot(t.x - x, t.z - z); if (v < d) { d = v; k = i; } }); } gruppen[k].o.push([x, z]); }
  const kopf = [], punktMat = new THREE.PointsMaterial({ map: gt, size: 3.4, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: '#ffd9a0' }), poolMat = new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#8a6a3c', polygonOffset: true, polygonOffsetFactor: -3 });
  for (const G of gruppen) {
    const M = [], H = [], pos = [], pl = { p: [], u: [] }; for (const [x, z] of G.o) { M.push([cyl(.05, .07, 4.3, 8), '#1d2834', [x, 2.15, z]], [cyl(.13, .17, .4, 8), '#1d2834', [x, .2, z]], [cyl(.05, .3, .2, 6), '#1d2834', [x, 4.82, z]]); H.push([cyl(.24, .13, .42, 6), '#ffffff', [x, 4.5, z]]); pos.push(x, 4.5, z); const r = 3.4; for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, -1], [-1, 1], [1, 1]]) { pl.p.push(x + a * r, .02, z + b * r); pl.u.push((a + 1) / 2, (1 - b) / 2); } }
    if (!G.o.length) continue; scene.add(new THREE.Mesh(merge(M), toon())); G.k = new THREE.Mesh(merge(H), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.g = new THREE.Points(pg, punktMat);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pl.p, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(pl.u, 2)); G.f = new THREE.Mesh(fg, poolMat); G.f.renderOrder = 1; scene.add(G.k, G.g, G.f); kopf.push(G);
  }
  const licht = (k, an) => { const G = gruppen[k]; if (!G.k || G.an === an) return; G.an = an; G.k.material.color.set(an ? '#ffe6a0' : '#2a2a3c'); G.g.visible = G.f.visible = an; }; gruppen.forEach((_, k) => licht(k, k === 4));
  const warm = (x, y, z, k, col = '#ffffff', o = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: col, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, fog: false })); m.position.set(x, y, z); m.scale.setScalar(k); scene.add(m); return m; }; warm(SPAETI.x, 1.9, SPAETI.z - .2, 6.5, '#ffffff', .8);
  // Heilkreis am Lager
  const kreis = new THREE.Mesh(new THREE.RingGeometry(LAGER.r - .16, LAGER.r, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); kreis.position.set(LAGER.x, .02, LAGER.z); kreis.renderOrder = 1; scene.add(kreis);

  // ---- Tore: gemauerter Bogen aus dunklem Stein, darin ein Strudel, darüber eine Lichtsäule, die man von weitem sieht ----
  const st = swirlTex(), sl = saeule(), stein = merge([...Array.from({ length: 15 }, (_, i) => { const a = -.5 + i / 14 * 4.14; return [box(.62, .5, .62), ['#3a3550', '#2a263c', '#4a4464'][i % 3], [Math.cos(a) * 1.72, 1.86 + Math.sin(a) * 1.78, 0], [rr(-7, 7), rr(-9, 9), a * 57.3]]; }), ...[-1, 1].flatMap(q => [[box(.8, .5, .9), '#2a263c', [q * 1.5, .25, 0], [0, q * 8, 0]], [new THREE.ConeGeometry(.22, 1.1, 5), '#4a4464', [q * 2.1, .5, .2], [0, 0, -q * 14]], [new THREE.ConeGeometry(.16, .8, 5), '#3a3550', [q * 2.5, .36, -.15], [0, 0, -q * 24]]])]);
  const tore = TORE.map(t => {
    const g = new THREE.Group(); g.position.set(t.x, 0, t.z - .9); scene.add(g); const bogen = new THREE.Mesh(stein, toon()); g.add(bogen); const add_ = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, color: t.farbe };
    const dunkel = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), new THREE.MeshBasicMaterial({ color: '#07040f', side: THREE.DoubleSide, fog: false })), a = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({ ...add_, map: st })), b = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ ...add_, map: st, opacity: .7 })); for (const m of [dunkel, a, b]) m.position.y = 1.86; a.position.z = .03; b.position.z = .06; g.add(dunkel, a, b);
    const strahl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 34, 20, 1, true), new THREE.MeshBasicMaterial({ ...add_, map: sl, opacity: .3 })); strahl.position.y = 17; g.add(strahl); const boden = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add_, map: gt, opacity: .6 })); boden.position.set(0, .025, .9); boden.renderOrder = 1; g.add(boden);
    const s = sign(t.name.toUpperCase(), 2.6, .5, '#17121f', t.farbe); s.position.set(0, 4.35, .1); g.add(s); return { t, g, a, b, strahl, boden, s, dunkel, stand: -1, k: 0 };
  });
  // Dunkle Funken, die überall in der Luft hängen: wandern mit der Kamera mit
  const N = 110, mp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) mp[i] = rnd() * 26; const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); const mote = new THREE.Points(mg, new THREE.PointsMaterial({ map: gt, size: .13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#b48aff', fog: false })); mote.frustumCulled = false; scene.add(mote); extra.push(mote);

  const env = { x: 0, z: 0, cam: { x: 0, y: 2, z: 9 }, feet: [], mood: 0, boom: 0, rumble: 0, flash: 0, say: null }, wrap = (v, c, r) => ((v - c + r) % (2 * r) + 2 * r) % (2 * r) + c - r;
  return {
    root: scene, props: [], crowd: new Crowd(), env, eco(on) { for (const o of extra) o.visible = !on; }, audience() {}, reset() {}, smash: () => [], rattle() {},
    // Stand der Tore: 0 noch nicht aufgegangen, 1 offen, 2 geschlossen (flackert schwach weiter). ziel = Tor, zu dem die Geschichte führt
    stand(L, ziel) { L.forEach((n, i) => { const o = tore[i]; o.ziel = i === ziel; if (o.stand === n) return; o.stand = n; o.g.visible = n > 0; licht(i, n === 2); }); },
    update(time, dt, cx, cz, yaw, cam) {
      const s = Math.sin(yaw), c = Math.cos(yaw); sun.target.position.set(cx, 0, cz); sun.position.set(cx - 3 * c + 6 * s, 8, cz + 3 * s + 6 * c); rim.target.position.set(cx, 0, cz); rim.position.set(cx + 4 * c - 5 * s, 3, cz - 4 * s - 5 * c); sky.position.set(cam.x, 0, cam.z);
      env.boom = 0; env.rumble = Math.max(0, env.rumble - dt * .9); wasser.material.map.offset.set(time * .006, time * .012); kreis.material.opacity = .24 + Math.sin(time * 2) * .08;
      for (const o of tore) { if (!o.g.visible) continue; const zu = o.stand === 2, f = zu ? (Math.sin(time * 9 + o.t.x) * Math.sin(time * 3.1) > .3 ? .5 : .28) : 1; o.a.rotation.z = -time * (zu ? .3 : 1.1); o.b.rotation.z = time * (zu ? .5 : 1.9); o.b.scale.setScalar(1 + Math.sin(time * 2.6) * .05); o.a.material.opacity = f; o.b.material.opacity = .7 * f; o.strahl.material.opacity = zu ? .05 : (o.ziel ? .5 : .3) + Math.sin(time * 3) * .05; o.boden.material.opacity = .55 * f; }
      if (mote.visible) { for (let i = 0; i < N; i++) { const a = i * 3; mp[a] = wrap(mp[a] + dt * .18, cx, 13); mp[a + 1] = (mp[a + 1] + dt * (.1 + i % 5 * .05)) % 7; mp[a + 2] = wrap(mp[a + 2] + Math.sin(time + i) * dt * .2, cz, 13); } mg.attributes.position.needsUpdate = true; }
    },
  };
}
