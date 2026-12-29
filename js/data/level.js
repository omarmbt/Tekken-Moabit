// Ein Level für alles: Der Hauptkämpfer (Platz p1) hat genau ein Level, in Kämpfen, online und in der offenen Welt. Reine Zahlen, keine Abhängigkeiten.
// Die Kurve ist bis Level 41 dieselbe wie früher in der offenen Welt, deshalb bleiben gespeicherte und fremde Erfahrungspunkte von dort gültig (altes Welt-Level n = jetzt n + 1).
export const LEVEL_MAX = 100, WERT_MAX = 40;
export const need = lv => 10 + 20 * lv + (lv > 40 ? Math.round((lv - 40) ** 2 / 2) : 0); // von Level lv zum nächsten, jedes dauert länger
const AB = [0, 0]; for (let l = 1; l < LEVEL_MAX; l++) AB.push(AB[l] + need(l)); // Erfahrung insgesamt, mit der ein Level beginnt
export const XP_MAX = AB[LEVEL_MAX];
export function levelOf(xp) { xp = Math.max(0, Math.min(XP_MAX, xp || 0)); let lv = 1; while (lv < LEVEL_MAX && xp >= AB[lv + 1]) lv++; return { lv, rest: xp - AB[lv], ziel: need(lv) }; }
export const gesamt = f => AB[f.level] + (f.xp || 0);
// Ränge folgen nur aus dem Level, sie sind kein eigenes System
export const RAENGE = [[1, 'E'], [11, 'D'], [26, 'C'], [41, 'B'], [61, 'A'], [81, 'S']];
export const rangOf = lv => 'Rang ' + RAENGE.reduce((a, [n, t]) => lv >= n ? t : a, 'E');
// Level macht nur begrenzt stärker: Die ersten Punkte in einem Wert zählen voll, danach nur noch ein Teil
export const weich = (v, voll, rest) => { v = v || 0; return v <= voll ? v : voll + (v - voll) * rest; };
export const wirk = v => weich(v, 10, .25);
export const wirksam = stats => Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, wirk(v)]));
// Kleiner Schub für Schwächere, wenn Freunde zusammen gegen Computer kämpfen: ein Teil des Abstands zum Stärksten, höchstens max. Anteil mehr Leben und Schaden. So bleiben sie immer schwächer als er.
export const SCHUB = { teil: .35, max: .4 }, schub = (ich, top) => Math.max(0, Math.min(SCHUB.max, (top / ich - 1) * SCHUB.teil));
// Muskeln werden mit dem Training langsam definierter: 0 bis 1 in Zwanzigsteln (Feld fit im Aussehen, nur Optik)
export const fitOf = f => Math.round(Math.min(1, (f.level - 1) / 75 + (f.stats?.kraft || 0) / 80) * 20) / 20;
