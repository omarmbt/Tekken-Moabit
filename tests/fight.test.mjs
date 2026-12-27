// Start: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, IN, STAGE } from '../js/sim/fight.js';
import { MOVES } from '../js/data/moves.js';

const fresh = (gap = .9) => { const s = createState({ p1: 'riko', p2: 'kalle', training: true }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
// script: [[schritt, tasten, dauer], ...]
function run(s, n, script = [], script2 = []) {
  const ev = [];
  const at = (sc, t) => sc.reduce((b, [f, k, d = 3]) => (t >= f && t < f + d ? b | k : b), 0);
  for (let t = 0; t < n; t++) { step(s, at(script, t), at(script2, t)); ev.push(...s.events); }
  return ev;
}
const hits = ev => ev.filter(e => e.type === 'hit').map(e => e.move);

test('Schlag, Schlag, Schlag ist eine echte Kombo', () => {
  const s = fresh(), ev = run(s, 70, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.PUNCH]]);
  assert.deepEqual(hits(ev), ['jab', 'cross', 'hook']); assert.equal(s.combo[0].hits, 3);
});
test('Schlag, Schlag, Kick', () => assert.deepEqual(hits(run(fresh(), 80, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.KICK]])), ['jab', 'cross', 'high']));
test('Kick, Kick', () => { const s = fresh(1.2); assert.deepEqual(hits(run(s, 90, [[2, IN.KICK], [18, IN.KICK]])), ['kick', 'spin']); assert.equal(s.combo[0].hits, 2); });
test('Aufwärtshaken hebt aus, danach Luftkombo', () => {
  const s = fresh(), ev = run(s, 110, [[0, IN.DOWN, 8], [4, IN.PUNCH], [48, IN.PUNCH], [60, IN.PUNCH]]);
  assert.equal(hits(ev)[0], 'upper'); assert.ok(s.combo[0].hits >= 2, JSON.stringify(hits(ev)));
});
test('Spezial geht nur mit voller Energie', () => { const s = fresh(1.4); assert.deepEqual(hits(run(s, 60, [[2, IN.SPECIAL]])), []); });
test('Kombos laden Energie auf, längere stärker', () => { const s = fresh(); run(s, 70, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.PUNCH]]); assert.equal(s.f[0].energy, 10 + 14 + 18); });
test('Spezial-Szene läuft durch und macht Schaden', () => {
  const s = fresh(1.4); s.f[0].energy = 100; const ev = run(s, 240, [[2, IN.SPECIAL], [60, 255, 60]]);
  assert.equal(hits(ev).length, 6); assert.equal(s.combo[0].dmg, 330); assert.ok(ev.some(e => e.type === 'slam')); assert.equal(s.cine, null); assert.equal(s.f[0].energy, 0);
});
test('Spezial an der Wand, geblockt und als K.o.', () => {
  let s = fresh(1.4); s.f[0].energy = 100; s.f[0].x = STAGE - 1.2; s.f[1].x = STAGE; run(s, 300, [[2, IN.SPECIAL]]); assert.ok(Math.abs(s.f[1].x) <= STAGE);
  s = fresh(1.4); s.f[0].energy = 100; run(s, 80, [[2, IN.SPECIAL]], [[0, IN.BLOCK, 99]]); assert.equal(s.f[1].hp, 1000); assert.equal(s.cine, null);
  s = fresh(1.4); s.f[0].energy = 100; s.f[1].hp = 50; const ev = run(s, 400, [[2, IN.SPECIAL]]); assert.equal(ev.filter(e => e.type === 'hit' && e.ko).length, 1); assert.equal(s.f[1].hp, 1000);
});
test('Alle Angriffe treffen aus der Nähe', () => {
  for (const [k, sc] of Object.entries({ kick: [[2, IN.KICK]], sweep: [[0, IN.DOWN, 9], [4, IN.KICK]], akick: [[0, IN.UP | IN.RIGHT, 3], [20, IN.KICK]], apunch: [[0, IN.UP, 3], [24, IN.PUNCH]] }))
    assert.equal(hits(run(fresh(k === 'akick' ? 1.8 : .9), 70, sc))[0], k, k);
});
test('Block schützt, tiefer Feger schlägt stehenden Block', () => {
  const hold = [[0, IN.BLOCK, 99]];
  let s = fresh(); run(s, 60, [[2, IN.PUNCH]], hold); assert.equal(s.f[1].hp, 1000);
  s = fresh(); run(s, 40, [[0, IN.DOWN, 9], [4, IN.KICK]], hold); assert.ok(s.f[1].hp < 1000);
  s = fresh(); run(s, 40, [[0, IN.DOWN, 9], [4, IN.KICK]], [[0, IN.BLOCK | IN.DOWN, 99]]); assert.equal(s.f[1].hp, 1000);
});
test('Hoher Schlag geht über Geduckte', () => assert.deepEqual(hits(run(fresh(), 30, [[2, IN.PUNCH]], [[0, IN.DOWN, 99]])), []));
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
      if (t % 5 === 0) { k1 = rnd() & 255; k2 = rnd() & 255; }
      step(a, k1, k2); step(b, k1, k2);
      for (const f of a.f) {
        assert.ok(Number.isFinite(f.x + f.y) && Math.abs(f.x) <= STAGE + .001 && f.y >= 0 && f.y < 4, JSON.stringify(f));
        assert.ok(f.sf < 400 || ['idle', 'crouch', 'block', 'cblock', 'walkF', 'walkB'].includes(f.state), f.state);
        assert.ok(f.state !== 'attack' || MOVES[f.move]); assert.ok(f.energy >= 0);
      }
    }
    assert.deepEqual(a, b);
    run(a, 400); assert.equal(a.f[0].state, 'idle'); assert.equal(a.f[1].state, 'idle');
  }
});
