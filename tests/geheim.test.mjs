import test from 'node:test';
import assert from 'node:assert/strict';
import { GEHEIM, LEUTE, ALLE_GEHEIM, WETTERSATZ, cleanGeheim, anzahl, passtZeit } from '../js/data/geheim.js';
import { raus, kiezBei, wegfeld, weg } from '../js/sim/karte.js';
import { LAGER } from '../js/data/welt.js';
const frei = (p, w) => { assert.equal(raus({ x: p.x, y: 0, z: p.z }), null, `${w} steckt in einer Wand`); assert.ok(weg(FELD, p.x, p.z), `${w} ist nicht erreichbar`); }, FELD = wegfeld(LAGER.x, LAGER.z);

test('Geheime Orte und Leute: alle erreichbar, im richtigen Kiez, zu jedem Ort gibt es einen Hinweis', () => {
  for (const G of GEHEIM) { frei(G, G.name); assert.equal(kiezBei(G.x, G.z), G.kiez, G.name); assert.ok(LEUTE.some(p => p.tipps.includes(G.id) && p.kiez === G.kiez), G.name); assert.ok(!G.y || G.y < 17); }
  for (const p of LEUTE) { frei(p, p.name); assert.equal(kiezBei(p.x, p.z), p.kiez); for (const t of p.tipps) assert.ok(GEHEIM.some(G => G.id === t)); if (p.bitte) { frei(p.bitte, p.bitte.was); assert.equal(kiezBei(p.bitte.x, p.bitte.z), p.kiez); assert.equal(!!p.bitte.dank, p.bitte.art === 'hol'); assert.ok(Math.hypot(p.bitte.x - p.x, p.bitte.z - p.z) < 330); } }
  assert.equal(new Set(GEHEIM.map(G => G.id)).size, GEHEIM.length); for (const L of [...GEHEIM.flatMap(G => [G.tipp, G.text]), ...LEUTE.flatMap(p => [p.danach, p.bitte?.sagt, p.bitte?.da, p.bitte?.dank]), ...Object.values(WETTERSATZ).flat()]) assert.ok(!L || L.length < 150 && !L.includes('—'), L);
});
test('Geheime Orte: Gespeichertes wird begrenzt, zählt richtig, zeigt sich zur passenden Zeit', () => {
  assert.deepEqual(cleanGeheim({ o: 1e12, t: -4, b: { lenz: 9, quatsch: 3, rosa: 2 } }), { o: ALLE_GEHEIM, b: { lenz: 3 }, t: 0 }); assert.deepEqual(cleanGeheim(null), { o: 0, b: {}, t: 0 }); assert.equal(anzahl({ o: 0b1011 }), 3);
  assert.ok(passtZeit('nacht', { tag: 0, regen: 0 }) && !passtZeit('nacht', { tag: 1, regen: 0 }) && passtZeit('regen', { tag: 1, regen: 1 }) && passtZeit(undefined, { tag: 1, regen: 0 }));
});
