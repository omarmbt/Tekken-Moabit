// Zeichnet die Kampfkraft: Zahl und vier Balken. Rechnet nichts selbst, siehe data/power.js. Der Weg nach oben steht im Fähigkeiten-Baum (baum.js).
import { STATS, STAT_MAX } from '../data/profile.js';
import { rangOf, wirk } from '../data/level.js';
import { statsOf } from '../data/fighters.js';
import { powerOf, talentStage, RATING, TALENTS, TALENT_AT, GAIN } from '../data/power.js';
import { zielVon, zielText, stand } from '../data/baum.js';
import { RITO } from '../data/rito.js';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const PATHS = {
  kraft: 'M5 10V7.5a1.7 1.7 0 0 1 3.4 0V6a1.7 1.7 0 0 1 3.4 0v0a1.7 1.7 0 0 1 3.4 0v1a1.7 1.7 0 0 1 3.4 0V14c0 3-2 5-4.500 5.500V22H8v-3c-2-1-3.500-3-3.500-5.500V12z',
  leben: 'M12 21C5 15.500 2.500 12 2.500 8.300A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.300C21.500 12 19 15.500 12 21z',
  tempo: 'M3 4h5l6 8-6 8H3l6-8zM12 4h4l6 8-6 8h-4l6-8z',
  ausdauer: 'M13 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM9 9l5-1 3 4 4 1v2l-5-1-2-2-2 4 4 3-1 6h-2l0-5-5-3-2 4-5 1v-2l4-1 3-8-3 1-1 3H3l2-5z',
  energie: 'M14 2L4 14h6l-2 8 11-13h-6.500z',
};
export function icon(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic i-' + k); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[k]); s.append(p); return s; }
const pct = (k, v) => v ? `${v > 0 ? '+' : '−'}${String(Math.round(Math.abs(GAIN[k] * v) * 10) / 10).replace('.', ',')} %` : 'normal';

// Zahl mit Level und dem nächsten Ziel aus dem Baum
export function badge(f) {
  const p = powerOf(f), k = zielVon(f), b = el('div', 'kkb'), u = el('u'), i = el('i'); i.style.transform = `scaleX(${f.weg ? k ? stand(f, k).part : 1 : p % 10 / 10})`; u.append(i);
  b.append(el('small', '', 'Kampfkraft'), el('b', '', p), el('span', '', f.level ? `Level ${f.level}, ${rangOf(f.level)}` : f.name)); if (f.weg || f.hurt !== undefined) b.append(u, el('small', '', f.weg ? zielText(f) : 'Wächst durch Schaden')); return b;
}
// Alles auf einen Blick: links die Zahl, rechts die Werte. Der helle Anfang jedes Balkens ist die Grundstärke, die jeder hat.
export function panel(f) {
  const bars = el('div', 'kkv'); for (const [k, [name]] of Object.entries(STATS)) { const v = statsOf(f)?.[k] || 0, r = el('div', 'v-' + k), u = el('u'), i = el('i'); i.style.width = `${Math.min(1, (5 + v) / (5 + wirk(STAT_MAX))) * 100}%`; u.append(i); r.append(icon(k), el('span', '', name), u, el('em', '', pct(k, v))); bars.append(r); }
  return [badge(f), bars];
}
export const mini = f => { const s = el('s', 'kkm'); s.append(icon('kraft'), String(powerOf(f))); s.setAttribute('aria-label', `Kampfkraft ${powerOf(f)}`); return s; };
export function versus(a, b) { return [a, b].map((f, i) => { const d = el('div', i ? 'foe' : 'me'); d.append(el('small', '', i ? f.name : 'Du'), el('b', '', powerOf(f))); return d; }); }

// Erklärseite: Was ist ein guter Wert, was macht diesen Kämpfer stark, wie geht es weiter?
const num = v => (Math.round(v * 10) / 10).toLocaleString('de-DE');
const SAY = { kraft: v => `Aus 100 Schaden werden ${num(100 + GAIN.kraft * v)}`, leben: v => `${Math.round(1000 + 10 * GAIN.leben * v).toLocaleString('de-DE')} Leben statt 1.000`, tempo: v => `Läuft und fliegt ${num(Math.abs(GAIN.tempo * v))} % ${v < 0 ? 'langsamer' : 'schneller'}`, ausdauer: v => `Puste kommt ${num(GAIN.ausdauer * v)} % schneller zurück`, energie: v => `Treffer laden ${num(Math.abs(GAIN.energie * v))} % ${v < 0 ? 'weniger' : 'mehr'} Mana` };
// Vorher und nachher: was ein Punkt mehr in diesem Wert bringt
export const wirkung = (k, roh) => { const v = wirk(roh), n = wirk(roh + 1); return ({ kraft: () => `Schaden ${num(100 + GAIN.kraft * v)} → ${num(100 + GAIN.kraft * n)}`, leben: () => `Leben ${Math.round(1000 + 10 * GAIN.leben * v).toLocaleString('de-DE')} → ${Math.round(1000 + 10 * GAIN.leben * n).toLocaleString('de-DE')}`, tempo: () => `Tempo +${num(GAIN.tempo * v)} → +${num(GAIN.tempo * n)} %`, ausdauer: () => `Puste +${num(GAIN.ausdauer * v)} → +${num(GAIN.ausdauer * n)} %`, energie: () => `Mana +${num(GAIN.energie * v)} → +${num(GAIN.energie * n)} %` })[k](); };
// Nach dem Aufstieg: alle Werte, alt und neu. Was gestiegen ist, leuchtet.
const WERT = { kraft: v => `Schaden ${num(100 + GAIN.kraft * v)}`, leben: v => `Leben ${Math.round(1000 + 10 * GAIN.leben * v).toLocaleString('de-DE')}`, tempo: v => `Tempo +${num(GAIN.tempo * v)} %`, ausdauer: v => `Puste +${num(GAIN.ausdauer * v)} %`, energie: v => `Mana +${num(GAIN.energie * v)} %` };
export const vergleich = (alt, neu) => Object.entries(STATS).map(([k, [n]]) => { const a = wirk(alt[k]), b = wirk(neu[k]), d = el('div', a === b ? '' : 'mehr'), h = el('b', '', n); h.prepend(icon(k)); d.append(h, ...(a === b ? [el('span', '', WERT[k](b))] : [el('s', '', WERT[k](a)), el('span', '', '→ ' + WERT[k](b).replace(/^\S+ /, ''))])); return d; });
export function reason(f) { // ein Satz: das macht ihn stark
  const v = statsOf(f) || {}, L = Object.entries(STATS).map(([k, [n]]) => [n, (v[k] || 0) * RATING[k], v[k] || 0]).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]); if (!L.length) return `${f.name} fängt gerade an. Jedes Level bringt einen Punkt für einen der fünf Werte.`;
  return `${f.name} ist stark durch ${L.slice(0, 2).map(q => q[0]).join(' und ')}. Jeder startet bei 100, dazu kommen die Punkte aus den Werten.`;
}
export function werte(f) {
  const v = statsOf(f) || {}, out = [el('p', 'hint', reason(f))];
  for (const [k, [name]] of Object.entries(STATS)) {
    const x = v[k] || 0, st = talentStage(x), next = TALENT_AT[st], r = el('div', 'why v-' + k), h = el('b'), t = el('small', st ? 'got' : '', st ? `✓ ${TALENTS[k][0]}: ${TALENTS[k][st]}` : ''), plus = RATING[k] * x; h.append(icon(k), name);
    if (f.stats && next) t.append(`${st ? '. ' : ''}${st ? 'Stärker' : `Talent „${TALENTS[k][0]}“`} ab ${next} Punkten`); r.append(h, el('span', '', x ? SAY[k](x) : 'Normal, noch keine Punkte'), el('em', '', plus ? `${plus > 0 ? '+' : '−'}${Math.round(Math.abs(plus))}` : '0')); if (t.textContent) r.append(t); out.push(r);
  }
  if (f.hurt !== undefined) out.push(el('p', 'hint', `Rito ist besonders: Jeder Schaden, den er einsteckt, macht ihn nach dem Kampf stärker, auch wenn der Computer ihn spielt. Bisher ${f.hurt.toLocaleString('de-DE')} Schaden. Das Wachstum wird langsamer, hört aber nicht auf. Im Training zählen am Tag ${RITO.train.toLocaleString('de-DE')} Schaden voll, danach nur noch ein Zehntel.`));
  else if (f.stats) out.push(el('p', 'hint', 'Ab dem elften Punkt in einem Wert bringt jeder weitere weniger. Zusammen gegen Computer zählt dein Level immer. Gegen Freunde nur, wenn der Gastgeber „Mit Level“ einstellt.'));
  return out;
}
