// Tageszeit und Wetter der offenen Welt. Folgt nur aus der Zeit im Zustand (q.time, q.uhr, q.wet), deshalb sehen alle Freunde denselben Himmel.
// Eine Stunde im Spiel dauert eine Minute. Bis das erste Tor zu ist, bleibt es Nacht: So fängt die Geschichte an.
export const STUNDE = 3600, ABSCHNITT = STUNDE * 3, NACHT_BIS = 3 /* Stufe der Geschichte */, WETTER = ['klar', 'wolken', 'regen', 'sturm'];
export const FLUG = { wind: .03, kraft: .5 }; // Sturm beim Fliegen: so weit schiebt er je Schritt, so viel mehr Kraft kostet es
const R = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)].map(v => Math.round(v * 1e4) / 1e4)), welle = (t, p) => { const u = t % p / p; return 4 * Math.abs(u - .5) - 1; }; // ohne Sinus im Lauf: Den rechnet nicht jeder Browser auf die letzte Stelle gleich
const weich = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, zufall = (a, b) => { let n = (a * 7919 + b * 104729 + 13) % 2147483647; for (let i = 0; i < 3; i++) n = n * 48271 % 2147483647; return n / 2147483647; };
export const stundeVon = q => q.stufe < NACHT_BIS ? 3 : (q.uhr + q.time / STUNDE) % 24;
// Tageslicht 0 bis 1. Aufgang 5 bis 7, Untergang 19 bis 21 Uhr
export const tagVon = h => weich((h - 5) / 2) * weich((21 - h) / 2);
// Morgen- und Abendrot
export const rotVon = h => Math.max(0, 1 - Math.abs(h - 6.2) / 1.5, 1 - Math.abs(h - 19.8) / 1.5);
const art = (q, k) => { if (q.stufe < NACHT_BIS || k < 1) return 0; const z = zufall(q.wet, k); return z < .4 ? 0 : z < .6 ? 1 : z < .85 ? 2 : 3; };
const STAERKE = [[0, 0, 0], [.6, 0, 0], [.85, 1, 0], [1, 1, 1]]; // Wolken, Regen, Sturm
export function wetterVon(q) {
  const k = Math.floor(q.time / ABSCHNITT), u = weich(q.time % ABSCHNITT / 1200), a = STAERKE[art(q, k - 1)], b = STAERKE[art(q, k)], h = stundeVon(q), v = i => a[i] + (b[i] - a[i]) * u;
  return { art: art(q, k), stunde: h, tag: tagVon(h), rot: rotVon(h), wolken: v(0), regen: v(1), sturm: v(2), wind: R[Math.floor(zufall(q.wet, k + 500) * 16)] };
}
// Einmal je Schritt in der Stadt. Sturm schiebt Fliegende in Böen zur Seite und kostet Flugkraft, am Boden stört er nicht.
export function wetterStep(s, team, raus) {
  const q = s.q; if (q.time % ABSCHNITT === 600 && art(q, Math.floor(q.time / ABSCHNITT)) !== art(q, Math.floor(q.time / ABSCHNITT) - 1)) s.events.push({ type: 'wetter', n: art(q, Math.floor(q.time / ABSCHNITT)) });
  if (!team.some(f => f.flying)) return; const w = wetterVon(q); if (w.sturm < .05) return; const b = w.sturm * FLUG.wind * (.55 + .45 * welle(q.time, 290) * welle(q.time + 90, 830)), x = w.wind[0] * b, z = w.wind[1] * b;
  for (const f of team) if (f.flying && f.y > .5 && f.hp > 0) { f.x += x; f.z += z; f.fly = Math.max(0, f.fly - FLUG.kraft * w.sturm); raus(s, f); }
}
