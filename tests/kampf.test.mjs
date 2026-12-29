// 5.72 Kampfregeln: kurze Kombos, Finisher, zwei Waffen, gefundene Waffen, leichte und schwere Gegner, Zeitgrenzen
import test from 'node:test'; import assert from 'node:assert/strict';
import { createState, step, IN, FINISH, WECHSEL, MATCH } from '../js/sim/fight.js';
import { MOVES, COMBOS, FINISHER, KILL, FIN_NAMES, comboVon } from '../js/data/moves.js';
import { FUNDE, SCHWACH, STARK, SIEGEL_MAX, cleanFund, fundWaffe } from '../js/data/fund.js';
import { createWelt, standVon, cleanStand, tragVon, siegelbar } from '../js/sim/welt.js';
import { createBoss, bossHurt, MUEDE } from '../js/sim/boss.js';
import { cleanLook, zweitVon, ZWEIT } from '../js/data/looks.js';
import { INPUT_MASK } from '../js/net/rollback.js';
import { npcController } from '../js/sim/controllers.js';
import { Input } from '../js/ui/input.js';
const paar = (o = {}, r = {}) => { const s = createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert', zweit: 'hammer', ...o }, p2: { id: 'amal', el: 'water', weapon: 'faust' }, match: true, rules: { arms: 2, ...r }, items: false, seed: 4 }); s.phase = 'fight'; Object.assign(s.f[0], { x: -.6, z: 0, fx: 1, fz: 0 }); Object.assign(s.f[1], { x: .6, z: 0, fx: -1, fz: 0 }); return s; };
const lauf = (s, n, bits = 0, E = []) => { for (let i = 0; i < n; i++) { step(s, i ? 0 : bits, 0); E.push(...s.events); } return E; };
test('Kombos: fünf kurze, je drei Tasten, alle verschieden, und die Anzeige erkennt sie', () => {
  assert.equal(COMBOS.length, 5); assert.equal(new Set(COMBOS.map(c => c.steps.join())).size, 5); for (const c of COMBOS) { assert.equal(c.steps.length, 3); assert.ok(c.steps.every(k => k === 'punch' || k === 'kick')); assert.equal(comboVon(c.moves), c); for (const id of c.moves) assert.ok(MOVES[id], id); } assert.equal(comboVon(['jab', 'jab', 'jab']), null);
});
test('Finisher: nur verdient, nur gegen fast Besiegte, dann besiegt er immer', () => {
  const w = Object.keys(FIN_NAMES); assert.equal(w.length, 6); for (const k of w) { assert.ok(FINISHER[k].hits.every(t => t < KILL.slam)); assert.equal(MOVES['fin_' + k].energy, 0); }
  { const s = paar(); s.f[1].hp = 100; const E = lauf(s, 60, IN.SPECIAL); assert.ok(!E.some(e => e.type === 'cine'), 'nicht verdient'); }
  { const s = paar(); s.f[0].fin = 1; lauf(s, 3); assert.equal(s.f[0].fin, 1, 'Gegner noch zu fit'); s.f[1].hp = s.f[1].maxHp * FINISH.at; const E = lauf(s, 2); assert.equal(s.f[0].fin, 2); assert.ok(E.some(e => e.type === 'reif')); }
  for (const k of w) { const s = paar({ weapon: k, zweit: '' }); s.f[0].fin = 1; s.f[1].hp = 200; lauf(s, 2); const E = lauf(s, 260, IN.SPECIAL); assert.ok(E.some(e => e.type === 'cine' && e.fin === k), k); assert.ok(E.some(e => e.type === 'fin')); assert.equal(s.f[1].hp, 0); assert.equal(s.f[0].wins, 1); assert.equal(E.filter(e => e.type === 'kodown').length, 1); }
  { const s = paar(); s.f[0].fin = 1; s.f[1].hp = 200; lauf(s, 2); for (let i = 0; i < 80; i++) step(s, i ? 0 : IN.SPECIAL, IN.BLOCK); assert.ok(s.f[1].hp > 0, 'Block hält ihn auf'); assert.equal(s.f[0].fin, 0, 'und er ist weg'); }
  { const s = paar(), E = []; for (let i = 0; i < 260; i++) { step(s, i % 9 === 0 ? IN.PUNCH : 0, 0); E.push(...s.events); } assert.equal(E.some(e => e.type === 'verdient'), E.some(e => e.type === 'hit' && e.combo >= FINISH.combo)); }
});
test('Zwei Waffen: wechseln geht im Stand und mitten in der Kombo, nie die Waffe verlieren', () => {
  const s = paar(); assert.equal(s.f[0].w2.weapon, 'hammer'); const E = lauf(s, 3, IN.WECHSEL); assert.equal(s.f[0].weapon, 'hammer'); assert.equal(s.f[0].w2.weapon, 'schwert'); assert.ok(E.some(e => e.type === 'wechsel')); lauf(s, 3, IN.WECHSEL); assert.equal(s.f[0].weapon, 'hammer', 'kurze Pause'); lauf(s, WECHSEL.pause); lauf(s, 3, IN.WECHSEL); assert.equal(s.f[0].weapon, 'schwert');
  { const s = paar(); lauf(s, 1, IN.PUNCH); let t = 0; while (!s.f[0].connected && t++ < 30) step(s, 0, 0); assert.equal(s.f[0].state, 'attack'); step(s, IN.WECHSEL, 0); const L = []; for (let i = 0; i < 60; i++) { step(s, i === 6 ? IN.PUNCH : 0, 0); L.push(...s.events.filter(e => e.type === 'hit').map(e => e.move)); } assert.ok(L.includes('hammer_cross'), L.join()); }
  assert.equal(paar({}, { arms: 0 }).f[0].w2, null); assert.equal(paar({}, { arms: 1 }).f[0].w2, null); assert.equal(INPUT_MASK & (IN.WECHSEL | IN.SIEGEL), IN.WECHSEL | IN.SIEGEL);
  for (const w of ['faust', 'box', 'schwert', 'bogen']) assert.notEqual(zweitVon({ weapon: w }), w); assert.equal(cleanLook({ weapon: 'stab', zweit: 'stab' }).zweit, undefined); assert.equal(cleanLook({ zweit: 'toString' }).zweit, undefined); assert.equal(zweitVon(cleanLook({ weapon: 'stab', zweit: 'hammer' })), 'hammer'); assert.ok(!ZWEIT.includes('bogen'));
});
const held = (o = {}) => ({ id: 'riko', el: 'fire', weapon: 'schwert', zweit: 'hammer', xp: 900, ...o }), welt = (team, o = {}) => { const s = createWelt({ team, welt: { stufe: 3 }, seed: 5, ...o }); for (let i = 0; i < 40; i++) step(s, 0, 0); return s; };
test('Gefundene Waffen: stärker, nutzen sich ab, warnen vorher, die eigene bleibt immer', () => {
  for (const k in FUNDE) assert.ok(FUNDE[k].plus > 1 && FUNDE[k].uses > 10 && ['schwert', 'hammer', 'stab'].includes(FUNDE[k].art)); assert.equal(SCHWACH.length + STARK.length, Object.keys(FUNDE).length); for (const a of STARK) for (const b of SCHWACH) assert.ok(FUNDE[a].plus > FUNDE[b].plus);
  const s = welt([held({ fund: { trag: ['rost', WECHSEL.warn + 1] } })]), f = s.f[0]; assert.equal(f.weapon, 'schwert'); assert.equal(f.beute, ''); assert.deepEqual(tragVon(f), ['rost', WECHSEL.warn + 1]); step(s, IN.WECHSEL); assert.equal(f.beute, 'rost'); assert.equal(f.plus, FUNDE.rost.plus);
  const E = [], g = s.f[1]; for (let i = 0; i < 1500 && f.beute; i++) { Object.assign(g, { out: false, hp: 5000, maxHp: 5000, x: f.x + 1, z: f.z, wach: true }); if (!['hit', 'idle'].includes(g.state)) { g.state = 'idle'; g.sf = 0; g.y = 0; } g.taken = g.lock = 0; g.safe = 0; f.hp = f.maxHp; f.fx = 1; f.fz = 0; f.tg = 1; step(s, i % 40 === 0 ? IN.PUNCH : 0, 0); E.push(...s.events); }
  assert.ok(E.some(e => e.type === 'wwarn')); assert.ok(E.some(e => e.type === 'wbreak' && e.beute === 'rost')); assert.equal(f.weapon, 'schwert'); assert.equal(f.uses, -1); assert.equal(f.w2.weapon, 'hammer'); assert.equal(tragVon(f), null);
});
test('Siegel: macht die gefundene Waffe für immer zur eigenen, Aufheben tauscht nie Stark gegen Schwach', () => {
  const s = welt([held({ fund: { siegel: 1, trag: ['dorn', 9] } }), held()]), f = s.f[0]; assert.ok(!siegelbar(f)); step(s, IN.WECHSEL, 0); assert.ok(siegelbar(f)); const leg = (w, o) => { s.q.beute.push({ id: 70, art: w ? 'fund' : 'siegel', ...(w ? { w } : {}), x: o.x, z: o.z, t: 30 }); step(s, 0, 0); }; leg('rost', f); assert.equal(f.beute, 'dorn'); s.q.beute = [];
  step(s, IN.SIEGEL, 0); assert.ok(s.events.some(e => e.type === 'gebunden' && e.beute === 'dorn')); assert.equal(f.uses, -1); assert.equal(f.siegel, 0); assert.ok(!siegelbar(f));
  leg('', s.f[1]); assert.deepEqual([f.siegel, s.f[1].siegel], [1, 1], 'jeder Freund bekommt eins'); s.f[1].x += 9; leg('ramme', s.f[1]); assert.equal(s.f[1].beute, 'ramme');
  const st = cleanStand(JSON.parse(JSON.stringify(standVon(s, [0, 1, -1]))), 3), t = createWelt({ team: [held(), held(), held({ fund: { trag: ['mast', 3] } })], welt: { stufe: 3 }, stand: st }); assert.equal(t.f[1].beute, 'ramme'); assert.equal(t.f[1].siegel, 1); assert.deepEqual(tragVon(t.f[2]), ['mast', 3]);
  assert.deepEqual(cleanFund({ siegel: 99, eigen: ['dorn', 'dorn', 'toString', 5], trag: ['rost', 1e9] }), { siegel: SIEGEL_MAX, eigen: ['dorn'], trag: ['rost', FUNDE.rost.uses] }); assert.deepEqual(cleanFund(null), { siegel: 0, eigen: [], trag: null }); assert.equal(cleanFund({ trag: ['constructor', 4] }).trag, null); assert.equal(fundWaffe('dorn').uses, FUNDE.dorn.uses);
});
test('Zeitgrenzen: ohne Zeitlimit endet eine Runde nach fünf Minuten, ein Riese wird irgendwann müde', () => {
  const s = paar({}, { time: 0 }); let n = 0; while (s.phase === 'fight' && n < MATCH.lang + 100) { s.f[0].x = -4; s.f[1].x = 4; step(s, 0, 0); n++; } assert.ok(Math.abs(n - MATCH.lang) < 5, String(n));
  const hau = time => { const b = createBoss({ team: [{ id: 'riko', el: 'fire', weapon: 'faust' }], boss: 'beton', seed: 1 }); b.q.time = time; const h = b.f[1].hp; bossHurt(b, 0, 1, MOVES.jab, { who: 0, to: 1, x: 0, y: 1, z: 0 }, 1); return h - b.f[1].hp; }; assert.ok(hau(MUEDE.ab + 1) > hau(0) * 1.4); assert.ok(hau(MUEDE.ende + 1) > hau(MUEDE.ab + 1) * 1.8);
});
test('Einfache Steuerung: ein Knopf blockt oder weicht aus', () => {
  const was = (o, stick) => Input.prototype.abwehr.call({ warnung: '', pointers: new Map(stick ? [[1, { side: 'stick', dx: 1, dy: 0 }]] : []), ...o }); assert.equal(was({}), IN.BLOCK); assert.equal(was({}, true), IN.DODGE); assert.equal(was({ warnung: 'dodge' }), IN.DODGE); assert.equal(was({ warnung: 'block' }, true), IN.BLOCK);
});
test('Computergegner: starke wechseln die Waffe, schwache nie', () => {
  const zahl = (level, trick = 0) => { let n = 0; for (let k = 1; k <= 6; k++) { const s = createState({ p1: { id: 'riko', el: 'fire', weapon: 'schwert', zweit: 'hammer' }, p2: { id: 'amal', el: 'water', weapon: 'bogen', zweit: 'stab' }, match: true, rules: { arms: 2 }, seed: k }), a = npcController(level, k, trick), b = npcController(level, k + 50, trick); for (let i = 0; i < 9000 && s.phase !== 'done'; i++) { step(s, a.read(s, 0), b.read(s, 1)); n += s.events.filter(e => e.type === 'wechsel').length; } } return n / 6; };
  assert.equal(zahl('weak'), 0); assert.equal(zahl('medium'), 0); assert.ok(zahl('medium', 3) >= 1); for (const l of ['strong', 'boss']) { const n = zahl(l); assert.ok(n >= 2 && n < 40, l + ' ' + n); }
});
