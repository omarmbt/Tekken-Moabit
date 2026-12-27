// Zeichnet die Kampfkraft: Zahl, Kronen und vier Balken. Rechnet nichts selbst, siehe data/power.js.
import { STATS, STAT_MAX } from '../data/profile.js';
import { statsOf } from '../data/fighters.js';
import { powerOf, crownsOf, nextCrown, CROWNS, GAIN } from '../data/power.js';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const PATHS = {
  krone: 'M2 7l5.5 4.5L12 4l4.5 7.5L22 7l-2.2 12H4.2z',
  kraft: 'M5 10V7.5a1.7 1.7 0 0 1 3.4 0V6a1.7 1.7 0 0 1 3.4 0v0a1.7 1.7 0 0 1 3.4 0v1a1.7 1.7 0 0 1 3.4 0V14c0 3-2 5-4.500 5.500V22H8v-3c-2-1-3.500-3-3.500-5.500V12z',
  leben: 'M12 21C5 15.500 2.500 12 2.500 8.300A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.300C21.500 12 19 15.500 12 21z',
  tempo: 'M3 4h5l6 8-6 8H3l6-8zM12 4h4l6 8-6 8h-4l6-8z',
  energie: 'M14 2L4 14h6l-2 8 11-13h-6.500z',
};
export function icon(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic i-' + k); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[k]); s.append(p); return s; }
const crowns = n => { const c = el('div', 'crowns'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${n} von ${CROWNS} Kronen`); for (let i = 0; i < CROWNS; i++) { const s = icon('krone'); if (i >= n) s.classList.add('off'); c.append(s); } return c; };
const pct = (k, v) => v ? `${v > 0 ? '+' : '−'}${String(Math.abs(GAIN[k] * v)).replace('.', ',')} %` : 'normal';

// Zahl mit Kronen und Weg zur nächsten Krone
export function badge(f) {
  const p = powerOf(f), n = nextCrown(p), b = el('div', 'kkb'), u = el('u'), i = el('i'); i.style.transform = `scaleX(${n ? n.part : 1})`; u.append(i);
  b.append(el('small', '', 'Kampfkraft'), el('b', '', p), crowns(crownsOf(p))); if (f.stats) b.append(u, el('small', '', n ? `noch ${n.left} bis zur nächsten Krone` : 'Alle Kronen')); return b;
}
// Alles auf einen Blick: links die Zahl, rechts die vier Werte. Der helle Anfang jedes Balkens ist die Grundstärke, die jeder hat.
export function panel(f) {
  const bars = el('div', 'kkv'); for (const [k, [name]] of Object.entries(STATS)) { const v = statsOf(f)?.[k] || 0, r = el('div', 'v-' + k), u = el('u'), i = el('i'); i.style.width = `${(5 + v) / (5 + STAT_MAX) * 100}%`; u.append(i); r.append(icon(k), el('span', '', name), u, el('em', '', pct(k, v))); bars.append(r); }
  return [badge(f), bars];
}
export const mini = f => { const s = el('s', 'kkm'); s.append(icon('krone'), String(powerOf(f))); s.setAttribute('aria-label', `Kampfkraft ${powerOf(f)}`); return s; };
export function versus(a, b) { return [a, b].map((f, i) => { const d = el('div', i ? 'foe' : 'me'); d.append(el('small', '', i ? f.name : 'Du'), el('b', '', powerOf(f)), crowns(crownsOf(powerOf(f)))); return d; }); }
