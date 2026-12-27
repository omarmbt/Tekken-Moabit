// Elemente bestimmen Farbe und Szene des Spezialangriffs. Alle machen gleich viel Schaden, damit es fair bleibt.
export const ELEMENTS = {
  fire:  { name: 'Feuer',      move: 'Ringbahn-Faust',  color: '#ff6a1f', light: '#ffd23f', word: 'BOOOM!' },
  water: { name: 'Wasser',     move: 'Spreeflut',       color: '#1f8fff', light: '#a8ecff', word: 'PLATSCH!' },
  earth: { name: 'Erde',       move: 'Pflasterbeben',   color: '#b0713a', light: '#ffd08a', word: 'KRACH!' },
  air:   { name: 'Luft',       move: 'Hinterhof-Sturm', color: '#7fd8c8', light: '#f2fffb', word: 'WUUUSCH!' },
  bolt:  { name: 'Blitz',      move: 'Starkstrom',      color: '#ffe21f', light: '#ffffff', word: 'BZZZT!' },
  ghost: { name: 'Geist',      move: 'Kiezgeist',       color: '#5ff0a0', light: '#e6fff0', word: 'BUHUUU!' },
  dark:  { name: 'Dunkelheit', move: 'Mitternacht',     color: '#8a3ff0', light: '#e0a8ff', word: 'ZAPP!' },
};
