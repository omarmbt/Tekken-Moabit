// Regeln der kleinen Helfer in den Schattentoren. Ohne Grafik, genauso berechenbar wie fight.js.
// q.helf = je Freund { art, xp, t: Schritte bis zum nächsten Angriff, a: Schritt im Angriff (0 = keiner), z: Ziel, voll: Ladung für den gemeinsamen Angriff, zu: 1 = dieser Angriff ist gemeinsam }
import { HELFER_AB, HELFER_MAX, cleanHelfer, helferLevel, HELFER_XP } from '../data/helfer.js';
import { distance, set, MAX_ENERGY, bound as gebunden } from './fight.js';

export const HILF = { pause: 200, los: 16, ende: 34, nah: 7, dmg: 9, je: 1.2, ladung: 100, treffer: 6, zusammen: 70, zusJe: 6, umkreis: 3 }; // Schritte | Meter | Schaden auf Level 1 und je Level mehr
export const neuerHelfer = o => ({ ...cleanHelfer(o), t: HILF.pause, a: 0, z: -1, voll: 0, zu: 0 });
export const helferDa = q => q.stufe >= HELFER_AB;
export function helferXp(s, n) { const q = s.q; if (!helferDa(q)) return; q.helf.forEach((h, i) => { const alt = helferLevel(h.xp).lv; h.xp = Math.min(HELFER_XP, h.xp + n); const { lv } = helferLevel(h.xp); if (lv > alt) s.events.push({ type: 'hlevel', who: i, n: lv }); }); }
const ziel = (s, i, d, weit) => !d.out && d.hp > 0 && d.wach && d.safe <= 0 && !['down', 'getup', 'ko'].includes(d.state) && !gebunden(s, d) && distance(s.f[i], d) < weit;
// Besiegt nie selbst: Der letzte Treffer gehört immer dem Spieler
function treffen(s, i, d, dmg) { const n = Math.min(d.hp - 1, Math.round(dmg * s.f[i].mDmg)); if (n <= 0) return 0; d.hp -= n; s.st[i].dmg += n; return n; }
export function helferStep(s) {
  const q = s.q; if (!helferDa(q)) return; const treffer = s.events.filter(e => e.type === 'hit' && e.who < q.n && e.to >= q.n && !e.quiet);
  q.helf.forEach((h, i) => {
    const f = s.f[i]; if (f.hp <= 0 || f.fahrt) { h.a = 0; return; } const lv = Math.min(HELFER_MAX, helferLevel(h.xp).lv); if (h.t > 0) h.t--;
    for (const e of treffer) if (e.who === i) { if (h.voll >= HILF.ladung && !h.a && ziel(s, i, s.f[e.to], 12)) { Object.assign(h, { a: 1, z: e.to, zu: 1, voll: 0 }); s.events.push({ type: 'hlos', who: i, to: e.to }); } else if (h.voll < HILF.ladung) { h.voll = Math.min(HILF.ladung, h.voll + HILF.treffer); if (h.voll >= HILF.ladung) s.events.push({ type: 'hvoll', who: i }); } }
    if (!h.a) { if (h.t > 0 || s.frame % 6 || gebunden(s, f)) return; let best = -1, w = HILF.nah; for (let k = q.n; k < s.f.length; k++) { const d = distance(f, s.f[k]); if (d < w && ziel(s, i, s.f[k], w)) { w = d; best = k; } } if (best < 0) return; Object.assign(h, { a: 1, z: best, zu: 0 }); return; }
    if (++h.a === HILF.los) {
      const d = s.f[h.z]; h.t = Math.max(h.t, HILF.pause - lv * 6); if (!d || !ziel(s, i, d, 14)) return;
      if (h.zu) { // gemeinsamer Angriff: trifft alle rund um das Ziel und wirft sie um, Riesen spüren nur den Schaden
        const x = d.x, z = d.z; let sum = 0; s.f.forEach((o, k) => { if (k < q.n || !ziel(s, i, o, 14) || Math.hypot(o.x - x, o.z - z) > HILF.umkreis + (o.big || 0)) return; sum += treffen(s, i, o, HILF.zusammen + HILF.zusJe * lv); if (o.big || o.state === 'airhit') return; const r = distance(f, o) || 1; o.move = null; o.buf = null; o.flying = false; o.vx = (o.x - f.x) / r * .07; o.vz = (o.z - f.z) / r * .07; o.vy = .1; o.y = Math.max(o.y, .001); set(o, 'airhit'); });
        s.events.push({ type: 'hschlag', who: i, to: h.z, x, z, dmg: sum, zu: true }); return;
      }
      const n = treffen(s, i, d, (HILF.dmg + HILF.je * lv) * (h.art === 'katze' ? 1.6 : 1)); if (h.art === 'falke') f.energy = Math.min(MAX_ENERGY, f.energy + 5 + lv * .5); if (h.art === 'licht') f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * (.008 + .0012 * lv)));
      s.events.push({ type: 'hschlag', who: i, to: h.z, x: d.x, z: d.z, dmg: n });
    }
    if (h.a >= HILF.ende) h.a = 0;
  });
}
