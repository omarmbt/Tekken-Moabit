// Start: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, IN, FIELD, dirBits } from '../js/sim/fight.js';
import { npcController, LEVELS } from '../js/sim/controllers.js';
import { MOVES, CINES } from '../js/data/moves.js';

const fresh = (gap = .9) => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'kalle', el: 'water' } }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
// script: [[schritt, tasten, dauer], ...]
function run(s, n, script = [], script2 = []) {
  const ev = [];
  const at = (sc, t) => sc.reduce((b, [f, k, d = 3]) => (t >= f && t < f + d ? b | k : b), 0);
  for (let t = 0; t < n; t++) { step(s, at(script, t), at(script2, t)); ev.push(...s.events); }
  return ev;
}
const RIGHT = dirBits(1, 0), LEFT = dirBits(-1, 0), DEEP = dirBits(0, -1);
const hits = ev => ev.filter(e => e.type === 'hit').map(e => e.move);

test('Schlag, Schlag, Schlag ist eine echte Kombo', () => {
  const s = fresh(), ev = run(s, 70, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.PUNCH]]);
  assert.deepEqual(hits(ev), ['jab', 'cross', 'hook']); assert.equal(s.combo[0].hits, 3);
});
test('Schlag, Schlag, Kick', () => assert.deepEqual(hits(run(fresh(), 80, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.KICK]])), ['jab', 'cross', 'high']));
test('Kick, Kick', () => { const s = fresh(1.2); assert.deepEqual(hits(run(s, 90, [[2, IN.KICK], [18, IN.KICK]])), ['kick', 'spin']); assert.equal(s.combo[0].hits, 2); });
test('Aufwärtshaken hebt aus, danach Luftkombo', () => {
  const s = fresh(), ev = run(s, 110, [[0, IN.DUCK, 8], [4, IN.PUNCH], [48, IN.PUNCH], [60, IN.PUNCH]]);
  assert.equal(hits(ev)[0], 'upper'); assert.ok(s.combo[0].hits >= 2, JSON.stringify(hits(ev)));
});
test('Spezial geht nur mit voller Energie', () => { const s = fresh(1.4); assert.deepEqual(hits(run(s, 60, [[2, IN.SPECIAL]])), []); });
test('Kombos laden Energie auf, längere stärker', () => { const s = fresh(); run(s, 70, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.PUNCH]]); assert.equal(s.f[0].energy, 10 + 14 + 18); });
test('Spezial-Szene läuft durch und macht Schaden', () => {
  const s = fresh(1.4); s.f[0].energy = 200; const ev = run(s, 240, [[2, IN.SPECIAL], [60, 255, 60]]);
  assert.equal(hits(ev).length, 6); assert.equal(s.combo[0].dmg, 330); assert.ok(ev.some(e => e.type === 'slam')); assert.equal(s.cine, null); assert.equal(s.f[0].energy, 0);
});
test('Spezial an der Wand, geblockt und als K.o.', () => {
  let s = fresh(1.4); s.f[0].energy = 100; s.f[0].x = FIELD.x - 1.2; s.f[1].x = FIELD.x; run(s, 300, [[2, IN.SPECIAL]]); assert.ok(Math.abs(s.f[1].x) <= FIELD.x);
  s = fresh(1.4); s.f[0].energy = 100; run(s, 80, [[2, IN.SPECIAL]], [[0, IN.BLOCK, 99]]); assert.equal(s.f[1].hp, 1000); assert.equal(s.cine, null);
  s = fresh(1.4); s.f[0].energy = 100; s.f[1].hp = 50; const ev = run(s, 400, [[2, IN.SPECIAL]]); assert.equal(ev.filter(e => e.type === 'hit' && e.ko).length, 1); assert.equal(s.f[1].hp, 1000);
});
test('Alle Angriffe treffen aus der Nähe', () => {
  for (const [k, sc] of Object.entries({ kick: [[2, IN.KICK]], sweep: [[0, IN.DUCK, 9], [4, IN.KICK]], akick: [[0, IN.JUMP | RIGHT, 3], [20, IN.KICK]], apunch: [[0, IN.JUMP, 3], [24, IN.PUNCH]] }))
    assert.equal(hits(run(fresh(k === 'akick' ? 1.8 : .9), 70, sc))[0], k, k);
});
test('Block schützt, tiefer Feger schlägt stehenden Block', () => {
  const hold = [[0, IN.BLOCK, 99]];
  let s = fresh(); run(s, 60, [[2, IN.PUNCH]], hold); assert.equal(s.f[1].hp, 1000);
  s = fresh(); run(s, 40, [[0, IN.DUCK, 9], [4, IN.KICK]], hold); assert.ok(s.f[1].hp < 1000);
  s = fresh(); run(s, 40, [[0, IN.DUCK, 9], [4, IN.KICK]], [[0, IN.BLOCK | IN.DUCK, 99]]); assert.equal(s.f[1].hp, 1000);
});
test('Hoher Schlag geht über Geduckte', () => assert.deepEqual(hits(run(fresh(), 30, [[2, IN.PUNCH]], [[0, IN.DUCK, 99]])), []));
test('K.o. und Auferstehung im Training', () => {
  const s = fresh(); s.f[1].hp = 10; const ev = run(s, 260, [[2, IN.PUNCH]]);
  assert.ok(ev.some(e => e.type === 'hit' && e.ko)); assert.ok(ev.some(e => e.type === 'revive')); assert.equal(s.f[1].hp, 1000);
});
test('Leben füllt sich nach einer Pause auf', () => { const s = fresh(); run(s, 30, [[2, IN.KICK]]); assert.ok(s.f[1].hp < 1000); run(s, 200); assert.equal(s.f[1].hp, 1000); });
test('Zufallseingaben: gleiches Ergebnis, nichts bleibt hängen', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const a = fresh(), b = fresh(); let r = seed * 7919;
    const rnd = () => (r = (r * 48271) % 2147483647);
    let k1 = 0, k2 = 0;
    for (let t = 0; t < 1800; t++) {
      if (t % 5 === 0) { k1 = rnd() % 33 << 10 | rnd() & 1008; k2 = rnd() % 33 << 10 | rnd() & 1008; }
      step(a, k1, k2); step(b, k1, k2);
      for (const f of a.f) {
        assert.ok(Number.isFinite(f.x + f.y) && Math.abs(f.x) <= FIELD.x + .001 && Math.abs(f.z) <= FIELD.z + .001 && (f.y >= 0 || a.cine) && f.y < 4, JSON.stringify(f));
        assert.ok(f.sf < 400 || ['idle', 'crouch', 'block', 'cblock', 'walk', 'run', 'cineA', 'cineD'].includes(f.state), f.state);
        assert.ok(f.state !== 'attack' || MOVES[f.move]); assert.ok(f.energy >= 0);
      }
    }
    assert.deepEqual(a, b);
    run(a, 400); assert.equal(a.f[0].state, 'idle'); assert.equal(a.f[1].state, 'idle');
  }
});

test('Jede Element-Szene läuft sauber durch', () => {
  for (const el of Object.keys(CINES)) {
    const s = fresh(1.4); s.f[0].el = el; s.f[0].energy = 200; const ev = run(s, 260, [[2, IN.SPECIAL]]);
    assert.equal(s.combo[0].dmg, 330, el); assert.equal(s.cine, null); for (const f of s.f) { assert.equal(f.y, 0); assert.ok(Math.abs(f.x) <= FIELD.x && Math.abs(f.z) <= FIELD.z); }
  }
});
test('Laufen in alle Richtungen, Umkreisen und Ausweichen', () => {
  const s = fresh(1.2); run(s, 60, [[0, DEEP, 60]]); assert.ok(s.f[0].z < -1); assert.ok(Math.hypot(s.f[0].fx, s.f[0].fz) > .99);
  const t = fresh(1.1); const ev = run(t, 30, [[6, IN.PUNCH]], [[0, DEEP, 3], [6, DEEP, 3]]); assert.deepEqual(hits(ev), [], 'Ausweichschritt');
});
test('Zurück + Schlag ist der Aufwärtshaken', () => assert.equal(hits(run(fresh(.8), 40, [[2, LEFT | IN.PUNCH]]))[0], 'upper'));
test('Gegner: stärkere Stufen gewinnen gegen schwächere', () => {
  const duel = (a, b, seed) => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'nala', el: 'dark' }, refill: false }), A = npcController(a, seed), B = npcController(b, seed + 50); for (let t = 0; t < 60 * 90; t++) step(s, A.read(s, 0), B.read(s, 1)); return s.f.map(f => f.wins); };
  for (const [hi, lo] of [['medium', 'weak'], ['strong', 'medium'], ['boss', 'strong']]) {
    let w = 0, l = 0; for (let k = 1; k <= 8; k++) { let r = duel(hi, lo, k); w += r[0]; l += r[1]; r = duel(lo, hi, k + 20); w += r[1]; l += r[0]; }
    console.log(hi, w, ':', l, lo); assert.ok(w > l * 1.3, `${hi} ${w}:${l} ${lo}`);
  }
});

test('Doppelsprung geht genau einmal und höher', () => {
  const top = (sc) => { const s = fresh(3); let m = 0, j = 0; for (let t = 0; t < 140; t++) { step(s, sc.some(f => t >= f && t < f + 3) ? IN.JUMP : 0, 0); m = Math.max(m, s.f[0].y); j += s.events.filter(e => e.type === 'jump2').length; } assert.equal(s.f[0].y, 0); return [m, j]; };
  const one = top([2]), two = top([2, 18]), three = top([2, 18, 34]); assert.equal(one[1], 0); assert.equal(two[1], 1); assert.equal(three[1], 1); assert.ok(two[0] > one[0] + .8);
});
test('Block bricht nach mehreren Treffern und erholt sich in Pausen', () => {
  const s = fresh(.8); let n = 0, broke = false, held = 0;
  for (let t = 0; t < 900 && !broke; t++) { step(s, t % 26 < 3 ? IN.PUNCH : 0, IN.BLOCK); for (const e of s.events) { if (e.type === 'block') n++; if (e.type === 'break') { n++; broke = true; } } if (s.f[1].x - s.f[0].x > 1) s.f[0].x = s.f[1].x - .8; }
  assert.ok(broke && n >= 4 && n <= 7, 'gebrochen nach ' + n); assert.equal(s.f[1].hp, 1000);
  s.f[0].x = s.f[1].x - .8; const ev = run(s, 40, [[16, IN.PUNCH]], [[0, IN.BLOCK, 99]]); assert.ok(ev.some(e => e.type === 'hit'), 'im Taumeln verwundbar');
  const r = fresh(.8); run(r, 30, [[2, IN.KICK]], [[0, IN.BLOCK, 99]]); assert.ok(r.f[1].guard < 100); run(r, 200); assert.equal(r.f[1].guard, 100);
});

test('Item: Aura macht stärker und schneller, danach ist alles wieder normal', () => {
  const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'kalle', el: 'water' }, items: true, seed: 5 }); let spawned = 0;
  for (let t = 0; t < 600 && !s.item; t++) { step(s, 0, 0); } assert.ok(s.item); assert.ok(Math.abs(s.item.x) <= FIELD.x && Math.abs(s.item.z) <= FIELD.z);
  s.f[0].x = s.item.x; s.f[0].z = s.item.z; step(s, 0, 0); assert.ok(s.f[0].power > 400); assert.equal(s.item, null);
  Object.assign(s.f[0], { x: -.4, z: 0 }); Object.assign(s.f[1], { x: .4, z: 0 }); run(s, 14, [[2, IN.PUNCH]]); assert.equal(s.combo[0].last, 50);
  const way = p => { const q = fresh(6); q.f[0].power = p; const x = q.f[0].x; run(q, 30, [[0, RIGHT, 30]]); return q.f[0].x - x; }; assert.ok(way(400) > way(0) * 1.2);
  run(s, 520); assert.equal(s.f[0].power, 0);
});
test('Alle Angriffe laufen auch mit Aura sauber', () => { for (const [k, sc] of [['jab', [[2, IN.PUNCH]]], ['kick', [[2, IN.KICK]]], ['upper', [[0, IN.DUCK, 9], [4, IN.PUNCH]]], ['sweep', [[0, IN.DUCK, 9], [4, IN.KICK]]]]) for (let o = 0; o < 4; o++) { const s = fresh(.9); run(s, o); s.f[0].power = 400; assert.equal(hits(run(s, 60, sc))[0], k); } });

test('Drei Stufen: höhere Stufe macht mehr Schaden und verbraucht alle vollen Stufen', () => {
  for (const [energy, dmg, left] of [[100, 180, 0], [170, 180, 70], [230, 330, 30], [300, 520, 0]]) for (const el of Object.keys(CINES)) {
    const s = fresh(1.4); s.f[0].el = el; s.f[0].energy = energy; const ev = run(s, 330, [[2, IN.SPECIAL]]); assert.equal(s.combo[0].dmg, dmg, el + energy); assert.equal(s.f[0].energy, left); assert.equal(s.cine, null); assert.equal(ev.filter(e => e.type === 'slam').length, 1);
  }
});
