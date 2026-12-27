// Profil: drei eigene Kämpfer mit Level und Werten. Liegt auf dem Gerät und lässt sich als Link sichern oder umziehen.
// Später kann hier eine Online-Speicherung andocken: load() und store() sind die einzigen Zugriffe.
import { FIGHTERS, SLOTS } from './fighters.js';
import { cleanLook } from './looks.js';

export const STATS = { kraft: ['Kraft', 'mehr Schaden, +2 % je Punkt'], leben: ['Leben', 'mehr Lebenspunkte, +2,5 % je Punkt'], tempo: ['Tempo', 'schneller laufen und fliegen, +1,5 % je Punkt'], energie: ['Energie', 'Treffer laden mehr Energie, +3 % je Punkt'] };
export const STAT_MAX = 10, LEVEL_MAX = 25;
// Erfahrung: so viel braucht man von Level n zu n+1
export const need = level => 80 + 40 * level;
export const XP_FACTOR = { still: 0, weak: .5, medium: 1, strong: 1.7, boss: 2.6 };
export const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 10).toUpperCase();

function cleanSlot(o) {
  if (!o || typeof o !== 'object') return null;
  const level = Math.max(1, Math.min(LEVEL_MAX, Math.floor(o.level) || 1)), stats = {}; let free = level - 1;
  for (const k in STATS) { const v = Math.max(0, Math.min(STAT_MAX, free, Math.floor(o.stats?.[k]) || 0)); stats[k] = v; free -= v; }
  return { name: cleanName(o.name) || 'NEU', look: cleanLook(o.look), level, xp: Math.max(0, Math.min(need(level) - 1, Math.floor(o.xp) || 0)), stats, wins: Math.max(0, Math.floor(o.wins) || 0) };
}
const KEY = 'profil';
export function load() { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* privat */ } SLOTS.forEach((k, i) => { FIGHTERS[k] = cleanSlot(o?.slots?.[i]); }); }
export function store() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, slots: SLOTS.map(k => FIGHTERS[k]) })); return true; } catch { return false; } }
export const points = f => f.level - 1 - Object.values(f.stats).reduce((a, b) => a + b, 0);
export function gainXp(f, xp) { let up = 0; f.xp += Math.round(xp); while (f.level < LEVEL_MAX && f.xp >= need(f.level)) { f.xp -= need(f.level); f.level++; up++; } if (f.level >= LEVEL_MAX) f.xp = 0; return up; }

// Sicherung als Text für einen Link. Wird beim Einlesen genauso streng geprüft wie gespeicherte Daten.
export function toCode() { const b = new TextEncoder().encode(JSON.stringify(SLOTS.map(k => FIGHTERS[k]))); let s = ''; b.forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
export function fromCode(code) { const m = /(?:profil=)?([\w-]{20,})\s*$/.exec(code || ''); if (!m) return null; try { const b = atob(m[1].replaceAll('-', '+').replaceAll('_', '/')), a = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))); if (!Array.isArray(a)) return null; const s = SLOTS.map((_, i) => cleanSlot(a[i])); return s.some(Boolean) ? s : null; } catch { return null; } }
export function apply(slots) { SLOTS.forEach((k, i) => { FIGHTERS[k] = slots[i]; }); store(); }
