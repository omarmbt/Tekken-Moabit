// Gefundene Waffen (Wunsch des Besitzers): Es gibt sie nur in den Schattentoren. Sie sind stärker als normale, gehen aber nach uses Treffern kaputt (Warnung kurz vorher, WECHSEL in fight.js).
// Mit einem Siegel wird eine gefundene Waffe für immer die eigene. Das Siegel liegt auf dem Weg, kurz bevor man eine sehr starke Waffe findet: der letzte Schatten vor dem Wächter eines Tors lässt es fallen.
// Gekaufte Waffen, die der Riesen (beute.js), die eigene Hauptwaffe und alles mit Siegel halten ewig.
// art = Waffe, deren Schläge sie benutzt, plus = so viel mehr Schaden (nur in der Welt und gegen Riesen, nie gegen Freunde), stark = lässt nur ein Wächter fallen
export const FUNDE = {
  rost: { name: 'Rostklinge', art: 'schwert', plus: 1.1, uses: 36, farbe: '#d98a5a', info: 'Alt, schartig, aber sie beißt noch' },
  ramme: { name: 'Pflasterramme', art: 'hammer', plus: 1.1, uses: 26, farbe: '#9fb4c8', info: 'Damit wurden einmal Straßen gebaut' },
  mast: { name: 'Schildermast', art: 'stab', plus: 1.1, uses: 36, farbe: '#7dffb0', info: 'Ein Straßenschild, das jemand ausgerissen hat' },
  dorn: { name: 'Schattendorn', art: 'schwert', plus: 1.25, uses: 48, farbe: '#c07aff', stark: true, info: 'Aus reinem Schatten, die Schneide leuchtet' },
  bruch: { name: 'Torbrecher', art: 'hammer', plus: 1.25, uses: 34, farbe: '#ff6a4a', stark: true, info: 'Ein Stück vom Tor selbst, noch heiß' },
  funke: { name: 'Funkenstab', art: 'stab', plus: 1.25, uses: 48, farbe: '#5ad1ff', stark: true, info: 'In der Spitze steckt ein ganzes Gewitter' },
};
export const SCHWACH = Object.keys(FUNDE).filter(k => !FUNDE[k].stark), STARK = Object.keys(FUNDE).filter(k => FUNDE[k].stark), SIEGEL_MAX = 3;
const ist = k => typeof k === 'string' && Object.hasOwn(FUNDE, k);
// Stand je Spieler: siegel = wie viele Siegel, eigen = Waffen für immer, trag = gerade getragene Fundwaffe [id, Treffer übrig] oder null. Eingelesenes immer hierüber
export const cleanTrag = t => Array.isArray(t) && ist(t[0]) && t[1] > 0 ? [t[0], Math.min(FUNDE[t[0]].uses, Math.floor(Number(t[1])) || 1)] : null;
export const cleanFund = o => ({ siegel: Math.max(0, Math.min(SIEGEL_MAX, Math.floor(Number(o?.siegel) || 0))), eigen: Array.isArray(o?.eigen) ? [...new Set(o.eigen.filter(ist))] : [], trag: cleanTrag(o?.trag) });
export const fundWaffe = (id, uses = FUNDE[id].uses) => ({ weapon: FUNDE[id].art, uses, beute: id, plus: FUNDE[id].plus });
