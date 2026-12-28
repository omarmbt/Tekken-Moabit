// Schattentore: die offene Welt als reine Daten. Karte, Schatten, Tore und Geschichte. Regeln in sim/welt.js, Grafik in render/stadt.js, Bildschirm in ui/schattentore.js.
// Name, Figuren und Geschichte sind frei erfunden.
import { cleanLook } from './looks.js';

export const TITEL = 'Schattentore'; // hier umbenennen genügt
// Karte in Metern, Mitte = 0/0. x nach rechts (Osten), z nach unten (Süden). Im Norden fließt die Spree.
export const STADT = { x: 70, z: 43.5 };
const COL = [[-58, -38], [-26, -6], [6, 26], [38, 58]], ROW = [[-31.5, -18.5], [-6.5, 6.5], [18.5, 31.5]];
const feld = (c, r) => ({ x0: COL[c][0], x1: COL[c][1], z0: ROW[r][0], z1: ROW[r][1] });
// Häuserblöcke: hier geht niemand durch. h = Höhe
export const HAEUSER = [[1, 0, 13], [2, 0, 11], [3, 0, 13], [0, 1, 12], [2, 1, 14], [3, 1, 11], [0, 2, 13], [1, 2, 12]].map(([c, r, h]) => ({ ...feld(c, r), h }));
// Offene Plätze zwischen den Häusern
export const PLAETZE = { park: feld(1, 1), hof: feld(0, 0), bolzplatz: feld(3, 2), baustelle: feld(2, 2) };
export const SPAETI = { x: -16, z: -3.1 }, LAGER = { x: -16, z: 1.2, r: 7 }, ANFANG = { x: -36, z: 11 }; // Lager: hier heilt man und ist sicher. Anfang: hier beginnt die Geschichte
// Kleine Hindernisse: Späti, Container, Autos am Straßenrand. car = Farbe
export const DINGE = [
  { x0: -18.6, x1: -13.4, z0: -5.9, z1: -4.1, art: 'spaeti' },
  { x0: -56.5, x1: -50.5, z0: -30.4, z1: -28, art: 'container', farbe: '#2f6f8f' }, { x0: -45.5, x1: -39.5, z0: -30.4, z1: -28, art: 'container', farbe: '#8f3f2f' }, { x0: -57, x1: -54.6, z0: -25, z1: -19.4, art: 'container', farbe: '#5a6a3a' },
  { x0: 7, x1: 13, z0: 28.4, z1: 30.8, art: 'container', farbe: '#c9921f' }, { x0: 22, x1: 25, z0: 28, z1: 31, art: 'bagger' }, { x0: 6.4, x1: 7.6, z0: 18.9, z1: 20.1, art: 'kran' },
  ...[[-20, -8.2, '#3f7c8f'], [12, -8.2, '#a13f5b'], [44, -8.2, '#e0a02f'], [-50, 8.2, '#5b6fd6'], [20, 8.2, '#3f9c8f'], [50, 8.2, '#7a7f8c'], [-46, 33.2, '#a13f5b'], [-12, 33.2, '#e0a02f'], [16, -33.2, '#5b6fd6'], [48, -33.2, '#2f8f5a']].map(([x, z, farbe]) => ({ x0: x - 1.8, x1: x + 1.8, z0: z - .8, z1: z + .8, art: 'auto', farbe })),
];

// ---- Die Schatten: Leben und Schaden im Vergleich zu einem Spieler auf Level 0, level = Können des Computers ----
const nacht = (skin, eye, o) => cleanLook({ skin, eye, hair: '#15100f', smile: 0, aura: 'gift', main: '#1d1830', second: '#3a2a66', ...o });
export const SCHATTEN = {
  huscher: { name: 'HUSCHER', el: 'air', waffe: 'faust', hp: .17, dmg: .4, level: 'weak', xp: 10, look: nacht('#4a3f73', '#b98aff', { tall: .3, muscle: .3, broad: .25, fat: .05, style: 'glatze', hat: 'maske', outfit: 'funken', art: 'capoeira' }) },
  klinge: { name: 'KLINGE', el: 'dark', waffe: 'schwert', hp: .28, dmg: .55, level: 'medium', xp: 18, look: nacht('#3d3a6e', '#7ad0ff', { tall: .6, muscle: .5, broad: .4, style: 'lang', outfit: 'kampfanzug', main: '#16213d', art: 'karate' }) },
  glut: { name: 'GLUT', el: 'fire', waffe: 'faust', hp: .3, dmg: .6, level: 'medium', xp: 18, look: nacht('#5c3350', '#ffb03a', { sex: 'f', tall: .5, muscle: .45, broad: .35, style: 'wild', hair: '#8e1d24', outfit: 'jagd', main: '#4a1626', second: '#b0461f', art: 'taekwondo' }) },
  brocken: { name: 'BROCKEN', el: 'earth', waffe: 'hammer', hp: .55, dmg: .7, level: 'medium', xp: 30, look: nacht('#4b4a63', '#ff5a4a', { tall: 1, muscle: 1, broad: 1, fat: .7, style: 'glatze', beard: 'voll', outfit: 'berserker', main: '#2b2b34', art: 'judo' }) },
  // Wächter der Tore: einer je Tor
  wurzel: { name: 'WURZEL', el: 'earth', waffe: 'stab', hp: .95, dmg: .75, level: 'medium', xp: 90, look: nacht('#3f5a48', '#c8ff5a', { tall: .95, muscle: .9, broad: .8, style: 'dutt', beard: 'voll', hair: '#2f4a2a', outfit: 'berserker', main: '#2f4a2a', second: '#6a4a26', art: 'judo' }) },
  asche: { name: 'ASCHE', el: 'fire', waffe: 'hammer', hp: 1.15, dmg: .85, level: 'medium', xp: 130, look: nacht('#6a4038', '#ffd21f', { tall: 1, muscle: 1, broad: .9, style: 'fade', hair: '#e9e2d6', outfit: 'berserker', main: '#6b1c14', second: '#e07a1f', art: 'boxen' }) },
  krallensturm: { name: 'BÖE', el: 'bolt', waffe: 'schwert', hp: 1.25, dmg: .9, level: 'strong', xp: 170, look: nacht('#46608a', '#fff27a', { sex: 'f', tall: .9, muscle: .7, broad: .5, style: 'lang', hair: '#e9e2d6', outfit: 'jagd', main: '#26335c', second: '#8fd0ff', art: 'taekwondo' }) },
  tuersteher: { name: 'TÜRSTEHER', el: 'dark', waffe: 'faust', hp: 1.9, dmg: 1, level: 'strong', xp: 300, look: nacht('#3b2f5c', '#ff3b5a', { tall: 1, muscle: 1, broad: 1, fat: .3, style: 'glatze', beard: 'kurz', hat: 'brille', outfit: 'kampfanzug', main: '#14121c', second: '#14121c', art: 'boxen' }) },
};
// Nuri vom Späti erzählt die Geschichte
export const NURI = { name: 'NURI', el: 'water', look: cleanLook({ sex: 'f', tall: .35, muscle: .3, broad: .3, fat: .35, skin: '#c98d63', hair: '#3a2418', style: 'dutt', outfit: 'jagd', main: '#12857a', second: '#e6dfd2', smile: 1 }) };

// Wo Schatten herumstreifen: je weiter vom Lager weg, desto stärker (lv). Nach einer Weile kommen sie wieder.
export const RUDEL = [
  { x: 0, z: 1, lv: 0, wer: ['huscher'] }, { x: -32, z: 0, lv: 0, wer: ['huscher'] }, { x: -16, z: 13, lv: 0, wer: ['huscher', 'huscher'] }, { x: -16, z: -14, lv: 1, wer: ['huscher', 'huscher'] },
  { x: 12, z: 13, lv: 2, wer: ['klinge'] }, { x: 0, z: 25, lv: 2, wer: ['huscher', 'klinge'] }, { x: 32, z: 13, lv: 3, wer: ['klinge', 'huscher'] }, { x: 0, z: -25, lv: 3, wer: ['glut', 'huscher'] },
  { x: 32, z: -12, lv: 5, wer: ['glut', 'klinge'] }, { x: -32, z: -25, lv: 4, wer: ['brocken'] }, { x: -64, z: -8, lv: 5, wer: ['brocken', 'huscher'] }, { x: -48, z: 13, lv: 4, wer: ['klinge', 'klinge'] },
  { x: 40, z: -38, lv: 7, wer: ['glut', 'brocken'] }, { x: -20, z: -38, lv: 6, wer: ['klinge', 'glut'] }, { x: 64, z: 0, lv: 8, wer: ['brocken', 'klinge'] }, { x: 64, z: 38, lv: 8, wer: ['glut', 'glut'] },
  { x: -64, z: 38, lv: 9, wer: ['brocken', 'glut'] }, { x: 0, z: 38, lv: 7, wer: ['klinge', 'brocken'] }, { x: 32, z: 32, lv: 5, wer: ['klinge', 'glut'] },
];
// Tore: x/z = Platz in der Stadt, arena = Welt dahinter, wellen = wer nacheinander kommt, chef = Wächter am Ende
export const TORE = [
  { id: 'wurzel', name: 'Wurzeltor', ort: 'Bolzplatz', x: 48, z: 25, arena: 'dschungel', farbe: '#7dff9a', lv: 3, folge: ['huscher', 'huscher', 'klinge', 'huscher'], chef: 'wurzel' },
  { id: 'asche', name: 'Aschetor', ort: 'Alter Güterhof', x: -48, z: -24, arena: 'vulkan', farbe: '#ff8a3a', lv: 6, folge: ['glut', 'huscher', 'glut', 'klinge', 'brocken'], chef: 'asche' },
  { id: 'sturm', name: 'Sturmtor', ort: 'Spreeufer', x: 16, z: -39.5, arena: 'sturm', farbe: '#7ad0ff', lv: 9, folge: ['klinge', 'klinge', 'huscher', 'glut', 'klinge', 'brocken'], chef: 'krallensturm' },
  { id: 'nacht', name: 'Nachttor', ort: 'Baustelle', x: 16, z: 24, arena: 'loewen', farbe: '#c07aff', lv: 12, folge: ['brocken', 'klinge', 'glut', 'brocken', 'klinge', 'glut'], chef: 'tuersteher' },
];

// ---- Geschichte, Kapitel 1. Jede Stufe hat ein Ziel. sagt = was Nuri (oder wer sonst) sagt, wenn die Stufe beginnt. ----
// art: geh (zum Lager), jagd (n Schatten vertreiben), tor (Tor nr schließen), licht (n Licht zusammen gesammelt), ende
export const STUFEN = [
  { art: 'geh', ziel: 'Geh zu Nuri am Späti', sagt: [['', 'Moabit, 3 Uhr nachts. Auf einen Schlag gehen alle Laternen aus.'], ['', 'Mitten auf den Straßen stehen auf einmal leuchtende Tore. Und aus ihnen kommt etwas heraus.']] },
  { art: 'jagd', n: 4, ziel: 'Vertreibe Schatten', sagt: [['NURI', 'Endlich ein Mensch! Ich bin Nuri. Mein Späti ist das letzte Licht im Kiez.'], ['NURI', 'Diese Schatten haben Angst vor Licht. Schlägst du sie, bleibt ein Funken Licht übrig.'], ['NURI', 'Fang klein an. Lauf in die Straßen rundherum und vertreib vier von ihnen.']] },
  { art: 'tor', tor: 0, ziel: 'Schließ das Wurzeltor am Bolzplatz', sagt: [['NURI', 'Nicht schlecht! Merkst du es? Jeder Kampf macht dich stärker.'], ['NURI', 'Solange die Tore offen sind, kommen immer neue. Eins steht auf dem Bolzplatz, im Osten.'], ['NURI', 'Stell dich davor, dann zieht es dich hinein. Komm vorher auf Level 3, sonst wird es hart.']] },
  { art: 'geh', ziel: 'Geh zurück zu Nuri', sagt: [['WURZEL', 'Du … machst … nur … eine Tür zu. Er hat noch viele.']] },
  { art: 'tor', tor: 1, ziel: 'Schließ das Aschetor im Güterhof', sagt: [['NURI', '„Er“? Dann schickt sie jemand. Meine Oma hat davon erzählt: vom Türsteher.'], ['NURI', 'Er entscheidet, wer durch die Nacht kommt. Wir brauchen mehr Licht, um ihn zu finden.'], ['NURI', 'Im alten Güterhof im Westen brennt die Luft. Schließ das Tor dort.']] },
  { art: 'tor', tor: 2, ziel: 'Schließ das Sturmtor am Spreeufer', sagt: [['NURI', 'Zwei zu! Drüben in der Turmstraße geht schon wieder eine Laterne an.'], ['NURI', 'Aber an der Spree zieht ein Sturm auf. Das ist kein Wetter.']] },
  { art: 'licht', n: 110, ziel: 'Sammelt zusammen Licht', sagt: [['NURI', 'Auf der Baustelle ist ein viertes Tor aufgegangen, das größte. Es lässt niemanden hinein.'], ['NURI', 'Wir brauchen das Licht von allen. Was deine Freunde sammeln, zählt mit, auch wenn sie gerade nicht da sind.']] },
  { art: 'tor', tor: 3, ziel: 'Schließ das Nachttor auf der Baustelle', sagt: [['NURI', 'Es ist hell genug! Das Nachttor ist offen.'], ['TÜRSTEHER', 'Heute nicht. Steht nicht auf der Liste.'], ['NURI', 'Geh da rein und sag ihm, wem Moabit gehört.']] },
  { art: 'ende', ziel: 'Kapitel 1 geschafft. Halte den Kiez hell', sagt: [['TÜRSTEHER', 'Gut … ihr seid drauf. Aber ich war nur die Tür.'], ['TÜRSTEHER', 'Was dahinter wohnt, hat euch jetzt gesehen.'], ['NURI', 'Die Laternen brennen wieder! Ruh dich aus. Und dann werde stärker, das war erst der Anfang.'], ['', 'Ende von Kapitel 1. Die Tore flackern weiter: Du kannst sie immer wieder schließen und Level sammeln.']] },
];
// Titel je Level, eigene Namen
export const RAENGE = [[0, 'Neuling'], [3, 'Nachtgänger'], [6, 'Laternenwache'], [10, 'Schattenjäger'], [15, 'Torwächter'], [20, 'Licht von Moabit'], [30, 'Legende']];
export const rangOf = lv => RAENGE.reduce((a, [n, t]) => lv >= n ? t : a, '');

// ---- Level in der Welt: jeder beginnt bei 0. Gespeichert wird nur die gesamte Erfahrung, das Level folgt daraus. ----
export const LEVEL_MAX = 40, brauch = lv => 30 + 20 * lv; // von Level lv zum nächsten
export const XP_MAX = Array.from({ length: LEVEL_MAX }, (_, i) => brauch(i)).reduce((a, b) => a + b, 0);
export function levelOf(xp) { let lv = 0; while (lv < LEVEL_MAX && xp >= brauch(lv)) { xp -= brauch(lv); lv++; } return { lv, rest: lv >= LEVEL_MAX ? 0 : xp, ziel: brauch(lv) }; }
// Je Level ein Punkt, den man selbst verteilt. Dazu macht jedes Level von allein etwas stärker (GRUND).
export const GRUND = { hp: .05, dmg: .04 };
export const KOENNEN = { kraft: ['Kraft', 'Schläge machen mehr Schaden, +3 % je Punkt', .03], leben: ['Leben', 'Mehr Lebenspunkte, +4 % je Punkt', .04], tempo: ['Tempo', 'Schneller laufen, +1 % je Punkt', .01], energie: ['Energie', 'Spezial lädt schneller, +4 % je Punkt', .04] };
export const PUNKT_MAX = 15;

// ---- Der eigene Eintrag im gemeinsamen Buch der Welt. Alles Gespeicherte und Fremde läuft hier durch. ----
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), name = n => String(n ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 10).toUpperCase();
export function cleanWelt(o) {
  const xp = int(o?.xp, XP_MAX), zu = {}; let frei = levelOf(xp).lv; for (const t of TORE) { const q = o?.zu?.[t.id]; if (q && int(q.at, 4e9)) zu[t.id] = { at: int(q.at, 4e9), von: name(q.von) || 'GAST' }; }
  const pkt = {}; for (const k in KOENNEN) { pkt[k] = Math.min(frei, int(o?.pkt?.[k], PUNKT_MAX)); frei -= pkt[k]; }
  return { xp, licht: int(o?.licht, 1e5), stufe: int(o?.stufe, STUFEN.length - 1), zu, pkt, siege: int(o?.siege, 1e5) };
}
// Eine Welt für alle: Geschichte = so weit wie der Weiteste, Licht = von allen zusammen, Tore = wer zuerst da war.
// Niemand kann so den Beitrag eines anderen löschen, und die Reihenfolge der Meldungen ist egal.
export function zusammen(ich, andere) {
  const w = { stufe: ich.stufe, licht: ich.licht, zu: { ...ich.zu } }; for (const o of andere) { w.stufe = Math.max(w.stufe, o.stufe); w.licht += o.licht; for (const [k, v] of Object.entries(o.zu)) if (!w.zu[k] || v.at < w.zu[k].at) w.zu[k] = v; } return w;
}
export const freiePunkte = w => levelOf(w.xp).lv - Object.values(w.pkt).reduce((a, b) => a + b, 0);
