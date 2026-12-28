// Kämpfertyp = Element (hat eine Aufgabe) mal Kampfstil. Hier stehen Werte und Texte, gerechnet wird in fight.js.
// Aufgaben und Stile gelten immer und für jeden, auch online: Sie sind gleich viel wert (Computer gegen Computer gemessen) und nichts davon muss man freischalten.
// Element-Treffer = alles, was das Element trägt: Spezial, Ki-Bombe, Nebenfähigkeiten und jeder Schlag mit Aura.
export const AUFGABE = {
  fire:  ['Brennt nach', 'Element-Treffer brennen 2 Sekunden nach.'],
  water: ['Lenkt um', 'Dein Block hält länger und lenkt starke Angriffe um.'],
  bolt:  ['Ist schnell', 'Du läufst schneller und schlägst schneller zu.'],
  earth: ['Schützt', 'Du steckst bei jedem Treffer weniger ein.'],
  dark:  ['Klaut Energie', 'Element-Treffer klauen dem Gegner Energie.'],
};
// fire: alle every Schritte dmg Schaden, time Schritte lang, besiegt nie. water: guard = so viel kostet Blocken noch, lag = so viel länger steht ein starker Angreifer offen.
// bolt: speed = Tempo, step = jeder wievielte Schritt im Schlag zählt doppelt. earth: hurt = so viel Schaden kommt noch an. dark: so viel Energie wandert je Treffer
export const ROLLE = { fire: { time: 120, every: 30, dmg: 10 }, water: { guard: .55, lag: 12 }, bolt: { speed: 1.03, step: 20 }, earth: { hurt: .93 }, dark: { take: 20 } };

export const STILE = {
  nah:     { name: 'Nah',     info: 'Fäuste, Kicks, Griffe härter.' },
  schwert: { name: 'Schwert', info: 'Mehr Reichweite, Waffen halten länger.' },
  magie:   { name: 'Magier',  info: 'Spezial und Ki härter.' },
  fern:    { name: 'Fern',    info: 'Ki und Pfeile schneller und härter.' },
};
export const STIL = { nah: 1.05, reach: .07, uses: 1.5, magie: 1.08, fern: 1.15, speed: 1.12, ki: 9 };
// Ohne eigene Wahl passt der Stil zur Waffe
export const stilOf = (stil, weapon) => Object.hasOwn(STILE, String(stil)) ? stil : weapon === 'bogen' ? 'fern' : ['schwert', 'stab', 'hammer'].includes(weapon) ? 'schwert' : 'nah';
// Die zwanzig Kämpfertypen
const TYP = {
  fire: ['Glutfaust', 'Flammenklinge', 'Feuermagier', 'Funkenschütze'], water: ['Wellenbrecher', 'Flutklinge', 'Gezeitenmagier', 'Regenschütze'], bolt: ['Donnerfaust', 'Blitzklinge', 'Gewittermagier', 'Blitzschütze'],
  earth: ['Steinfaust', 'Felsenklinge', 'Erdmagier', 'Steinschütze'], dark: ['Schattenfaust', 'Nachtklinge', 'Schattenmagier', 'Nachtschütze'],
};
export const typName = (el, stil) => TYP[el][Object.keys(STILE).indexOf(stil)];

// Verwandlung: Die Leiste füllt sich im Kampf. Ist sie voll, kommt die stärkere Form von selbst, ohne Knopf: volle Aura, schneller, und ein leichter Treffer stoppt den eigenen Schlag nicht.
// hit = je eigenem Treffer, hurt = je eingestecktem, sharp = perfekt ausgewichen oder geblockt, can = Dose. time = Schritte, meister = länger mit der Technik „Meisterform“
export const FORM = { full: 100, hit: 3, hurt: 2, sharp: 14, can: 30, time: 360, speed: 1.08, meister: 120 };

// Schwur: freiwillig mit einem Nachteil kämpfen, dafür mehr Beute (Taler und Erfahrung). Nur gegen den Computer. ban = gesperrte Tasten (Namen aus IN), hp = Leben
export const SCHWUR = {
  '':     { name: 'Kein Schwur', info: 'Du kämpfst ganz normal.', beute: 1 },
  faust:  { name: 'Ohne Spezial', info: 'Kein Spezialangriff, keine Nebenfähigkeit, kein Ki. Dafür 40 % mehr Beute.', beute: 1.4, ban: ['SPECIAL', 'RUSH', 'FAR', 'QUAKE', 'KI'] },
  offen:  { name: 'Ohne Block', info: 'Kein Block und kein Griff, nur Ausweichen. Dafür 50 % mehr Beute.', beute: 1.5, ban: ['BLOCK'] },
  leben:  { name: 'Halbes Leben', info: 'Du startest mit halb so viel Leben. Dafür 80 % mehr Beute.', beute: 1.8, hp: .5 },
};
export const cleanSchwur = v => Object.hasOwn(SCHWUR, String(v)) ? v : '';
