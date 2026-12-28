// Minispiel „Wer kontert am längsten?“: Der Übungsgegner holt immer wieder groß aus und wird dabei schneller. Jeder Treffer in einer Konter-Kombo zählt, nach drei Fehlern ist Schluss.
// Für alle gleich: keine Waffen, keine Werte, volles Leben und volle Ausdauer nach jedem Schritt. Reine Regeln, ohne Grafik.
import { IN, dirBits, distance, MAX_GUARD } from './fight.js';
import { MOVES } from '../data/moves.js';

export const KSPIEL = { herzen: 3, time: 10800, max: 999, pause: [92, 16], schnell: [14, 3] }; // höchstens drei Minuten. pause = Schritte vor dem nächsten Angriff (Anfang, Ende), schnell = alle wieviel Schritte er einen Schritt vorspringt
export const newKonterspiel = () => ({ t: 0, n: 0, herzen: KSPIEL.herzen, runde: 0, rest: 90, act: 0, bits: 0, best: 0, done: false });
export const cleanKonter = v => Math.max(0, Math.min(KSPIEL.max, Math.floor(Number(v)) || 0));
const WEISS = [0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0], stufe = ([a, b], n) => Math.max(b, a - n * (a - b) / 14); // nach 14 Angriffen ist er am schnellsten

// Tasten des Gegners. Rot = ausweichen, weiß = blocken oder ausweichen, die Reihenfolge ist gemischt, aber für alle dieselbe
export function konterFoe(g, s) {
  const f = s.f[1], o = s.f[0], d = distance(f, o), zu = dirBits(o.x - f.x, o.z - f.z); if (g.done) return 0; if (g.act > 0) { g.act--; return g.bits; }
  if (!['idle', 'walk', 'run'].includes(f.state) || s.konter.length || ['down', 'getup', 'airhit', 'ko', 'flip'].includes(o.state)) return 0; if (--g.rest > 0 || d > 1.05) return d > .95 ? zu : 0;
  const n = g.runde++; g.rest = Math.round(stufe(KSPIEL.pause, n)) + n * 37 % 17; g.act = 2; return g.bits = WEISS[n % WEISS.length] ? IN.KICK | dirBits(f.x - o.x, f.z - o.z) : IN.UP | IN.KICK | zu;
}
// Nach jedem Schritt. Liefert, was passiert ist: count | finish | miss | end | null
export function konterspielStep(g, s) {
  if (g.done || s.phase !== 'fight') return null; let out = null; const [f, o] = s.f;
  for (const e of s.events) { if (e.type === 'hit' && e.who === 0 && e.konter) { g.n = Math.min(KSPIEL.max, g.n + 1); g.best = Math.max(g.best, e.combo); out = e.schluss ? 'finish' : 'count'; } else if (e.type === 'hit' && e.who === 1) { g.herzen--; out = 'miss'; } }
  f.hp = f.maxHp; o.hp = o.maxHp; f.stam = Math.max(f.stam, 60); f.tired = false; o.guard = MAX_GUARD; f.guard = Math.max(f.guard, 50); f.energy = o.energy = 0; if (!s.konter.length) f.kont = 0;
  if (o.state === 'attack' && o.sf < MOVES[o.move].start && ++g.takt >= stufe(KSPIEL.schnell, g.runde)) { g.takt = 0; o.sf++; } g.takt ||= 0;
  if (++g.t > KSPIEL.time || g.herzen <= 0) { g.done = true; return 'end'; } return out;
}
