// Der Fähigkeiten-Baum eines eigenen Kämpfers. Er löst Kronen und lose Talente ab:
// 1. Werte: Jeder Punkt wirkt sofort, bei 5 und 10 Punkten kommt ein Talent dazu (TALENTS in power.js). Alte Punkte und Talente gelten unverändert weiter.
// 2. Techniken: Level erreichen, gezielt üben, dann die Prüfung beim Sensei bestehen.
// 3. Meisterschaft: Wer mit einer Waffe oft trifft, kennt danach eine neue Folge damit. Sie gehört dem Spieler, nicht dem einzelnen Kämpfer.
// Techniken und Meisterschaft wirken nie in Online-Kämpfen gegeneinander (main.js gibt sie dort nicht mit), damit die Rangliste fair bleibt.
import { WEAPONS } from './looks.js';
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));

// Was gezählt wird: im Kampf, im Training und in den Prüfungen
export const UEBUNG = { dodge: 'perfekt ausweichen', parry: 'perfekt blocken', grab: 'mit einem Griff werfen', kombo: 'eine Kombo mit 5 Treffern schaffen', cine: 'einen Spezialangriff treffen', form: 'dich verwandeln' };
// ueb = [was, wie oft]. test = Prüfung: [was, wie oft] im Kampf gegen den Sensei, 'halten' = so viele Sekunden stehen bleiben, 'sieg' = ihn besiegen. nach = diese Techniken zuerst
export const TECHNIK = {
  griff:  { name: 'Eiserner Griff', stat: 'kraft', level: 3, ueb: ['grab', 12], test: ['grab', 1], info: 'Dein Griff macht ein Viertel mehr Schaden.' },
  fels:   { name: 'Felsenstand', stat: 'leben', level: 4, ueb: ['parry', 20], test: ['parry', 2], info: 'Für den perfekten Block hast du etwas mehr Zeit.' },
  auge:   { name: 'Falkenauge', stat: 'tempo', level: 5, ueb: ['dodge', 30], test: ['dodge', 2], info: 'Für das perfekte Ausweichen hast du etwas mehr Zeit.' },
  quelle: { name: 'Klare Quelle', stat: 'energie', level: 6, ueb: ['cine', 25], test: ['cine', 1], info: 'Deine Verwandlung kommt schneller.' },
  fluss:  { name: 'Fließende Hände', stat: 'kraft', level: 8, ueb: ['kombo', 30], test: ['kombo', 2], info: 'Lange Kombos verlieren weniger Kraft.' },
  form:   { name: 'Meisterform', stat: 'energie', level: 12, ueb: ['form', 15], test: ['halten', 45], nach: ['griff', 'fels', 'auge', 'quelle', 'fluss'], info: 'Deine Verwandlung hält zwei Sekunden länger.' },
  lehrer: { name: 'Der Schüler wird Lehrer', stat: 'leben', level: 20, ueb: ['form', 40], test: ['sieg', 1], nach: ['form'], info: 'Die letzte Prüfung: Besiege den Sensei. Dafür gibt es 500 Taler und seinen Respekt.', taler: 500 },
};
export const PRUEFUNG = { time: 60, halten: 45 };
export const testText = ([k, n]) => k === 'halten' ? `Bleib ${n} Sekunden lang stehen` : k === 'sieg' ? 'Besiege den Sensei' : k === 'grab' ? (n === 1 ? 'Wirf den Sensei mit einem Griff' : `Wirf den Sensei ${n}-mal`) : k === 'cine' ? (n === 1 ? 'Triff den Sensei mit einem Spezialangriff' : `Triff ihn ${n}-mal mit Spezial`) : k === 'kombo' ? `Schaffe ${n} Kombos mit 5 Treffern` : k === 'dodge' ? `Weiche ${n}-mal perfekt aus` : `Blocke ${n}-mal perfekt`;

// Meisterschaft: so viele Treffer mit einer Waffe
export const MEISTER = 150, meisterKey = w => 'm_' + w;
export const FOLGE = { faust: 'Vierfaust', box: 'Gongfolge', schwert: 'Kranichschnitt', hammer: 'Doppelschmied', stab: 'Windmühle', bogen: 'Letzter Pfeil' };

const KEYS = [...Object.keys(TECHNIK), ...Object.keys(WEAPONS).map(meisterKey)];
export const cleanKann = L => Array.isArray(L) ? KEYS.filter(k => L.includes(k)) : [];
export const cleanWeg = o => ({ ueb: Object.fromEntries(Object.keys(UEBUNG).map(k => [k, int(o?.ueb?.[k], 9999)])), tech: Object.keys(TECHNIK).filter(k => Array.isArray(o?.tech) && o.tech.includes(k)), ziel: Object.hasOwn(TECHNIK, String(o?.ziel)) ? o.ziel : '' });
export const cleanMeister = o => Object.fromEntries(Object.keys(WEAPONS).map(k => [k, int(o?.[k], 99999)]));

// Stand einer Technik: hat, was fehlt noch (in dieser Reihenfolge), bereit für die Prüfung
export function stand(f, k) {
  const T = TECHNIK[k], [was, n] = T.ueb, w = f.weg, hat = w.tech.includes(k), have = Math.min(n, w.ueb[was]), vor = (T.nach || []).filter(q => !w.tech.includes(q)), fehlt = [];
  if (f.level < T.level) fehlt.push(`Level ${T.level} erreichen (du bist ${f.level})`); if (vor.length) fehlt.push(`Zuerst lernen: ${vor.map(q => TECHNIK[q].name).join(', ')}`); if (have < n) fehlt.push(`Noch ${n - have}-mal ${UEBUNG[was]}`);
  return { hat, have, n, fehlt, bereit: !hat && !fehlt.length, part: hat ? 1 : (Math.min(1, f.level / T.level) + have / n) / 2 };
}
// Das gewählte Ziel, sonst die erste Technik, die noch fehlt
export const zielVon = f => f?.weg ? (f.weg.ziel && !f.weg.tech.includes(f.weg.ziel) ? f.weg.ziel : Object.keys(TECHNIK).find(k => !f.weg.tech.includes(k)) || '') : '';
export function zielText(f) { const k = zielVon(f); if (!k) return f?.weg ? 'Du hast alles gelernt.' : ''; const q = stand(f, k); return `${TECHNIK[k].name}: ${q.bereit ? 'bereit für die Prüfung beim Sensei!' : q.fehlt[0]}`; }
// Üben zählt für jeden eigenen Kämpfer. Liefert die Technik, die gerade für die Prüfung bereit wurde
export function ueben(f, was, n = 1) { if (!f?.weg || !(was in UEBUNG)) return ''; const war = Object.keys(TECHNIK).filter(k => stand(f, k).bereit); f.weg.ueb[was] = Math.min(9999, f.weg.ueb[was] + n); return Object.keys(TECHNIK).find(k => stand(f, k).bereit && !war.includes(k)) || ''; }
export const meisterVon = m => Object.keys(FOLGE).filter(w => m[w] >= MEISTER).map(meisterKey);
