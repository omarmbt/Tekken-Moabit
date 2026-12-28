// Die offene Welt „Schattentore“: die echten Kieze von Moabit bei Nacht. Lage, Größe und Höhe kommen aus freien Kartendaten (tools/karte), hier nur Optik.
// Häuserwände zeichnen nur ihre Vorderseite: Steht die Kamera im Haus, sieht man einfach hindurch. Alles Gleiche steckt in einer Form, damit wenig gezeichnet wird.
// Gebaut wird in Kacheln von 160 Metern, nur rund um die Figur und je Bild nur wenige Millisekunden lang (Kacheln): So kann die Karte wachsen, ohne dass das Handy mehr zu tun bekommt.
// Was es hundertfach gibt (Bäume, Laternen, Autos, Bänke), wird nur rund um die Figur gezeichnet, siehe Nahes.
import * as THREE from 'three';
import { toon, merge, box, cyl, blob, limb, canvasTexture } from './build.js';
import { FLOOR } from './crater.js';
import { Crowd } from './crowd.js';
import { sign, glowTex, car } from './arena.js';
import { LAGER, LICHTER, BAHN, SPAETI, TORE } from '../data/welt.js';
import { KARTEN, nachbar, kiezBei } from '../sim/karte.js';

let seed = 91; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
const m = v => v / 10, GRAD = Math.PI / 180;
// Was man von einem Kiez sieht (Häuser, Böden, Schilder), wird erst geladen, wenn jemand in die Nähe kommt
export const BILD = {}, ladeBild = k => BILD[k] ||= import(`../data/karten/${KARTEN[k].id}_bild.js`).then(q => BILD[k].daten = q.default).catch(e => { delete BILD[k]; throw e; }); ladeBild(0).catch(() => {});

// ---- Böden: jede Stelle gehört genau einer Fläche, sonst flimmern sie ----
const tile = (size, draw) => canvasTexture(size, size, draw, { repeat: [1, 1] });
const speckle = (c, W, n, a, b, s = 2) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(rnd() * W, rnd() * W, s, s); } };
const sand = (grund, a, b) => () => tile(256, (c, W) => { c.fillStyle = grund; c.fillRect(0, 0, W, W); speckle(c, W, 4000, a, b, 2.2); });
const BODEN = { // Kachelgröße in Metern, Bild
  asphalt: [8, () => tile(512, (c, W) => { c.fillStyle = '#4b4a5e'; c.fillRect(0, 0, W, W); speckle(c, W, 9000, 'rgba(190,190,220,.12)', 'rgba(8,6,20,.2)'); for (let i = 0; i < 7; i++) { c.strokeStyle = 'rgba(16,12,26,.5)'; c.lineWidth = 2; c.beginPath(); let x = rnd() * W, y = rnd() * W; c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += rr(-40, 40), y += rr(-40, 40)); c.stroke(); } })],
  gehweg: [3.8, () => tile(256, c => { c.fillStyle = '#3d3a4e'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const v = rnd() * 14; c.fillStyle = `rgb(${108 + v},${102 + v},${120 + v})`; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); } })],
  park: [6, () => tile(512, (c, W) => { c.fillStyle = '#2f4a38'; c.fillRect(0, 0, W, W); for (let i = 0; i < 9000; i++) { const v = rnd(); c.strokeStyle = `rgba(${50 + v * 50},${84 + v * 60},${52 + v * 30},.5)`; c.lineWidth = 1.4; const x = rnd() * W, y = rnd() * W; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-3, 3), y - rr(3, 9)); c.stroke(); } })],
  weg: [4, sand('#857a68', 'rgba(240,220,180,.14)', 'rgba(30,22,16,.2)')], platz: [3, () => tile(256, c => { c.fillStyle = '#4a4252'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = rnd() * 22; c.fillStyle = `rgb(${120 + v},${106 + v},${108 + v})`; c.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } })],
  spiel: [5, sand('#a08a64', 'rgba(255,236,190,.16)', 'rgba(60,40,20,.14)')], sport: [6, sand('#2b5fa8', 'rgba(255,255,255,.07)', 'rgba(5,15,70,.14)')],
};
const form = (p, n, u, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const paare = L => { const r = []; for (let i = 0; i < L.length; i += 2) r.push(new THREE.Vector2(L[i] / 10, L[i + 1] / 10)); return r; };
function flaeche(ringe, f) { const [A, ...H] = ringe.map(paare), P = [A, ...H].flat(); for (const t of THREE.ShapeUtils.triangulateShape(A, H)) { let [a, b, c] = t.map(i => P[i]); if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) [b, c] = [c, b]; f(a, b, c); } }
function bodenArten() {
  const black = canvasTexture(2, 2, c => c.fillRect(0, 0, 2, 2)), rau = tile(256, (c, W) => { c.fillStyle = 'rgb(150,205,0)'; c.fillRect(0, 0, W, W); for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${rnd() * 255 | 0},${150 + rnd() * 90 | 0},0,.2)`; c.fillRect(rnd() * W, rnd() * W, 1.6, 1.6); } });
  return Object.fromEntries(Object.keys(BODEN).map(k => [k, new THREE.MeshStandardMaterial({ map: BODEN[k][1](), roughnessMap: rau, bumpMap: rau, bumpScale: 1.4, roughness: 1, emissiveMap: black, emissive: '#000000', envMapIntensity: .8 })]));
}
function* boeden(L, M, G) {
  const geo = {}; for (const [k, , , ...ringe] of L) { const B = geo[k] ||= { p: [], u: [], n: [] }, s = BODEN[k][0]; flaeche(ringe, (...T) => { for (const v of T) { B.p.push(v.x, 0, v.y); B.n.push(0, 1, 0); B.u.push(v.x / s, -v.y / s); } }); yield; }
  for (const k in geo) { const B = geo[k], o = new THREE.Mesh(form(B.p, B.n, B.u), M[k]); o.renderOrder = FLOOR; o.receiveShadow = true; G.add(o); }
}

// ---- Hausfassaden: Bilder, die sich nach 4 Fenstern und 4 Stockwerken wiederholen. So bekommt jedes Haus genau seine echte Höhe. ----
const FEN = 3.2, STOCK = 3.5, EG = 4.2; // Meter je Fenster, Stockwerk, Erdgeschoss
const LICHT = ['#ffd98a', '#ffc46b', '#ffe9b8', '#a8d6ff'], glas = (c, x, y, w, h, p = .22) => { const an = rnd() < p; c.fillStyle = an ? pick(LICHT) : pick(['#241f45', '#2b2652', '#1e1a3c']); c.fillRect(x, y, w, h); if (an) { c.fillStyle = 'rgba(120,60,40,.35)'; if (rnd() < .5) c.fillRect(x, y, w * .28, h); if (rnd() < .5) c.fillRect(x + w * .72, y, w * .28, h); } else { c.fillStyle = 'rgba(170,160,240,.12)'; c.beginPath(); c.moveTo(x, y + h * .6); c.lineTo(x + w, y + h * .1); c.lineTo(x + w, y + h * .35); c.lineTo(x, y + h * .85); c.fill(); } };
const putz = (c, W, H, f) => { c.fillStyle = f; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, rr(20, 90), rr(10, 60), 0, 0, 7); c.fill(); } };
const bild = (h, draw) => canvasTexture(512, h, draw, { repeat: [1, 1] });
const altbau = (f, zier, bogen) => bild(512, (c, W, H) => { putz(c, W, H, f); for (let y = 0; y < 4; y++) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, y * 128 + 122, W, 5); c.fillStyle = zier; c.fillRect(0, y * 128 + 117, W, 5); for (let x = 0; x < 4; x++) { const a = x * 128 + 36, b = y * 128 + 26; c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(a - 7, b - 4, 74, 88); c.fillStyle = zier; c.fillRect(a - 8, b - 8, 72, 88); if (bogen && y % 2) { c.beginPath(); c.moveTo(a - 14, b - 8); c.lineTo(a + 28, b - 22); c.lineTo(a + 70, b - 8); c.fill(); } else c.fillRect(a - 13, b - 14, 82, 8); c.fillRect(a - 13, b + 78, 82, 7); glas(c, a, b, 56, 74); c.fillStyle = zier; c.fillRect(a + 26, b, 4, 74); c.fillRect(a, b + 22, 56, 4); } } });
const ziegelwand = (c, W, H) => { c.fillStyle = '#8a4a44'; c.fillRect(0, 0, W, H); for (let y = 0; y < H / 8; y++) for (let x = 0; x < W / 20 + 1; x++) { const v = rnd() * 26; c.fillStyle = `rgb(${128 + v},${66 + v * .7},${58 + v * .6})`; c.fillRect(x * 20 - (y % 2) * 10 + 1, y * 8 + 1, 18, 6); } };
const ziegel = () => bild(512, (c, W, H) => { ziegelwand(c, W, H); for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const a = x * 128 + 40, b = y * 256 + 60; c.fillStyle = '#d8b48a'; c.beginPath(); c.arc(a + 24, b + 24, 34, Math.PI, 0); c.lineTo(a + 58, b + 150); c.lineTo(a - 10, b + 150); c.fill(); c.fillStyle = rnd() < .5 ? '#ffc46b' : '#2b2652'; c.beginPath(); c.arc(a + 24, b + 26, 24, Math.PI, 0); c.lineTo(a + 48, b + 142); c.lineTo(a, b + 142); c.fill(); c.fillStyle = '#5a2f30'; c.fillRect(a + 22, b, 4, 142); for (let k = 0; k < 4; k++) c.fillRect(a, b + 30 + k * 28, 48, 3); } });
const neubau = () => bild(512, (c, W, H) => { putz(c, W, H, '#6d6f92'); for (let y = 0; y < 4; y++) { c.fillStyle = '#3a3a5c'; c.fillRect(0, y * 128 + 24, W, 78); for (let x = 0; x < 8; x++) glas(c, x * 64 + 4, y * 128 + 28, 56, 70, .26); c.fillStyle = '#a4a5c4'; c.fillRect(0, y * 128 + 104, W, 5); } });
const hinten = f => bild(512, (c, W, H) => { putz(c, W, H, f); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { if (rnd() < .2) continue; glas(c, x * 128 + 40, y * 128 + 34, 46, 60, .2); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x * 128 + 38, y * 128 + 94, 50, 4); } });
const brand = () => bild(512, (c, W, H) => { putz(c, W, H, '#7a6a80'); c.strokeStyle = 'rgba(30,20,40,.25)'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { let x = rnd() * W, y = rnd() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += rr(-26, 26), y += rr(10, 40)); c.stroke(); } });
const tuer = (c, x, col, licht) => { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 5, 40, 76, 128); c.fillStyle = '#d8c4b4'; c.fillRect(x - 6, 36, 74, 132); c.fillStyle = col; c.fillRect(x, 60, 62, 108); c.fillStyle = licht ? '#ffd98a' : '#2b2652'; c.fillRect(x, 44, 62, 14); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 30, 60, 3, 108); for (const a of [6, 38]) for (const b of [68, 118]) c.fillRect(x + a, b, 19, 40); };
const laden = (c, x, w, an, waren) => { c.fillStyle = '#2a2234'; c.fillRect(x - 5, 46, w + 10, 118); const g = c.createLinearGradient(0, 50, 0, 150); g.addColorStop(0, an ? '#fff0c4' : '#2c2850'); g.addColorStop(1, an ? '#f0a850' : '#1c1838'); c.fillStyle = g; c.fillRect(x, 50, w, 96); if (an) for (let r = 0; r < 2; r++) { for (let i = 0; i < w / 13 - 1; i++) { const h = rr(14, 30); c.fillStyle = pick(waren); c.fillRect(x + 5 + i * 13, 94 + r * 48 - h, 9, h); } c.fillStyle = '#6b3a2a'; c.fillRect(x, 94 + r * 48, w, 4); } else { c.strokeStyle = 'rgba(150,140,200,.35)'; c.lineWidth = 2; for (let y = 54; y < 146; y += 7) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); } } };
const BUNT = ['#e5383b', '#2a9d5b', '#2f7fd6', '#ffd21f', '#f58b3c', '#8a4fd1', '#fff3dc'];
const sockel = (f, wahl) => bild(168, (c, W, H) => { putz(c, W, H, f); c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 24; y < H; y += 24) c.fillRect(0, y, W, 2); c.fillStyle = '#d8c4b4'; c.fillRect(0, 0, W, 9); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 9, W, 4); wahl(c, W, H); }); // vier Felder zu 128 Bildpunkten
const FRONT = [ // Erdgeschosse zur Straße: Läden, Hauseingänge, Graffiti
  ['#6a4a58', c => { laden(c, 14, 100, true, BUNT); tuer(c, 160, '#2f5d50', true); laden(c, 270, 226, true, ['#8b4a2f', '#c97b3f', '#e6b566', '#f4d9b8']); }],
  ['#4d3a55', c => { laden(c, 14, 228, false); tuer(c, 288, '#7a2e35', false); laden(c, 398, 100, true, BUNT); }],
  ['#5a4452', c => { for (const x of [36, 164, 420]) glas(c, x, 44, 58, 76, .35); tuer(c, 290, '#35506e', true); c.font = 'italic 900 58px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.lineWidth = 9; c.strokeStyle = '#17121f'; c.fillStyle = '#7dffb2'; c.save(); c.translate(130, 150); c.rotate(-.05); c.strokeText('21 MOABIT', 0, 0); c.fillText('21 MOABIT', 0, 0); c.restore(); }],
  ['#54405e', c => { for (const x of [36, 292, 420]) glas(c, x, 44, 58, 76, .3); tuer(c, 160, '#54633a', false); c.font = 'italic 900 50px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.lineWidth = 9; c.strokeStyle = '#17121f'; c.fillStyle = '#ff9a5c'; c.save(); c.translate(388, 152); c.rotate(.04); c.strokeText('KIEZLIEBE', 0, 0); c.fillText('KIEZLIEBE', 0, 0); c.restore(); }],
];
const TON = ['#f4ead8', '#e8d2d2', '#e6dcc0', '#d6d4e6', '#ead0bc', '#d2dcd8']; // leichte Tönung je Haus

// Sammelt Vierecke, damit am Ende nur eine Form je Material bleibt
class Netz { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  vier(a, b, c, d, n, col, uv) { for (const k of [0, 1, 2, 0, 2, 3]) { const v = [a, b, c, d][k]; this.p.push(...v); this.n.push(...n); this.c.push(...col); if (uv) this.u.push(...uv[k]); } }
  mesh(mat) { return new THREE.Mesh(form(this.p, this.n, this.u.length ? this.u : null, this.c), mat); } }
const farbe = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };

function wandArten() {
  const wand = o => new THREE.MeshBasicMaterial({ map: o, vertexColors: true }), M = { a0: wand(altbau('#a9748a', '#e6c3b4')), a1: wand(altbau('#c08a6c', '#f4d9b8', true)), a2: wand(altbau('#9c86a4', '#e2d0dc')), a3: wand(altbau('#b09a72', '#f3e4c2', true)), z: wand(ziegel()), n: wand(neubau()), h0: wand(hinten('#8d7488')), h1: wand(hinten('#7c7c98')), b: wand(brand()) };
  FRONT.forEach((f, i) => { M['e' + i] = wand(sockel(...f)); }); return M;
}
function* haeuser(L, M, zm, G) {
  const N = {}, T = new Netz(), netz = k => N[k] ||= new Netz(), nacht = .62;
  for (const [H, stil, w, flach] of L) {
    seed = 1 + Math.abs(w[0] * 7919 + w[1] * 104729) % 2147483000; // Ein Haus sieht immer gleich aus, auch wenn es weg war und neu gebaut wird
    const h = H / 10, art = stil === 1 ? 'z' : stil === 2 ? 'n' : 'a' + Math.floor(rnd() * 4), ton = farbe(pick(TON)), zier = pick(['#cbb0a8', '#d8c4a4', '#b8a8c0']), dach = pick(['#6a3a3c', '#5a3440', '#3c3850']), hof = 'h' + Math.floor(rnd() * 2);
    for (let i = 0; i < w.length; i += 5) {
      const ax = m(w[i]), az = m(w[i + 1]), bx = m(w[i + 2]), bz = m(w[i + 3]), vorn = w[i + 4] % 2, y0 = (w[i + 4] - vorn) / 20, L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, nx = tz, nz = -tx, cx = (ax + bx) / 2, cz = (az + bz) / 2;
      const hell = nacht * (.82 + .3 * Math.max(0, nx * -.5 + nz * .6) + (vorn ? .08 : 0)), col = ton.map(v => v * hell), n = [nx, 0, nz], fen = Math.max(1, Math.round(L / FEN)), u0 = Math.floor(rnd() * 4) / 4, u1 = u0 + (L < 1.8 ? .06 : fen / 4), wd = (k, y, Y, v0, v1) => netz(k).vier([bx, y, bz], [ax, y, az], [ax, Y, az], [bx, Y, bz], n, col, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
      const schmal = L < 1.8; if (y0 > 0) { wd('b', y0, h, y0 / 14, h / 14); continue; } if (stil === 3 || h < 5) { wd('b', 0, h, 0, h / 14); continue; }
      const laden_ = vorn && !schmal && stil !== 1, k = schmal && stil !== 1 ? 'b' : vorn || stil ? art : hof, y1 = laden_ ? EG : 0, st = stil === 1 ? h / 7 / 2 : Math.max(1, Math.round((h - y1) / STOCK)) / 4, v0 = Math.floor(rnd() * 4) / 4; if (laden_) for (let u = 0; u < fen; u += 4) { const a = u / fen, b = Math.min(1, (u + 4) / fen), q = f => [ax + (bx - ax) * f, az + (bz - az) * f], A = q(a), B = q(b), w = (b - a) * fen / 4; netz('e' + Math.floor(rnd() * 4)).vier([B[0], 0, B[1]], [A[0], 0, A[1]], [A[0], EG, A[1]], [B[0], EG, B[1]], n, col, [[0, 0], [w, 0], [w, 1], [0, 1]]); } wd(k, y1, h, stil === 1 ? 0 : v0, stil === 1 ? st : v0 + st); if (!vorn) continue;
      // Gesims, Band über den Läden, schräges Dach dahinter
      const leiste = (y, t, d, f) => { const a = [ax + nx * d, y, az + nz * d], b = [bx + nx * d, y, bz + nz * d], C = farbe(f); T.vier(b, a, [a[0], y + t, a[2]], [b[0], y + t, b[2]], n, C); T.vier([bx, y, bz], [ax, y, az], a, b, [0, -1, 0], C.map(v => v * .6)); T.vier([a[0], y + t, a[2]], [ax, y + t, az], [bx, y + t, bz], [b[0], y + t, b[2]], [0, 1, 0], C); };
      leiste(h - .35, .4, .42, zier); if (laden_) leiste(EG - .12, .24, .16, zier); if (stil === 0 && !flach) T.vier([bx + nx * .2, h, bz + nz * .2], [ax + nx * .2, h, az + nz * .2], [ax - nx * 2, h + 2.7, az - nz * 2], [bx - nx * 2, h + 2.7, bz - nz * 2], [nx * .77, .64, nz * .77], farbe(dach));
      if (stil === 0 && L > 9 && h > 13) for (let q = 0; q < fen; q++) { if ((q * 7 + i) % 5 !== 1) continue; for (let s = 1; s <= Math.min(3, Math.round((h - EG) / STOCK) - 1); s++) { const u = (q + .5) / fen * L, y = EG + s * (h - EG) / Math.round((h - EG) / STOCK) - .1, px = ax + tx * u, pz = az + tz * u, e = 1.15, G = farbe(s % 2 ? '#3c3a56' : zier, .9), P = (a, d, yy) => [px + tx * a + nx * d, yy, pz + tz * a + nz * d]; T.vier(P(1.3, e, y), P(-1.3, e, y), P(-1.3, e, y + 1), P(1.3, e, y + 1), n, G); T.vier(P(-1.3, e, y), P(-1.3, 0, y), P(-1.3, 0, y + 1), P(-1.3, e, y + 1), [-tx, 0, -tz], G); T.vier(P(1.3, 0, y), P(1.3, e, y), P(1.3, e, y + 1), P(1.3, 0, y + 1), [tx, 0, tz], G); T.vier(P(1.3, 0, y), P(-1.3, 0, y), P(-1.3, e, y), P(1.3, e, y), [0, -1, 0], G.map(v => v * .5)); } } // Balkone
    }
    yield;
  }
  for (const k in N) G.add(N[k].mesh(M[k])); if (T.p.length) G.add(T.mesh(zm));
}

// Schilder: alle Wörter in einem Bild, je Schild ein Viereck
function schilder(worte, malen, w = 512, h = 64) { const n = Math.ceil(worte.length / 2), H = 2 ** Math.ceil(Math.log2(n * h)), t = canvasTexture(w * 2, H, c => worte.forEach((x, i) => { c.save(); c.translate((i % 2) * w, Math.floor(i / 2) * h); malen(c, x, w, h, i); c.restore(); })); return { t, uv: i => { const u = (i % 2) / 2, v = 1 - Math.floor(i / 2) * h / H; return [[u, v - h / H], [u + .5, v - h / H], [u + .5, v], [u, v]]; } }; }
const tafel = (N, uv, x, y, z, a, w, h) => { const c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c, P = (k, q) => [x - tx * w / 2 * k, y + h / 2 * q, z - tz * w / 2 * k]; N.vier(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [c, 0, s], [1, 1, 1], [uv[0], uv[1], uv[2], uv[3]]); }; // a = Blickrichtung

// Bäume, Laternen, Autos, Bänke: eine Form, viele Plätze. Gezeichnet werden nur die im Umkreis der Figur.
class Nahes {
  constructor(scene, geo, mat, max, weit) { this.L = []; this.weit = weit; this.m = new THREE.InstancedMesh(geo, mat, max); this.m.frustumCulled = false; this.m.count = 0; this.max = max; this.m.setColorAt(0, new THREE.Color()); this.o = new THREE.Object3D(); this.f = new THREE.Color(); scene.add(this.m); }
  um(x, z) { const N = this.L.map(p => [Math.hypot(p.x - x, p.z - z), p]).filter(q => q[0] < this.weit).sort((a, b) => a[0] - b[0]).slice(0, this.max); N.forEach(([, p], i) => { this.o.position.set(p.x, 0, p.z); this.o.rotation.y = p.a || 0; this.o.scale.set(p.k || 1, p.ky || p.k || 1, p.k || 1); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, this.f.set(p.f || '#ffffff')); }); this.m.count = N.length; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
}

// ---- Die Kacheln: rund um die Figur bauen, weit dahinter wieder wegwerfen ----
const KA = 160, NAH = 285, FERN = 370, SOFORT = 150, uhr = () => performance.now();
const auf = [0, 1, 0], band = (B, ax, az, bx, bz, w, y, col, s = 0, an = 0, aus = 0) => { const l = Math.hypot(bx - ax, bz - az); if (l < .05) return; const tx = (bx - ax) / l, tz = (bz - az) / l, st = (a, b) => { const q = [[a, w], [a, -w], [b, -w], [b, w]].map(([u, v]) => [ax + tx * u - tz * v, y, az + tz * u + tx * v]); B.vier(q[3], q[2], q[1], q[0], auf, col); }; if (!an) { st(0, l); return; } for (let u = -(s % (an + aus)); u < l; u += an + aus) if (Math.min(l, u + an) > Math.max(0, u)) st(Math.max(0, u), Math.min(l, u + an)); };
class Kacheln {
  constructor(scene, neu) {
    this.scene = scene; this.neu = neu; this.K = new Map(); this.da = {}; this.jetzt = null; this.zeit = 0; const M = this.M = { boden: bodenArten(), wand: wandArten(), zier: toon(), strich: toon({ transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }), ufer: toon({ side: THREE.DoubleSide }), mast: toon() };
    this.probe = new THREE.Group(); this.probe.position.y = -60; this.probe.visible = false; scene.add(this.probe); for (const q of [...Object.values(M.boden), ...Object.values(M.wand), M.zier, M.strich, M.ufer, M.mast]) this.zeig(q); // je Material ein Krümel, damit prime() alles vorbereitet
  }
  zeig(mat) { const o = new THREE.Mesh(form([0, 0, 0, .1, 0, 0, 0, .1, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1]), mat); o.receiveShadow = true; this.probe.add(o); return mat; }
  // Daten eines Kiezes auf Kacheln verteilen, Schildertexturen malen
  rein(k, D) {
    seed = 500 + k; const T = new Map(), t = (x, z) => { const i = Math.floor(x / KA), j = Math.floor(z / KA), n = `${k}/${i}/${j}`; if (!T.has(n)) { const q = { k, x0: i * KA, z0: j * KA, stand: 0, boden: [], haeuser: [], strich: [], ufer: [], schilder: [], laeden: [] }; T.set(n, q); this.K.set(n, q); } return T.get(n); };
    for (const b of D.boden) t((b[1] + .5) * KA / 2, (b[2] + .5) * KA / 2).boden.push(b); for (const h of D.haeuser) t(m(h[2][0]), m(h[2][1])).haeuser.push(h);
    const linie = (L, f) => { for (let i = 2, s = 0; i < L.length; i += 2) { const q = [m(L[i - 2]), m(L[i - 1]), m(L[i]), m(L[i + 1])]; f(t((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), q, s); s += Math.hypot(q[2] - q[0], q[3] - q[1]); } }, hell = farbe('#b9b2c4'), matt = farbe('#c9c6d6'), weiss = farbe('#d2cfdc');
    for (const L of D.kante) linie(L, (q, a) => q.strich.push([...a, .11, .012, hell])); for (const L of D.linien) linie(L, (q, a, s) => q.strich.push([...a, .07, .01, matt, s, 3, 5])); for (const L of D.ufer) linie(L, (q, a) => q.ufer.push(a));
    for (const [x, z, a, b] of D.zebra) { const c = Math.cos(a * GRAD), s = Math.sin(a * GRAD), n = Math.floor(b / 10); for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 10; t(m(x), m(z)).strich.push([m(x - s * v - c * 15), m(z + c * v - s * 15), m(x - s * v + c * 15), m(z + c * v + s * 15), .26, .011, weiss]); } }
    for (const S of D.schilder) t(m(S[0]), m(S[1])).schilder.push(S); D.laeden.forEach((S, i) => t(m(S[0]), m(S[1])).laeden.push([...S, i]));
    const namen = [...new Set(D.schilder.flatMap(s => [s[2], s[4]]))], S = schilder(namen, (c, t, w, h) => { c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17121f'; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#17121f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 44px "Barlow Condensed", sans-serif'; c.fillText(t, w / 2, h / 2 + 3, w - 30); });
    const bunt = ['#ffd21f', '#7dffb2', '#ff8a6a', '#8fd3ff', '#ff9ac0', '#fff3dc'], W = schilder(D.arten, (c, t, w, h, i) => { c.fillStyle = '#1a1426'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = bunt[i % 6]; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8); c.shadowColor = bunt[i % 6]; c.shadowBlur = 12; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 50px "Barlow Condensed", sans-serif'; c.fillText(t, w / 2, h / 2 + 3, w - 24); });
    this.da[k] = { namen, S, W, schild: this.zeig(new THREE.MeshBasicMaterial({ map: S.t, vertexColors: true, color: '#c9c4dc' })), laden: this.zeig(new THREE.MeshBasicMaterial({ map: W.t, vertexColors: true, fog: false })) }; this.neu(k, D);
  }
  *bau(q) {
    const G = new THREE.Group(), M = this.M, D = this.da[q.k], P = [], add = (...a) => P.push(a); yield* boeden(q.boden, M.boden, G); yield* haeuser(q.haeuser, M.wand, M.zier, G);
    if (q.strich.length) { const B = new Netz(); for (const [ax, az, bx, bz, w, y, col, s, an, aus] of q.strich) band(B, ax, az, bx, bz, w, y, col, s, an, aus); if (B.p.length) { const o = B.mesh(M.strich); o.renderOrder = FLOOR + .2; o.receiveShadow = true; G.add(o); } yield; } // Bordsteine, Mittellinien, Zebrastreifen: flach auf dem Boden
    if (q.ufer.length) { const K = new Netz(), g = farbe('#5a5468'), e = farbe('#22283a'); for (const [ax, az, bx, bz] of q.ufer) { const l = Math.hypot(bx - ax, bz - az); if (l < .1) continue; const v = (y, Y, c) => K.vier([ax, y, az], [bx, y, bz], [bx, Y, bz], [ax, Y, az], auf, c); v(-1.6, .12, g); v(1, 1.07, e); v(.52, .57, e); const tx = (bx - ax) / l * .03, tz = (bz - az) / l * .03; for (let u = 1; u < l; u += 2) { const x = ax + (bx - ax) * u / l, z = az + (bz - az) * u / l; K.vier([x - tx, 0, z - tz], [x + tx, 0, z + tz], [x + tx, 1.05, z + tz], [x - tx, 1.05, z - tz], auf, e); } } if (K.p.length) G.add(K.mesh(M.ufer)); yield; } // Kaimauer und Geländer
    // Straßenschilder an den Ecken, Leuchtschilder und Markisen der Läden
    if (q.schilder.length) { const T = new Netz(); for (const [x, z, a, wa, b, wb] of q.schilder) { add(cyl(.04, .05, 3.1, 8), '#6a6878', [m(x), 1.55, m(z)]); for (const [t, w, y] of [[a, wa, 2.95], [b, wb, 2.68]]) for (const v of [90, -90]) { const r = (w + v) * GRAD; tafel(T, D.S.uv(D.namen.indexOf(t)), m(x) + Math.cos(r) * .05, y, m(z) + Math.sin(r) * .05, r, 1.9, .24); } } G.add(T.mesh(D.schild)); yield; }
    if (q.laeden.length) { const A = new Netz(), F = ['#c4262e', '#2a9d5b', '#d9a21f', '#2f7fd6']; for (const [x, z, w, k, i] of q.laeden) { const r = w * GRAD, nx = Math.cos(r), nz = Math.sin(r); tafel(A, D.W.uv(k), m(x) + nx * .3, 3.65, m(z) + nz * .3, r, 3.9, .5); add(box(.14, .56, 4), '#1a1426', [m(x) + nx * .18, 3.65, m(z) + nz * .18], [0, -w, 0]); if (i % 3) for (let s = 0; s < 6; s++) { const o = (s - 2.5) * .66; add(box(1.15, .05, .66), s % 2 ? F[i % 4] : '#d8d0c0', [m(x) + nx * .62 - nz * o, 3.08, m(z) + nz * .62 + nx * o], [0, -w, -20]); } yield; } G.add(A.mesh(D.laden)); }
    if (P.length) { const o = new THREE.Mesh(merge(P), M.mast); o.receiveShadow = true; G.add(o); } return G;
  }
  weit(q, x, z) { return Math.hypot(Math.max(q.x0 - x, 0, x - q.x0 - KA), Math.max(q.z0 - z, 0, z - q.z0 - KA)); }
  // Je Bild einmal: L = Orte, um die es Stadt geben muss (Figur, dazu das Ziel der U-Bahn). ms = so lange darf gebaut werden, sofort = alles Nahe jetzt gleich
  um(L, ms, sofort = false) {
    const d = q => Math.min(...L.map(([x, z]) => this.weit(q, x, z))); KARTEN.forEach((K, k) => { if (this.da[k] === undefined && L.some(([x, z]) => Math.hypot(Math.max(K.x0 - x, 0, x - K.x1), Math.max(K.z0 - z, 0, z - K.z1)) < NAH + 40)) { this.da[k] = null; ladeBild(k).then(D => this.rein(k, D), () => { setTimeout(() => { this.da[k] = undefined; }, 3000); }); } });
    if (sofort) this.eil = true; const hier = kiezBei(...L[0]); sofort = !!this.eil && (hier < 0 || !!this.da[hier]); if (sofort) this.eil = false; // sind die Daten noch unterwegs, wird es nachgeholt
    if (--this.zeit < 0 || sofort) { this.zeit = 20; this.offen = []; for (const q of this.K.values()) { q.d = d(q); if (q.d > FERN && q.stand === 2) { this.scene.remove(q.G); q.G.traverse(o => o.geometry?.dispose()); q.G = null; q.stand = 0; } else if (q.d < NAH && q.stand < 2) this.offen.push(q); } this.offen.sort((a, b) => a.d - b.d); }
    const t0 = uhr(); while (this.offen?.length) { const q = this.offen[0]; if (!(sofort && q.d < SOFORT) && uhr() - t0 > ms) break; if (q.stand === 2) { this.offen.shift(); continue; } q.gen ||= this.bau(q); q.stand = 1; const r = q.gen.next(); if (r.done) { q.gen = null; q.stand = 2; q.G = r.value; this.scene.add(q.G); this.offen.shift(); } }
  }
  get fertig() { return !this.offen?.length; }
}

const swirlTex = () => canvasTexture(256, 256, c => { // Strudel im Tor, weiß, wird je Tor eingefärbt
  const g = c.createRadialGradient(128, 128, 4, 128, 128, 126); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.22, 'rgba(255,255,255,.75)'); g.addColorStop(.7, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.lineCap = 'round';
  for (let i = 0; i < 7; i++) for (let k = 0; k < 34; k++) { const p = q => { const a = i / 7 * 6.283 + q * 3.6, r = 8 + q * 112; return [128 + Math.cos(a) * r, 128 + Math.sin(a) * r]; }; c.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.45)'; c.lineWidth = 1 + 9 * Math.sin((k + 1) / 35 * Math.PI); c.beginPath(); c.moveTo(...p(k / 34)); c.lineTo(...p((k + 1) / 34)); c.stroke(); }
});
const saeule = () => canvasTexture(8, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });

export function buildStadt(world, lights) {
  seed = 91; const scene = new THREE.Group(); world.add(scene); const { sun, rim } = lights, extra = [], P = [], add = (...a) => P.push(a), gt = glowTex();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); for (const q of [[0, '#05040f'], [.4, '#0e0d26'], [.64, '#221a48'], [.8, '#44307a'], [.92, '#5a3f86'], [1, '#2a2350']]) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#e8e6ff'; for (let i = 0; i < 240; i++) c.fillRect(rnd() * W, rnd() * H * .62, 1.8, 1.8);
    const m = c.createRadialGradient(700, 200, 8, 700, 200, 70); m.addColorStop(0, '#f2ecff'); m.addColorStop(.3, '#d9ccff'); m.addColorStop(.36, 'rgba(180,150,255,.35)'); m.addColorStop(1, 'rgba(150,110,255,0)'); c.fillStyle = m; c.fillRect(620, 120, 160, 160);
    for (let i = 0; i < 22; i++) { c.fillStyle = 'rgba(130,100,200,.16)'; c.beginPath(); c.ellipse(rnd() * W, H * rr(.5, .72), rr(60, 160), rr(5, 13), 0, 0, 7); c.fill(); }
  }) })); sky.renderOrder = -2; scene.add(sky);

  // Die Spree und der Kanal: das Wasser. Kaimauern stehen in den Kacheln.
  const wasserMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTexture(256, 256, (c, W) => { c.fillStyle = '#232a5e'; c.fillRect(0, 0, W, W); for (let i = 0; i < 230; i++) { c.fillStyle = pick(['rgba(140,130,235,.4)', 'rgba(255,205,130,.4)', 'rgba(30,36,90,.6)', 'rgba(90,110,220,.4)']); c.fillRect(rnd() * W, rnd() * W, rr(12, 46), rr(1.5, 3.4)); } }, { repeat: [1, 1] }) });

  // Heilandskirche: der Turm ist 87 Meter hoch, man sieht ihn aus dem ganzen Kiez
  { const x = -5.5, z = -30.5, B = '#8a4c46', H = '#b98a62'; add(box(8, 46, 8), B, [x, 23, z]); for (const y of [17, 31, 45]) add(box(8.7, .7, 8.7), H, [x, y, z]); for (const [a, b] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) { add(box(1.5, 48, 1.5), '#7a403e', [x + a, 24, z + b]); add(new THREE.ConeGeometry(1.1, 7, 4), '#4a6a62', [x + a, 51.5, z + b], [0, 45, 0]); } add(new THREE.ConeGeometry(5.2, 39, 8), '#4a6a62', [x, 65.5, z], [0, 22.5, 0]); add(box(.18, 2.4, .18), '#ffd98a', [x, 86, z]); add(box(1.2, .18, .18), '#ffd98a', [x, 86.2, z]);
    const D = new Netz(), R = farbe('#5a3440'), g = (x0, x1, z0, z1, y, Y) => { const zm = (z0 + z1) / 2, l = Math.hypot(z1 - zm, Y - y), ny = (z1 - zm) / l, nz = (Y - y) / l; D.vier([x0, y, z1], [x1, y, z1], [x1, Y, zm], [x0, Y, zm], [0, ny, nz], R); D.vier([x1, y, z0], [x0, y, z0], [x0, Y, zm], [x1, Y, zm], [0, ny, -nz], R); for (const [x, d] of [[x0, -1], [x1, 1]]) D.vier([x, y, z0], [x, y, z1], [x, Y, zm], [x, Y, zm], [d, 0, 0], farbe(B)); }; g(-2, 33, -40.5, -20.5, 16.6, 27); scene.add(D.mesh(toon({ side: THREE.DoubleSide }))); // Dach des Kirchenschiffs
    const G = []; for (const [a, b, r] of [[0, 4.03, 0], [0, -4.03, 180], [4.03, 0, 90], [-4.03, 0, -90]]) { G.push([new THREE.CircleGeometry(1.7, 28), '#ffe6a8', [x + a, 38, z + b], [0, r, 0]]); for (const q of [-1.1, 1.1]) G.push([new THREE.PlaneGeometry(1.1, 6), '#c9854a', [x + a + (a ? 0 : q), 25, z + b + (a ? q : 0)], [0, r, 0]]); G.push([new THREE.PlaneGeometry(.18, 1.5), '#17121f', [x + a * 1.004, 38.6, z + b * 1.004], [0, r, 0]], [new THREE.PlaneGeometry(1, .18), '#17121f', [x + a * 1.004 + (a ? 0 : .4), 38, z + b * 1.004 + (a ? .4 : 0)], [0, r, 0]]); } scene.add(new THREE.Mesh(merge(G), new THREE.MeshBasicMaterial({ vertexColors: true }))); }

  // Nuris Späti: das letzte Licht im Kiez
  { const d = { x0: SPAETI.x - 2.6, x1: SPAETI.x + 2.6, z0: SPAETI.z - .9, z1: SPAETI.z + .9 }, { x, z } = SPAETI, w = 5.2, t = 1.8;
    add(box(w, 2.7, t), '#2f5d50', [x, 1.35, z]); add(box(w + .5, .16, t + .7), '#1d3a33', [x, 2.78, z + .15]); add(box(w - .5, .1, .5), '#c9a06a', [x, 1, d.z1 + .2]);
      for (let k = 0; k < 8; k++) add(box(w / 8, .05, 1.1), k % 2 ? '#fff3dc' : '#e5383b', [d.x0 + (k + .5) * w / 8, 2.42, d.z1 + .5], [20, 0, 0]); const s = sign('NURIS SPÄTI', 3.6, .62, '#ffd21f', '#17121f'); s.position.set(x, 3.22, d.z1 + .12); scene.add(s);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w - .7, 1.1), new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(512, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#ffc861'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let r = 0; r < 2; r++) { for (let i = 0; i < 30; i++) { const h = rr(24, 42); c.fillStyle = pick(['#e5383b', '#2a9d5b', '#2f7fd6', '#ffd21f', '#f58b3c', '#8a4fd1', '#fff']); c.fillRect(4 + i * 17, 56 + r * 62 - h, 12, h); } c.fillStyle = '#6b3a2a'; c.fillRect(0, 56 + r * 62, W, 5); } }) })); f.position.set(x, 1.66, d.z1 + .02); scene.add(f);
      for (const [a, c] of [[d.x0 - .5, '#e5383b'], [d.x1 + .5, '#2f7fd6']]) for (let k = 0; k < 3; k++) add(box(.55, .32, .42), k % 2 ? '#c9a06a' : c, [a, .16 + k * .33, d.z1 - .4], [0, k * 9, 0]);
  }
  for (const o of LICHTER) for (const q of [-3.4, 3.4]) { const x = o.x + q, z = o.z - .2; add(box(1.7, .07, .62), '#b0713a', [x, .74, z]); for (const e of [-.62, .62]) add(box(1.7, .06, .28), '#b0713a', [x, .44, z + e]); for (const a of [-.7, .7]) add(box(.07, .74, 1.4), '#22303a', [x + a, .37, z]); } // Bierbänke
  // Lichterkette rund ums Lager
  const Q = [], ring = (n, r, f) => { for (const o of LICHTER) for (let i = 0; i < n; i++) f(o.x + Math.cos(i / n * 6.283 + .39) * r, o.z + Math.sin(i / n * 6.283 + .39) * r * .72, i); }; ring(8, 6.8, (x, z) => add(cyl(.045, .06, 3.3, 8), '#22303a', [x, 1.65, z]));
  ring(64, 6.8, (x, z, i) => Q.push([blob(.13, .17, .13, 1, 6), ['#ffd98a', '#ffb347', '#ff9ac0', '#a8f0ff'][i % 4], [x, 3.2 - Math.sin((i % 8) / 8 * Math.PI) * .6, z]])); { const m = new THREE.Mesh(merge(Q), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(m); }
  // Eingänge der U-Bahn: Treppe nach unten, Mauer mit Geländer, blaues U. Man stellt sich davor.
  const uMat = new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(128, 128, c => { c.fillStyle = '#115bb0'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#ffffff'; c.lineWidth = 20; c.beginPath(); c.moveTo(38, 26); c.lineTo(38, 72); c.arc(64, 72, 26, Math.PI, 0, true); c.lineTo(90, 26); c.stroke(); }) }), treppe = new THREE.MeshBasicMaterial({ map: canvasTexture(128, 256, (c, W, H) => { for (let i = 0; i < 12; i++) { const y = H - (i + 1) * H / 12, k = Math.max(0, 1 - i / 10); c.fillStyle = `rgb(${8 + 120 * k},${8 + 112 * k},${16 + 118 * k})`; c.fillRect(0, y, W, H / 12); c.fillStyle = `rgba(255,214,130,${.75 * k})`; c.fillRect(0, y + H / 12 - 4, W, 3); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, y, W, 6); } }), polygonOffset: true, polygonOffsetFactor: -3 }), uRing = [];
  for (const b of BAHN) {
    const { x, z } = b, g = '#8d8798', d = '#22303a'; for (const q of [-1.6, 1.6]) { add(box(.22, .95, 3.1), g, [x + q, .475, z - 1.95]); add(box(.07, .06, 3.1), d, [x + q, 1.22, z - 1.95]); for (const e of [-.9, -1.95, -3.2]) add(box(.05, .3, .05), d, [x + q, 1.08, z + e]); } add(box(3.42, .95, .22), g, [x, .475, z - 3.45]); add(box(3.4, .06, .07), d, [x, 1.22, z - 3.45]); add(cyl(.06, .08, 3.4, 8), d, [x + 1.6, 1.7, z - .3]); add(box(3.4, .5, .12), d, [x, 2.55, z - 3.45]); for (const q of [-1.62, 1.62]) add(cyl(.05, .05, 2.8, 8), d, [x + q, 1.4, z - 3.45]);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.9).rotateX(-Math.PI / 2), treppe); t.position.set(x, .03, z - 1.9); t.renderOrder = 1; scene.add(t); const u = new THREE.Mesh(new THREE.BoxGeometry(.85, .85, .85), uMat); u.position.set(x + 1.6, 3.75, z - .3); scene.add(u); const s = sign('U ' + b.name.toUpperCase(), 3.2, .42, '#115bb0', '#ffffff'); s.position.set(x, 2.55, z - 3.37); scene.add(s);
    const r = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.66, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5aa8ff', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); r.position.set(x, .02, z); r.renderOrder = 1; scene.add(r); uRing.push(r);
  }
  { const o = new THREE.Mesh(merge(P), toon()); o.receiveShadow = true; scene.add(o); }

  // Was es oft gibt, nur in der Nähe
  const teile = f => { const L = []; f((...a) => L.push(a)); return merge(L); }, ort = L => L.map(([x, z, a = 0, f]) => ({ x: m(x), z: m(z), a: -a * GRAD, f })), LACK = ['#5b8f9f', '#a8536b', '#d8a24a', '#6a7ac8', '#9aa0ac', '#4a9a80'];
  const baum = teile(add => { add(limb(.1, .17, 4.4), '#5a4048', [0, 4.4, 0]); for (let i = 0; i < 7; i++) add(blob(2.5, 1.9, 2.4, .9, 8), ['#8a5a3a', '#9a6a3c', '#7a4a3a'][i % 3], [Math.cos(i * 2.4) * (i ? 1.15 : 0), 5.6 + (i * .37) % 1.9, Math.sin(i * 2.4) * (i ? 1.15 : 0)]); });
  const lampe = teile(add => { add(cyl(.05, .07, 4.3, 7), '#1d2834', [0, 2.15, 0]); add(cyl(.13, .17, .4, 7), '#1d2834', [0, .2, 0]); add(cyl(.05, .3, .2, 6), '#1d2834', [0, 4.82, 0]); }), bank = teile(add => { add(box(1.7, .06, .42), '#8a5a3a', [0, .45, 0]); add(box(1.7, .34, .05), '#8a5a3a', [0, .78, -.2]); for (const q of [-.7, .7]) add(box(.06, .45, .4), '#2a2a3c', [q, .22, 0]); });
  const nah = [new Nahes(scene, baum, toon(), 170, 170), new Nahes(scene, lampe, toon(), 90, 150), new Nahes(scene, teile(add => car(add, 0, 0, '#ffffff')), toon(), 60, 120), new Nahes(scene, bank, toon(), 60, 80)]; let letzt = null, ziel = null, teil = null;

  // ---- Laternen: Anfangs brennt nur das Licht am Lager. Mit jedem geschlossenen Tor geht in seiner Gegend das Licht wieder an. ----
  const punktMat = new THREE.PointsMaterial({ map: gt, size: 3.4, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: '#ffd9a0' }), poolMat = new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#8a6a3c', polygonOffset: true, polygonOffsetFactor: -3 }), kugel = cyl(.24, .13, .42, 6), kugelMat = [false, true].map(an => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, color: an ? '#ffe6a0' : '#2a2a3c' })), hell = {}, gruppen = {};
  const licht = (t, an) => { hell[t] = an; for (const G of gruppen[t] || []) { G.k.material = kugelMat[an ? 1 : 0]; G.g.visible = G.f.visible = an; } };
  // Ein Kiez ist geladen: Bäume, Laternen, Autos, Bänke, Wasser dazustellen
  const kacheln = new Kacheln(scene, (kiez, D) => {
    nah[0].L.push(...D.baeume.map(([x, z]) => ({ x: m(x), z: m(z), a: rnd() * 6.3, k: rr(.85, 1.35), ky: rr(1, 1.6), f: pick(['#ffffff', '#ffd9b0', '#e8ffc8', '#ffc8a0']) }))); const L = ort(D.laternen); nah[1].L.push(...L); nah[2].L.push(...ort(KARTEN[kiez].autos).map(o => ({ ...o, f: LACK[o.f] }))); nah[3].L.push(...ort(D.baenke).map(o => ({ ...o, a: rnd() * 6.3 }))); letzt = null;
    const wp = [], wu = []; for (const p of D.wasser) flaeche([p], (...T) => { for (const v of T) { wp.push(v.x, -1.3, v.y); wu.push(v.x / 8, v.y / 5); } }); if (wp.length) { const o = new THREE.Mesh(form(wp, null, wu), wasserMat); o.renderOrder = FLOOR; scene.add(o); }
    const je = {}; for (const { x, z } of L) { let t = -1, d = 1e9; if (LICHTER.every(l => Math.hypot(x - l.x, z - l.z) > 40)) TORE.forEach((o, i) => { const v = Math.hypot(o.x - x, o.z - z); if (o.kiez === kiez && v < d) { d = v; t = i; } }); (je[t] ||= []).push([x, z]); }
    for (const t in je) {
      const pos = [], pl = { p: [], u: [] }; for (const [x, z] of je[t]) { pos.push(x, 4.5, z); const r = 3.8; for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, -1], [-1, 1], [1, 1]]) { pl.p.push(x + a * r, .02, z + b * r); pl.u.push((a + 1) / 2, (1 - b) / 2); } }
      const G = { k: new THREE.Mesh(merge(je[t].map(([x, z]) => [kugel, '#ffffff', [x, 4.5, z]])), kugelMat[0]), g: new THREE.Points(form(pos), punktMat), f: new THREE.Mesh(form(pl.p, null, pl.u), poolMat) }; G.f.renderOrder = 1; scene.add(G.k, G.g, G.f); (gruppen[t] ||= []).push(G); licht(t, t === '-1' || !!hell[t]);
    }
  });
  const warm = (x, y, z, k, col = '#ffffff', o = 1) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: col, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, fog: false })); q.position.set(x, y, z); q.scale.setScalar(k); scene.add(q); return q; }; warm(SPAETI.x, 1.9, SPAETI.z + 1.2, 6.5, '#ffffff', .8); for (const b of BAHN) warm(b.x + 1.6, 3.75, b.z - .3, 2.6, '#4a90ff', .7);
  // Rand des Kiezes: violetter Nebel. Dahinter sieht man schon die nächsten Straßen, sie kommen später dazu.
  const nebel = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, color: '#7a4ad8', map: canvasTexture(256, 256, (c, W, H) => { for (let i = 0; i < 60; i++) { const x = rnd() * W, h = rr(80, 240), g = c.createLinearGradient(0, H - h, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.16)'); c.fillStyle = g; for (const q of [0, -W, W]) c.fillRect(x + q, H - h, rr(14, 50), h); } }, { repeat: [1, 1] }) }), waende = [];
  KARTEN.forEach((K, k) => { for (const [r, ax, az, bx, bz] of [['n', K.x0, K.z0, K.x1, K.z0], ['o', K.x1, K.z0, K.x1, K.z1], ['s', K.x1, K.z1, K.x0, K.z1], ['w', K.x0, K.z1, K.x0, K.z0]]) { const n = nachbar(k, r); if (n >= 0 && n < k) continue; const u = Math.round(Math.hypot(bx - ax, bz - az) / 14), N = new Netz(); N.vier([ax, 0, az], [bx, 0, bz], [bx, 11, bz], [ax, 11, az], auf, [1, 1, 1], [[0, 0], [u, 0], [u, 1], [0, 1]]); const o = N.mesh(nebel); o.renderOrder = 2; o.visible = !k; scene.add(o); waende.push([o, 1 << k, n < 0 ? 0 : 1 << n]); } }); let offen = 1;
  // Heilkreis am Lager
  const kreis = new THREE.Mesh(new THREE.RingGeometry(LAGER.r - .16, LAGER.r, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); kreis.position.set(LAGER.x, .02, LAGER.z); kreis.renderOrder = 1; scene.add(kreis); for (const l of LICHTER.slice(1)) { const o = new THREE.Mesh(kreis.geometry, kreis.material); o.position.set(l.x, .02, l.z); o.scale.setScalar(l.r / LAGER.r); o.renderOrder = 1; scene.add(o); }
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
    stand(L, ziel) { kreis.visible = true; L.forEach((n, i) => { const o = tore[i]; o.ziel = i === ziel; if (o.stand === n) return; o.stand = n; o.g.visible = n > 0; licht(i, n === 2); }); },
    // Straßenkampf: dieselben Straßen ohne Tore und Lager, alle Laternen an
    kiez() { this.kieze(1); TORE.forEach((_, k) => licht(k, true)); for (const o of tore) { o.stand = -1; o.g.visible = false; } kreis.visible = false; },
    // Welche Kieze sind offen? Zwischen zwei offenen verschwindet der Nebel
    kieze(bits) { if (bits === offen) return; offen = bits; for (const [o, a, b] of waende) o.visible = !!(bits & a) !== !!(bits & b); },
    // Gleich steigt jemand dort aus der U-Bahn: schon einmal bauen, solange es dunkel ist. null = angekommen
    fahrt(o) { ziel = o; }, get fertig() { return kacheln.fertig; },
    update(time, dt, cx, cz, yaw, cam) {
      const s = Math.sin(yaw), c = Math.cos(yaw); sun.target.position.set(cx, 0, cz); sun.position.set(cx - 3 * c + 6 * s, 8, cz + 3 * s + 6 * c); rim.target.position.set(cx, 0, cz); rim.position.set(cx + 4 * c - 5 * s, 3, cz - 4 * s - 5 * c); sky.position.set(cam.x, 0, cam.z); const sprung = !teil || Math.hypot(cx - teil[0], cz - teil[1]) > 60; teil = [cx, cz]; kacheln.um(ziel ? [teil, [ziel.x, ziel.z]] : [teil], ziel ? 11 : 4, sprung);
      if (!letzt || Math.hypot(cx - letzt[0], cz - letzt[1]) > 12) { letzt = [cx, cz]; for (const n of nah) n.um(cx, cz); } nebel.map.offset.x = time * .012; env.boom = 0; env.rumble = Math.max(0, env.rumble - dt * .9); wasserMat.map.offset.set(time * .006, time * .012); kreis.material.opacity = .24 + Math.sin(time * 2) * .08; for (const r of uRing) r.material.opacity = offen & offen - 1 ? .5 + Math.sin(time * 3) * .2 : .12;
      for (const o of tore) { if (!o.g.visible) continue; const zu = o.stand === 2, f = zu ? (Math.sin(time * 9 + o.t.x) * Math.sin(time * 3.1) > .3 ? .5 : .28) : 1; o.a.rotation.z = -time * (zu ? .3 : 1.1); o.b.rotation.z = time * (zu ? .5 : 1.9); o.b.scale.setScalar(1 + Math.sin(time * 2.6) * .05); o.a.material.opacity = f; o.b.material.opacity = .7 * f; o.strahl.material.opacity = zu ? .05 : (o.ziel ? .5 : .3) + Math.sin(time * 3) * .05; o.boden.material.opacity = .55 * f; }
      if (mote.visible) { for (let i = 0; i < N; i++) { const a = i * 3; mp[a] = wrap(mp[a] + dt * .18, cx, 13); mp[a + 1] = (mp[a + 1] + dt * (.1 + i % 5 * .05)) % 7; mp[a + 2] = wrap(mp[a + 2] + Math.sin(time + i) * dt * .2, cz, 13); } mg.attributes.position.needsUpdate = true; }
    },
  };
}
