// Die drei großen Schauplätze im Boss-Kampf. Nur Optik, der Boden ist überall eben. Hohe Kulissen stehen weiter draußen als die Kamera je kommt, damit nichts die Sicht verdeckt.
import * as THREE from 'three';
import { toon, merge, box, cyl, blob, torus, canvasTexture } from './build.js';
import { FLOOR } from './crater.js';
import { Crowd } from './crowd.js';
import { glowTex, sign } from './arena.js';
import { fuse } from './form.js';
import { KAEFERWALD } from './kaeferwald.js';

export const GROSS = ['grube', 'schmiede', 'depot', 'kaeferwald'], PLATZ = { x: 20.4, z: 15.4 }; // Bodenplatte, die Kämpfer bleiben gut einen Meter davor stehen
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n);
const speckle = (c, W, H, n, cols, a = 1, b = 3) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(rnd() * W, rnd() * H, rr(a, b), rr(a, b)); } };
const flecken = (c, W, H, n, col, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = col; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, rr(a, b), rr(a, b) * .5, rnd() * 3, 0, 7); c.fill(); } };
const risse = (c, W, H, n, col) => { c.strokeStyle = col; for (let i = 0; i < n; i++) { let x = rnd() * W, y = rnd() * H; c.lineWidth = rr(1.5, 4); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) c.lineTo(x += rr(-46, 46), y += rr(-34, 34)); c.stroke(); } };
// Alles, was ringsum in Reihen steht: f(x, z, nach innen zeigende Richtung in Grad, Nummer)
const ringsum = (dx, dz, gap, f) => { let i = 0; for (const q of [-1, 1]) { for (let x = -dx + gap / 2; x < dx; x += gap) f(x, q * dz, q > 0 ? 180 : 0, i++); for (let z = -dz + gap / 2; z < dz; z += gap) f(q * dx, z, q > 0 ? -90 : 90, i++); } };
const mast = (o, x, z, h, col) => { o.add(cyl(.12, .2, h, 8), '#2a2c36', [x, h / 2, z]); o.add(box(1.9, .7, .3), '#1c1e28', [x, h, z], [0, Math.atan2(-x, -z) * 57.3, 0]); o.lit(box(1.7, .5, .34), '#fff6dc', [x, h, z], [0, Math.atan2(-x, -z) * 57.3, 0]); o.glow(x, h, z, 8, col); };

const ORT = {
  // Baugrube: Erde und Beton, Rohbauten, Kräne, Baustrahler
  grube: {
    sky: [[0, '#12142a'], [.38, '#2c2a4c'], [.6, '#6a4458'], [.76, '#b8644a'], [.88, '#e89a58'], [1, '#f2b878']], sterne: 60, mote: ['#ffc88a', .1],
    boden(c, W, H, X, Z) {
      c.fillStyle = '#8b7a62'; c.fillRect(0, 0, W, H); speckle(c, W, H, 26000, ['rgba(255,225,175,.13)', 'rgba(40,24,14,.2)', 'rgba(120,96,70,.3)']); flecken(c, W, H, 60, 'rgba(58,40,26,.13)', 40, 190);
      c.fillStyle = '#8f8d88'; for (const [a, b, w, d] of [[-13, -9, 11, 8], [1, -5, 9, 12], [-9, 3, 10, 8], [10.4, 2, 7, 9]]) { c.fillRect(X(a), Z(b), X(a + w) - X(a), Z(b + d) - Z(b)); c.strokeStyle = 'rgba(40,34,34,.5)'; c.lineWidth = 5; for (let x = a; x <= a + w; x += w / 3) { c.beginPath(); c.moveTo(X(x), Z(b)); c.lineTo(X(x), Z(b + d)); c.stroke(); } } speckle(c, W, H, 12000, ['rgba(255,255,255,.08)', 'rgba(20,14,14,.12)']);
      c.strokeStyle = 'rgba(46,32,22,.34)'; c.lineWidth = 26; c.setLineDash([16, 12]); for (const o of [0, 74, 700, 774]) { c.beginPath(); c.moveTo(-20, 250 + o); c.bezierCurveTo(W * .3, 90 + o, W * .6, 620 + o, W + 20, 330 + o); c.stroke(); } c.setLineDash([]); risse(c, W, H, 20, 'rgba(38,26,22,.55)');
    },
    aussen: ['#6e5c48', ['rgba(255,220,170,.12)', 'rgba(30,18,10,.2)']],
    bau(o) {
      const { add } = o; ringsum(21.6, 16.6, 3.6, (x, z, r, i) => { add(box(3.1, .34, .12), i % 2 ? '#e8e2d4' : '#d8452e', [x, .78, z], [0, r, 0]); add(box(3.1, .2, .12), i % 2 ? '#d8452e' : '#e8e2d4', [x, .4, z], [0, r, 0]); for (const k of [-1.3, 1.3]) add(box(r % 180 ? .5 : .12, 1, r % 180 ? .12 : .5), '#3a3844', [x + (r % 180 ? 0 : k), .5, z + (r % 180 ? k : 0)]); });
      ringsum(48, 43, 13, (x, z, r, i) => { const n = 3 + i % 4, w = 10, t = 6, q = r % 180 ? [t, w] : [w, t]; for (let k = 1; k <= n; k++) { add(box(q[0], .5, q[1]), '#8a8078', [x, k * 3.6, z]); for (const a of [-.45, 0, .45]) for (const b of [-.4, .4]) add(box(.6, 3.2, .6), '#7a7068', [x + a * q[0], k * 3.6 - 1.8, z + b * q[1]]); } if (i % 3 === 0) o.lit(box(1, .7, 1), '#ffd28a', [x, 3.6 * n - 1.2, z]); }); // Rohbauten
      for (const [x, z, h, a] of [[-38, -35, 26, 24], [37, 34, 30, 205], [39, -30, 22, 140]]) { const cs = Math.cos(a / 57.3), sn = -Math.sin(a / 57.3); for (let k = 0; k < h / 2; k++) { for (const p of [-.6, .6]) for (const q of [-.6, .6]) add(box(.16, 2, .16), '#e0a41c', [x + p, k * 2 + 1, z + q]); add(box(1.4, .1, 1.4), '#b8820f', [x, k * 2 + 2, z]); } add(box(26, .7, .7), '#e0a41c', [x + cs * 8, h + .4, z + sn * 8], [0, a, 0]); add(box(2.6, 1.6, 1.4), '#5a5468', [x - cs * 4, h - .4, z - sn * 4], [0, a, 0]); add(cyl(.05, .05, 12, 5), '#1c1a28', [x + cs * 17, h - 6, z + sn * 17]); add(box(3.4, 1, 1.6), '#8a8078', [x + cs * 17, h - 12.5, z + sn * 17]); o.lit(blob(.5, .5, .5, 1, 8), '#ff5a3c', [x, h + 1.4, z]); }
      for (const [x, z, r, c] of [[-27, -22, 12, '#2f6fb0'], [-20, -24, -6, '#c4502e'], [25.6, -21, 40, '#3f8f5a'], [28, 9, 86, '#c4502e'], [-28, 12, 95, '#d9a21f']]) { for (const k of z > 5 ? [0] : [0, 1]) { add(box(6.2, 2.5, 2.4), k ? '#7a7f92' : c, [x + k * .5, 1.25 + k * 2.55, z], [0, r + k * 9, 0]); add(box(6.3, .14, 2.5), '#1c1a28', [x + k * .5, 2.5 + k * 2.55, z], [0, r + k * 9, 0]); } }
      for (const [x, z] of [[15, -21], [-8, 21.5], [25, 0]]) for (const [a, b] of [[-1.5, .75], [0, .75], [1.5, .75], [-.75, 2.05], [.75, 2.05]]) { add(torus(.62, .13, 16), '#a59c90', [x + a, b, z]); add(cyl(.72, .72, 2.4, 16), '#8f877c', [x + a, b, z - 1.25], [90, 0, 0]); } // Betonrohre
      for (const [x, z, h] of [[-25, -3, 2.6], [9, 23, 2], [6, -24, 3.1], [-16, 23, 1.6], [27, 19, 2.8]]) add(cone(h * 1.9, h), pick(['#94794f', '#7f6a50']), [x, h / 2 - .06, z]);
      for (const [x, z] of [[-22.6, -17.6], [22.6, -17.6], [-22.6, 17.6], [22.6, 17.6]]) mast(o, x, z, 8.5, '#ffdca0'); const s = sign('BETON BRUNO & SÖHNE', 13, 2.1, '#e0a41c', '#17121f'); s.position.set(-4, 5.6, -31); o.root.add(s); for (const x of [-9.6, 1.6]) add(cyl(.12, .12, 6.4, 8), '#3a3844', [x, 3.2, -31.1]);
    } },
  // Schmiede: Stahlplatten, Glutrinnen, Öfen, Schlote
  schmiede: {
    sky: [[0, '#08040a'], [.45, '#1c0a12'], [.7, '#481418'], [.86, '#8a2c16'], [1, '#d8601e']], sterne: 0, mote: ['#ff8a3a', .13],
    boden(c, W, H, X, Z) {
      c.fillStyle = '#3c3a42'; c.fillRect(0, 0, W, H); const s = X(3.4) - X(0); for (let y = 0; y * s < H; y++) for (let x = 0; x * s < W; x++) { const v = rnd() * 20 - 8; c.fillStyle = `rgb(${66 + v},${62 + v},${70 + v})`; c.fillRect(x * s + 3, y * s + 3, s - 6, s - 6); c.fillStyle = 'rgba(16,12,18,.7)'; for (const [a, b] of [[.08, .08], [.92, .08], [.08, .92], [.92, .92]]) { c.beginPath(); c.arc((x + a) * s, (y + b) * s, 5, 0, 7); c.fill(); } }
      speckle(c, W, H, 15000, ['rgba(255,190,140,.07)', 'rgba(8,4,8,.2)']); flecken(c, W, H, 34, 'rgba(120,44,18,.14)', 30, 150); flecken(c, W, H, 30, 'rgba(6,4,8,.24)', 30, 130); risse(c, W, H, 12, 'rgba(10,6,10,.6)');
      c.strokeStyle = 'rgba(214,150,40,.55)'; c.lineWidth = 12; c.beginPath(); c.ellipse(W / 2, H / 2, X(7) - W / 2, Z(7) - H / 2, 0, 0, 7); c.stroke();
    },
    lit(c, W, H) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); for (const [w, col] of [[9, 'rgba(255,70,10,.35)'], [3, '#ff9a3a']]) { seed = 77; for (let i = 0; i < 15; i++) { let x = rnd() * W, y = rnd() * H; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += rr(-34, 34), y += rr(-26, 26)); c.stroke(); } } },
    aussen: ['#2c2830', ['rgba(255,150,90,.08)', 'rgba(0,0,0,.25)']],
    bau(o) {
      const { add, lit } = o; for (const q of [-1, 1]) { lit(box(46, .05, 1.5), '#ff7a1e', [0, .03, q * 17.6]); lit(box(46, .06, .6), '#ffd06a', [0, .035, q * 17.6]); lit(box(1.5, .05, 36), '#ff7a1e', [q * 22.6, .03, 0]); lit(box(.6, .06, 36), '#ffd06a', [q * 22.6, .035, 0]); for (const p of [-1, 1]) { add(box(46, .34, .3), '#26222c', [0, .17, q * 17.6 + p * .9]); add(box(.3, .34, 36), '#26222c', [q * 22.6 + p * .9, .17, 0]); } } // Glutrinne
      ringsum(47, 42, 9.4, (x, z, r, i) => { const q = r % 180 ? [3, 9.4] : [9.4, 3], h = 15 + i % 3 * 3; add(box(q[0], h, q[1]), i % 2 ? '#3a2428' : '#44292a', [x, h / 2, z]); add(box(q[0] + .3, .7, q[1] + .1), '#1e181e', [x, h, z]); const n = r === 0 ? [0, 1.55] : r === 180 ? [0, -1.55] : r === 90 ? [1.55, 0] : [-1.55, 0]; for (const k of [-2.6, 0, 2.6]) for (const y of [4, 8.5]) if ((i * 7 + k * 3 + y | 0) % 4) lit(box(n[0] ? .1 : 1.7, 3, n[1] ? .1 : 1.7), y > 5 ? '#ff9a4a' : '#e8641e', [x + (n[0] || k), y, z + (n[1] || k)]); }); // Werkhalle ringsum
      for (const [x, z, h] of [[-33, -36, 30], [-14, -40, 36], [20, -40, 33], [38, -34, 28], [38, 36, 32], [-38, 35, 30]]) { add(cyl(1.3, 2.1, h, 14), '#4a3030', [x, h / 2, z]); add(cyl(1.5, 1.5, 1.4, 14), '#d8d0c8', [x, h - 3, z]); lit(cyl(1.2, 1.2, .3, 14), '#ff7a2a', [x, h + .1, z]); o.glow(x, h + 1, z, 9, '#ff7a3a'); }
      for (const [x, z, a] of [[-14, -29, 0], [0, -31, 0], [14, -29, 0], [-33, 0, 90], [33, 0, -90], [0, 31, 180]]) { const s = Math.sin(a / 57.3), c = Math.cos(a / 57.3); add(cyl(3.4, 4.2, 6.5, 18), '#2e2830', [x, 3.25, z]); add(cyl(2, 3.4, 2.6, 18), '#3a323a', [x, 7.8, z]); add(cyl(.9, .9, 7, 12), '#2a242c', [x, 12, z]); for (const y of [1.2, 5.6]) add(torus(4 - y * .12, .2, 24), '#5a4a48', [x, y, z], [90, 0, 0]); lit(blob(2.6, 2.2, 1, .7, 14), '#ffb04a', [x + s * 3.7, 2.4, z + c * 3.7], [0, a, 0]); add(torus(1.5, .28, 18), '#1c181e', [x + s * 4, 2.4, z + c * 4], [0, a, 0]); o.glow(x + s * 4.6, 2.5, z + c * 4.6, 9, '#ff8a3a'); } // Hochöfen
      for (const [x, z] of [[-24.6, -19.4], [24.6, -19.4], [-24.6, 19.4], [24.6, 19.4]]) { add(cyl(.9, .6, 1.3, 14), '#26222c', [x, 1.5, z]); add(cyl(.12, .4, 1, 8), '#26222c', [x, .5, z]); lit(blob(1.5, .7, 1.5, .9, 12), '#ff9a3a', [x, 2.2, z]); o.glow(x, 2.7, z, 6, '#ff8a3a'); }
      for (const [x, z, r] of [[-27, -8, 20], [27.4, 8, -30], [9, 21.6, 80]]) { add(box(2.6, .7, 1), '#4c4854', [x, 1.35, z], [0, r, 0]); add(box(1, .8, .8), '#3a3642', [x, .7, z], [0, r, 0]); add(box(1.8, .4, 1.3), '#4c4854', [x, .2, z], [0, r, 0]); add(cone(.5, 1.4, 4), '#4c4854', [x + Math.cos(r / 57.3) * 1.9, 1.4, z - Math.sin(r / 57.3) * 1.9], [0, r, -90]); } // Ambosse
      for (let i = 0; i < 9; i++) { const x = -32 + i * 8, z = i % 2 ? -26 : 26; for (let k = 0; k < 14; k++) add(box(.34, .8, .12), '#2a262e', [x, 20 - k * .72, z], [0, k % 2 * 90, 0]); add(torus(.7, .16, 14), '#3c3640', [x, 9.4, z]); }
    } },
  // Bahndepot bei Nacht: Pflaster, Gleise, alte Züge, Signale
  depot: {
    sky: [[0, '#03030b'], [.4, '#0b0a20'], [.64, '#1e1640'], [.82, '#3c2a6a'], [1, '#5a3f86']], sterne: 260, mond: true, mote: ['#b48aff', .12],
    boden(c, W, H, X, Z) {
      c.fillStyle = '#25212f'; c.fillRect(0, 0, W, H); const s = 26; for (let y = 0; y * s < H; y++) for (let x = -1; x * s < W; x++) { const v = rnd() * 26; c.fillStyle = `rgb(${72 + v},${68 + v},${88 + v})`; c.fillRect(x * s + (y % 2) * 13 + 1.5, y * s + 1.5, s - 3, s - 3); }
      flecken(c, W, H, 50, 'rgba(12,8,24,.2)', 40, 170); speckle(c, W, H, 9000, ['rgba(200,190,255,.07)', 'rgba(5,3,14,.2)']);
      for (const z of [-9, 0, 9]) { c.fillStyle = 'rgba(40,34,52,.9)'; c.fillRect(0, Z(z - 1.25), W, Z(z + 1.25) - Z(z - 1.25)); c.fillStyle = '#5d4a3c'; for (let x = 0; x < W; x += 44) c.fillRect(x, Z(z - 1.05), 20, Z(z + 1.05) - Z(z - 1.05)); for (const q of [-.72, .72]) { c.fillStyle = '#16131f'; c.fillRect(0, Z(z + q) - 8, W, 16); c.fillStyle = '#a7a8bc'; c.fillRect(0, Z(z + q) - 4, W, 7); } } risse(c, W, H, 10, 'rgba(10,6,20,.5)');
    },
    aussen: ['#3a3548', ['rgba(200,190,255,.08)', 'rgba(5,3,14,.25)']],
    bau(o) {
      const { add, lit } = o, zug = (x, z, n, r, col) => { for (let k = 0; k < n; k++) { const d = (k - (n - 1) / 2) * 11.4, px = x + (r ? 0 : d), pz = z + (r ? d : 0), at = (a, y, b) => r ? [px + b, y, pz + a] : [px + a, y, pz + b], b = (w, h, t) => r ? box(t, h, w) : box(w, h, t); add(b(11, 2.5, 2.7), col, at(0, 2.1, 0)); add(b(11.05, .5, 2.75), '#2a2436', at(0, 1, 0)); add(b(10.6, .5, 2.2), '#8a8698', at(0, 3.55, 0)); for (let w = 0; w < 6; w++) for (const q of [-1, 1]) (w % 5 === k ? lit : add)(b(1.25, .9, .06), w % 5 === k ? '#ffe2a0' : '#16141f', at(-4.4 + w * 1.76, 2.5, q * 1.37)); for (const q of [-1, 1]) lit(b(.06, .3, .3), '#ff5a4a', at(5.52, 1.5, q * .8)); for (const a of [-3.6, 3.6]) add(b(2.2, .7, 1.9), '#17141f', at(a, .45, 0)); } }; // alte Wagen, die letzten Lichter brennen noch
      zug(-4, -22.5, 4, 0, '#d9a92c'); zug(6, -28, 5, 0, '#7a3f4a'); zug(10, 23, 3, 0, '#3f6a7a'); zug(28.5, -2, 3, 90, '#d9a92c'); zug(-29, 4, 3, 90, '#3f6a7a');
      ringsum(48, 43, 12, (x, z, r, i) => { const q = r % 180 ? [4, 12] : [12, 4], h = 12 + i % 4 * 2.4, n = r === 0 ? [0, 2.05] : r === 180 ? [0, -2.05] : r === 90 ? [2.05, 0] : [-2.05, 0]; add(box(q[0], h, q[1]), i % 2 ? '#2e2840' : '#383048', [x, h / 2, z]); add(box(q[0] + .4, .6, q[1] + .1), '#1c1828', [x, h, z]); for (const k of [-4, -1.3, 1.3, 4]) for (let y = 3; y < h - 2; y += 3.4) { const an = (i * 5 + k * 2 + y * 3 | 0) % 5 === 0; (an ? lit : add)(box(n[0] ? .1 : 1.3, 1.9, n[1] ? .1 : 1.3), an ? '#ffce7a' : '#181424', [x + (n[0] || k), y, z + (n[1] || k)]); } });
      for (const x of [-30, -15, 0, 15, 30]) for (const z of [-25.2, 25.6]) { add(cyl(.13, .18, 9, 8), '#1d1a28', [x, 4.5, z]); add(box(.12, .12, 5), '#1d1a28', [x, 8.2, z]); } for (const z of [-27.4, -23, 23.4, 27.8]) add(cyl(.03, .03, 66, 5), '#12101a', [0, 8, z], [0, 0, 90]); // Oberleitung
      for (const [x, z, c] of [[-22.4, -17.4, '#ff4a4a'], [22.4, -17.4, '#7dffb0'], [-22.4, 17.4, '#7dffb0'], [22.4, 17.4, '#ff4a4a']]) { add(cyl(.09, .12, 3.6, 8), '#1d1a28', [x, 1.8, z]); add(box(.7, 1.4, .5), '#12101a', [x, 4, z]); lit(blob(.36, .36, .6, 1, 10), c, [x, 4.3, z]); o.glow(x, 4.3, z, 3.4, c); }
      for (const [x, z] of [[-26, -18.6], [26, -18.8], [-24, 20], [24, 19.6], [0, -18.4], [0, 18.6]]) mast(o, x, z, 7, '#c9b0ff'); for (const q of [-1, 1]) { add(box(1.2, .9, 2.4), '#c4262e', [q * 21.6, .9, 0]); add(box(1.24, .3, 2.44), '#f0ece4', [q * 21.6, .9, 0]); } // Prellböcke
      const s = sign('LETZTE BAHN 0:42', 9, 1.7, '#17121f', '#ffd21f'); s.position.set(0, 6.3, -19.6); o.root.add(s); for (const x of [-3.6, 3.6]) add(cyl(.1, .1, 7, 8), '#1d1a28', [x, 3.5, -19.8]);
    } },
};

// So sieht jeder Schauplatz in der zweiten Hälfte aus: Farbe der Risse, der Sonne und des Himmels
ORT.kaeferwald = KAEFERWALD; // offene Welt, hinter dem Käfertor
const WENDE = { kaeferwald: { riss: '#b05aff', sonne: '#d8a0ff', himmel: '#b080ff' }, grube: { riss: '#ff9a2a', sonne: '#ffb27a', himmel: '#ff8a6a' }, schmiede: { riss: '#ff9d1e', sonne: '#ff9a5a', himmel: '#ff7050' }, depot: { riss: '#a050ff', sonne: '#c8a0ff', himmel: '#c070ff' } };
export function* bauBossArena(world, id, lights) {
  const T = ORT[id]; seed = 7 + id.length * 31; const root = new THREE.Group(); root.visible = false; world.add(root); const { sun, rim } = lights, P = [], L = [], gt = glowTex(), S = [], extra = [];
  const sky = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); for (const q of T.sky) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#e8e6ff'; for (let i = 0; i < T.sterne; i++) c.fillRect(rnd() * W, rnd() * H * .55, 1.8, 1.8);
    if (T.mond) { const m = c.createRadialGradient(700, 200, 14, 700, 200, 110); m.addColorStop(0, '#f6f0ff'); m.addColorStop(.36, '#dccfff'); m.addColorStop(.42, 'rgba(180,150,255,.35)'); m.addColorStop(1, 'rgba(150,110,255,0)'); c.fillStyle = m; c.fillRect(580, 80, 240, 240); } for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(20,10,24,.2)'; c.beginPath(); c.ellipse(rnd() * W, H * rr(.45, .75), rr(60, 170), rr(5, 14), 0, 0, 7); c.fill(); }
  }) })); sky.renderOrder = -2; root.add(sky);
  yield;
  // Böden: die Kampffläche und das Gelände ringsum
  const black = canvasTexture(2, 2, c => c.fillRect(0, 0, 2, 2)), rau = (x, z) => canvasTexture(256, 256, (c, W) => { c.fillStyle = 'rgb(150,200,0)'; c.fillRect(0, 0, W, W); for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${rnd() * 255 | 0},${140 + rnd() * 100 | 0},0,.22)`; c.fillRect(rnd() * W, rnd() * W, 1.6, 1.6); } }, { repeat: [x, z] });
  const boden = (map, x, z, y, lit, k) => { const r = rau(x / 3.5, z / 3.5), m = new THREE.Mesh(new THREE.PlaneGeometry(x * 2, z * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughnessMap: r, bumpMap: r, bumpScale: 1.5, roughness: 1, emissiveMap: lit || black, emissive: lit ? '#ffffff' : '#000000', envMapIntensity: k })); m.position.y = y; m.renderOrder = FLOOR; m.receiveShadow = true; root.add(m); return m; };
  yield;
  const feld = canvasTexture(2048, 1536, (c, W, H) => T.boden(c, W, H, v => (v / PLATZ.x + 1) * W / 2, v => (v / PLATZ.z + 1) * H / 2)); feld.anisotropy = 8; const glut = T.lit && canvasTexture(1024, 768, (c, W, H) => T.lit(c, W, H)), platte = boden(feld, PLATZ.x, PLATZ.z, 0, glut, .8);
  boden(canvasTexture(512, 512, (c, W, H) => { c.fillStyle = T.aussen[0]; c.fillRect(0, 0, W, H); speckle(c, W, H, 9000, T.aussen[1]); flecken(c, W, H, 14, 'rgba(10,6,14,.12)', 20, 90); }, { repeat: [18, 16] }), 74, 66, -.07, null, .6);
  yield;
  T.bau({ root, add: (...a) => P.push(a), lit: (...a) => L.push(a), glow(x, y, z, k, col) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: col, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8, fog: false })); m.position.set(x, y, z); m.scale.setScalar(k); root.add(m); S.push(m); } });
  yield;
  root.add(new THREE.Mesh((T.form ? fuse : merge)(P), toon())); const licht = new THREE.Mesh(merge(L), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); root.add(licht);
  yield;
  const N = 90, mp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) mp[i] = rnd() * 24; const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); const mote = new THREE.Points(mg, new THREE.PointsMaterial({ map: gt, size: T.mote[1], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: T.mote[0], fog: false })); mote.frustumCulled = false; root.add(mote); extra.push(mote);
  yield;
  // Zweite Hälfte des Kampfs: Der Boden reißt glühend auf, Himmel und Licht wechseln die Farbe. env.wende setzt view.js, hier wird weich übergeblendet. Keine neuen Lichter, nur andere Farben
  const W_ = WENDE[id], spalt = new THREE.Mesh(new THREE.PlaneGeometry(PLATZ.x * 2, PLATZ.z * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(1024, 768, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); for (const [w, a] of [[26, .1], [11, .3], [3.5, 1]]) { seed = 991; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineJoin = 'round'; for (let i = 0; i < 13; i++) { const v = i / 13 * 6.283 + rnd() * .3; let x = W / 2 + Math.cos(v) * 60, y = H / 2 + Math.sin(v) * 45; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 11; k++) c.lineTo(x += Math.cos(v) * 44 + rr(-26, 26), y += Math.sin(v) * 34 + rr(-24, 24)); c.stroke(); } } }), color: W_.riss, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  spalt.position.y = .012; spalt.renderOrder = FLOOR + 1; root.add(spalt); const F = k => new THREE.Color(k), ziel = { sun: F(W_.sonne), rim: F(W_.riss), sky: F(W_.himmel), mote: F(W_.riss) }, basis = { sun: sun.color.clone(), rim: rim.color.clone(), sky: F('#ffffff'), mote: F(T.mote[0]) }; let wk = 0, bilder = 0;
  const wende = (dt, ruhig) => { const an = env.wende ? 1 : 0; if (wk === 0 && !an) { basis.sun.copy(sun.color); basis.rim.copy(rim.color); } spalt.visible = wk > 0 || bilder++ < 4; if (wk === an) return; wk = an > wk ? Math.min(1, wk + dt / 1.4) : Math.max(0, wk - dt); malen(ruhig); }, malen = () => { sun.color.lerpColors(basis.sun, ziel.sun, wk); rim.color.lerpColors(basis.rim, ziel.rim, wk); sky.material.color.lerpColors(basis.sky, ziel.sky, wk); mote.material.color.lerpColors(basis.mote, ziel.mote, wk); mote.material.size = T.mote[1] * (1 + wk * .9); spalt.material.opacity = wk * .55; };
  const env = { x: 0, z: 0, wende: false, cam: { x: 0, y: 2, z: 9 }, feet: [], mood: 0, boom: 0, rumble: 0, flash: 0, say: null }, wrap = (v, c, r) => ((v - c + r) % (2 * r) + 2 * r) % (2 * r) + c - r, auf = id === 'schmiede' ? .9 : .12;
  return { root, props: [], crowd: new Crowd(), env, eco(on) { for (const o of extra) o.visible = !on; }, audience() {}, reset() { env.wende = false; if (wk > 0) { wk = 0; malen(); } }, smash: () => [], rattle() {},
    update(time, dt, cx, cz, yaw, cam) {
      const s = Math.sin(yaw), c = Math.cos(yaw); sun.target.position.set(cx, 0, cz); sun.position.set(cx - 5 * c + 8 * s, 14, cz + 5 * s + 8 * c); rim.target.position.set(cx, 0, cz); rim.position.set(cx + 4 * c - 5 * s, 4, cz - 4 * s - 5 * c); sky.position.set(cam.x, 0, cam.z); env.boom = 0; env.rumble = Math.max(0, env.rumble - dt * .9); wende(dt); if (wk > 0 && !env.calm) spalt.material.opacity = wk * (.5 + Math.sin(time * 2.1) * .1);
      if (T.lit) { platte.material.emissive.setScalar(.75 + Math.sin(time * 1.7) * .2); for (let i = 0; i < S.length; i++) S[i].material.opacity = .7 + Math.sin(time * 6 + i * 2) * .1; }
      if (mote.visible) { for (let i = 0; i < N; i++) { const a = i * 3; mp[a] = wrap(mp[a] + dt * .25, cx, 12); mp[a + 1] = (mp[a + 1] + dt * (auf + wk * .9 + i % 5 * .06)) % 8; mp[a + 2] = wrap(mp[a + 2] + Math.sin(time + i) * dt * .25, cz, 12); } mg.attributes.position.needsUpdate = true; }
    } };
}
