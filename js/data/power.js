// Kampfkraft: eine Zahl dafür, wie stark ein Kämpfer durch seine Werte ist. Nur Anzeige und Erklärung, die Kampflogik kennt sie nicht.
// Gewichte (RATING in fighters.js) aus Probekämpfen je Wert (Computer gegen Computer, 10 Punkte gegen 0): Leben gewinnt 79 %, Kraft 70 %, Tempo und Mana 53 %.
import { STATS } from './profile.js';
import { statsOf, RATING } from './fighters.js';
export { RATING };
export const BASE = 100;
// Wirkung je Punkt in Prozent, muss zu PER_POINT in fight.js passen (ein Test prüft das)
export const GAIN = { kraft: 2.5, leben: 3, tempo: 2, ausdauer: 3, energie: 4 };
// Talente ab 5 und noch einmal ab 10 Punkten: Name und Wirkung je Stufe, Werte in TALENT (fight.js, ein Test prüft das)
export const TALENTS = {
  kraft: ['Blockbrecher', 'Deine Schläge zerren 25 % mehr am Block', 'Deine Schläge zerren 50 % mehr am Block'],
  leben: ['Zweite Luft', 'Unter 20 % Leben bekommst du einmal 60 Leben zurück', 'Unter 20 % Leben bekommst du einmal 120 Leben zurück'],
  tempo: ['Leichtfuß', 'Ausweichen und Rennen kosten 20 % weniger Puste', 'Ausweichen und Rennen kosten 40 % weniger Puste'],
  ausdauer: ['Eiserner Arm', 'Dein Block hält 15 % länger', 'Dein Block hält 30 % länger'],
  energie: ['Frühstart', 'Du startest mit halb voller Spezial-Stufe', 'Du startest mit einer vollen Spezial-Stufe'],
}, TALENT_AT = [5, 10];
export const talentStage = v => TALENT_AT.filter(n => v >= n).length;
export const powerOf = f => Math.round(Object.entries(statsOf(f) || {}).reduce((sum, [k, v]) => sum + RATING[k] * v, BASE));
export const compare = (a, b) => { const d = a - b; return d === 0 ? 'Ihr seid gleich stark' : `Du bist ${Math.abs(d) < 25 ? 'etwas ' : Math.abs(d) < 60 ? '' : 'viel '}${d > 0 ? 'stärker' : 'schwächer'}`; };
// Woran liegt es? Der größte Vorteil jeder Seite in Worten, gewichtet nach Kampfkraft
const EDGE = { kraft: 'schlägt härter zu', leben: 'hält mehr aus', tempo: 'ist schneller', ausdauer: 'hat mehr Puste', energie: 'lädt Spezial schneller' }, MINE = { kraft: 'schlägst härter zu', leben: 'hältst mehr aus', tempo: 'bist schneller', ausdauer: 'hast mehr Puste', energie: 'lädst Spezial schneller' };
export function edges(a, b) {
  const x = statsOf(a) || {}, y = statsOf(b) || {}, L = Object.keys(STATS).map(k => [k, ((x[k] || 0) - (y[k] || 0)) * RATING[k]]).sort((p, q) => q[1] - p[1]), up = L[0], low = L[L.length - 1];
  return [up[1] > 0 ? `Du ${MINE[up[0]]}` : '', low[1] < 0 ? `${b.name} ${EDGE[low[0]]}` : ''].filter(Boolean).join(', ');
}
