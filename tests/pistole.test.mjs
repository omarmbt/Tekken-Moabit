// Geheime Pistole: Szene in der Kampflogik, Nachweis und Online-Ablauf
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step, IN, GAG } from '../js/sim/fight.js';
import { npcController } from '../js/sim/controllers.js';
import { Session } from '../js/net/rollback.js';
import { Pistole, OWNERS, matchText, checkProof, newSalt } from '../js/net/pistole.js';
import { LEVELS } from '../js/sim/controllers.js';

const P = k => ({ id: 'riko', el: 'fire', weapon: k }), duel = (o = {}) => { const s = createState({ p1: P('faust'), p2: P('faust'), match: true, seed: 5, ...o }); while (s.phase !== 'fight') step(s, 0, 0); return s; };
const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const shoot = (s, i = 0) => { const ev = []; for (let t = 0; t < GAG.end + GAG.draw + 5; t++) { step(s, ...s.f.map((_, k) => k === i && t === 0 ? IN.GUN : 0)); ev.push(...s.events); if (t && !s.gag) break; } return ev; };

test('Pistole: Kampf hält an, der andere behält ganz wenig Leben und fällt um', () => {
  const s = duel(), clock = s.clock, ev = shoot(s); assert.deepEqual(ev.filter(e => /^gun/.test(e.type)).map(e => e.type), ['gun', 'gundraw', 'guncue', 'gunshot']);
  assert.equal(s.f[1].hp, GAG.left); assert.equal(s.f[0].hp, s.f[0].maxHp); assert.equal(s.f[1].state, 'down'); assert.ok(clock - s.clock <= 1); assert.equal(s.guns, 1); assert.equal(s.phase, 'fight'); JSON.parse(JSON.stringify(s));
});
test('Pistole besiegt nie, auch nicht mehrmals. Zwei leichte Treffer genügen dann.', () => {
  const s = duel(); for (let n = 0; n < 4; n++) { shoot(s); assert.equal(s.f[1].hp, GAG.left); } s.f[1].hp = 7; shoot(s); assert.equal(s.f[1].hp, 7);
  for (const w of ['faust', 'box']) { const q = duel({ p1: P(w), rules: { arms: 2 } }); shoot(q); q.f[1].hp = GAG.left; for (const f of q.f) { f.state = 'idle'; f.sf = 0; f.safe = 0; } q.f[0].x = -.45; q.f[1].x = .45; q.f[0].z = q.f[1].z = 0; let n = 0; for (let t = 0; t < 60 && q.f[1].hp > 0; t++) { step(q, t === 2 || t === 14 ? IN.PUNCH : 0, 0); n += q.events.filter(e => e.type === 'hit').length; } assert.equal(n, 2, w); assert.equal(q.f[1].hp, 0, w); }
});
test('Pistole geht auch mitten in Treffern und am Zaun, aber nie nach dem K.o. und nicht in Gym oder Straßenkampf', () => {
  for (const st of ['hit', 'airhit', 'down', 'held', 'attack', 'flip', 'broken']) { const s = duel(); s.f[0].state = st; s.f[0].move = st === 'attack' ? 'jab' : null; s.f[0].x = -9.2; s.f[1].x = -8.4; s.f[1].state = st === 'held' ? 'throwA' : 'idle'; shoot(s); assert.equal(s.f[1].hp, GAG.left, st); assert.ok(Math.abs(s.f[1].x) <= 9.2); }
  const s = duel(); s.f[0].hp = 0; s.phase = 'over'; step(s, IN.GUN, 0); assert.equal(s.gag, null); const f = createState({ p1: P(), p2: P() }); step(f, IN.GUN, 0); assert.equal(f.gag, null);
});
test('Pistole wartet, bis ein Spezialangriff vorbei ist', () => {
  const s = duel(); s.f[1].energy = 300; s.f[0].x = -.5; s.f[1].x = .5; let t = 0; while (!s.cine && t++ < 200) step(s, 0, t % 40 === 5 ? IN.SPECIAL : 0); assert.ok(s.cine); step(s, IN.GUN, 0); assert.equal(s.gag, null); while (s.cine) step(s, 0, 0); for (let k = 0; k < 20 && !s.gag; k++) step(s, 0, 0); assert.ok(s.gag); assert.equal(s.gag.who, 0);
});
test('2 gegen 2: alle halten an, getroffen wird nur ein Gegner', () => {
  const s = createState({ p1: P(), p2: P(), p3: P(), p4: P(), match: true, seed: 9 }); while (s.phase !== 'fight') step(s, 0, 0, 0, 0); shoot(s, 2); assert.equal(s.f.filter(f => f.hp === GAG.left).length, 1); assert.equal(s.f[0].hp, s.f[0].maxHp); assert.equal(s.f.findIndex(f => f.hp === GAG.left) & 1, 1);
});
test('Computergegner ziehen nie', () => { for (const l in LEVELS) { const s = duel(), c = [npcController(l, 3), npcController(l, 4)]; for (let t = 0; t < 900; t++) step(s, c[0].read(s, 0), c[1].read(s, 1)); assert.equal(s.guns, 0); } });
test('Nachweis: gilt nur für den eingetragenen Schlüssel, diesen Kampf, diesen Platz und diese Zufallszahlen', async () => {
  const B = box(), mine = new Pistole(B), other = new Pistole(box()), a = newSalt(), b = newSalt(), info = { no: 1, seed: 77, p: [{ id: 0, salt: a }, { id: 1, salt: b }] }; assert.equal(mine.mine, false); assert.ok(mine.create() && other.create()); assert.equal(mine.mine, false); OWNERS.push(mine.code);
  try {
    assert.ok(mine.mine && !other.mine); assert.equal(new Pistole(B).code, mine.code); const text = matchText('ABC234', info, 1, 1, b), q = await mine.prove(text), seen = (o = {}, seat = 1, me = 0, salt = a, code = 'ABC234') => checkProof(q, matchText(code, { ...info, ...o }, seat, me, salt));
    assert.equal(await seen(), true); assert.equal(await seen({ seed: 78 }), false); assert.equal(await seen({ no: 2 }), false); assert.equal(await seen({}, 0), false); assert.equal(await seen({}, 1, 0, newSalt()), false); assert.equal(await seen({}, 1, 0, a, 'XYZ234'), false);
    assert.equal(await checkProof(await other.prove(text), text), false); assert.equal(await checkProof({ k: mine.code, s: (await other.prove(text)).s }, text), false); assert.equal(await checkProof(null, text), false); assert.ok(!JSON.stringify(q).includes(B.getItem('pistole')));
  } finally { OWNERS.pop(); }
});
test('Wegducken: klappt nur kurz vor dem Schuss, einmal pro Kampf, und nur der erste Druck zählt', () => {
  const go = (s, ...at) => { const ev = []; step(s, IN.GUN, 0); for (let n = 0; s.gag && n < 900; n++) { step(s, 0, at.some(a => s.gag.t + 1 >= a && s.gag.t + 1 < a + 4) ? IN.DODGE : 0); ev.push(...s.events.map(e => e.type)); } return ev; }, full = s => s.f[1].hp === s.f[1].maxHp;
  for (const t of [GAG.open, GAG.cue + 15, GAG.shot - 1]) { const s = duel(), ev = go(s, t); assert.ok(full(s) && ev.includes('gunmiss') && !ev.includes('gunshot'), t); assert.equal(s.f[1].state, 'idle'); assert.equal(s.guns, 1); step(s, 0, 0); go(s, t); assert.equal(s.f[1].hp, GAG.left); }
  for (const L of [[GAG.say2 + 5], [GAG.open - 4], [GAG.open - 20, GAG.open + 5], [GAG.shot], []]) { const s = duel(); go(s, ...L); assert.equal(s.f[1].hp, GAG.left, L.join()); step(s, 0, 0); if (L[0] !== GAG.open) { go(s, GAG.open + 5); assert.equal(s.duck, 2); } }
  { const s = duel(); step(s, IN.GUN, IN.DODGE); while (s.gag) step(s, 0, IN.DODGE); assert.equal(s.f[1].hp, GAG.left, 'nur halten zählt nicht'); }
  { const s = duel(); go(s, 30, 200, GAG.open + 6); assert.ok(full(s), 'Drücken vor dem Zielen schadet nicht'); }
});
test('Wegducken online: beide Seiten sehen dasselbe', () => {
  const mk = () => createState({ p1: P(), p2: P(), match: true, seed: 3 }), S = [new Session(mk(), 0), new Session(mk(), 1)], net = []; S[1].guns.add(0);
  for (let t = 0; t < 2000; t++) { for (const i of [0, 1]) { S[i].tick(() => i === 0 ? t > 200 && t < 206 ? IN.GUN : 0 : S[1].s.gag?.t >= GAG.cue + 14 && S[1].s.gag.t < GAG.cue + 18 ? IN.DODGE : 0); if (t % 2 === 0) net.push([t + 7, 1 - i, i, structuredClone(S[i].packet())]); } for (const [at, to, p, m] of net) if (at === t) S[to].onPacket(p, m); }
  for (const x of S) { assert.equal(x.s.guns, 1); assert.equal(x.s.duck, 2); assert.equal(x.s.f[1].hp, x.s.f[1].maxHp); }
});
test('Online: ohne Nachweis kommt die Pistole nie an, mit Nachweis sehen beide dasselbe', () => {
  for (const ok of [false, true]) {
    const mk = () => createState({ p1: P(), p2: P(), match: true, seed: 3 }), S = [new Session(mk(), 0), new Session(mk(), 1)], net = []; if (ok) S[1].guns.add(0);
    for (let t = 0; t < 2000; t++) { for (const i of [0, 1]) { S[i].tick(() => i === 0 && t > 200 && t < 206 ? IN.GUN : 0); if (t % 2 === 0) net.push([t + 5, 1 - i, i, structuredClone(S[i].packet())]); } for (const [at, to, p, m] of net) if (at === t) { const r = S[to].onPacket(p, m); if (!ok && t > 230 && to === 1) assert.equal(r, false); } }
    if (ok) { assert.equal(S[0].s.guns, 1); assert.equal(S[1].s.guns, 1); assert.equal(S[1].s.f[1].hp, GAG.left); } else { assert.equal(S[1].s.guns, 0); assert.equal(S[1].s.f[1].hp, S[1].s.f[1].maxHp); }
  }
});
