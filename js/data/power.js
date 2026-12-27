// Kampfkraft: eine Zahl dafür, wie stark ein Kämpfer durch seine Werte ist. Nur Anzeige, die Kampflogik kennt sie nicht.
// Gewichte aus 724 Probekämpfen je Wert (Computer gegen Computer, 10 Punkte gegen 0): Leben und Kraft helfen am meisten.
// Die Rangliste der Spieler ist etwas anderes: Kronen und Kampfkraft gehören zum Kämpfer.
import { STATS } from './profile.js';
import { statsOf } from './fighters.js';
export const RATING = { kraft: 5, leben: 6, tempo: 2, energie: 2 }, BASE = 100, PER_CROWN = 20, CROWNS = 5;
// Wirkung je Punkt in Prozent, muss zu newFighter in fight.js passen (ein Test prüft das)
export const GAIN = { kraft: 2, leben: 2.5, tempo: 1.5, energie: 3 };
export const powerOf = f => Object.keys(STATS).reduce((sum, k) => sum + RATING[k] * (statsOf(f)?.[k] || 0), BASE);
export const crownsOf = p => Math.max(1, Math.min(CROWNS, 1 + Math.floor((p - BASE) / PER_CROWN)));
// Weg zur nächsten Krone: { left: fehlende Kampfkraft, part: 0 bis 1 }, bei fünf Kronen null
export function nextCrown(p) { const c = crownsOf(p); return c >= CROWNS ? null : { left: BASE + c * PER_CROWN - p, part: (p - BASE) % PER_CROWN / PER_CROWN }; }
export const compare = (a, b) => { const d = a - b; return d === 0 ? 'Ihr seid gleich stark' : `Du bist ${Math.abs(d) < 25 ? 'etwas ' : Math.abs(d) < 60 ? '' : 'viel '}${d > 0 ? 'stärker' : 'schwächer'}`; };
