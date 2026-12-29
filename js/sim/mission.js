// Zusammen gegen den Computer: Straßenkampf Moabit, eine feste Route durch die echten Straßen (route.js, karte.js). Reine Regeln, ohne Grafik, genauso berechenbar wie fight.js.
// Plätze 0 bis n-1 sind die Freunde, dahinter kommen die Gegnerplätze. Ein Platz wird nach einem K.o. neu besetzt, so bleiben es wenige Figuren.
// s.q: n = Freunde, stage = Etappe, left = Gegner, die noch kommen, phase = start | weg | jagd | fight | won | lost, t = Schritte in der Phase
import { cleanLook } from '../data/looks.js';
import { konterOf } from './konter.js';
import { createState, distance, newFighter, set, sceneOf, duelOf, LOCK, MAX_ENERGY } from './fight.js';
import { FELD, raus } from './karte.js';
import { aufRoute, aufDerRoute, halten, punkt } from './route.js';

export const GANG = {
  kappe: { name: 'KAPPE', el: 'water', look: cleanLook({ sex: 'm', tall: .45, muscle: .35, broad: .35, fat: .15, skin: '#c98d63', style: 'fade', hat: 'cap', beard: 'stoppeln', outfit: 'kampfanzug', main: '#2b2b34', second: '#8e1d24', art: 'strasse', smile: 0 }) },
  locke: { name: 'LOCKE', el: 'bolt', look: cleanLook({ sex: 'f', tall: .5, muscle: .45, broad: .35, fat: .1, skin: '#a8704b', hair: '#6b4226', style: 'locken', outfit: 'jagd', main: '#6b3fc0', second: '#1f1c26', art: 'taekwondo', smile: 0 }) },
  mauer: { name: 'MAUER', el: 'earth', look: cleanLook({ sex: 'm', tall: .85, muscle: .8, broad: .95, fat: .7, skin: '#e5b088', style: 'glatze', beard: 'voll', outfit: 'jagd', main: '#2b2b34', second: '#5a3a26', art: 'judo', smile: 0 }) },
  schal: { name: 'SCHAL', el: 'dark', look: cleanLook({ sex: 'm', tall: .55, muscle: .45, broad: .4, skin: '#8a5636', style: 'wild', hat: 'maske', outfit: 'funken', main: '#0f5c56', second: '#1f1c26', art: 'capoeira', smile: 0 }) },
  baron: { name: 'KIEZBARON', el: 'dark', look: cleanLook({ sex: 'm', tall: 1, muscle: 1, broad: .9, fat: .3, face: .7, skin: '#cf9a72', hair: '#e9e2d6', style: 'dutt', beard: 'voll', hat: 'brille', outfit: 'berserker', main: '#8e1d24', second: '#d9a441', aura: 'gold', art: 'boxen', smile: 0 }) },
};

// Etappen auf der Route, x/z = Mitte, r = Kampfkreis, count = wie viele insgesamt kommen, level = Stärke des Computers, hp und dmg im Vergleich zu einem Spieler. dieb = Ort, ab dem vorher ein Dieb davonlaufen kann (vor = sein Vorsprung in Metern)
// Welche Aufgabe an welcher Etappe wartet, wer von der Bande dort steht und wo der Dieb läuft, wird bei jedem Lauf neu gemischt (mischen). Nur der Kiezbaron am Ende steht fest. Fragen immer über streetOf(s)
export const STREETS = [
  { name: 'Arminiusmarkthalle', x: -62, z: -172, r: 8, count: 4, level: 'weak', hp: .24, dmg: .55 },
  { name: 'Turmstraße', dieb: { x: -37, z: -152, vor: 6 }, x: -36, z: -81, r: 9.5, count: 6, level: 'medium', hp: .26, dmg: .55 },
  { name: 'Heilandskirche', x: -32, z: -18, r: 9, count: 6, level: 'medium', hp: .26, dmg: .6 },
  { name: 'Krefelder Straße', dieb: { x: -23.5, z: 34, vor: 14 }, x: -3.5, z: 207, r: 9, count: 6, level: 'medium', hp: .3, dmg: .7 },
  { name: 'Spreeufer', ziel: 'Besieg den Kiezbaron', tipp: 'Besieg den Kiezbaron', art: 'kampf', dieb: { x: -1, z: 228, vor: 8 }, x: 66, z: 303, r: 9, who: ['baron', 'kappe', 'schal'], count: 4, level: 'weak', hp: .28, dmg: .6, boss: { hp: .92, dmg: .75, level: 'strong' } },
];
for (const S of STREETS) { S.d = aufRoute(S.x, S.z).d; if (S.dieb) S.dieb.d = aufRoute(S.dieb.x, S.dieb.z).d; const p = punkt(S.d); S.fx = p.fx; S.fz = p.fz; }
export const TASKS = {
  kampf: { ziel: 'Vertreib die Bande', tipp: 'Besieg die ganze Bande' },
  pakete: { ziel: 'Hol die Pakete zurück', tipp: 'Stell dich kurz auf jedes Paket' }, // gestohlene Pakete aufheben: kurz stehen bleiben
  halten: { ziel: 'Halte den Platz', tipp: 'Bleib im gelben Kreis, bis er voll ist', count: 99 }, // im Kreis stehen, bis die Zeit um ist
  chef: { ziel: 'Besieg den Boss der Bande', tipp: 'Fällt ihr Boss, hauen alle ab' }, // einer ist stärker (goldener Ring), sein K.o. genügt
  eile: { ziel: 'Schnell, bevor Verstärkung kommt', tipp: 'Schlag alle, bevor die Zeit um ist' }, // nach zeit Schritten kommen EILE.mehr dazu
};
export const EILE = { zeit: 60 * 16, je: 60 * 6, mehr: 2 }, CHEF = { hp: 2.1, dmg: 1.15 };
// Alles hängt nur am Startwert, deshalb hat online jeder im Raum denselben Lauf. Jede Aufgabe kommt höchstens einmal vor
export function mischen(seed) {
  let a = (Math.imul(seed | 0, 1597334677) ^ 0x5bd1e995) >>> 0; const r = n => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) % n; }, misch = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const k = r(i + 1); [L[i], L[k]] = [L[k], L[i]]; } return L; };
  const jagd = [1, 3, 4][r(3)]; let plan; do plan = misch(Object.keys(TASKS)).slice(0, 4); while (plan[jagd] === 'halten' || plan[0] === 'chef'); // Dieb und Halten passen nicht zusammen, der Anfang bleibt leicht
  return { plan: [...plan, 'kampf'], jagd, dreh: r(100) / 100, who: STREETS.map((S, i) => i === 4 ? ['baron', ...misch(['kappe', 'locke', 'mauer', 'schal']).slice(0, 2)] : misch(['kappe', 'locke', 'mauer', 'schal']).slice(0, 3)) };
}
const FERTIG = new Map();
export function streetOf(s) { // Etappe mit ihrer Aufgabe in diesem Lauf
  const q = s.q, i = q.stage, S = STREETS[i]; if (!q.plan) return S; const art = q.plan[i], who = q.who[i], jagd = q.jagd === i, key = i + art + who + jagd; let E = FERTIG.get(key);
  if (!E) FERTIG.set(key, E = { ...S, art, ...(S.boss ? {} : TASKS[art]), who, dieb: jagd ? S.dieb : null, ...(art === 'chef' ? { boss: { hp: S.hp * CHEF.hp, dmg: S.dmg * CHEF.dmg, level: S.level } } : {}) }); return E;
}
export const zeitDa = s => { const S = streetOf(s); return EILE.zeit + EILE.je * (S.count + (s.q.n - 1) * 2) - s.q.t; }; // eile: Schritte, bis Verstärkung kommt
export const MISSION = { dank: 30, start: 80, out: 70, fade: 40, arrive: 24, wait: 60 * 7, near: 1.15, help: 80, back: .4, lift: .35, solo: 2, sprint: 2.3 };
export const PAKET = { n: 5, near: .95, t: 40 }, KREIS = { r: 3.2, t: 60 * 25 }, DIEB = { fang: 2, start: 2.05, lahm: .0005, lohn: 2 };
export const SLOTS = [2, 3, 3, 2], SCALE = [1, 1, 1.15, 1.6]; // Gegner gleichzeitig und Leben der Gegner je nach Zahl der Freunde

export const foesLeft = s => s.q.left + s.f.filter((f, i) => i >= s.q.n && f.hp > 0).length;
export const paketeDa = s => s.q.pakete.filter(p => p.t < PAKET.t).length;

// lauf = angefangener Lauf mit demselben Startwert: stage Etappen sind geschafft, weiter geht es am letzten Kampfplatz
export function createMission({ team, seed = 1, lauf = null }) {
  const n = Math.max(1, Math.min(4, team.length)), m = SLOTS[n - 1], dress = p => ({ ...p, weapon: 'faust', zweit: '' }), s = createState({ p1: dress(team[0]), p2: { id: 'riko', el: 'fire' }, refill: false, items: true, limit: false, rules: { arms: 1 }, seed });
  s.f = team.slice(0, n).map(p => newFighter(dress(p), 0, 2, [0, 0])); for (let k = 0; k < m; k++) s.f.push(newFighter({ id: 'riko', el: 'fire', weapon: 'faust' }, 1, 2, [0, 0]));
  s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 })); s.field = { ...FELD };
  s.q = { route: true, offen: 1, n, stage: 0, left: 0, phase: 'start', t: 0, wait: 0, kills: 0, lives: n === 1 ? MISSION.solo : 0, time: 0, pakete: [], halt: 0, dieb: 0, spaet: 0, ...mischen(seed), ...(lauf ? { stage: lauf.stage, time: lauf.time, kills: lauf.kills } : {}) }; // spaet: Verstärkung ist schon da, dieb: 0 noch nicht da, 1 läuft, 2 gefangen, 3 entkommen
  s.f.slice(0, n).forEach((f, i) => { const p = punkt((lauf ? STREETS[lauf.stage - 1].d : 0) + [4, 4.4, 2.6, 2.6][i]), v = [0, 1.5, -.8, .9][i]; f.x = p.x - p.fz * v; f.z = p.z + p.fx * v; f.fx = p.fx; f.fz = p.fz; f.help = 0; raus(f); }); bereit(s); return s;
}
// Weiter zur nächsten Etappe: Boden leer, Gegnerplätze leer. Aussehen schon jetzt, dann steht jede Figur fertig bereit
function bereit(s) {
  const q = s.q, S = streetOf(s); q.level = [S.level, S.boss?.level || S.level]; q.pakete = []; q.halt = q.wait = q.dieb = q.spaet = 0; s.shots = []; s.item = s.arm = null; s.cines = []; s.duels = []; s.konter = []; s.stop = 0;
  s.f.forEach((f, i) => { if (i < q.n) { f.tg = q.n; return; } gone(f); f.id = S.who[i - q.n]; f.el = GANG[f.id].el; f.w0 = 'faust'; f.chief = !!S.boss && i === q.n; }); q.left = 0;
}
function gone(f) { f.out = true; f.hp = 0; f.x = 0; f.y = 0; f.z = 500; f.vx = f.vy = f.vz = 0; f.energy = 0; f.power = f.rage = 0; f.move = null; set(f, 'ko'); }
const seite = (S, u, v) => ({ x: S.x + S.fx * u - S.fz * v, z: S.z + S.fz * u + S.fx * v }); // u nach vorn auf der Route, v zur Seite
function spawn(s, i) {
  const q = s.q, S = streetOf(s), k = i - q.n, id = S.who[k], B = k === 0 && S.boss, p = B || S, far = q.t < 2 ? 0 : 1, o = seite(S, far ? S.r - .5 : 3.4 + k * 1.2, [0, -2.4, 2.4][k]); q.left--;
  const alone = q.n > 1 && B ? 1 + (q.n - 1) * .55 : SCALE[q.n - 1], g = newFighter({ id, el: GANG[id].el, weapon: 'faust', bulk: p.hp * alone }, 1, 2, [o.x, o.z]);
  Object.assign(s.f[i], g, { mDmg: p.dmg, raged: !B, out: false, chief: !!B, tg: 0, help: 0, safe: LOCK.rise }); raus(s.f[i]); s.events.push({ type: 'arrive', who: i, boss: !!B });
}
const go = (q, phase) => { q.phase = phase; q.t = 0; };

function los(s) { // Angekommen: Aufgabe beginnt
  const q = s.q, S = streetOf(s); for (let i = q.n; i < s.f.length; i++) gone(s.f[i]); go(q, 'fight'); q.left = S.count + (q.n - 1) * 2 - (q.dieb === 2 ? DIEB.lohn : 0); s.itemT = Math.min(s.itemT, 420); s.armT = Math.min(s.armT, 300);
  if (S.art === 'pakete') q.pakete = Array.from({ length: PAKET.n }, (_, k) => { const a = (q.dreh + k) * 2 * Math.PI / PAKET.n, r = S.r * [.62, .72, .5, .74, .6][k], p = { x: S.x + Math.cos(a) * r, y: 0, z: S.z + Math.sin(a) * r }; raus(p, .6); return { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, t: 0 }; });
  for (let i = q.n; i < s.f.length; i++) if (q.left > 0) spawn(s, i); s.events.push({ type: 'street', n: q.stage });
}
function geschafft(s) { // Aufgabe erfüllt: Wer von der Bande noch steht, haut ab. Alle Freunde bekommen Leben zurück
  const q = s.q; for (let i = q.n; i < s.f.length; i++) if (!s.f[i].out && s.f[i].hp > 0) s.events.push({ type: 'abhau', who: i, x: s.f[i].x, z: s.f[i].z });
  const last = q.stage === STREETS.length - 1; s.events.push({ type: 'cleared', last, n: q.stage }); if (last) { go(q, 'won'); return; }
  q.stage++; bereit(s); for (const f of s.f.slice(0, q.n)) { const lag = f.hp <= 0; f.hp = Math.min(f.maxHp, Math.round((lag ? f.maxHp * .15 : f.hp) + f.maxHp * MISSION.lift)); f.help = 0; f.guard = 100; if (lag) { f.raged = false; f.y = 0; f.vx = f.vy = f.vz = 0; set(f, 'getup'); } } go(q, 'weg');
}
function jagd(s, team) { // Der Dieb läuft die Route entlang voraus. Dicht heran genügt, dann ist er erwischt
  const q = s.q, S = streetOf(s), i = q.n, f = s.f[i]; if (q.t === 1) {
    const d = Math.max(...team.map(o => aufRoute(o.x, o.z).d)), p = punkt(d + S.dieb.vor); Object.assign(f, newFighter({ id: S.who[0], el: GANG[S.who[0]].el, weapon: 'faust', bulk: .1 }, 1, 2, [p.x, p.z]), { mDmg: S.dmg, raged: true, out: false, chief: false, tg: 0, help: 0, safe: 0 }); f.fx = p.fx; f.fz = p.fz; raus(f); q.dieb = 1; s.events.push({ type: 'dieb', who: i }); return;
  }
  f.sprint = Math.max(1.1, DIEB.start - q.t * DIEB.lahm);
  if (f.hp <= 0 || team.some(o => o.hp > 0 && o.y < 1.2 && distance(o, f) < DIEB.fang)) { f.hp = 0; f.move = null; f.vx = f.fx * .05; f.vz = f.fz * .05; f.vy = .08; f.y = Math.max(f.y, .001); set(f, 'airhit'); q.dieb = 2; q.kills++; go(q, 'weg'); s.events.push({ type: 'erwischt', who: i }); }
  else if (aufRoute(f.x, f.z).d > S.d - 6) { gone(f); q.dieb = 3; go(q, 'weg'); s.events.push({ type: 'entkommen' }); }
}
export function missionStep(s) { // einmal je Schritt, nach dem Kampf
  const q = s.q, team = s.f.slice(0, q.n), foes = s.f.slice(q.n), frei = i => !sceneOf(s, i) && !duelOf(s, i) && !konterOf(s, i); q.t++; if (q.phase !== 'won' && q.phase !== 'lost') q.time++;
  const S = streetOf(s), kampf = ['fight', 'won', 'lost'].includes(q.phase);
  // Niemand verlässt die Route, im Kampf niemand den Kreis
  s.f.forEach((f, i) => { if (f.out || !frei(i)) return; if (kampf ? halten(f, S.x, S.z, S.r, q.t < 90 ? .1 : 99) : aufDerRoute(f)) raus(f); if (q.phase === 'weg' && i < q.n && aufRoute(f.x, f.z).d > S.d + S.r - 2 && halten(f, S.x, S.z, S.r - 1, .1)) raus(f); });
  team.forEach(f => { f.sprint = !kampf && f.state === 'run' && f.sf > 24 ? Math.min(MISSION.sprint, 1 + (f.sf - 24) / 60) : 1; });
  if (kampf) for (const o of [s.item, s.arm]) if (o) { halten(o, S.x, S.z, S.r - 1); raus(o, .5); }
  if (!kampf) { s.item = s.arm = null; s.itemT = Math.max(s.itemT, 240); s.armT = Math.max(s.armT, 240); for (const f of foes) if (!f.out && f.state === 'ko' && f.sf >= MISSION.out) gone(f); }
  if (q.phase === 'start') { if (q.t >= MISSION.start) go(q, 'weg'); }
  else if (q.phase === 'jagd') jagd(s, team);
  else if (q.phase === 'weg') {
    if (S.dieb && !q.dieb) { if (team.some(f => aufRoute(f.x, f.z).d >= S.dieb.d)) go(q, 'jagd'); return; }
    const da = team.filter(f => aufRoute(f.x, f.z).d >= S.d - S.r + 2).length; // quer zur Straße gemessen, sonst käme man auf dem Gehweg daran vorbei
 q.wait = da ? q.wait + 1 : 0; if (da === q.n || q.wait >= MISSION.wait) los(s); // auf die Freunde warten, aber nicht ewig
  } else if (q.phase === 'fight') {
    foes.forEach((f, k) => { if (f.out) return; if (f.hp <= 0 && f.state === 'ko' && f.sf >= MISSION.out) { const B = f.chief; q.kills++; gone(f); if (q.left > 0 && !B) spawn(s, q.n + k); } });
    for (const p of q.pakete) if (p.t < PAKET.t) { if (team.some(f => f.hp > 0 && f.y <= 0 && ['idle', 'walk', 'run', 'block'].includes(f.state) && distance(f, p) < PAKET.near)) { if (++p.t >= PAKET.t) s.events.push({ type: 'paket', x: p.x, z: p.z, left: paketeDa(s) }); } else if (p.t > 0 && s.frame % 3 === 0) p.t--; }
    if (S.art === 'halten' && team.some(f => f.hp > 0 && f.y <= 0 && distance(f, S) < KREIS.r)) q.halt++;
    if (S.art === 'eile' && !q.spaet && zeitDa(s) <= 0 && foesLeft(s)) { q.spaet = 1; q.left += EILE.mehr; foes.forEach((f, k) => { if (f.out && q.left > 0) spawn(s, q.n + k); }); s.events.push({ type: 'spaet' }); }
    const ruhe = !s.cines.length && !s.duels.length && !s.konter.length && !s.cine && !s.duel && !s.f.some(f => f.state === 'held');
    if (ruhe && team.some(f => f.hp > 0) && (S.art === 'pakete' ? !paketeDa(s) : S.art === 'halten' ? q.halt >= KREIS.t : S.art === 'chef' ? foes[0].out : !q.left && foes.every(f => f.out))) { geschafft(s); return; }
  } else if (q.t >= 110) { s.phase = 'done'; s.winner = q.phase === 'won' ? 0 : 1; }
  if (q.phase === 'fight' && !aufhelfen(s) && !q.lives) { go(q, 'lost'); s.events.push({ type: 'beaten' }); }
}
// Aufhelfen: ein Freund bleibt kurz neben dem Liegenden stehen. Allein steht man einmal von selbst wieder auf. Gilt auch im Boss-Kampf. false = alle liegen
export function aufhelfen(s) {
  const q = s.q, team = s.f.slice(0, q.n); let up = 0; team.forEach((f, i) => {
    if (f.hp > 0) { up++; return; } if (f.state !== 'ko') { up += f.state === 'cineD' || f.state === 'kontD'; return; }
    const near = team.filter((o, k) => k !== i && o.hp > 0 && o.y <= 0 && ['idle', 'walk', 'block', 'crouch'].includes(o.state) && distance(o, f) < MISSION.near); f.help = near.length ? f.help + near.length : Math.max(0, f.help - 1); // zu zweit geht es doppelt so schnell
    const self = q.lives > 0 && f.sf >= 100 && (!q.solo || !i); if (self) q.lives--; else if (f.help < MISSION.help) return;
    f.hp = Math.round(f.maxHp * (self ? .6 : MISSION.back)); f.help = 0; f.raged = false; f.guard = 100; set(f, 'getup'); f.safe = LOCK.safe; up++; if (!self) for (const o of near) { o.energy = Math.min(MAX_ENERGY, o.energy + MISSION.dank); o.safe = Math.max(o.safe, 40); } s.events.push({ type: 'helped', who: i, by: self ? -1 : s.f.indexOf(near[0]) }); // wer hilft, bekommt Energie und ist kurz geschützt
  });
  return up > 0 || !team.every(f => f.state === 'ko' && f.sf >= 60);
}
