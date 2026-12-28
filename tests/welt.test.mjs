import test from 'node:test';
import assert from 'node:assert/strict';
import { step, dirBits, distance, IN } from '../js/sim/fight.js';
import { missionController } from '../js/sim/controllers.js';
import { innen, inWand, sicht, strasseBei, VIELECKE } from '../js/sim/karte.js';
import { createWelt, raus, wachsen, torOffen, torDran, zielOrt, inStadt, passt, standVon, cleanStand } from '../js/sim/welt.js';
import { Room } from '../js/net/room.js';
import { STADT, BAHN, RUDEL, TORE, STUFEN, SCHATTEN, LAGER, ANFANG, KOENNEN, LEVEL_MAX, XP_MAX, levelOf, cleanWelt, zusammen, freiePunkte } from '../js/data/welt.js';

const held = (xp = 0) => ({ id: 'riko', el: 'fire', weapon: 'faust', xp, pkt: {} }), run = (s, n, f = () => 0) => { const ev = []; for (let k = 0; k < n; k++) { step(s, ...s.f.map((_, i) => i < s.q.n ? f(s, i) : 0)); ev.push(...s.events); } return ev; };

test('Welt: jeder beginnt bei Level 0, Level folgt aus der Erfahrung', () => {
  assert.equal(levelOf(0).lv, 0); assert.equal(levelOf(XP_MAX).lv, LEVEL_MAX); let last = 0; for (let x = 0; x < 3000; x += 7) { const { lv } = levelOf(x); assert.ok(lv >= last); last = lv; }
  const s = createWelt({ team: [held(), held(500)] }); assert.equal(s.f[0].wl, 0); assert.ok(s.f[1].wl > 0 && s.f[1].maxHp > s.f[0].maxHp && s.f[1].mDmg > s.f[0].mDmg);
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
  const s = createWelt({ team: [held(), held()], welt: { stufe: 9 } }); run(s, 80); amGleis(s, 0); const ev = run(s, 260); assert.ok(ev.some(e => e.type === 'einsteigen' && e.who === 0 && e.n === 1) && ev.some(e => e.type === 'bahn' && e.who === 0)); assert.ok(distance(s.f[0], BAHN[1]) < 3); assert.ok(s.f[1].z > -100, 'der Freund bleibt'); assert.equal(s.q.stufe, 10);
  run(s, 200); assert.ok(distance(s.f[0], BAHN[1]) < 3, 'fährt nicht sofort zurück'); s.f[0].x += 8; run(s, 5); amGleis(s, 1); run(s, 260); assert.ok(distance(s.f[0], BAHN[0]) < 3);
});
test('Scooter: deutlich schneller als Laufen, im Kampf steigt man ab', () => {
  const weit = roll => { const s = createWelt({ team: [held()], welt: { stufe: 4 }, ort: { x: 0, z: -64 } }); RUDEL.forEach((_, k) => { s.q.rudel[k] = { n: 0, t: 0 }; }); run(s, 80); s.f[0].x = -60; s.f[0].z = -57; if (roll) run(s, 1, () => IN.ROLL); run(s, 2); const x = s.f[0].x; run(s, 200, () => dirBits(1, 0)); return [Math.abs(s.f[0].x - x), s]; }, [zu] = weit(false), [mit, s] = weit(true); assert.ok(mit > zu * 1.3, `${mit} gegen ${zu}`); assert.equal(s.f[0].roll, 1);
  run(s, 3, () => 0); run(s, 1, () => IN.PUNCH); const ev = run(s, 2); assert.equal(s.f[0].roll, 0); s.f[0].roll = 0; run(s, 60); run(s, 1, () => IN.ROLL); run(s, 1); assert.equal(s.f[0].roll, 1); run(s, 1, () => IN.ROLL); run(s, 1); assert.equal(s.f[0].roll, 0);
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
  const k = mk('street'); k.r.accept('c', { t: 'hi', v: 'x', who: { name: 'C' } }); assert.equal(k.sent.at(-1)[1].t, 'no'); assert.equal(k.r.players.length, 2);
  const { r, seen, sent } = mk('welt'); assert.deepEqual(r.run, [0, 1]); r.accept('c', { t: 'hi', v: 'x', who: { name: 'C' } }); assert.equal(sent.at(-1)[1].t, 'lobby'); assert.deepEqual(r.wartet, []); r.accept('c', { t: 'me', who: { name: 'CC', welt: { licht: 9, stufe: 2 } } }); r.accept('c', { t: 'ready', v: true }); assert.deepEqual(r.wartet.map(p => p.name), ['CC']);
  r.lost(1); let L = null; const licht = []; const los = () => r.einlass(l => { L = l; return { licht: 10, stufe: 1, p: l.map(() => null) }; }, n => { licht.push(n.map(p => p.name)); return n.length * 9; }); los(); assert.deepEqual(L, [0, -1]); assert.deepEqual(seen.at(-1).p.map(p => p.name), ['A', 'CC']); assert.equal(seen.at(-1).stand.licht, 19); assert.equal(seen.at(-1).stand.stufe, 2); assert.equal(seen.at(-1).no, 2); assert.deepEqual(r.run, [0, 2]); assert.deepEqual(licht, [['CC']]);
  r.accept('b', { t: 'ready', v: true }); los(); assert.deepEqual(L, [0, 1, -1]); assert.deepEqual(licht[1], [], 'wer schon da war, bringt sein Licht nicht zweimal mit'); for (const x of ['d', 'e']) { r.accept(x, { t: 'hi', v: 'x', who: { name: x } }); r.accept(x, { t: 'ready', v: true }); } assert.equal(r.wartet.length, 1, 'höchstens vier'); los(); assert.equal(r.live.p.length, 4); assert.equal(r.wartet.length, 0);
});
