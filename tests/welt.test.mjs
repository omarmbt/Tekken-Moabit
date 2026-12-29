import test from 'node:test';
import assert from 'node:assert/strict';
import { step, dirBits, distance, IN } from '../js/sim/fight.js';
import { missionController } from '../js/sim/controllers.js';
import { innen, inWand, sicht, strasseBei, VIELECKE, wegfeld, weg as wegVon, voraus } from '../js/sim/karte.js';
import { createWelt, raus, wachsen, torOffen, torDran, zielOrt, inStadt, passt, standVon, cleanStand, laeuferVon, laeuferOrt, gefahr, WELT } from '../js/sim/welt.js';
import { Room } from '../js/net/room.js';
import { Session } from '../js/net/rollback.js';
import { STADT, BAHN, RUDEL, LAEUFER, TORE, STUFEN, SCHATTEN, LAGER, ANFANG, KOENNEN, LEVEL_MAX, XP_MAX, levelOf, cleanWelt, zusammen, freiePunkte } from '../js/data/welt.js';

const held = (xp = 0) => ({ id: 'riko', el: 'fire', weapon: 'faust', xp, pkt: {} }), run = (s, n, f = () => 0) => { const ev = []; for (let k = 0; k < n; k++) { step(s, ...s.f.map((_, i) => i < s.q.n ? f(s, i) : 0)); ev.push(...s.events); } return ev; };

test('Welt: jeder beginnt bei Level 1, Level folgt aus der Erfahrung', () => {
  assert.equal(levelOf(0).lv, 1); assert.equal(levelOf(XP_MAX).lv, LEVEL_MAX); let last = 0; for (let x = 0; x < 3000; x += 7) { const { lv } = levelOf(x); assert.ok(lv >= last); last = lv; }
  const s = createWelt({ team: [held(), held(500)] }); assert.equal(s.f[0].wl, 1); assert.ok(s.f[1].wl > 0 && s.f[1].maxHp > s.f[0].maxHp && s.f[1].mDmg > s.f[0].mDmg);
});
test('Welt: Orte liegen frei, kein Rudel und kein Tor steckt in einer Wand', () => {
  for (const p of [...RUDEL, ...TORE, LAGER, ANFANG]) { const f = { x: p.x, y: 0, z: p.z }; assert.equal(raus(f), null, `${p.name || p.x + '/' + p.z}`); assert.ok(Math.abs(p.x) < STADT.x && Math.abs(p.z) < STADT.z); }
  assert.ok(RUDEL.length > 50); for (const t of TORE) for (const w of [...t.folge, t.chef]) assert.ok(SCHATTEN[w]); for (const r of RUDEL) for (const w of r.wer) assert.ok(SCHATTEN[w]);
});
test('Welt: durch Häuser geht niemand', () => {
  for (const [dx, dz] of [[1, -1], [-1, 0], [1, 1], [0, 1]]) { const s = createWelt({ team: [held()], ort: { x: LAGER.x, z: LAGER.z } }); RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); for (let k = 0; k < 60 * 15; k++) { run(s, 1, () => dirBits(dx, dz) | 0); const f = s.f[0]; assert.ok(!inWand(f.x, 0, f.z), `${f.x}/${f.z}`); assert.ok(Math.abs(f.x) <= STADT.x && Math.abs(f.z) <= STADT.z); } assert.ok(distance(s.f[0], LAGER) > 8); }
});
test('Karte: nie im Haus, nie in der Spree, die Sicht endet vor der Wand', () => {
  let n = 0; for (let k = 0; k < 6000; k++) { const f = { x: (k * 37 % 679) - 339, y: 0, z: (k * 53 % 709) - 354 }, war = inWand(f.x, 0, f.z); raus(f); assert.ok(!inWand(f.x, 0, f.z)); if (war) n++; for (const w of VIELECKE) if (w.art === 'wasser') assert.ok(!innen(w.p, f.x, f.z)); } assert.ok(n > 1500);
  const u = sicht(LAGER.x, LAGER.z, 200, 0); assert.ok(u > 0 && u < 1 && !inWand(LAGER.x + 200 * u, 0, LAGER.z)); assert.equal(strasseBei(0, -64), 'Turmstraße');
});
test('Welt: Geschichte läuft weiter, wenn man bei Nuri ankommt', () => {
  const s = createWelt({ team: [held()] }); assert.equal(s.q.stufe, 0); s.f[0].x = LAGER.x; s.f[0].z = LAGER.z; const ev = run(s, 60); assert.equal(s.q.stufe, 1); assert.ok(ev.some(e => e.type === 'stufe' && e.n === 1)); assert.ok(zielOrt(s));
});
test('Welt: Tor führt in seine Arena, geschlossen geht es zurück und die Geschichte weiter', () => {
  const s = createWelt({ team: [held(3000)], welt: { stufe: 2 } }); assert.equal(torDran(s.q), 0); assert.ok(torOffen(s.q, 0) && !torOffen(s.q, 1)); s.f[0].x = TORE[0].x; s.f[0].z = TORE[0].z; run(s, 140); assert.equal(s.q.tor, 0); assert.ok(!inStadt(s)); assert.equal(s.field, null);
  const ev = []; for (let k = 0; k < 4000 && s.q.tor >= 0; k++) { for (let i = 1; i < s.f.length; i++) if (!s.f[i].out && s.f[i].hp > 0 && s.f[i].sf > 5) { s.f[i].hp = 0; s.f[i].state = 'ko'; s.f[i].sf = 0; } s.f[0].hp = s.f[0].maxHp; ev.push(...run(s, 1)); }
  assert.ok(ev.some(e => e.type === 'torzu' && e.neu)); assert.equal(s.q.tor, -1); assert.equal(s.q.stufe, 3); assert.ok(distance(s.f[0], TORE[0]) < 5); assert.ok(s.q.licht >= 25);
});
test('Welt: wer verliert, behält seine Erfahrung und steht wieder im Licht', () => {
  const s = createWelt({ team: [held(200)], welt: { stufe: 4 } }); run(s, 40); Object.assign(s.f[0], { hp: 0, state: 'ko', sf: 0 }); const ev = run(s, 400); assert.ok(ev.some(e => e.type === 'beaten')); assert.equal(s.q.xp[0], 200); assert.ok(s.f[0].hp > 0 && distance(s.f[0], LAGER) < LAGER.r);
});
test('Welt: gleicher Start, gleiche Tasten, gleicher Ausgang (online nötig), Zustand passt in JSON', () => {
  const mk = () => { const s = createWelt({ team: [held(), held(90)], seed: 7 }), c = s.f.map((_, i) => missionController(i + 1)); return { s, c }; }, a = mk(), b = mk();
  for (let k = 0; k < 1500; k++) { const bits = i => i === 0 ? dirBits(1, k % 400 < 200 ? 0 : -1) | (k % 40 < 2 ? IN.PUNCH : 0) : null; for (const o of [a, b]) step(o.s, ...o.s.f.map((_, i) => bits(i) ?? o.c[i].read(o.s, i))); if (k === 700) b.s = JSON.parse(JSON.stringify(b.s)); } assert.deepEqual(JSON.parse(JSON.stringify(a.s)), JSON.parse(JSON.stringify(b.s)));
});
test('Welt: gespeicherte und fremde Einträge werden begrenzt', () => {
  const w = cleanWelt({ xp: 1e12, licht: -5, stufe: 99, zu: { wurzel: { at: 5, von: '<b>X</b>' }, quatsch: { at: 1 } }, pkt: { kraft: 999, leben: 999, tempo: 999 }, siege: 'x' }); assert.equal(w.xp, XP_MAX); assert.equal(w.licht, 0); assert.equal(w.stufe, STUFEN.length - 1); assert.deepEqual(Object.keys(w.zu), ['wurzel']); assert.ok(!/[<>]/.test(w.zu.wurzel.von)); assert.ok(freiePunkte(w) >= 0); assert.deepEqual(cleanWelt(w), w); assert.deepEqual(cleanWelt(null).pkt, Object.fromEntries(Object.keys(KOENNEN).map(k => [k, 0])));
});
test('Welt: alle Geräte rechnen dieselbe gemeinsame Welt aus, die Reihenfolge ist egal', () => {
  const A = cleanWelt({ licht: 30, stufe: 3, zu: { wurzel: { at: 200, von: 'A' } } }), B = cleanWelt({ licht: 12, stufe: 5, zu: { wurzel: { at: 100, von: 'B' }, asche: { at: 300, von: 'B' } } }), C = cleanWelt({ licht: 1 }); const x = zusammen(A, [B, C]), y = zusammen(C, [A, B]);
  assert.deepEqual([x.stufe, x.licht, x.zu.wurzel.von, x.zu.asche.von], [5, 43, 'B', 'B']); assert.deepEqual([y.stufe, y.licht, y.zu.wurzel.von, y.zu.asche.von], [5, 43, 'B', 'B']);
});
test('Welt: Punkte wirken, Leben bleibt anteilig', () => { const f = { hp: 500, maxHp: 1000 }; wachsen(f, 0, { kraft: 2, leben: 5, tempo: 1, energie: 1 }); assert.equal(f.maxHp, 1200); assert.equal(f.hp, 600); assert.ok(f.mDmg > 1.05 && f.mSpeed > 1 && f.mEnergy > 1); });

test('Wegweiser: Jedes Tor, Nuri und jeder Schatten ist zu Fuß erreichbar, der Weg führt nie durch ein Haus', async () => {
  const { wegfeld, weg, voraus, raus: wand } = await import('../js/sim/karte.js'), { ANFANG, LAGER, TORE, RUDEL } = await import('../js/data/welt.js');
  const feld = wegfeld(ANFANG.x, ANFANG.z);
  for (const o of [LAGER, ...TORE, ...RUDEL]) {
    const w = weg(feld, o.x, o.z); assert.ok(w && w.meter < 1500, `kein Weg von ${o.x}, ${o.z}`);
    for (let i = 2; i < w.p.length - 2; i += 2) assert.ok(!wand({ x: w.p[i], y: 0, z: w.p[i + 1] }, .4), `Weg im Haus bei ${w.p[i]}, ${w.p[i + 1]}`);
    const v = voraus(w.p); assert.ok(!wand({ x: v.x, y: 0, z: v.z }, .4));
  }
});

test('Berlin: zwölf Bezirke, jeder Kiez liegt in einem Ortsteil, Bosse je Kiez, Ortsteil und Bezirk', async () => {
  const { BEZIRKE, bezirkVon, bosseImBezirk } = await import('../js/data/berlin.js'), { KIEZE } = await import('../js/data/welt.js');
  assert.equal(BEZIRKE.length, 12); assert.equal(BEZIRKE.reduce((n, b) => n + Object.keys(b.teile).length, 0), 97);
  for (const k of KIEZE) assert.equal(bezirkVon(k.teil).name, 'Mitte');
  const m = BEZIRKE[0]; assert.deepEqual(Object.keys(m.teile).sort(), ['Gesundbrunnen', 'Hansaviertel', 'Mitte', 'Moabit', 'Tiergarten', 'Wedding']);
  assert.ok(BEZIRKE.every(b => Object.values(b.teile).every(k => k > .4))); assert.deepEqual(bosseImBezirk(m, KIEZE), { klein: KIEZE.length, stark: 6, gross: 1 });
});

test('Kieze: Birkenstraße geht erst nach Kapitel 1 auf, alte Spielstände bleiben gültig', () => {
  for (let stufe = 0; stufe < STUFEN.length; stufe++) { const w = cleanWelt({ xp: 900, stufe, licht: 50 }); assert.equal(w.stufe, stufe); const s = createWelt({ team: [held(900)], welt: w }); assert.equal(s.q.offen, stufe >= 9 ? 3 : 1); run(s, 90); assert.ok(STUFEN[s.q.stufe].ziel); if (stufe && stufe < 9) assert.ok(s.f[0].z > -356); }
  assert.equal(STUFEN[8].art, 'geh'); const s = createWelt({ team: [held(900)], welt: { stufe: 8 } }); run(s, 100); assert.equal(s.q.stufe, 9); assert.equal(s.q.offen, 3); // wer Kapitel 1 schon hatte, bekommt Kapitel 2 sofort bei Nuri
  const nord = (offen, z) => { const f = { x: 114.5, y: 0, z }; raus(f, .36, offen); return f.z; }; assert.ok(nord(1, -356) >= -355); assert.equal(nord(3, -356), -356);
});
const amGleis = (s, k) => { s.f[0].x = BAHN[k].x; s.f[0].z = BAHN[k].z; };
test('U-Bahn: kurz stehen bleiben, nur einer fährt, nur in offene Kieze', () => {
  const a = createWelt({ team: [held(), held()], welt: { stufe: 3 } }); amGleis(a, 0); run(a, 300); assert.ok(!a.f[0].fahrt && a.f[0].z > -100);
  const s = createWelt({ team: [held(), held()], welt: { stufe: 9 } }); run(s, 80); amGleis(s, 0); const ev = run(s, 340); assert.ok(ev.some(e => e.type === 'einsteigen' && e.who === 0 && e.n === 1) && ev.some(e => e.type === 'bahn' && e.who === 0)); assert.ok(distance(s.f[0], BAHN[1]) < 3); assert.ok(s.f[1].z > -100, 'der Freund bleibt'); assert.equal(s.q.stufe, 10);
  run(s, 200); assert.ok(distance(s.f[0], BAHN[1]) < 3, 'fährt nicht sofort zurück'); s.f[0].x += 8; run(s, 5); amGleis(s, 1); run(s, 340); assert.ok(distance(s.f[0], BAHN[0]) < 3);
});
test('Scooter: deutlich schneller als Laufen, im Kampf steigt man ab', () => {
  const weit = roll => { const s = createWelt({ team: [held()], welt: { stufe: 4 }, ort: { x: 0, z: -64 } }); RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); run(s, 80); s.f[0].x = -60; s.f[0].z = -57; if (roll) run(s, 1, () => IN.ROLL); run(s, 2); const x = s.f[0].x; run(s, 200, () => dirBits(1, 0)); return [Math.abs(s.f[0].x - x), s]; }, [zu] = weit(false), [mit, s] = weit(true); assert.ok(mit > zu * 1.3, `${mit} gegen ${zu}`); assert.equal(s.f[0].roll, 1);
  run(s, 3, () => 0); run(s, 1, () => IN.PUNCH); const ev = run(s, 2); assert.equal(s.f[0].roll, 0); s.f[0].roll = 0; run(s, 60); run(s, 1, () => IN.ROLL); run(s, 1); assert.equal(s.f[0].roll, 1); run(s, 1, () => IN.ROLL); run(s, 1); assert.equal(s.f[0].roll, 0);
});
test('Scooter: Wer durch ein Tor fährt, steht drinnen auf den Füßen, und die Taste tut dort nichts', () => {
  const s = createWelt({ team: [held(3000), held(3000)], welt: { stufe: 4 } }); run(s, 80); s.f[0].roll = s.f[1].roll = 1; s.q.ziel = 0; s.q.phase = 'fade'; s.q.t = 0; for (let k = 0; k < 400 && s.q.phase !== 'fight' || s.q.tor < 0; k++) run(s, 1); assert.equal(s.q.tor, 0); assert.deepEqual(s.f.slice(0, 2).map(f => f.roll), [0, 0]);
  for (let k = 0; k < 30; k++) { run(s, 1, () => IN.ROLL); run(s, 2); assert.equal(s.f[0].roll, 0); } assert.equal(s.f[0].umstieg, false);
});
test('Karte: Was man sieht, passt zu jedem Kiez und deckt auch die Grenze ab', async () => {
  const { KARTEN, STRASSEN } = await import('../js/sim/karte.js'), B = await Promise.all(KARTEN.map(k => import(`../js/data/karten/${k.id}_bild.js`).then(m => m.default)));
  B.forEach((b, i) => { assert.equal(b.id, KARTEN[i].id); for (const n of ['haeuser', 'boden', 'laternen', 'baeume', 'schilder', 'laeden']) assert.ok(b[n].length, n); });
  const boden = B.flatMap(b => b.boden), da = (x, z) => boden.some(([, , , a]) => innen(a, x * 10, z * 10)); for (const S of STRASSEN) for (const l of S.linien) for (let i = 0; i < l.length; i += 2) { const k = KARTEN[S.kiez]; if (l[i] > k.x0 + 1 && l[i] < k.x1 - 1 && l[i + 1] > k.z0 + 1 && l[i + 1] < k.z1 - 1) assert.ok(da(l[i], l[i + 1]) || da(l[i] + .4, l[i + 1] + .3), `Loch im Boden bei ${S.name} ${l[i]}/${l[i + 1]}`); }
});
test('Dazukommen: der Stand bleibt, der Neue steht daneben, und alle rechnen gleich weiter', () => {
  const s = createWelt({ team: [held(800), held(90)], welt: { stufe: 1, licht: 40 }, seed: 5 }); run(s, 60); assert.ok(passt(s)); s.q.zahl = 2; s.q.neu = 7; s.q.rudel[3] = { n: 1, t: 0 }; s.f[1].hp = 500; s.f[1].roll = 1;
  // Platz 0 war inzwischen der Computer: Platz 1 rückt auf, einer ist neu
  const o = cleanStand(JSON.parse(JSON.stringify(standVon(s, [1, -1]))), 2), mk = () => createWelt({ team: [held(90), held(3000)], welt: { stufe: 1, licht: 40 }, seed: 9, stand: o }), a = mk(), b = mk();
  assert.equal(a.q.zahl, 2); assert.equal(a.q.neu, 0); assert.equal(a.q.licht, 40); assert.deepEqual(a.q.rudel, { 3: { n: 1, t: 0 } }); assert.equal(a.q.phase, 'fight'); assert.ok(Math.hypot(a.f[0].x - s.f[1].x, a.f[0].z - s.f[1].z) < .1); assert.equal(a.f[0].hp, 500); assert.equal(a.f[0].roll, 1); assert.equal(a.f[1].hp, a.f[1].maxHp); assert.ok(a.f[1].wl > a.f[0].wl); assert.ok(Math.hypot(a.f[1].x - a.f[0].x, a.f[1].z - a.f[0].z) < 6);
  run(a, 300); run(b, 300); assert.deepEqual(a, b);
  for (const [k, v] of [['tor', 1], ['phase', 'fade'], ['steht', 5]]) { const c = structuredClone(a); c.q[k] = v; assert.ok(!passt(c, true), k); } const c = structuredClone(a); c.f[0].fahrt = 3; assert.ok(!passt(c, true));
  assert.equal(cleanStand(null, 2), null); const q = cleanStand({ stufe: 1e9, licht: -4, rudel: { 0: { n: 99, t: 1e9 }, x: 1 }, p: [[1e9, 'a', 7], 'x', null, 1] }, 3); assert.equal(q.p.length, 3); assert.equal(q.p[1], null); assert.equal(q.p[0][0], 5000); assert.equal(q.licht, 0); assert.deepEqual(Object.keys(q.rudel), ['0']); createWelt({ team: [held(), held(), held()], stand: q });
});
test('Raum: in eine laufende Welt kommt man dazu, in einen Kampf nicht', () => {
  const mk = mode => { const seen = [], sent = [], r = new Room({ update() {}, match: i => seen.push(i), world: () => ({ stufe: 1, licht: 5 }), adopt() {}, note() {} }, 'x'); r.link_ = { send: (p, m) => sent.push([p, m]) }; r.host = true; r.nextId = 1; r.players = [{ id: 0, name: 'A' }]; r.opts.mode = mode; r.accept('b', { t: 'hi', v: 'x', who: { name: 'B' } }); r.start(); return { r, seen, sent }; };
  const k = mk('street'); k.r.accept('c', { t: 'hi', v: 'x', who: { name: 'C' } }); assert.equal(k.sent.at(-1)[1].t, 'lobby'); assert.ok(!k.seen.at(-1).p.some(p => p.name === 'C'), 'wartet, bis der Kampf vorbei ist'); assert.equal(k.r.players.length, 3);
  const { r, seen, sent } = mk('welt'); assert.deepEqual(r.run, [0, 1]); r.accept('c', { t: 'hi', v: 'x', who: { name: 'C' } }); assert.equal(sent.at(-1)[1].t, 'lobby'); assert.deepEqual(r.wartet, []); r.accept('c', { t: 'me', who: { name: 'CC', welt: { licht: 9, stufe: 2 } } }); r.accept('c', { t: 'ready', v: true }); assert.deepEqual(r.wartet.map(p => p.name), ['CC']);
  r.lost(1); let L = null; const licht = []; const los = () => r.einlass(l => { L = l; return { licht: 10, stufe: 1, p: l.map(() => null) }; }, n => { licht.push(n.map(p => p.name)); return n.length * 9; }); los(); assert.deepEqual(L, [0, -1]); assert.deepEqual(seen.at(-1).p.map(p => p.name), ['A', 'CC']); assert.equal(seen.at(-1).stand.licht, 19); assert.equal(seen.at(-1).stand.stufe, 2); assert.equal(seen.at(-1).no, 2); assert.deepEqual(r.run, [0, 2]); assert.deepEqual(licht, [['CC']]);
  r.accept('b', { t: 'ready', v: true }); los(); assert.deepEqual(L, [0, 1, -1]); assert.deepEqual(licht[1], [], 'wer schon da war, bringt sein Licht nicht zweimal mit'); for (const x of ['d', 'e']) { r.accept(x, { t: 'hi', v: 'x', who: { name: x } }); r.accept(x, { t: 'ready', v: true }); } assert.equal(r.wartet.length, 1, 'höchstens vier'); los(); assert.equal(r.live.p.length, 4); assert.equal(r.wartet.length, 0);
});
test('Raum: kurz weg, Platz wieder da, ganz weg', () => {
  const log = [], sent = [], r = new Room({ update() {}, match() {}, world: () => ({}), adopt: (p, kurz) => log.push(kurz ? 'kurz' : 'ganz'), note: t => log.push(t), input: () => log.push('taste'), fern: () => log.push('fern') }, 'x'); r.link_ = { send: (p, m) => sent.push(m) }; r.host = true; r.nextId = 1; r.players = [{ id: 0, name: 'A' }]; r.opts.mode = 'street'; r.accept('b', { t: 'hi', v: 'x', who: { name: 'B' } }); r.start();
  const taste = () => r.accept('b', { t: 'in', m: 1, p: 1 }); taste(); r.weg(1); r.weg(1); taste(); assert.equal(r.seat(1), 1, 'der Platz bleibt reserviert'); assert.ok(r.live.p[1].bot); r.zurueck(1); r.zurueck(1); taste(); assert.ok(!r.live.p[1].bot); assert.ok(!sent.some(m => m.t === 'out'));
  r.weg(1); r.lost(1); r.lost(1); assert.equal(r.seat(1), -1); assert.equal(sent.filter(m => m.t === 'out').length, 1); assert.deepEqual(log, ['taste', 'kurz', 'B ist weg, der Computer springt ein', 'fern', 'B ist zurück', 'taste', 'kurz', 'B ist weg, der Computer springt ein']);
});
test('Starke Läufer: von weitem da, laufen ihre Runde, sehen einen, jagen und verlieren einen wieder', () => {
  const s = createWelt({ team: [held()], welt: { stufe: 2 }, seed: 3 }), L = s.f.length - 1, C = missionController(4), geh = (n, los) => { const ev = []; for (let k = 0; k < n; k++) { step(s, los ? los() : 0, ...s.f.slice(1).map((_, i) => i + 1 === L ? C.read(s, L) : 0)); ev.push(...s.events.map(e => e.type)); } return ev; };
  RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); const o = LAEUFER[0], a = s.f[0], p = laeuferOrt(s.q, o); a.x = p.x + 60; a.z = p.z; raus(a); assert.ok(geh(60).includes('laeufer')); const f = s.f[L]; assert.equal(laeuferVon(s), o); assert.equal(gefahr(s, 0, L), 3, 'für einen Neuling zu stark'); assert.ok(!f.wach);
  const x = f.x, z = f.z; geh(900); assert.ok(Math.hypot(f.x - x, f.z - z) > 8, 'läuft nicht'); assert.ok(distance(f, laeuferOrt(s.q, o)) < 6, 'bleibt nicht auf der Runde'); assert.ok(!f.wach);
  a.x = f.x + 3; a.z = f.z; raus(a); assert.ok(geh(30).includes('wach')); a.x = f.x + 40; assert.ok(geh(10).includes('verloren')); assert.ok(!f.wach);
  f.hp = 0; f.state = 'ko'; f.sf = 0; assert.ok(geh(5).includes('funke')); geh(400); assert.ok(s.q.tot[0] > 0 && !laeuferVon(s)); assert.deepEqual(cleanStand(JSON.parse(JSON.stringify(standVon(s, [0]))), 1).tot, s.q.tot);
  for (const o of LAEUFER) for (let m = 0; m < o.sum; m += 3) { const p = laeuferOrt({ time: m / WELT.gang }, o), r = { ...p, y: 0 }; raus(r); assert.ok(distance(r, p) < 1.5, `${o.id} steckt bei ${m} in einer Wand`); }
});
test('Läufer: Wer wirklich wegläuft, entkommt', () => {
  let weg = 0; for (let n = 0; n < 6; n++) {
    const s = createWelt({ team: [held(200)], welt: { stufe: 2 }, seed: n + 1 }), L = s.f.length - 1, C = missionController(n + 4); RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); const p = laeuferOrt(s.q, LAEUFER[0]), a = s.f[0]; a.x = p.x + 50; a.z = p.z; for (let k = 0; k < 60; k++) step(s); const f = s.f[L]; a.x = f.x + 5; a.z = f.z; raus(a); a.hp = a.maxHp; let los = false; const F = wegfeld(-60, -66, s.q.offen);
    for (let k = 0; k < 1500 && a.hp > 0 && !los; k++) { const w = wegVon(F, a.x, a.z), q = w ? voraus(w.p, 14) : { x: -60, z: -66 }, d = distance(a, q) || 1; step(s, dirBits((q.x - a.x) / d, (q.z - a.z) / d), ...s.f.slice(1).map((_, i) => i + 1 === L ? C.read(s, L) : 0)); los = s.events.some(e => e.type === 'verloren'); } if (los) weg++;
  } assert.ok(weg >= 5, `nur ${weg} von 6 entkommen`);
});
test('Läufer online: zwei Geräte mit langsamer Leitung rechnen dieselbe Jagd', () => {
  const mk = () => { const s = createWelt({ team: [held(3000), held(3000)], welt: { stufe: 2 }, seed: 8 }), p = laeuferOrt(s.q, LAEUFER[0]); RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); s.f.slice(0, 2).forEach((f, i) => { f.x = p.x + 28; f.z = p.z + i; raus(f); }); return s; };
  const bots = [...mk().f.keys()].slice(2), S = [new Session(mk(), 0, bots), new Session(mk(), 1)], C = missionController(3), post = [], H = [{}, {}]; let gesehen = false;
  for (let t = 0; t < 1500; t++) { S.forEach((a, i) => { const ev = a.tick(p => p >= 2 ? C.read(a.s, p) : t % 400 < 260 ? (() => { const f = a.s.f[p], o = a.s.f.at(-1), d = distance(f, o) || 1; return o.out ? 0 : d > 1.4 ? dirBits((o.x - f.x) / d, (o.z - f.z) / d) : t % 9 ? 0 : IN.PUNCH; })() : dirBits(1, 0)); if (ev?.some(e => e.type === 'wach')) gesehen = true; for (const p of a.own) post.push([t + 3 + (t * 7 + p) % 5, 1 - i, a.packet(p)]); }); for (const m of post.filter(m => m[0] === t)) S[m[1]].onPacket(m[2].p, structuredClone(m[2])); if (t % 50 === 0) post.splice(0, post.length, ...post.filter(m => m[0] > t)); S.forEach((a, i) => { if (a.dirty === Infinity) for (const [k, s] of a.saved) if (k <= a.safe) H[i][k] = a.sum(s); }); }
  const K = Object.keys(H[0]).filter(k => H[1][k] !== undefined); assert.ok(gesehen); assert.ok(K.length > 800, `nur ${K.length} Schritte verglichen`); assert.deepEqual(K.filter(k => H[0][k] !== H[1][k]), []);
});
test('Tore: Kreis oder Knopf öffnet, Weggehen bricht ab, Freunde in der Ferne bekommen Zeit, verschlossene sagen warum', async () => {
  const { torGrund, torBei, torBereit, WELT } = await import('../js/sim/welt.js'), { RUDEL } = await import('../js/data/welt.js'), T = TORE[0], leer = s => { RUDEL.forEach((r, k) => { s.q.rudel[k] = { n: 0, t: 1e6 }; }); for (const k of [0, 1, 2, 3]) s.q.tot[k] = 1e6; return s; }, da = (n, z) => { const s = leer(createWelt({ team: Array.from({ length: n }, () => held(3000)), welt: { stufe: 2 } })); for (let k = 0; k < 40; k++) step(s, ...s.f.map(() => 0)); s.f.slice(0, n).forEach((f, i) => { f.x = T.x; f.z = T.z + z + i; }); return s; }, lauf = (s, n, in0 = () => 0) => { const ev = []; for (let k = 0; k < n; k++) { step(s, ...s.f.map((_, i) => i ? 0 : in0(k))); ev.push(...s.events); } return ev; };
  const a = da(1, 5); lauf(a, 120); assert.equal(a.q.tor, -1, 'nur in der Nähe stehen genügt nicht'); assert.equal(torBereit(a, 0), 0); const ev = lauf(a, 140, k => k === 0 ? IN.ROLL : 0); assert.ok(ev.some(e => e.type === 'toran' && !e.weit)); assert.equal(a.q.tor, 0); assert.ok(!a.f[0].roll, 'kein Scooter');
  const b = da(1, 1); lauf(b, 20); assert.equal(b.q.auf, 0); b.f[0].z = T.z + 4; lauf(b, 120); assert.equal(b.q.auf, -1); assert.equal(b.q.tor, -1);
  const c = da(1, 5); lauf(c, 10, k => k === 0 || k === 5 ? IN.ROLL : 0); assert.equal(c.q.auf, -1, 'zweiter Druck bricht ab');
  const d = da(2, 1); d.f[1].x += 60; const e = lauf(d, WELT.warten + 60); assert.ok(e.some(x => x.type === 'toran' && x.weit)); assert.equal(d.q.tor, -1); lauf(d, WELT.holen); assert.equal(d.q.tor, 0);
  const z = da(1, 1); z.f[0].x = TORE[1].x; z.f[0].z = TORE[1].z + 1; lauf(z, 150, k => k === 0 ? IN.ROLL : 0); assert.equal(torBei(z.f[0]), 1); assert.equal(z.q.tor, -1); assert.equal(torGrund(z.q, 1), 'Erst das Wurzeltor schließen'); assert.equal(torGrund({ stufe: 6, licht: 70 }, 3), 'Sammelt noch 40 Licht');
});
test('Kiez-Fahne: es zählt, wer ein Tor zuletzt geschlossen hat, Gruppen hängen zusammen, Fremdes wird geprüft', async () => {
  const { besitzer, cleanFahne, fahneAus, FARBEN, ZEICHEN, MUSTER } = await import('../js/data/fahne.js'), P = (name, at) => ({ name, nr: { wurzel: at }, fahne: null });
  assert.deepEqual(besitzer('wurzel', [P('A', 100), P('B', 5000), P('C', 5100)]).map(p => p.name), ['C', 'B']); assert.deepEqual(besitzer('wurzel', []), []); assert.deepEqual(besitzer('asche', [P('A', 1)]), []);
  for (const n of ['A', 'SPIELER', 'ÖZ', '']) { const f = fahneAus(n); assert.notEqual(f.a, f.b); assert.deepEqual(cleanFahne(f), f); } const f = cleanFahne({ m: 99, a: -3, b: 'x', z: 1e9, at: NaN, text: 'böse' }); assert.deepEqual(f, { m: MUSTER.length - 1, a: 0, b: 0, z: ZEICHEN.length - 1, at: 0 }); assert.equal(cleanFahne('x'), null); assert.ok(FARBEN.length);
  const w = cleanWelt({ nr: { wurzel: 77, quatsch: 5 }, fahne: { m: 2, a: 3, b: 4, z: 5, at: 9 } }); assert.deepEqual(w.nr, { wurzel: 77 }); assert.deepEqual(cleanWelt(JSON.parse(JSON.stringify(w))), w);
});

// ---- Käferwald: andere Welt hinter einem Nebentor ----
const KT = TORE.findIndex(t => t.id === 'kaefer'), hinter = (n, xp, seed = 1) => { const s = createWelt({ team: Array.from({ length: n }, () => held(xp)), welt: { stufe: 4 }, seed }); s.q.ziel = KT; s.q.phase = 'fade'; s.q.t = 0; return s; };
test('Käfertor: geht nach dem Wurzeltor auf und hält die Geschichte nicht auf', () => {
  const q = { stufe: 2 }; assert.ok(!torOffen(q, KT)); assert.ok(torOffen({ stufe: 3 }, KT)); assert.ok(STUFEN.every(S => S.tor !== KT));
});
test('Käferwald: Käfer schlafen, bis jemand kommt, am Ende wartet der König, danach ist alles aufgeräumt', () => {
  const s = hinter(1, 900); let n = 0; while (s.q.lager !== 0 || s.f.filter(f => !f.out).length < 3) { step(s, 0, 0, 0, 0); if (++n > 600) assert.fail('kein Lager'); }
  for (let k = 0; k < 240; k++) step(s, 0, 0, 0, 0); assert.ok(s.f.slice(1).every(f => f.out || !f.wach), 'schlafen'); s.f[0].x = -9; s.f[0].z = -5; for (let k = 0; k < 20; k++) step(s, 0, 0, 0, 0); assert.ok(s.f.slice(1).some(f => f.wach), 'aufgewacht');
  const C = s.f.map((_, i) => missionController(5 + i, 'strong')); let boss = 0, zu = 0; for (let k = 0; k < 60 * 400 && !zu; k++) { step(s, ...s.f.map((_, i) => C[i].read(s, i))); if (s.q.boss) { boss++; assert.ok(s.f[1].big > 1); } zu = s.events.some(e => e.type === 'torzu' && e.n === KT) ? 1 : 0; }
  assert.ok(boss > 600 && zu, 'König besiegt'); assert.equal(s.q.boss, ''); assert.equal(s.q.stufe, 4); for (let k = 0; k < 300; k++) step(s, 0, 0, 0, 0); assert.ok(inStadt(s)); assert.ok(s.f.every(f => !f.big)); assert.equal(s.q.auf, -1);
});
test('Käferwald: gleicher Start, gleiche Tasten, gleiches Ergebnis (zu dritt, nach JSON)', () => {
  let a = hinter(3, 900, 7); const spiel = (s, n) => { const C = s.f.map((_, i) => missionController(3 + i)); for (let k = 0; k < n; k++) step(s, ...s.f.map((_, i) => C[i].read(s, i))); return JSON.stringify(s); };
  assert.equal(spiel(a, 1500), spiel(hinter(3, 900, 7), 1500)); const b = JSON.parse(JSON.stringify(a)); for (let k = 0; k < 400; k++) { step(a, 64, 64, 0, 0, 0, 0, 0, 0); step(b, 64, 64, 0, 0, 0, 0, 0, 0); } assert.equal(JSON.stringify(a), JSON.stringify(b));
});
