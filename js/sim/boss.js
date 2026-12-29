// Boss-Kampf: Riesen mit sehr viel Leben und Flächenangriffen, allein (mit einem Helfer) oder mit bis zu vier Freunden. Reine Regeln, genauso berechenbar wie fight.js.
// Plätze 0 bis n-1 sind die Freunde, der letzte Platz ist der Riese (f.big = wievielmal so groß). s.q: n, boss = Schlüssel aus BOSSE, phase = start | fight | won | lost, zones = Flächen am Boden
// Jede Fläche leuchtet rot, bevor es kracht. kreis: raus. ring: hinein, dicht am Riesen ist es sicher. bahn: zur Seite. welle: läuft über den Boden, drüberspringen. Ausweichen (Salto) hilft immer.
// Der Riese zuckt nicht, lässt sich nicht greifen, werfen oder schieben. Jeder Treffer senkt aber seine Standkraft (guard): bei 0 taumelt er und steckt mehr ein.
import { beuteVon, plusVon } from '../data/beute.js';
import { cleanLook } from '../data/looks.js';
import { effect, effectMult } from '../data/elements.js';
import { MOVES } from '../data/moves.js';
import { FORM } from '../data/rollen.js';
import { createState, distance, newFighter, set, bodyOf, fieldOf, clamp, random, perfect, G, FLIP, LOCK, LEVEL_DMG, MAX_ENERGY, zaeh, laden, elementar } from './fight.js';
import { aufhelfen } from './mission.js';
import { kletterStart, zusammen } from './klettern.js';

export const PLATZ = { x: 19, z: 14 }; // mehr als viermal so groß wie eine normale Arena
export const BOSS = { start: 150, end: 170, broken: 230, crit: 1.5, wut: [.5, .22], hold: 42, wand: 34 };
// liste: [Angriff, Abstand von, bis, Gewicht, ab welcher Wut]. takt = Pause zwischen zwei Angriffen, hp und dmg im Vergleich
// Drei Stufen (Wunsch des Besitzers): hp, dmg und takt im Vergleich zu Normal, tell = kürzeres Ausholen, wut = damit beginnt er (1 = die zweite Hälfte schon ab dem Anfang)
export const STUFE = [{ name: 'Normal', hp: .92, dmg: 1, takt: 1, tell: 1, wut: 0 }, { name: 'Schwer', hp: 1.25, dmg: 1.3, takt: .82, tell: .9, wut: 0 }, { name: 'Albtraum', hp: 1.5, dmg: 1.6, takt: .7, tell: .8, wut: 1 }];
export const cleanStufe = v => [0, 1, 2].includes(v) ? v : 0;
export const BOSSE = {
  beton: { name: 'BETON-BRUNO', titel: 'Der Riese aus der Baugrube', el: 'earth', arena: 'grube', big: 2.25, hp: 1, dmg: 1, speed: .036, takt: 78, tipp: 'Spring über seine Wellen. Rennt er gegen den Zaun, taumelt er fast.',
    liste: [['b_smash', 0, 4.4, 5, 0], ['b_sweep', 0, 3.6, 3, 0], ['b_stomp', 0, 99, 3, 0], ['b_leap', 4.5, 99, 4, 0], ['b_charge', 4, 99, 3, 0], ['b_rain', 0, 99, 2, 1], ['b_halb', 0, 99, 4, 1]],
    look: { sex: 'm', tall: .9, muscle: 1, broad: 1, fat: .45, face: .8, skin: '#a39c92', hair: '#5d5a58', style: 'glatze', beard: 'voll', outfit: 'berserker', main: '#4d515c', second: '#e0a41c', aura: 'element', art: 'judo', smile: 0 } },
  glut: { name: 'GLUT-GRETA', titel: 'Die Schmiedin vom Westhafen', el: 'fire', arena: 'schmiede', big: 2.1, hp: 1.12, dmg: 1.08, speed: .044, takt: 66, tipp: 'Ihr Feuer bleibt am Boden liegen. Lock sie weg und such dir freien Boden.',
    liste: [['b_smash', 0, 4.4, 4, 0], ['b_rain', 0, 99, 4, 0], ['b_charge', 4, 99, 5, 0], ['b_sweep', 0, 3.6, 4, 0], ['b_ring', 0, 99, 2, 1], ['b_leap', 5, 99, 2, 1], ['b_halb', 0, 99, 4, 1]],
    look: { sex: 'f', tall: .9, muscle: 1, broad: .85, fat: .15, face: .6, skin: '#a8704b', hair: '#d9531e', style: 'zopf', hat: 'stirnband', outfit: 'jagd', main: '#7a2418', second: '#2b2b34', aura: 'element', art: 'boxen', smile: 0 } },
  nacht: { name: 'NACHTWÄCHTER', titel: 'Der Herr der letzten Bahn', el: 'dark', arena: 'depot', big: 2.35, hp: 1.24, dmg: 1.15, speed: .041, takt: 56, tipp: 'Leuchtet ein großer Ring, lauf zu ihm hin. Nur dicht bei ihm ist es sicher.',
    liste: [['b_ring', 0, 99, 4, 0], ['b_stomp', 0, 99, 4, 0], ['b_leap', 4, 99, 5, 0], ['b_smash', 0, 4.4, 4, 0], ['b_rain', 0, 99, 3, 0], ['b_sweep', 0, 3.6, 3, 0], ['b_charge', 4, 99, 2, 1], ['b_halb', 0, 99, 4, 1]],
    look: { sex: 'm', tall: 1, muscle: .7, broad: .7, fat: .1, skin: '#6e6480', hair: '#e9e2d6', style: 'lang', hat: 'maske', outfit: 'funken', main: '#2a2140', second: '#6b3fc0', aura: 'element', art: 'karate', smile: 0 } },
};
for (const B of Object.values(BOSSE)) B.look = { ...cleanLook(B.look), big: B.big };
export const RIESEN = Object.fromEntries(Object.entries(BOSSE).map(([k, B]) => ['boss_' + k, { name: B.name, el: B.el, look: B.look }])); // als Figuren für die Anzeige
// Riesen, die es nur in der offenen Welt gibt (hinter einem Tor, gerufen von sim/welt.js). Sie stehen nicht zur Auswahl im Boss-Kampf.
export const WELTBOSSE = {
  koenig: { name: 'KÖNIG BRUMM', titel: 'Der König unter der Parkbank', el: 'dark', big: 2.05, dmg: 1.45, speed: .042, takt: 84, look: { sex: 'm' },
    liste: [['b_smash', 0, 4.4, 5, 0], ['b_charge', 4, 99, 5, 0], ['b_leap', 4.5, 99, 4, 0], ['b_sweep', 0, 3.6, 3, 0], ['b_stomp', 0, 99, 2, 0], ['b_rain', 0, 99, 2, 1], ['b_halb', 0, 99, 3, 1]] },
};
export const bossOf = s => BOSSE[s.q.boss] || WELTBOSSE[s.q.boss], stufeOf = s => STUFE[s.q.welt ? 0 : s.q.stufe]; // in der offenen Welt ist q.stufe die Stelle der Geschichte
// Leben je nach Zahl der Freunde, dazu Ausholzeit (tell) und Schaden je Angriff
const HP = 12000, MEHR = .5, TELL = { b_smash: 46, b_sweep: 50, b_stomp: 40, b_leap: 34, b_charge: 58, b_rain: 30, b_ring: 78, b_roar: 26, b_halb: 56 }, DMG = { smash: 120, sweep: 100, welle: 62, leap: 135, charge: 110, rain: 78, ring: 118, halb: 105, glut: 9 };

// train: freies Training { act: fight (kämpft richtig) | still (steht nur da) | drill (macht immer nur move), move, hurt, fill, aura, arms, all = Spezial und Aura für alle Freunde }. Endet nie: Wer umfällt, steht wieder auf.
export function createBoss({ team, boss = 'beton', solo = false, seed = 1, train = null, stufe = 0 }) {
  stufe = train ? 0 : cleanStufe(stufe); const S = STUFE[stufe];
  if (!Object.hasOwn(BOSSE, boss)) boss = 'beton'; const B = BOSSE[boss], n = Math.max(1, Math.min(4, team.length)), mit = p => !train && beuteVon(p), dress = p => train?.arms === 2 || mit(p) ? train ? p : { ...p, zweit: '' } : { ...p, weapon: 'faust', zweit: '' };
  const s = createState({ p1: dress(team[0]), p2: { id: 'riko', el: 'fire' }, refill: false, items: true, limit: false, rules: { arms: train ? train.arms : 1 }, seed }); s.field = PLATZ;
  s.f = team.slice(0, n).map((p, k) => newFighter(dress(p), 0, 2, [-7 - (k > 1 ? 1.4 : 0), n < 2 ? 0 : (k % 2 ? 1 : -1) * 1.6])); s.f.push(newFighter({ id: 'boss_' + boss, el: B.el, weapon: 'faust', bulk: HP / 1000 * B.hp * S.hp * (1 + MEHR * (n - 1)) }, 1, 2, [4.5, 0]));
  s.f.forEach((f, i) => { f.plus = plusVon(i < n && mit(team[i])); f.help = 0; f.tg = i < n ? n : 0; }); Object.assign(s.f[n], { big: B.big, chief: true, raged: true, wut: S.wut, cool: 40, last: '', treu: 0 });
  s.st = s.f.map(() => ({ ...s.st[0] })); s.combo = s.f.map(() => ({ hits: 0, dmg: 0, last: 0, t: 0 }));
  s.q = { n, boss, stufe, halb: S.wut > 0, auf: 0, stage: 0, phase: 'start', t: 0, solo: !!solo, lives: n === 1 ? 2 : solo || n < 4 ? 1 : 0, time: 0, zones: [], zid: 0 }; if (train) { Object.assign(s.q, { train: { act: train.act, move: train.move, n: train.all ? n : 1 }, solo: false, lives: 1 }); Object.assign(s, { soft: !train.hurt, fill: train.fill, aura: !!train.aura }); } return s;
}

// ---- Der Riese denkt ----
const NAH = { b_smash: 4.2, b_sweep: 3.4, b_halb: 6 }; // Übungsmodus: so nah geht er vorher heran
const lebt = (s, j) => s.f[j].hp > 0, wahl = (s, a, b) => a + random(s) * (b - a);
function flaeche(s, z) { const F = fieldOf(s); z.x = clamp(z.x, F.x); z.z = clamp(z.z, F.z); s.q.zones.push({ id: ++s.q.zid, t: 0, mask: 0, ...z }); }
function drehen(f, o, k) { // langsam, damit man hinter ihn kommt
  const dx = o.x - f.x, dz = o.z - f.z, d = Math.sqrt(dx * dx + dz * dz) || 1; let x = f.fx + (dx / d - f.fx) * k, z = f.fz + (dz / d - f.fz) * k; const l = Math.sqrt(x * x + z * z); if (l < .15) { x = f.fx - f.fz * .3; z = f.fz + f.fx * .3; } const m = Math.sqrt(x * x + z * z) || 1; f.fx = x / m; f.fz = z / m;
}
export function bossControl(s, i) {
  const f = s.f[i], q = s.q, B = bossOf(s); f.vx = f.vz = 0; f.buf = null; f.guardT = 0; f.taken = f.lock = 0;
  if (f.state === 'ko' || f.state === 'airhit' || f.state === 'kontD' || f.hp <= 0) return;
  if (f.state === 'broken') { if (f.sf >= BOSS.broken && !s.konter.some(k => k.to === i && !k.free)) { f.guard = 100; f.cool = 18; set(f, 'idle'); } return; }
  f.guard = Math.min(100, f.guard + .03);
  if (f.state === 'attack') return schlag(s, i); if (f.state === 'getup' && f.sf < 40) return;
  if (q.phase !== 'fight') { if (f.state !== 'idle') set(f, 'idle'); return; }
  if (!lebt(s, f.tg) || --f.treu <= 0) { // Ziel: meist der Nächste, manchmal ein anderer, damit alle aufpassen
    const L = []; for (let j = 0; j < q.n; j++) if (lebt(s, j)) L.push(j); if (!L.length) { if (f.state !== 'idle') set(f, 'idle'); return; }
    L.sort((a, b) => distance(f, s.f[a]) - distance(f, s.f[b])); f.tg = L[random(s) < .6 ? 0 : Math.floor(random(s) * L.length)]; f.treu = 200;
  }
  if (q.train?.act === 'still') { if (f.state !== 'idle') set(f, 'idle'); return; }
  const o = s.f[f.tg], d = distance(f, o), nur = q.train?.act === 'drill' ? q.train.move : '', wut = Math.max(stufeOf(s).wut, BOSS.wut.filter(p => f.hp <= f.maxHp * p).length); drehen(f, o, .07 + .02 * f.wut);
  if (wut > f.wut) { f.wut = wut; f.rage = 1e6; if (!q.halb) { q.halb = true; f.last = 'b_halb'; s.events.push({ type: 'halbzeit', who: i, id: q.boss }); } s.events.push({ type: 'rage', who: i, heal: 0 }); return beginne(s, i, 'b_roar', d); }
  if (--f.cool <= 0 && nur) { if (d <= (NAH[nur] || 99)) return beginne(s, i, nur, d); } else if (f.cool <= 0) {
    const L = B.liste.filter(([id, a, b, , w]) => d >= a && d <= b && f.wut >= w && id !== f.last); let r = random(s) * L.reduce((n, l) => n + l[3], 0), k = 0; while (k < L.length - 1 && (r -= L[k][3]) > 0) k++; if (L[k]) return beginne(s, i, L[k][0], d);
  }
  const near = bodyOf(f) + 1, want = d > near + (f.state === 'walk' ? 0 : .5) ? 'walk' : 'idle'; if (f.state !== want) set(f, want); if (want === 'walk') { const v = B.speed * (1 + .16 * f.wut) * Math.min(1, f.sf / 14); f.vx = f.fx * v; f.vz = f.fz * v; }
}
function beginne(s, i, id, d) {
  const f = s.f[i], o = s.f[f.tg], q = s.q, B = bossOf(s), m = MOVES[id], T = Math.round(TELL[id] * (1 - .13 * f.wut) * stufeOf(s).tell), at = T + m.start, fire = B.el === 'fire' ? 230 : 0, k = { at, own: true, who: i };
  f.move = id; f.last = id; f.connected = id !== 'b_charge'; f.mask = 0; f.lag = 0; f.tell = T; set(f, 'attack'); f.sf = -T; s.events.push({ type: 'tell', who: i, warn: 'dodge' }, { type: 'bzug', who: i, move: id });
  if (id === 'b_smash') { const u = Math.max(bodyOf(f) + 1, Math.min(3.8, d)); flaeche(s, { ...k, art: 'kreis', x: f.x + f.fx * u, z: f.z + f.fz * u, r: 2, dmg: DMG.smash, k: 2, burn: fire, folge: f.wut > 0 }); }
  else if (id === 'b_sweep') { flaeche(s, { ...k, art: 'kreis', x: f.x, z: f.z, r: 3.7, dmg: DMG.sweep, k: 1 }); if (f.wut) flaeche(s, { ...k, at: at + 40, art: 'ring', x: f.x, z: f.z, r0: 3.4, r: 7, dmg: DMG.sweep, k: 0 }); }
  else if (id === 'b_stomp') for (let n = 0; n <= f.wut; n++) flaeche(s, { ...k, at: at + n * 34, art: 'welle', x: f.x, z: f.z, r: bodyOf(f), v: .085 + .01 * f.wut, max: 16, dmg: DMG.welle, k: n ? -1 : 1 });
  else if (id === 'b_leap') { const u = Math.max(0, d - .3); f.ax = f.x; f.az = f.z; f.bx = clamp(f.x + f.fx * u, PLATZ.x - 1); f.bz = clamp(f.z + f.fz * u, PLATZ.z - 1); flaeche(s, { ...k, art: 'kreis', x: f.bx, z: f.bz, r: 2.7, dmg: DMG.leap, k: 3, burn: fire, folge: f.wut > 0 }); }
  else if (id === 'b_charge') flaeche(s, { ...k, art: 'bahn', x: f.x, z: f.z, fx: f.fx, fz: f.fz, l: 14.5, w: 1.45, dmg: 0, bis: at + m.active });
  else if (id === 'b_ring') flaeche(s, { ...k, art: 'ring', x: f.x, z: f.z, r0: 2.9, r: 12, dmg: DMG.ring, k: 2 });
  else if (id === 'b_halb') zorn(s, i, k, fire);
  else if (id === 'b_roar') flaeche(s, { ...k, art: 'welle', x: f.x, z: f.z, r: bodyOf(f), v: .12, max: 13, dmg: DMG.welle * .6, k: 1 });
  else if (id === 'b_rain') for (let n = 0; n <= f.wut; n++) { // erst auf jeden Freund, dann daneben
    for (let j = 0; j < q.n; j++) if (lebt(s, j)) flaeche(s, { at: at + 22 + n * 46, who: i, art: 'kreis', x: s.f[j].x + (n ? wahl(s, -1.6, 1.6) : 0), z: s.f[j].z + (n ? wahl(s, -1.6, 1.6) : 0), r: 1.6, dmg: DMG.rain, k: 1, fall: true, burn: fire * .7 });
    for (let j = 0; j < 3; j++) flaeche(s, { at: at + 30 + n * 46 + j * 5, who: i, art: 'kreis', x: o.x + wahl(s, -6, 6), z: o.z + wahl(s, -5, 5), r: 1.6, dmg: DMG.rain, k: 1, fall: true, burn: fire * .7 });
  }
}
// Der eigene Angriff jedes Riesen in der zweiten Hälfte. beton: drei Erdspalten laufen auf die Freunde zu. glut: ein Stern aus Feuer, dazwischen ist es sicher. nacht: erst weg von ihm, dann schnell zu ihm hin
function zorn(s, i, k, fire) {
  const f = s.f[i], reihe = (x, z, n, von, gap, r, takt, mehr) => { const l = Math.sqrt(x * x + z * z) || 1; for (let m = 0; m < n; m++) flaeche(s, { ...k, at: k.at + m * takt, art: 'kreis', x: f.x + x / l * (von + m * gap), z: f.z + z / l * (von + m * gap), r, dmg: DMG.halb, k: 1, ...mehr }); };
  if (s.q.boss === 'beton') for (const a of [-.55, 0, .55]) reihe(f.fx - f.fz * a, f.fz + f.fx * a, 6, 2.6, 2.3, 1.25, 9);
  else if (s.q.boss === 'glut') for (const [x, z] of [[1, 0], [.31, .95], [-.81, .59], [-.81, -.59], [.31, -.95]]) reihe(f.fx * x - f.fz * z, f.fz * x + f.fx * z, 4, 2.4, 2.3, 1.2, 5, { burn: fire * .7 });
  else { flaeche(s, { ...k, art: 'kreis', x: f.x, z: f.z, r: 4.2, dmg: DMG.halb, k: 2 }); flaeche(s, { ...k, at: k.at + 62, art: 'ring', x: f.x, z: f.z, r0: 3, r: 11, dmg: DMG.halb, k: 2 }); }
}
function schlag(s, i) {
  const f = s.f[i], m = MOVES[f.move], end = m.start + m.active;
  if (f.move === 'b_leap' && f.sf >= 0 && f.sf <= m.start) { const u = f.sf / m.start; f.x = f.ax + (f.bx - f.ax) * u; f.z = f.az + (f.bz - f.az) * u; f.y = u < 1 ? 4 * 4.2 * u * (1 - u) : 0; f.vy = f.y > 0 ? G : 0; }
  if (f.move === 'b_charge' && f.sf >= m.start && f.sf < end) {
    const v = .27; f.vx = f.fx * v; f.vz = f.fz * v; for (let j = 0; j < s.q.n; j++) if (!(f.mask >> j & 1) && distance(f, s.f[j]) < bodyOf(f) + .85 /* mehr als der Abstand, auf dem die Körper sich halten, sonst schiebt er nur */ && s.f[j].y < 2) { f.mask |= 1 << j; const dx = s.f[j].x - f.x, dz = s.f[j].z - f.z, q = dx * -f.fz + dz * f.fx >= 0 ? 1 : -1; if (treffe(s, i, j, DMG.charge, f.fx * .6 - f.fz * q * .8, f.fz * .6 + f.fx * q * .8)) f.connected = true; }
    const F = fieldOf(s); if (Math.abs(f.x + f.vx) > F.x - .5 || Math.abs(f.z + f.vz) > F.z - .5) { f.vx = f.vz = 0; f.sf = end; f.lag = 26; wanken(s, i, f.tg, BOSS.wand); s.events.push({ type: 'bwand', who: i, x: f.x + f.fx, z: f.z + f.fz }); if (f.state !== 'attack') return; }
  }
  if (f.sf >= end + m.rec * (1 - .12 * f.wut) + f.lag) { f.move = null; f.lag = 0; f.cool = Math.round(bossOf(s).takt * stufeOf(s).takt * (1 - .2 * f.wut) * wahl(s, .7, 1.2)); set(f, 'idle'); }
}
// Standkraft abziehen. Bei 0 taumelt er, angefangene Angriffe fallen aus
export function wanken(s, i, by, n) {
  const f = s.f[i]; if (f.state === 'broken' || f.hp <= 0) return; f.guard = Math.max(0, f.guard - n / (1 + .5 * (s.q.n - 1))); if (f.guard > 0) return; if (f.state === 'kontD') { f.guard = 1; return; } // jemand klettert gerade an ihm: der letzte Hieb wirft ihn um
  f.move = null; f.y = f.vy = f.vx = f.vz = 0; f.lag = 0; set(f, 'broken'); s.q.auf = 0; for (let j = 0; j < s.q.n; j++) s.f[j].tip = 0; s.q.zones = s.q.zones.filter(z => !z.own); s.events.push({ type: 'taumel', who: i, to: by, x: f.x, z: f.z });
}
// Ein Flächenangriff erwischt Platz j. ux, uz: wohin er fliegt. Liefert, ob es weh tat.
function treffe(s, i, j, dmg, ux, uz) {
  const a = s.f[i], d = s.f[j], at = { who: i, to: j, x: d.x, y: Math.max(.9, d.y + .9), z: d.z, move: 'b_smash', power: 14, limb: 'handR' }; if (d.hp <= 0 || d.safe > 0 || ['down', 'getup', 'ko', 'airhit', 'kontA'].includes(d.state)) return false;
  if (d.state === 'flip' && d.sf < FLIP.free) { if (!d.evade) { const sharp = d.sf <= FLIP.sharp; d.evade = true; if (sharp) d.energy = Math.min(MAX_ENERGY, d.energy + 20); const konter = sharp && kletterStart(s, j, i, 'evade'); s.events.push({ type: 'evade', who: j, to: i, perfect: sharp, konter, x: d.x, y: 1, z: d.z }); } return false; }
  dmg = Math.round(dmg * bossOf(s).dmg * stufeOf(s).dmg * (1 + .08 * a.wut) * zaeh(d));
  if (perfect(d)) { d.energy = Math.min(MAX_ENERGY, d.energy + 25); d.guard = Math.min(100, d.guard + 25); d.safe = 12; d.fresh = false; s.st[j].parry++; laden(d, FORM.sharp); s.stop = 8; wanken(s, i, j, 16); const konter = kletterStart(s, j, i, 'parry'); s.events.push({ type: 'parry', ...at, who: j, to: i, konter }); return false; }
  if ((d.state === 'block' || d.state === 'bstun') && d.y <= 0) { // Block hält das Schlimmste ab, kostet aber fast die halbe Deckung
    d.guard = Math.max(0, d.guard - 45); d.guardT = 0; const out = d.guard <= 0; d.hp = Math.max(1, d.hp - Math.round(dmg * .3)); s.st[j].took += Math.round(dmg * .3); d.stun = 22; d.vx = ux * .1; d.vz = uz * .1; d.buf = null; if (out) d.safe = 40; set(d, out ? 'broken' : 'bstun'); s.events.push({ type: out ? 'break' : 'block', ...at }); return true;
  }
  d.hp = Math.max(0, d.hp - dmg); s.st[j].took += dmg; s.st[i].dmg += dmg; d.by = i; d.taken++; d.loose = 0; d.move = null; d.buf = null; d.flying = false; d.armor = 0; d.juggle = 3; d.fx = -ux; d.fz = -uz; d.hitLevel = 'low'; d.y = Math.max(d.y, .001); d.vy = .105; d.vx = ux * .085; d.vz = uz * .085; d.energy = Math.min(MAX_ENERGY, d.energy + 8); set(d, 'airhit'); s.stop = 4;
  s.events.push({ type: 'hit', ...at, dmg, combo: 1, ko: d.hp <= 0 }); return true;
}

// ---- Der Riese steckt ein ----
// at = Ereignis mit Trefferpunkt, force = Vielfaches des Schadens (Aura, Wut, Werte), m = Schlag oder Geschoss
export const MUEDE = { ab: 60 * 60 * 8, ende: 60 * 60 * 10 }; // nach acht Minuten wird der Riese müde und steckt mehr ein, nach zehn noch viel mehr
export function bossHurt(s, i, j, m, at, force, el = null) {
  const a = s.f[i], d = s.f[j], c = s.combo[i], lv = m.cine ? Math.max(1, a.level) : 0, open = d.state === 'broken'; if (c.t > BOSS.hold) c.hits = c.dmg = 0;
  { const T = s.q.time - (s.q.seit || 0); if (T > MUEDE.ab && !s.q.train) force *= T > MUEDE.ende ? 3 : 1.5; } // kein Riesenkampf dauert ewig
  const dmg = Math.round((lv ? LEVEL_DMG[lv] : m.dmg) * force * (el ? effectMult(el, d.el) : 1) * Math.max(.7, 1 - .03 * c.hits) * (open ? BOSS.crit : 1)); c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0; laden(a, FORM.hit); if (el) elementar(s, i, j);
  d.hp = Math.max(0, d.hp - dmg); d.by = i; s.st[i].dmg += dmg; s.st[j].took += dmg; s.st[i].hits++; s.st[i].best = Math.max(s.st[i].best, c.hits); if (lv) { s.st[i].special++; if (m.art) a.power = 0; } if (m.kind === 'ki') s.st[i].ki++; a.safe = Math.min(a.safe, LOCK.own);
  if (!lv && !m.cost && !m.speed) a.energy = Math.min(MAX_ENERGY, a.energy + (6 + 2 * Math.min(c.hits, 5)) * (a.power > 0 ? 1.4 : 1) * a.mEnergy); s.stop = Math.max(s.stop, lv ? 8 : m.stop >= 10 ? 4 : 2);
  const ko = d.hp <= 0; s.events.push({ type: 'hit', ...at, dmg, combo: c.hits, ko, eff: el ? effect(el, d.el) : 0, crit: open }); if (lv) s.events.push({ type: 'slam', who: i, to: j, mate: -1, x: at.x, z: at.z, id: a.el, level: lv, art: m.art || null });
  if (ko) { d.move = null; d.lag = 0; d.vy = .06; d.y = Math.max(d.y, .001); s.q.zones = []; s.stop = 16; set(d, 'airhit'); } else wanken(s, j, i, lv ? 14 + 10 * lv : 2 + m.dmg * .045);
}

// ---- Flächen, Aufhelfen, Sieg: einmal je Schritt nach dem Kampf ----
const go = (q, phase) => { q.phase = phase; q.t = 0; };
const FLUG = .5; // so hoch muss man sein, damit eine Welle drunter durchläuft
export function flaechen(s) {
  const q = s.q; for (const z of [...q.zones]) {
    if (!q.zones.includes(z)) continue; z.t++; const f = s.f[z.who];
    if (z.art === 'bahn') { if (z.t >= z.bis || f.move !== 'b_charge') z.aus = true; continue; }
    if (z.art === 'welle') {
      if (z.t < z.at) continue; if (z.t === z.at) s.events.push({ type: 'bkrach', x: z.x, z: z.z, r: 1.6, k: z.k, el: f.el, art: 'welle' }); z.r += z.v; if (z.r > z.max) { z.aus = true; continue; }
      for (let j = 0; j < q.n; j++) { const d = s.f[j], dx = d.x - z.x, dz = d.z - z.z, l = Math.sqrt(dx * dx + dz * dz) || 1; if (z.mask >> j & 1 || l > z.r || l < z.r - .5) continue; if (d.y > FLUG) continue; z.mask |= 1 << j; treffe(s, z.who, j, z.dmg, dx / l, dz / l); }
      continue;
    }
    const drin = d => { const dx = d.x - z.x, dz = d.z - z.z, l = Math.sqrt(dx * dx + dz * dz); return l < z.r + .1 && l > (z.r0 || -1) ? [dx / (l || 1), dz / (l || 1), l] : null; };
    if (z.t === z.at) {
      s.events.push({ type: 'bkrach', x: z.x, z: z.z, r: z.r, r0: z.r0 || 0, k: z.k, el: f.el, art: z.art, fall: !!z.fall }); for (let j = 0; j < q.n; j++) { const d = s.f[j], h = drin(d); if (h && d.y < (z.art === 'ring' ? 9 : 2.4)) treffe(s, z.who, j, z.dmg, h[2] > .1 ? h[0] : -f.fx, h[2] > .1 ? h[1] : -f.fz); }
      if (z.folge) flaeche(s, { at: 1, who: z.who, own: true, art: 'welle', x: z.x, z: z.z, r: .8, v: .08, max: 7.5, dmg: DMG.welle, k: -1 }); if (!z.burn) z.aus = true;
    } else if (z.t > z.at) { // Glut: brennt weiter, tut nur wenig weh und wirft nicht um
      if (z.t > z.at + z.burn) z.aus = true; else if (z.t % 24 === 0) for (let j = 0; j < q.n; j++) { const d = s.f[j]; if (d.hp > 1 && d.y < .3 && d.safe <= 0 && !['down', 'getup', 'flip', 'kontA'].includes(d.state) && drin(d)) { d.hp = Math.max(1, d.hp - DMG.glut); s.st[j].took += DMG.glut; s.events.push({ type: 'burn', who: j }); } }
    }
  }
  q.zones = q.zones.filter(z => !z.aus);
}
// Freies Training: kein Sieg, kein Ende. Alle stehen nach kurzer Zeit mit vollem Leben wieder auf.
export const PAUSE = { start: 50, ich: 80, riese: 150 };
function trainStep(s) {
  const q = s.q, b = s.f[q.n]; q.t++; q.lives = 1;
  if (q.phase === 'start') { if (q.t === 1) s.events.push({ type: 'bossda', who: q.n, id: q.boss }); if (q.t >= PAUSE.start) { go(q, 'fight'); s.events.push({ type: 'go' }); } return; }
  if (b.hp > 0) { flaechen(s); zusammen(s); if (q.train.act === 'drill') b.hp = b.maxHp; }
  else if (b.state === 'ko' && b.sf >= PAUSE.riese) { Object.assign(b, { hp: b.maxHp, guard: 100, wut: 0, rage: 0, raged: true, cool: 50, last: '', y: 0 }); set(b, 'getup'); q.halb = false; q.auf = 0; s.events.push({ type: 'wieder', who: q.n }); }
  s.f.slice(0, q.n).forEach((f, i) => { if (f.hp > 0 || f.state !== 'ko' || f.sf < PAUSE.ich) return; f.hp = f.maxHp; f.raged = false; f.guard = 100; set(f, 'getup'); f.safe = LOCK.safe; s.events.push({ type: 'helped', who: i }); });
}
export function bossStep(s) {
  if (s.q.train) return trainStep(s);
  const q = s.q, b = s.f[q.n]; q.t++; if (q.phase !== 'won' && q.phase !== 'lost') q.time++;
  if (q.phase === 'start') { if (q.t === 1) s.events.push({ type: 'bossda', who: q.n, id: q.boss }); if (q.t >= BOSS.start) { go(q, 'fight'); s.events.push({ type: 'go' }); } return; }
  if (q.phase !== 'fight') { if (q.t >= BOSS.end) { s.phase = 'done'; s.winner = q.phase === 'won' ? 0 : 1; } return; }
  if (b.hp > 0) { flaechen(s); zusammen(s); } else if (b.state === 'ko' && b.sf > 20) { go(q, 'won'); s.events.push({ type: 'cleared', last: true, boss: true }); return; }
  if (!aufhelfen(s) && !q.lives && b.hp > 0) { go(q, 'lost'); q.zones = []; s.events.push({ type: 'beaten' }); }
}
