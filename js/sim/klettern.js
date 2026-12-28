// Konter-Moment gegen Riesen (Wunsch des Besitzers): Nach perfektem Ausweichen oder perfektem Block rennt man am Riesen hoch, schlägt oben auf den Kopf ein und springt mit einem letzten Hieb ab.
// Eintrag in s.konter wie sonst auch, nur mit riese: true und den Abschnitten wait → lauf → hit → end. Gebunden ist nur der Kletterer (kontA). Der Riese steht solange still (kontD), Freunde dürfen ihn weiter schlagen.
// Hier docken später an: Boss-Phasen (nach dem letzten Hieb, siehe ABWURF) und der Team-Abschluss (ein Freund drückt mit, solange q.p === 'hit' ist).
import { set, distance, clamp, fieldOf, mult, bodyOf, LOCK } from './fight.js';
import { bossHurt, wanken } from './boss.js';
import { KONTER, KETTE, gapOf, release } from './konter.js';
import { armed } from '../data/moves.js';

// weit = so nah muss man sein, an = Anlauf, hoch = Schritte bis zum Kopf, max Treffer zu je dmg, last = letzter Hieb nach wind Schritten, stand = so viel Standkraft kostet er
// rest = Pause für den Kletterer, ruhe = so lange lässt sich der Riese nicht noch einmal besteigen (auch nicht vom Nächsten)
export const KLETTER = { weit: 6, an: 12, hoch: 20, max: 8, dmg: 34, last: 150, wind: 16, end: 46, stand: 24, rest: 480, ruhe: 780, ab: 2.6 };
export const kletterMove = (weapon, n) => armed(weapon, n ? KETTE[n - 1] : 'apunch');
const oben = d => 1.62 * d.big - 1.4, naheBei = d => .2 * d.big + .42; // Füße an der Brust, Fäuste am Kopf

export function kletterStart(s, j, i, kind) {
  const a = s.f[j], d = s.f[i], l = distance(a, d) || 1; if (s.q?.phase !== 'fight' || a.kont > 0 || d.kont > 0 || a.big || a.hp <= 0 || d.hp <= 0 || a.y > 1.2 || d.y > 1.2 || l > KLETTER.weit || ['broken', 'airhit', 'ko', 'getup', 'kontD'].includes(d.state) || s.konter.some(q => q.to === i)) return false;
  s.konter.push({ who: j, to: i, riese: true, kind, p: 'wait', t: 0, n: 0, stop: 0, mv: kind === 'evade' ? d.move : null, sf: d.sf, as: a.sf, turn: 1, ox: (a.x - d.x) / l, oz: (a.z - d.z) / l, r: l });
  for (const [f, state] of [[a, 'kontA'], [d, 'kontD']]) { f.move = null; f.buf = null; f.vx = f.vy = f.vz = 0; f.armor = f.surge = f.tell = f.lag = 0; f.tip = 0; f.jumpHit = false; set(f, state); }
  a.y = d.y = 0; a.tg = i; a.kont = KLETTER.rest; d.kont = KLETTER.ruhe; s.combo[j].hits = s.combo[j].dmg = 0; s.q.zones = s.q.zones.filter(z => !z.own); s.events.push({ type: 'konter', who: j, to: i, kind, riese: true }); return true;
}
const frei = d => { if (d.state === 'kontD') { d.cool = 34; set(d, 'idle'); } };
function hieb(s, q, dmg) {
  const a = s.f[q.who], d = s.f[q.to], end = q.p === 'end', m = kletterMove(a.weapon, end ? 0 : q.n); s.combo[q.who].t = 0; q.stop = end ? 6 : 2;
  bossHurt(s, q.who, q.to, { dmg, stop: 0 }, { who: q.who, to: q.to, x: d.x + q.ox * .3, y: 1.6 * d.big, z: d.z + q.oz * .3, move: m, power: end ? 15 : 7, limb: 'handR', konter: true, riese: true, schluss: end }, mult(a));
}
export function kletterStep(s, q) {
  const a = s.f[q.who], d = s.f[q.to], K = KLETTER; if (!q.free && (d.state !== 'kontD' || s.q.phase !== 'fight' || s.phase !== 'fight')) { release(s, q, 0, true); return frei(d); } if (q.stop > 0) { q.stop--; return; }
  q.t++; a.sf++; a.safeT = 0; if (!q.free) s.combo[q.who].t = 0; const go = p => { q.p = p; q.t = 0; a.sf = 0; }, tap = () => { if (a.tip <= 0) return false; a.tip = 0; return true; }, nah = naheBei(d), hoch = oben(d);
  if (q.p === 'wait') {
    if (q.t <= KONTER.deaf) a.tip = 0; else if (tap()) { a.buf = null; go('lauf'); s.events.push({ type: 'slip', who: q.who, to: q.to }); return; }
    if (q.t >= KONTER.wait || q.t > KONTER.deaf && (a.buf && !['punch', 'kick'].includes(a.buf) || a.jumpHit || a.blockT === 1)) { release(s, q, 0, true); return frei(d); } a.buf = null; a.jumpHit = false;
  } else if (q.p === 'lauf') {
    if (q.t <= K.an) q.r += (nah - q.r) * Math.min(1, 1.6 / (K.an - q.t + 1)); else { q.r = nah; a.y = hoch * (q.t - K.an) / K.hoch; } if (q.t >= K.an + K.hoch) { q.n = 1; go('hit'); }
  } else if (q.p === 'hit') {
    if (q.t === KONTER.blow) hieb(s, q, K.dmg); if (d.hp <= 0) return release(s, q, 0, true);
    if (q.t >= KONTER.beat && q.n < K.max && tap()) { q.n++; go('hit'); } else if (q.t > KONTER.blow + (q.n < K.max ? gapOf(q.n) : 4)) go('end');
  } else if (q.t < K.wind) a.y = hoch + 1.3 * (1 - (1 - q.t / K.wind) * (1 - q.t / K.wind));
  else if (q.t === K.wind) { // ABWURF: ab hier ist der Riese wieder frei
    q.free = true; frei(d); hieb(s, q, K.last); if (d.hp > 0) wanken(s, q.to, q.who, K.stand * (1 + .5 * (s.q.n - 1)));
  } else { const u = (q.t - K.wind) / (K.end - K.wind); q.r = nah + bodyOf(d) * .5 + K.ab * u; a.y = (hoch + 1.3) * (1 - u * u); if (q.t >= K.end) { s.konter = s.konter.filter(c => c !== q); a.buf = null; a.jumps = 2; a.y = 0; a.safe = Math.max(a.safe, LOCK.own); set(a, 'idle'); return; } }
  if (q.t === K.wind && q.p === 'end') { q.mx = d.x; q.mz = d.z; } const mx = q.mx ?? d.x, mz = q.mz ?? d.z, F = fieldOf(s); a.buf = null; if (q.p !== 'wait') { a.x = clamp(mx + q.ox * q.r, F.x); a.z = clamp(mz + q.oz * q.r, F.z); } a.fx = -q.ox; a.fz = -q.oz;
}
