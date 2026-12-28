// Boss-Kampf: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { step, IN, dirBits, bodyOf, FLIP } from '../js/sim/fight.js';
import { createBoss, bossHurt, BOSSE, BOSS, PLATZ } from '../js/sim/boss.js';
import { missionController } from '../js/sim/controllers.js';
import { MOVES } from '../js/data/moves.js';

const freunde = n => ['fire', 'water', 'air', 'earth'].slice(0, n).map(el => ({ id: 'riko', el, weapon: 'schwert' }));
const kampf = (n, boss, seed, level = 'medium', look = () => {}, max = 60 * 60 * 8) => { const s = createBoss({ team: freunde(n), boss, solo: n === 2, seed }), C = s.f.map((_, i) => missionController(seed * 13 + i, level)); let t = 0; for (; t < max && s.phase !== 'done'; t++) { step(s, ...C.map((c, i) => c.read(s, i))); look(s, t); } return [s, t]; };
// Kampf läuft, der Riese steht weit weg still, bis ein Test ihn etwas tun lässt
const live = (n = 1, boss = 'beton') => { const s = createBoss({ team: freunde(n), boss, seed: 2 }); for (let t = 0; t <= BOSS.start; t++) step(s); s.f[n].cool = 1e9; s.items = false; s.arms = 0; return s; };
const zone = (s, z) => s.q.zones.push({ id: 999, t: 0, mask: 0, who: s.q.n, at: 30, x: s.f[0].x, z: s.f[0].z, r: 2, dmg: 150, k: 1, art: 'kreis', ...z });
const lauf = (s, n, inp = () => 0) => { const ev = []; for (let t = 0; t < n; t++) { step(s, inp(t)); ev.push(...s.events); } return ev; };

test('Boss-Kampf: jeder Riese lässt sich besiegen, gleiche Eingaben ergeben denselben Kampf', () => {
  for (const id in BOSSE) {
    const seen = new Set(), a = kampf(4, id, 3, 'strong', s => { for (const f of s.f) assert.ok([f.x, f.y, f.z, f.hp, f.fx, f.fz].every(Number.isFinite) && Math.abs(f.x) <= PLATZ.x + .01 && Math.abs(f.z) <= PLATZ.z + .01); for (const e of s.events) if (e.type === 'bzug') seen.add(e.move); assert.ok(s.q.zones.length < 40); }), b = kampf(4, id, 3, 'strong');
    assert.equal(a[0].phase, 'done', id); assert.equal(JSON.stringify(a[0]), JSON.stringify(b[0])); assert.ok(seen.size >= 5, id + ' ' + [...seen]); for (const m of seen) assert.ok(MOVES[m].riese);
  }
});
test('Boss-Kampf: rote Fläche trifft nur, wer drinsteht, Salto und Block helfen', () => {
  let s = live(); zone(s); let ev = lauf(s, 60); assert.ok(s.f[0].hp < 1000); assert.ok(ev.some(e => e.type === 'bkrach'));
  s = live(); zone(s); lauf(s, 60, () => dirBits(-1, 0)); assert.equal(s.f[0].hp, 1000, 'herauslaufen');
  s = live(); zone(s); ev = lauf(s, 60, t => t === 22 ? IN.DODGE : 0); assert.equal(s.f[0].hp, 1000, 'Salto'); assert.ok(ev.some(e => e.type === 'evade'));
  s = live(); zone(s); lauf(s, 60, () => IN.BLOCK); const weg = 1000 - s.f[0].hp; assert.ok(weg > 20 && weg < 80, 'Block ' + weg);
  s = live(); zone(s); ev = lauf(s, 60, t => t >= 26 ? IN.BLOCK : 0); assert.equal(s.f[0].hp, 1000); assert.ok(ev.some(e => e.type === 'parry'));
  s = live(); zone(s, { art: 'ring', r0: 3, r: 9 }); lauf(s, 60); assert.equal(s.f[0].hp, 1000, 'innen ist es sicher');
});
test('Boss-Kampf: über Wellen springt man drüber, und sie treffen höchstens einmal', () => {
  const w = { art: 'welle', at: 5, r: 1, v: .09, max: 12 }; let s = live(); zone(s, { ...w, x: s.f[0].x - 4 }); let ev = lauf(s, 160); assert.equal(ev.filter(e => e.type === 'hit' && e.to === 0).length, 1);
  let ok = 0; for (let t = 20; t < 50; t++) { s = live(); zone(s, { ...w, x: s.f[0].x - 4 }); lauf(s, 90, k => k >= t && k < t + 3 ? IN.JUMP : 0); ok += s.f[0].hp === 1000; } assert.ok(ok >= 14, 'Zeitfenster ' + ok);
});
test('Boss-Kampf: der Riese wankt nicht, bis seine Standkraft weg ist, dann steckt er mehr ein', () => {
  const s = live(), b = s.f[1], f = s.f[0]; f.x = b.x - bodyOf(b) - .8; f.z = b.z; f.fx = 1; b.wut = 0; const x = b.x; let ev = lauf(s, 40, t => t === 2 ? IN.PUNCH : 0); assert.ok(ev.some(e => e.type === 'hit' && e.to === 1)); assert.ok(b.hp < b.maxHp); assert.ok(!['hit', 'airhit', 'down'].includes(b.state)); assert.ok(Math.abs(b.x - x) < .5);
  const hit = () => { const h = b.hp; bossHurt(s, 0, 1, MOVES.jab, { who: 0, to: 1, x: 0, y: 1, z: 0 }, 1); return h - b.hp; }; s.combo[0].hits = 0; s.combo[0].t = 99; const vorher = hit(); b.guard = .1; hit(); assert.equal(b.state, 'broken'); s.combo[0].t = 99; assert.ok(hit() > vorher * 1.3); lauf(s, BOSS.broken + 5); assert.ok(b.state !== 'broken'); assert.equal(b.guard, 100);
});
test('Boss-Kampf: allein hat man einen zweiten Versuch, ohne Aufhelfen ist Schluss', () => {
  const s = createBoss({ team: freunde(2), boss: 'glut', solo: true, seed: 5 }); for (let t = 0; t <= BOSS.start; t++) step(s); s.f[2].cool = 1e9; const fall = f => { f.hp = 0; f.y = 0; f.state = 'ko'; f.sf = 0; }; fall(s.f[1]); s.f[0].x = -15; lauf(s, 200); assert.equal(s.f[1].hp, 0); assert.equal(s.q.lives, 1, 'der Helfer verbraucht ihn nicht');
  fall(s.f[0]); lauf(s, 130); assert.ok(s.f[0].hp > 0); assert.equal(s.q.lives, 0); fall(s.f[0]); s.f[1].x = 9; lauf(s, 400); assert.equal(s.phase, 'done'); assert.equal(s.winner, 1);
});
test('Boss-Kampf: Computer mit Computer, wie ausgewogen ist es?', () => {
  const out = []; for (const id in BOSSE) for (const [n, lv] of [[2, 'medium'], [2, 'strong'], [4, 'medium']]) { let w = 0, T = 0, hp = 0; for (let k = 1; k <= 5; k++) { const [s, t] = kampf(n, id, k * 7, lv); assert.equal(s.phase, 'done', 'hängt ' + id); w += +(s.winner === 0); T += t; hp += s.f[n].hp / s.f[n].maxHp; } out.push(`${id} ${n}x ${lv}: ${w}/5, ${Math.round(T / 300)} s, Rest ${Math.round(hp * 20)} %`); } console.log('Boss ' + out.join(' | '));
});
