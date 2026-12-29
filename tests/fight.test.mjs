// Start: node --test tests/*.test.mjs
import { LINES } from '../js/data/sprueche.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, IN, FIELD, FLY, FLIP, TIRE, SURGE, dirBits } from '../js/sim/fight.js';
import { npcController, LEVELS } from '../js/sim/controllers.js';
import { FIGHTERS } from '../js/data/fighters.js';
import { cleanLook } from '../js/data/looks.js';
import * as P from '../js/data/profile.js';
import { MOVES, CINES, warnOf, heavyOf } from '../js/data/moves.js';
import { LESSONS } from '../js/ui/coach.js';
import { Room } from '../js/net/room.js';
import * as K from '../js/data/power.js';

const fresh = (gap = .9) => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'bobo', el: 'fire' } }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
// script: [[schritt, tasten, dauer], ...]
function run(s, n, script = [], script2 = []) {
  const ev = [];
  const at = (sc, t) => sc.reduce((b, [f, k, d = 3]) => (t >= f && t < f + d ? b | k : b), 0);
  for (let t = 0; t < n; t++) { step(s, at(script, t), at(script2, t)); ev.push(...s.events); }
  return ev;
}
const RIGHT = dirBits(1, 0), LEFT = dirBits(-1, 0), DEEP = dirBits(0, -1), LOW = IN.DOWN | DEEP;
const hits = ev => ev.filter(e => e.type === 'hit').map(e => MOVES[e.move]?.base || e.move);

test('Schlag, Schlag, Schlag ist eine echte Kombo', () => {
  const s = fresh(), ev = run(s, 70, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.PUNCH]]);
  assert.deepEqual(hits(ev), ['jab', 'cross', 'hook']); assert.equal(s.combo[0].hits, 3);
});
test('Schlag, Schlag, Kick', () => assert.deepEqual(hits(run(fresh(), 80, [[2, IN.PUNCH], [14, IN.PUNCH], [32, IN.KICK]])), ['jab', 'cross', 'high']));
test('Kick, Kick, Kick', () => { const s = fresh(1.2); assert.deepEqual(hits(run(s, 110, [[2, IN.KICK], [16, IN.KICK], [32, IN.KICK]])), ['kick', 'kick2', 'spin']); });
test('Aufwärtshaken hebt aus, danach Luftkombo', () => {
  const s = fresh(), ev = run(s, 110, [[0, LOW, 8], [4, IN.PUNCH], [48, IN.PUNCH], [60, IN.PUNCH]]);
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
  s = fresh(1.4); s.f[0].energy = 100; run(s, 80, [[2, IN.SPECIAL]], [[0, IN.BLOCK, 99]]); assert.ok(s.f[1].hp < 950 && s.f[1].hp > 850); assert.ok(s.f[0].energy >= 50 && s.f[0].energy < 60); assert.equal(s.cine, null); // halb geblockt, halbe Energie zurück
  s = fresh(1.4); s.f[0].energy = 100; s.f[1].hp = 5; run(s, 80, [[2, IN.SPECIAL]], [[0, IN.BLOCK, 99]]); assert.ok(s.f[1].hp >= 1 && s.f[1].hp < 50, 'besiegt nie');
  s = fresh(1.4); s.f[0].energy = 100; s.f[1].hp = 50; const ev = run(s, 400, [[2, IN.SPECIAL]]); assert.equal(ev.filter(e => e.type === 'hit' && e.ko).length, 1); assert.equal(s.f[1].hp, 1000);
});
test('Alle Angriffe treffen aus der Nähe', () => {
  for (const [k, sc] of Object.entries({ kick: [[2, IN.KICK]], sweep: [[0, LOW, 9], [4, IN.KICK]], akick: [[0, IN.JUMP | RIGHT, 3], [20, IN.KICK]], apunch: [[0, IN.JUMP, 3], [24, IN.PUNCH]] }))
    assert.equal(hits(run(fresh(k === 'akick' ? 1.8 : .9), 70, sc))[0], k, k);
});
test('Block schützt vor allem außer dem Griff, auch vor dem Feger', () => {
  const hold = [[0, IN.BLOCK, 99]];
  let s = fresh(); run(s, 60, [[2, IN.PUNCH]], hold); assert.equal(s.f[1].hp, 1000);
  for (const k of [IN.KICK | LOW, IN.KICK | IN.UP | DEEP, IN.KICK | LEFT, IN.PUNCH | LOW]) { s = fresh(); const ev = run(s, 60, [[2, k]], hold); assert.equal(s.f[1].hp, 1000); assert.ok(ev.some(e => e.type === 'block')); }
});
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
      if (t % 5 === 0) { k1 = rnd() % 33 << 11 | rnd() & 2032; k2 = rnd() % 33 << 11 | rnd() & 2032; }
      step(a, k1, k2); step(b, k1, k2);
      for (const f of a.f) {
        assert.ok(Number.isFinite(f.x + f.y) && Math.abs(f.x) <= FIELD.x + .001 && Math.abs(f.z) <= FIELD.z + .001 && (f.y >= 0 || a.cine) && f.y < 6, JSON.stringify(f));
        assert.ok(f.sf < 400 || ['idle', 'block', 'walk', 'run', 'cineA', 'cineD', 'fly'].includes(f.state), f.state);
        assert.ok(f.state !== 'attack' || MOVES[f.move]); assert.ok(f.energy >= 0);
      }
    }
    assert.deepEqual(a, b);
    run(a, 800); assert.equal(a.f[0].state, 'idle'); assert.equal(a.f[1].state, 'idle');
  }
});

const near = (a, b, t) => assert.ok(Math.abs(a - b) <= 4, `${t}: ${a} statt ${b}`); // Erde steckt weniger ein, gerundet wird je Treffer
test('Jede Element-Szene läuft sauber durch', () => {
  for (const el of Object.keys(CINES)) {
    const s = fresh(1.4); s.f[0].el = s.f[1].el = el; s.f[0].energy = 200; const ev = run(s, 260, [[2, IN.SPECIAL]]);
    near(s.combo[0].dmg, 330 * zaeh(s.f[1]), el); assert.equal(s.cine, null); for (const f of s.f) { assert.equal(f.y, 0); assert.ok(Math.abs(f.x) <= FIELD.x && Math.abs(f.z) <= FIELD.z); }
  }
});
test('Laufen in alle Richtungen, Umkreisen und Ausweichen', () => {
  const s = fresh(1.2); run(s, 60, [[0, DEEP, 60]]); assert.ok(s.f[0].z < -1); assert.ok(Math.hypot(s.f[0].fx, s.f[0].fz) > .99);
  const t = fresh(1.1); const ev = run(t, 30, [[8, IN.PUNCH]], [[0, DEEP, 3], [6, DEEP, 3]]); assert.deepEqual(hits(ev), [], 'Ausweichschritt');
});
test('Zurück + Schlag ist die Rückfaust', () => assert.equal(hits(run(fresh(.8), 40, [[2, LEFT | IN.PUNCH]]))[0], 'bpunch'));
test('Gegner: stärkere Stufen gewinnen gegen schwächere', () => {
  const duel = (a, b, seed) => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'nala', el: 'dark' }, refill: false }), A = npcController(a, seed), B = npcController(b, seed + 50); for (let t = 0; t < 60 * 90; t++) step(s, A.read(s, 0), B.read(s, 1)); return s.f.map(f => f.wins); };
  for (const [hi, lo] of [['medium', 'weak'], ['strong', 'medium'], ['boss', 'strong']]) {
    let w = 0, l = 0; for (let k = 1; k <= 24; k++) { let r = duel(hi, lo, k); w += r[0]; l += r[1]; r = duel(lo, hi, k + 200); w += r[1]; l += r[0]; }
    console.log(hi, w, ':', l, lo); assert.ok(w > l * 1.3, `${hi} ${w}:${l} ${lo}`);
  }
});

test('Doppelsprung geht genau einmal und höher', () => {
  const top = (sc) => { const s = fresh(3); let m = 0, j = 0; for (let t = 0; t < 140; t++) { step(s, sc.some(f => t >= f && t < f + 3) ? IN.JUMP : 0, 0); m = Math.max(m, s.f[0].y); j += s.events.filter(e => e.type === 'jump2').length; } assert.equal(s.f[0].y, 0); return [m, j]; };
  const one = top([2]), two = top([2, 18]), three = top([2, 18, 34]); assert.equal(one[1], 0); assert.equal(two[1], 1); assert.equal(three[1], 1); assert.ok(two[0] > one[0] + .8);
});
test('Block bricht nach mehreren Treffern und erholt sich in Pausen', () => {
  const s = fresh(.8); let n = 0, broke = false, held = 0;
  for (let t = 0; t < 900 && !broke; t++) { step(s, t > 12 && t % 26 < 3 ? IN.PUNCH : 0, IN.BLOCK); for (const e of s.events) { if (e.type === 'block') n++; if (e.type === 'break') { n++; broke = true; } } if (s.f[1].x - s.f[0].x > 1) s.f[0].x = s.f[1].x - .8; }
  assert.ok(broke && n >= 4 && n <= 7, 'gebrochen nach ' + n); assert.equal(s.f[1].hp, 1000);
  s.f[0].x = s.f[1].x - .8; const ev = run(s, 40, [[16, IN.PUNCH]], [[0, IN.BLOCK, 99]]); assert.ok(ev.some(e => e.type === 'hit'), 'im Taumeln verwundbar');
  const r = fresh(.8); run(r, 30, [[2, IN.KICK]], [[0, IN.BLOCK, 99]]); assert.ok(r.f[1].guard < 100); run(r, 200); assert.equal(r.f[1].guard, 100);
});

test('Item: Aura macht stärker und schneller, danach ist alles wieder normal', () => {
  const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'bobo', el: 'fire' }, items: true, seed: 5 }); let spawned = 0;
  for (let t = 0; t < 600 && !s.item; t++) { step(s, 0, 0); } assert.ok(s.item); assert.ok(Math.abs(s.item.x) <= FIELD.x && Math.abs(s.item.z) <= FIELD.z);
  s.f[0].x = s.item.x; s.f[0].z = s.item.z; step(s, 0, 0); assert.ok(s.f[0].power > 400); assert.equal(s.item, null);
  Object.assign(s.f[0], { x: -.4, z: 0 }); Object.assign(s.f[1], { x: .4, z: 0 }); run(s, 14, [[2, IN.PUNCH]]); assert.equal(s.combo[0].last, 30);
  const way = p => { const q = fresh(6); q.f[0].power = p; const x = q.f[0].x; run(q, 30, [[0, RIGHT, 30]]); return q.f[0].x - x; }; assert.ok(way(400) > way(0) * 1.2);
  run(s, 520); assert.equal(s.f[0].power, 0);
});
test('Alle Angriffe laufen auch mit Aura sauber', () => { for (const [k, sc] of [['jab', [[2, IN.PUNCH]]], ['kick', [[2, IN.KICK]]], ['upper', [[0, LOW, 9], [4, IN.PUNCH]]], ['sweep', [[0, LOW, 9], [4, IN.KICK]]]]) for (let o = 0; o < 4; o++) { const s = fresh(.9); run(s, o); s.f[0].power = 400; assert.equal(hits(run(s, 60, sc))[0], k); } });

test('Drei Stufen: höhere Stufe macht mehr Schaden und verbraucht alle vollen Stufen', () => {
  for (const [energy, dmg, left] of [[100, 180, 0], [170, 180, 70], [230, 330, 30], [300, 520, 0]]) for (const el of Object.keys(CINES)) {
    const s = fresh(1.4); s.f[0].el = s.f[1].el = el; s.f[0].energy = energy; const ev = run(s, 330, [[2, IN.SPECIAL]]); near(s.combo[0].dmg, dmg * zaeh(s.f[1]), el + energy); assert.ok(s.f[0].energy >= left && s.f[0].energy <= left + (el === 'dark' ? ROLLE.dark.take : 0), el); assert.equal(s.cine, null); assert.equal(ev.filter(e => e.type === 'slam').length, 1);
  }
});

const armed = (w, gap = 1.1) => { const s = createState({ p1: { id: 'riko', el: 'fire', weapon: w }, p2: { id: 'nala', el: 'fire', weapon: 'box' } }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
test('Jede Waffe: Dreier-Kombo ist durchgehend, alle Schläge treffen', () => {
  for (const w of ['schwert', 'hammer', 'stab', 'bogen', 'box']) {
    const s = armed(w, .95), seen = []; let last = null;
    for (let t = 0; t < 150; t++) { const f = s.f[0]; const go = t === 2 || (f.state === 'attack' && f.connected && last !== f.move); if (go) last = f.move; step(s, go && !(f.prev & IN.PUNCH) ? IN.PUNCH : 0, 0); if (go && f.prev === 0) last = null; seen.push(...s.events.filter(e => e.type === 'hit')); }
    assert.deepEqual(seen.map(e => MOVES[e.move].base), ['jab', 'cross', 'hook'], w); assert.equal(seen.at(-1).combo, 3, w);
    for (const [sc, id] of [[[[0, LOW, 9], [4, IN.PUNCH]], 'upper'], [[[0, IN.JUMP, 3], [22, IN.PUNCH]], 'apunch']]) assert.equal(hits(run(armed(w, .9), 70, sc))[0], id, w + id);
  }
});
test('Ki-Bomben: kosten etwas Energie, mehrere hintereinander, ohne Energie keine', () => {
  const s = armed('schwert', 4); s.f[0].energy = 40; const ev = run(s, 160, [0, 1, 2, 3, 4].map(k => [2 + k * 14, IN.KI]));
  assert.equal(ev.filter(e => e.type === 'fire').length, 3); assert.equal(s.f[0].energy, 4); assert.equal(hits(ev).length, 3); assert.ok(s.f[1].hp === 1000 || ev.filter(e => e.type === 'hit').reduce((a, e) => a + e.dmg, 0) > 60); assert.equal(s.shots.length, 0);
});
test('Ki-Bomben: Block hält, seitlich ausweichen klappt, zwei Geschosse löschen sich aus', () => {
  let s = armed('box', 4); s.f[0].energy = 99; let ev = run(s, 60, [[2, IN.KI]], [[0, IN.BLOCK, 60]]); assert.equal(s.f[1].hp, 1000); assert.ok(ev.some(e => e.type === 'block'));
  s = armed('box', 3); s.f[0].energy = 99; ev = run(s, 60, [[2, IN.KI]], [[9, DEEP, 3], [15, DEEP, 3]]); assert.deepEqual(hits(ev), []);
  s = armed('box', 4); s.f[0].energy = s.f[1].energy = 99; ev = run(s, 60, [[2, IN.KI]], [[2, IN.KI]]); assert.ok(ev.some(e => e.type === 'clash')); assert.deepEqual(hits(ev), []);
});
test('Bogen schießt auf Abstand Pfeile und schlägt aus der Nähe zu', () => { assert.deepEqual(hits(run(armed('bogen', 4), 60, [[2, IN.PUNCH]])), ['arrow']); assert.deepEqual(hits(run(armed('bogen', .9), 30, [[2, IN.PUNCH]])), ['jab']); });
test('Fliegen: Sprung halten hebt ab, loslassen schwebt, Flugkraft geht aus, am Boden lädt sie nach', () => {
  const s = armed('box', 4); run(s, 60, [[0, IN.JUMP, 60]]); assert.equal(s.f[0].state, 'fly'); const y = s.f[0].y; assert.ok(y > .9); run(s, 60); assert.ok(Math.abs(s.f[0].y - y) < .5); assert.equal(s.f[0].state, 'fly');
  run(s, 60, [[0, DEEP, 60]]); assert.ok(s.f[0].z < -1.5); run(s, 900); assert.equal(s.f[0].y, 0); assert.equal(s.f[0].state, 'idle'); assert.equal(s.f[0].fly, FLY.max);
  const t = armed('box', 4); t.f[0].energy = 99; const ev = run(t, 110, [[0, IN.JUMP, 40], [50, IN.KI]]); assert.deepEqual(hits(ev), ['ki']); assert.equal(t.f[0].state, 'fly');
  run(t, 90, [[0, IN.JUMP | IN.SINK, 90]]); assert.equal(t.f[0].y, 0);
});
const airborne = (gap = 3) => { const s = armed('box', gap); run(s, 60, [[0, IN.JUMP, 30]]); assert.equal(s.f[0].state, 'fly'); return s; };
test('Fliegen: frei in alle Richtungen, die Höhe bleibt, egal was der Gegner macht', () => {
  let s = airborne(); run(s, 45, [[0, IN.JUMP | IN.RISE, 45]]); const high = s.f[0].y; assert.ok(high > 2.6, 'steigt ' + high); run(s, 60); assert.ok(Math.abs(s.f[0].y - high) < .35, 'bleibt oben'); assert.ok(s.f[0].y <= FLY.top + .3);
  run(s, 30, [[0, IN.JUMP | IN.SINK, 30]]); assert.ok(s.f[0].y < high - 1, 'sinkt');
  s = airborne(); const d = s.f[1], y0 = s.f[0].y; for (let t = 0; t < 120; t++) { Object.assign(d, { state: 'fly', flying: true, y: 3, vy: 0, fly: 400 }); step(s, 0, 0); } assert.ok(Math.abs(s.f[0].y - y0) < .3, 'folgt dem Gegner nicht ' + s.f[0].y);
  s = airborne(); run(s, 60, [[0, 0], [1, IN.JUMP, 40]]); assert.ok(s.f[0].y > 2.4, 'Sprung halten steigt ' + s.f[0].y);
  for (const [k, p, m] of [[LEFT, 'x', -1], [RIGHT, 'x', 1], [DEEP, 'z', -1], [dirBits(0, 1), 'z', 1]]) { s = airborne(6); const v = s.f[0][p], h = s.f[0].y; run(s, 40, [[0, k, 40]]); assert.ok((s.f[0][p] - v) * m > 1.5, p + m); assert.ok(Math.abs(s.f[0].y - h) < .3); }
});
test('Fliegen: kurz antippen landet, Ausweichen bleibt Ausweichen', () => {
  let s = airborne(); run(s, 60, [[0, 0], [5, IN.JUMP, 4]]); assert.equal(s.f[0].y, 0); assert.equal(s.f[0].state, 'idle');
  s = airborne(); run(s, 60, [[0, 0], [5, IN.JUMP | IN.RISE, 4]]); assert.equal(s.f[0].state, 'fly', 'Ziehen landet nicht');
  s = airborne(); const y = s.f[0].y, ev = run(s, 10, [[0, 0], [2, IN.DODGE]]); assert.ok(ev.some(e => e.type === 'flip')); assert.equal(s.f[0].state, 'flip'); run(s, 30); assert.equal(s.f[0].state, 'fly'); assert.ok(Math.abs(s.f[0].y - y) < .4);
});

test('Level: Werte wirken und bleiben im Rahmen', () => {
  const mk = stats => createState({ p1: { id: 'p1', el: 'fire', stats }, p2: { id: 'riko', el: 'fire' } }); const a = mk({ kraft: 10, leben: 10, tempo: 10, energie: 10 }); assert.equal(a.f[0].hp, 1300); a.f[0].x = -.45; a.f[1].x = .45; run(a, 20, [[2, IN.PUNCH]]); assert.equal(a.combo[0].last, 30); assert.ok(a.f[0].energy > 50 + 10 && a.f[0].energy < 50 + 100);
});
test('Profil: Sicherungslink hin und zurück, Unsinn wird abgewiesen', () => {
  FIGHTERS.p1 = { name: 'ÖZI 7', look: cleanLook({ sex: 'f', style: 'lang' }), level: 4, xp: 30, stats: { kraft: 2, leben: 1, tempo: 0, ausdauer: 0, energie: 0 }, wins: 3, weg: cleanWeg({ tech: ['griff'], ueb: { dodge: 4 }, ziel: 'auge' }), kar: cleanKar({ s: 3, k: 7, kombo: 9, w: { hammer: 12 } }) }; const code = P.toCode(), back = P.fromCode('https://x.de/#profil=' + code); assert.deepEqual(back[0], FIGHTERS.p1); assert.equal(back.length, 1);
  assert.equal(P.fromCode('quatschquatschquatschquatsch'), null); assert.equal(P.fromCode(''), null);
  const cheat = P.fromCode(btoa(JSON.stringify([{ name: '<b>x</b>', level: 999, stats: { kraft: 99, leben: 99 }, look: { skin: 'red;}', outfit: 'nix' } }])).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_')); assert.equal(cheat[0].stats.kraft, P.STAT_MAX); assert.ok(cheat[0].level <= P.LEVEL_MAX && !cheat[0].name.includes('<') && cheat[0].look.outfit === 'kampfanzug');
  assert.equal(P.gainXp(FIGHTERS.p1, 1000), 6);
});
test('Keine Endlos-Kombos: wer blockt, kommt nach höchstens 8 Treffern frei', () => {
  for (const w of ['schwert', 'hammer', 'stab', 'bogen', 'box']) for (const key of [IN.PUNCH, IN.KICK, IN.KI]) {
    const s = armed(w, .9); let best = 0; s.f[0].energy = 300; s.f[1].hp = s.f[1].maxHp = 1e6;
    for (let t = 0; t < 1200; t++) { const f = s.f[0]; step(s, (Math.hypot(s.f[1].x - f.x, s.f[1].z - f.z) > 1 ? dirBits(s.f[1].x - f.x, s.f[1].z - f.z) : 0) | (['idle', 'walk', 'run', 'shoot'].includes(f.state) && t % 2 ? key : 0), t > 20 ? IN.BLOCK : 0); best = Math.max(best, s.combo[0].hits); }
    assert.ok(best <= 10, `${w} ${key}: ${best}`);
  }
});
test('Hammer: ein leichter Treffer unterbricht den großen Schlag nicht', () => {
  const s = armed('hammer', .95); s.f[0].state = 'attack'; s.f[0].move = 'hammer_hook'; s.f[0].armor = 1; const ev = run(s, 40, [], [[1, IN.PUNCH]]); assert.ok(ev.some(e => e.type === 'hit' && e.who === 1 && e.armor)); assert.ok(ev.some(e => e.type === 'hit' && e.who === 0));
});
const fight = (o = {}) => { const s = createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert' }, p2: { id: 'amal', el: 'water', weapon: 'stab' }, match: true, ...o }); return s; };
test('Runden: Ansage, K.o., nächste Runde, Sieg nach zwei Runden', () => {
  const s = fight(), all = []; const go = n => { for (let t = 0; t < n; t++) { step(s, 0, 0); all.push(...s.events); } };
  go(60); assert.equal(s.phase, 'intro'); step(s, IN.PUNCH, 0); assert.equal(s.f[0].state, 'idle', 'vor dem Start keine Angriffe'); go(80); assert.equal(s.phase, 'fight');
  for (let r = 0; r < 2; r++) { s.f[1].hp = 5; s.f[0].x = -.5; s.f[1].x = .5; s.f[0].z = s.f[1].z = 0; for (let t = 0; t < 40; t++) { step(s, t === 2 ? IN.PUNCH : 0, 0); all.push(...s.events); } assert.equal(s.phase, 'over'); go(330); }
  assert.deepEqual(s.f.map(f => f.wins), [2, 0]); assert.equal(s.phase, 'done'); assert.equal(all.filter(e => e.type === 'match').length, 1); assert.equal(all.filter(e => e.type === 'round').length, 2); assert.ok(s.st[0].dmg > 0);
});
test('Zeit abgelaufen: mehr Leben gewinnt, Gleichstand zählt für keinen', () => {
  for (const [hp, w] of [[900, 0], [1000, -1]]) { const s = fight(); while (s.phase !== 'fight') step(s, 0, 0); s.f[1].hp = hp; s.clock = 5; let e = null; for (let t = 0; t < 20; t++) { step(s, 0, 0); e ||= s.events.find(x => x.type === 'time'); } assert.equal(e.who, w); }
});
test('Perfekter Block: Angreifer taumelt, früher Block ist normal, Geschosse fliegen zurück', () => {
  let s = fresh(.8), ev = run(s, 30, [[2, IN.PUNCH]], [[3, IN.BLOCK, 12]]); assert.ok(ev.some(e => e.type === 'parry')); assert.equal(s.f[0].state, 'kontD'); assert.equal(s.f[1].hp, 1000);
  s = fresh(.8); ev = run(s, 30, [[20, IN.PUNCH]], [[2, IN.BLOCK, 60]]); assert.ok(ev.some(e => e.type === 'block') && !ev.some(e => e.type === 'parry'));
  s = armed('box', 4); s.f[0].energy = 99; let hit = null; for (let t = 0; t < 110; t++) { const near = s.shots.some(p => p.who === 0 && s.f[1].x - p.x < 1.1); step(s, t < 3 ? IN.KI : 0, near ? IN.BLOCK : 0); hit ||= s.events.find(e => e.type === 'hit'); } assert.equal(hit?.who, 1);
});
test('Griff: knackt den Block, lässt sich abwehren', () => {
  let s = fresh(.8), ev = run(s, 90, [[0, IN.BLOCK, 6], [4, IN.PUNCH]], [[0, IN.BLOCK, 90]]); assert.deepEqual(hits(ev), ['throw']); assert.ok(s.f[1].hp < 900);
  s = fresh(.8); ev = run(s, 90, [[0, IN.BLOCK, 6], [4, IN.PUNCH]], [[0, IN.BLOCK, 12], [28, IN.PUNCH]]); assert.ok(ev.some(e => e.type === 'tech')); assert.equal(s.f[1].hp, 1000); assert.equal(s.f[0].state, 'idle');
});
test('Wut: einmal unter 20 Prozent', () => { const s = armed('box'); s.refill = false; s.f[1].hp = 230; const ev = run(s, 200, [[2, IN.PUNCH], [70, IN.PUNCH]]); assert.equal(ev.filter(e => e.type === 'rage').length, 1); assert.ok(s.f[1].energy >= 100); });
test('Strahlenduell: wer schneller tippt, gewinnt', () => {
  for (const w of [0, 1]) { const s = fresh(1.4); s.f[0].energy = s.f[1].energy = 100; let seen = false, cine = -1; for (let t = 0; t < 500; t++) { const k = i => t < 3 ? IN.SPECIAL : s.duel && t % (i === w ? 6 : 12) < 2 ? IN.PUNCH : 0; step(s, k(0), k(1)); seen ||= !!s.duel; if (s.cine) cine = s.cine.who; } assert.ok(seen); assert.equal(cine, w); assert.equal(s.f[w].hp, 1000); assert.equal(s.f[1 - w].state, 'idle'); }
});
test('Match unter Zufallseingaben endet immer und bleibt gleich', () => {
  let r = 77; const rnd = () => (r = r * 48271 % 2147483647); for (let k = 1; k <= 6; k++) { const a = fight({ items: true, seed: k }), b = fight({ items: true, seed: k }); let x = 0, y = 0; for (let t = 0; t < 26000 && a.phase !== 'done'; t++) { if (t % 6 === 0) { x = rnd() % 33 << 11 | rnd() & 2032; y = rnd() % 33 << 11 | rnd() & 2032; } step(a, x, y); step(b, x, y); } assert.equal(a.phase, 'done'); assert.equal(JSON.stringify(a), JSON.stringify(b)); }
});
test('Gegner greift auch Fliegende an und schlägt nicht unter ihnen in die Luft', () => {
  const rate = {};
  for (const L of ['weak', 'medium', 'strong', 'boss']) for (const weapon of ['schwert', 'hammer', 'stab', 'bogen', 'box']) {
    let hit = 0, air = 0, flew = 0;
    for (let k = 1; k <= 3; k++) {
      const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'water', weapon }, refill: false }), B = npcController(L, k * 5); let drift = 0;
      for (let t = 0; t < 60 * 30; t++) {
        const p = s.f[0]; p.hp = p.maxHp; p.fly = 400; if (t % 90 === 0) drift = [LEFT, RIGHT, DEEP, 0][(t / 90 + k) % 4];
        step(s, (p.state === 'fly' ? (p.y < 2.4 ? IN.JUMP : 0) : p.state === 'jump' || (p.y <= 0 && p.state === 'idle') ? IN.JUMP : 0) | drift, B.read(s, 1));
        const f = s.f[1]; if (f.state === 'fly') flew = 1; if (f.state === 'attack' && f.sf === 1 && p.y - f.y > 1.5) air++; hit += s.events.filter(e => e.type === 'hit' && e.who === 1).length;
      }
    }
    assert.ok(hit >= 3, `${L} ${weapon}: nur ${hit} Treffer`); assert.ok(flew, `${L} ${weapon} fliegt nie`); assert.ok(air <= 3, `${L} ${weapon}: ${air} Schläge in die Luft`); rate[L] = (rate[L] || 0) + hit;
  }
  console.log('Treffer gegen Fliegende', JSON.stringify(rate)); assert.ok(rate.weak < rate.medium && rate.medium < rate.boss);
});

import { Vertretung, Heimkehr, HOLEN, packen, auspacken } from '../js/net/rueckkehr.js';
import { Session } from '../js/net/rollback.js';
import { createBracket, nextMatch, report } from '../js/net/bracket.js';
test('Online: zwei Geräte mit Verzögerung und Paketverlust rechnen exakt denselben Kampf', () => {
  let r = 9; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
  for (const [lag, loss] of [[2, 0], [5, .1], [9, .3], [14, .2]]) {
    const mk = () => createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert' }, p2: { id: 'amal', el: 'bolt', weapon: 'bogen' }, match: true, items: true, seed: 42 }), S = [new Session(mk(), 0), new Session(mk(), 1)], W = new Session(mk(), -1), net = [], ev = [[], []]; let fed = 0, waited = 0;
    const ai = [npcController('strong', 3), npcController('boss', 8)];
    for (let t = 0; t < 5200; t++) {
      for (let i = 0; i < 2; i++) { if (rnd() < .03) continue; const o = S[i].tick(() => ai[i].read(S[i].s, i)); if (o === null) waited++; else ev[i].push(...o); if (rnd() >= loss) net.push([t + lag + Math.floor(rnd() * 3), 1 - i, JSON.stringify(S[i].packet())]); }
      for (let k = net.length - 1; k >= 0; k--) if (net[k][0] <= t) { const [, to, m] = net.splice(k, 1)[0]; S[to].onPacket(1 - to, JSON.parse(m)); }
      const n = Math.min(S[0].confirmed(0), S[0].confirmed(1)); if (n > fed + 6) { W.receive(0, fed, S[0].inputs[0].slice(fed, n)); W.receive(1, fed, S[0].inputs[1].slice(fed, n)); fed = n; } while (W.tick() !== null);
    }
    const n = Math.min(...S.flatMap(s => [s.confirmed(0), s.confirmed(1)])), ref = mk(); assert.ok(n > 2500, `lag ${lag}: nur ${n}`); assert.deepEqual(S[0].inputs[0].slice(0, n), S[1].inputs[0].slice(0, n)); assert.deepEqual(S[0].inputs[1].slice(0, n), S[1].inputs[1].slice(0, n));
    for (let f = 0; f < W.cur; f++) step(ref, S[0].inputs[0][f], S[0].inputs[1][f]); assert.equal(W.sum(), W.sum(ref));
    for (const s of S) { s.tick(() => 0); const f = Math.min(n, s.cur) - 1; if (s.saved.has(f) && s.dirty === Infinity) { const x = mk(); for (let k = 0; k < f; k++) step(x, S[0].inputs[0][k], S[0].inputs[1][k]); assert.equal(s.sum(s.saved.get(f)), s.sum(x), 'lag ' + lag); } }
  }
});
test('Turnierbaum: jede Größe von 2 bis 8 hat am Ende genau einen Sieger', () => {
  for (let n = 2; n <= 8; n++) { const b = createBracket(Array.from({ length: n }, (_, i) => i)); let k = 0; for (let m; (m = nextMatch(b)) && k < 20; k++) { assert.ok(Number.isInteger(m.a) && Number.isInteger(m.b)); report(b, k % 2 ? m.a : m.b); } assert.equal(k, n - 1); assert.ok(b.champion !== null); }
});
test('Tagesaufgaben und Freischalten', () => {
  P.load; P.wallet.coins = 0; const t = P.daily('2027-01-05'); assert.equal(t.length, 3); assert.equal(new Set(t.map(x => x.id)).size, 3); const m = { won: true, mode: 'arcade', level: 'boss', st: { parry: 9, grab: 9, special: 9, ki: 20, dmg: 9999, best: 8 } }; P.progress(m, '2027-01-05'); P.progress(m, '2027-01-05'); P.progress(m, '2027-01-05'); assert.equal(P.wallet.coins, 180); P.progress(m, '2027-01-05'); assert.equal(P.wallet.coins, 180);
  assert.equal(P.buy('outfit:champion'), false); assert.equal(P.buy('hat:maske'), true); assert.equal(P.wallet.coins, 90); assert.equal(P.buy('hat:maske'), false); assert.equal(P.buy('hat:krone'), false);
});
import { poseFor } from '../js/render/poses.js';
test('Jeder Angriff hat eine Haltung', () => { for (const id in MOVES) for (const t of [0, 5, 20, 90]) { const a = poseFor({ state: 'attack', move: id, weapon: 'box', sf: t, energy: 0, power: 0, vy: 0, y: 0, jumps: 0 }, t, 0, 0, { f: 0, l: 0, el: 'fire', level: 1, pose: 'jubel' }); assert.ok(a && [...a].every(Number.isFinite), id); } });

import { BEATS, effect, ELEMENTS } from '../js/data/elements.js';
import { STAM, cleanRules } from '../js/sim/fight.js';
test('Elemente: jedes ist stark gegen zwei und schwach gegen zwei, nie beides', () => {
  const E = Object.keys(ELEMENTS); assert.deepEqual(Object.keys(BEATS).sort(), [...E].sort());
  for (const a of E) { assert.equal(E.filter(d => effect(a, d) === 1).length, 2); assert.equal(E.filter(d => effect(a, d) === -1).length, 2); for (const d of E) assert.equal(effect(a, d) + effect(d, a), 0); }
  const hit = (a, d) => { const s = createState({ p1: { id: 'riko', el: a }, p2: { id: 'bobo', el: d }, refill: false }); s.f[0].x = -.45; s.f[1].x = .45; s.f[0].energy = 200; step(s, IN.SPECIAL, 0); let e = 0; for (let t = 0; t < 300; t++) { step(s, 0, 0); for (const q of s.events) if (q.eff) e = q.eff; } return [1000 - s.f[1].hp, e]; };
  const [strong, e1] = hit('water', 'fire'), [weak, e2] = hit('fire', 'water'), [normal, e0] = hit('fire', 'fire'); assert.ok(strong > normal && normal > weak, `${strong} ${normal} ${weak}`); assert.deepEqual([e1, e2, e0], [1, -1, 0]);
});
test('Regeln: Siege, Zeit und Leben sind einstellbar, Unsinn wird ersetzt', () => {
  assert.deepEqual(cleanRules({ need: 99, time: 'x', hp: -1 }), { need: 2, time: 60, hp: 100, arms: 1 });
  const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' }, match: true, rules: { need: 1, time: 30, hp: 200 } }); assert.equal(s.f[0].maxHp, 2000); s.f[1].hp = 500; let t = 0; while (s.phase !== 'done' && t++ < 4000) step(s, 0, 0); assert.equal(s.phase, 'done'); assert.equal(s.f[0].wins, 1); assert.ok(t < 30 * 60 + 400);
  const u = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' }, match: true, rules: { need: 1, time: 0, hp: 100 } }); for (let k = 0; k < 9000; k++) step(u, 0, 0); assert.equal(u.phase, 'fight');
});
test('Weglaufen: man kommt vom Gegner los, aber nur solange die Ausdauer reicht', () => {
  const s = fresh(1); s.f[0].x = 5; s.f[1].x = 6; const L = dirBits(-1, 0); for (let k = 0; k < 60; k++) step(s, L, 0); assert.equal(s.f[0].state, 'run'); assert.ok(s.f[1].x - s.f[0].x > 4, 'zu langsam: ' + (s.f[1].x - s.f[0].x));
  const q = fresh(1); q.f[0].x = -1; q.f[1].x = 1; let tired = 0; for (let k = 0; k < 900; k++) { const f = q.f[0], o = q.f[1], d = Math.hypot(f.x - o.x, f.z - o.z) || 1, a = (f.x - o.x) / d, b = (f.z - o.z) / d; step(q, dirBits(a, b), dirBits(-(o.x - f.x), -(o.z - f.z))); tired += f.tired; assert.ok(Math.abs(f.x) <= FIELD.x + 1e-9); } assert.ok(tired > 0 && q.f[0].stam <= STAM.max);
});

import { Link } from '../js/net/link.js';
test('Verbindung: Nachrichten kommen trotz Verlust vollständig, einmalig und in Reihenfolge an, auch nach Neuladen', async () => {
  const bus = new Map(); let n = 7; const rnd = () => (n = n * 48271 % 2147483647) / 2147483647; const make = (url, topic, data, state) => { const b = { ready: true, send: (t, d) => { if (rnd() < .4) return; const f = bus.get(t); if (f) setTimeout(() => f(d), rnd() * 30); }, close() {} }; bus.set(topic, data); setTimeout(state, 1); return b; };
  const got = { a: [], b: [] }, mk = (id, k) => new Link({ code: 'ABC234', id, brokers: ['x'], make, rtc: null, on: { msg: (from, m) => got[k].push(m) } }); const A = mk('gast0', 'a'); let B = mk('b1', 'b'); await A.start(); await B.start(); A.timer && (clearInterval(A.timer), A.timer = setInterval(() => A.beat(), 25)); const quick = L => { clearInterval(L.timer); L.timer = setInterval(() => L.beat(), 25); }; quick(B);
  const wait = async f => { for (let k = 0; k < 400 && !f(); k++) await new Promise(r => setTimeout(r, 15)); assert.ok(f()); };
  for (let k = 0; k < 40; k++) { A.send('b1', { k }); B.send('gast0', { k }); } await wait(() => got.a.length >= 40 && got.b.length >= 40); assert.deepEqual(got.a.map(m => m.k), [...Array(40).keys()]); assert.deepEqual(got.b.map(m => m.k), [...Array(40).keys()]);
  B.close(); await new Promise(r => setTimeout(r, 40)); got.a = []; got.b = []; B = mk('b1', 'b'); await B.start(); quick(B); B.send('gast0', { neu: 1 }); await wait(() => got.a.length); A.send('b1', { hallo: 1 }); await wait(() => got.b.length); assert.deepEqual([got.a, got.b], [[{ neu: 1 }], [{ hallo: 1 }]]); A.close(); B.close();
});

// ---- Folgen, Richtungsangriffe, Waffen, Einlauf ----
import { COMBOS, TURNS } from '../js/data/moves.js';
const BIT = { punch: IN.PUNCH, kick: IN.KICK, jump: IN.JUMP, special: IN.SPECIAL }, TURN = { vor: RIGHT, zurueck: LEFT, hoch: IN.UP | DEEP, runter: IN.DOWN | dirBits(0, 1) };
function chain(s, steps, n = 170) { // drückt den nächsten Knopf, sobald der letzte Schlag getroffen hat
  const ev = []; let at = 0, up = true; for (let t = 0; t < n; t++) { const f = s.f[0], m = f.move && MOVES[f.move]; let k = 0; if (!up) up = true; else if (at < steps.length && (at === 0 ? t > 1 : m && f.state === 'attack' && (f.connected || m.hop) && f.sf >= m.start + 1)) { k = BIT[steps[at++]]; up = false; } step(s, k, 0); ev.push(...s.events); } return ev;
}
test('Jede Folge trifft mit jeder Waffe komplett und lässt keine Lücke', () => {
  for (const w of ['faust', 'box', 'schwert', 'hammer', 'stab']) for (const c of COMBOS) for (const gap of [.75, 1.05]) {
    const s = createState({ p1: { id: 'riko', el: 'fire', weapon: w }, p2: { id: 'bobo', el: 'fire' }, refill: false }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; if (c.energy) s.f[0].energy = 100; let free = 0, first = false; const ev = [];
    let at = 0, up = true; for (let t = 0; t < 130; t++) { const f = s.f[0], m = f.move && MOVES[f.move]; let k = 0; if (!up) up = true; else if (at < c.steps.length && (at === 0 ? t > 1 : m && f.state === 'attack' && (f.connected || m.hop) && f.sf >= m.start + 1)) { k = BIT[c.steps[at++]]; up = false; } step(s, k, 0); ev.push(...s.events); if (hits(ev).length) first = true; if (first && hits(ev).length < c.moves.length && s.f[1].state === 'idle') free++; }
    assert.deepEqual(hits(ev).slice(0, c.moves.length), c.moves, `${w} ${c.name} ${gap}`); assert.equal(free, 0, `${w} ${c.name}: Lücke`);
  }
});
test('Hoch, runter, vor, zurück: jede Richtung ein eigener Angriff', () => { for (const c of TURNS) { const [d, b] = c.steps[0].split('+'), s = fresh(.95); assert.deepEqual(hits(run(s, 60, [[2, TURN[d] | BIT[b]]])).slice(0, 1), c.moves, c.name); } });
test('Nach einem Richtungsangriff gehen die Folgen weiter', () => { const s = fresh(1); const ev = run(s, 90, [[2, RIGHT | IN.KICK], [18, IN.PUNCH], [32, IN.KICK]]); assert.deepEqual(hits(ev), ['fkick', 'cross', 'high']); });
test('Finale: Spezial nach einer Folge macht mehr Schaden', () => { const f = c => { const s = fresh(); s.f[0].energy = 100; chain(s, c, 12 + c.length * 16); return s.cine; }; assert.equal(f(['punch', 'punch', 'special']).flow, true); assert.equal(f(['special'])?.flow ?? false, false); });
const arena = arms => createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert' }, p2: { id: 'bobo', el: 'fire', weapon: 'hammer' }, match: true, rules: { arms }, seed: 5 });
test('Waffen: fallen in die Arena, halten einige Treffer, gehen beim Griff verloren', () => {
  assert.deepEqual([0, 1, 2].map(a => arena(a).f.map(f => f.weapon).join()), ['faust,faust', 'faust,faust', 'schwert,hammer']);
  const s = arena(1); run(s, 500); assert.ok(s.arm); const { kind } = s.arm; s.f[0].x = s.arm.x; s.f[0].z = s.arm.z; run(s, 40); assert.equal(s.f[0].weapon, kind); assert.ok(s.f[0].uses > 4);
  s.f[0].uses = 1; s.f[0].x = 0; s.f[0].z = 0; s.f[1].x = .9; s.f[1].z = 0; const ev = run(s, 40, [[2, IN.PUNCH]]); assert.ok(ev.some(e => e.type === 'wbreak')); assert.equal(s.f[0].weapon, 'faust');
  s.f[1].weapon = 'stab'; s.f[1].uses = 5; s.arm = null; run(s, 60); s.f[0].x = 0; s.f[1].x = .9; s.f[1].z = s.f[0].z; const e2 = run(s, 60, [[1, IN.BLOCK, 4], [6, IN.PUNCH]]); assert.ok(e2.some(e => e.type === 'disarm')); assert.equal(s.f[1].weapon, 'faust'); assert.equal(s.arm?.kind, 'stab');
  const n = arena(0); run(n, 1500); assert.equal(n.arm, null);
});
test('Einlauf: läuft ab, lässt sich überspringen, online nur gemeinsam', () => {
  const mk = both => createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'bobo', el: 'fire' }, match: true, show: true, both }), len = (s, a, b) => { let n = 0; while (s.phase === 'intro' && n < 2000) { n++; const k = n > 40 && n < 44 ? IN.PUNCH : 0; step(s, a ? k : 0, b ? k : 0); } return n; };
  const full = len(mk(false)); assert.ok(full > 550 && full < 760); assert.ok(len(mk(false), 1) < 200); assert.equal(len(mk(true), 1), full); assert.ok(len(mk(true), 1, 1) < 200);
});
test('Online: Zuschauer kommen mit, auch wenn das allererste Paket verloren geht', () => {
  const st = () => createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' }, match: true, seed: 3 }), A = new Session(st(), 0), B = new Session(st(), 1), Z = new Session(st(), -1);
  for (let t = 0; t < 300; t++) { A.tick(() => t % 40 < 3 ? IN.PUNCH : 0); B.tick(() => 0); const a = structuredClone(A.packet()), b = structuredClone(B.packet()); A.onPacket(1, b); Z.onPacket(1, b); if (t > 2) { B.onPacket(0, a); Z.onPacket(0, a); } Z.tick(); } assert.ok(Z.cur > 250, 'Zuschauer hängt bei ' + Z.cur);
});

// ---- 2 gegen 2 ----
import { teamOf, distance, TEAM } from '../js/sim/fight.js';
import { mixName } from '../js/data/elements.js';
const four = (o = {}) => { const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' }, p3: { id: 'bobo', el: 'water' }, p4: { id: 'nala', el: 'fire' }, match: true, rules: { arms: 0, need: 1 }, ...o }); return s; };
const live4 = o => { const s = four(o); while (s.phase !== 'fight') step(s, 0, 0, 0, 0); return s; };
const spots = (s, ...P) => { P.forEach(([x, z], i) => { s.f[i].x = x; s.f[i].z = z; }); return s; };
const play = (s, n, f = () => []) => { const ev = []; for (let t = 0; t < n; t++) { step(s, ...f(t)); ev.push(...s.events); } return ev; };
test('Team: man trifft Gegner, nie den Partner', () => {
  const s = spots(live4(), [-.45, 0], [6, 5], [.45, 0], [6, -5]); play(s, 60, t => [t % 14 < 3 ? IN.PUNCH : 0]); assert.equal(s.f[2].hp, 1000);
  const q = spots(live4(), [-.45, 0], [.45, 0], [-5, 5], [6, -5]), ev = play(q, 30, t => [t > 2 && t < 6 ? IN.PUNCH : 0]); assert.ok(q.f[1].hp < 1000); assert.equal(ev.find(e => e.type === 'hit').to, 1);
});
test('Team: Ziel ist der Nächste, Lenken wählt den anderen', () => {
  const s = spots(live4(), [0, 0], [1.5, 0], [-6, 5], [-2, 0]); play(s, 5); assert.equal(s.f[0].tg, 1); play(s, 40, () => [LEFT]); assert.equal(s.f[0].tg, 3);
});
test('Team: Runde endet erst, wenn beide am Boden sind, der Überlebende sucht sich ein neues Ziel', () => {
  const s = spots(live4(), [-.45, 0], [.45, 0], [-5, 5], [1.6, 0]); s.f[1].hp = 5; s.f[3].hp = 5; play(s, 30, t => [t > 2 && t < 6 ? IN.PUNCH : 0]); assert.equal(s.f[1].hp, 0); assert.equal(s.phase, 'fight'); play(s, 60); assert.equal(s.f[0].tg, 3); assert.equal(s.f[1].state, 'ko');
  spots(s, [-.45, 0], [5, 5], [-5, 5], [.45, 0]); play(s, 40, t => [t > 2 && t < 6 ? IN.PUNCH : 0]); assert.equal(s.phase, 'over'); assert.deepEqual(s.f.map(f => f.wins), [1, 0, 1, 0]); play(s, 400); assert.equal(s.phase, 'done');
});
test('Team: gemeinsame Kombo zählt weiter, gibt beiden Energie und endet nach höchstens 10 Treffern', () => {
  const s = spots(live4({ rules: { arms: 0, need: 1, time: 0 } }), [-.5, 0], [0, 0], [.5, 0], [8, 6]); const ev = play(s, 34, t => [t > 1 && t < 5 ? IN.PUNCH : 0, 0, t > 11 && t < 15 ? IN.PUNCH : 0]); const a = ev.find(e => e.type === 'assist'); assert.ok(a && a.hits === 2); assert.ok(s.f[0].energy > 10 && s.f[2].energy > 10);
  const q = spots(live4({ rules: { arms: 0, need: 1, time: 0 } }), [-.5, 0], [0, 0], [.5, 0], [8, 6]); q.f[1].hp = q.f[1].maxHp = 1e6; let best = 0;
  play(q, 1500, t => [0, 2].map(i => { const f = q.f[i], o = q.f[1]; return (distance(f, o) > .9 ? dirBits(o.x - f.x, o.z - f.z) : 0) | (f.state !== 'attack' && (t + i * 3) % 4 < 2 || f.state === 'attack' && f.connected && t % 2 ? IN.PUNCH : 0); }).flatMap((k, i) => i ? [k] : [k, t > 30 ? IN.BLOCK : 0])); best = Math.max(...q.st.map(x => x.best)); assert.ok(best <= 10, 'Kombo ' + best);
});
const joint = (e0, e2, press = true) => { const s = spots(live4(), [-.7, 0], [.7, 0], [-2, 2.5], [8, 6]); s.f[0].energy = e0; s.f[2].energy = e2; s.f[1].hp = s.f[1].maxHp = 3000; const ev = play(s, 400, t => [t > 1 && t < 5 ? IN.SPECIAL : 0, 0, press && s.cines[0]?.wait < 20 && t % 9 < 3 ? IN.SPECIAL : 0]); return [s, ev, 3000 - s.f[1].hp]; };
test('Teamangriff: Partner steigt ein, beide zahlen Energie, zusammen mehr Schaden als einzeln', () => {
  const [s, ev, both] = joint(100, 100), T = ev.find(e => e.type === 'team'); assert.ok(T); assert.deepEqual([T.who, T.mate, T.to, T.id, T.id2], [0, 2, 1, 'fire', 'water']); assert.deepEqual([s.cine, s.cines], [null, []]); assert.ok(s.f[0].energy < 40 && s.f[2].energy < 40); assert.deepEqual([s.f[0].y, s.f[2].y, s.f[2].state], [0, 0, 'idle']);
  const [q, ev2, alone] = joint(100, 100, false); assert.ok(!ev2.some(e => e.type === 'team')); assert.ok(q.f[2].energy >= 100); assert.ok(alone >= 180 && alone <= 220, 'Nachbrennen: ' + alone); assert.ok(both > 2 * alone, `${both} ${alone}`); assert.ok(both <= 1000);
  assert.ok(!joint(100, 50)[1].some(e => e.type === 'offer')); const max = joint(300, 300)[2]; assert.ok(max > both && max <= 920, 'höchstens ' + max);
});
test('Teamangriff: jedes Paar läuft sauber durch und hat einen eigenen Namen', () => {
  const E = Object.keys(ELEMENTS), N = new Set(); for (const a of E) for (const b of E) { assert.equal(mixName(a, b), mixName(b, a)); assert.ok(mixName(a, b)); N.add(mixName(a, b)); const s = spots(live4(), [8.4, 6], [9.2, 6.6], [7, 6.6], [-8, -6]); s.f[0].el = a; s.f[2].el = b; s.f[0].energy = s.f[2].energy = 300; let n = 0; play(s, 300, t => [t > 1 && t < 5 ? IN.SPECIAL : 0, 0, s.cines[0]?.wait ? IN.SPECIAL : 0]).forEach(e => { n += e.type === 'team'; }); assert.equal(n, 1, a + b); for (const f of s.f) assert.ok(Math.abs(f.x) <= FIELD.x && Math.abs(f.z) <= FIELD.z && f.y === 0); }
  assert.equal(N.size, 15);
});
test('Team: Computerkämpfe enden, bleiben gleich und nutzen Teamangriffe', () => {
  let team = 0, assist = 0; const W = [0, 0]; for (let k = 1; k <= 8; k++) { const mk = () => [four({ items: true, rules: { arms: 1, need: 1 }, seed: k }), [0, 1, 2, 3].map(i => npcController('strong', k * 9 + i))], [a, A] = mk(), [b, B] = mk(); for (let t = 0; t < 9000 && a.phase !== 'done'; t++) { step(a, ...A.map((c, i) => c.read(a, i))); step(b, ...B.map((c, i) => c.read(b, i))); for (const e of a.events) { team += e.type === 'team'; assist += e.type === 'assist'; } for (const f of a.f) assert.ok(Number.isFinite(f.x + f.y + f.z) && (f.y >= 0 || a.cines.length)); } assert.equal(a.phase, 'done'); assert.equal(JSON.stringify(a), JSON.stringify(b)); W[a.f[0].wins ? 0 : 1]++; }
  console.log('2 gegen 2, Siege', W.join(':'), 'Teamangriffe', team, 'gemeinsame Treffer', assist); assert.ok(team > 0 && assist > 0);
});
test('Team: ein Spezialangriff hält die anderen beiden nicht auf', () => {
  const s = spots(live4(), [-5, 4], [-3.8, 4], [4, -4], [5, -4]); s.f[0].energy = 100; s.f[1].hp = s.f[1].maxHp = 3000; let seen = 0, freeze = 0, hits = 0, last = s.f[2].x; const clock = s.clock;
  for (let t = 0; t < 200; t++) { const on = s.cines.length > 0; step(s, t > 1 && t < 5 ? IN.SPECIAL : 0, 0, t < 20 ? dirBits(-1, 0) : t % 30 < 3 ? IN.PUNCH : 0, 0); seen += on; for (const e of s.events) hits += e.type === 'hit' && e.who === 2 && on; if (on && t < 20) { freeze += s.f[2].x === last; } last = s.f[2].x; }
  assert.ok(seen > 40, 'Szene ' + seen); assert.equal(freeze, 0); assert.ok(clock - s.clock > 190, 'Uhr läuft'); assert.ok(s.f[1].hp < 2900); assert.equal(s.cines.length, 0); assert.equal(s.f[0].state, 'idle');
  const q = spots(live4(), [-5, 4], [-3.8, 4], [4, -4], [5, -4]); q.f[0].energy = 100; q.f[3].hp = q.f[3].maxHp = 3000; hits = 0; play(q, 90, t => { hits += q.cines.length && q.events.some(e => e.type === 'hit' && e.who === 2); return [t > 1 && t < 5 ? IN.SPECIAL : 0, 0, t > 25 && t % 12 < 3 ? IN.PUNCH : 0]; }); assert.ok(hits >= 2, 'Treffer nebenher ' + hits);
});
test('Team: zwei Spezialangriffe und zwei Duelle gleichzeitig, Gebundene sind unberührbar', () => {
  const s = spots(live4(), [-5, 4], [-3.8, 4], [4, -4], [5.2, -4]); s.f.forEach(f => { f.energy = 100; }); let duels = 0, cines = 0; play(s, 420, t => { duels = Math.max(duels, s.duels.length); cines = Math.max(cines, s.cines.length); return [0, 1, 2, 3].map(i => t < 3 ? IN.SPECIAL : s.duels.length && t % (i % 2 ? 14 : 6) < 2 ? IN.PUNCH : 0); }); assert.equal(duels, 2); assert.equal(cines, 2); assert.deepEqual([s.cines, s.duels], [[], []]); assert.equal(s.f[0].hp, 1000); assert.equal(s.f[2].hp, 1000);
  const q = spots(live4(), [-.6, 0], [.6, 0], [6, 5], [-1.6, .4]); q.f[0].energy = 100; const ev = play(q, 200, t => [t > 1 && t < 5 ? IN.SPECIAL : 0, 0, 0, q.cines.length && t % 8 < 3 ? IN.PUNCH : 0]); assert.ok(ev.some(e => e.type === 'slam')); assert.equal(q.f[0].hp, 1000);
});
test('Team: Zufallseingaben zu viert, nichts bleibt hängen', () => {
  let r = 5; const rnd = () => (r = r * 48271 % 2147483647); for (let k = 1; k <= 6; k++) { const s = four({ items: true, seed: k, rules: { arms: 1, need: 2, time: 30 } }); let I = [0, 0, 0, 0]; for (let t = 0; t < 26000 && s.phase !== 'done'; t++) { if (t % 6 === 0) I = I.map(() => rnd() % 33 << 11 | rnd() & 2032); step(s, ...I); if (t % 7 === 0) for (const f of s.f) assert.ok(f.sf < 400 || ['idle', 'block', 'walk', 'run', 'fly', 'ko', 'cineA', 'cineD'].includes(f.state), f.state); } assert.equal(s.phase, 'done'); }
});
test('Online zu viert: drei Geräte, ein Computergegner, Verlust, und einer verschwindet mittendrin', () => {
  let r = 31; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647; const mk = () => four({ items: true, seed: 8, rules: { arms: 1, need: 3 } });
  const S = [new Session(mk(), 0, [3]), new Session(mk(), 1), new Session(mk(), 2)], Z = new Session(mk(), -1), ai = [0, 1, 2, 3].map(i => npcController('strong', 20 + i)), net = []; let fed = 0; const put = (t, to, p, m) => { if (rnd() > .15) net.push([t + 3 + Math.floor(rnd() * 5), to, p, structuredClone(m)]); };
  for (let t = 0; t < 4200; t++) {
    if (t === 2000) { S[0].adopt(2); S[2] = null; }
    S.forEach((q, i) => { if (!q || rnd() < .03) return; q.tick(p => ai[p].read(q.s, p)); for (const p of q.own) { const m = q.packet(p); if (i === 0) { for (const g of [1, 2]) if (S[g]) put(t, g, p, m); } else put(t, 0, p, m); } });
    for (let k = net.length - 1; k >= 0; k--) if (net[k][0] <= t) { const [, to, p, m] = net.splice(k, 1)[0]; if (!S[to]) continue; if (to === 0 && S[0].own.has(p)) continue; S[to].onPacket(p, m); if (to === 0) for (const g of [1, 2]) if (g !== p && S[g]) put(t, g, p, m); }
    const n = S[0].safe; if (n > fed + 6) { S[0].inputs.forEach((I, p) => Z.receive(p, fed, I.slice(fed, n))); fed = n; } while (Z.tick() !== null);
  }
  const n = Math.min(S[0].safe, S[1].safe); assert.ok(n > 3000, 'nur ' + n); for (const p of [0, 1, 2, 3]) assert.deepEqual(S[0].inputs[p].slice(0, n), S[1].inputs[p].slice(0, n), 'Tasten ' + p);
  const ref = mk(); for (let f = 0; f < Z.cur; f++) step(ref, ...S[0].inputs.map(I => I[f])); assert.equal(Z.sum(), Z.sum(ref)); for (const q of [S[0], S[1]]) { q.tick(() => 0); const f = Math.min(q.safe, q.cur) - 1; if (q.saved.has(f) && q.dirty === Infinity) { const x = mk(); for (let k = 0; k < f; k++) step(x, ...S[0].inputs.map(I => I[k])); assert.equal(q.sum(q.saved.get(f)), q.sum(x)); } }
});

// Der Gast ist 13 Sekunden weg: einmal schläft sein Gerät, einmal läuft es ohne Netz weiter. Er holt alles nach und spielt wieder selbst
test('Online: Computer springt ein, wer zurückkommt, bekommt seinen Platz wieder', () => {
  for (const [art, stumm] of [['schläft', () => true], ['schläft mit Empfang', () => false], ['ohne Netz', () => true], ['nur Hinweg kaputt', to => to === 0]]) {
    let r = 77; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, mk = () => four({ items: true, seed: 8, rules: { arms: 1, need: 3 } }), S = [new Session(mk(), 0, [3]), new Session(mk(), 1), new Session(mk(), 2)], ai = [0, 1, 2, 3].map(i => npcController('strong', 20 + i)), net = [], H = new Heimkehr(S[2]), log = [];
    const put = (t, to, von, f) => { const weg = t > 1000 && t < 2300 && (von === 2 || to === 2) && stumm(to); if (!weg && rnd() > .1) net.push([t + 3 + Math.floor(rnd() * 5), f]); };
    const V = new Vertretung(S[0], (p, m) => { const c = structuredClone(m); put(T, 2, 0, () => { if (c.t === 'nach') H.nach(c); else { log.push('rueck'); assert.ok(H.rueck(c), 'alter Stand fehlt'); } }); }); let T = 0, fort = false, still = 0;
    const an = (g, p, m) => { if (g === 2 && p === 2) H.eigen(m); else S[g].onPacket(p, m); };
    for (T = 0; T < 5200; T++) {
      const t = T; if (++still > HOLEN.stille && !fort) { fort = true; log.push('weg'); V.weg(2); }
      S.forEach((q, i) => {
        if (i === 2 && art.startsWith('schläft') && t > 1000 && t < 2300 || rnd() < .02) return; q.tick(p => ai[p].read(q.s, p)); if (i === 2) { if (H.offen) for (let k = 0; k < 25 && q.cur < q.safe; k++) q.tick(() => 0); if (H.takt()) log.push('da'); }
        const P = [...q.own].map(p => q.packet(p)); if (i === 2 && H.aktiv) P.push(H.paket);
        for (const o of P) { const m = structuredClone(o), p = m.p; if (i === 0) { for (const g of [1, 2]) if (g !== p || fort) put(t, g, 0, () => an(g, p, m)); } else put(t, 0, i, () => { if (i === 2) { still = 0; if (fort) { if (V.hoer(2, m, T)) { fort = false; log.push('zurück'); } return; } V.hoer(2, m, T); } S[0].onPacket(p, m); const h = 3 - i; if (h !== 2 || !fort || true) put(T, h, 0, () => an(h, p, m)); }); }
      });
      for (let k = net.length - 1; k >= 0; k--) if (net[k][0] <= t) net.splice(k, 1)[0][1]();
    }
    assert.deepEqual(log.filter((x, i) => x !== log[i - 1]), ['weg', 'rueck', 'zurück', 'da'], art + ': ' + log); const n = Math.min(...S.map(q => q.safe)); assert.ok(n > 4000, art + ': nur ' + n); assert.ok(S[2].own.has(2) && !S[0].own.has(2));
    for (const p of [0, 1, 2, 3]) for (const g of [1, 2]) assert.deepEqual(S[0].inputs[p].slice(0, n), S[g].inputs[p].slice(0, n), `${art}: Tasten ${p} bei ${g}`);
    const ref = mk(); let f = 0; for (const q of S) { q.tick(() => 0); } const at = Math.min(...S.map(q => Math.min(q.safe, q.cur))) - 1; for (; f < at; f++) step(ref, ...S[0].inputs.map(I => I[f])); for (const [g, q] of S.entries()) if (q.saved.has(at) && q.dirty === Infinity) assert.equal(q.sum(q.saved.get(at)), q.sum(ref), `${art}: Gerät ${g}`);
  }
  assert.deepEqual(auspacken(packen([1, 1, 5, 0, 0, 0])), [1, 1, 5, 0, 0, 0]); assert.equal(auspacken([1, 1e9]).length, 600); assert.deepEqual(auspacken('x'), []);
});

// ---- Niemand wird festgehalten ----
import { LOCK, shove } from '../js/sim/fight.js';
const STUCK = new Set(['hit', 'airhit', 'down', 'getup', 'broken', 'held', 'bstun']);
// Alle Angreifer hämmern auf Platz 1 ein. Ergebnis: längste Zeit in Sekunden, in der er nie wenigstens 15 Schritte am Stück handeln konnte
function spam(s, n, key, victim, chain) {
  let run = 0, ok = 0, best = 0, r = 9; s.f.forEach((f, i) => { f.x = [-.5, .5, 1.4, 8][i]; f.z = i === 3 ? 6 : 0; }); s.f[1].hp = s.f[1].maxHp = 1e7;
  for (let t = 0; t < n; t++) {
    step(s, ...s.f.map((f, i) => {
      if (i === 3) return 0; if (i === 1) return victim === 'schlag' ? (t % 4 < 2 ? IN.PUNCH : 0) : victim === 'block' ? IN.BLOCK : 0;
      const o = s.f[1], d = distance(f, o), go = d > (key === IN.KI ? 3 : .95) ? dirBits(o.x - f.x, o.z - f.z) : 0; f.energy = Math.min(90, f.energy + 1); r = r * 48271 % 2147483647; let k = key || [IN.PUNCH, IN.KICK, IN.PUNCH | IN.DOWN, IN.KICK | IN.DOWN][r % 4];
      if (key === IN.BLOCK) return go | (t % 8 < 4 ? IN.BLOCK : 0) | (t % 8 === 3 ? IN.PUNCH : 0); // Griff
      const deep = k & IN.DOWN && d < 1.2 ? LOW : 0; k &= ~IN.DOWN; return (deep || go) | ((f.state !== 'attack' || chain) && (t + i) % 2 && d < 5 ? k : 0);
    })); run++; if (s.stop > 0) continue; if (STUCK.has(s.f[1].state)) ok = 0; else if (++ok >= 15) run = 0; best = Math.max(best, run);
  } return best / 60;
}
for (const n of [2, 4]) for (const w of ['faust', 'box', 'schwert', 'hammer', 'stab', 'bogen']) test(`Niemand wird festgehalten: ${n === 2 ? 'einer' : 'zwei'} gegen einen, ${w}`, () => {
  const p = (id, weapon) => ({ id, el: 'fire', weapon });
  for (const key of [IN.PUNCH, IN.KICK, IN.KI, IN.PUNCH | IN.DOWN, IN.KICK | IN.DOWN, IN.BLOCK, 0]) for (const v of ['nichts', 'schlag', 'block']) for (const chain of [false, true]) {
    const s = createState({ p1: p('riko', w), p2: p('bobo', 'box'), ...(n === 4 ? { p3: p('amal', w), p4: p('nala', 'box') } : {}), refill: false }), t = spam(s, 1500, key, v, chain); assert.ok(t < (v === 'block' ? 7.5 : 5), `Taste ${key}, ${v}: ${t.toFixed(1)} s ohne Ausweg`);
  }
});
test('Losreißen: nach zu vielen Treffern frei, Angreifer weg, kurz unverwundbar, danach wieder normal', () => {
  const s = armed('box', .8); s.refill = false; let n = 0, ev = []; for (let t = 0; t < 400; t++) { const f = s.f[0]; step(s, (distance(f, s.f[1]) > .9 ? RIGHT : 0) | (f.state !== 'attack' && t % 2 ? IN.PUNCH : 0), 0); ev = s.events; n += ev.filter(e => e.type === 'hit').length; if (ev.some(e => e.type === 'free')) break; }
  assert.ok(ev.some(e => e.type === 'free' && e.who === 1)); assert.equal(n, LOCK.hits); assert.equal(s.f[1].state, 'idle'); assert.equal(s.f[0].state, 'bstun'); const hp = s.f[1].hp;
  while (s.stop) step(s, 0, 0); run(s, 14); assert.ok(distance(s.f[0], s.f[1]) > 1.2, 'weggestoßen'); s.f[0].x = s.f[1].x - .8; run(s, 25, [[6, IN.PUNCH]]); assert.equal(s.f[1].hp, hp, 'geschützt');
  run(s, 60); s.f[0].x = s.f[1].x - .8; run(s, 30, [[2, IN.PUNCH]]); assert.ok(s.f[1].hp < hp, 'wieder verwundbar');
});
test('Nach dem Aufstehen kurz geschützt, der eigene Treffer verkürzt den Schutz', () => {
  const s = armed('box', .9); s.refill = false; run(s, 40, [[0, LOW, 9], [4, IN.KICK]]); for (let t = 0; t < 200 && s.f[1].state !== 'idle'; t++) step(s, 0, 0);
  assert.ok(s.f[1].safe > LOCK.own); s.f[0].x = s.f[1].x - .8; const ev = run(s, 9, [], [[0, IN.PUNCH]]); assert.ok(ev.some(e => e.type === 'hit' && e.who === 1)); assert.ok(s.f[1].safe <= LOCK.own);
});
test('Gym: auch mehrere Mitspieler können niemanden festhalten', () => {
  for (const move of ['jab', 'box_upper', 'hook']) for (const block of [0, IN.BLOCK]) {
    const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'bobo', el: 'fire' }, gym: true }); let run = 0, ok = 0, best = 0;
    for (let t = 0; t < 1500; t++) { if (t % 8 === 0) shove(s, { move, fx: 1, fz: 0 }); step(s, block, 0); run++; if (STUCK.has(s.f[0].state)) ok = 0; else if (++ok >= 15) run = 0; best = Math.max(best, run); } assert.ok(best < 300, `${move} ${block}: ${best}`);
  }
});
test('Raum: der Kampf startet nur, wenn der Gastgeber drückt', async () => {
  const seen = [], r = new Room({ update() {}, match: i => seen.push(i) }, 'x'); r.host = true; r.players = [{ id: 0, name: 'A' }]; r.lobby(); assert.equal(r.canStart, false); r.start(); assert.equal(seen.length, 0);
  r.players.push({ id: 1, name: 'B' }); r.setReady(true, 0); r.setReady(true, 1); assert.deepEqual(r.missing, []); await new Promise(ok => setTimeout(ok, 1500)); assert.equal(seen.length, 0, 'startet von selbst'); assert.equal(r.canStart, true);
  r.setOpts({ arena: 'gym' }); r.start(); assert.equal(seen.length, 1); assert.equal(seen[0].opts.arena, 'gym'); assert.equal(r.canStart, false);
  const g = new Room({ update() {}, match: i => seen.push(i) }, 'x'); g.host = false; g.players = [{ id: 0 }, { id: 1 }]; assert.equal(g.canStart, false); g.start(); assert.equal(seen.length, 1);
});

// ---- Shop und Geschenke ----
import { EXTRAS, GIFT } from '../js/data/extras.js';
import { OPTIONS, fitsSex } from '../js/data/looks.js';
test('Shop: jedes Teil gibt es wirklich, fremdes Aussehen wird geprüft', () => {
  for (const [key, x] of Object.entries(EXTRAS)) { const [k, v] = key.split(':'); assert.ok(OPTIONS[k].some(([q]) => q === v), key); assert.ok(x.price > 0 || x.gate, key); assert.equal(cleanLook({ sex: 'f', [k]: v })[k], v); }
  assert.equal(cleanLook({ spark: 'gibtsnicht' }).spark, 'normal'); assert.equal(cleanLook({}).spark, 'normal');
});
test('Entfernte Kleidung: Käufer bekommen Taler genau einmal zurück, Kämpfer werden umgezogen', () => {
  const box = {}, had = globalThis.localStorage, slots = ['p1'].map(k => FIGHTERS[k]); Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } } });
  try {
    box.profil = JSON.stringify({ v: 2, slots: [{ name: 'A', look: { outfit: 'wache' } }, { name: 'B', look: { outfit: 'champion' } }], wallet: { coins: 50, owned: ['outfit:schatten', 'outfit:champion', 'hat:maske'] } });
    P.load(); assert.equal(P.wallet.coins, 650); assert.deepEqual(P.wallet.owned, ['hat:maske']); assert.equal(FIGHTERS.p1.look.outfit, 'jagd'); assert.equal(P.wallet.alt[0].look.outfit, 'kampfanzug'); P.load(); assert.equal(P.wallet.coins, 650); assert.ok(!box.profil.includes('champion'));
  } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: had }); ['p1'].forEach((k, i) => { FIGHTERS[k] = slots[i]; }); P.wallet.coins = 0; P.wallet.owned = []; }
});
test('Shop: Sets bringen ihre Kopfbedeckung mit, Frauen-Teile bleiben bei Frauen', () => {
  const sets = Object.entries(EXTRAS).filter(([, x]) => x.set); assert.equal(sets.length, 5);
  for (const [key, x] of sets) { const hat = 'hat:' + x.set; assert.ok(EXTRAS[hat].gate); P.wallet.owned = []; P.wallet.coins = x.price; assert.ok(!P.owns(hat)); assert.ok(!P.buy(hat)); assert.ok(P.buy(key)); assert.ok(P.owns(hat)); assert.equal(P.wallet.coins, 0); }
  P.wallet.owned = []; const m = cleanLook({ sex: 'm', outfit: 'nachtfalke', hat: 'niqab' }), f = cleanLook({ sex: 'f', outfit: 'nachtfalke', hat: 'niqab' }); assert.equal(m.outfit, 'kampfanzug'); assert.equal(m.hat, ''); assert.equal(f.outfit, 'nachtfalke'); assert.equal(f.hat, 'niqab');
});
test('Hijab und Niqab tragen nur weibliche Figuren: Editor, alte Stände, online, Vorlagen und alle Gegner', async () => {
  for (const hat of ['hijab', 'niqab']) { assert.equal(cleanLook({ sex: 'm', hat }).hat, ''); assert.equal(cleanLook({ hat }).hat, ''); assert.equal(cleanLook({ sex: 'f', hat }).hat, hat); assert.ok(!fitsSex('hat', hat, 'm')); assert.ok(fitsSex('hat', hat, 'f')); }
  const seen = []; for (const m of ['fighters', 'welt', 'extras']) seen.push(await import(`../js/data/${m}.js`)); for (const m of ['mission', 'boss', 'rumble', 'welt']) seen.push(await import(`../js/sim/${m}.js`));
  let n = 0; const done = new Set(), walk = o => { if (!o || typeof o !== 'object' || done.has(o)) return; done.add(o); if (o.look) { n++; assert.ok(o.look.sex === 'f' || !['hijab', 'niqab'].includes(o.look.hat), o.name); } Object.values(o).forEach(walk); }; seen.forEach(m => Object.values(m).forEach(walk)); assert.ok(n > 15);
});
test('Level-Geschenk: je Level eins, Taler oder ein neues Teil, nie doppelt', () => {
  P.wallet.gifts = 0; P.wallet.coins = 0; P.wallet.owned = []; const f = { level: 1, xp: 0 }, up = P.gainXp(f, 300); assert.ok(up >= 2); assert.equal(P.wallet.gifts, up); assert.equal(P.gainXp({ level: 1, xp: 0 }, 5), 0); assert.equal(P.wallet.gifts, up);
  const g = P.openGift(() => .9); assert.ok(g.coins >= GIFT.min && g.coins <= GIFT.max); assert.equal(P.wallet.coins, g.coins); assert.equal(P.wallet.gifts, up - 1);
  P.wallet.gifts = 60; const seen = new Set(); for (let i = 0; i < 60; i++) { const q = P.openGift(() => 0); if (q.key) { assert.ok(!seen.has(q.key)); assert.ok(EXTRAS[q.key].price <= GIFT.upTo); seen.add(q.key); } else assert.ok(q.coins > 0); } assert.ok(seen.size > 5); assert.equal(P.openGift(), null); P.wallet.owned = [];
});
test('Taler, Teile und Geschenke überstehen den Sicherungslink', () => {
  const old = FIGHTERS.p1, look = cleanLook({ spark: 'gold' }); FIGHTERS.p1 = { name: 'A', look, level: 3, xp: 0, stats: { kraft: 0, leben: 0, tempo: 0, energie: 0 }, wins: 0 }; P.wallet.coins = 77; P.wallet.gifts = 2; P.wallet.owned = ['spark:gold'];
  const s = P.fromCode(P.toCode()); FIGHTERS.p1 = old; assert.equal(s.wallet.coins, 77); assert.equal(s.wallet.gifts, 2); assert.deepEqual(s.wallet.owned, ['spark:gold']); assert.equal(s[0].look.spark, 'gold'); P.wallet.owned = []; P.wallet.gifts = 0;
});
test('Kampfkraft: passt zu den echten Werten im Kampf', () => {
  const zero = { stats: { kraft: 0, leben: 0, tempo: 0, energie: 0 } }; assert.equal(K.powerOf(zero), 100); assert.equal(K.powerOf(FIGHTERS.riko), 100); assert.equal(K.powerOf(null), 100);
  const FIELD_OF = { kraft: 'mDmg', leben: 'maxHp', tempo: 'mSpeed', ausdauer: 'mStam', energie: 'mEnergy' };
  for (const k in P.STATS) {
    const one = n => createState({ p1: { id: 'riko', el: 'fire', stats: { ...zero.stats, [k]: n } }, p2: { id: 'amal', el: 'fire' } }).f[0][FIELD_OF[k]];
    assert.ok(Math.abs(one(10) / one(0) - 1 - K.GAIN[k] / 10) < 1e-9, k); assert.ok(P.STATS[k][1].includes(String(K.GAIN[k]).replace('.', ',') + ' %'), k); assert.equal(K.powerOf({ stats: { ...zero.stats, [k]: 1 } }), 100 + K.RATING[k]);
  }
});
// ---- Rangliste und Freunde ----
import { verify, isKey } from '../js/net/nostr.js';
import { Konto, delta, foes, codeOf, cleanAccount, cleanFriendCode } from '../js/net/konto.js';
test('Unterschriften: amtliches Prüfbeispiel stimmt, veränderte werden abgewiesen', async () => {
  const pub = 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9', id = new Uint8Array(32), sig = 'e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0';
  assert.ok(await verify(pub, id, sig)); id[3] = 1; assert.ok(!await verify(pub, id, sig)); id[3] = 0; assert.ok(!await verify(pub, id, sig.slice(0, -1) + '1')); assert.ok(!await verify('00'.repeat(32), id, sig));
});
test('Rangliste: Punkte je nach Stärke, nur Computer als Gegner zählt nicht', () => {
  assert.equal(delta(1000, 1000, true), 16); assert.equal(delta(1000, 1000, false), -16); assert.ok(delta(1000, 1600, true) > 28); assert.ok(delta(1600, 1000, true) <= 2); assert.ok(delta(1600, 1000, false) < -28); assert.equal(delta(4000, 100, true), 1);
  assert.equal(foes([{ pts: 1200 }, { pts: 1400 }], 0), 1400); assert.equal(foes([{ pts: 1200 }, { bot: true }, { bot: true }, { bot: true }], 0), null); assert.equal(foes([{ pts: 1200 }, { pts: 1400 }, { bot: true }, { bot: true }], 2), 1200);
});
// Weiterleiter im Speicher: hebt je Spieler und Name nur den neuesten Eintrag auf
function relay() {
  const store = new Map(), subs = new Set(), match = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.authors || f.authors.includes(e.pubkey)) && Object.entries(f).every(([k, v]) => k[0] !== '#' || e.tags.some(t => t[0] === k[1] && v.includes(t[1])));
  return { store, WS: class { constructor() { this.readyState = 0; this.r = new Map(); setTimeout(() => { this.readyState = 1; subs.add(this); this.onopen?.(); }); } say(m) { const t = JSON.stringify(m); setTimeout(() => this.onmessage?.({ data: t })); } close() { this.readyState = 3; subs.delete(this); setTimeout(() => this.onclose?.()); }
    send(t) { const [a, b, c] = JSON.parse(t); if (a === 'REQ') { this.r.set(b, c); for (const e of store.values()) if (match(c, e)) this.say(['EVENT', b, e]); this.say(['EOSE', b]); } else if (a === 'CLOSE') this.r.delete(b); else if (a === 'EVENT' && b.kind >= 20000 && b.kind < 30000) { for (const s of subs) for (const [id, f] of s.r) if (match(f, b)) s.say(['EVENT', id, b]); } else if (a === 'EVENT') { const k = b.pubkey + b.tags.find(q => q[0] === 'd')[1]; if (!(store.get(k)?.created_at > b.created_at)) { store.set(k, b); for (const s of subs) for (const [id, f] of s.r) if (match(f, b)) s.say(['EVENT', id, b]); } this.say(['OK', b.id, true, '']); } } } };
}
const memory = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }, until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise(r => setTimeout(r, 15)); } assert.ok(false, 'Zeit um: ' + what); };
test('Freunde: anfragen, annehmen, einladen, entfernen, ablehnen, umziehen', async () => {
  const old = globalThis.WebSocket, R = relay(); globalThis.WebSocket = R.WS; const all = [];
  try {
    const rings = [], make = (box = memory(), on = {}) => { const k = new Konto({ urls: ['ws://a'], box, on }); all.push(k); return k; }, a = make(), b = make(memory(), { ring: c => rings.push(c) }), c = make(); a.create('Ali'); b.create('Bea'); c.create('Cem'); assert.ok(isKey(a.pub)); assert.equal(a.code.length, 8); assert.equal(cleanFriendCode(' ' + a.code.toLowerCase()), a.code);
    const f = await a.find(b.code); assert.equal(f?.pub, b.pub); assert.equal(f.name, 'BEA'); assert.equal(await a.find('AAAAAAAA', 300), null);
    assert.ok(a.ask(b.pub, f.name)); assert.ok(!a.ask(b.pub)); assert.ok(!a.ask(a.pub)); assert.equal(a.state(b.pub), 'gesendet'); await until(() => b.state(a.pub) === 'anfrage', 'Anfrage kommt an'); assert.equal(b.list('anfrage')[0].name, 'ALI'); assert.equal(b.friends().length, 0);
    b.ask(a.pub); await until(() => a.isFriend(b.pub) && b.isFriend(a.pub), 'befreundet');
    await a.invite(b.pub, 'ABC234'); await until(() => rings.length, 'Einladung'); assert.equal(rings[0].code, 'ABC234'); assert.equal(rings[0].name, 'ALI'); assert.ok(![...R.store.values()].some(e => e.content.includes('ABC234')), 'Raumcode ist verschlüsselt'); await c.invite(b.pub, 'XYZ234'); await new Promise(r => setTimeout(r, 200)); assert.equal(rings.length, 1, 'Fremde können nicht einladen');
    a.fight([{ pts: 1000 }, { pts: 1000 }], 0, true); await until(() => b.ranking(false)[0].pts === 1016, 'Punkte beim Freund'); assert.equal(b.ranking(false)[0].name, 'ALI'); assert.equal(a.fight([{}, { bot: true }], 0, true), null);
    const a2 = make(); assert.ok(a2.adopt(a.export())); await until(() => a2.isFriend(b.pub) && a2.me.pts === 1016, 'Umzug'); a2.close();
    c.ask(a.pub); await until(() => a.state(c.pub) === 'anfrage', 'zweite Anfrage'); a.drop(c.pub); assert.equal(a.state(c.pub), ''); await until(() => c.state(a.pub) === '', 'abgelehnt');
    a.drop(b.pub); assert.equal(a.friends().length, 0); await until(() => b.friends().length === 0 && b.state(a.pub) === '', 'entfernt auf beiden Seiten');
    b.ask(a.pub); a.ask(b.pub); await until(() => a.isFriend(b.pub) && b.isFriend(a.pub), 'wieder befreundet');
    // Freundes-Geist: kommt an, auch wenn der Freund gerade nicht da ist, und nur er kann ihn lesen
    const kerl = { name: 'WOLF', look: FIGHTERS.nala.look, el: 'water', stats: { kraft: 7, leben: 99 }, level: 20, kann: [] }; b.close(); a.geist(kerl); await until(() => a.post.to.includes(b.pub), 'Geist verschickt'); await until(() => [...R.store.values()].some(e => e.tags[0][1].endsWith(':geist:' + b.pub)), 'Geist liegt bereit'); const brief = [...R.store.values()].find(e => e.tags[0][1].includes(':geist:')); assert.ok(!brief.content.includes('WOLF') && brief.content.length < 1900, 'verschlüsselt und klein genug: ' + brief.content.length); a.pool.close();
    b.connect(); await until(() => b.geister()[0]?.who, 'Geist kommt an'); const g = b.geister()[0]; assert.equal(g.name, 'ALI'); assert.equal(g.who.name, 'ALI'); assert.equal(g.who.el, 'water'); assert.equal(g.who.stats.kraft, 7); assert.ok(g.who.stats.leben <= 20 - 7, 'Werte begrenzt'); assert.deepEqual(g.who.look, FIGHTERS.nala.look); assert.equal(c.geister().length, 0);
    a.close(); a.connect(); await until(() => a.healed && !a.working, 'wieder da'); const n = brief.id; a.geist(kerl); await new Promise(r => setTimeout(r, 200)); assert.equal([...R.store.values()].find(e => e.tags[0][1].endsWith(':geist:' + b.pub)).id, n, 'Unverändertes geht nicht noch einmal raus');
    a.geist({ ...kerl, el: 'fire' }); await until(() => b.geister()[0]?.who?.el === 'fire', 'neuer Kämpfer'); b.drop(a.pub); assert.equal(b.geister().length, 0);
  } finally { all.forEach(k => k.close()); globalThis.WebSocket = old; }
});
test('Freunde: wer online ist, sehen nur Freunde, auch mitten im Kampf', async () => {
  const { Da, DA } = await import('../js/net/da.js'), old = globalThis.WebSocket, R = relay(); globalThis.WebSocket = R.WS; const all = [], raw = [], Z = { takt: 20, puls: 60, still: 400, ruhe: 30, nochmal: 100, gruss: 200 };
  try {
    const rings = [], make = (name, on = {}) => { const k = new Konto({ urls: ['ws://a'], box: memory(), on }); k.create(name); const x = { k, o: { s: 'menu', c: '' }, fragen: [] }; x.da = new Da(k, { wo: () => x.o, frage: p => x.fragen.push(p) }, Z); all.push(x); return x; }, a = make('Ali', { ring: c => rings.push(c) }), b = make('Bea'), c = make('Cem');
    b.k.ask(a.k.pub); c.k.ask(b.k.pub); await until(() => a.k.state(b.k.pub) === 'anfrage', 'Anfrage'); a.k.ask(b.k.pub); await until(() => a.k.isFriend(b.k.pub) && b.k.isFriend(a.k.pub), 'befreundet');
    const push = a.k.push.bind(a.k); a.k.push = e => { if (e?.kind === DA) raw.push(e); push(e); }; await until(() => a.da.of(b.k.pub) && b.da.of(a.k.pub), 'sehen sich'); assert.equal(a.da.of(b.k.pub).s, 'menu'); assert.equal(b.da.of(c.k.pub), null, 'nur angefragt zählt nicht'); assert.equal(c.da.online().length, 0);
    a.k.on.busy = () => true; b.o = { s: 'welt', c: 'ABC234' }; await until(() => a.da.of(b.k.pub)?.c === 'ABC234', 'neuer Ort, obwohl A kämpft'); assert.ok(raw.length && !raw.some(e => e.content.includes('ABC234') || e.content.includes('welt')), 'verschlüsselt'); assert.ok(![...R.store.values()].some(e => e.kind === DA), 'nichts bleibt liegen');
    b.da.fragen(a.k.pub); await until(() => a.fragen.length, 'möchte mitspielen'); assert.equal(a.fragen[0], b.k.pub); await b.k.invite(a.k.pub, 'ABC234'); await until(() => rings.length, 'Einladung mitten im Kampf'); assert.equal(rings[0].name, 'BEA');
    const alt = raw.at(-1); await a.da.hoer({ ...alt, pubkey: c.k.pub }); assert.equal(a.da.of(c.k.pub), null, 'unter fremdem Namen'); await a.da.hoer({ pubkey: b.k.pub, content: '{' });
    b.da.schalten(); await until(() => !a.da.of(b.k.pub), 'unsichtbar'); assert.equal(b.da.online().length, 0); await a.da.hoer(alt); await new Promise(r => setTimeout(r, 150)); assert.equal(a.da.of(b.k.pub), null, 'bleibt unsichtbar, Altes zählt nicht noch einmal'); b.da.schalten(); await until(() => a.da.of(b.k.pub), 'wieder da');
    b.da.close(); await until(() => !a.da.of(b.k.pub), 'ohne Lebenszeichen nicht mehr online');
  } finally { all.forEach(x => { x.da.close(); x.k.close(); }); globalThis.WebSocket = old; }
});
test('Spielerkonto: Unsinn wird abgewiesen oder begrenzt', () => {
  assert.equal(cleanAccount(null), null); assert.equal(cleanAccount({ d: 'xyz' }), null); assert.equal(cleanAccount({ d: '0'.repeat(64) }), null); const o = cleanAccount({ d: '1'.repeat(64), name: '<b>Ali</b>', pts: 1e9, won: -5, rel: { x: { s: 'yes' }, ['a'.repeat(64)]: { s: 'yes', at: 'q' }, ['b'.repeat(64)]: { s: 'böse' } } });
  assert.equal(o.name, 'BALIB'); assert.equal(o.pts, 4000); assert.equal(o.won, 0); assert.equal(Object.keys(o.rel).length, 1); assert.equal(codeOf('f'.repeat(64)), '99999999');
});
test('Sicherungslink nimmt das Spielerkonto mit', () => { const k = { d: '1'.repeat(64), name: 'ALI', pts: 1200 }, s = P.fromCode(P.toCode(k)); assert.equal(s.konto.pts, 1200); });
test('Feste Kämpfer: verschiedene Werte, gleiche Kampfkraft, online nicht fälschbar', async () => {
  const { FIXED, TEMPLATES, statsOf } = await import('../js/data/fighters.js'), { cleanWho } = await import('../js/net/room.js'), seen = new Set();
  for (const id of FIXED) {
    const f = TEMPLATES[id]; assert.equal(K.powerOf(f), 100, id); assert.equal(f.stats, undefined); seen.add(JSON.stringify(f.typ));
    const w = cleanWho(JSON.parse(JSON.stringify(cleanWho({ name: f.name, look: f.look, typ: id, stats: { kraft: 10 } })))); assert.deepEqual(w.stats, f.typ); assert.equal(w.typ, id);
    const s = createState({ p1: { id, el: 'fire', stats: statsOf(f) }, p2: { id: 'nala', el: 'fire' } }); assert.equal(s.f[0].maxHp, Math.round(1000 * (1 + PER_POINT.leben * f.typ.leben))); assert.ok(Math.abs(s.f[0].mSpeed - 1 - PER_POINT.tempo * f.typ.tempo) < 1e-9);
  }
  assert.equal(seen.size, 3); assert.equal(cleanWho({ typ: 'nix', stats: { kraft: -5 } }).stats.kraft, 0);
});

// ---- Freies Training im Box-Gym ----
import { createGym, cleanGym, shell, sceneOf, BAGS, BAG_DOWN } from '../js/sim/fight.js';
const ich = { id: 'riko', el: 'fire', weapon: 'box' }, gegner = n => ['amal', 'rito', 'bobo'].slice(0, n).map(id => ({ id, el: 'water', weapon: 'box' }));
const amSack = (o = {}) => { const s = createGym({ me: ich, limit: false, ...o }), [x, z] = BAGS[0]; s.f[0].x = x - .85; s.f[0].z = z; return s; };
test('Training: am Boxsack reißt eine lange Kombo nicht ab, er bleibt hängen', () => {
  const s = amSack({ fill: 0 }); let best = 0, free = 0; for (let t = 0; t < 1200; t++) { step(s, t % 2 ? IN.PUNCH : 0); best = Math.max(best, s.combo[0].hits); free += s.events.filter(e => e.type === 'free' || e.ko).length; }
  const b = s.f[s.f[0].tg]; assert.ok(b.bag); assert.ok(best >= 30, 'Kombo ' + best); assert.equal(free, 0); assert.deepEqual([b.x, b.z, b.y], [...BAGS[0], 0]); assert.equal(s.f[0].hp, s.f[0].maxHp); assert.ok(s.f[0].energy >= 200, 'Treffer laden Energie');
});
for (const fill of [1, 2, 3]) test(`Training: Spezialangriff Stufe ${fill} am Boxsack, danach hängt wieder einer`, () => {
  const s = amSack({ fill }), b = s.f[1]; let cine = null, hits = 0; for (let t = 0; t < 700; t++) { step(s, t === 3 ? IN.SPECIAL : 0); for (const e of s.events) { if (e.type === 'cine') cine = e; hits += +(e.type === 'hit'); } }
  assert.equal(cine?.level, fill); assert.equal(cine.to, 1); assert.ok(hits > 1); assert.equal(sceneOf(s, 0), null); assert.equal(b.state, 'idle'); assert.deepEqual([b.x, b.z], BAGS[0]); assert.equal(b.hp, b.maxHp); assert.equal(s.f[0].energy, fill * 100); assert.ok(BAG_DOWN[1] > BAG_DOWN[0]);
});
test('Training: Folge am Sack endet mit Spezial', () => { const s = amSack({ fill: 2 }); let flow = false; for (let t = 0; t < 300; t++) { const f = s.f[0]; step(s, t % 2 && !sceneOf(s, 0) ? (f.str >= 1 && f.connected ? IN.SPECIAL : IN.PUNCH) : 0); flow ||= s.events.some(e => e.type === 'cine' && e.flow); } assert.ok(flow); });
test('Training: drei Computer greifen an, ich bin trotzdem nie festgehalten, alles bleibt gültig und wiederholbar', () => {
  const lauf = () => { const s = createGym({ me: ich, crew: gegner(3), act: 'fight', fill: 3, hurt: true, seed: 5 }), N = [1, 2, 3].map(k => npcController('strong', k)); let out = 0, ok = 0, best = 0, hits = 0; for (let t = 0; t < 3600; t++) { step(s, t % 40 === 0 ? IN.PUNCH : t % 611 === 0 ? IN.SPECIAL : 0, ...N.map((n, k) => n.read(s, k + 1)), 0, 0, 0, 0); hits += s.events.filter(e => e.type === 'hit' && e.to === 0).length; if (s.stop || ['cineA', 'cineD', 'duel'].includes(s.f[0].state) || s.f[0].hp <= 0 || s.f[0].state === 'ko') continue; out++; if (STUCK.has(s.f[0].state)) ok = 0; else if (++ok >= 15) out = 0; best = Math.max(best, out); } assert.ok(best < 420, 'fest für ' + best); assert.ok(hits > 10); for (const f of s.f) assert.ok([f.x, f.y, f.z, f.hp, f.energy].every(Number.isFinite)); return JSON.stringify(s); };
  assert.equal(lauf(), lauf());
});
test('Training: Kombo-Grenze gilt für Partner nur auf Wunsch, unendliches Leben füllt auf', () => {
  for (const limit of [true, false]) { const s = createGym({ me: ich, crew: gegner(1), act: 'still', limit, fill: 0, hurt: false }); let free = 0; for (let t = 0; t < 1500; t++) { const [f, o] = s.f, d = distance(f, o); step(s, (d > .9 ? dirBits(o.x - f.x, o.z - f.z) : 0) | ((!limit || f.state !== 'attack') && t % 2 ? IN.PUNCH : 0)); free += s.events.filter(e => e.type === 'free').length; } assert.equal(free > 0, limit, 'frei ' + free); assert.ok(s.f[1].hp > 0); }
});
test('Training mit Freunden: Mitspieler steckt Kombos ein, Spezial spielt keine Szene, ohne Mitspieler ist die Hülle weg', () => {
  const s = createGym({ me: ich, mates: true, fill: 1 }); let hits = 0, cine = 0, sp = 0; for (let t = 0; t < 400; t++) { shell(s, { id: 4, x: .85, z: 0, fx: -1, fz: 0 }); step(s, t === 300 ? IN.SPECIAL : t < 250 && t % 2 ? IN.PUNCH : 0); hits = Math.max(hits, s.combo[0].hits); cine += +!!sceneOf(s, 0); sp += s.events.filter(e => e.type === 'hit' && e.move === 'special' && e.to === 1).length; }
  assert.ok(hits > 8, 'Kombo ' + hits); assert.equal(cine, 0); assert.equal(sp, 1); shell(s, null); step(s, 0); assert.ok(s.f[0].tg !== 1);
});
test('Training: Spezialangriffe der Computer am Sack halten mich nicht auf', () => {
  const s = createGym({ me: ich, crew: gegner(1), act: 'bag', fill: 0 }); s.f[1].energy = 300; let seen = 0, moved = 0; for (let t = 0; t < 400; t++) { const x = s.f[0].x; step(s, dirBits(t % 80 < 40 ? 1 : -1, 0), t % 2 ? IN.SPECIAL : 0); if (sceneOf(s, 1) && !sceneOf(s, 0)) { seen++; moved += +(s.f[0].x !== x); } }
  assert.ok(seen > 40, 'Szene ' + seen); assert.ok(moved > seen * .7, moved + ' von ' + seen);
});
import { GymBots, BOT } from '../js/net/gymbots.js';
test('Raum-Gym: Computer greifen den nächsten Menschen an, wehren sich, boxen auf Wunsch am Sack und bleiben im Feld', () => {
  const crew = gegner(3).map(p => ({ ...p, weapon: 'faust' })), pilots = l => crew.map((_, k) => npcController(l, k + 1)), mensch = { id: 0, x: 0, y: 0, z: 0, fx: 1, fz: 0, state: 'idle', sf: 0, move: null }, weit = { ...mensch, id: 3, x: -5, z: 2 };
  const lauf = () => { const B = new GymBots(crew, pilots('strong'), 'fight', 4), hits = {}; for (let t = 0; t < 1500; t++) B.step([mensch, weit], (to, h, from) => { assert.ok(MOVES[h.move] && from > BOT); hits[to] = (hits[to] || 0) + 1; }); for (const b of B.list) { const f = b.st.f[0]; assert.ok(Math.abs(f.x) <= FIELD.x + .01 && Math.abs(f.z) <= FIELD.z + .01); } return hits; };
  const h = lauf(); assert.ok(h[0] > 10, JSON.stringify(h)); assert.deepEqual(h, lauf());
  const B = new GymBots(crew.slice(0, 1), [{ read: () => 0 }], 'still', 1); B.step([mensch], () => {}); const e = B.shove(BOT + 1, { move: 'faust_jab', fx: 1, fz: 0 }); assert.equal(e.type, 'hit'); assert.equal(B.list[0].st.f[0].state, 'hit'); assert.equal(B.shove(5, { move: 'faust_jab', fx: 1, fz: 0 }), undefined);
  { const q = B.list[0].st.f[0], v = [q.state, q.sf]; q.state = 'flip'; q.sf = 2; assert.equal(B.shove(BOT + 1, { move: 'faust_jab', fx: 1, fz: 0 }), undefined, 'Ausweichen gilt auch im Gym'); [q.state, q.sf] = v; }
  let frei = 0; for (let t = 0; t < 600; t++) { B.step([mensch], () => {}); if (t % 12 === 0) frei += +(B.shove(BOT + 1, { move: 'faust_jab', fx: 1, fz: 0 })?.type === 'free'); } assert.ok(frei > 0, 'reißt sich los');
  const S = new GymBots(crew, pilots('medium'), 'bag', 2); let sack = 0; for (let t = 0; t < 900; t++) { S.step([mensch], () => assert.fail('am Sack niemanden schlagen')); for (const b of S.list) sack += b.st.events.filter(q => q.type === 'hit' && b.st.f[q.to]?.bag).length; } assert.ok(sack > 10, 'Sack ' + sack);
});
test('Training: kaputte Einstellungen werden bereinigt', () => { assert.deepEqual(cleanGym({ crew: 9, act: 'x', fill: -1, arms: 7 }), cleanGym(null)); assert.equal(cleanGym({ crew: 2 }).crew, 2); });

test('Ausweichen: Salto nach hinten oder Sprung zur Seite, kurz unberührbar, danach offen', () => {
  let s = fresh(1); run(s, 40, [[2, IN.DODGE]]); assert.ok(s.f[0].x < -1.5 && Math.abs(s.f[0].z) < .01, 'nach hinten'); assert.equal(s.f[0].state, 'idle');
  s = fresh(1); run(s, 40, [[2, IN.DODGE | RIGHT]]); assert.ok(Math.abs(s.f[0].z) > .8, 'nach vorn gelenkt: seitlich an ihm vorbei'); s = fresh(1); run(s, 40, [[2, IN.DODGE | LEFT]]); assert.ok(s.f[0].x < -1.5, 'nach hinten gelenkt');
  s = fresh(1); run(s, 40, [[2, IN.DODGE], [6, DEEP, 4]]); assert.ok(s.f[0].z < -.8, 'erst springen, dann zur Seite ziehen'); s = fresh(1); run(s, 40, [[2, IN.DODGE], [14, DEEP, 4]]); assert.ok(s.f[0].x < -1.3, 'zu spät gezogen bleibt ein Salto');
  for (const [d, q] of [[DEEP, -1], [dirBits(0, 1), 1]]) { s = fresh(1); run(s, 40, [[2, IN.DODGE | d]]); assert.ok(s.f[0].z * q > .8, 'zur Seite'); }
  s = fresh(1); run(s, 3 + FLIP.free + 3, [[2, IN.DODGE]]); s.f[1].x = s.f[0].x + .9; s.f[1].state = 'attack'; s.f[1].move = 'jab'; s.f[1].sf = 4; s.f[1].fx = -1; s.f[1].fz = 0; s.f[1].connected = false; const ev = run(s, 4); assert.deepEqual(hits(ev), ['jab']);
});
test('Ausweichen kostet Ausdauer und lässt sich nicht endlos wiederholen', () => {
  const s = fresh(3); let n = 0, free = 0; for (let t = 0; t < 600; t++) { step(s, t % 2 ? IN.DODGE : 0, 0); n += s.events.filter(e => e.type === 'flip').length; if (s.f[0].state === 'flip' && s.f[0].sf < FLIP.free) free++; } assert.ok(n >= 3 && n <= 11, n + ' Mal'); assert.ok(free < 200, free + ' von 600 Schritten unberührbar');
});
test('Jedem Angriff mit Warnzeichen kann man nach dem Zeichen noch ausweichen, jedem weißen reicht Block', () => {
  const act = { ukick: IN.KICK | IN.UP | DEEP, upunch: IN.PUNCH | IN.UP | DEEP, sweep: IN.KICK | LOW, bkick: IN.KICK | LEFT, upper: IN.PUNCH | LOW, throw: 0 };
  for (const [id, k] of Object.entries(act)) for (const late of [3, 8]) {
    const mine = id === 'throw' ? [[0, IN.BLOCK, 4], [2, IN.PUNCH]] : [[2, k]]; let s = fresh(.9), ev = run(s, 70, mine, [[2 + late, IN.DODGE]]); assert.deepEqual(hits(ev), [], id + ' nach ' + late); assert.ok(ev.some(e => e.type === 'evade' && e.who === 1), id);
    if (warnOf(MOVES[id]) === 'block') { s = fresh(.9); ev = run(s, 70, mine, [[2 + late, IN.BLOCK, 40]]); assert.deepEqual(hits(ev), [], id); assert.ok(ev.some(e => e.type === 'block' || e.type === 'parry'), id); }
  }
  assert.equal(warnOf(MOVES.jab), null); assert.equal(warnOf(MOVES.throw), 'dodge'); assert.equal(warnOf(MOVES.faust_upunch), 'dodge');
});
test('Nach geglücktem Ausweichen ist man früher wieder frei', () => {
  const s = fresh(.9); run(s, 9 + FLIP.free + 6, [[9, IN.DODGE]], [[2, IN.KICK | IN.UP | DEEP]]); assert.equal(s.f[0].evade, true); assert.ok(s.f[0].state !== 'flip'); const t = fresh(.9); run(t, 9 + FLIP.free + 6, [[9, IN.DODGE]]); assert.equal(t.f[0].state, 'flip');
});
test('In Folgen wird nicht zusätzlich ausgeholt', () => { const s = fresh(.9), ev = run(s, 80, [[2, IN.PUNCH], [12, IN.KICK], [26, IN.PUNCH]]); assert.deepEqual(hits(ev), ['jab', 'knee', 'upper']); assert.ok(!ev.some(e => e.type === 'tell')); });
test('Tutorial: jede Übung hat eine eigene Kennung, höchstens 8 Zeichen, und Text', () => { assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length); for (const l of LESSONS) { assert.ok((l.pc || l.text).length < 125, l.id); assert.ok(/^[a-z0-9]{2,8}$/.test(l.id) && l.text.length > 20 && l.text.length < 125, l.id + ' ' + l.text.length); } });
test('Regel 1: Block stoppt Schläge, Griff knackt Block, schneller Schlag stoppt Griff', () => {
  const grab = [[0, IN.BLOCK, 4], [2, IN.PUNCH]]; let ev = run(fresh(.9), 60, [[2, IN.PUNCH]], [[0, IN.BLOCK, 60]]); assert.deepEqual(hits(ev), []);
  ev = run(fresh(.9), 90, grab, [[0, IN.BLOCK, 90]]); assert.deepEqual(hits(ev), ['throw']);
  for (const w of ['faust', 'box', 'schwert', 'hammer', 'stab', 'bogen']) for (const late of [2, 5, 8]) { const s = fresh(.9); s.f[1].weapon = w; ev = run(s, 60, grab, [[3 + late, IN.PUNCH]]); assert.equal(ev.find(e => e.type === 'hit')?.who, 1, w + late); assert.ok(!hits(ev).includes('throw')); }
});
test('Regel 2: im letzten Moment ausgewichen gibt einen freien Konter', () => {
  const heavy = [[2, IN.KICK | IN.UP | DEEP]]; let s = fresh(.9); s.f[0].kont = 999; let ev = run(s, 90, [[20, IN.DODGE], [38, IN.KICK]], heavy); assert.ok(ev.some(e => e.type === 'evade' && e.perfect && !e.konter), 'perfekt'); assert.deepEqual(hits(ev), ['kick'], 'auch ohne Konter-Moment ist er offen'); assert.equal(s.f[0].hp, 1000);
  s = fresh(.9); ev = run(s, 60, [[8, IN.DODGE]], heavy); assert.ok(ev.some(e => e.type === 'evade' && !e.perfect), 'zu früh ist nicht perfekt');
});
test('Regel 3: wer nur blockt, wird müde, bleibt aber bis zum Treffer gedeckt', () => {
  const s = fresh(3); run(s, 80, [[0, IN.BLOCK, 80]]); assert.equal(s.f[0].guard, 100); run(s, 900, [[0, IN.BLOCK, 900]]); assert.ok(Math.abs(s.f[0].guard - TIRE.low) < .01); assert.equal(s.f[0].state, 'block'); run(s, 260); assert.equal(s.f[0].guard, 100);
});
test('Regel 4: starker Schlag daneben macht länger offen, schneller nicht', () => {
  const free = (k, gap) => { const s = fresh(gap); s.f[0].fx = 1; let t = 0; step(s, k, 0); do { step(s, 0, 0); t++; } while (s.f[0].state === 'attack'); return t; }; const m = MOVES.bkick, j = MOVES.jab;
  assert.ok(heavyOf(m) && !heavyOf(j)); assert.ok(free(IN.KICK | LEFT, 2.5) > m.tell + m.start + m.active + m.rec + 10); assert.ok(free(IN.PUNCH, 2.5) <= j.start + j.active + j.rec + 1);
});

// ---- Minispiel Sandsack-Rekord ----
import { SACK, newSack, sackStep, cleanSack } from '../js/sim/sandsack.js';
const sackLauf = (read, fill = 0) => { const s = amSack({ fill }), g = newSack(), log = []; for (let t = 0; t < 6000 && !g.done; t++) { step(s, read(t, s)); const w = sackStep(g, s); if (w) log.push(w); } return { g, log, s }; };
test('Sandsack-Rekord: nur Hämmern bringt fast nichts, Abwechslung viel, nach 30 Sekunden ist Schluss', () => {
  const mash = sackLauf(t => t % 2 ? IN.PUNCH : 0); assert.ok(mash.g.done); assert.ok(mash.g.best <= 4, 'Hämmern ' + mash.g.best); assert.ok(mash.log.includes('same'));
  const plan = [IN.PUNCH, IN.PUNCH, IN.PUNCH, IN.KICK, IN.KICK, IN.KICK, IN.PUNCH, IN.KICK, IN.PUNCH]; let n = 0; const mix = sackLauf((t, s) => { const f = s.f[0]; if (t % 2 || s.stop) return 0; if (f.state === 'attack' ? f.connected && !f.buf : f.state === 'idle') return plan[n++ % plan.length]; return 0; });
  assert.ok(mix.g.best >= 10, 'Abwechslung ' + mix.g.best); assert.equal(mix.log.at(-1), 'end'); assert.equal(sackStep(mix.g, mix.s), null);
});
test('Sandsack-Rekord: Spezial zählt drei Treffer je Stufe, eine Pause beendet die Kombo, ohne Treffer läuft keine Uhr', () => {
  for (const lv of [1, 2, 3]) { const { log, g } = sackLauf(t => t === 3 ? IN.SPECIAL : 0, lv); assert.ok(log.includes('finish')); assert.equal(g.best, SACK.finish * lv); assert.ok(log.includes('lost')); }
  const g = newSack(), s = amSack(); for (let t = 0; t < 300; t++) { step(s, 0); sackStep(g, s); } assert.equal(g.t, 0); assert.equal(cleanSack('x'), 0); assert.equal(cleanSack(1e9), SACK.max);
});
test('Sandsack-Rekord: eigene Rangliste, fremde Zahlen werden begrenzt, alte Karten gehen weiter', () => {
  const k = new Konto({ box: { getItem: () => null, setItem() {} }, urls: [] }); assert.equal(k.sack(5), false); k.create('Omar'); assert.equal(k.sack(12), true); assert.equal(k.sack(9), false);
  k.cards.set('a', { pub: 'a', name: 'ALI', pts: 1000, won: 0, lost: 0, sack: 30 }); k.cards.set('b', { pub: 'b', name: 'BEN', pts: 1000, won: 0, lost: 0 }); assert.deepEqual(k.sackRanking(true).map(c => c.name), ['ALI', 'OMAR']); assert.deepEqual(k.sackRanking(false).map(c => c.name), ['OMAR']); k.close();
});
const glow = (weapon, el = 'fire') => { const s = createState({ p1: { id: 'riko', el, weapon }, p2: { id: 'bobo', el } }); s.f[0].x = -.45; s.f[1].x = .45; s.f[0].power = 480; return s; };
const BIG = [[2, IN.PUNCH | IN.UP | DEEP]];
test('Aura + Waffe: großer Schlag entlädt das Element, kostet Aura und trifft härter', () => {
  for (const w of ['schwert', 'hammer', 'stab', 'bogen', 'box']) {
    const a = glow(w), ev = run(a, 60, BIG), hit = ev.find(e => e.type === 'hit'), b = glow(w); b.f[0].power = SURGE.cost; const plain = run(b, 60, BIG).find(e => e.type === 'hit');
    assert.ok(hit?.surge, w); assert.equal(ev.filter(e => e.type === 'wave').length, 1, w); assert.ok(a.f[0].power <= 480 - SURGE.cost - 20, w); assert.ok(!plain.surge, w); assert.ok(hit.dmg - plain.dmg >= SURGE.dmg, w + ' ' + hit.dmg + ' ' + plain.dmg);
  }
});
test('Aura + Waffe: Fäuste, Tritte und schnelle Schläge entladen nichts', () => {
  for (const [w, sc] of [['faust', BIG], ['schwert', [[2, IN.PUNCH]]], ['schwert', [[2, IN.KICK | LEFT]]]]) assert.ok(!run(glow(w), 60, sc).some(e => e.type === 'surge'), w);
});
test('Aura + Waffe: alle Elemente gleich stark, höchstens fünf je Dose, auch daneben kostet es', () => {
  const dmg = ['fire', 'water', 'earth', 'bolt', 'dark'].map(el => run(glow('schwert', el), 60, BIG).find(e => e.type === 'hit').dmg); dmg[2] = Math.round(dmg[2] / ROLLE.earth.hurt); assert.equal(new Set(dmg).size, 1, dmg.join());
  const s = glow('schwert'); let n = 0; for (let k = 0; k < 9; k++) { s.f[0].x = -.45; s.f[1].x = .45; s.f[1].safe = 99; n += run(s, 58, [[2, IN.PUNCH | IN.UP | DEEP]]).filter(e => e.type === 'surge').length; } assert.ok(n >= 2 && n <= 5, String(n));
});
test('Aura + Waffe: Block und Ausweichen helfen, niemand wird festgehalten', () => {
  for (const w of ['schwert', 'hammer', 'stab', 'box']) { const s = glow(w), ev = run(s, 60, BIG, [[0, IN.BLOCK, 60]]); assert.equal(s.f[1].hp, 1000, w); assert.ok(ev.some(e => e.type === 'block'), w); }
  const s = glow('schwert'), at = MOVES.schwert_upunch.start + 2 - 2; const ev = run(s, 60, BIG, [[at, IN.DODGE]]); assert.equal(s.f[1].hp, 1000); assert.ok(ev.some(e => e.type === 'evade'));
});

// ---- Minispiel Straßenkampf Moabit ----
import { createMission, STREETS, TASKS, MISSION, GANG, KREIS, EILE, mischen, streetOf, foesLeft, paketeDa, zeitDa } from '../js/sim/mission.js';
import { PUNKTE, LAENGE, BREIT, aufRoute, punkt } from '../js/sim/route.js';
import { raus as ausWand, strasseBei } from '../js/sim/karte.js';
import { missionController } from '../js/sim/controllers.js';
const kumpel = n => ['fire', 'water', 'bolt', 'earth'].slice(0, n).map(el => ({ id: 'riko', el, weapon: 'schwert' }));
const strasse = (n, seed, level = 'strong', max = 60 * 60 * 12, look = () => {}) => { const s = createMission({ team: kumpel(n), seed }), C = s.f.map((_, i) => missionController(seed * 11 + i, level)); let t = 0; for (; t < max && s.phase !== 'done'; t++) { step(s, ...C.map((c, i) => c.read(s, i))); look(s, t); } return [s, t]; };
const zur = (n, k, art, seed = 1) => { const s = createMission({ team: kumpel(n), seed }), S = STREETS[k]; s.q.stage = k; s.q.phase = 'weg'; s.q.jagd = 9; if (art) s.q.plan[k] = art; s.f.slice(0, n).forEach((f, i) => { f.x = S.x + i * .9; f.z = S.z; }); step(s); step(s); assert.equal(s.q.phase, 'fight'); return s; }; // gleich zur Etappe k
test('Route: führt über die echten Straßen, nie durch ein Haus, jede Etappe hat Platz', () => {
  assert.ok(LAENGE > 500 && LAENGE < 750); for (let d = 0; d <= LAENGE; d += .5) { const p = punkt(d), f = { x: p.x, y: 0, z: p.z }; assert.equal(ausWand(f), null, `Hindernis auf der Route bei ${Math.round(p.x)}/${Math.round(p.z)}`); }
  for (const [x, z, n] of [[-37, -120, 'Jonasstraße'], [-15, 110, 'Krefelder Straße'], [60, 304.5, 'Bundesratufer']]) assert.equal(strasseBei(x, z), n); let d = 0; for (const S of STREETS) { assert.ok(S.d > d + 20); d = S.d; assert.ok(aufRoute(S.x, S.z).q < 3); let frei = 0; for (let a = 0; a < 24; a++) for (const r of [.4, .8]) frei += !ausWand({ x: S.x + Math.cos(a / 12 * Math.PI) * S.r * r, y: 0, z: S.z + Math.sin(a / 12 * Math.PI) * S.r * r }); assert.ok(frei > 38, `${S.name}: nur ${frei} von 48 Stellen frei`); } assert.equal(PUNKTE.length, new Set(PUNKTE.map(String)).size);
});
test('Straßenkampf: zwei Freunde kommen durch, gleiche Eingaben ergeben denselben Lauf', () => {
  const seen = new Set(), a = strasse(2, 3, 'boss', undefined, s => { seen.add(s.q.stage); s.f.forEach((f, i) => { if (f.out) return; assert.ok([f.x, f.y, f.z, f.hp].every(Number.isFinite)); assert.ok(aufRoute(f.x, f.z).q < BREIT + 2.5, 'neben der Route'); }); assert.ok(s.f.filter((f, i) => i >= 2 && !f.out).length <= 3); }), b = strasse(2, 3, 'boss');
  assert.equal(a[0].phase, 'done'); assert.equal(JSON.stringify(a[0]), JSON.stringify(b[0])); assert.ok(a[0].q.kills > 3); assert.ok(seen.size > 1); assert.ok(JSON.parse(JSON.stringify(a[0])).q);
});
test('Straßenkampf: Jeder Lauf ist anders gemischt, gleicher Startwert ergibt denselben, alles kommt vor', () => {
  const arten = new Set(), jagd = new Set(), laeufe = new Set(); for (let k = 0; k < 400; k++) {
    const seed = Math.floor(k * 10737418.23), m = mischen(seed); assert.deepEqual(m, mischen(seed)); assert.deepEqual(createMission({ team: kumpel(2), seed }).q.plan, m.plan); laeufe.add(m.plan + '/' + m.jagd); jagd.add(m.jagd);
    assert.equal(m.plan.length, STREETS.length); assert.equal(new Set(m.plan.slice(0, 4)).size, 4); assert.ok(m.plan.every(a => a in TASKS)); assert.ok(STREETS[m.jagd].dieb); assert.ok(m.plan[m.jagd] !== 'halten'); m.plan.slice(0, 4).forEach((a, i) => arten.add(a + i)); m.who.forEach((w, i) => { assert.equal(new Set(w).size, 3); assert.equal(w[0] === 'baron', i === 4); for (const g of w) assert.ok(GANG[g]); });
  }
  assert.equal(arten.size, 19); assert.equal(jagd.size, 3); assert.ok(laeufe.size > 120, laeufe.size + ' verschiedene Läufe');
});
test('Straßenkampf: Jede Aufgabe ist an jeder Etappe zu schaffen', () => {
  for (let k = 0; k < 4; k++) for (const art of Object.keys(TASKS)) for (const n of [1, 4]) {
    const s = zur(n, k, art, k * 7 + 3), C = s.f.map((_, i) => missionController(k * 31 + i, 'strong')); assert.equal(streetOf(s).art, art); for (const p of s.q.pakete) assert.ok(ausWand({ x: p.x, y: 0, z: p.z }) === null && Math.hypot(p.x - STREETS[k].x, p.z - STREETS[k].z) < STREETS[k].r, 'Paket ' + STREETS[k].name);
    let t = 0; for (; t < 60 * 180 && s.q.phase === 'fight'; t++) { for (const f of s.f.slice(0, n)) if (f.hp > 0) f.hp = f.maxHp; step(s, ...C.map((c, i) => c.read(s, i))); } assert.equal(s.q.phase, 'weg', `${STREETS[k].name} ${art} zu ${n}: ${JSON.stringify(s.q)}`);
  }
});
test('Straßenkampf: Fällt der Boss der Bande, ist Schluss. Läuft die Zeit ab, kommen zwei dazu, aber nur einmal', () => {
  const um = f => { f.hp = 0; f.state = 'ko'; f.sf = 0; }; let s = zur(1, 1, 'chef'); assert.ok(s.f[1].chief && s.f[1].maxHp > s.f[2].maxHp * 1.6); um(s.f[2]); for (let t = 0; t < 90; t++) { s.f[0].hp = 900; step(s); } assert.equal(s.q.phase, 'fight'); um(s.f[1]); for (let t = 0; t < 90; t++) { s.f[0].hp = 900; step(s); } assert.equal(s.q.phase, 'weg');
  s = zur(1, 0, 'eile'); const vor = foesLeft(s); assert.ok(zeitDa(s) > 60 * 30); let n = 0; for (let t = 0; t < 60 * 60; t++) { s.f[0].hp = 900; s.f[0].safe = 9; step(s); n += s.events.filter(e => e.type === 'spaet').length; } assert.equal(n, 1); assert.equal(foesLeft(s), vor + EILE.mehr);
});
test('Straßenkampf: Freunde treffen einander nicht, Gegner einander auch nicht', () => {
  const s = zur(3, 0, 'kampf'), S = STREETS[0]; assert.equal(foesLeft(s), S.count + 4);
  s.f.forEach((f, i) => { if (i) { f.x = S.x + (i < 3 ? -.9 : 5); f.z = S.z + (i < 3 ? .2 * i : i - 3); } else { f.x = S.x - 1.7; f.z = S.z; } }); s.f[0].fx = 1; s.f[0].fz = 0; for (let t = 0; t < 60; t++) step(s, t % 8 < 2 ? IN.PUNCH : 0); assert.deepEqual([s.f[1].hp, s.f[2].hp], [s.f[1].maxHp, s.f[2].maxHp]);
});
test('Straßenkampf: Freunde helfen einander auf, allein steht man zweimal wieder auf, sonst ist Schluss', () => {
  const live = n => { const s = zur(n, 0, 'kampf', 2); s.f.forEach((f, i) => { if (i >= n) { f.x = STREETS[0].x + 6; f.z = STREETS[0].z; f.state = 'ko'; f.sf = -9999; f.hp = 0; } }); return s; }, fall = f => { f.hp = 0; f.state = 'ko'; f.sf = 0; };
  let s = live(2); fall(s.f[0]); s.f[1].x = s.f[0].x + .9; s.f[1].z = s.f[0].z; const ev = []; for (let t = 0; t < 130; t++) { step(s); ev.push(...s.events); } assert.ok(s.f[0].hp > 0 && s.f[0].hp <= s.f[0].maxHp * .4 + 1); assert.ok(ev.some(e => e.type === 'helped' && e.who === 0));
  s = live(1); assert.equal(s.q.lives, 2); s.q.lives = 1; fall(s.f[0]); for (let t = 0; t < 160; t++) step(s); assert.ok(s.f[0].hp > 0); assert.equal(s.q.lives, 0); fall(s.f[0]); for (let t = 0; t < 400; t++) step(s); assert.equal(s.phase, 'done'); assert.equal(s.winner, 1);
});
test('Straßenkampf: die ganze Route der Reihe nach, am Ende gewinnen alle', () => {
  const s = createMission({ team: kumpel(1), seed: 4 }), seen = []; Object.assign(s.q, { plan: ['eile', 'pakete', 'halten', 'chef', 'kampf'], jagd: 3 }); const ev = new Set(), c = missionController(5); for (let t = 0; t < 40000 && s.phase !== 'done'; t++) { if (s.q.phase === 'fight') for (const f of s.f.slice(1)) if (!f.out && f.hp > 0) { f.hp = 0; f.state = 'ko'; f.sf = 0; } s.f[0].hp = Math.max(s.f[0].hp, 500); step(s, c.read(s, 0)); for (const e of s.events) { ev.add(e.type); if (e.type === 'street') seen.push(e.n); } }
  assert.deepEqual(seen, STREETS.map((_, k) => k)); assert.equal(s.phase, 'done'); assert.equal(s.winner, 0); for (const e of ['dieb', 'paket', 'cleared']) assert.ok(ev.has(e), e); assert.ok(ev.has('erwischt') || ev.has('entkommen'));
});
test('Straßenkampf: Pakete liegen frei und brauchen einen Moment, der Platz zählt nur im Kreis', () => {
  let s = zur(1, 1, 'pakete'); assert.equal(paketeDa(s), 5); for (const p of s.q.pakete) assert.equal(ausWand({ x: p.x, y: 0, z: p.z }), null); const ruhig = s => s.f.slice(1).forEach(f => { if (!f.out) { f.hp = 0; f.state = 'ko'; f.sf = 0; } }); const p = s.q.pakete[0]; for (let t = 0; t < 60; t++) { ruhig(s); s.f[0].x = p.x; s.f[0].z = p.z; step(s); if (t === 20) assert.equal(paketeDa(s), 5); } assert.equal(paketeDa(s), 4);
  s = zur(1, 2, 'halten'); for (let t = 0; t < 100; t++) { ruhig(s); s.f[0].x = STREETS[2].x + KREIS.r + 1; s.f[0].z = STREETS[2].z; step(s); } const war = s.q.halt; assert.ok(war <= 3); for (let t = 0; t < 100; t++) { ruhig(s); s.f[0].x = STREETS[2].x; s.f[0].z = STREETS[2].z; step(s); } assert.ok(s.q.halt > war + 90);
});
test('Straßenkampf: Der Dieb lässt sich einholen, sonst warten am Ende zwei mehr', () => {
  for (const k of [1, 3, 4]) { const lauf = still => { const s = createMission({ team: kumpel(1), seed: 6 }), c = missionController(3), S = STREETS[k]; s.q.stage = k; s.q.jagd = k; s.q.plan[k] = 'kampf'; s.q.phase = 'weg'; const p = punkt(S.dieb.d - 4); s.f[0].x = p.x; s.f[0].z = p.z; let t = 0; for (; t < 6000 && s.q.phase !== 'fight'; t++) step(s, still && s.q.phase === 'jagd' ? 0 : c.read(s, 0), c.read(s, 1)); return [s, t]; };
  const [a, t] = lauf(false), [b] = lauf(true); assert.equal(a.q.dieb, 2); assert.equal(b.q.dieb, 3); assert.equal(foesLeft(b) - foesLeft(a), 2); assert.ok(t < 60 * 50); console.log(`Dieb ${STREETS[k].name}: Etappe erreicht nach ${Math.round(t / 60)} s`); }
});
test('Straßenkampf: An keiner Etappe kommt man vorbei, auch nicht ganz am Rand der Straße', () => {
  STREETS.forEach((S, n) => [-11, 11].forEach(v => {
    const s = createMission({ team: [{ id: 'riko', el: 'fire' }], seed: 3 }); s.q.stage = n; s.q.phase = 'weg'; s.q.jagd = 9; let sprung = 0, da = 0;
    for (let d = S.d - 25; d < S.d + 30 && s.q.phase === 'weg'; d += .1) { const p = punkt(d); s.f[0].x = p.x - p.fz * v; s.f[0].z = p.z + p.fx * v; step(s, 0); }
    assert.equal(s.q.phase, 'fight', S.name + ' ' + v); for (let k = 0; k < 120; k++) { const f = s.f[0], x = f.x, z = f.z; f.hp = f.maxHp; step(s, 0); if (f.state === 'idle') sprung = Math.max(sprung, Math.hypot(f.x - x, f.z - z)); da = Math.hypot(f.x - S.x, f.z - S.z); } assert.ok(da <= S.r + 1, `${S.name}: ${da} m weg`); assert.ok(sprung < .6, `${S.name}: Sprung ${sprung}`);
  }));
});
test('Straßenkampf: Computer mit Computer, wie weit kommen sie?', () => {
  const out = []; for (const [n, lv] of [[1, 'strong'], [1, 'boss'], [2, 'medium'], [2, 'strong'], [4, 'medium']]) { let w = 0, st = 0, T = 0; for (let k = 1; k <= 4; k++) { const [s, t] = strasse(n, k * 5, lv); assert.equal(s.phase, 'done', 'hängt: ' + JSON.stringify(s.q)); w += +(s.winner === 0); st += s.q.stage + 1; T += t; } out.push(`${n}x ${lv}: ${w}/4, Etappe ${st / 4}, ${Math.round(T / 240)} s`); } console.log('Straßenkampf ' + out.join(' | '));
});

test('Sprüche des Ansagers: kurz, nur bekannte Platzhalter, jedes Element hat welche', () => {
  for (const id of Object.keys(ELEMENTS)) assert.ok(LINES[id]?.length >= 2, id);
  for (const [k, L] of Object.entries(LINES)) for (const x of L) { assert.ok(x.length <= 46, `${k}: ${x}`); assert.ok(!/[{}]/.test(x.replace(/\{[absn]\}/g, '')), x); }
});
test('Tipps: kurze Texte, nur Tasten, die es gibt', async () => {
  const { TIPS } = await import('../js/data/tips.js'), { KEY } = await import('../js/ui/coach.js'); assert.ok(TIPS.length >= 15);
  for (const q of TIPS) { assert.ok(q.t.length <= 78, q.t); for (const k of q.k) for (const p of k.split('+')) assert.ok(p in KEY, p); }
});
test('Musik: jedes Lied ist spielbar, die Töne passen zum Akkord', async () => {
  const { LIEDER, LEITER, GITARRE, BASS, SCHLAGZEUG, WIRBEL } = await import('../js/data/lieder.js'), { Band } = await import('../js/ui/music.js');
  for (const L of [GITARRE, BASS]) for (const P of Object.values(L)) for (const F of P) F.forEach(([s, l], i) => { assert.ok(s + l <= 16); if (i) assert.ok(s >= F[i - 1][0] + F[i - 1][1]); });
  for (const F of [...Object.values(SCHLAGZEUG).flat(), ...WIRBEL]) for (const z of Object.values(F)) assert.equal(z.length, 16);
  for (const [n, L] of Object.entries(LIEDER)) {
    for (const k of L.ablauf + (L.heiss || '') + (L.auftakt || '')) assert.ok(L.teile[k], n + k); assert.ok(LEITER[L.leiter]); assert.equal(!!L.heiss, ['kampf', 'riese'].includes(L.art)); // nur im Kampf wird es heiß
    for (const [k, T] of Object.entries(L.teile)) {
      assert.ok(T.a.length % 2 === 0); if (T.g) assert.ok(GITARRE[T.g]); if (T.b) assert.ok(BASS[T.b]); if (T.d) assert.ok(SCHLAGZEUG[T.d]); const B = Object.create(Band.prototype); for (const a of T.a) { const A = B.akkord(L, a); assert.equal(A.T[2] - A.T[0], 7, `${n} ${k} ${a}: reine Quinte`); }
      if (!T.l) continue; const alle = new Set(); for (let q = 1; q < 40; q++) { let x = q * 7919; B.r = () => (x = x * 48271 % 2147483647) / 2147483647; const M = B.melodie(L, T); alle.add(JSON.stringify(M)); for (const [s, l, v] of M) { assert.ok(s < T.a.length * 16 && v >= -5 && v <= 21, `${n} ${k} ${v}`); assert.ok(s % 16 + l <= 16, `${n} ${k}: Ton bleibt im Takt`); if (l >= 4) assert.ok(B.akkord(L, T.a[Math.floor(s / 16)]).T.some(t => (v - t) % 12 === 0), `${n} ${k}: langer Ton im Akkord`); } } assert.ok(alle.size > 5, `${n} ${k}: zu wenig Abwechslung`);
    }
  }
});
test('Musik: wechselt mit der Situation, wiederholt sich nicht und setzt nach kurzer Pause fort', async () => {
  const { LIEDER } = await import('../js/data/lieder.js'), { Band } = await import('../js/ui/music.js'); const knoten = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : knoten, set: () => true, apply: () => knoten });
  let x = 5, takte = []; const B = new Band(knoten, knoten, { leicht: true, zufall: () => (x = x * 48271 % 2147483647) / 2147483647 }); B.toene = Object.fromEntries(['git', 'geige', 'klavier', 'chor'].map(k => [k, { fertig: true }])); B.bereit = art => Object.keys(LIEDER).filter(n => LIEDER[n].art === art); B.ton = B.haue = B.setTimeout = () => {}; const takt = B.takt; B.takt = function (X, t, len) { takte.push({ name: X.name, key: X.key, t, len }); return takt.call(this, X, t, len); };
  let t = 0; const spiel = (sek, art, stufe) => { const von = takte.length; for (const e = t + sek; t < e; t += 1 / 30) B.update(art, stufe, t); return takte.slice(von); };
  const w = spiel(600, 'welt', 1), lieder = w.map(q => q.name).filter((n, i, L) => n !== L[i - 1]); assert.ok(new Set(lieder).size === 3 && lieder.length >= 4, lieder.join()); for (let i = 1; i < w.length; i++) if (w[i].name === w[i - 1].name) assert.ok(Math.abs(w[i].t - w[i - 1].t - w[i].len) < 1e-6);
  const war = B.nimm.name; assert.ok(spiel(6, 'kampf', 0).every(q => LIEDER[q.name].auftakt === q.key)); spiel(20, 'kampf', 1); const h = spiel(12, 'kampf', 2); assert.ok(LIEDER[h[3].name].heiss.includes(h.at(-1).key)); assert.equal(B.nimm.heiss, true); spiel(2, 'welt', 1); assert.equal(B.nimm.name, war); // kurzer Kampf: das Lied der Welt geht weiter
  spiel(1, '', 1); assert.equal(B.nimm, null);
});

// ---- Nebenfähigkeiten, Waffen-Spezial, Wegschubsen ----
import { NUDGE } from '../js/sim/fight.js';
import { SIDE_COST, ART_NAMES, ART_MIN, FINALES, SHOTS } from '../js/data/moves.js';
const loaded = (gap, energy = 90) => { const s = fresh(gap); s.f[0].energy = energy; return s; }, SIDES = [['rush', IN.RUSH, 2.4], ['blast', IN.FAR, 3.5], ['quake', IN.QUAKE, 1.7]];
test('Nebenfähigkeiten: treffen, kosten Energie, geben keine zurück, ohne Energie passiert nichts', () => {
  for (const [id, k, gap] of SIDES) { let s = loaded(gap), ev = run(s, 90, [[2, k]]); assert.deepEqual(hits(ev), [id]); assert.equal(s.f[0].energy, 90 - SIDE_COST, id); s = loaded(gap, SIDE_COST - 1); ev = run(s, 90, [[2, k]]); assert.deepEqual(hits(ev), [], id); assert.ok(ev.some(e => e.type === 'poor' && e.who === 0)); assert.equal(s.f[0].energy, SIDE_COST - 1); }
});
test('Nebenfähigkeiten: für jede Waffe und jedes Element gleich stark', () => {
  for (const [id, k, gap] of SIDES) { const D = new Set(); for (const weapon of Object.keys(ART_NAMES)) for (const el of ['fire', 'water', 'dark']) { const s = createState({ p1: { id: 'riko', el, weapon, stil: 'magie' }, p2: { id: 'amal', el } }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; s.f[0].energy = 90; D.add(run(s, 90, [[2, k]]).find(e => e.type === 'hit')?.dmg); } assert.equal(D.size, 1, id + [...D]); }
});
test('Nebenfähigkeiten: Block hält, Ausweichen hilft, über die Druckwelle springt man', () => {
  for (const [id, k, gap] of SIDES) { const s = loaded(gap), ev = run(s, 100, [[2, k]], [[0, IN.BLOCK, 100]]); assert.equal(s.f[1].hp, 1000, id); assert.ok(ev.some(e => e.type === 'block'), id); }
  let s = loaded(1.6), ev = run(s, 90, [[2, IN.QUAKE]], [[16, IN.JUMP, 3]]); assert.deepEqual(hits(ev), []); s = loaded(1.6); ev = run(s, 90, [[2, IN.QUAKE]], [[20, IN.DODGE]]); assert.deepEqual(hits(ev), []);
  let ok = 0; for (let t = 4; t < 26; t++) { s = loaded(2.4); ev = run(s, 90, [[2, IN.RUSH]], [[t, IN.DODGE | DEEP]]); ok += !hits(ev).length; } assert.ok(ok >= 8, 'Sturm seitlich ausgewichen: ' + ok);
});
test('Druckwelle trifft alle im Umkreis genau einmal und stößt sie von mir weg', () => {
  const s = spots(live4(), [0, 0], [1.2, 0], [-6, 5], [-1.1, .6]); s.f[0].energy = 60; const ev = play(s, 60, t => [t === 2 ? IN.QUAKE : 0]).filter(e => e.type === 'hit'); assert.deepEqual(ev.map(e => e.to).sort(), [1, 3]); assert.ok(s.f[1].x > 1.3 && s.f[3].x < -1.2);
});
test('Aus der Luft: Druckwelle wird zum Sturz, Sturm zielt auf den Gegner unten', () => {
  let s = airborne(1.4); s.f[0].energy = 90; let ev = run(s, 120, [[0, 0], [2, IN.QUAKE]]); assert.deepEqual(hits(ev), ['quake']); assert.equal(s.f[0].y, 0); assert.equal(s.f[0].state, 'idle');
  s = airborne(2.2); s.f[0].energy = 90; ev = run(s, 120, [[0, 0], [2, IN.RUSH]]); assert.deepEqual(hits(ev), ['rush']);
});
const golden = (w, gap = 1.2) => { const s = glow(w); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
test('Waffen-Spezial: jede Waffe hat einen, nur mit Aura, verbraucht sie ganz, alle gleich stark', () => {
  const D = new Set(); for (const w of Object.keys(ART_NAMES)) {
    assert.ok(FINALES[w], w); const s = golden(w), ev = run(s, 420, [[2, IN.SPECIAL]]), c = ev.find(e => e.type === 'cine'); assert.equal(c?.art, w); assert.equal(s.f[0].power, 0, w); assert.equal(ev.filter(e => e.type === 'slam').length, 1, w); assert.equal(s.cine, null); for (const f of s.f) assert.ok(f.y === 0 && Math.abs(f.x) <= FIELD.x, w);
    D.add(ev.filter(e => e.type === 'hit').reduce((n, e) => n + e.dmg, 0)); const t = golden(w); t.f[0].power = ART_MIN; assert.ok(!run(t, 60, [[2, IN.SPECIAL]]).some(e => e.type === 'cine'), w + ' ohne Aura');
  } const v = [...D]; assert.ok(Math.max(...v) - Math.min(...v) <= 6, v.join()); assert.ok(Math.min(...v) > 330 && Math.max(...v) < 480, v.join());
});
test('Waffen-Spezial: kostet keine Energie, danach geht wieder der normale Spezial, passt ans Ende einer Folge', () => {
  let s = golden('schwert'); s.f[0].energy = 200; run(s, 300, [[2, IN.SPECIAL]]); assert.ok(s.f[0].energy >= 200); s.f[0].x = -.6; s.f[1].x = .6; s.f[1].safe = 0; s.f[1].state = 'idle'; const ev = run(s, 60, [[2, IN.SPECIAL]]); assert.ok(ev.some(e => e.type === 'cine' && !e.art && e.level === 2));
  s = golden('faust', .9); assert.ok(run(s, 60, [[2, IN.PUNCH], [14, IN.SPECIAL]]).some(e => e.type === 'cine' && e.art === 'faust' && !e.flow));
});
test('Waffen-Spezial: rot angekündigt, Ausweichen und Block retten, daneben ist die Aura weg', () => {
  for (const w of Object.keys(ART_NAMES)) { assert.equal(warnOf(MOVES['art_' + w]), 'dodge'); for (const t of [16, 20]) { const s = golden(w), ev = run(s, 90, [[2, IN.SPECIAL]], [[t, IN.DODGE]]); assert.equal(s.f[1].hp, 1000, w + t); assert.ok(ev.some(e => e.type === 'evade'), w + t); assert.equal(s.f[0].power, 0); } const s = golden(w); run(s, 90, [[2, IN.SPECIAL]], [[0, IN.BLOCK, 90]]); assert.ok(s.f[1].hp < 1000 && s.f[1].hp > 700, w); /* ein Teil geht durch */ }
});
test('Spezialangriff zu viert schiebt Gegner daneben ohne Schaden weg, Partner und Ferne nicht', () => {
  const shot = near => { const s = spots(live4(), [-.7, 0], [.7, 0], [.7, -1.6], near); s.f[0].energy = 100; const ev = play(s, 45, t => [t === 2 ? IN.SPECIAL : 0]); assert.ok(ev.some(e => e.type === 'cine')); return [s, ev.filter(e => e.type === 'nudge').map(e => e.who)]; };
  const [s, w] = shot([.9, 1.5]); assert.deepEqual(w, [3]); assert.equal(s.f[3].hp, s.f[3].maxHp); assert.ok(s.f[3].z > 1.8, String(s.f[3].z)); assert.equal(s.f[3].taken, 0); assert.deepEqual(shot([.9, NUDGE.near + 1])[1], []);
});
test('Online: auch die neuen Knöpfe kommen beim anderen an', () => {
  const mk = () => createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'amal', el: 'fire' } }), a = new Session(mk(), 0), b = new Session(mk(), 1); const all = IN.RUSH | IN.FAR | IN.QUAKE | IN.RISE | IN.SINK; for (let t = 0; t < 6; t++) { a.tick(() => all); b.tick(() => 0); } b.onPacket(0, a.packet()); assert.equal(b.inputs[0].at(-1), all);
});
test('Haltungen: Szenen aller Waffen sind vollständig', () => {
  for (const w of Object.keys(ART_NAMES)) for (let t = 0; t <= 152; t += 4) for (const state of ['cineA', 'cineD']) { const a = poseFor({ state, weapon: w, sf: t, stun: 0, y: 0, vx: 0, vz: 0, fx: 1, fz: 0 }, t, 1, 0, { f: 0, l: 0, el: 'fire', level: 2, fin: w }); assert.ok([...a].every(Number.isFinite), w + state + t); }
});
// ---- Kampfkraft erklären, Talente, Rito ----
import { PER_POINT, TALENT, MAD, newFighter } from '../js/sim/fight.js';
import { calmController } from '../js/sim/controllers.js';
import { grownBy, hurtFor, feed, RITO } from '../js/data/rito.js';
import { extraOf, HANDICAP } from '../js/net/konto.js';
const werte = o => ({ kraft: 0, leben: 0, tempo: 0, energie: 0, ...o }), eigen = o => ({ name: 'A', level: 1, xp: 0, stats: werte(), ...o });
test('Talente: ab 5 und ab 10 Punkten im Kampf spürbar, Texte nennen die echten Werte', () => {
  const duell = (a, b = {}) => { const s = createState({ p1: { id: 'riko', el: 'fire', stats: werte(a) }, p2: { id: 'amal', el: 'fire', stats: werte(b) }, match: true }); s.phase = 'fight'; s.f[0].x = -.45; s.f[1].x = .45; return s; }, T = K.TALENTS;
  for (const [n, st] of [[4, 0], [5, 1], [9, 1], [10, 2]]) { assert.equal(K.talentStage(n), st); assert.equal(duell({ kraft: n }).f[0].tal.kraft, st); }
  assert.deepEqual(TALENT.at, K.TALENT_AT); assert.deepEqual(PER_POINT, Object.fromEntries(Object.entries(K.GAIN).map(([k, v]) => [k, v / 100])));
  for (const n of [1, 2]) { assert.ok(T.kraft[n].includes(`${TALENT.kraft * n * 100} %`)); assert.ok(T.leben[n].includes(`${TALENT.leben * n} Leben`)); assert.ok(T.tempo[n].includes(`${TALENT.tempo * n * 100} %`)); assert.equal(duell({ energie: n * 5 }).f[0].energy, TALENT.energie * n); }
  const block = k => { const s = duell({ kraft: k }); run(s, 24, [[12, IN.PUNCH]], [[0, IN.BLOCK, 40]]); return 100 - s.f[1].guard; }; assert.ok(block(0) > 0); assert.ok(Math.abs(block(10) / block(0) - 1.5) < .01);
  const wut = l => { const s = duell({ leben: l }); s.f[0].hp = 100; step(s, 0, 0); return [s.f[0].hp, s.events.find(e => e.type === 'rage')?.heal]; }; assert.deepEqual(wut(0), [100, 0]); assert.deepEqual(wut(5), [160, 60]); assert.deepEqual(wut(10), [220, 120]);
  const puste = t => { const s = duell({ tempo: t }); step(s, IN.DODGE, 0); return s.f[0].stam; }; assert.ok(puste(10) > puste(5) && puste(5) > puste(0));
});
test('Kronen werden zu Talern: Punkte und Talente bleiben, die Taler gibt es genau einmal', () => {
  const alt = { s: [{ name: 'ALT', level: 12, stats: { kraft: 5, leben: 5, tempo: 1, energie: 0 }, look: {} }, null, null], w: { coins: 10 } }, pack = o => btoa(JSON.stringify(o)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''), a = P.fromCode(pack(alt)); assert.deepEqual(a[0].stats, { ...alt.s[0].stats, ausdauer: 0 }); assert.deepEqual(a[0].weg.tech, []);
  assert.equal(a.wallet.coins, 10 + 2 * P.DANK); assert.equal(a.wallet.umbau, true); const b = P.fromCode(pack({ s: [a[0], null, null], w: a.wallet })); assert.equal(b.wallet.coins, a.wallet.coins);
});
test('Rito: jeder Schaden macht ihn stärker, immer langsamer, am Ende stärker als jeder eigene Kämpfer', async () => {
  const { statsOf, TEMPLATES } = await import('../js/data/fighters.js'), { cleanWho } = await import('../js/net/room.js'), R = TEMPLATES.rito, best = K.powerOf({ stats: werte({ kraft: 10, leben: 10, tempo: 4 }) });
  let last = 0, step1 = 1e9; for (let h = 0; h <= 1e6; h += 1e5) { const g = grownBy(h + 1e5) - grownBy(h); assert.ok(g > 0 && g <= step1); step1 = g; assert.ok(grownBy(h) >= last); last = grownBy(h); } assert.equal(grownBy(hurtFor(40)), 40); assert.equal(grownBy(-5), 0); assert.equal(grownBy(1e12), grownBy(RITO.max));
  const power = hurt => K.powerOf({ typ: R.typ, hurt }); assert.equal(power(0), 100); for (const h of [2000, 50000, 3e5]) assert.ok(Math.abs(power(h) - 100 - grownBy(h)) <= 1); assert.ok(power(5e5) > best, `${power(5e5)} > ${best}`);
  P.wallet.rito.hurt = 0; assert.equal(P.hurtRito(2000, false, 'a'), 2000); assert.equal(R.hurt, 2000); assert.ok(statsOf(R).kraft > R.typ.kraft); const code = P.fromCode(P.toCode({ d: '1'.repeat(64) })); assert.equal(code.wallet.rito.hurt, 2000);
  const w = cleanWho({ typ: 'rito', hurt: 1e99, look: R.look }), v = cleanWho({ typ: 'riko', hurt: 5000 }); assert.equal(w.hurt, RITO.max); assert.deepEqual(cleanWho(JSON.parse(JSON.stringify(w))), w); assert.equal(v.hurt, undefined); assert.deepEqual(v.stats, TEMPLATES.riko.typ); P.wallet.rito.hurt = 0; P.hurtRito(0);
});
test('Rito: Training zählt am Tag nur begrenzt voll, echte Kämpfe immer', () => {
  const b = { hurt: 0, day: '', train: 0 }; assert.equal(feed(b, RITO.train, true, 'a'), RITO.train); assert.equal(feed(b, 1000, true, 'a'), 100); assert.equal(feed(b, 1000, false, 'a'), 1000); assert.equal(feed(b, 1000, true, 'b'), 1000);
});
test('Eingesteckter Schaden wird vollständig mitgezählt', () => {
  const s = createState({ p1: { id: 'riko', el: 'fire' }, p2: { id: 'rito', el: 'fire' }, items: true, seed: 3 }), n = [npcController('boss', 1), npcController('strong', 2)], sum = [0, 0]; for (let t = 0; t < 6000; t++) { step(s, n[0].read(s, 0), n[1].read(s, 1)); for (const e of s.events) if (e.type === 'hit') { sum[e.to] += e.dmg; } else if (e.type === 'block' && e.durch) sum[e.to] += e.durch; else if (e.type === 'brand') sum[e.who] += ROLLE.fire.dmg; }
  s.st.forEach((q, i) => assert.ok(q.took <= sum[i] && q.took > sum[i] - 60, `${q.took} ${sum[i]}`)); assert.ok(sum[1] > 1000);
});
for (const act of ['still', 'block', 'bag', 'calm']) test(`Training (${act}): Rito wehrt sich nur, solange man ihn angreift`, () => {
  const s = createGym({ me: ich, crew: [{ id: 'rito', el: 'fire', weapon: 'box' }], act, fill: 0, hurt: false, limit: true, seed: 4 }), box = npcController('medium', 3), pilot = calmController(act === 'bag' ? box : { read: () => act === 'block' ? IN.BLOCK | IN.SOFT : 0 }, npcController('strong', 5)); let hits = 0;
  const go = (n, key) => { hits = 0; for (let t = 0; t < n; t++) { const f = s.f[0], r = s.f[1], far = Math.hypot(r.x - f.x, r.z - f.z) > .95; step(s, key ? (far ? dirBits(r.x - f.x, r.z - f.z) : t % 14 ? 0 : key) : 0, pilot.read(s, 1), 0, 0, 0, 0); hits += s.events.filter(e => ['hit', 'block', 'fire', 'grab'].includes(e.type) && e.who === 1 && e.to === 0 || e.type === 'free' && e.who === 9).length; } return hits; };
  assert.equal(go(600, 0), 0, 'ohne Angriff bleibt er friedlich'); assert.ok(go(1200, IN.PUNCH) > 0, 'er schlägt zurück'); go(MAD + 200, 0); assert.equal(s.f[1].mad, 0); assert.equal(go(900, 0), 0, 'danach lässt er es'); if (act === 'bag') assert.ok(s.f[s.f[1].tg].bag);
});
test('Raum-Gym: „Wehrt sich nur“ greift erst an, wenn ihn jemand trifft', () => {
  const g = new GymBots([{ id: 'bobo', el: 'fire', weapon: 'faust' }], [calmController({ read: () => 0 }, npcController('strong', 5))], 'calm', 3), me = { id: 0, x: 0, y: 0, z: -.9, fx: 0, fz: -1, state: 'idle', sf: 0, move: null }; let n = 0; const go = t => { n = 0; while (t--) g.step([me], () => n++); return n; };
  assert.equal(go(400), 0); g.shove(g.list[0].id, { move: 'jab', fx: 0, fz: -1 }); assert.ok(go(MAD) > 0); go(60); assert.equal(go(600), 0);
});
test('Rangliste: Kampfkraft zählt mit, wer mit dem Stärkeren gewinnt, bekommt weniger', () => {
  const stark = { pts: 1000, typ: 'rito', stats: werte({ kraft: 10, leben: 10 }) }, normal = { pts: 1000, stats: werte() }; assert.equal(extraOf(stark), 110 * HANDICAP); assert.equal(foes([normal, stark], 0, extraOf), 1000 + 110 * HANDICAP); assert.equal(foes([normal, stark], 0), 1000);
  const punkte = (p, me, extra) => { const k = new Konto({ urls: [], box: memory() }); k.me = { pts: 1000, won: 0, lost: 0 }; k.card = () => {}; return k.fight(p, me, true, extra).d; }; assert.ok(punkte([normal, stark], 1, extraOf) < 16); assert.ok(punkte([normal, stark], 0, extraOf) > 16); assert.equal(punkte([normal, stark], 0), 16);
});

// ---- Kiez-Rumble ----
import { createRumble, cleanRumble, ranking, remaining, zoneWait, rumbleSeats, outside, RUMBLE, RING } from '../js/sim/rumble.js';
import { rumbleController } from '../js/sim/controllers.js';
const rumpel = (n, o = {}, seed = 5) => createRumble({ team: ['fire', 'water', 'bolt', 'earth', 'dark', 'bolt', 'dark', 'fire'].slice(0, n).map(el => ({ id: 'on0', el, weapon: 'schwert' })), seed, ...o });
const laufen = (s, seed = 3, me = null, look = () => {}, max = 200000) => { const C = s.f.map((_, i) => rumbleController(seed * 13 + i)); let t = 0; for (; t < max && s.phase !== 'done'; t++) { step(s, ...C.map((c, i) => me && i < s.r.n ? me(s, i, t) : c.read(s, i))); look(s, t); } return t; };
const los = s => { while (s.phase !== 'fight') step(s); return s; };
test('Rumble: jede Einstellung läuft bis zum Ende, keiner verlässt das Feld, gleiche Eingaben ergeben denselben Kampf', () => {
  for (const o of [{ total: 4, ring: 4, level: 'weak', tempo: 0 }, { total: 8, ring: 8, level: 'boss', arms: 2 }, { total: 12, ring: 6, level: 'mix', items: false }]) {
    const go = () => { const s = rumpel(0, { rounds: 1, ...o }); let outs = 0; laufen(s, 3, null, q => { outs += q.events.filter(e => e.type === 'out').length; for (const f of q.f) assert.ok([f.x, f.y, f.z, f.hp].every(Number.isFinite) && Math.abs(f.x) <= FIELD.x && Math.abs(f.z) <= FIELD.z); assert.ok(q.stop === 0); }); assert.equal(s.phase, 'done'); assert.ok(outs >= o.total - 1, String(outs)); return s; };
    const a = go(); assert.equal(JSON.stringify(a), JSON.stringify(go())); const p = a.r.board.reduce((n, b) => n + b.pts, 0); assert.ok(p > 0 && p <= o.total + RUMBLE.win, String(p)); assert.equal(a.winner, ranking(a)[0].i);
  }
});
test('Rumble: jeder trifft jeden, ein K.o. gibt einen Punkt und etwas Leben, der Letzte gewinnt die Runde', () => {
  const s = los(rumpel(4, { total: 4, ring: 4, rounds: 1, arms: 0, items: false })); spots(s, [0, 0], [.9, 0], [-6, 4], [6, -4]); s.f[0].hp = 500; s.f[1].hp = 5; const ev = play(s, 40, t => [t > 2 && t < 6 ? IN.PUNCH : 0]);
  assert.deepEqual(ev.filter(e => e.type === 'out').map(e => [e.who, e.by, e.place]), [[1, 0, 4]]); assert.equal(s.r.board[0].pts, 1); assert.equal(s.f[0].hp, 500 + 1000 * RUMBLE.heal); assert.equal(remaining(s), 3); assert.notEqual(s.f[0].tg, 1);
  s.f[2].hp = s.f[3].hp = 0; const e2 = play(s, 3); assert.ok(e2.some(e => e.type === 'rwin' && e.who === 0)); assert.equal(s.r.board[0].pts, 1 + RUMBLE.win); play(s, 400); assert.equal(s.phase, 'done');
});
test('Rumble: Computer rücken nach, bis alle dran waren, Menschen nicht', () => {
  const s = los(rumpel(2, { total: 12, ring: 6, rounds: 1, items: false })), n = s.r.left; assert.equal(n, 6); let came = 0; for (let k = 0; k < 6; k++) { s.f[3].hp = 0; s.f[3].state = 'ko'; s.f[3].sf = 0; for (let t = 0; t < 140; t++) { for (const f of s.f) if (f !== s.f[3]) f.hp = f.maxHp; step(s); came += s.events.filter(e => e.type === 'arrive').length; } } assert.equal(came, 6); assert.equal(s.r.left, 0);
  const ids = s.f.slice(2).map(f => f.id); assert.equal(new Set(ids).size, ids.length); s.f[1].hp = 0; s.f[1].state = 'ko'; s.f[1].sf = 0; play(s, 200); assert.equal(s.f[1].out, true); assert.equal(s.phase, 'fight');
});
test('Rumble: der Ring wird enger, draußen kostet es Leben, innen nicht, und niemand kann ewig warten', () => {
  const s = los(rumpel(4, { total: 4, ring: 4, rounds: 1, tempo: 0, items: false, arms: 0 })); assert.equal(zoneWait(s) > 0, true); spots(s, [0, 0], [8, 5], [-1.5, 0], [0, 1.6]); const hold = () => [IN.BLOCK, IN.BLOCK, IN.BLOCK, IN.BLOCK]; play(s, RUMBLE.calm[0] + 60, hold); assert.equal(s.f[0].hp, s.f[0].maxHp);
  play(s, RUMBLE.shrink, hold); assert.ok(outside(s, s.f[1]) && s.f[1].hp < s.f[1].maxHp * .6, String(s.f[1].hp)); assert.equal(s.f[0].hp, s.f[0].maxHp); play(s, 6000, hold); assert.equal(s.phase, 'done');
});
test('Rumble: sind alle Menschen raus, ist die Runde gleich vorbei', () => {
  const s = los(rumpel(1, { total: 8, ring: 8, rounds: 3 })); s.f[0].hp = 0; s.f[0].state = 'ko'; s.f[0].sf = 0; const ev = play(s, RUMBLE.out + 5); assert.ok(ev.some(e => e.type === 'out' && e.place === 8)); assert.ok(ev.some(e => e.type === 'rwin' && e.who > 0)); play(s, 400); assert.equal(s.round, 2); assert.ok(s.f[0].hp > 0);
});
test('Rumble: niemand wird festgehalten, auch nicht von sieben sehr starken Gegnern', () => {
  let worst = 0, n = 0; for (let seed = 1; seed <= 4; seed++) { const s = rumpel(1, { total: 8, ring: 8, level: 'boss', rounds: 1, tempo: 2, items: false }, seed); let run = 0; laufen(s, seed, (q, i, t) => t % 40 < 20 ? 0 : IN.PUNCH, q => { const f = q.f[0]; f.hp = f.maxHp; run = ['hit', 'airhit', 'held'].includes(f.state) ? run + 1 : 0; worst = Math.max(worst, run); n += f.taken > 0; }, 3600); } assert.ok(n > 100); assert.ok(worst < 200, 'am Stück wehrlos: ' + worst);
});
test('Rumble: Einstellungen werden geprüft, acht Freunde haben alle Platz', () => {
  assert.deepEqual(cleanRumble({ total: 999, ring: 'x', level: 'gott', rounds: -1 }), cleanRumble(null)); assert.equal(cleanRumble({ total: 4, ring: 8 }).ring, 4); assert.equal(rumbleSeats(8, { total: 4 }), 8); const s = rumpel(8, { total: 4 }); assert.equal(s.f.length, 8); assert.equal(s.r.left, 0); for (const total of RING.total) assert.equal(rumpel(1, { total }).r.total, total);
});
test('Rumble online: drei Geräte rechnen dasselbe, der Gastgeber bündelt die Tasten', () => {
  const mk = () => rumpel(3, { total: 6, ring: 6, rounds: 1 }, 9), S = [0, 1, 2].map(i => new Session(mk(), i, i ? [] : [3, 4, 5])), bots = [3, 4, 5].map(i => rumbleController(i)), rooms = [0, 1, 2].map(i => { const r = new Room({ input: (p, m) => S[i].onPacket(p, m) }, 'x'); r.host = !i; r.me = i; r.live = { no: 1, rumble: true, opts: { rumble: cleanRumble({ total: 6, ring: 6 }) }, p: [{ id: 0 }, { id: 1 }, { id: 2 }] }; r.box = new Map(); return r; }), post = []; let sent = 0;
  rooms[0].toOne = (id, m) => { sent++; post.push([id, structuredClone(m)]); }; for (const i of [1, 2]) rooms[i].up = m => post.push([0, structuredClone(m), i]);
  for (let t = 0; t < 1500; t++) { S.forEach((q, i) => { q.tick(p => p > 2 ? bots[p - 3].read(q.s, p) : (t + i * 7) % 50 < 6 ? IN.PUNCH : dirBits(-q.s.f[i].x, -q.s.f[i].z)); if (t % 2 === 0) rooms[i].sendAll([...q.own].map(p => q.packet(p))); }); while (post.length > 5) { const [to, m, from] = post.shift(); if (to) rooms[to].fromHost(m); else rooms[0].fromGuest({ id: from }, m); } }
  assert.ok(S.every(q => q.cur > 1300), S.map(q => q.cur).join()); assert.ok(sent <= 1600, 'Pakete ' + sent); const upto = Math.min(...S.map(q => q.safe)), sums = S.map(q => { const s = mk(); for (let f = 0; f < upto; f++) step(s, ...q.inputs.map(I => I[f])); return q.sum(s); }); assert.equal(new Set(sums).size, 1, sums.join());
});
test('Kreativmodus: neue Einstellungen werden geprüft, Aura bleibt an, Boxsäcke lassen sich weglassen', () => {
  assert.deepEqual(cleanGym({ foe: '<b>', el: 7, arena: null, weap: 'panzer', tempo: 9, bact: 'x', bmove: 'jab', help: 8, aura: 0 }), cleanGym(null)); assert.equal(cleanGym({ weap: 'toString' }).weap, '');
  const g = cleanGym({ foe: 'boss_glut', el: 'ice', arena: 'dach', weap: 'bogen', tempo: .25, bact: 'drill', bmove: 'b_ring', help: 3, aura: true }); assert.deepEqual([g.foe, g.arena, g.weap, g.tempo, g.bact, g.bmove, g.help, g.aura], ['boss_glut', 'dach', 'bogen', .25, 'drill', 'b_ring', 3, true]);
  const s = createGym({ me: ich, crew: gegner(1), act: 'still', aura: true, bags: false }); assert.equal(s.f.length, 2); for (let t = 0; t < 900; t++) { step(s, t % 9 === 0 ? IN.PUNCH : 0); assert.ok(s.f[0].power > 0); } assert.ok(!(s.f[1].power > 0));
});

// ---- Konter-Moment (konter.js) ----
import { KONTER, konterOf } from '../js/sim/konter.js';
const tippen = (s, n, every, other = {}) => { const all = []; let k = 0; for (let t = 0; t < n; t++) { const q = konterOf(s, 0), on = q && q.who === 0 && q.t + (q.p === 'wait' ? 0 : 99) > KONTER.deaf; step(s, ...s.f.map((_, i) => i ? (other[i]?.(t) || 0) : on ? k++ % every === 0 ? IN.PUNCH : 0 : t === 20 ? IN.DODGE : 0)); all.push(...s.events); } return all; };
const angriff = t => t === 2 ? IN.KICK | IN.UP | DEEP : 0, konterHits = ev => ev.filter(e => e.type === 'hit' && e.konter);
test('Konter-Moment: perfekt ausgewichen, dann entscheidet das Tempo beim Tippen über die Länge der Kombo', () => {
  const n = [6, 8, 13, 20, 38].map(every => { const s = fresh(.9), ev = tippen(s, 420, every, { 1: angriff }), H = konterHits(ev); assert.equal(ev.filter(e => e.type === 'konter').length, 1); assert.equal(H[0].who, 0); assert.equal(s.konter.length, 0); assert.equal(s.f[0].hp, 1000); assert.ok(H.at(-1).dmg > H[0].dmg, 'Schlusshieb'); assert.ok(['down', 'getup', 'idle'].includes(s.f[1].state), s.f[1].state); return [H.length, 1000 - ev.filter(e => e.type === 'hit').reduce((a, e) => a + e.dmg, 0)]; });
  assert.ok(n[0][0] > 18, 'keine Höchstzahl ' + n[0][0]); for (let i = 1; i < n.length; i++) assert.ok(n[i][0] < n[i - 1][0], JSON.stringify(n)); assert.ok(n[0][1] >= 780, 'höchstens gut ein Fünftel des Lebens ' + n[0][1]); assert.ok(n[0][1] < n[4][1]);
});
test('Konter-Moment: ohne Tippen passiert nichts Schlimmes, etwas anderes drücken beendet ihn, danach gibt es eine Pause', () => {
  let s = fresh(.9), ev = tippen(s, 160, 9999, { 1: angriff }); assert.ok(konterHits(ev).length <= 2); s = fresh(.9); ev = run(s, 160, [[20, IN.DODGE]], [[2, IN.KICK | IN.UP | DEEP]]); assert.equal(konterHits(ev).length, 0); assert.equal(s.konter.length, 0); assert.equal(s.f[1].hp, 1000); assert.equal(s.f[1].state, 'idle'); assert.ok(s.f[0].kont > 0);
  s = fresh(.9); s.f[0].energy = 100; ev = run(s, 60, [[20, IN.DODGE], [40, IN.SPECIAL]], [[2, IN.KICK | IN.UP | DEEP]]); assert.ok(ev.some(e => e.type === 'konter')); assert.equal(s.konter.length, 0); assert.ok(ev.some(e => e.type === 'special'), 'Spezial geht sofort los');
});
test('Konter-Moment: perfekter Block löst ihn auch aus, in jeder Waffe gleich stark', () => {
  const D = new Set(); for (const w of Object.keys(ART_NAMES)) { const s = fresh(.8); s.f[1].weapon = w; let k = 0; const all = []; for (let t = 0; t < 400; t++) { const q = konterOf(s, 1); step(s, t === 2 ? IN.PUNCH : 0, q ? q.t + (q.p === 'wait' ? 0 : 99) > KONTER.deaf && k++ % 4 === 0 ? IN.PUNCH : 0 : t > 2 && t < 14 ? IN.BLOCK : 0); all.push(...s.events); } D.add(konterHits(all).reduce((n, e) => n + e.dmg, 0)); assert.ok(konterHits(all).length > 18, w); } assert.equal(D.size, 1);
});
test('Konter-Moment zu viert: die anderen beiden kämpfen in normalem Tempo weiter', () => {
  const s = spots(live4(), [-.45, 0], [.45, 0], [5, 3], [6, 3]); s.f[2].tg = 3; s.f[3].tg = 2; let moved = 0, frames = 0; for (let t = 0; t < 200; t++) { const x = s.f[2].x, on = s.konter.length > 0; step(s, t === 20 ? IN.DODGE : 0, angriff(t), t > 30 ? LEFT : 0, 0); if (on && !s.stop) { frames++; moved += s.f[2].x !== x; } } assert.ok(frames > 40, String(frames)); assert.ok(moved > frames * .85, moved + '/' + frames);
});
test('Schaden: Zuschläge sind gedeckelt, kein einzelner Angriff nimmt ein volles Leben', () => {
  const f = fresh().f[0]; Object.assign(f, { power: 400, rage: 400, mDmg: 1.25 }); assert.equal(mult(f), MULT_MAX);
  for (const el of ['fire', 'water']) { const s = createState({ p1: { id: 'riko', el: 'water', stats: { kraft: 10 } }, p2: { id: 'bobo', el }, refill: false }); s.f[0].x = -.45; s.f[1].x = .45; Object.assign(s.f[0], { energy: 300, rage: 9999, weapon: 'box' }); const ev = run(s, 420, [[2, IN.SPECIAL]]); assert.ok(ev.some(e => e.type === 'slam')); assert.ok(s.f[1].hp > 100, el + ' ' + s.f[1].hp); }
});
test('Schaden ist logisch: je länger man ausholt, desto mehr, Waffe schlägt Faust, Griff geht durch den Block', () => {
  for (const w of Object.keys(ART_NAMES)) { const [j, c, h] = ['jab', 'cross', 'hook'].map(k => MOVES[w + '_' + k]); assert.ok(j.dmg < c.dmg && c.dmg < h.dmg && j.start <= c.start && c.start < h.start, w); assert.ok(MOVES[w + '_apunch'].dmg <= h.dmg && MOVES[w + '_apunch'].dmg >= j.dmg, w); if (!['faust', 'box'].includes(w)) assert.ok(j.dmg > MOVES.faust_jab.dmg && h.dmg > MOVES.faust_hook.dmg, w); }
});
test('Alte Elemente ziehen um: Luft wird Blitz, Geist wird Dunkelheit, Unsinn wird Feuer', async () => { const { cleanWho } = await import('../js/net/room.js'); assert.deepEqual(['air', 'ghost', 'fire', 'quatsch', null, '__proto__'].map(e => elOf(e)), ['bolt', 'dark', 'fire', 'fire', 'fire', 'fire']); assert.equal(cleanWho({ el: 'ghost' }).el, 'dark'); assert.equal(cleanGym({ el: 'air' }).el, 'bolt'); assert.equal(Object.keys(ELEMENTS).length, 5); });
import { mult, MULT_MAX, zaeh, kiCost } from '../js/sim/fight.js';
import { ROLLE, STILE, FORM, SCHWUR, typName, stilOf } from '../js/data/rollen.js';
import { FOLGE, TECHNIK, MEISTER, UEBUNG, stand, ueben, cleanWeg, cleanKann, zielVon, zielText, meisterVon } from '../js/data/baum.js';
import { WEISHEITEN, GUTES, cleanGut, guteTat } from '../js/data/weisheit.js';
import { elOf } from '../js/data/elements.js';

// ---- Kämpfertypen, Verwandlung, Schwur, Fähigkeiten-Baum ----
const duo = (a = {}, b = {}, gap = .9) => { const s = createState({ p1: { id: 'riko', el: 'water', weapon: 'faust', ...a }, p2: { id: 'amal', el: 'water', weapon: 'faust', ...b }, refill: false }); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
test('Aufgaben: Feuer brennt nach und besiegt nie, Dunkelheit klaut Energie, Erde schützt, Wasser lenkt um, Blitz ist schneller', () => {
  let s = duo({ el: 'fire' }, {}, 1.8); s.f[0].energy = 60; run(s, 60, [[2, IN.RUSH]]); const hp = s.f[1].hp; assert.ok(s.f[1].brand > 0); run(s, 160); assert.ok(s.f[1].hp < hp && s.f[1].hp >= hp - 60); s.f[1].hp = 5; s.f[1].brand = 120; run(s, 130); assert.equal(s.f[1].hp, 1);
  s = duo({ el: 'dark' }, {}, 1.8); s.f[0].energy = 60; s.f[1].energy = 80; run(s, 60, [[2, IN.RUSH]]); assert.ok(s.f[1].energy < 80 && s.f[0].energy > 30);
  const hit = el => { const q = duo({}, { el }); run(q, 20, [[2, IN.PUNCH]]); return 1000 - q.f[1].hp; }; s = duo({}, { el: 'earth' }); assert.ok(zaeh(s.f[1]) < 1); assert.ok(hit('earth') < hit('dark'));
  const block = el => { const q = duo({}, { el }); run(q, 40, [[2, IN.KICK | IN.DOWN | LOW]], [[0, IN.BLOCK, 40]]); return q.f[1].guard; }; assert.ok(block('water') > block('dark'));
  const way = el => { const q = duo({ el }, {}, 9); const x = q.f[0].x; run(q, 40, [[0, RIGHT, 40]]); return q.f[0].x - x; }; assert.ok(way('bolt') > way('fire'));
});
test('Kampfstile: zwanzig Typen mit eigenem Namen, ohne Wahl passt der Stil zur Waffe', () => {
  const N = new Set(); for (const el of Object.keys(ELEMENTS)) for (const k in STILE) N.add(typName(el, k)); assert.equal(N.size, 20); assert.ok(![...N].includes(undefined)); assert.deepEqual(['schwert', 'bogen', 'faust', 'box'].map(w => stilOf('', w)), ['schwert', 'fern', 'nah', 'nah']); assert.equal(stilOf('constructor', 'faust'), 'nah'); assert.ok(kiCost({ stil: 'fern' }) < kiCost({ stil: 'nah' }));
  const s = createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert', stil: 'magie' }, p2: { id: 'amal', el: 'fire' }, match: true, rules: { arms: 1 } }); assert.equal(s.f[0].stil, 'magie');
});
test('Verwandlung: volle Leiste, kommt von selbst, läuft ab und bleibt über die Runde gezählt', () => {
  const s = duo(); s.f[0].voll = 99; const ev = run(s, 60, [[2, IN.PUNCH]]); assert.ok(ev.some(e => e.type === 'power' && e.form && e.who === 0)); assert.ok(s.f[0].form > 0 && s.f[0].power > 0); assert.equal(s.f[0].voll, 0); assert.equal(s.st[0].form, 1); run(s, FORM.time + 80); assert.equal(s.f[0].form, 0); assert.equal(s.f[0].power, 0); assert.doesNotThrow(() => JSON.parse(JSON.stringify(s)));
});
test('Schwur: gesperrte Tasten gehen nicht, halbes Leben stimmt, Unsinn zählt nicht', () => {
  let s = duo({ schwur: 'faust' }); s.f[0].energy = 300; run(s, 90, [[2, IN.SPECIAL], [40, IN.KI]]); assert.equal(s.f[0].energy, 300); s = duo({ schwur: 'offen' }); run(s, 10, [[0, IN.BLOCK, 10]]); assert.notEqual(s.f[0].state, 'block'); assert.equal(duo({ schwur: 'leben' }).f[0].maxHp, 500); assert.equal(duo({ schwur: 'xx' }).f[0].maxHp, 1000); for (const k in SCHWUR) assert.ok(k === '' ? SCHWUR[k].beute === 1 : SCHWUR[k].beute > 1);
});
test('Meisterschaft: neue Folge mit jeder Waffe, vier Schläge ohne Lücke, ohne Freischaltung bleibt alles beim Alten', () => {
  for (const w in FOLGE) for (const on of [true, false]) { const s = duo({ weapon: w, kann: on ? ['m_' + w] : [] }, {}, .95), seen = []; for (let t = 0; t < 130; t++) { step(s, t % 5 === 2 && t < 100 ? IN.PUNCH : 0, 0); for (const e of s.events) if (e.type === 'hit' && e.who === 0) seen.push([MOVES[e.move].base, e.combo]); } const want = on ? ['jab', 'cross', 'm3', 'meister'] : ['jab', 'cross', 'hook']; assert.deepEqual(seen.slice(0, want.length), want.map((m, i) => [m, i + 1]), w); }
});
test('Fähigkeiten-Baum: Level, Üben, Prüfung, in dieser Reihenfolge', () => {
  const f = { level: 1, weg: cleanWeg(null) }; assert.equal(zielVon(f), 'griff'); let q = stand(f, 'auge'); assert.equal(q.bereit, false); assert.equal(q.fehlt.length, 2); f.level = 5; assert.equal(ueben(f, 'dodge', 29), ''); assert.equal(ueben(f, 'dodge'), 'auge'); assert.ok(stand(f, 'auge').bereit); assert.equal(stand(f, 'form').bereit, false); f.weg.ziel = 'auge'; assert.match(zielText(f), /bereit/); f.weg.tech.push('auge'); assert.ok(stand(f, 'auge').hat); assert.equal(zielVon(f), 'griff');
  for (const k in TECHNIK) { const T = TECHNIK[k]; assert.ok(T.ueb[0] in UEBUNG && T.level <= P.LEVEL_MAX, k); for (const v of T.nach || []) assert.ok(TECHNIK[v]); }
  assert.deepEqual(cleanWeg({ ueb: { dodge: 'x', parry: -4, grab: 1e9 }, tech: ['auge', 'nix'], ziel: '__proto__' }), { ueb: { dodge: 0, parry: 0, grab: 9999, kombo: 0, cine: 0, form: 0 }, tech: ['auge'], ziel: '' }); assert.deepEqual(cleanKann(['m_faust', 'x', 'auge', 'auge']), ['auge', 'm_faust']); assert.deepEqual(meisterVon({ faust: MEISTER, box: 3 }), ['m_faust']);
});
test('Techniken wirken: Zeitfenster und Griff', () => {
  const dodge = kann => { let n = 0; for (let t = 0; t < 26; t++) { const s = duo({ weapon: 'schwert' }, { kann }, 1); run(s, 70, [[2, IN.PUNCH | IN.UP | LOW]], [[t, IN.DODGE]]).forEach(e => { n += e.type === 'evade' && !!e.perfect; }); } return n; }; assert.ok(dodge(['auge']) > dodge([]));
});
test('Gute Taten: jede bringt einen Satz, Belohnung höchstens einige Male am Tag', () => {
  const g = cleanGut(null), L = []; for (let k = 0; k < 8; k++) L.push(guteTat(g, '2026-12-28')); assert.equal(L.every(q => q.neu), true); assert.equal(L.filter(q => q.lohn).length, GUTES.proTag); assert.ok(guteTat(g, '2026-12-29').lohn); assert.equal(guteTat({ n: WEISHEITEN.length, day: '', heute: 0 }, '2026-12-29').neu, false); assert.equal(new Set(WEISHEITEN).size, WEISHEITEN.length);
});
// ---- 5.45: schlanker und einfacher ----
import { fehlen } from '../js/ui/knoepfe.js';
import { cleanLay } from '../js/ui/settings.js';
import { qr } from '../js/ui/qr.js';
import { fromCode as ausCode, toCode as inCode } from '../js/data/profile.js';
test('Knöpfe: Einfach zeigt höchstens vier, der Finisher geht immer, im Training und bei Profi sind alle da', () => {
  const f = { energy: 100, power: 0, weapon: 'faust', fin: 0 }, leer = { ...f, energy: 0 }, alle = ['punch', 'kick', 'block', 'dodge', 'jump', 'special', 'ki', 'wechsel'], da = (g, o) => alle.filter(k => !fehlen(g, o).includes(k)).sort();
  assert.deepEqual(da(f, { einfach: true }), ['block', 'kick', 'punch', 'special']); assert.deepEqual(da(leer, { einfach: true }), ['block', 'jump', 'kick', 'punch']); assert.deepEqual(da({ ...leer, fin: 2 }, { einfach: true }), ['block', 'kick', 'punch', 'special']); assert.deepEqual(da({ ...f, flying: true }, { einfach: true }), ['block', 'jump', 'kick', 'punch']);
  for (const o of [{ einfach: true, all: true }, { einfach: false }]) { assert.equal(da(leer, o).length, 7); assert.equal(da({ ...leer, w2: {} }, o).length, 8); }
});
test('Knöpfe: eigene Anordnung wird geprüft', () => { assert.deepEqual(cleanLay({ links: 1, p: { punch: [1, 2, 9], kick: ['x', 0, 1], fremd: [0, 0, 1] } }), { links: false, p: { punch: [1, 2, 1.5] } }); assert.deepEqual(cleanLay(null), { links: false, p: {} }); });
test('QR-Code: Größe passt, Ecken sitzen, zu langer Text wird abgelehnt', () => { const Q = qr('https://omarmbt.github.io/Tekken-Moabit/#raum=ABC123'); assert.equal(Q.length, 29); for (const [y, x] of [[0, 0], [0, 22], [22, 0]]) assert.equal(Q[y].slice(x, x + 7).join(''), '1111111'); assert.equal(qr('x'.repeat(107)), null); });
test('Alte Spielstände: wer schon gespielt hat, behält alle Knöpfe, ein kaputter Zwischenstand fällt weg', () => {
  const alt = btoa(JSON.stringify({ s: [{ name: 'OMI', level: 3 }], w: { coins: 50, lauf: { stage: 'x' } } })).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_'), w = ausCode(alt).wallet; assert.equal(w.fights, 99); assert.equal(w.coins, 50); assert.equal(w.lauf, null); assert.ok(inCode());
});
test('Straßenkampf: Ein angefangener Lauf geht an der nächsten Etappe weiter, mit denselben Aufgaben', () => {
  for (const stage of [1, 2, 3, 4]) { const a = createMission({ team: [{ id: 'riko', el: 'fire' }], seed: 77 }), b = createMission({ team: [{ id: 'riko', el: 'fire' }], seed: 77, lauf: { stage, time: 600, kills: 5 } }), d = aufRoute(b.f[0].x, b.f[0].z).d; assert.deepEqual(b.q.plan, a.q.plan); assert.equal(b.q.stage, stage); assert.equal(b.q.time, 600); assert.ok(d > STREETS[stage - 1].d && d < STREETS[stage].d); for (let k = 0; k < 200; k++) step(b, IN.RIGHT || 0, 0, 0); assert.equal(b.q.stage, stage); }
});

// ---- Kampf-Paket 3: Schlusshieb je Waffe, Bestrafen nach perfektem Block, Minispiel „Wer kontert am längsten?“ ----
import { SCHLUSS } from '../js/sim/konter.js';
import { newKonterspiel, konterFoe, konterspielStep, cleanKonter, KSPIEL } from '../js/sim/konterspiel.js';
import { TROST, WEISHEITEN as ALLE_W } from '../js/data/weisheit.js';
test('Schlusshieb: jede Waffe hat ihren eigenen, alle gleich stark, keiner wirft den Gegner dabei doppelt', () => {
  assert.deepEqual(Object.keys(SCHLUSS).sort(), Object.keys(ART_NAMES).sort()); assert.equal(new Set(Object.values(SCHLUSS).map(q => q.name)).size, 6);
  const D = new Set(), P = new Set(); for (const w of Object.keys(SCHLUSS)) { const s = fresh(.8); s.f[1].weapon = w; let k = 0, end = null, top = 0; for (let t = 0; t < 420; t++) { const q = konterOf(s, 1); step(s, t === 2 ? IN.PUNCH : 0, q ? q.t + (q.p === 'wait' ? 0 : 99) > KONTER.deaf && k++ % 4 === 0 ? IN.PUNCH : 0 : t > 2 && t < 14 ? IN.BLOCK : 0); for (const e of s.events) if (e.schluss) { assert.equal(end, null); end = e; } if (end) top = Math.max(top, s.f[0].y); } assert.ok(end, w); D.add(end.dmg); P.add(end.move + top.toFixed(2)); assert.ok(['idle', 'getup', 'down'].includes(s.f[0].state), w); } assert.equal(D.size, 1); assert.equal(P.size, 6);
});
test('Perfekter Block ohne Konter-Moment: der erste Treffer danach bestraft, der Deckel bleibt', () => {
  const los = pause => { const s = fresh(.8); s.f[1].kont = 400; const ev = run(s, 60, [[2, IN.PUNCH]], pause ? [[3, IN.BLOCK, 9], [26, IN.PUNCH]] : [[26, IN.PUNCH]]); return ev.filter(e => e.type === 'hit' && e.who === 1); }, a = los(true); assert.ok(a[0]?.strafe, 'Zuschlag'); assert.equal(a.filter(e => e.strafe).length, 1);
  const s = fresh(.8); Object.assign(s.f[0], { power: 400, rage: 400, mDmg: 1.25 }); s.f[1].offen = 40; const ev = run(s, 30, [[2, IN.PUNCH]]), t = fresh(.8); Object.assign(t.f[0], { power: 400, rage: 400, mDmg: 1.25 }); const e2 = run(t, 30, [[2, IN.PUNCH]]); assert.equal(ev.find(e => e.type === 'hit').dmg, e2.find(e => e.type === 'hit').dmg);
});
const spiel = (gut, seed = 1) => { const s = createState({ p1: { id: 'riko', el: 'fire', weapon: 'faust' }, p2: { id: 'amal', el: 'earth', weapon: 'faust' }, match: false, rules: { arms: 0 }, items: false, seed }), g = newKonterspiel(); let k = 0; for (let t = 0; t < KSPIEL.time + 50 && !g.done; t++) { const q = konterOf(s, 0), o = s.f[1], m = o.state === 'attack' && MOVES[o.move], weg = m && o.sf >= m.start - gut && o.sf < m.start - gut + 3; step(s, q ? k++ % 6 === 0 ? IN.PUNCH : 0 : weg ? IN.DODGE : 0, konterFoe(g, s)); konterspielStep(g, s); } return g; };
test('Minispiel Kontern: gutes Ausweichen bringt Treffer, wer nur dasteht, ist nach drei Fehlern raus, für alle gleich', () => {
  const g = spiel(5), h = spiel(5), steht = spiel(-99); assert.ok(g.n > 60, 'gut ' + g.n); assert.equal(g.n, h.n); assert.equal(steht.n, 0); assert.equal(steht.herzen, 0); assert.ok(steht.t < 1800, 'schnell vorbei ' + steht.t); assert.ok(g.t <= KSPIEL.time + 1); console.log('Kontern: gut', g.n, 'Treffer,', g.runde, 'Angriffe,', Math.round(g.t / 60), 's, stehen', Math.round(steht.t / 60), 's');
  assert.deepEqual([cleanKonter('x'), cleanKonter(-5), cleanKonter(1e9), cleanKonter('12')], [0, 0, 999, 12]);
});
test('Trost vom Sensei: kurze eigene Sätze, keine doppelt', () => { assert.ok(TROST.length >= 10); assert.equal(new Set([...TROST, ...ALLE_W]).size, TROST.length + ALLE_W.length); for (const t of TROST) assert.ok(t.length < 70, t); });
// ---- Outfit-Baukasten, Auftritt, Karriere ----
import { existsSync, readdirSync } from 'node:fs';
import { partsOf } from '../js/data/teile.js';
import { waren, STUECKE } from '../js/data/looks.js';
import { SPRUECHE, cleanSpruch, spruchVon } from '../js/data/auftritt.js';
import { TITEL, buchen, cleanKar, titelVon } from '../js/data/karriere.js';
test('Baukasten: jede Mischung aus Oberteil, Hose und Schuhen hat ihre Dateien, keine Datei liegt unbenutzt herum', () => {
  const used = new Set(), ids = OPTIONS.outfit.map(([k]) => k); for (const sex of ['m', 'f']) for (const outfit of ids) for (const hose of ['', ...ids]) for (const schuhe of ['', ...ids]) for (const p of partsOf(cleanLook({ sex, outfit, hose, schuhe }), 'faust')) used.add(p);
  for (const p of used) assert.ok(existsSync('assets/figuren/' + p), p); for (const sex of ['m', 'f']) for (const n of readdirSync('assets/figuren/' + sex)) if (/_[ohs]\.bin$/.test(n)) assert.ok(used.has(`${sex}/${n}`), n);
  assert.ok(partsOf(cleanLook({ outfit: 'kampfanzug', hose: 'pirat' }), 'faust').includes('m/struempfe.bin')); assert.ok(partsOf({ sex: 'm', smile: 0, style: 'glatze', outfit: 'jagd' }, 'faust').includes('m/jagd_h.bin')); // Riesen ohne die neuen Felder
});
test('Baukasten: alte Aussehen bleiben gleich, Fremdes wird geprüft, gekauft gilt für alle drei Stücke', () => {
  const o = cleanLook({ sex: 'm', outfit: 'sultan', main: '#b0242c' }); for (const k of ['hose', 'schuhe', 'muster', 'stoff', 'wappen', ...Object.keys(STUECKE)]) assert.equal(o[k], ''); assert.equal(cleanLook({ outfit: 'jagd', hose: 'jagd' }).hose, '');
  const x = cleanLook({ sex: 'm', hose: 'nachtfalke', schuhe: 'nix', fo: 'red;}', muster: '<b>', wappen: 'AB', titel: 'Kein Titel!', spruch: '<img src=x>' + 'a'.repeat(90) }); assert.deepEqual([x.hose, x.schuhe, x.fo, x.muster, x.wappen, x.titel], ['', '', '', '', '', '']); assert.ok(x.spruch.length <= 42 && !/[<>]/.test(x.spruch)); assert.equal(cleanLook({ wappen: 'R' }).wappen, 'R'); assert.deepEqual(cleanLook(x), x);
  P.wallet.owned = []; assert.ok(!P.owns(waren('hose', 'pirat'))); P.wallet.owned = ['outfit:pirat']; assert.ok(P.owns(waren('hose', 'pirat')) && P.owns(waren('schuhe', 'pirat')) && P.owns(waren('hose', ''))); P.wallet.owned = [];
  for (const k of Object.keys(EXTRAS)) { const [a, b] = k.split(':'); assert.ok(OPTIONS[a].some(([v]) => v === b), k); }
});
test('Auftritt: jede Pose ist eine eigene und bleibt endlich, jeder Kämpfer hat einen Spruch', () => {
  const seen = new Set(); for (const [auf] of OPTIONS.auftritt) { let sum = ''; for (let t = 0; t <= 140; t += 5) { const a = poseFor({ state: 'sign', weapon: 'faust', sf: t, stun: 0, y: 0 }, t, 0, 0, { art: 'karate', auf, f: 0, l: 0, el: 'fire' }); for (const v of a) assert.ok(Number.isFinite(v)); sum += [...a].map(Math.round).join(); } assert.ok(!seen.has(sum), auf); seen.add(sum); }
  for (const t of SPRUECHE) assert.equal(cleanSpruch(t), t); for (const [art] of OPTIONS.art) assert.ok(spruchVon({ art })); assert.ok(spruchVon({}));
});
test('Karriere: zählt Siege, Serien, Riesen und meldet jeden Titel genau einmal', () => {
  const f = { level: 1, weg: { tech: [] }, kar: cleanKar(null) }; assert.deepEqual(titelVon(f), []); assert.deepEqual(buchen(f, { won: true, kombo: 4 }), ['Kiezkind']); assert.deepEqual(buchen(f, { won: true }), []); buchen(f, { won: false }); assert.deepEqual([f.kar.k, f.kar.s, f.kar.serie, f.kar.best, f.kar.kombo], [3, 2, 0, 2, 4]);
  assert.deepEqual(buchen(f, { art: 'riese', won: true, was: 'glut' }), ['Riesenschreck']); buchen(f, { art: 'riese', won: true, was: '__proto__' }); assert.deepEqual(buchen(f, { art: 'tor', won: true }), ['Torwache']); assert.equal(f.kar.k, 5);
  assert.equal(cleanKar(undefined, 23).s, 23); assert.equal(cleanKar({ s: 5, k: 2 }).k, 5); assert.deepEqual(cleanKar(cleanKar({ s: 9, w: { hammer: 7 }, r: { nacht: 2 } })), cleanKar({ s: 9, w: { hammer: 7 }, r: { nacht: 2 } })); for (const k in TITEL) assert.equal(cleanLook({ titel: k }).titel, k); assert.deepEqual(buchen(undefined, {}), []);
});
