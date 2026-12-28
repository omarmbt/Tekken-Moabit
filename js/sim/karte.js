// Der echte Stadtplan für die Kampflogik: Wo stehen Häuser, Autos und Wasser? Ohne Grafik, genauso berechenbar wie fight.js.
// Die Daten baut tools/karte/bauen.py aus OpenStreetMap (js/data/karten/<kiez>.js, Zehntelmeter). Hier werden daraus Vielecke in Metern und ein Suchraster, damit nur die Nachbarschaft geprüft wird.
import roh from '../data/karten/turmstrasse.js';

export const KARTE = roh, HALB = { x: roh.halb[0], z: roh.halb[1] };
const Q = 12, X0 = HALB.x + 12, Z0 = HALB.z + 12, W = Math.ceil(2 * X0 / Q), GRID = new Map(), key = (x, z) => Math.floor((z + Z0) / Q) * W + Math.floor((x + X0) / Q);
export const VIELECKE = []; // { p: [x, z, …], h, x0, x1, z0, z1 }: h = Höhe der Wand, unter der nichts durchkommt
function rein(p, h, art) {
  const o = { p, h, art, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (let i = 0; i < p.length; i += 2) { o.x0 = Math.min(o.x0, p[i]); o.x1 = Math.max(o.x1, p[i]); o.z0 = Math.min(o.z0, p[i + 1]); o.z1 = Math.max(o.z1, p[i + 1]); }
  VIELECKE.push(o); for (let z = Math.floor((o.z0 - 2 + Z0) / Q); z <= Math.floor((o.z1 + 2 + Z0) / Q); z++) for (let x = Math.floor((o.x0 - 2 + X0) / Q); x <= Math.floor((o.x1 + 2 + X0) / Q); x++) { if (x < 0 || x >= W || z < 0) continue; const k = z * W + x; if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(o); } return o;
}
for (const b of roh.block) rein(b.map(v => v / 10), 99, 'haus'); for (const b of roh.wasser) rein(b.map(v => v / 10), 99, 'wasser');
// Ein Hindernis mit Drehung dazustellen: Auto, Kiosk. a = Winkel in Grad, w/t = halbe Länge und Breite
export function kasten(x, z, a, w, t, h) { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return rein([[-w, -t], [w, -t], [w, t], [-w, t]].flatMap(([u, v]) => [x + u * c - v * s, z + u * s + v * c]), h, 'ding'); }
for (const [x, z, a] of roh.autos) if (Math.abs(x) < HALB.x * 10 && Math.abs(z) < HALB.z * 10) kasten(x / 10, z / 10, a, 1.8, .78, 1.3);

export function innen(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
const bei = (x, z) => GRID.get(key(x, z)) || [];
// Aus Häusern, Autos und der Spree hinausschieben. Liefert die Achse der Wand oder null.
export function raus(f, r = .36) {
  let hit = null; for (let n = 0; n < 3; n++) {
    let best = null; for (const o of bei(f.x, f.z)) {
      if (o.h < 9 && f.y > 2.4 || f.x < o.x0 - r || f.x > o.x1 + r || f.z < o.z0 - r || f.z > o.z1 + r) continue;
      let d = 1e9, nx = 0, nz = 0, px = 0, pz = 0; const p = o.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], u = Math.max(0, Math.min(1, ((f.x - p[j]) * ex + (f.z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1))), qx = p[j] + ex * u, qz = p[j + 1] + ez * u, v = (f.x - qx) ** 2 + (f.z - qz) ** 2; if (v < d) { d = v; px = qx; pz = qz; nx = ex; nz = ez; } }
      const drin = innen(p, f.x, f.z); d = Math.sqrt(d); if (!drin && d >= r) continue; const tief = drin ? d + r : r - d; if (best && best.tief >= tief) continue;
      let ax = drin ? px - f.x : f.x - px, az = drin ? pz - f.z : f.z - pz; const l = Math.hypot(ax, az); if (l < 1e-6) { const k = Math.hypot(nx, nz) || 1; ax = nz / k; az = -nx / k; if (innen(p, f.x + ax * .02, f.z + az * .02)) { ax = -ax; az = -az; } } else { ax /= l; az /= l; } best = { tief, ax, az };
    }
    if (!best) break; f.x += best.ax * (best.tief + 1e-4); f.z += best.az * (best.tief + 1e-4); hit ||= Math.abs(best.ax) > Math.abs(best.az) ? 'x' : 'z';
  }
  return hit;
}
export const inWand = (x, y, z) => bei(x, z).some(o => o.art !== 'wasser' && o.h > y && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && innen(o.p, x, z));
// Wie weit (0 bis 1) kommt man von x, z in Richtung dx, dz, bis ein Haus im Weg steht? rand = Abstand davor in Metern
export function sicht(x, z, dx, dz, rand = 1) {
  const L = Math.hypot(dx, dz) || 1e-6; let u = 1; const seen = new Set(); for (let k = 0, n = Math.ceil(L / 6); k <= n; k++) for (const o of bei(x + dx * k / n, z + dz * k / n)) {
    if (o.art !== 'haus' || seen.has(o)) continue; seen.add(o); const p = o.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], q = dx * ez - dz * ex; if (Math.abs(q) < 1e-9) continue; const ax = p[j] - x, az = p[j + 1] - z, a = (ax * ez - az * ex) / q, b = (ax * dz - az * dx) / q; if (a >= 0 && a < u && b >= 0 && b <= 1) u = a; }
  } return u >= 1 ? 1 : Math.max(0, u - rand / L);
}
// Abstand zum nächsten Haus, höchstens max
export function wandNah(x, z, max = 3) { let d = max * max; for (const o of bei(x, z)) if (o.art === 'haus') for (let p = o.p, i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], u = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, (x - p[j] - ex * u) ** 2 + (z - p[j + 1] - ez * u) ** 2); } return Math.sqrt(d); }
// Straßen als Linien in Metern und die Straße, auf der man gerade steht
export const STRASSEN = roh.strassen.map(([name, ...L]) => ({ name, linien: L.map(l => l.map(v => v / 10)) }));
export function strasseBei(x, z, max = 16) { let best = null, d = max * max; for (const S of STRASSEN) for (const p of S.linien) for (let i = 2; i < p.length; i += 2) { const ex = p[i] - p[i - 2], ez = p[i + 1] - p[i - 1], u = Math.max(0, Math.min(1, ((x - p[i - 2]) * ex + (z - p[i - 1]) * ez) / (ex * ex + ez * ez || 1))), v = (x - p[i - 2] - ex * u) ** 2 + (z - p[i - 1] - ez * u) ** 2; if (v < d) { d = v; best = S.name; } } return best; }

// ---- Wegweiser: Von jedem Punkt der kürzeste Weg um die Häuser herum. Nur für Anzeige und Computer, nicht Teil des Kampfzustands ----
const M = 3, NX = Math.floor(2 * HALB.x / M), NZ = Math.floor(2 * HALB.z / M), mx = i => (i + .5) * M - HALB.x, mz = j => (j + .5) * M - HALB.z, zelle = (x, z) => Math.max(0, Math.min(NZ - 1, Math.floor((z + HALB.z) / M))) * NX + Math.max(0, Math.min(NX - 1, Math.floor((x + HALB.x) / M))); let begehbar = null;
const NACHBAR = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];
function frei() { if (!begehbar) { begehbar = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) begehbar[j * NX + i] = raus({ x: mx(i), y: 0, z: mz(j) }, .7) ? 0 : 1; } return begehbar; }
// Entfernung (in Fünfteln einer Zelle) von überall zum Ziel
export function wegfeld(x, z) {
  const F = frei(), D = new Int32Array(NX * NZ).fill(1e9), Q = Array.from({ length: 8 }, () => []); let start = zelle(x, z); if (!F[start]) { let best = 1e9; for (let k = 0; k < F.length; k++) if (F[k]) { const d = Math.abs(mx(k % NX) - x) + Math.abs(mz(Math.floor(k / NX)) - z); if (d < best) { best = d; start = k; } } }
  D[start] = 0; Q[0].push(start); for (let d = 0, leer = 0; leer < 8; d++) { const L = Q[d % 8]; if (!L.length) { leer++; continue; } leer = 0; for (const k of L) { if (D[k] !== d) continue; const i = k % NX, j = (k - i) / NX; for (const [a, b, c] of NACHBAR) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const n = v * NX + u; if (!F[n] || a && b && (!F[j * NX + u] || !F[v * NX + i]) || D[n] <= d + c) continue; D[n] = d + c; Q[(d + c) % 8].push(n); } } Q[d % 8] = []; }
  return { D, x, z };
}
// Der Weg als Punkte [x, z, …] ab x, z, dazu die Länge in Metern. Null, wenn es keinen gibt.
export function weg(feld, x, z) {
  const F = frei(), D = feld.D; let k = zelle(x, z); if (D[k] > 1e8) { let best = 1e9, i0 = k % NX, j0 = Math.floor(k / NX), n = -1; for (let b = -3; b < 4; b++) for (let a = -3; a < 4; a++) { const u = i0 + a, v = j0 + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const q = v * NX + u, d = a * a + b * b; if (F[q] && D[q] < 1e8 && d < best) { best = d; n = q; } } if (n < 0) return null; k = n; }
  const p = [x, z], meter = D[k] * M / 5; for (let s = 0; D[k] > 0 && s < 900; s++) { const i = k % NX, j = (k - i) / NX; let n = k; for (const [a, b] of NACHBAR) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const q = v * NX + u; if (D[q] < D[n] && !(a && b && (!F[j * NX + u] || !F[v * NX + i]))) n = q; } if (n === k) break; k = n; p.push(mx(k % NX), mz(Math.floor(k / NX))); } p.push(feld.x, feld.z); return { p, meter };
}
// Der fernste Punkt des Weges, zu dem man geradeaus laufen kann
export function voraus(p, max = 40) { const klar = (x, z) => { const L = Math.hypot(x - p[0], z - p[1]), n = Math.ceil(L / 1.2); for (let i = 1; i <= n; i++) if (raus({ x: p[0] + (x - p[0]) * i / n, y: 0, z: p[1] + (z - p[1]) * i / n }, .45)) return false; return true; }; let q = Math.min(p.length - 2, 2); for (let i = 4; i < p.length; i += 2) { if (Math.hypot(p[i] - p[0], p[i + 1] - p[1]) > max || !klar(p[i], p[i + 1])) break; q = i; } return { x: p[q], z: p[q + 1] }; }
