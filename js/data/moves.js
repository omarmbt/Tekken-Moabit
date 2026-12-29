// Alle Angriffe als reine Daten. Zeiten in Schritten (60 Schritte = 1 Sekunde).
//
// start   Schritte bis zum Treffer      active  so lange kann er treffen
// rec     Erholung danach               dmg     Schaden (Leben: siehe fighters.js)
// reach   Reichweite in Metern          y       Trefferhöhe [unten, oben] relativ zu den Füßen
// level   high | mid | low  (low = tief, darüber kann man springen)
// tell    so viel länger holt er aus, wenn der Schlag eine Aktion eröffnet (nicht in Folgen): daran erkennt man ihn
// stun    Trefferstarre                 bstun   Blockstarre
// push    Rückstoß                      stop    Trefferstopp (kurzes Einfrieren)
// launch  schleudert hoch               knock   wirft um
// wide    Trefferbreite zur Seite (Standard .42), schmale Angriffe kann man seitlich ausweichen
// lunge   Vorwärtsbewegung bis zum Treffer
// chain   Folgeangriffe je Taste        limb    womit getroffen wird (für Effekte)
import { FOLGE } from './baum.js';
export const MOVES = {
  jab:    { name: 'Führhand',     start: 5,  active: 3, rec: 11, dmg: 40, reach: 1.12, y: [1.2, 1.6],  level: 'high', stun: 20, bstun: 12, push: .045, stop: 5,  lunge: .03, limb: 'handL', chain: { punch: 'cross', kick: 'knee' } },
  cross:  { name: 'Gerade',       start: 6,  active: 3, rec: 14, dmg: 55, reach: 1.2,  y: [1.1, 1.6],  level: 'high', stun: 22, bstun: 13, push: .05,  stop: 6,  lunge: .04, limb: 'handR', chain: { punch: 'hook', kick: 'high' } },
  hook:   { name: 'Haken',        start: 9,  active: 3, rec: 22, dmg: 95, reach: 1.12, y: [1.0, 1.6],  level: 'mid',  stun: 26, bstun: 16, push: .11,  stop: 11, lunge: .05, limb: 'handL', knock: true },
  kick:   { name: 'Mittelkick',   start: 10, active: 3, rec: 17, dmg: 70, reach: 1.42, y: [0.7, 1.3],  level: 'mid',  stun: 24, bstun: 15, push: .06,  stop: 7,  lunge: .03, limb: 'footR', chain: { kick: 'kick2', punch: 'mitte' } },
  spin:   { name: 'Drehkick',     start: 13, active: 4, rec: 23, dmg: 105, reach: 1.45, y: [0.8, 1.7], level: 'mid',  stun: 28, bstun: 17, push: .13,  stop: 12, lunge: .05, limb: 'footR', knock: true, wide: .75 },
  high:   { name: 'Kopfkick',     start: 11, active: 3, rec: 24, dmg: 110, reach: 1.4, y: [1.1, 1.8],  level: 'high', stun: 28, bstun: 16, push: .13,  stop: 12, lunge: .05, limb: 'footR', knock: true },
  beil:   { name: 'Fallbeil',     start: 11, active: 3, rec: 24, dmg: 110, reach: 1.4, y: [.5, 1.8],   level: 'high', stun: 28, bstun: 16, push: .09,  stop: 13, lunge: .05, limb: 'footR', knock: true, pose: 'ukick' },
  mitte:  { name: 'Gerade',       start: 6,  active: 3, rec: 14, dmg: 55, reach: 1.2,  y: [1.1, 1.6],  level: 'high', stun: 22, bstun: 13, push: .05,  stop: 6,  lunge: .04, limb: 'handR', pose: 'cross', chain: { punch: 'hook', kick: 'beil' } },
  upper:  { name: 'Aufwärtshaken', start: 9, active: 4, rec: 25, dmg: 80, reach: 1.12, y: [0.6, 1.9],  level: 'mid',  stun: 30, bstun: 14, push: .010, stop: 10, lunge: .045, limb: 'handR', launch: .152 },
  sweep:  { name: 'Feger',        start: 11, active: 3, rec: 24, dmg: 60, reach: 1.4,  y: [0, .4],     level: 'low',  stun: 24, bstun: 13, push: .03,  stop: 7,  lunge: .02, limb: 'footR', knock: true, crouch: true, wide: .8, tell: 6 },
  apunch: { name: 'Sprungschlag', start: 6,  active: 8, rec: 10, dmg: 60, reach: 1.1,  y: [0, 1.4],    level: 'mid',  stun: 24, bstun: 14, push: .05,  stop: 7,  lunge: 0,   limb: 'handR', air: true },
  akick:  { name: 'Sprungkick',   start: 7,  active: 9, rec: 10, dmg: 62, reach: 1.3,  y: [-.2, 1.2],  level: 'mid',  stun: 26, bstun: 15, push: .07,  stop: 8,  lunge: 0,   limb: 'footR', air: true },
  // Richtung + Knopf: der erste Schlag sieht anders aus, danach gehen dieselben Folgen weiter
  fpunch: { name: 'Ellbogen',     start: 9,  active: 3, rec: 17, dmg: 58, reach: 1.2,  y: [1.0, 1.6],  level: 'mid',  stun: 27, bstun: 15, push: .05,  stop: 8,  lunge: .07, limb: 'handR', chain: { punch: 'cross', kick: 'knee' } },
  upunch: { name: 'Überkopfschlag', start: 14, active: 4, rec: 20, dmg: 78, reach: 1.2, y: [.4, 1.9],  level: 'mid',  stun: 32, bstun: 19, push: .03,  stop: 10, lunge: .03, limb: 'handR', wide: .5, crush: 2, tell: 8, chain: { kick: 'knee' } },
  bpunch: { name: 'Rückfaust',    start: 11, active: 4, rec: 19, dmg: 66, reach: 1.28, y: [1.1, 1.7],  level: 'high', stun: 28, bstun: 15, push: .05,  stop: 8,  lunge: .02, limb: 'handR', wide: .9, chain: { punch: 'hook', kick: 'spin' } },
  fkick:  { name: 'Stoßkick',     start: 12, active: 3, rec: 19, dmg: 68, reach: 1.62, y: [.7, 1.4],   level: 'mid',  stun: 28, bstun: 17, push: .07,  stop: 8,  lunge: .055, limb: 'footR', chain: { kick: 'kick2', punch: 'cross' } },
  ukick:  { name: 'Axtkick',      start: 16, active: 4, rec: 22, dmg: 94, reach: 1.42, y: [.3, 1.9],   level: 'mid',  stun: 34, bstun: 20, push: .02,  stop: 11, lunge: .03, limb: 'footR', crush: 2, tell: 8, chain: { punch: 'upper' } },
  bkick:  { name: 'Rückwärtskick', start: 14, active: 3, rec: 24, dmg: 104, reach: 1.58, y: [.7, 1.5], level: 'mid',  stun: 28, bstun: 18, push: .16,  stop: 12, lunge: .02, limb: 'footR', knock: true, tell: 6 },
  // Zwischenschritte der Folgen
  knee:   { name: 'Kniestoß',     start: 8,  active: 3, rec: 18, dmg: 50, reach: 1.12, y: [.7, 1.4],   level: 'mid',  stun: 29, bstun: 15, push: .03,  stop: 7,  lunge: .06, limb: 'footR', chain: { punch: 'upper', kick: 'spin' } },
  kick2:  { name: 'Doppelkick',   start: 8,  active: 3, rec: 20, dmg: 52, reach: 1.45, y: [.9, 1.6],   level: 'mid',  stun: 34, bstun: 15, push: .035, stop: 7,  lunge: .05, limb: 'footR', chain: { kick: 'spin', punch: 'cross', jump: 'hop' } },
  hop:    { name: 'Absprung',     start: 5,  active: 0, rec: 22, dmg: 0,  reach: 0,    y: [0, 0],      level: 'mid',  stun: 0,  bstun: 0,  push: 0,    stop: 0,  lunge: 0, limb: 'footR', air: true, hop: true, chain: { kick: 'tornado', punch: 'apunch' } },
  tornado:{ name: 'Tornadokick',  start: 8,  active: 7, rec: 12, dmg: 112, reach: 1.6, y: [-.7, 1.4],  level: 'mid',  stun: 30, bstun: 18, push: .15,  stop: 14, lunge: 0, limb: 'footR', air: true, knock: true, wide: .8 },
  special:{ name: 'Spezialangriff', start: 18, active: 5, rec: 28, dmg: 60, reach: 1.35, y: [0.5, 1.7], level: 'mid', stun: 34, bstun: 22, push: .2, stop: 18, lunge: .125, limb: 'handR', knock: true, energy: 100, fx: true, cine: true },
};

// Nebenfähigkeiten: Spezial drücken und ziehen (hoch, seitlich, runter). Kosten cost Energie, geben keine zurück, für jede Waffe und jedes Element gleich stark, nur das Bild ist anders.
// dash = schießt bis zum Treffer nach vorn (lunge Meter je Schritt, range = so weit kommt er), round = trifft alle im Umkreis (drüberspringen hilft). Den Fernangriff macht SHOTS.blast.
export const SIDE_COST = 30;
Object.assign(MOVES, {
  rush:   { name: 'Sturmangriff', start: 12, active: 9, rec: 21, dmg: 85, reach: 1.15, y: [.5, 1.6],   level: 'mid',  stun: 28, bstun: 19, push: .14,  stop: 12, lunge: .15, limb: 'handR', knock: true, tell: 7, cost: SIDE_COST, dash: true, range: 3.4 },
  quake:  { name: 'Druckwelle',   start: 17, active: 3, rec: 24, dmg: 55, reach: 2.3,  y: [0, .5],     level: 'low',  stun: 26, bstun: 18, push: .17,  stop: 9,  lunge: 0,   limb: 'handR', knock: true, tell: 8, cost: SIDE_COST, round: 2.3 },
});
// Riesen im Boss-Kampf (sim/boss.js): Treffer machen die Flächen am Boden, hier stehen nur Zeiten und Haltung
for (const [id, name, start, active, rec] of [['b_smash', 'Überkopfschlag', 13, 5, 58], ['b_sweep', 'Rundumschlag', 12, 6, 48], ['b_stomp', 'Stampfer', 12, 4, 44], ['b_leap', 'Riesensprung', 36, 4, 62], ['b_charge', 'Ansturm', 8, 46, 58], ['b_rain', 'Hagel', 14, 30, 40], ['b_ring', 'Außenring', 14, 6, 60], ['b_roar', 'Gebrüll', 14, 34, 20], ['b_halb', 'Zorn des Riesen', 14, 6, 56]]) MOVES[id] = { name, start, active, rec, dmg: 0, reach: 3, y: [0, 2], level: 'mid', stun: 0, bstun: 0, push: 0, stop: 0, lunge: 0, limb: 'handR', crush: 1, knock: true, round: 3, riese: true };
// Waffen-Spezial: nur solange die Aura läuft (ART_MIN Schritte müssen übrig sein), verbraucht die ganze Aura. Trifft es, spielt eine eigene Szene je Waffe (FINALES), das Element färbt sie ein.
export const ART_MIN = 45, ART_NAMES = { faust: 'Faustgewitter', box: 'Gongschlag', schwert: 'Klingentanz', hammer: 'Weltenbrecher', stab: 'Himmelsrad', bogen: 'Pfeilregen' };
export const artOf = f => f.power > ART_MIN && f.weapon in ART_NAMES ? 'art_' + f.weapon : null;

// Finisher (Wunsch des Besitzers: gibt es nicht geschenkt): FINISH in fight.js sagt, womit man ihn verdient und wann er bereit ist. Hier stehen Name, Weg und Takt der kurzen Szene je Waffe.
// Der letzte Schlag ist absichtlich langsam (Zeitlupe): ausholen bis slam, danach fliegt der Gegner langsam bis land. Er besiegt immer.
export const KILL = { hitDmg: 12, slam: 96, land: 134, end: 158 };
export const FIN_NAMES = { faust: 'Feierabend', box: 'Ausgezählt', schwert: 'Letzter Schnitt', hammer: 'Abrissbirne', stab: 'Himmelsstoß', bogen: 'Volltreffer' };
const zurueck = (weit, hoch) => [[96, 0, 0, 0], [114, weit * .5, hoch, 0, 'o'], [134, weit, 0, 0, 'i']], heran = [[8, 'S'], [18, -.85, 0, 0, 'o']];
export const FINISHER = {
  faust:   { hits: [22, 34, 46], a: [...heran, [60, -.9, 0, 0], [92, -.75, .7, 0, 'l'], [98, -.55, .5, 0, 'o'], [116, -.8, 0, 0, 'i'], [158, -.8, 0, 0]], d: zurueck(2.8, 1.0) },
  box:     { hits: [22, 32, 42], a: [...heran, [30, -.85, 0, .3, 'o'], [42, -.85, 0, -.3, 'o'], [60, -.85, 0, 0, 'o'], [94, -.8, 0, 0], [98, -.6, 0, 0, 'o'], [158, -.6, 0, 0]], d: zurueck(3.0, .8) },
  schwert: { hits: [22, 36], a: [...heran, [38, -.9, 0, 0], [54, -2.4, 0, 0, 'o'], [88, -2.2, 0, 0, 'l'], [98, 1.9, 0, 0, 'o'], [158, 2.1, 0, 0, 'l']], d: [[96, 0, 0, 0], [118, .05, .05, 0], [134, .3, 0, 0, 'i']] },
  hammer:  { hits: [24, 40], a: [[8, 'S'], [20, -1.15, 0, 0, 'o'], [94, -1.2, 0, 0], [98, -1.05, 0, 0, 'o'], [158, -1.05, 0, 0]], d: zurueck(4.6, 1.5) },
  stab:    { hits: [22, 34, 46], a: [[8, 'S'], [18, -1.2, 0, 0, 'o'], [50, -1.25, 0, 0], [70, -1.7, 0, 0, 'o'], [92, -1.6, 0, 0], [98, -1.15, 0, 0, 'o'], [158, -1.15, 0, 0]], d: zurueck(3.2, 1.2) },
  bogen:   { hits: [22, 34], a: [...heran, [38, -.9, 0, 0], [54, -3.2, .9, 0, 'o'], [62, -3.5, 0, 0, 'i'], [158, -3.5, 0, 0]], d: zurueck(3.4, 1.0) },
};

// Waffen ersetzen die Schläge. Nicht genannte Werte kommen vom Faustschlag.
MOVES.throw = { name: 'Griff', start: 6, active: 3, rec: 20, dmg: 120, reach: 1.2, y: [.5, 1.6], level: 'mid', stun: 0, bstun: 0, push: .07, stop: 6, lunge: .05, limb: 'handR', grab: true, tell: 12 };
// Warnzeichen beim Ausholen: 'dodge' = leuchtet rot, Block hilft kaum, also ausweichen. 'block' = blitzt weiß, Block reicht. Schnelle Schläge haben keins.
// Starker Angriff: geht er daneben, steht man danach kurz offen (WHIFF in fight.js)
export const heavyOf = m => !m.air && !!(m.knock || m.launch || m.crush || m.grab);
// Aura + Waffe: diese großen Waffenschläge entladen die Element-Aura (SURGE in fight.js). Bloße Fäuste zählen nicht, Boxhandschuhe schon.
export const surgeOf = m => !!m.weapon && m.weapon !== 'faust' && !m.air && !m.cine && !!(m.knock || m.launch || m.crush);
export const warnOf = m => m.crush || m.grab || m.cine ? 'dodge' : !m.air && (m.start >= 10 || m.knock || m.launch) ? 'block' : null;
const ARMED = {
  faust:   { jab: { start: 5, rec: 12, dmg: 25, reach: 1.06 }, cross: { start: 7, rec: 15, dmg: 37, reach: 1.12 }, hook: { start: 10, rec: 22, dmg: 68, reach: 1.07 }, upper: { start: 9, dmg: 65, reach: 1.1 }, apunch: { dmg: 46 } },
  schwert: { jab: { name: 'Hieb', start: 6, rec: 10, dmg: 46, reach: 1.55, stun: 23, stop: 6 }, cross: { name: 'Aufwärtsschnitt', start: 8, dmg: 60, reach: 1.6, stun: 27, stop: 7 }, hook: { name: 'Spaltschlag', start: 13, dmg: 102, reach: 1.7, stun: 28 }, upper: { name: 'Steigende Klinge', start: 10, dmg: 85, reach: 1.5 }, apunch: { name: 'Sturzhieb', reach: 1.45, dmg: 65 } },
  hammer:  { jab: { name: 'Hammerstoß', start: 8, rec: 14, dmg: 74, reach: 1.7, stun: 29, stop: 9, push: .06 }, cross: { name: 'Hammerschwung', start: 11, rec: 18, dmg: 88, reach: 1.75, stun: 35, stop: 11, push: .07, wide: .6, armor: 1 }, hook: { name: 'Erdspalter', start: 19, rec: 26, dmg: 152, reach: 1.65, stop: 17, push: .16, wide: .6, armor: 1 }, upper: { name: 'Himmelsschlag', start: 13, rec: 26, dmg: 110, reach: 1.45, stop: 13, launch: .165, armor: 1 }, apunch: { name: 'Fallhammer', start: 10, dmg: 92, reach: 1.35, stop: 11 } },
  stab:    { jab: { name: 'Stabstoß', start: 6, rec: 10, dmg: 42, reach: 1.85, stun: 23 }, cross: { name: 'Stabschwung', start: 8, dmg: 53, reach: 1.75, stun: 28, wide: .8 }, hook: { name: 'Wirbelstab', start: 14, dmg: 95, reach: 1.75, wide: 1.1, active: 5 }, upper: { name: 'Hebestoß', start: 10, dmg: 78, reach: 1.6 }, apunch: { name: 'Luftwirbel', reach: 1.6, dmg: 60, wide: .7 } },
  bogen:   { jab: { name: 'Bogenhieb', start: 6, dmg: 38, reach: 1.25, limb: 'handL' }, cross: { name: 'Pfeilstich', start: 6, dmg: 48, reach: 1.2 }, hook: { name: 'Nahschuss', start: 13, dmg: 92, reach: 1.7, stun: 28 }, upper: { name: 'Pfeilheber', dmg: 72 }, apunch: { name: 'Luftstich', dmg: 55 } },
  box:     { jab: { start: 5, rec: 11, dmg: 23, reach: 1.02 }, cross: { start: 6, rec: 14, dmg: 33, reach: 1.06 }, hook: { start: 9, rec: 23, dmg: 60, reach: 1.02 }, upper: { start: 9, dmg: 60, reach: 1.06 }, apunch: { dmg: 42 } },
};
// Die fünf kurzen Kombos (COMBOS) sind für alle gleich, nur ihr Ende gehört der Waffe: Statt des Kicks kommt ein eigener großer Schlag. Zeiten und Schaden bleiben die des Kicks, damit keine Waffe davonzieht
// high = Ende von Kopfjäger, spin = Kicksturm, beil = Zange. Haltungen dazu: ENDEN in poses.js. Fäuste und Boxhandschuhe treten weiter zu
export const ENDEN = {
  schwert: { high: 'Sturmstich', spin: 'Klingenkreisel', beil: 'Richtschlag' }, hammer: { high: 'Rammbock', spin: 'Abrisskreisel', beil: 'Bodenbrecher' },
  stab: { high: 'Speerstoß', spin: 'Mühlrad', beil: 'Donnerstab' }, bogen: { high: 'Bogenspieß', spin: 'Sehnenwirbel', beil: 'Bodenpfeil' },
};
export const WEAPON_MOVES = ['jab', 'cross', 'mitte', 'hook', 'upper', 'apunch'], TURNED = { fpunch: 'jab', upunch: 'hook', bpunch: 'cross' }; // TURNED: Richtungsschlag und die Haltung, die er mit Waffe nutzt
const ARMABLE = id => WEAPON_MOVES.includes(id) || id in TURNED || id === 'm3' || id === 'meister';
export const armed = (weapon, id) => ARMABLE(id) || ENDEN[weapon]?.[id] ? weapon + '_' + id : id;
for (const [w, set] of Object.entries(ARMED)) {
  for (const id of WEAPON_MOVES) MOVES[w + '_' + id] = { ...MOVES[id], ...set[id === 'mitte' ? 'cross' : id], base: id, weapon: w, ...(id === 'mitte' ? { pose: 'cross' } : {}) };
  for (const [id, name] of Object.entries(ENDEN[w] || {})) MOVES[w + '_' + id] = { ...MOVES[id], name, base: id, pose: id, weapon: w, limb: w === 'bogen' && id === 'spin' ? 'handL' : 'handR', reach: Math.max(MOVES[id].reach, MOVES[w + '_cross'].reach) };
  for (const [id, like] of Object.entries(TURNED)) { const m = MOVES[id], a = MOVES[like], b = MOVES[w + '_' + like]; MOVES[w + '_' + id] = { ...m, base: id, weapon: w, pose: like, start: m.start + b.start - a.start, dmg: Math.round(m.dmg * b.dmg / a.dmg), reach: Math.max(m.reach + (b.reach - a.reach), b.reach), wide: Math.max(m.wide || .42, b.wide || .42), stop: Math.max(m.stop, b.stop), limb: b.limb, ...(w === 'faust' || w === 'box' ? {} : { name: { fpunch: 'Vorstoß', upunch: 'Überkopfhieb', bpunch: 'Rundumschlag' }[id] }) }; }
}
// Meisterfolge je Waffe (baum.js): Schlag, Schlag, Schlag, Schlag. Der dritte wirft noch nicht um, der vierte ist eine ganze Drehung
for (const w of Object.keys(ARMED)) { const h = MOVES[w + '_hook']; MOVES[w + '_m3'] = { ...h, name: 'Überleitung', base: 'm3', pose: 'upper', weapon: w, start: 9, active: 3, rec: 20, dmg: Math.round(h.dmg * .34), stun: 36, push: .02, stop: 7, knock: false, armor: 0, chain: { punch: 'meister', kick: 'high' } }; MOVES[w + '_meister'] = { ...h, name: FOLGE[w], base: 'meister', pose: 'hook', weapon: w, start: Math.max(11, h.start - 2), dmg: Math.round(h.dmg * .9), wide: .8, dreh: true }; }
for (const [w, name] of Object.entries(ART_NAMES)) MOVES['art_' + w] = { ...MOVES.special, name, start: 17, active: 6, reach: 1.55, lunge: .13, energy: 0, tell: 8, base: 'art', weapon: w, art: w };
for (const [w, name] of Object.entries(FIN_NAMES)) MOVES['fin_' + w] = { ...MOVES.special, name, start: 15, active: 7, reach: 1.6, lunge: .13, energy: 0, tell: 6, base: 'art', weapon: w, fin: w };
// Geschosse: Ki-Bomben kosten etwas Energie, Pfeile nichts, sind dafür langsamer nachgeladen.
export const SHOTS = {
  ki:    { name: 'Ki-Bombe', cost: 12, at: 6, next: 10, end: 17, dmg: 26, speed: .17, stun: 13, bstun: 8, push: .035, guard: 6, r: .5, home: .03, life: 95 },
  arrow: { name: 'Pfeil', cost: 0, at: 17, next: 24, end: 34, dmg: 48, speed: .3, stun: 18, bstun: 11, push: .05, guard: 11, r: .42, home: .006, life: 60 },
  blast: { name: 'Fernangriff', cost: SIDE_COST, at: 19, next: 99, end: 38, dmg: 72, speed: .155, stun: 26, bstun: 17, push: .09, guard: 22, r: .56, home: .022, life: 95, hop: .062 },
};

// Szenen, die ein getroffener Spezialangriff auslöst, eine je Element.
// a = Weg des Angreifers, d = Weg des Getroffenen: [schritt, vor, hoch, seitlich, übergang]
//   Meter ab der Stelle, an der der Gegner getroffen wurde. 'S' = bleibt am eigenen Startpunkt.
//   Übergang: l gleichmäßig, o bremst ab, i beschleunigt, s springt sofort
// hits = Schritte der Zwischentreffer (je HIT_DMG), am Ende immer Aufprall bei SLAM.
// CINE = Zeiten und Schaden je Stufe. Stufe 1 und 3 haben für alle Elemente denselben Weg, Stufe 2 je Element einen eigenen.
export const CINE = {
  1: { hitDmg: 30, slam: 64, slamDmg: 90, end: 98 },    // zusammen 180
  2: { hitDmg: 35, slam: 111, slamDmg: 130, end: 152 }, // zusammen 330
  3: { hitDmg: 42, slam: 148, slamDmg: 250, end: 200 }, // zusammen 520
};
const QUICK = { hits: [34], a: [[152, 'S']], d: [[14, 0, 0, 0], [33, .1, .25, 0, 'o'], [52, 3.0, 1.0, 0, 'o'], [64, 4.0, 0, 0, 'i']] };
const ULTRA = { hits: [54, 66, 78, 90, 102], a: [[22, 'S'], [48, -2.3, 3.2, 0, 'o'], [160, -2.3, 3.4, 0, 'l'], [182, -2.0, 0, 0, 'i']],
  d: [[12, 0, 0, 0], [44, 0, 1.3, 0, 'o'], [128, 0, 1.7, 0, 'l'], [138, 0, 1.6, 0], [148, .5, 0, 0, 'i']] };
export const sceneFor = (id, level, art, fin) => fin ? FINISHER[fin] : art ? FINALES[art] : level === 1 ? QUICK : level === 3 ? ULTRA : CINES[id];
// Waffen-Spezial: gleicher Takt wie Stufe 2 (Kamera, Aufprall), eigener Weg je Waffe. Zwischentreffer machen zusammen immer FINALE.sum, egal wie viele es sind.
export const FINALE = { sum: 120, slam: 111, slamDmg: 130, end: 152 };
export const FINALES = {
  faust: { hits: [26, 32, 38, 44, 50, 56, 62, 82], a: [[18, 'S'], [25, -.75, 0, 0, 'o'], [64, -.65, 0, 0], [80, -.55, 2.3, 0, 'o'], [100, -.45, 3.2, 0, 'o'], [104, -.45, 3.2, 0], [111, -.35, .3, 0, 'i'], [126, -1, 0, 0, 'o'], [152, -1, 0, 0]],
    d: [[24, 0, 0, 0], [64, .2, .25, 0, 'l'], [84, .15, 2.4, 0, 'o'], [103, .2, 2.7, 0, 'o'], [111, .4, 0, 0, 'i']] },
  box: { hits: [28, 40, 54, 84], a: [[16, 'S'], [26, -.8, 0, -.35, 'o'], [32, -.8, 0, -.35], [39, -.8, 0, .35, 'o'], [46, -.75, 0, .2], [56, -.6, .5, 0, 'o'], [70, -1.9, 1.5, 0, 'o'], [88, -.6, 3.0, 0, 'o'], [103, -.5, 3.3, 0], [111, -.35, .3, 0, 'i'], [126, -1, 0, 0, 'o'], [152, -1, 0, 0]],
    d: [[26, 0, 0, 0], [50, .1, .1, 0, 'l'], [84, .1, 2.5, 0, 'o'], [103, .15, 2.7, 0], [111, .4, 0, 0, 'i']] },
  schwert: { hits: [30, 46, 62, 84], a: [[20, 'S'], [31, 2.0, .1, .1, 'o'], [38, 2.0, .1, .1], [48, -1.9, .8, -.1, 'o'], [54, -1.9, .8, -.1], [64, 1.8, 1.7, .1, 'o'], [84, -.5, 3.2, 0, 'o'], [103, -.5, 3.4, 0], [111, -.4, .3, 0, 'i'], [126, -1.1, 0, 0, 'o'], [152, -1.1, 0, 0]],
    d: [[20, 0, 0, 0], [31, 0, .3, 0, 'o'], [47, 0, 1.0, 0, 'o'], [63, 0, 1.8, 0, 'o'], [84, .1, 2.5, 0, 'o'], [103, .15, 2.7, 0], [111, .5, 0, 0, 'i']] },
  hammer: { hits: [30, 42, 56, 86], a: [[16, 'S'], [28, -1.25, 0, 0, 'o'], [58, -1.15, 0, 0], [82, -.7, 3.4, 0, 'o'], [104, -.6, 3.6, 0], [111, -.55, .4, 0, 'i'], [128, -1.1, 0, 0, 'o'], [152, -1.1, 0, 0]],
    d: [[28, 0, 0, 0], [54, .1, .35, 0, 'o'], [80, .15, 2.7, 0, 'o'], [104, .2, 2.8, 0], [111, .4, 0, 0, 'i']] },
  stab: { hits: [34, 52, 64, 76, 88], a: [[14, 'S'], [22, -1.3, 0, 0, 'o'], [35, -.2, 1.5, 0, 'o'], [47, 1.35, .7, 0, 'l'], [78, 1.3, 1.9, 0, 'l'], [92, .5, 3.4, 0, 'o'], [103, .5, 3.4, 0], [111, .55, .35, 0, 'i'], [126, 1.15, 0, 0, 'o'], [152, 1.15, 0, 0]],
    d: [[32, 0, 0, 0], [50, .1, .8, 0, 'o'], [78, .1, 2.0, 0, 'l'], [92, .1, 2.6, 0, 'o'], [103, .1, 2.6, 0], [111, -.2, 0, 0, 'i']] },
  bogen: { hits: [44, 58, 70, 82, 94], a: [[14, 'S'], [36, -2.8, 1.7, 0, 'o'], [54, -3.2, 2.3, .4, 'l'], [66, -3.2, 2.7, -.4, 'l'], [78, -3.1, 3.0, .3, 'l'], [104, -2.9, 3.3, 0, 'l'], [128, -2.6, 0, 0, 'i'], [152, -2.6, 0, 0]],
    d: [[40, 0, 0, 0], [58, .2, .9, 0, 'o'], [94, .5, 2.2, 0, 'l'], [103, .5, 2.2, 0], [111, .7, 0, 0, 'i']] },
};
export const CINES = {
  fire:  { hits: [62, 72, 82, 100], a: [[38, 'S'], [58, -.32, 3.05, 0, 'o'], [108, -.32, 3.05, 0], [130, -.32, 0, 0, 'i']],
    d: [[10, 0, 0, 0], [52, .5, 3.2, 0, 'o'], [101, .5, 3.2, 0], [111, 1.2, 0, 0, 'i']] },
  water: { hits: [48, 62, 76, 98], a: [[26, 'S'], [56, .3, 1.9, 0, 'o'], [90, 1.3, 2.3, 0, 'l'], [104, 1.7, 2.2, 0], [126, 1.8, 0, 0, 'i']],
    d: [[12, 0, 0, 0], [50, 1.3, 2.0, 0, 'o'], [96, 2.5, 2.5, 0, 'l'], [111, 3.3, 0, 0, 'i']] },
  earth: { hits: [28, 62, 76, 100], a: [[82, 'S'], [97, -.6, 3.4, 0, 'o'], [106, -.6, 3.3, 0], [124, -.6, 0, 0, 'i']],
    d: [[26, 0, 0, 0], [46, .1, 3.0, 0, 'o'], [100, .2, 3.1, 0, 'l'], [111, .5, 0, 0, 'i']] },
  bolt:  { hits: [24, 40, 56, 72], a: [[18, 'S'], [27, 1.7, 0, .2, 'o'], [35, 1.7, 0, .2], [44, -1.6, .3, -1, 'o'], [51, -1.6, 0, -1], [60, 1.5, .5, 1, 'o'], [67, 1.5, 0, 1], [77, -1.8, 0, 0, 'o'], [152, -1.8, 0, 0]],
    d: [[20, 0, 0, 0], [40, 0, .5, 0, 'o'], [72, 0, 1.1, 0, 'l'], [98, 0, 2.3, 0, 'o'], [105, 0, 2.3, 0], [111, 0, 0, 0, 'i']] },
  dark:  { hits: [60, 70, 80, 100], a: [[14, 'S'], [30, 'S', -2.1, 0, 'i'], [85, -.6, -2.1, 0, 's'], [86, -.6, 3.3, 0, 's'], [106, -.6, 3.2, 0], [124, -.6, 0, 0, 'i']],
    d: [[14, 0, 0, 0], [32, 0, -2.1, 0, 'i'], [44, 0, -2.1, 0], [58, 0, 2.6, 0, 'o'], [101, 0, 2.7, 0, 'l'], [111, .3, 0, 0, 'i']] },
};

// Welche Taste löst in welcher Haltung oder Richtung welchen Angriff aus?
const MOVE_FOR = {
  stand:  { punch: 'jab',    kick: 'kick',  special: 'special', rush: 'rush', quake: 'quake' },
  fwd:    { punch: 'fpunch', kick: 'fkick', special: 'special', rush: 'rush', quake: 'quake' },
  up:     { punch: 'upunch', kick: 'ukick', special: 'special', rush: 'rush', quake: 'quake' },
  back:   { punch: 'bpunch', kick: 'bkick', special: 'special', rush: 'rush', quake: 'quake' },
  down:   { punch: 'upper',  kick: 'sweep', special: 'special', rush: 'rush', quake: 'quake' },
  air:    { punch: 'apunch', kick: 'akick', rush: 'rush', quake: 'quake' },
};
export const moveFor = (weapon, stance, button) => { const id = MOVE_FOR[stance][button]; return id && armed(weapon, id); };

// Fünf kurze Kombos für alle (Wunsch des Besitzers: leicht zu merken, je Waffe eigene Moves). steps = Tasten, moves = was dabei treffen muss (ohne Waffen-Vorsilbe)
export const COMBOS = [
  { id: 'kette',   name: 'Straßenkette', steps: ['punch', 'punch', 'punch'], moves: ['jab', 'cross', 'hook'], info: 'Die schnelle Grundfolge. Passt immer.' },
  { id: 'kopf',    name: 'Kopfjäger', steps: ['punch', 'punch', 'kick'], moves: ['jab', 'cross', 'high'], info: 'Endet mit einem harten Treffer zum Kopf.' },
  { id: 'aufzug',  name: 'Aufzug', steps: ['punch', 'kick', 'punch'], moves: ['jab', 'knee', 'upper'], info: 'Schleudert den Gegner hoch. Danach in der Luft weitermachen.' },
  { id: 'zange',   name: 'Zange', steps: ['kick', 'punch', 'kick'], moves: ['kick', 'mitte', 'beil'], info: 'Der letzte Schlag kommt von ganz oben.' },
  { id: 'sturm',   name: 'Kicksturm', steps: ['kick', 'kick', 'kick'], moves: ['kick', 'kick2', 'spin'], info: 'Der letzte ist eine ganze Drehung und trifft breit.' },
];
// Wer mehr will: bleiben spielbar, sind aber keine Pflicht
export const EXTRA_COMBOS = [
  { id: 'tornado', name: 'Tornado', steps: ['kick', 'kick', 'jump', 'kick'], moves: ['kick', 'kick2', 'tornado'], info: 'Nach dem zweiten Kick abspringen und in der Luft noch einmal treten.' },
  { id: 'knie',    name: 'Kniebrecher', steps: ['punch', 'kick', 'kick'], moves: ['jab', 'knee', 'spin'], info: 'Kniestoß, dann die Drehung.' },
  { id: 'finale',  name: 'Element-Finale', steps: ['punch', 'punch', 'special'], moves: ['jab', 'cross', 'special'], info: 'Jede Folge kann im Spezialangriff enden. Dann macht er 15 % mehr Schaden.', energy: true },
];
// Welche der fünf Kombos ist gerade fertig geworden? L = die letzten drei Schläge (ohne Vorsilbe)
export const comboVon = L => COMBOS.find(c => c.moves.every((m, i) => m === L[i])) || null;
export const TURNS = [
  { id: 'fk', name: 'Stoßkick', steps: ['vor+kick'], moves: ['fkick'], info: 'Lange Reichweite. Danach geht jede Kick-Folge weiter.' }, { id: 'uk', name: 'Axtkick', steps: ['hoch+kick'], moves: ['ukick'], info: 'Holt weit aus und zerrt doppelt am Block. Gut gegen alle, die nur blocken.' },
  { id: 'dk', name: 'Feger', steps: ['runter+kick'], moves: ['sweep'], info: 'Zieht die Beine weg und wirft um. Trifft auch seitlich.' }, { id: 'bk', name: 'Rückwärtskick', steps: ['zurueck+kick'], moves: ['bkick'], info: 'Sehr hart, wirft um.' },
  { id: 'fp', name: 'Ellbogen', steps: ['vor+punch'], moves: ['fpunch'], info: 'Springt nach vorn, gut als Einstieg.' }, { id: 'up', name: 'Überkopfschlag', steps: ['hoch+punch'], moves: ['upunch'], info: 'Holt weit aus und zerrt doppelt am Block. Gut gegen alle, die nur blocken.' },
  { id: 'dp', name: 'Aufwärtshaken', steps: ['runter+punch'], moves: ['upper'], info: 'Hebt den Gegner in die Luft.' }, { id: 'bp', name: 'Rückfaust', steps: ['zurueck+punch'], moves: ['bpunch'], info: 'Trifft breit, auch wer zur Seite ausweicht.' },
];
