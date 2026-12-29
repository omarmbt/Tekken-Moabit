import test from 'node:test';
import assert from 'node:assert/strict';
import { wetterVon, STUNDE, ABSCHNITT, NACHT_BIS, FLUG } from '../js/sim/wetter.js';
import { createWelt, standVon, cleanStand } from '../js/sim/welt.js';
import { step, IN, FLY } from '../js/sim/fight.js';
const team = [{ id: 'riko', el: 'fire', weapon: 'faust', xp: 0, pkt: {} }], lauf = (s, n, t) => { for (let i = 0; i < n; i++) step(s, ...s.f.map((_, k) => k ? 0 : t)); };

test('Wetter: anfangs immer klare Nacht, danach alle Arten, alles zwischen 0 und 1', () => {
  assert.equal(wetterVon({ stufe: 0, time: 9e5, uhr: 12, wet: 7 }).tag, 0); const da = new Set();
  for (let wet = 1; wet < 40; wet++) for (let t = 0; t < ABSCHNITT * 6; t += 997) { const w = wetterVon({ stufe: NACHT_BIS, time: t, uhr: 9, wet }); da.add(w.art); for (const k of ['tag', 'rot', 'wolken', 'regen', 'sturm']) assert.ok(w[k] >= 0 && w[k] <= 1); }
  assert.equal(da.size, 4);
});
test('Wetter: geht weich über, nie ein Sprung', () => { for (let wet = 1; wet < 12; wet++) { let v = null; for (let t = 0; t < ABSCHNITT * 5; t += 60) { const w = wetterVon({ stufe: 5, time: t, uhr: 1, wet }); if (v) for (const k of ['tag', 'rot', 'wolken', 'regen', 'sturm']) assert.ok(Math.abs(w[k] - v[k]) < .09, k); v = w; } } });
test('Fliegen gibt es erst nach dem ersten Tor, der Morgen kommt genau dann', () => {
  const a = createWelt({ team, welt: { stufe: 2 } }), b = createWelt({ team, welt: { stufe: 3 } }); for (const s of [a, b]) lauf(s, 90, IN.JUMP); assert.ok(!a.f[0].flying); assert.ok(b.f[0].flying);
});
// Halten: erst springen, dann steigen
test('Sturm schiebt Fliegende und kostet Kraft, am Boden nicht', () => {
  const da = (wet, t) => wetterVon({ stufe: 4, time: t, uhr: 9, wet }); let wet = 1; while (da(wet, ABSCHNITT * 2 - 10).sturm < .9) wet++;
  const s = createWelt({ team, welt: { stufe: 4 } }), still = createWelt({ team, welt: { stufe: 4 } }); s.q.wet = wet; for (const w of [s, still]) { w.q.time = w === s ? ABSCHNITT * 2 - 1500 : 10; lauf(w, 60, IN.JUMP); } const vor = s.f[0].x + s.f[0].z; lauf(s, 60, IN.JUMP); lauf(still, 60, IN.JUMP); assert.ok(s.f[0].fly < still.f[0].fly - 15); assert.notEqual(vor, s.f[0].x + s.f[0].z);
});
test('Uhrzeit und Wetter kommen mit, wenn ein Freund dazukommt', () => { const s = createWelt({ team, welt: { stufe: 4 }, seed: 77 }); lauf(s, 300, 0); const n = createWelt({ team, welt: { stufe: 4 }, seed: 5, stand: cleanStand(JSON.parse(JSON.stringify(standVon(s, [0]))), 1) }), a = wetterVon(s.q), b = wetterVon(n.q); assert.ok(Math.abs(a.stunde - b.stunde) < .02); assert.equal(s.q.wet, n.q.wet); });
