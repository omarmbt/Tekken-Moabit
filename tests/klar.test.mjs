// Klare Kämpfe: Anvisieren, Wechseln in der Folge, hohes Fliegen in der offenen Welt, Zielknopf
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, dirBits, mehrere, IN, FLY } from '../js/sim/fight.js';
import { createWelt } from '../js/sim/welt.js';
import { LAGER } from '../js/data/welt.js';
import { cleanLay, TASTEN } from '../js/ui/settings.js';

const vier = () => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' }, p3: { id: 'bobo', el: 'water' }, p4: { id: 'nala', el: 'fire' }, match: true, rules: { arms: 0, need: 1 } }); while (s.phase !== 'fight') step(s, 0, 0, 0, 0); s.f.forEach((f, i) => { [f.x, f.z] = [[0, 0], [.9, 0], [-8, 5], [-.9, 0]][i]; f.vx = f.vz = 0; f.safe = 0; }); return s; };
const lauf = (s, n, key = () => 0) => { const ev = []; for (let t = 0; t < n; t++) { step(s, key(t), 0, 0, 0); ev.push(...s.events); } return ev; };

test('Zielknopf: springt von Gegner zu Gegner, nie auf den Partner, und bleibt dort', () => {
  const s = vier(); s.f[0].tg = 1; assert.ok(mehrere(s, 0)); lauf(s, 2, t => t ? 0 : IN.ZIEL); assert.equal(s.f[0].tg, 3); assert.ok(s.f[0].fest); lauf(s, 20, () => dirBits(1, 0)); assert.equal(s.f[0].tg, 3, 'fest anvisiert'); lauf(s, 2, t => t ? 0 : IN.ZIEL); assert.equal(s.f[0].tg, 1);
  s.f[1].hp = 0; s.f[1].state = 'ko'; lauf(s, 2); assert.equal(s.f[0].fest, false); assert.ok(!mehrere(s, 0));
});
test('Mitten in der Folge umdrehen: Schläge auf den einen, der Kick auf den anderen', () => {
  const s = vier(); s.f[0].tg = 1; s.f[0].fest = true; const ev = lauf(s, 90, t => t < 3 ? IN.PUNCH : t >= 14 && t < 17 ? IN.PUNCH : t >= 30 && t < 40 ? IN.KICK | dirBits(-1, 0) : 0).filter(e => e.type === 'hit' && e.who === 0); assert.deepEqual([...new Set(ev.map(e => e.to))], [1, 3], JSON.stringify(ev.map(e => [e.to, e.move])));
});
test('Gegen mehrere: nach einem Treffer sofort ausweichen', () => {
  const s = vier(); s.f[0].tg = 1; const ev = lauf(s, 40, t => t < 3 ? IN.PUNCH : t >= 9 && t < 12 ? IN.DODGE | dirBits(0, 1) : 0); assert.ok(ev.some(e => e.type === 'hit')); assert.ok(ev.some(e => e.type === 'flip' || e.type === 'dodge') || s.f[0].z > .3, [...new Set(ev.map(e => e.type))].join());
});
test('Offene Welt: viel höher fliegen, ein leichter Treffer holt einen nicht herunter, der dritte schon', () => {
  const s = createWelt({ team: [{ id: 'riko', el: 'fire', weapon: 'faust', xp: 0 }], welt: { stufe: 3 }, ort: { x: LAGER.x, z: LAGER.z } }), f = s.f[0]; let hoch = 0; for (let t = 0; t < 60 * 8; t++) { step(s, t === 1 ? 0 : IN.JUMP, ...s.f.slice(1).map(() => 0)); hoch = Math.max(hoch, f.y); } assert.ok(hoch > 15 && hoch <= FLY.stadt + .5, String(hoch));
  const g = s.f[1]; for (let n = 1; n <= FLY.halt; n++) { Object.assign(f, { state: 'fly', flying: true, y: 6, alt: 6, vy: 0, safe: 0, hp: f.maxHp, taken: 0, lock: 0 }); Object.assign(g, { hp: 200, out: false, wach: true, state: 'idle', y: 6, vy: 0, flying: true, tg: 0, x: f.x + .7, z: f.z, fx: -1, fz: 0 }); g.state = 'attack'; g.move = 'apunch'; g.sf = 0; g.mask = 0; g.connected = false; const h = f.halt; for (let t = 0; t < 30 && f.halt === h && f.state !== 'airhit'; t++) step(s, 0, ...s.f.slice(1).map(() => 0)); if (n < FLY.halt) { assert.equal(f.state, 'hit', 'Treffer ' + n); assert.ok(f.y > 5); } else assert.equal(f.state, 'airhit'); }
});
test('Zielknopf lässt sich wie alle anderen verschieben', () => { assert.ok(TASTEN.includes('ziel')); assert.deepEqual(cleanLay({ p: { ziel: [1, 1, 1] } }).p.ziel, [1, 1, 1]); });
test('Geblockte Ki-Bombe wird zur Seite abgelenkt und trifft niemanden mehr', () => {
  const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' } }); s.f[0].x = -2; s.f[1].x = 2; s.f[0].energy = 50; const ev = []; for (let t = 0; t < 90; t++) { step(s, t === 2 ? IN.KI : 0, IN.BLOCK); ev.push(...s.events); if (s.shots[0]?.ab) assert.ok(Math.abs(s.shots[0].vz) > Math.abs(s.shots[0].vx)); }
  assert.ok(ev.some(e => e.type === 'block' && e.ab)); assert.ok(!ev.some(e => e.type === 'hit')); assert.equal(s.shots.length, 0);
});
test('Doppel-Ki: Bomben zweier Freunde verschmelzen, Gegner verschmelzen nie mit mir', () => {
  const s = vier(); Object.assign(s.f[2], { x: -3, z: .5 }); Object.assign(s.f[0], { x: -3, z: -.2 }); Object.assign(s.f[1], { x: 3, z: 0 }); s.f[3].x = 8; s.f.forEach(f => { f.energy = 60; }); s.f[0].tg = s.f[2].tg = 1; const ev = []; for (let t = 0; t < 120; t++) { const k = t === 2 ? IN.KI : 0; step(s, k, 0, k, 0); ev.push(...s.events); }
  assert.equal(ev.filter(e => e.type === 'fusion').length, 1); const H = ev.filter(e => e.type === 'hit'); assert.equal(H.length, 1); assert.ok(H[0].dmg > 55, String(H[0].dmg));
});
test('Zuspiel: Trifft man den, den der Freund gerade getroffen hat, gibt es mehr Schaden', () => {
  const s = vier(); Object.assign(s.f[2], { x: 1.8, z: 0, fx: -1 }); s.f[3].x = -8; s.f[0].tg = s.f[2].tg = 1; const ev = []; for (let t = 0; t < 40; t++) { step(s, t < 3 ? IN.PUNCH : 0, 0, t >= 6 && t < 9 ? IN.PUNCH : 0, 0); ev.push(...s.events); } assert.ok(ev.some(e => e.type === 'paar')); const H = ev.filter(e => e.type === 'hit'); assert.equal(H.length, 2); assert.ok(H[1].dmg > H[0].dmg);
});
