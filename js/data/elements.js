// Elemente bestimmen Farbe und Szene des Spezialangriffs. moves = Namen der drei Stufen.
// Grundschaden ist überall gleich. Dazu kommt, was gegen was wirkt: jedes Element ist stark gegen zwei und schwach gegen zwei.
export const ELEMENTS = {
  fire:  { icon: '🔥', name: 'Feuer',      moves: ['Funkenschlag', 'Ringbahn-Faust', 'Meteor über Moabit'],  color: '#ff6a1f', light: '#ffd23f', word: 'BOOOM!' },
  water: { icon: '💧', name: 'Wasser',     moves: ['Wasserstoß', 'Spreeflut', 'Jahrhundertflut'],       color: '#1f8fff', light: '#a8ecff', word: 'PLATSCH!' },
  earth: { icon: '⛰️', name: 'Erde',       moves: ['Steinschlag', 'Pflasterbeben', 'Bergsturz'],   color: '#b0713a', light: '#ffd08a', word: 'KRACH!' },
  air:   { icon: '🌪️', name: 'Luft',       moves: ['Windstoß', 'Hinterhof-Sturm', 'Orkan'], color: '#7fd8c8', light: '#f2fffb', word: 'WUUUSCH!' },
  bolt:  { icon: '⚡', name: 'Blitz',      moves: ['Kurzschluss', 'Starkstrom', 'Donnerwetter'],      color: '#ffe21f', light: '#ffffff', word: 'BZZZT!' },
  ghost: { icon: '👻', name: 'Geist',      moves: ['Spuk', 'Kiezgeist', 'Geisterstunde'],       color: '#5ff0a0', light: '#e6fff0', word: 'BUHUUU!' },
  dark:  { icon: '🌑', name: 'Dunkelheit', moves: ['Schattenhieb', 'Mitternacht', 'Schwarzes Loch'],     color: '#8a3ff0', light: '#e0a8ff', word: 'ZAPP!' },
};
export const BEATS = { water: ['fire', 'earth'], fire: ['dark', 'ghost'], earth: ['bolt', 'fire'], air: ['ghost', 'earth'], bolt: ['water', 'air'], dark: ['bolt', 'air'], ghost: ['water', 'dark'] };
export const EFFECT = { strong: 1.2, weak: .84 };
// Wirkung von Element a auf Element d: 1 = stark, -1 = schwach, 0 = normal
export const effect = (a, d) => BEATS[a].includes(d) ? 1 : BEATS[d].includes(a) ? -1 : 0;
export const effectMult = (a, d) => [EFFECT.weak, 1, EFFECT.strong][effect(a, d) + 1];
export const weakTo = id => Object.keys(BEATS).filter(k => BEATS[k].includes(id));
// Teamangriff: zwei Elemente mischen sich, jedes Paar hat einen eigenen Namen. Gleiche Elemente verdoppeln sich.
const MIX = {
  fire: { water: 'Dampfkessel', earth: 'Lavastrom', air: 'Feuersturm', bolt: 'Plasma', ghost: 'Irrlicht', dark: 'Schwarzes Feuer' }, water: { earth: 'Schlammlawine', air: 'Wirbelflut', bolt: 'Gewitterflut', ghost: 'Nebelgeister', dark: 'Tiefsee' },
  earth: { air: 'Sandsturm', bolt: 'Magnetfeld', ghost: 'Steinwächter', dark: 'Erdschlund' }, air: { bolt: 'Gewitter', ghost: 'Heulsturm', dark: 'Finsterer Orkan' }, bolt: { ghost: 'Polterblitz', dark: 'Schwarzer Blitz' }, ghost: { dark: 'Schattenreich' },
};
export const mixName = (a, b) => a === b ? 'Doppel-' + ELEMENTS[a].name : MIX[a]?.[b] || MIX[b][a];
