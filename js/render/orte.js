// Daten der Natur-Arenen: Farben, Licht, Boden und Krater. Gebaut werden sie in natur.js. Neue Arena = Eintrag hier, Bauplan dort, Bild in assets/arenen.
// cold = kühles Umgebungslicht statt Abendrot, shine = Spiegelung der Umgebung auf dem Boden, light wie LIGHT in arena.js, wet/spots/motes wie in decor.js, crater wie LOOK in crater.js, dust = Staubfarbe beim Einschlag
export const ORTE = {
  vulkan: {
    name: 'Vulkan', sky: [[0, '#0b0507'], [.35, '#1f0a0c'], [.6, '#4a130e'], [.76, '#96300f'], [.86, '#e0661a'], [1, '#ffa53a']], fog: ['#4a1a12', 16, 88],
    light: ['#ffd2a6', 3.4, '#a86a62', '#6a2a16', 1.05, '#ff5a1c', 4.2], grime: '#b8aeb0', rough: 178, shine: .3, wet: [], spots: [[0, 0, '#ffd8b0'], [-8, 5, '#ff7a30'], [8, -5, '#ff7a30']],
    motes: [130, '#ff8a2a', .06, .95, .55, .35], dust: '#8a7672', crater: { rings: ['#4a4246', '#332c30', '#5a2415', '#a8380f', '#ff8a24'], top: '#40383c', side: '#5e4a48' },
  },
  sturm: {
    name: 'Sturmklippe', sky: [[0, '#05080c'], [.4, '#101a22'], [.62, '#22323a'], [.78, '#3c5054'], [.88, '#5e7470'], [1, '#77897e']], fog: ['#2a3a40', 14, 82],
    light: ['#d4e6f4', 3.2, '#7c98a8', '#33413f', 1.0, '#8fd0ff', 3.4], grime: '#9aa4a8', rough: 150, shine: .9, cold: true, wet: [[-3.1, 1.7, 1.9, 1], [2.9, -2, 2, .9], [5.8, 2.6, 1.6, 1], [-6.3, -3, 1.7, 1.1], [.5, 4.5, 2.2, .8], [-1.1, -5, 1.8, .8], [7.4, -4.4, 1.3, .8], [-7.6, 3.8, 1.2, .8]], spots: [[0, 0, '#d8e8f4'], [8, -5, '#ffe0a0']],
    motes: [60, '#bcd6e4', .05, .4, -.4, 4.5], dust: '#93a0a4', crater: { rings: ['#7c868a', '#5a6468', '#444c50', '#2f373c', '#1d2529'], top: '#6d777b', side: '#8a9294' },
  },
  dschungel: {
    name: 'Dschungel', sky: [[0, '#041012'], [.4, '#0a2420'], [.62, '#17443a'], [.78, '#3c6a48'], [.9, '#8a8a4a'], [1, '#c8a050']], fog: ['#17382f', 11, 54],
    light: ['#ffe2b0', 3.3, '#7fae94', '#3c3a22', 1.05, '#5affc0', 1.8], grime: '#b4b4a4', rough: 190, cold: true, wet: [[-7.6, 4.8, 1.3, .7], [7.4, -5, 1.4, .7]], spots: [[0, 0, '#ffe9c0'], [-7, -5, '#ffb060'], [7, 5, '#ffb060']],
    motes: [90, '#c8ff8a', .07, .9, .04, .16], dust: '#a08c68', crater: { rings: ['#8c8468', '#6a5c44', '#54402c', '#3a2c20', '#241c16'], top: '#7c7a60', side: '#8a7c60' },
  },
  dojo: {
    name: 'Meisterlager', sky: [[0, '#070a1c'], [.4, '#101a3c'], [.62, '#243560'], [.78, '#4a5a8a'], [.9, '#8a86a8'], [1, '#c8a8a8']], fog: ['#38446a', 15, 74],
    light: ['#ffe4c0', 3.3, '#90a4dc', '#4a4238', 1.05, '#a8c4ff', 3.4], grime: '#c0bab4', rough: 196, cold: true, wet: [], spots: [[0, 0, '#fff0d4'], [-7, -6, '#ffb868'], [7, -6, '#ffb868']],
    motes: [46, '#dfe8ff', .05, .45, -.03, .2], dust: '#cfc0a0', crater: { rings: ['#cdbf98', '#a08e68', '#74624a', '#4e4236', '#302a26'], top: '#bdae80', side: '#8a784e' },
  },
  loewen: {
    name: 'Löwenhöhle', sky: [[0, '#140c08'], [1, '#2a1a10']], fog: ['#2c1c12', 14, 58],
    light: ['#ffe6bc', 3.5, '#b89474', '#5a3c22', 1.05, '#ffa04a', 3.2], grime: '#bcb0a0', rough: 205, wet: [], spots: [[0, 0, '#fff0cc'], [-8, -5, '#ff9a48'], [8, 5, '#ff9a48']],
    motes: [110, '#ffe0a0', .045, .6, -.04, .08], dust: '#d0ac78', crater: { rings: ['#c49a64', '#94703f', '#6c5030', '#4c3824', '#30241a'], top: '#b48c58', side: '#8a6a44' },
  },
};
// Ein Feld aller Orte als { id: wert }
export const feld = k => Object.fromEntries(Object.entries(ORTE).map(([id, o]) => [id, o[k]]));
