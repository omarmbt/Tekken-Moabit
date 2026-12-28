// Kampfkraft: eine Zahl dafür, wie stark ein Kämpfer durch seine Werte ist. Nur Anzeige und Erklärung, die Kampflogik kennt sie nicht.
// Gewichte (RATING in fighters.js) aus Probekämpfen je Wert (Computer gegen Computer, 10 Punkte gegen 0): Leben gewinnt 79 %, Kraft 70 %, Tempo und Energie 53 %.
// Die Rangliste der Spieler ist etwas anderes: Kronen und Kampfkraft gehören zum Kämpfer.
import { STATS, LEVEL_MAX, STAT_MAX, need, points } from './profile.js';
import { statsOf, RATING } from './fighters.js';
import { hurtFor } from './rito.js';
export { RATING };
export const BASE = 100, PER_CROWN = 20, CROWNS = 5;
// Wirkung je Punkt in Prozent, muss zu PER_POINT in fight.js passen (ein Test prüft das)
export const GAIN = { kraft: 2.5, leben: 3, tempo: 2, energie: 4 };
// Talente ab 5 und noch einmal ab 10 Punkten: Name und Wirkung je Stufe, Werte in TALENT (fight.js, ein Test prüft das)
export const TALENTS = {
  kraft: ['Blockbrecher', 'Deine Schläge zerren 25 % mehr am Block', 'Deine Schläge zerren 50 % mehr am Block'],
  leben: ['Zweite Luft', 'Unter 20 % Leben bekommst du einmal 60 Leben zurück', 'Unter 20 % Leben bekommst du einmal 120 Leben zurück'],
  tempo: ['Leichtfuß', 'Ausweichen und Rennen kosten 20 % weniger Puste', 'Ausweichen und Rennen kosten 40 % weniger Puste'],
  energie: ['Frühstart', 'Du startest mit halb voller Spezial-Stufe', 'Du startest mit einer vollen Spezial-Stufe'],
}, TALENT_AT = [5, 10];
export const talentStage = v => TALENT_AT.filter(n => v >= n).length;
export const powerOf = f => Math.round(Object.entries(statsOf(f) || {}).reduce((sum, [k, v]) => sum + RATING[k] * v, BASE));
export const crownsOf = p => Math.max(1, Math.min(CROWNS, 1 + Math.floor((p - BASE) / PER_CROWN)));
// Was ist gut? Ein Name je Krone. Über 220 kommt nur Rito, denn mehr als 218 geben die Punkte eigener Kämpfer nicht her.
export const RANKS = ['Anfänger', 'Kämpfer', 'Profi', 'Meister', 'Legende'], BEYOND = 220;
export const rankOf = p => p >= BEYOND ? 'Unaufhaltsam' : RANKS[crownsOf(p) - 1];
// Weg zur nächsten Krone: { left: fehlende Kampfkraft, part: 0 bis 1 }, bei fünf Kronen null
export function nextCrown(p) { const c = crownsOf(p); return c >= CROWNS ? null : { left: BASE + c * PER_CROWN - p, part: (p - BASE) % PER_CROWN / PER_CROWN }; }
// Wie lange dauert das? Ein Sieg gegen „Mittel“ bringt rund 160 Erfahrung (award in main.js), Rito steckt je Kampf rund 2000 Schaden ein.
// Eigene Kämpfer: { points, levels, fights }, Rito: { hurt, fights }. null = keine Krone mehr offen oder so nicht zu schaffen
export const WIN_XP = 160, FIGHT_HURT = 2000;
export function wayUp(f) {
  const p = powerOf(f), n = nextCrown(p); if (!n) return null;
  if (f.typ) { if (f.hurt === undefined) return null; const hurt = Math.max(1, hurtFor(p + n.left - BASE) - f.hurt); return { hurt, fights: Math.ceil(hurt / FIGHT_HURT) }; }
  const v = { ...f.stats }; let left = n.left, count = 0; while (left > 0) { const k = Object.keys(STATS).filter(q => v[q] < STAT_MAX).sort((a, b) => RATING[b] - RATING[a])[0]; if (!k) return null; v[k]++; left -= RATING[k]; count++; }
  const levels = Math.max(0, count - points(f)); if (f.level + levels > LEVEL_MAX) return null; let xp = levels ? -f.xp : 0; for (let i = 0; i < levels; i++) xp += need(f.level + i); return { points: count, levels, fights: Math.ceil(xp / WIN_XP) };
}
const many = (n, one, more) => n === 1 ? `1 ${one}` : `${n.toLocaleString('de-DE')} ${more}`;
export function wayText(f) {
  const p = powerOf(f), n = nextCrown(p), w = wayUp(f), c = crownsOf(p) + 1; if (!n) return f.typ && f.hurt !== undefined ? 'Alle fünf Kronen. Rito wächst trotzdem weiter.' : 'Alle fünf Kronen geschafft!'; if (f.typ && f.hurt === undefined) return 'Feste Kämpfer bleiben immer gleich stark. Eigene Kämpfer steigen im Level auf.';
  if (!w) return `Noch ${n.left} Kampfkraft bis zur ${c}. Krone. Verteile deine Punkte neu, Kraft und Leben zählen am meisten.`;
  if (w.hurt) return `Noch ${n.left} Kampfkraft bis zur ${c}. Krone. Dafür muss Rito noch ${w.hurt.toLocaleString('de-DE')} Schaden einstecken, das sind etwa ${many(w.fights, 'Kampf', 'Kämpfe')}.`;
  return `Noch ${n.left} Kampfkraft bis zur ${c}. Krone. ` + (w.levels ? `Dafür fehlen dir ${many(w.levels, 'Level', 'Level')}, also etwa ${many(w.fights, 'Sieg', 'Siege')} gegen „Mittel“.` : `Dafür reichen ${many(w.points, 'freier Punkt', 'freie Punkte')}, die du schon hast!`);
}
export const wayShort = f => { const n = nextCrown(powerOf(f)), w = wayUp(f); return !n ? 'Alle Kronen' : !w ? `noch ${n.left} bis zur Krone` : w.levels === 0 ? 'Krone wartet: Punkte frei!' : `${n.left} bis Krone ${crownsOf(powerOf(f)) + 1}, etwa ${w.hurt ? many(w.fights, 'Kampf', 'Kämpfe') : many(w.fights, 'Sieg', 'Siege')}`; };
export const compare = (a, b) => { const d = a - b; return d === 0 ? 'Ihr seid gleich stark' : `Du bist ${Math.abs(d) < 25 ? 'etwas ' : Math.abs(d) < 60 ? '' : 'viel '}${d > 0 ? 'stärker' : 'schwächer'}`; };
// Woran liegt es? Der größte Vorteil jeder Seite in Worten, gewichtet nach Kampfkraft
const EDGE = { kraft: 'schlägt härter zu', leben: 'hält mehr aus', tempo: 'ist schneller', energie: 'lädt Spezial schneller' }, MINE = { kraft: 'schlägst härter zu', leben: 'hältst mehr aus', tempo: 'bist schneller', energie: 'lädst Spezial schneller' };
export function edges(a, b) {
  const x = statsOf(a) || {}, y = statsOf(b) || {}, L = Object.keys(STATS).map(k => [k, ((x[k] || 0) - (y[k] || 0)) * RATING[k]]).sort((p, q) => q[1] - p[1]), up = L[0], low = L[L.length - 1];
  return [up[1] > 0 ? `Du ${MINE[up[0]]}` : '', low[1] < 0 ? `${b.name} ${EDGE[low[0]]}` : ''].filter(Boolean).join(', ');
}
