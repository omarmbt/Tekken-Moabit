// Sandsack-Rekord: 30 Sekunden, die längste Kombo zählt. Reine Regeln, ohne Grafik.
// Nur Hämmern bringt nichts: Ein Schlag zählt nur, wenn er nicht unter den letzten vier verschiedenen war.
// Ein Spezialangriff bringt je Stufe finish Treffer extra, danach liegt der Sack am Boden. Er lohnt sich also am Schluss.
import { MOVES } from '../data/moves.js';
import { BAG_STUN, sceneOf } from './fight.js';

export const SACK = { time: 1800, memory: 4, finish: 3, max: 999 };
export const newSack = () => ({ t: 0, run: 0, best: 0, gap: 0, last: [], done: false });
export const cleanSack = v => Math.max(0, Math.min(SACK.max, Math.floor(Number(v)) || 0));

// Ein Schritt nach step(s). Liefert, was gerade passiert ist: count | same | finish | lost | end | null
export function sackStep(g, s) {
  if (g.done) return null; let out = null;
  for (const e of s.events) {
    if (e.who !== 0 || !s.f[e.to]?.bag) continue;
    if (e.type === 'cine') { g.t ||= 1; g.run += SACK.finish * e.level; g.gap = 0; g.last = []; out = 'finish'; }
    else if (e.type === 'hit' && !e.quiet && e.move !== 'special') {
      const id = MOVES[e.move]?.base || e.move, again = g.last.includes(id); g.t ||= 1; g.gap = 0; g.last = [...g.last.filter(k => k !== id), id].slice(-SACK.memory);
      if (again) out ||= 'same'; else { g.run++; out = 'count'; }
    }
  }
  g.run = Math.min(SACK.max, g.run); g.best = Math.max(g.best, g.run); if (!g.t || sceneOf(s, 0)) return out; // die Uhr startet mit dem ersten Treffer und steht während der Szene
  if (!s.stop && !out && ++g.gap > BAG_STUN && g.run) { g.run = 0; g.last = []; out = 'lost'; }
  if (++g.t > SACK.time) { g.done = true; return 'end'; } return out;
}
