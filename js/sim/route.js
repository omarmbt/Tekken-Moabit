// Die feste Route des Straßenkampfs durch das echte Moabit. Reine Rechnung ohne Grafik, genauso berechenbar wie fight.js.
// Punkte in Metern auf der echten Karte (sim/karte.js), immer mitten auf der Straße: Arminiusstraße, Jonasstraße, über die Turmstraße, Thusnelda-Allee, Krefelder Straße, Bundesratufer an der Spree.
export const PUNKTE = [[-94, -176.8], [-46, -170], [-37, -160], [-37, -102], [-35.5, -77], [-36.3, -34], [-27.5, -2], [-26, 12], [9.3, 318], [16, 326], [30, 320.2], [52, 308], [84, 296.5]];
export const BREIT = 11.5; // so weit darf man sich von der Mitte der Route entfernen
const TEILE = []; let sum = 0; for (let i = 1; i < PUNKTE.length; i++) { const [ax, az] = PUNKTE[i - 1], ex = PUNKTE[i][0] - ax, ez = PUNKTE[i][1] - az, l = Math.sqrt(ex * ex + ez * ez); TEILE.push({ ax, az, ux: ex / l, uz: ez / l, l, d: sum }); sum += l; }
export const LAENGE = sum;
// Nächster Punkt auf der Route: d = Meter seit dem Anfang, q = Abstand zur Mitte
export function aufRoute(x, z) {
  let best = null; for (const t of TEILE) { const u = Math.max(0, Math.min(t.l, (x - t.ax) * t.ux + (z - t.az) * t.uz)), px = t.ax + t.ux * u, pz = t.az + t.uz * u, q = Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)); if (!best || q < best.q) best = { d: t.d + u, q, x: px, z: pz }; } return best;
}
// Ort nach d Metern, fx/fz = Laufrichtung dort
export function punkt(d) { d = Math.max(0, Math.min(LAENGE, d)); const t = TEILE.find(t => d <= t.d + t.l) || TEILE[TEILE.length - 1], u = d - t.d; return { x: t.ax + t.ux * u, z: t.az + t.uz * u, fx: t.ux, fz: t.uz }; }
// Figur im Umkreis r um x, z halten, je Schritt höchstens max Meter zurück (sonst springt sie sichtbar)
export function halten(f, x, z, r, max = 99) { const dx = f.x - x, dz = f.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d <= r) return false; const k = Math.max(r, d - max); f.x = x + dx / d * k; f.z = z + dz / d * k; return true; }
export const aufDerRoute = f => { const p = aufRoute(f.x, f.z); return halten(f, p.x, p.z, BREIT); };
