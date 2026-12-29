// Schattentore: die offene Welt als reine Daten. Karte, Schatten, Tore und Geschichte. Regeln in sim/welt.js, Grafik in render/stadt.js, Bildschirm in ui/schattentore.js.
// Name, Figuren und Geschichte sind frei erfunden.
import { cleanFahne } from './fahne.js';
import { cleanLook } from './looks.js';
import { XP_MAX, WERT_MAX, levelOf, weich } from './level.js';
import { KARTEN, FELD, kiezBei, raus } from '../sim/karte.js';

export const TITEL = 'Schattentore'; // hier umbenennen genügt
// Karte: echte Straßen, siehe data/karten und sim/karte.js. In Metern, Mitte der Turmstraße = 0/0, x nach Osten, z nach Süden. Alle Kieze liegen auf derselben Karte.
export const STADT = FELD;
export const SPAETI = { x: -20, z: -30.3 }, LAGER = { x: -20, z: -26, r: 7 }, ANFANG = { x: -80, z: -178 }; // Lager vor der Heilandskirche: hier heilt man und ist sicher. Anfang an der Arminiusmarkthalle: hier beginnt die Geschichte
// Die Kieze von Berlin. karte = Nummer in KARTEN, ab = Stufe der Geschichte, mit der er aufgeht. Ohne karte: noch nicht gebaut, steht nur als Name am Rand (an = grenzt an diesen Kiez, richtung = wo).
export const KIEZE = [
  { id: 'turmstrasse', name: 'Turmstraße', teil: 'Moabit', karte: 0, ab: 0 }, { id: 'birkenstrasse', name: 'Birkenstraße', teil: 'Moabit', karte: 1, ab: 9 },
  { id: 'beussel', name: 'Beusselkiez', teil: 'Moabit', an: 0, richtung: 'w' }, { id: 'hauptbahnhof', name: 'Lehrter Straße', teil: 'Moabit', an: 0, richtung: 'o' }, { id: 'hansa', name: 'Hansaviertel', teil: 'Hansaviertel', an: 0, richtung: 's' },
  { id: 'hutten', name: 'Huttenkiez', teil: 'Moabit', an: 1, richtung: 'w' }, { id: 'stephan', name: 'Stephankiez', teil: 'Moabit', an: 1, richtung: 'o' }, { id: 'westhafen', name: 'Westhafen', teil: 'Moabit', an: 1, richtung: 'n' },
];
export const offenBei = stufe => KIEZE.reduce((n, k) => k.karte >= 0 && stufe >= k.ab ? n | 1 << k.karte : n, 0); // offene Kieze als Bits, steht in s.q.offen
export const kiezVon = karte => KIEZE.find(k => k.karte === karte);
// U-Bahnhöfe der U9 an ihren echten Plätzen. Kurz davor stehen bleiben, dann fährt man zum nächsten offenen Bahnhof.
export const BAHN = [{ name: 'Turmstraße', x: 110, z: -39, kiez: 0 }, { name: 'Birkenstraße', x: 113, z: -732, kiez: 1 }];
export const LICHTER = [LAGER, { x: 113, z: -726, r: 6 }]; // je Kiez ein sicherer Platz zum Heilen
// ---- Die Schatten: Leben und Schaden im Vergleich zu einem Spieler auf Level 0, level = Können des Computers ----
// art (Wunsch des Besitzers): leicht = wenig Leben, dafür schnell und ständig am Angreifen, kurzer Kampf. schwer = ein leichter Treffer hält ihn beim Schlagen nicht auf, er lässt sich Zeit: ausweichen, blocken, dann zuschlagen (GEWICHT in sim/welt.js)
const nacht = (skin, eye, o) => cleanLook({ skin, eye, hair: '#15100f', smile: 0, aura: 'gift', main: '#1d1830', second: '#3a2a66', ...o });
export const SCHATTEN = {
  huscher: { art: 'leicht', name: 'HUSCHER', el: 'bolt', waffe: 'faust', hp: .17, dmg: .4, level: 'weak', xp: 10, look: nacht('#4a3f73', '#b98aff', { tall: .3, muscle: .3, broad: .25, fat: .05, style: 'glatze', hat: 'maske', outfit: 'funken', art: 'capoeira' }) },
  klinge: { name: 'KLINGE', el: 'dark', waffe: 'schwert', hp: .28, dmg: .55, level: 'medium', xp: 18, look: nacht('#3d3a6e', '#7ad0ff', { tall: .6, muscle: .5, broad: .4, style: 'lang', outfit: 'kampfanzug', main: '#16213d', art: 'karate' }) },
  glut: { name: 'GLUT', el: 'fire', waffe: 'faust', hp: .3, dmg: .6, level: 'medium', xp: 18, look: nacht('#5c3350', '#ffb03a', { sex: 'f', tall: .5, muscle: .45, broad: .35, style: 'wild', hair: '#8e1d24', outfit: 'jagd', main: '#4a1626', second: '#b0461f', art: 'taekwondo' }) },
  brocken: { art: 'schwer', name: 'BROCKEN', el: 'earth', waffe: 'hammer', hp: .55, dmg: .7, level: 'medium', xp: 30, look: nacht('#4b4a63', '#ff5a4a', { tall: 1, muscle: 1, broad: 1, fat: .7, style: 'glatze', beard: 'voll', outfit: 'berserker', main: '#2b2b34', art: 'judo' }) },
  // Wächter der Tore: einer je Tor
  wurzel: { art: 'schwer', name: 'WURZEL', el: 'earth', waffe: 'stab', hp: .95, dmg: .75, level: 'medium', xp: 90, look: nacht('#3f5a48', '#c8ff5a', { tall: .95, muscle: .9, broad: .8, style: 'dutt', beard: 'voll', hair: '#2f4a2a', outfit: 'berserker', main: '#2f4a2a', second: '#6a4a26', art: 'judo' }) },
  asche: { art: 'schwer', name: 'ASCHE', el: 'fire', waffe: 'hammer', hp: 1.15, dmg: .85, level: 'medium', xp: 130, look: nacht('#6a4038', '#ffd21f', { tall: 1, muscle: 1, broad: .9, style: 'fade', hair: '#e9e2d6', outfit: 'berserker', main: '#6b1c14', second: '#e07a1f', art: 'boxen' }) },
  krallensturm: { name: 'BÖE', el: 'bolt', waffe: 'schwert', zweit: 'stab', hp: 1.25, dmg: .9, level: 'strong', xp: 170, look: nacht('#46608a', '#fff27a', { sex: 'f', tall: .9, muscle: .7, broad: .5, style: 'lang', hair: '#e9e2d6', outfit: 'jagd', main: '#26335c', second: '#8fd0ff', art: 'taekwondo' }) },
  tuersteher: { name: 'TÜRSTEHER', el: 'dark', waffe: 'faust', hp: 1.9, dmg: 1, level: 'strong', xp: 300, look: nacht('#3b2f5c', '#ff3b5a', { tall: 1, muscle: 1, broad: 1, fat: .3, style: 'glatze', beard: 'kurz', hat: 'brille', outfit: 'kampfanzug', main: '#14121c', second: '#14121c', art: 'boxen' }) },
  reif: { name: 'REIF', el: 'water', waffe: 'stab', zweit: 'schwert', hp: 1.45, dmg: 1, level: 'strong', xp: 330, look: nacht('#7fa6c4', '#e8fbff', { sex: 'f', tall: .8, muscle: .6, broad: .45, style: 'dutt', hair: '#dff2ff', outfit: 'jagd', main: '#2b4a6a', second: '#bfe6ff', art: 'karate' }) },
  echo: { name: 'ECHO', el: 'dark', waffe: 'schwert', zweit: 'hammer', hp: 1.6, dmg: 1.05, level: 'strong', xp: 380, look: nacht('#6a5a3a', '#ffe9a0', { tall: .9, muscle: .75, broad: .7, style: 'lang', hair: '#d8c48a', beard: 'kurz', outfit: 'kampfanzug', main: '#5a4418', second: '#ffd76a', art: 'capoeira' }) },
};
// Riesenkäfer aus dem Käferwald: für die Regeln normale Kämpfer, gezeichnet in render/kaefer.js. Der König ist ein Riese (WELTBOSSE in sim/boss.js).
const kaefer = (art, big) => ({ ...nacht('#3a3a30', '#ffe04a', { tall: .5, art: 'boxen' }), figur: 'kaefer', kaefer: art, ...(big ? { big } : {}) });
Object.assign(SCHATTEN, {
  bohrer: { art: 'leicht', name: 'BOHRER', el: 'earth', waffe: 'faust', hp: .2, dmg: .42, level: 'weak', xp: 14, look: kaefer('bohrer') },
  knacker: { name: 'KNACKER', el: 'fire', waffe: 'faust', hp: .34, dmg: .58, level: 'medium', xp: 22, look: kaefer('knacker') },
  brummer: { art: 'schwer', name: 'BRUMMER', el: 'bolt', waffe: 'faust', hp: .5, dmg: .66, level: 'medium', xp: 30, look: kaefer('brummer') },
  koenig: { name: 'KÖNIG BRUMM', el: 'dark', waffe: 'faust', hp: 7, dmg: 1, level: 'strong', xp: 160, look: kaefer('koenig', 2.05) },
});
// Nuri vom Späti erzählt die Geschichte
export const NURI = { name: 'NURI', el: 'water', look: cleanLook({ sex: 'f', tall: .35, muscle: .3, broad: .3, fat: .35, skin: '#c98d63', hair: '#3a2418', style: 'dutt', outfit: 'jagd', main: '#12857a', second: '#e6dfd2', smile: 1 }) };

// Tore: x/z = Platz in der Stadt, arena = Welt dahinter, wellen = wer nacheinander kommt, chef = Wächter am Ende
export const TORE = [
  { id: 'wurzel', name: 'Wurzeltor', ort: 'Ottopark', x: -180, z: 5, arena: 'dschungel', farbe: '#7dff9a', lv: 3, folge: ['huscher', 'huscher', 'klinge', 'huscher'], chef: 'wurzel' },
  { id: 'asche', name: 'Aschetor', ort: 'Kleiner Tiergarten', x: 300, z: -12, arena: 'vulkan', farbe: '#ff8a3a', lv: 6, folge: ['glut', 'huscher', 'glut', 'klinge', 'brocken'], chef: 'asche' },
  { id: 'sturm', name: 'Sturmtor', ort: 'Bundesratufer', x: 80, z: 300, arena: 'sturm', farbe: '#7ad0ff', lv: 9, folge: ['klinge', 'klinge', 'huscher', 'glut', 'klinge', 'brocken'], chef: 'krallensturm' },
  { id: 'nacht', name: 'Nachttor', ort: 'Park hinter der Markthalle', x: -60, z: -318, arena: 'loewen', farbe: '#c07aff', lv: 12, folge: ['brocken', 'klinge', 'glut', 'brocken', 'klinge', 'glut'], chef: 'tuersteher' },
  { id: 'eis', name: 'Frosttor', ort: 'Unionpark', x: -131, z: -655, arena: 'dach', farbe: '#bff4ff', lv: 15, folge: ['klinge', 'huscher', 'glut', 'klinge', 'brocken', 'klinge'], chef: 'reif' },
  { id: 'echo', name: 'Echotor', ort: 'Stadtgarten', x: -219, z: -913, arena: 'dojo', farbe: '#ffd76a', lv: 18, folge: ['glut', 'brocken', 'klinge', 'glut', 'brocken', 'klinge', 'brocken'], chef: 'echo' },
  // Andere Welten: Nebentore mit großem Feld. ab = Stufe der Geschichte, ab der sie offen sind (die Hauptgeschichte braucht sie nicht), feld = Größe, gruppen = Lager, in denen Gegner schlafen, bis jemand nah kommt, riese = Endboss aus WELTBOSSE
  { id: 'kaefer', name: 'Käfertor', ort: 'Kleiner Tiergarten, an der Parkbank', x: 166, z: -12, arena: 'kaeferwald', farbe: '#d8ff5a', lv: 5, ab: 3, vor: 0, folge: [], chef: 'koenig', riese: 'koenig', feld: { x: 19, z: 14 },
    gruppen: [{ x: -6, z: -6, wer: ['bohrer', 'bohrer'] }, { x: 1, z: 7, wer: ['knacker', 'bohrer'] }, { x: 10, z: -5, wer: ['brummer', 'knacker'] }], thron: { x: 12, z: 0 },
    lockt: 'Übrigens: Im Kleinen Tiergarten, an der Parkbank, summt ein Tor. Dahinter soll eine ganz andere Welt sein.',
    sagt: [['', 'Hinter dem Tor ist das Gras so hoch wie Häuser. Ihr seid klein wie Käfer.'], ['NURI', 'Moment. Das ist der Kleine Tiergarten! Da liegt sogar mein Kronkorken.'], ['NURI', 'Die Käfer waren immer friedlich. Einer muss sie wild gemacht haben.']],
    vorher: [['KÖNIG BRUMM', 'Krone. Meins. Bank. Meins. Ihr … zertreten!']],
    nachher: [['KÖNIG BRUMM', 'Brumm … Kopf wieder klar. Ein Schatten hat mir die Krone aufgesetzt.'], ['KÖNIG BRUMM', 'Er kam nicht aus dem Park. Er kam aus der Tiefe. Ihr seid jetzt Freunde vom Wald.']] },
].map(t => ({ ...t, kiez: kiezBei(t.x, t.z) }));

// Wo Schatten herumstreifen: alle rund 50 m auf den echten Straßen. Je weiter vom Lager weg, desto stärker (lv). Nach einer Weile kommen sie wieder.
const BANDEN = [[['huscher'], ['huscher', 'huscher']], [['huscher', 'huscher'], ['klinge']], [['klinge', 'huscher'], ['glut', 'huscher']], [['glut', 'klinge'], ['brocken'], ['klinge', 'klinge']], [['brocken', 'klinge'], ['glut', 'glut'], ['brocken', 'glut']]];
export const RUDEL = (() => {
  const L = [[-38, -138], [-60, -66], [45, -66], [-90, -20], [62, -4]].map(([x, z]) => ({ x, z, kiez: 0 })), weit = (p, o) => Math.hypot(p.x - o.x, p.z - o.z);
  KARTEN.forEach((K, kiez) => { for (const [, ...linien] of K.strassen) for (const l of linien) for (let i = 2; i < l.length; i += 2) { const [a, b, c, d] = l.slice(i - 2, i + 2).map(v => v / 10), n = Math.hypot(c - a, d - b); for (let k = 0; k < n; k += 6) { const p = { x: Math.round(a + (c - a) * k / n), z: Math.round(b + (d - b) * k / n), kiez }; if (p.x > K.x0 + 8 && p.x < K.x1 - 8 && p.z > K.z0 + 8 && p.z < K.z1 - 8 && LICHTER.every(o => weit(p, o) > 26) && BAHN.every(o => weit(p, o) > 20) && weit(p, ANFANG) > 24 && TORE.every(t => weit(p, t) > 16) && L.every(o => weit(p, o) > 52) && !raus({ ...p, y: 0 }, .5)) L.push(p); } } });
  return L.map((p, i) => { const lv = p.kiez ? 11 + Math.min(6, Math.floor(weit(p, LICHTER[p.kiez]) / 70)) : weit(p, ANFANG) < 75 ? 0 : Math.min(9, Math.max(0, Math.floor((weit(p, LAGER) - 40) / 36))), B = BANDEN[Math.min(4, Math.floor(lv / 2))]; return { ...p, lv, wer: B[i % B.length] }; });
})();

// Starke Gegner, die frei durch die Straßen laufen: immer dieselbe Runde (weg = Ecken in Metern), von weitem zu sehen. Vorerst die Wächter der Tore, eigene Figuren folgen.
export const LAEUFER = [
  { id: 'wurzel', kiez: 0, lv: 6, weg: [-221, -88, -260, -88, -275, -88, -284, -58, -287, -19, -287, -10, -260, 17, -254, 50, -230, 80, -203, 53, -167, 41, -133, 39, -104, 14, -83, -19, -83, -58, -110, -85, -149, -85, -182, -85] },
  { id: 'asche', kiez: 0, lv: 11, weg: [256, -1, 271, -4, 298, -31, 325, -58, 340, -58, 304, -67, 265, -70, 256, -70, 238, -103, 238, -134, 235, -97, 233, -77, 226, -40, 226, -1, 227, 26] },
  { id: 'reif', kiez: 1, lv: 16, weg: [-200, -511, -170, -514, -152, -529, -128, -535, -101, -562, -92, -583, -86, -604, -62, -634, -62, -640, -41, -670, -14, -697, -8, -736, -8, -757, 26, -761, 34, -724, 55, -694, 55, -691, 79, -661, 79, -622, 79, -589, 88, -550, 106, -532, 106, -523, 112, -484, 112, -457, 91, -469, 55, -475, 16, -475, -2, -478, -35, -499, -74, -499, -113, -502, -152, -502, -191, -502, -230, -502, -236, -502, -239, -501] },
  { id: 'echo', kiez: 1, lv: 21, weg: [-158, -868, -143, -868, -107, -883, -71, -895, -41, -898, -15, -898, -23, -880, -29, -853, -29, -814, -32, -786, -62, -808, -101, -808, -140, -808, -179, -808, -185, -808, -224, -811, -197, -838, -187, -844] },
].map(o => { const p = o.weg, l = []; let sum = 0; for (let i = 0; i < p.length; i += 2) { l.push(sum); const j = (i + 2) % p.length; sum += Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); } return { ...o, l, sum }; });
export const runde = (o, m) => { m %= o.sum; let i = o.l.length - 1; while (o.l[i] > m) i--; const a = i * 2, b = (a + 2) % o.weg.length, u = (m - o.l[i]) / ((o.l[i + 1] ?? o.sum) - o.l[i] || 1); return { x: o.weg[a] + (o.weg[b] - o.weg[a]) * u, z: o.weg[a + 1] + (o.weg[b + 1] - o.weg[a + 1]) * u }; }; // Ort nach m Metern

// ---- Geschichte, Kapitel 1. Jede Stufe hat ein Ziel. sagt = was Nuri (oder wer sonst) sagt, wenn die Stufe beginnt. ----
// art: geh (zum Lager), kiez (jemand kommt in diesem Kiez an), jagd (n Schatten vertreiben), tor (Tor nr schließen), licht (n Licht zusammen gesammelt), ende
export const STUFEN = [
  { art: 'geh', ziel: 'Geh zu Nuri am Späti', sagt: [['', 'Moabit, 3 Uhr nachts. Auf einen Schlag gehen alle Laternen aus. Seitdem wird es nicht mehr hell.'], ['', 'Mitten auf den Straßen stehen auf einmal leuchtende Tore. Und aus ihnen kommt etwas heraus.']] },
  { art: 'jagd', n: 4, ziel: 'Vertreibe Schatten', sagt: [['NURI', 'Endlich ein Mensch! Ich bin Nuri. Mein Späti ist das letzte Licht im Kiez.'], ['NURI', 'Diese Schatten haben Angst vor Licht. Schlägst du sie, bleibt ein Funken Licht übrig.'], ['NURI', 'Fang klein an. Lauf in die Straßen rundherum und vertreib vier von ihnen.']] },
  { art: 'tor', tor: 0, ziel: 'Schließ das Wurzeltor im Ottopark', sagt: [['NURI', 'Nicht schlecht! Merkst du es? Jeder Kampf macht dich stärker.'], ['NURI', 'Solange die Tore offen sind, kommen immer neue. Eins steht im Ottopark, im Westen.'], ['NURI', 'Lauf in den leuchtenden Kreis davor, dann geht es auf. Komm vorher auf Level 3, sonst wird es hart.']] },
  { art: 'geh', ziel: 'Geh zurück zu Nuri', sagt: [['WURZEL', 'Du … machst … nur … eine Tür zu. Er hat noch viele.'], ['', 'Zum ersten Mal seit Tagen geht über Moabit die Sonne auf. Die Leute kommen wieder auf die Straße. Bleib bei ihnen stehen, manche haben etwas gesehen.'], ['', 'Und du fühlst dich ganz leicht: Halte Sprung gedrückt, jetzt kannst du fliegen!']] },
  { art: 'tor', tor: 1, ziel: 'Schließ das Aschetor im Kleinen Tiergarten', sagt: [['NURI', '„Er“? Dann schickt sie jemand. Meine Oma hat davon erzählt: vom Türsteher.'], ['NURI', 'Er entscheidet, wer durch die Nacht kommt. Wir brauchen mehr Licht, um ihn zu finden.'], ['NURI', 'Hinter der alten Brauerei, im Osten vom Kleinen Tiergarten, brennt die Luft. Schließ das Tor dort.'], ['NURI', 'Auf dem Weg, an der Parkbank, summt noch ein Tor. Das ist anders: Dahinter liegt eine eigene Welt.']] },
  { art: 'tor', tor: 2, ziel: 'Schließ das Sturmtor am Bundesratufer', sagt: [['NURI', 'Zwei zu! Drüben in der Turmstraße geht schon wieder eine Laterne an.'], ['NURI', 'Aber an der Spree zieht ein Sturm auf. Das ist kein Wetter.']] },
  { art: 'licht', n: 110, ziel: 'Sammelt zusammen Licht', sagt: [['NURI', 'Hinter der Arminiusmarkthalle ist ein viertes Tor aufgegangen, das größte. Es lässt niemanden hinein.'], ['NURI', 'Wir brauchen das Licht von allen. Was deine Freunde sammeln, zählt mit, auch wenn sie gerade nicht da sind.']] },
  { art: 'tor', tor: 3, ziel: 'Schließ das Nachttor hinter der Markthalle', sagt: [['NURI', 'Es ist hell genug! Das Nachttor ist offen.'], ['TÜRSTEHER', 'Heute nicht. Steht nicht auf der Liste.'], ['NURI', 'Geh da rein und sag ihm, wem Moabit gehört.']] },
  { art: 'geh', ziel: 'Kapitel 1 geschafft! Geh zu Nuri', sagt: [['TÜRSTEHER', 'Gut … ihr seid drauf. Aber ich war nur die Tür.'], ['TÜRSTEHER', 'Was dahinter wohnt, hat euch jetzt gesehen.'], ['NURI', 'Die Laternen an der Turmstraße brennen wieder! Komm zu mir, es gibt Neuigkeiten.']] },
  // Kapitel 2: Der Kiez rund um die Birkenstraße geht auf. Der Kiez-Boss folgt, sobald er mit dem Besitzer besprochen ist.
  { art: 'kiez', kiez: 1, ziel: 'Fahr mit der U-Bahn zur Birkenstraße', sagt: [['NURI', 'Hörst du das? Die U-Bahn fährt wieder! Und der Nebel im Norden ist weg.'], ['NURI', 'Dahinter liegt der Kiez rund um die Birkenstraße. Dort brennt noch keine einzige Laterne.'], ['NURI', 'Stell dich an den Eingang vom U-Bahnhof Turmstraße. Oder nimm den Scooter, der Weg ist jetzt frei.']] },
  { art: 'jagd', n: 6, kiez: 1, ziel: 'Vertreibe Schatten an der Birkenstraße', sagt: [['', 'Kapitel 2. Birkenstraße. Hier traut sich noch niemand auf die Straße.'], ['NURI', 'Ich hab dir ein Licht an den Bahnhof gestellt. Dort heilst du, genau wie bei mir.'], ['NURI', 'Vorsicht, die Schatten hier sind stärker als bei uns.']] },
  { art: 'tor', tor: 4, ziel: 'Schließ das Frosttor im Unionpark', sagt: [['NURI', 'Im Unionpark liegt Reif auf der Wiese. Mitten in der Nacht, einfach so. Da steht ein Tor.']] },
  { art: 'tor', tor: 5, ziel: 'Schließ das Echotor im Stadtgarten', sagt: [['REIF', 'Du … bist … laut. Er mag keine lauten Gäste.'], ['NURI', 'Schon wieder „Er“. Im Stadtgarten, oben am alten Güterbahnhof, hört man Schritte. Aber da geht niemand.']] },
  { art: 'ende', ziel: 'Kapitel 2 geschafft. Halte beide Kieze hell', sagt: [['ECHO', 'Halt … halt … halt. Er kommt … kommt … kommt.'], ['NURI', 'Beide Kieze leuchten wieder! Aber irgendwas Großes läuft jetzt durch die Straßen hier.'], ['', 'Ende von Kapitel 2. Der Boss vom Kiez kommt mit einem der nächsten Updates. Die Tore flackern weiter, du kannst sie immer wieder schließen.']] },
];
// ---- Level: seit 5.69 das des Hauptkämpfers (level.js), auch hier. In den Einträgen steht die gesamte Erfahrung, das Level folgt daraus. ----
export { LEVEL_MAX, XP_MAX, levelOf, rangOf } from './level.js';
// Jedes Level macht von allein etwas stärker (GRUND, ab Level 41 nur noch halb so viel), dazu kommt je Level ein Punkt.
export const GRUND = { hp: .05, dmg: .04 }, stufe = lv => weich(lv - 1, 40, .5);
export const KOENNEN = { kraft: ['Kraft', 'Schläge machen mehr Schaden', .03], leben: ['Leben', 'Mehr Lebenspunkte', .04], tempo: ['Tempo', 'Schneller laufen', .01], ausdauer: ['Ausdauer', 'Deine Puste kommt schneller zurück', .03], energie: ['Mana', 'Spezial und Ki laden schneller', .04] };
export const PUNKT_MAX = WERT_MAX, punkt = v => weich(v, 15, 1 / 3); // bis 15 Punkte zählt jeder voll, wie schon immer

// ---- Der eigene Eintrag im gemeinsamen Buch der Welt. Alles Gespeicherte und Fremde läuft hier durch. ----
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), name = n => String(n ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 10).toUpperCase();
export function cleanWelt(o) {
  const xp = int(o?.xp, XP_MAX), zu = {}; let frei = levelOf(xp).lv; for (const t of TORE) { const q = o?.zu?.[t.id]; if (q && int(q.at, 4e9)) zu[t.id] = { at: int(q.at, 4e9), von: name(q.von) || 'GAST' }; }
  const pkt = {}; for (const k in KOENNEN) { pkt[k] = Math.min(frei, int(o?.pkt?.[k], PUNKT_MAX)); frei -= pkt[k]; }
  const nr = {}; for (const t of TORE) if (int(o?.nr?.[t.id], 4e9)) nr[t.id] = int(o.nr[t.id], 4e9); // wann ich das Tor zuletzt geschlossen habe: danach richtet sich, wessen Kiez-Fahne dort hängt
  return { nr, fahne: cleanFahne(o?.fahne), xp, licht: int(o?.licht, 1e5), stufe: int(o?.stufe, STUFEN.length - 1), zu, pkt, siege: int(o?.siege, 1e5) };
}
// Eine Welt für alle: Geschichte = so weit wie der Weiteste, Licht = von allen zusammen, Tore = wer zuerst da war.
// Niemand kann so den Beitrag eines anderen löschen, und die Reihenfolge der Meldungen ist egal.
export function zusammen(ich, andere) {
  const w = { stufe: ich.stufe, licht: ich.licht, zu: { ...ich.zu } }; for (const o of andere) { w.stufe = Math.max(w.stufe, o.stufe); w.licht += o.licht; for (const [k, v] of Object.entries(o.zu)) if (!w.zu[k] || v.at < w.zu[k].at) w.zu[k] = v; } return w;
}
export const freiePunkte = w => levelOf(w.xp).lv - Object.values(w.pkt).reduce((a, b) => a + b, 0);
