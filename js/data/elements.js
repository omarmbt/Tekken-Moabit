// Elemente bestimmen Farbe und Szene des Spezialangriffs. moves = Namen der drei Stufen.
// Alle Elemente machen auf derselben Stufe gleich viel Schaden, damit es fair bleibt.
export const ELEMENTS = {
  fire:  { name: 'Feuer',      moves: ['Funkenschlag', 'Ringbahn-Faust', 'Meteor über Moabit'],  color: '#ff6a1f', light: '#ffd23f', word: 'BOOOM!' },
  water: { name: 'Wasser',     moves: ['Wasserstoß', 'Spreeflut', 'Jahrhundertflut'],       color: '#1f8fff', light: '#a8ecff', word: 'PLATSCH!' },
  earth: { name: 'Erde',       moves: ['Steinschlag', 'Pflasterbeben', 'Bergsturz'],   color: '#b0713a', light: '#ffd08a', word: 'KRACH!' },
  air:   { name: 'Luft',       moves: ['Windstoß', 'Hinterhof-Sturm', 'Orkan'], color: '#7fd8c8', light: '#f2fffb', word: 'WUUUSCH!' },
  bolt:  { name: 'Blitz',      moves: ['Kurzschluss', 'Starkstrom', 'Donnerwetter'],      color: '#ffe21f', light: '#ffffff', word: 'BZZZT!' },
  ghost: { name: 'Geist',      moves: ['Spuk', 'Kiezgeist', 'Geisterstunde'],       color: '#5ff0a0', light: '#e6fff0', word: 'BUHUUU!' },
  dark:  { name: 'Dunkelheit', moves: ['Schattenhieb', 'Mitternacht', 'Schwarzes Loch'],     color: '#8a3ff0', light: '#e0a8ff', word: 'ZAPP!' },
};
