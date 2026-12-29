// Alle Musikstücke als reine Noten, eigene Kompositionen. Gespielt werden sie von der Band in ui/music.js.
// Ein Lied besteht aus Teilen, die nie zweimal gleich klingen: Muster, Trommelwirbel und Melodie wählt die Band jedes Mal neu.
// grund = Grundton in Halbtönen über dem tiefen D. Akkorde und Melodien stehen in Tonleiterstufen (0 = Grundton), 'V' = spannender Dur-Akkord auf der fünften Stufe. Ein Takt hat 16 Schritte.
export const LEITER = { moll: [0, 2, 3, 5, 7, 8, 10], dorisch: [0, 2, 3, 5, 7, 9, 10] };
// Rhythmusgitarre: [Schritt, Länge, 1 = abgedämpft]. Mehrere Fassungen je Muster, alle zwei Takte wird gewechselt.
export const GITARRE = {
  lang: [[[0, 16]], [[0, 12], [12, 4]]],
  halb: [[[0, 8], [8, 8]], [[0, 6], [6, 10]], [[0, 10], [10, 6]]],
  treib: [[[0, 4], [4, 2, 1], [6, 4], [10, 2, 1], [12, 4]], [[0, 6], [6, 2, 1], [8, 2, 1], [10, 6]], [[0, 2, 1], [2, 2, 1], [4, 4], [8, 2, 1], [10, 2, 1], [12, 4]]],
  stoss: [[[0, 3], [3, 3], [6, 2, 1], [8, 2, 1], [10, 6]], [[0, 3], [3, 5], [8, 3], [11, 5]], [[0, 3], [6, 2, 1], [8, 2, 1], [11, 5]]],
  dampf: [[[0, 2, 1], [3, 1, 1], [4, 2, 1], [6, 2, 1], [8, 2, 1], [11, 1, 1], [12, 4]], [[0, 2, 1], [2, 2, 1], [6, 2, 1], [8, 2, 1], [10, 2, 1], [14, 2, 1]], [[0, 4], [6, 2, 1], [8, 2, 1], [11, 1, 1], [12, 2, 1]]],
  voll: [[[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 4], [4, 2], [6, 4], [10, 2], [12, 4]], [[0, 6], [6, 2], [8, 6], [14, 2]]],
  funk: [[[2, 1, 1], [4, 2], [10, 1, 1], [11, 1, 1], [12, 2]], [[0, 1, 1], [3, 1, 1], [4, 2], [12, 2], [15, 1, 1]], [[4, 2], [7, 1, 1], [12, 2]]],
};
// Bass: [Schritt, Länge, Ton] mit Ton g = Grundton, q = Quinte, o = Oktave, l = Leitton zum nächsten Akkord
export const BASS = {
  grund: [[[0, 16, 'g']], [[0, 12, 'g'], [12, 4, 'q']]],
  ruhig: [[[0, 6, 'g'], [6, 2, 'g'], [8, 6, 'q'], [14, 2, 'l']], [[0, 8, 'g'], [8, 4, 'o'], [12, 4, 'l']]],
  acht: [[[0, 2, 'g'], [2, 2, 'g'], [4, 2, 'g'], [6, 2, 'o'], [8, 2, 'g'], [10, 2, 'g'], [12, 2, 'q'], [14, 2, 'l']], [[0, 2, 'g'], [2, 2, 'g'], [4, 2, 'o'], [6, 2, 'g'], [8, 2, 'g'], [10, 2, 'q'], [12, 2, 'g'], [14, 2, 'l']]],
  stoss: [[[0, 3, 'g'], [3, 3, 'g'], [6, 4, 'g'], [10, 4, 'q'], [14, 2, 'l']], [[0, 3, 'g'], [3, 5, 'g'], [8, 3, 'o'], [11, 5, 'g']]],
  funk: [[[0, 2, 'g'], [3, 1, 'g'], [6, 2, 'o'], [8, 2, 'g'], [11, 2, 'q'], [14, 2, 'l']], [[0, 3, 'g'], [6, 1, 'g'], [7, 1, 'o'], [10, 2, 'q'], [14, 2, 'l']]],
};
// Schlagzeug: x = Schlag, o = leise. k Bassdrum, s Snare, h Becken zu, r Becken offen und weich, t Toms (1 bis 3), b große Trommel, c Klick am Rand
export const SCHLAGZEUG = {
  still: [{}],
  puls: [{ k: 'x...............' }, { k: 'x.........o.....' }],
  leise: [{ k: 'x.........x.....', c: '....x.......x...', h: 'x...o...x...o...' }, { k: 'x......o..x.....', c: '....x.......x...', h: 'x...o.o.x...o...' }],
  mitte: [{ k: 'x.....x...x.....', s: '....x.......x...', h: 'x.o.x.o.x.o.x.o.' }, { k: 'x.....o.x.x.....', s: '....x.......x..o', h: 'x.o.x.o.x.o.x.o.' }, { k: 'x..x......x.....', s: '....x..o....x...', h: 'x.o.x.o.x.o.x.o.' }],
  treib: [{ k: 'x..x..x.x.x.....', s: '....x.......x...', r: 'x...x...x...x...' }, { k: 'x.....x.x.x...x.', s: '....x.......x..o', r: 'x...x...x...x...' }, { k: 'x..x..o.x..x..x.', s: '....x.......x...', r: 'x...x...x...x...' }],
  halb: [{ k: 'x.....x...o.....', s: '........x.......', r: 'x...o...x...o...' }, { k: 'x..x......x...o.', s: '........x......o', r: 'x...o...x...o...' }],
  voll: [{ k: 'x.x...x.x.x...x.', s: '....x.......x...', r: 'x...x...x...x...' }, { k: 'x.xo..x.x.xo..x.', s: '....x.......x.o.', r: 'x...x...x...x...' }],
  trommel: [{ b: 'x.....x.....x...', t: '...3..3.2..3..21' }, { b: 'x.......x.......', t: '3..3..2.3..3.2.1' }, { b: 'x.....x.....x...', t: '..33..3..23..3.2' }],
  schwer: [{ k: 'x.........x.....', b: 'x.....x.........', s: '........x.......', r: 'x.......x.......' }, { k: 'x.....x.........', b: 'x...........x...', s: '........x.......', r: 'x.......x.......' }],
  funk: [{ k: 'x.....x..x......', s: '....x..o.o..x...', h: 'x.x.x.x.x.x.x.x.' }, { k: 'x..x...o..x.....', s: '....x.......x..o', h: 'x.x.xox.x.x.xox.' }],
};
export const WIRBEL = [{ s: '........x.x.xxxx' }, { t: '........33.22.11' }, { t: '......3.3.2.2.11', s: '....x...........' }, { s: '....x.......x.xx', t: '..........3.....' }, { b: 'x.......x...x...', t: '....3.3...2...1.' }];
// Teil: a = Akkorde (einer je Takt), g Gitarre, b Bass, d Schlagzeug, f = Fläche (geige/chor), z = Zupfmuster (klar/klavier), l = Melodie-Instrumente zur Auswahl, m = Motive, w = wie oft eine Melodie dabei ist (0 bis 1), h = Helligkeit der Gitarren
// Motiv: zwei Takte Melodie, [Schritt, Länge, Stufe]. ablauf: Reihenfolge der Teile. heiss = wenn es eng wird, auftakt = vor dem Kampf.
export const LIEDER = {
  abendlicht: { art: 'menu', bpm: 92, grund: 0, leiter: 'moll', v: 1,
    motive: { a: [[0, 4, 4], [4, 2, 3], [6, 6, 2], [16, 4, 4], [20, 2, 5], [22, 8, 4]], b: [[0, 6, 7], [6, 2, 6], [8, 6, 4], [16, 4, 5], [20, 4, 4], [24, 6, 2]], c: [[4, 2, 0], [6, 2, 2], [8, 6, 4], [20, 2, 2], [22, 2, 3], [24, 6, 4]] },
    teile: { A: { a: [0, 5, 2, 6], z: 'klar', f: 'geige', d: 'still', b: 'grund' }, B: { a: [0, 5, 2, 6, 0, 5, 3, 4], z: 'klar', b: 'ruhig', d: 'leise', l: ['klavier'], m: 'ac', w: .8 }, C: { a: [5, 6, 0, 2, 5, 6, 3, 'V'], z: 'klar', g: 'lang', b: 'ruhig', d: 'mitte', f: 'geige', l: ['geige', 'klavier'], m: 'ba', w: 1, h: .4 }, D: { a: [3, 0, 5, 4], z: 'klavier', f: 'geige', b: 'grund', d: 'puls' } }, ablauf: 'ABCDBC' },
  spree: { art: 'menu', bpm: 84, grund: 3, leiter: 'dorisch', v: 1,
    motive: { a: [[0, 6, 2], [6, 2, 3], [8, 6, 4], [18, 2, 6], [20, 2, 5], [22, 8, 4]], b: [[0, 4, 7], [4, 4, 6], [8, 8, 4], [20, 4, 3], [24, 6, 2]] },
    teile: { A: { a: [0, 3, 0, 6], z: 'klavier', f: 'geige', d: 'still' }, B: { a: [0, 3, 0, 6, 2, 3, 0, 6], z: 'klar', b: 'ruhig', d: 'leise', f: 'geige', l: ['klavier', 'geige'], m: 'ab', w: .8 }, C: { a: [2, 6, 3, 0, 2, 6, 3, 3], z: 'klar', b: 'ruhig', d: 'leise', g: 'lang', l: ['geige'], m: 'ba', w: .7, h: .3 } }, ablauf: 'ABCAB' },
  daecher: { art: 'welt', bpm: 116, grund: 2, leiter: 'moll', v: 1,
    motive: { a: [[0, 3, 0], [3, 3, 2], [6, 6, 4], [16, 3, 4], [19, 3, 5], [22, 8, 4]], b: [[0, 6, 7], [6, 2, 6], [8, 4, 4], [12, 4, 5], [16, 6, 6], [22, 8, 4]], c: [[0, 2, 4], [2, 2, 5], [4, 6, 6], [12, 4, 4], [16, 2, 2], [18, 2, 3], [20, 10, 4]] },
    teile: { A: { a: [0, 0, 5, 5], z: 'klar', f: 'geige', d: 'puls', b: 'grund' }, B: { a: [0, 5, 2, 6, 0, 5, 2, 6], z: 'klar', b: 'ruhig', d: 'trommel', l: ['klavier', 'geige'], m: 'ac', w: .55 }, C: { a: [5, 6, 0, 0, 5, 6, 2, 'V'], g: 'halb', z: 'klar', b: 'acht', d: 'mitte', f: 'geige', l: ['git', 'geige'], m: 'bc', w: 1, h: .55 }, D: { a: [3, 3, 0, 0, 5, 5, 6, 6], f: 'geige', d: 'trommel', b: 'grund', l: ['geige'], m: 'c', w: .4 }, E: { a: [0, 6, 5, 6], z: 'klavier', b: 'ruhig', d: 'leise' } }, ablauf: 'ABCEDBC' },
  aufbruch: { art: 'welt', bpm: 126, grund: -2, leiter: 'dorisch', v: 1,
    motive: { a: [[0, 4, 4], [4, 2, 2], [6, 2, 4], [8, 6, 7], [16, 4, 6], [20, 2, 5], [22, 8, 4]], b: [[0, 2, 0], [2, 2, 2], [4, 4, 4], [8, 6, 6], [16, 4, 7], [20, 4, 6], [24, 6, 4]] },
    teile: { A: { a: [0, 0, 3, 3], d: 'trommel', f: 'geige' }, B: { a: [0, 3, 0, 6, 0, 3, 2, 6], g: 'dampf', b: 'ruhig', d: 'mitte', z: 'klar', l: ['klavier'], m: 'ab', w: .5, h: .35 }, C: { a: [2, 6, 0, 3, 2, 6, 3, 3], g: 'halb', b: 'acht', d: 'treib', f: 'geige', l: ['git', 'geige'], m: 'ba', w: 1, h: .5 }, D: { a: [0, 6, 3, 3], z: 'klar', f: 'geige', d: 'leise', b: 'grund' } }, ablauf: 'ABCDBDC' },
  laternen: { art: 'welt', bpm: 104, grund: 5, leiter: 'moll', v: 1,
    motive: { a: [[4, 4, 4], [8, 4, 6], [12, 4, 5], [16, 10, 4]], b: [[0, 6, 2], [6, 2, 3], [8, 8, 4], [20, 2, 6], [22, 2, 5], [24, 6, 4]] },
    teile: { A: { a: [0, 5, 0, 4], z: 'klavier', f: 'chor', d: 'still' }, B: { a: [0, 5, 3, 4, 0, 5, 2, 6], z: 'klar', b: 'ruhig', d: 'halb', l: ['klavier', 'git'], m: 'ab', w: .6 }, C: { a: [5, 2, 6, 0, 5, 2, 3, 'V'], g: 'lang', z: 'klar', b: 'stoss', d: 'halb', f: 'geige', l: ['geige', 'git'], m: 'b', w: 1, h: .45 }, D: { a: [0, 0, 5, 5], d: 'trommel', f: 'chor', b: 'grund' } }, ablauf: 'ABCDBC' },
  tiefe: { art: 'tor', bpm: 98, grund: -1, leiter: 'moll', v: 1,
    motive: { a: [[0, 10, 4], [16, 6, 5], [22, 8, 4]], b: [[4, 4, 0], [8, 8, 2], [20, 4, 3], [24, 6, 2]] },
    teile: { A: { a: [0, 0, 5, 5], f: 'chor', d: 'puls' }, B: { a: [0, 5, 0, 4, 0, 5, 3, 'V'], z: 'klavier', f: 'chor', b: 'grund', d: 'schwer', l: ['geige'], m: 'ab', w: .5 }, C: { a: [0, 5, 3, 'V'], d: 'trommel', b: 'stoss', f: 'geige', g: 'lang', h: .3 } }, ablauf: 'ABCB' },
  hinterhof: { art: 'gym', bpm: 102, grund: 1, leiter: 'dorisch', v: 1,
    motive: { a: [[0, 2, 0], [3, 3, 2], [8, 6, 4], [18, 2, 4], [20, 2, 3], [22, 6, 2]], b: [[0, 4, 4], [6, 2, 6], [8, 6, 4], [18, 2, 3], [20, 8, 0]] },
    teile: { A: { a: [0, 0, 3, 0], b: 'funk', d: 'funk' }, B: { a: [0, 0, 3, 0, 0, 0, 6, 3], g: 'funk', b: 'funk', d: 'funk', l: ['klavier'], m: 'ab', w: .4, h: .45 }, C: { a: [2, 6, 0, 0, 2, 6, 3, 3], z: 'klar', b: 'ruhig', d: 'mitte', f: 'geige', l: ['git'], m: 'b', w: .5 } }, ablauf: 'ABCBABC' },
  ernstfall: { art: 'kampf', bpm: 142, grund: 0, leiter: 'moll', v: 1,
    motive: { a: [[0, 4, 0], [4, 4, 2], [8, 6, 1], [16, 4, 0], [20, 4, 4], [24, 6, 2]], b: [[0, 6, 4], [6, 2, 5], [8, 8, 4], [16, 6, 2], [22, 8, 1]], c: [[0, 8, 7], [8, 4, 6], [12, 4, 5], [16, 14, 4]] },
    teile: { I: { a: [0, 0, 5, 'V'], f: 'geige', d: 'trommel', b: 'grund' }, A: { a: [0, 0, 5, 6, 0, 0, 3, 'V'], g: 'dampf', b: 'acht', d: 'mitte', l: ['geige'], m: 'a', w: .35, h: .5 }, B: { a: [5, 6, 0, 0, 5, 6, 3, 'V'], g: 'halb', b: 'acht', d: 'treib', f: 'geige', l: ['git', 'geige'], m: 'bc', w: .9, h: .65 }, C: { a: [0, 5, 0, 'V'], b: 'stoss', d: 'trommel', f: 'chor' }, D: { a: [3, 0, 5, 'V'], g: 'stoss', b: 'stoss', d: 'halb', h: .6 }, H: { a: [5, 6, 0, 2, 5, 6, 'V', 'V'], g: 'voll', b: 'acht', d: 'voll', f: 'geige', l: ['git'], m: 'cb', w: 1, h: .8 } }, auftakt: 'I', ablauf: 'ABCADB', heiss: 'HDHB' },
  schattenseite: { art: 'kampf', bpm: 128, grund: 2, leiter: 'moll', v: 1,
    motive: { a: [[0, 6, 0], [6, 2, 1], [8, 8, 2], [16, 6, 1], [22, 8, 0]], b: [[0, 3, 4], [3, 3, 5], [6, 8, 4], [16, 3, 2], [19, 3, 3], [22, 8, 4]] },
    teile: { I: { a: [0, 5, 0, 'V'], f: 'chor', d: 'puls', b: 'grund', z: 'klavier' }, A: { a: [0, 5, 0, 'V', 0, 5, 3, 'V'], g: 'stoss', b: 'stoss', d: 'halb', l: ['klavier', 'geige'], m: 'a', w: .5, h: .5 }, B: { a: [5, 6, 0, 4, 5, 6, 'V', 'V'], g: 'halb', b: 'acht', d: 'mitte', f: 'chor', l: ['git', 'geige'], m: 'ba', w: .9, h: .6 }, C: { a: [0, 0, 5, 'V'], b: 'stoss', d: 'trommel', z: 'klavier' }, H: { a: [0, 5, 6, 0, 0, 5, 3, 'V'], g: 'treib', b: 'acht', d: 'treib', f: 'chor', l: ['git'], m: 'b', w: .8, h: .75 } }, auftakt: 'I', ablauf: 'ACABAB', heiss: 'HBH' },
  gegenwind: { art: 'kampf', bpm: 152, grund: -2, leiter: 'moll', v: 1,
    motive: { a: [[0, 3, 4], [3, 3, 4], [6, 2, 3], [8, 6, 2], [16, 3, 3], [19, 3, 3], [22, 2, 2], [24, 6, 0]], b: [[0, 8, 4], [8, 4, 6], [12, 4, 5], [16, 14, 4]] },
    teile: { I: { a: [0, 0, 3, 'V'], d: 'trommel', b: 'grund', f: 'geige' }, A: { a: [0, 6, 5, 6, 0, 6, 3, 'V'], g: 'treib', b: 'acht', d: 'treib', l: ['geige'], m: 'a', w: .4, h: .5 }, B: { a: [5, 5, 6, 6, 0, 0, 2, 'V'], g: 'lang', b: 'acht', d: 'halb', f: 'geige', l: ['geige', 'git'], m: 'b', w: 1, h: .55 }, C: { a: [0, 5, 3, 'V'], z: 'klar', b: 'ruhig', d: 'mitte' }, H: { a: [0, 6, 5, 'V', 0, 6, 5, 'V'], g: 'voll', b: 'acht', d: 'voll', f: 'chor', l: ['git'], m: 'ab', w: .85, h: .8 } }, auftakt: 'I', ablauf: 'ABACAB', heiss: 'HAHB' },
  gigant: { art: 'riese', bpm: 108, grund: -1, leiter: 'moll', v: 1,
    motive: { a: [[0, 8, 0], [8, 8, 2], [16, 6, 1], [22, 8, 0]], b: [[0, 6, 4], [6, 2, 5], [8, 8, 7], [16, 8, 5], [24, 6, 4]] },
    teile: { I: { a: [0, 0, 5, 'V'], f: 'chor', d: 'schwer' }, A: { a: [0, 0, 5, 'V', 0, 0, 3, 'V'], g: 'stoss', b: 'stoss', d: 'schwer', f: 'chor', l: ['geige'], m: 'a', w: .5, h: .5 }, B: { a: [5, 6, 0, 0, 3, 5, 'V', 'V'], g: 'lang', b: 'acht', d: 'trommel', f: 'chor', l: ['geige', 'git'], m: 'ba', w: .9, h: .55 }, C: { a: [0, 5, 3, 'V'], b: 'grund', d: 'trommel', z: 'klavier' }, H: { a: [0, 5, 6, 'V', 0, 5, 3, 'V'], g: 'treib', b: 'acht', d: 'voll', f: 'chor', l: ['git', 'geige'], m: 'ba', w: .8, h: .8 }, J: { a: [5, 6, 0, 0, 5, 6, 'V', 'V'], g: 'halb', b: 'stoss', d: 'treib', f: 'chor', l: ['geige'], m: 'b', w: 1, h: .7 } }, auftakt: 'I', ablauf: 'ABACB', heiss: 'HJHC' },
  steinherz: { art: 'riese', bpm: 122, grund: 1, leiter: 'moll', v: 1,
    motive: { a: [[0, 4, 0], [4, 4, 0], [8, 6, 2], [16, 4, 1], [20, 4, 1], [24, 6, 0]], b: [[0, 10, 4], [10, 2, 5], [12, 4, 6], [16, 14, 4]] },
    teile: { I: { a: [0, 0, 0, 'V'], f: 'geige', d: 'trommel' }, A: { a: [0, 5, 0, 6, 0, 5, 3, 'V'], g: 'dampf', b: 'stoss', d: 'schwer', l: ['geige', 'chor'], m: 'a', w: .5, h: .5 }, B: { a: [5, 2, 6, 0, 5, 2, 'V', 'V'], g: 'lang', b: 'acht', d: 'halb', f: 'chor', l: ['git'], m: 'b', w: .9, h: .6 }, C: { a: [0, 0, 5, 'V'], d: 'trommel', b: 'grund', f: 'chor' }, H: { a: [0, 6, 5, 'V', 0, 6, 3, 'V'], g: 'voll', b: 'acht', d: 'treib', f: 'geige', l: ['git'], m: 'ab', w: .8, h: .8 } }, auftakt: 'I', ablauf: 'ACBAB', heiss: 'HBHC' },
};
