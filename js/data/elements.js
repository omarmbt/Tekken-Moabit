// Elemente bestimmen Farbe und Szene des Spezialangriffs. moves = Namen der drei Stufen.
// Grundschaden ist überall gleich. Dazu kommt, was gegen was wirkt: jedes Element ist stark gegen zwei und schwach gegen zwei.
// Farbe jedes Freundes je Platz: Name, Ring am Boden und Punkt auf der Karte. Ich selbst bin gelb, Gegner sind rot
export const FREUND = ['#ff8ae0', '#4fd1ff', '#a8ff5a', '#c9a2ff'];
export const ELEMENTS = {
  fire:  { icon: '🔥', name: 'Feuer',      moves: ['Funkenschlag', 'Ringbahn-Faust', 'Meteor über Moabit'],  color: '#ff6a1f', light: '#ffd23f', word: 'BOOOM!' },
  water: { icon: '💧', name: 'Wasser',     moves: ['Wasserstoß', 'Spreeflut', 'Jahrhundertflut'],       color: '#1f8fff', light: '#a8ecff', word: 'PLATSCH!' },
  earth: { icon: '⛰️', name: 'Erde',       moves: ['Steinschlag', 'Pflasterbeben', 'Bergsturz'],   color: '#b0713a', light: '#ffd08a', word: 'KRACH!' },
  bolt:  { icon: '⚡', name: 'Blitz',      moves: ['Kurzschluss', 'Starkstrom', 'Donnerwetter'],      color: '#ffe21f', light: '#ffffff', word: 'BZZZT!' },
  dark:  { icon: '🌑', name: 'Dunkelheit', moves: ['Schattenhieb', 'Mitternacht', 'Schwarzes Loch'],     color: '#8a3ff0', light: '#e0a8ff', word: 'ZAPP!' },
};
// Luft und Geist gibt es seit 5.43 nicht mehr (Wunsch des Besitzers). Alte Spielstände, Freunde mit alter Version und alte Einträge ziehen über elOf um.
const FRUEHER = { air: 'bolt', ghost: 'dark' };
export const elOf = (id, sonst = 'fire') => Object.hasOwn(ELEMENTS, String(id)) ? id : Object.hasOwn(FRUEHER, String(id)) ? FRUEHER[id] : sonst;
// Ein Kreis, den man sich merken kann: Wasser löscht Feuer, Feuer vertreibt Dunkelheit, Dunkelheit verschluckt Blitz, Blitz fährt ins Wasser. Erde leitet Blitze ab und begräbt die Dunkelheit, Wasser spült sie weg, Feuer schmilzt sie.
export const BEATS = { water: ['fire', 'earth'], fire: ['dark', 'earth'], earth: ['bolt', 'dark'], bolt: ['water', 'fire'], dark: ['water', 'bolt'] };
export const EFFECT = { strong: 1.15, weak: .87 };
// Wirkung von Element a auf Element d: 1 = stark, -1 = schwach, 0 = normal
export const effect = (a, d) => BEATS[a].includes(d) ? 1 : BEATS[d].includes(a) ? -1 : 0;
export const effectMult = (a, d) => [EFFECT.weak, 1, EFFECT.strong][effect(a, d) + 1];
export const weakTo = id => Object.keys(BEATS).filter(k => BEATS[k].includes(id));
// Teamangriff: zwei Elemente mischen sich, jedes Paar hat einen eigenen Namen. Gleiche Elemente verdoppeln sich.
const MIX = {
  fire: { water: 'Dampfkessel', earth: 'Lavastrom', bolt: 'Plasma', dark: 'Schwarzes Feuer' }, water: { earth: 'Schlammlawine', bolt: 'Gewitterflut', dark: 'Tiefsee' },
  earth: { bolt: 'Magnetfeld', dark: 'Erdschlund' }, bolt: { dark: 'Schwarzer Blitz' },
};
export const mixName = (a, b) => a === b ? 'Doppel-' + ELEMENTS[a].name : MIX[a]?.[b] || MIX[b][a];
