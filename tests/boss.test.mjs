// Boss-Kampf: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { step, IN, dirBits, bodyOf, FLIP, BOSS_MOVES } from '../js/sim/fight.js';
import { STUFE, cleanStufe, createBoss, bossHurt, BOSSE, BOSS, PLATZ } from '../js/sim/boss.js';
import { missionController } from '../js/sim/controllers.js';
import { MOVES } from '../js/data/moves.js';
import { cleanTrain } from '../js/net/room.js';

const freunde = n => ['fire', 'water', 'bolt', 'earth'].slice(0, n).map(el => ({ id: 'riko', el, weapon: 'schwert' }));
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

// ---- Freies Training gegen Riesen ----
const ueben = (o = {}, boss = 'beton', n = 1) => createBoss({ team: freunde(n), boss, seed: 4, train: { act: 'fight', move: 'b_smash', hurt: true, fill: 0, aura: false, arms: 0, ...o } });
test('Riesen-Training: endet nie, beide stehen mit vollem Leben wieder auf', () => {
  for (const boss in BOSSE) {
    const s = ueben({}, boss, 2), N = [1, 2].map(k => missionController(k, 'medium')); let auf = 0, wieder = 0;
    for (let t = 0; t < 9000; t++) { if (t % 1500 === 1400) s.f[2].hp = Math.min(s.f[2].hp, 1); if (t % 900 === 100) for (const f of s.f.slice(0, 2)) f.hp = Math.min(f.hp, 1); step(s, N[0].read(s, 0), N[1].read(s, 1)); for (const e of s.events) { if (e.type === 'helped') { auf++; assert.equal(s.f[e.who].hp, s.f[e.who].maxHp); } if (e.type === 'wieder') { wieder++; assert.equal(s.f[2].hp, s.f[2].maxHp); } } assert.notEqual(s.phase, 'done'); assert.equal(s.q.phase, t < 49 ? 'start' : 'fight'); }
    assert.ok(auf > 0, boss + ' auf ' + auf); assert.ok(wieder > 1, boss + ' wieder ' + wieder);
  }
});
test('Riesen-Training: Übungsmodus macht nur den gewählten Angriff, der Riese behält sein Leben', () => {
  for (const boss in BOSSE) for (const move of BOSS_MOVES) {
    const s = ueben({ act: 'drill', move, hurt: false }, boss), seen = new Set(); let n = 0, hits = 0;
    for (let t = 0; t < 2400; t++) { step(s, t % 30 === 0 ? IN.PUNCH : 0); for (const e of s.events) { if (e.type === 'bzug') { n++; seen.add(e.move); } if (e.type === 'hit' && e.to === 0) hits++; } if (!s.stop) assert.ok(s.f[1].hp > s.f[1].maxHp * .9); }
    for (let t = 0; t < 40; t++) step(s); assert.equal(s.f[1].hp, s.f[1].maxHp); assert.deepEqual([...seen], [move], boss); assert.ok(n >= 4, boss + ' ' + move + ' ' + n); assert.ok(hits > 0, 'wer stehen bleibt, wird getroffen: ' + move); assert.equal(s.f[0].hp, s.f[0].maxHp);
  }
});
test('Riesen-Training: vermöbeln lassen, Spezial und Aura immer bereit, eigene Waffe erlaubt', () => {
  const s = ueben({ act: 'still', fill: 3, aura: true, arms: 2 }), ev = []; assert.equal(s.f[0].weapon, 'schwert');
  for (let t = 0; t < 3000; t++) { const [f, o] = s.f, d = Math.hypot(o.x - f.x, o.z - f.z); step(s, d > bodyOf(o) + 1 ? dirBits(o.x - f.x, o.z - f.z) : t % 2 ? IN.PUNCH : 0); ev.push(...s.events); assert.equal(s.f[0].energy > 299, true); assert.ok(s.f[0].power > 0); }
  assert.ok(!ev.some(e => e.type === 'bzug')); assert.ok(ev.some(e => e.type === 'taumel')); assert.ok(ev.filter(e => e.type === 'hit' && e.to === 1).length > 30); assert.equal(s.f[0].hp, s.f[0].maxHp);
});
test('Riesen-Training im Raum: Spezial und Aura gelten für alle Freunde, fremde Einstellungen werden geprüft', () => {
  for (const all of [true, false]) { const s = ueben({ fill: 2, aura: true, all }, 'nacht', 3); for (let t = 0; t < 200; t++) step(s); s.f.slice(0, 3).forEach((f, i) => { assert.equal(f.energy >= 200, all || !i); assert.equal(f.power > 0, all || !i); }); assert.ok(!(s.f[3].power > 0)); }
  const t = cleanTrain({ boss: 'toString', bact: 'x', bmove: 'jab', fill: 9, weap: '<b>', hurt: 1 }); assert.deepEqual([t.boss, t.bact, t.bmove, t.fill, t.weap, t.hurt], ['beton', 'fight', 'b_smash', 3, '', true]);
});
// ---- Am Riesen hoch (klettern.js) ----
import { KLETTER } from '../js/sim/klettern.js';
import { KONTER, konterOf } from '../js/sim/konter.js';
const klettern = (every, o = {}) => { const s = live(o.n || 1, o.boss), k = s.q.n; s.f[0].weapon = o.w || 'faust'; s.f[k].x = s.f[0].x + 3; s.f[k].z = s.f[0].z; zone(s); const ev = []; let c = 0, top = 0; for (let t = 0; t < 500; t++) { const q = konterOf(s, 0); step(s, o.block ? t >= 26 && !q && t < 34 ? IN.BLOCK : q && q.t > KONTER.deaf - (q.p === 'wait' ? 0 : 99) && c++ % every === 0 ? IN.PUNCH : 0 : t === 22 ? IN.DODGE : q && q.t > KONTER.deaf - (q.p === 'wait' ? 0 : 99) && c++ % every === 0 ? IN.PUNCH : 0); ev.push(...s.events); top = Math.max(top, s.f[0].y); s.f[k].cool = 1e9; if (o.look) o.look(s, t); } return { s, ev, top, H: ev.filter(e => e.type === 'hit' && e.konter) }; };
test('Am Riesen hoch: perfekt ausgewichen, hochgerannt, oben draufgeschlagen, sicher gelandet', () => {
  const D = new Set(); for (const boss in BOSSE) for (const w of ['faust', 'hammer', 'bogen']) { const r = klettern(4, { boss, w }); assert.equal(r.ev.filter(e => e.type === 'konter').length, 1); assert.ok(r.H.length > 12, String(r.H.length)); assert.ok(r.top > 2.5, String(r.top)); assert.equal(r.s.konter.length, 0); assert.equal(r.s.f[0].hp, 1000); assert.equal(r.s.f[0].y, 0); assert.notEqual(r.s.f[1].state, 'kontD'); D.add(r.H.reduce((n, e) => n + e.dmg, 0)); } assert.equal(D.size, 1, 'alle Waffen und Riesen gleich');
  assert.ok(klettern(4, { block: true }).H.length > 12); assert.ok(klettern(40).H.length < 8); const ohne = klettern(9999); assert.equal(ohne.s.konter.length, 0);
});
test('Am Riesen hoch: Freunde schlagen weiter, stirbt der Riese dabei, kommt der Kletterer heil herunter', () => {
  let r = klettern(4, { n: 2, look: (s, t) => { if (t === 60) { assert.equal(s.f[2].state, 'kontD'); const h = s.f[2].hp; bossHurt(s, 1, 2, MOVES.jab, { who: 1, to: 2, x: 0, y: 1, z: 0 }, 1); assert.ok(s.f[2].hp < h); assert.equal(s.f[2].state, 'kontD'); } } }); assert.ok(r.H.length > 12);
  r = klettern(4, { look: (s, t) => { if (t === 80) s.f[1].hp = 1; } }); assert.equal(r.s.konter.length, 0); assert.equal(r.s.f[0].y, 0); assert.ok(['won'].includes(r.s.q.phase), r.s.q.phase);
});
test('Halbzeit: bei halbem Leben kommt genau einmal der eigene Angriff, immer mit Warnung und sicherem Platz', () => {
  for (const boss in BOSSE) {
    const s = live(1, boss), b = s.f[1]; s.f[0].x = -11; s.f[0].z = 0; b.x = 0; b.z = 0; b.cool = 0; b.hp = b.maxHp * .49; const ev = [], Z = new Map();
    for (let t = 0; t < 420; t++) { s.f[0].hp = 1000; step(s, 0); ev.push(...s.events); for (const z of s.q.zones) if (!Z.has(z.id)) Z.set(z.id, { ...z, move: b.move }); if ([...Z.values()].some(z => z.move === 'b_halb') && b.state !== 'attack') b.cool = 1e9; }
    assert.equal(ev.filter(e => e.type === 'halbzeit').length, 1, boss); assert.ok(s.q.halb); const L = [...Z.values()].filter(z => z.move === 'b_halb'); assert.ok(L.length > 1 && L.length < 40, boss + L.length);
    for (const z of L) assert.ok(z.at >= 30, boss + ' Warnung ' + z.at);
    const zeiten = [...new Set(L.map(z => z.at))]; for (const at of zeiten) { let frei = 0; for (let x = -10; x <= 10; x += .5) for (let z = -7; z <= 7; z += .5) if (L.every(q => { if (Math.abs(q.at - at) > 3) return true; const l = Math.hypot(x - q.x, z - q.z); return l > q.r + .3 || l < (q.r0 || 0) - .3; })) frei++; assert.ok(frei > 40, boss + ' sichere Plätze ' + frei); }
  }
});
const taumel = (n, look = () => {}, tipp = () => true) => { const s = live(n), b = s.f[n]; b.x = b.z = 0; s.f.slice(0, n).forEach((f, i) => { f.x = [-1.9, 1.9, 0, 0][i]; f.z = [0, 0, 1.9, -1.9][i]; f.hp = f.maxHp; }); b.state = 'broken'; b.sf = 0; b.guard = 0; s.q.auf = 0; const ev = []; for (let t = 0; t < 700; t++) { look(s, t); step(s, ...s.f.slice(0, n).map((_, i) => t % 6 === 0 && tipp(i, t) ? IN.PUNCH : 0)); ev.push(...s.events); } return { s, ev, zu: ev.filter(e => e.type === 'gemeinsam'), S: ev.filter(e => e.type === 'hit' && e.schluss) }; };
test('Team-Abschluss: wer beim Taumeln nah ist und tippt, klettert mit, alle schlagen zusammen zu', () => {
  for (const n of [1, 2, 4]) { const r = taumel(n); assert.equal(r.zu.length, n > 1 ? 1 : 0); assert.equal(r.S.length, n, `${n} Schlusshiebe`); assert.equal(r.s.konter.length, 0); r.s.f.slice(0, n).forEach(f => { assert.equal(f.y, 0); assert.ok(f.hp > 0); }); assert.notEqual(r.s.f[n].state, 'broken'); if (n > 1) assert.equal(r.zu[0].n, n); }
  const a = taumel(1).S[0].dmg, z = taumel(2).S[0].dmg; assert.ok(z > a * 1.4, `${a} ${z}`);
  assert.equal(taumel(2, () => {}, i => !i).S.length, 1, 'wer nicht tippt, bleibt unten');
  const tot = taumel(2, s => { if (s.konter.length > 1 && s.konter.every(c => c.p === 'hit')) s.f[2].hp = Math.min(s.f[2].hp, 1); }); assert.equal(tot.s.konter.length, 0); assert.equal(tot.s.q.phase, 'won'); tot.s.f.slice(0, 2).forEach(f => assert.equal(f.y, 0));
});
test('Aufhelfen: zu zweit doppelt so schnell, Helfer bekommen Energie, Stufen werden geprüft', () => {
  const zeit = k => { const s = live(4); s.q.lives = 0; const f = s.f[0]; f.x = -9; f.z = 0; f.hp = 0; f.state = 'ko'; f.sf = 0; s.f.slice(1, 4).forEach((o, i) => { o.x = i < k ? -9 + (i ? -.8 : .8) : 9; o.z = i < k ? 0 : i * 2; o.energy = 0; }); for (let t = 1; t < 400; t++) { step(s); const e = s.events.find(e => e.type === 'helped'); if (e) { assert.ok(e.by >= 1 && s.f[e.by].energy >= 25); assert.equal(s.f[3].energy, 0); return t; } } return 1e9; };
  const a = zeit(1), b = zeit(2); assert.ok(a < 400 && b < a * .65, `${a} ${b}`);
  assert.deepEqual([0, 1, 2, 3, '1', null, undefined, {}].map(cleanStufe), [0, 1, 2, 0, 0, 0, 0, 0]); const L = STUFE.map((_, stufe) => createBoss({ team: freunde(2), boss: 'glut', seed: 1, stufe }).f[2].maxHp); assert.ok(L[0] < L[1] && L[1] < L[2]);
});
import { BEUTE, TEILE, PLUS, cleanBeute, beuteVon, plusVon, erbeuten } from '../js/data/beute.js';
import { FUNDE } from '../js/data/fund.js';
import { cleanLook } from '../js/data/looks.js';
import { createState } from '../js/sim/fight.js';
import { createWelt } from '../js/sim/welt.js';
test('Beute: jeder Sieg bringt sicher ein Teil, stärker nur gegen Riesen und in den Schattentoren', () => {
  for (const id in BEUTE) { const w = cleanBeute(); let n = 0; for (; w[id] < TEILE; n++) { const e = erbeuten(w, id, 0); assert.equal(e.neu.length, 1); assert.equal(e.fertig, w[id] === TEILE); } assert.equal(n, TEILE); assert.ok(erbeuten(w, id, 1).taler > 0); assert.equal(w[id], TEILE); assert.equal(BEUTE[id].teile.length, TEILE); }
  assert.deepEqual(cleanBeute({ beton: 99, glut: 'x', nacht: -3 }), { beton: 4, glut: 0, nacht: 0 });
  const L = cleanLook({ weapon: 'schwert', beute: 'glut' }); assert.equal(L.beute, 'glut'); assert.equal(cleanLook({ weapon: 'stab', beute: 'glut' }).beute, undefined); assert.equal(cleanLook({ weapon: 'faust', beute: 'toString' }).beute, undefined); assert.equal(beuteVon(L, 'faust'), '');
  const p = { id: 'riko', el: 'fire', weapon: 'schwert', beute: 'glut' }, b = createBoss({ team: [p, { ...p, beute: '' }], boss: 'beton', seed: 1 }); assert.equal(b.f[0].weapon, 'schwert'); assert.equal(b.f[1].weapon, 'faust'); assert.ok(b.f[0].beute && !b.f[1].beute && !b.f[2].beute);
  assert.equal(b.f[0].plus, PLUS); assert.equal(b.f[1].plus, 1); assert.equal(createState({ p1: p, p2: p }).f[0].plus, 1, 'gegen Freunde keine Wirkung'); assert.equal(createBoss({ team: [p], boss: 'beton', train: { arms: 2, act: 'still' } }).f[0].plus, 1);
  { const w = createWelt({ team: [{ ...p, xp: 0 }] }).f[0]; assert.equal(w.beute, 'glut'); assert.equal(w.plus, PLUS); }
  const hau = plus => { const s = live(1), f = s.f[0], g = s.f[1]; Object.assign(f, { weapon: 'schwert', plus, x: g.x - g.big * .5 - 1, z: g.z, fx: 1, fz: 0 }); const h = g.hp; step(s, 16); for (let t = 0; t < 30; t++) step(s, 0); return h - g.hp; }; assert.ok(hau(1) > 0); assert.ok(Math.abs(hau(PLUS) / hau(1) - PLUS) < .04, `${hau(PLUS)} ${hau(1)}`);
  assert.deepEqual([plusVon(''), plusVon('glut'), plusVon('dorn')], [1, PLUS, FUNDE.dorn.plus]);
});
