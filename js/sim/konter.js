// Konter-Moment (Wunsch des Besitzers): Nach perfektem Ausweichen oder perfektem Block bleibt die Zeit für diese beiden fast stehen. Tippt er jetzt Schlag,
// gleitet er am Gegner vorbei und schlägt eine lange Folge. Wie lang sie wird, hängt nur davon ab, wie schnell er weiter tippt.
// Die Zeitlupe gibt es nur für die zwei Beteiligten (Zustände kontA und kontD, Liste s.konter). Alle anderen kämpfen in normalem Tempo weiter, auch online.
import { MOVES, armed } from '../data/moves.js';
import { set, distance, clamp, fieldOf, mult, koScore, disarm, HURT_ENERGY, MAX_ENERGY, LOCK } from './fight.js';
import { raus, inStadt } from './welt.js';
import { kletterStep } from './klettern.js';

// wait = so lange steht das Angebot, deaf = Tipper davor zählen nicht (wer nur wild drückt), slip = Schritte um den Gegner herum, blow = vom Ansatz bis zum Treffer, beat = frühestens danach der nächste
// gap = so lange nach einem Treffer darf der nächste Tipper dauern, less = je Treffer kürzer, min = am Ende. max = Treffer vor dem Schlusshieb
// dmg je Treffer und last für den Schlusshieb gelten für jede Waffe gleich: nur Tippen zählt. rest = Pause, bis derselbe Kämpfer wieder einen Konter-Moment bekommt
export const KONTER = { wait: 58, deaf: 7, slip: 11, blow: 5, beat: 8, gap: 26, less: 2.3, min: 2, max: 12, dmg: 13, last: 54, wind: 15, end: 36, rest: 300, near: .92 };
export const KETTE = ['jab', 'cross', 'knee', 'bpunch', 'cross', 'kick2', 'fpunch', 'cross', 'knee', 'jab', 'cross', 'kick2'];
// Jede Waffe hat ihren eigenen Schlusshieb (Wunsch des Besitzers), alle gleich stark: Name, Schlag, dann wie hoch und wie weit der Gegner fliegt. ab = so weit steht man dabei weg. Haltung dazu: SCHLUSSBILD in poses.js
export const SCHLUSS = {
  faust: { name: 'Raketenhaken', move: 'upper', hoch: .165, weit: .035 }, box: { name: 'Gong-Haken', move: 'hook', hoch: .075, weit: .115 }, schwert: { name: 'Sichelschnitt', move: 'cross', hoch: .1, weit: .085 },
  hammer: { name: 'Abrissschlag', move: 'hook', hoch: .135, weit: .02 }, stab: { name: 'Windmühle', move: 'hook', hoch: .12, weit: .07 }, bogen: { name: 'Punktschuss', move: 'hook', hoch: .085, weit: .12, ab: 1.5 },
};
export const schlussOf = weapon => SCHLUSS[weapon] || SCHLUSS.faust;
export const konterOf = (s, i) => s.konter.find(q => q.who === i || q.to === i && !q.free) || null; // free: Schlusshieb ist raus, der Gegner fliegt schon wieder ganz normal
export const gapOf = n => Math.max(KONTER.min, KONTER.gap - KONTER.less * n);
export const kontMove = (weapon, n) => armed(weapon, n > KONTER.max || n < 1 ? schlussOf(weapon).move : KETTE[n - 1]);

// j hat den Angriff von i perfekt abgewehrt. kind: 'evade' oder 'parry'. false = kein Konter-Moment, dann gilt nur das normale Taumeln
export function konterStart(s, j, i, kind) {
  const a = s.f[j], d = s.f[i]; if (s.phase !== 'fight' || a.kont > 0 || a.big || d.big || a.bag || d.bag || a.shell || d.shell || a.hp <= 0 || d.hp <= 0 || Math.abs(a.y - d.y) > 1.2) return false;
  const dx = a.x - d.x, dz = a.z - d.z, l = Math.sqrt(dx * dx + dz * dz) || 1; if (l > 3) return false;
  s.konter.push({ who: j, to: i, kind, p: 'wait', t: 0, n: 0, stop: 0, mv: kind === 'evade' ? d.move : null, sf: d.sf, as: a.sf, turn: a.stun === 2 ? -1 : 1, ox: dx / l, oz: dz / l, r: l });
  if (MOVES[d.move]?.art) d.power = 0; // der Waffen-Spezial ging daneben, die Aura ist trotzdem weg
  for (const [f, state] of [[a, 'kontA'], [d, 'kontD']]) { f.move = null; f.buf = null; f.vx = f.vy = f.vz = 0; f.armor = f.surge = f.tell = 0; f.tip = 0; f.jumpHit = false; set(f, state); }
  a.tg = i; d.by = j; a.kont = KONTER.rest; s.combo[j].hits = s.combo[j].dmg = 0; s.events.push({ type: 'konter', who: j, to: i, kind }); return true;
}
export function release(s, q, stun) { // vorbei, ohne Schlusshieb: der Gegner steht noch kurz offen
  const a = s.f[q.who], d = s.f[q.to]; s.konter = s.konter.filter(c => c !== q); a.jumps = d.jumps = 2;
  set(a, a.y > 0 ? a.flying ? 'fly' : 'jump' : 'idle'); if (q.riese) return; /* den Riesen regelt klettern.js */ if (d.y > 0) set(d, d.flying ? 'fly' : 'jump'); else { d.stun = stun; d.hitLevel = 'high'; set(d, stun ? 'hit' : 'idle'); }
}
function blow(s, q, base, end) {
  const a = s.f[q.who], d = s.f[q.to], c = s.combo[q.who], st = s.st[q.who], m = kontMove(a.weapon, end ? 0 : q.n), M = MOVES[m], dmg = Math.round(base * mult(a)); c.hits++; c.dmg += dmg; c.last = dmg; c.t = 0; st.hits++; st.dmg += dmg; st.best = Math.max(st.best, c.hits); s.st[q.to].took += dmg;
  d.hp = Math.max(end ? 0 : 1, d.hp - dmg); d.safeT = 0; d.hitLevel = M.y[1] < 1.4 ? 'low' : 'high'; d.fx = -a.fx; d.fz = -a.fz; if (s.free) d.mad = 240; a.energy = Math.min(MAX_ENERGY, a.energy + HURT_ENERGY); d.energy = Math.min(MAX_ENERGY, d.energy + 2);
  const ko = d.hp <= 0; if (ko) koScore(s, q.to); q.stop = end ? 7 : 2;
  s.events.push({ type: 'hit', who: q.who, to: q.to, x: d.x - a.fx * .16, y: d.y + (M.y[0] + M.y[1]) / 2, z: d.z - a.fz * .16, move: m, power: end ? 13 : 6, limb: M.limb, dmg, combo: c.hits, ko, konter: true, schluss: !!end });
}
export function konterStep(s, q) {
  if (q.riese) return kletterStep(s, q);
  const a = s.f[q.who], d = s.f[q.to], K = KONTER; if (s.phase !== 'fight' && q.p !== 'end') return release(s, q, 0); if (q.stop > 0) { q.stop--; return; }
  q.t++; a.sf++; if (!q.free) d.sf++; a.safeT = d.safeT = 0; s.combo[q.who].t = 0;
  const go = p => { q.p = p; q.t = 0; a.sf = 0; }, tap = () => { if (a.tip <= 0) return false; a.tip = 0; return true; };
  const spin = k => { const x = q.ox - q.oz * k * q.turn, z = q.oz + q.ox * k * q.turn, l = Math.sqrt(x * x + z * z); q.ox = x / l; q.oz = z / l; }; // um den Gegner herum, ohne sin und cos
  if (q.p === 'wait') {
    if (q.t <= K.deaf) a.tip = 0; else if (tap()) { a.buf = null; go('slip'); s.events.push({ type: 'slip', who: q.who, to: q.to }); return; }
    if (q.t > K.deaf && (a.buf && !['punch', 'kick'].includes(a.buf) || a.jumpHit || a.blockT === 1)) return release(s, q, 30); // etwas anderes gedrückt: sofort normal weiter
    a.buf = d.buf = null; a.jumpHit = d.jumpHit = false; spin(.006);
    if (q.kind === 'parry' && q.t <= 10 && q.r < 1.9) { const F = fieldOf(s), v = .055 * (1 - q.t / 11); d.x = clamp(d.x - q.ox * v, F.x); d.z = clamp(d.z - q.oz * v, F.z); if (inStadt(s)) raus(d, undefined, s.q.offen); q.r += v; } /* der Block schlägt ihn sichtbar zurück */
    if (q.t >= K.wait) return release(s, q, 22);
  } else if (q.p === 'slip') { spin(.25); if (q.t >= K.slip) { q.n = 1; go('hit'); } }
  else if (q.p === 'hit') {
    if (q.n % 3 === 1 && q.n > 1 && q.t < K.blow) spin(.26); // alle paar Treffer die Seite wechseln
    if (q.t === K.blow) blow(s, q, K.dmg);
    if (q.t >= K.beat && q.n < K.max && tap()) { q.n++; go('hit'); }
    else if (q.t > K.blow + (q.n < K.max ? gapOf(q.n) : 4)) { go('end'); }
  } else if (q.t === K.wind) { // Schlusshieb: der Gegner fliegt weg, danach schützt ihn das Aufstehen
    disarm(s, q.to); blow(s, q, K.last, true); d.taken = 99; d.juggle = 3; d.flying = false; d.y = Math.max(d.y, .001); const S = schlussOf(a.weapon); d.vy = S.hoch; d.vx = a.fx * S.weit; d.vz = a.fz * S.weit; set(d, 'airhit'); q.free = true;
  } else if (q.t >= K.end) { s.konter = s.konter.filter(c => c !== q); a.buf = null; a.jumps = 2; a.safe = Math.max(a.safe, LOCK.own); set(a, a.y > 0 ? a.flying ? 'fly' : 'jump' : 'idle'); return; }
  if (q.p !== 'end' || !q.free) { // Platz neben dem Gegner halten
    d.buf = null; if (q.p !== 'wait') { q.r += ((q.p === 'end' && schlussOf(a.weapon).ab || K.near) - q.r) * .25; a.y += (d.y - a.y) * .2; if (a.y < .02) a.y = 0; } else if (q.r > 1.5) q.r -= .01;
    a.x = clamp(d.x + q.ox * q.r, fieldOf(s).x); a.z = clamp(d.z + q.oz * q.r, fieldOf(s).z); if (inStadt(s)) raus(a, undefined, s.q.offen);
    const dx = d.x - a.x, dz = d.z - a.z, l = Math.sqrt(dx * dx + dz * dz); if (l > .1) { a.fx = dx / l; a.fz = dz / l; }
  }
}
