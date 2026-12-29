// Ein Hauptkämpfer für alles: Level, Ränge, Zusammenlegen alter Spielstände. Die alten Stände sind so gebaut, wie Version 5.68 sie gespeichert hat.
import test from 'node:test';
import assert from 'node:assert/strict';
const box = new Map(); globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) };
const P = await import('../js/data/profile.js'), L = await import('../js/data/level.js'), { FIGHTERS, statsOf } = await import('../js/data/fighters.js'), { cleanWelt, RUDEL } = await import('../js/data/welt.js'), { createWelt, wachsen, wuchtWelt } = await import('../js/sim/welt.js'), { newFighter, wucht, step } = await import('../js/sim/fight.js'), { cleanLook } = await import('../js/data/looks.js'), { cleanWho } = await import('../js/net/room.js');
const st = (kraft = 0, leben = 0, tempo = 0, energie = 0) => ({ kraft, leben, tempo, energie });
const figur = (name, level, xp, stats, o = {}) => ({ name, look: { sex: 'm', hair: '#15100f', outfit: 'jagd' }, level, xp, stats, wins: 3, weg: { tech: ['griff'], ueb: { dodge: 4 }, ziel: 'auge' }, kar: { k: 10, s: 4, best: 3, kombo: 7, r: { beton: 1 }, w: { schwert: 50 } }, ...o });
const wallet = (welt = {}) => ({ coins: 777, gifts: 2, owned: ['spark:gold'], umbau: true, fights: 40, beute: { beton: 4 }, meister: { schwert: 160 }, welt: { xp: 0, licht: 12, stufe: 4, zu: { wurzel: { at: 5, von: 'A' } }, pkt: st(), siege: 9, ...welt } });
const alt = (slots, w) => { const roh = JSON.stringify({ v: 2, slots, wallet: w }); box.clear(); box.set('profil', roh); P.load(); return roh; };
const linkAlt = (slots, w) => btoa(unescape(encodeURIComponent(JSON.stringify({ s: slots, w })))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const bleibt = () => { const w = P.wallet; assert.deepEqual([w.coins, w.gifts, w.owned, w.fights, w.meister.schwert, w.welt.licht, w.welt.stufe, w.welt.siege, w.welt.zu.wurzel.von], [777, 2, ['spark:gold'], 40, 160, 12, 4, 9, 'A']); assert.ok(JSON.stringify(w.beute.beton) !== JSON.stringify(cleanBeute(null).beton)); };
import { cleanBeute } from '../js/data/beute.js';

test('Level: bis 100, jedes dauert länger, Ränge an den richtigen Stellen', () => {
  for (let l = 1; l < 100; l++) { assert.ok(L.need(l + 1) > L.need(l)); assert.equal(L.levelOf(L.gesamt({ level: l, xp: 0 })).lv, l); assert.equal(L.levelOf(L.gesamt({ level: l, xp: L.need(l) - 1 })).lv, l); } assert.equal(L.levelOf(1e12).lv, 100);
  for (const [l, r] of [[1, 'E'], [10, 'E'], [11, 'D'], [25, 'D'], [26, 'C'], [40, 'C'], [41, 'B'], [60, 'B'], [61, 'A'], [80, 'A'], [81, 'S'], [100, 'S']]) assert.equal(L.rangOf(l), 'Rang ' + r);
  let xp = 0; for (let lv = 0; lv < 40; lv++) { assert.equal(L.levelOf(xp).lv, lv + 1); xp += 30 + 20 * lv; } // dieselbe Kurve wie früher in der Welt
});
test('Alter Stand: ein Kämpfer ohne offene Welt wird nicht gefragt und verliert nichts', () => {
  const roh = alt([figur('SOLO', 25, 0, st(10, 10, 4, 0)), null, null], wallet({ stufe: 4 })), f = FIGHTERS.p1; assert.equal(P.wallet.frage, ''); assert.equal(f.level, 25); assert.deepEqual(f.stats, { ...st(10, 10, 4, 0), ausdauer: 0 }); assert.equal(P.points(f), 1); assert.equal(P.wallet.welt.xp, L.gesamt(f)); bleibt(); assert.equal(box.get('profil_vorher'), roh);
  const eins = box.get('profil'); P.load(); assert.equal(box.get('profil'), eins, 'zweites Laden ändert nichts'); assert.equal(box.get('profil_vorher'), roh);
});
test('Alter Stand: Welt war weiter, also gilt ihr Level mit ihren Punkten', () => {
  alt([null, figur('WOLF', 5, 140, st(4)), null], wallet({ xp: 1680 + 200, pkt: st(5, 5, 1, 1) })); const f = FIGHTERS.p1; assert.equal(P.wallet.frage, 'neu'); assert.equal(f.name, 'WOLF'); assert.equal(f.level, 13); assert.equal(L.gesamt(f), 1880); assert.deepEqual(f.stats, { ...st(5, 5, 1, 1), ausdauer: 0 }); assert.equal(P.points(f), 1); bleibt();
});
test('Alter Stand: Balken bleibt gleich voll, nie weniger Level', () => { for (let l = 1; l <= 25; l++) { alt([figur('A', l, 40 + 20 * l, st())], wallet()); const f = FIGHTERS.p1; assert.equal(f.level, l); if (l < 25) assert.ok(Math.abs(f.xp / P.need(l) - .5) < .05); } });
test('Mehrere Kämpfer: höchstes Level, Fortschritt zusammen, Wahl und Tauschen ohne Verlust', () => {
  alt([figur('ABU VEGETA', 17, 50, st(8, 8)), figur('ANDERER', 9, 0, st(2), { look: { sex: 'f', hair: '#8e1d24' }, weg: { tech: ['fels'], ueb: { dodge: 9, parry: 3 }, ziel: '' }, kar: { k: 5, s: 2, best: 5, kombo: 4, r: { glut: 2 }, w: { schwert: 7, stab: 3 } } }), null], wallet({ xp: 500, pkt: st(3) }));
  let f = FIGHTERS.p1; assert.equal(P.wallet.frage, 'wahl'); assert.equal(f.name, 'ABU VEGETA'); assert.equal(f.level, 17); assert.deepEqual(f.weg.tech.sort(), ['fels', 'griff']); assert.equal(f.weg.ueb.dodge, 9); assert.equal(f.wins, 6); assert.deepEqual([f.kar.k, f.kar.s, f.kar.best, f.kar.kombo, f.kar.r.beton, f.kar.r.glut, f.kar.w.schwert, f.kar.w.stab], [15, 7, 5, 7, 1, 2, 57, 3]); bleibt();
  const total = L.gesamt(f), kar = structuredClone(f.kar), farbe = f.look.hair; assert.deepEqual(P.wallet.alt.map(a => [a.name, a.level]), [['ANDERER', 9]]);
  P.load(); assert.equal(P.wallet.frage, 'wahl', 'unbeantwortet wird wieder gefragt'); assert.ok(P.tauschen(0)); P.beantwortet(); f = FIGHTERS.p1; assert.equal(f.name, 'ANDERER'); assert.equal(f.look.sex, 'f'); assert.equal(L.gesamt(f), total); assert.deepEqual(f.kar, kar); assert.deepEqual(P.wallet.alt.map(a => [a.name, a.level]), [['ABU VEGETA', 17]]);
  P.load(); assert.equal(P.wallet.frage, ''); P.tauschen(0); f = FIGHTERS.p1; assert.equal(f.name, 'ABU VEGETA'); assert.equal(f.look.hair, farbe); assert.equal(L.gesamt(f), total); assert.equal(P.wallet.alt[0].name, 'ANDERER');
});
test('Alter Sicherungslink wird genauso zusammengelegt, neuer Link geht hin und zurück', () => {
  const q = P.fromCode(linkAlt([figur('EINS', 12, 0, st(5)), figur('ZWEI', 20, 0, st(5, 5)), null], wallet({ xp: 100 }))); assert.equal(q[0].name, 'ZWEI'); assert.equal(q[0].level, 20); P.apply(q); bleibt(); assert.equal(P.wallet.frage, 'wahl'); assert.equal(P.wallet.alt[0].name, 'EINS');
  const r = P.fromCode(P.toCode()); assert.deepEqual(r[0], FIGHTERS.p1); assert.deepEqual(r.wallet, P.wallet); const vor = P.wallet.coins, a = P.fromCode(linkAlt(null, null)); assert.equal(a, null);
  const liste = btoa(JSON.stringify([figur('URALT', 3, 0, st(1)), null, null])).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_'), u = P.fromCode(liste); P.apply(u); assert.equal(FIGHTERS.p1.name, 'URALT'); assert.equal(P.wallet.coins, vor);
});
test('Ohne eigenen Kämpfer: der erste übernimmt das Level aus der Welt', () => { alt([null, null, null], wallet({ xp: 1680, pkt: st(4, 4) })); assert.equal(FIGHTERS.p1, null); assert.equal(P.wallet.welt.xp, 1680); const f = P.anlegen({ name: 'NEU', look: cleanLook({}), level: 1, xp: 0, stats: { ...st(), ausdauer: 0 }, wins: 0 }); assert.equal(f.level, 13); assert.equal(f.stats.leben, 4); bleibt(); });
test('Welt und Kämpfe füllen dasselbe Level, es geht nie zurück', () => {
  alt([figur('A', 10, 0, st())], wallet()); const f = FIGHTERS.p1, t = L.gesamt(f), g = P.wallet.gifts; assert.equal(P.erreicht(t - 50), 0); assert.equal(L.gesamt(f), t); assert.equal(P.erreicht(t + P.need(10)), 1); assert.equal(f.level, 11); assert.equal(P.wallet.gifts, g + 1); P.gainXp(f, P.need(11)); P.store(); assert.equal(P.wallet.welt.xp, L.gesamt(f)); assert.equal(cleanWelt(P.wallet.welt).xp, L.gesamt(f));
});
test('Level macht begrenzt stärker, auch mit Level 100', () => {
  const voll = newFighter({ id: 'x', el: 'fire', stats: statsOf({ stats: { ...st(40, 40), ausdauer: 20 } }) }, 0, 2), null_ = newFighter({ id: 'x', el: 'fire' }, 0, 2), k = voll.maxHp * voll.mDmg / (null_.maxHp * null_.mDmg); assert.ok(k > 1.7 && k < 2.4, k); for (const v of [1, 5, 10]) assert.equal(L.wirk(v), v);
});
test('Schub: Schwächere bekommen etwas dazu, bleiben aber schwächer', () => {
  for (const [a, b] of [[1, 5], [1, 20], [10, 40], [30, 31], [40, 100], [1, 100]]) {
    const pkt = n => { const v = Math.min(40, n / 2); return { ...st(v, v), ausdauer: 0 }; }, X = l => L.gesamt({ level: l, xp: 0 }), W = (l, top) => { const f = { hp: 1, maxHp: 1 }; wachsen(f, X(l), pkt(l), 1 + L.schub(wuchtWelt(X(l), pkt(l)), wuchtWelt(X(top), pkt(top)))); return f.maxHp * f.mDmg; }; assert.ok(W(a, b) > W(a, a) && W(a, b) < W(b, b), `Welt ${a}/${b}`);
    const K = (l, top) => { const f = newFighter({ id: 'x', el: 'fire', stats: L.wirksam(pkt(l)), extra: L.schub(wucht(L.wirksam(pkt(l))), wucht(L.wirksam(pkt(top)))) }, 0, 2); return f.maxHp * f.mDmg; }; assert.ok(K(a, b) > K(a, a) && K(a, b) < K(b, b), `Kampf ${a}/${b}`);
  } assert.equal(L.schub(2, 1), 0);
});
test('Welt: Gegner wachsen mit, aber nur bis kurz unter den Schwächsten', () => { const s = createWelt({ team: [{ id: 'riko', el: 'fire', weapon: 'faust', xp: L.gesamt({ level: 60, xp: 0 }), pkt: {} }] }); assert.equal(s.f[0].wl, 60); let da = 0; const t = RUDEL[0]; s.f[0].x = t.x; s.f[0].z = t.z + 12; for (let k = 0; k < 60; k++) step(s, ...s.f.map(() => 0)); s.f.slice(1).forEach(f => { if (!f.out) { da++; assert.ok(f.wl >= 51 && f.wl < 60); } }); assert.ok(da); });
test('Training sieht man am Körper, schlank bleiben schaltet es ab, online wird alles begrenzt', () => {
  alt([figur('A', 25, 0, st(10))], wallet()); const f = FIGHTERS.p1; assert.ok(f.look.fit > .3 && f.look.fit < .6); f.look = cleanLook({ ...f.look, schlank: true }); P.store(); assert.equal(f.look.fit, undefined); assert.equal(cleanLook({ fit: 99 }).fit, undefined); assert.equal(cleanLook({ fit: .33 }).fit, .35);
  const w = cleanWho({ name: 'X', look: f.look, level: 9999, stats: { kraft: 9999, ausdauer: 9999, leben: 9999 } }); assert.equal(w.level, 100); assert.ok(Object.values(w.stats).reduce((a, b) => a + b, 0) <= 100); assert.deepEqual(cleanWho(w), w); assert.equal(Object.values(cleanWho({ level: 3, stats: { kraft: 9 } }).stats).reduce((a, b) => a + b), 3);
});
