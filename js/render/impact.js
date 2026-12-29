// Treffer mit Kontakt: wohin zielt ein Schlag, wie reagiert der Getroffene, und die Schlaghand (oder der Fuß) landet wirklich dort.
// Nur Optik. Ob etwas trifft, entscheidet allein die Kampflogik.
import * as THREE from 'three';
import { MOVES } from '../data/moves.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const baseOf = m => m.pose || m.base;
// Schlag: [Körperteil des Ziels, Höhe am Gelenk, Reaktion, Drehung]. Drehung: -1 bis 1, wie stark der Schlag seitlich reißt.
const HITS = {
  jab: ['hd', .08, 'kopf', .25], cross: ['hd', .07, 'kopf', -.55], hook: ['hd', .06, 'dreh', 1], upper: ['hd', .0, 'hoch', -.3], fpunch: ['hd', .04, 'dreh', -1], upunch: ['hd', .16, 'runter', -.2], bpunch: ['hd', .08, 'dreh', -1],
  kick: ['sp', .08, 'bauch', -.5], kick2: ['ch', .06, 'dreh', -.7], high: ['hd', .08, 'dreh', -1], spin: ['ch', .1, 'dreh', -1], fkick: ['sp', .1, 'bauch', 0], ukick: ['hd', .14, 'runter', 0], bkick: ['sp', .1, 'bauch', 0], knee: ['sp', .04, 'bauch', 0],
  beil: ['hd', .14, 'runter', -.2], mitte: ['hd', .07, 'kopf', -.55],
  sweep: ['kl', -.2, 'bauch', -.6], apunch: ['hd', .05, 'runter', -.3], akick: ['ch', .1, 'kopf', -.3], tornado: ['ch', .12, 'dreh', -1], throw: ['ch', 0, 'bauch', 0], rush: ['ch', .1, 'bauch', -.3], quake: ['kl', -.1, 'bauch', 0], art: ['ch', .1, 'hoch', -.4],
};
const infoOf = id => { const m = MOVES[id]; return m && (HITS[m.weapon ? baseOf(m) : id] || HITS[m.base]); };
export const reactionOf = id => { const h = infoOf(id); return h ? { kind: h[2], turn: h[3] } : { kind: 'kopf', turn: 0 }; };
// Trefferpunkt auf der Oberfläche des Gegners, von a aus gesehen
export function contact(id, a, d, out = V()) {
  const h = infoOf(id); if (!h || !d?.meshes.length) return null; const n = d.nodes[h[0]]; out.set(0, h[1], 0).applyMatrix4(n.matrixWorld);
  const from = a.root.position, dx = from.x - out.x, dz = from.z - out.z, l = Math.hypot(dx, dz) || 1, r = h[0] === 'hd' ? .1 : h[0] === 'kl' ? .06 : .14; out.x += dx / l * r; out.z += dz / l * r; return out;
}

const s = V(), e = V(), t = V(), dir = V(), pole = V(), u = V(), w = V(), inv = new THREE.Matrix4(), q = Q(), qs = Q(), qe = Q();
// Zwei Gelenke so drehen, dass das Ende bei goal (Welt) landet. tip = Punkt am letzten Gelenk, der treffen soll. Die Drehung um die eigene Achse bleibt.
function bend(par, S, E, H, tip, goal, k) {
  inv.copy(par.matrixWorld).invert(); s.copy(S.position); e.setFromMatrixPosition(E.matrixWorld).applyMatrix4(inv); t.copy(tip).applyMatrix4(H.matrixWorld).applyMatrix4(inv);
  const l1 = e.distanceTo(s), l2 = t.distanceTo(e), old = u.copy(e).sub(s).clone().normalize(), fore = w.copy(t).sub(e).clone().normalize(); goal = goal.clone().applyMatrix4(inv); t.lerp(goal, k);
  dir.copy(t).sub(s); const d = Math.min(l1 + l2 - .002, Math.max(Math.abs(l1 - l2) + .02, dir.length())); dir.normalize();
  pole.copy(e).sub(s); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(-.3, -1, 0).addScaledVector(dir, dir.y + .3 * dir.x); pole.normalize();
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), si = Math.sqrt(1 - c * c); u.copy(dir).multiplyScalar(c).addScaledVector(pole, si); w.copy(dir).multiplyScalar(d).addScaledVector(u, -l1).normalize();
  qs.copy(S.quaternion); qe.copy(qs).multiply(E.quaternion); S.quaternion.premultiply(q.setFromUnitVectors(old, u)); qe.premultiply(q.setFromUnitVectors(fore, w)); E.quaternion.copy(q.copy(S.quaternion).invert().multiply(qe)); S.updateMatrixWorld(true);
}
const FIST = new THREE.Vector3(0, -.09, 0), GLOVE = new THREE.Vector3(0, -.16, 0), SOLE = new THREE.Vector3(.06, -.07, 0), INSTEP = new THREE.Vector3(.08, -.02, 0), ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const STOMP = new Set(['fkick', 'bkick', 'ukick']), LIMBS = { handL: ['ch', 'sl', 'el', 'handL'], handR: ['ch', 'sr', 'er', 'handR'], footR: ['pel', 'hr', 'kr', 'ar'] };
const goal = V(), now = V(), USED = new Map(); // welche Hand ein Schlag je Kampfstil benutzt, beim ersten Mal gemessen

export const EDGE = { schwert: [.35, 1.1], hammer: [.5, .86], stab: [.45, .98] }; // Klinge oder Kopf der Waffe: von wo bis wo (Meter)
const b0 = V(), b1 = V(), tipW = V();
export class Strike {
  constructor() { this.hold = null; this.scaled = null; this.arm = null; this.pts = []; this.on = 0; this.lastT = -1; }
  // Treffer gelandet: ab jetzt bleibt die Faust an dieser Stelle, auch wenn der Kopf schon wegfliegt
  land(p) { this.hold = p.clone(); }
  // Läuft nach allen anderen Bewegungen. foe = Figur des Gegners oder null
  update(view, f, foe, time) {
    const N = view.nodes; if (this.scaled) { N[this.scaled].scale.setScalar(1); this.scaled = null; } this.limb = null;
    if (f.state !== 'attack') { this.hold = this.arm = null; return; } const m = MOVES[f.move]; if (EDGE[m.weapon] && m.limb !== 'footR') { this.blade(view, f, foe, time, m); return; } const free = !m.weapon || m.weapon === 'faust' || m.weapon === 'box'; if (this.move !== f.move || time < this.lastT) { this.hold = null; this.arm = null; } this.move = f.move; this.lastT = time; if (!free || (m.cost || m.art) && !['faust', 'box'].includes(f.weapon) || m.round || m.fx || m.hop || m.grab || !m.limb) return;
    const id = m.weapon ? m.base : f.move, end = m.start + m.active, power = m.knock || m.launch ? 1 : .6;
    // Je nach Kampfstil schlägt mal die eine, mal die andere Hand: im Moment des Treffers zählt die, die näher am Ziel ist
    const key = (view.look?.art || '') + f.move; if (m.limb !== 'footR') this.arm ||= USED.get(key); else this.arm = m.limb; if (!this.arm && time < m.start - .8) return;
    if (!this.arm && foe && contact(f.move, view, foe, goal)) { const [a, b] = ['handL', 'handR'].map(n => now.setFromMatrixPosition(N[n].matrixWorld).distanceTo(goal)); this.arm = Math.abs(a - b) < .12 ? m.limb : a < b ? 'handL' : 'handR'; if (Math.min(a, b) < .8) USED.set(key, this.arm); }
    const L = LIMBS[this.arm || m.limb]; this.limb = L[3]; this.live = time > m.start * .45 && time < end + 3; this.power = power;
    // Im Moment des Treffers wird die Faust (oder der Fuß) kurz größer, wie im Zeichentrick
    const big = 1 + .2 * power * ss(m.start - 2.5, m.start, time) * (1 - ss(end, end + 6, time)); if (big > 1.004 && id !== 'knee') { N[L[3]].scale.setScalar(big); this.scaled = L[3]; N[L[3]].updateMatrixWorld(true); }
    if (id === 'knee') return; const k = ss(m.start - 3.5, m.start, time) * (1 - ss(end + 1, end + 7, time)); if (k < .01 || !this.hold && !foe) return;
    if (this.hold) goal.copy(this.hold); else if (!contact(f.move, view, foe, goal)) return; const tip = m.limb === 'footR' ? STOMP.has(id) ? SOLE : INSTEP : view.look?.figur === 'boxer' ? GLOVE : FIST; now.copy(tip).applyMatrix4(N[L[3]].matrixWorld);
    const far = now.distanceTo(goal), dx = goal.x - view.root.position.x, dz = goal.z - view.root.position.z; if (dx * f.fx + dz * f.fz < .15) return; const amount = k * (1 - ss(m.limb === 'footR' ? 1.2 : 1, m.limb === 'footR' ? 1.6 : 1.35, far)); if (amount > .01) bend(N[L[0]], N[L[1]], N[L[2]], N[L[3]], tip, goal, amount);
  }
  // Waffen: die Klinge (der Hammerkopf, das Stabende) landet genau am Trefferpunkt. Der Punkt der Klinge, der ihm am nächsten kommt, wird hingeführt, die zweite Hand folgt danach.
  blade(view, f, foe, time, m) {
    const N = view.nodes; if (this.move !== f.move || time < this.lastT) this.hold = null; this.move = f.move; this.lastT = time; this.arm = null; if (m.round || m.hop || m.grab || m.cost || m.art) return;
    const end = m.start + m.active, k = ss(m.start - 3, m.start, time) * (1 - ss(end + 1, end + 6, time)); if (k < .01) return; if (this.hold) goal.copy(this.hold); else if (!foe || !contact(f.move, view, foe, goal)) return;
    if ((goal.x - view.root.position.x) * f.fx + (goal.z - view.root.position.z) * f.fz < .2) return; const E = EDGE[m.weapon], W = N.wp.matrixWorld; b0.set(E[0], 0, 0).applyMatrix4(W); b1.set(E[1], 0, 0).applyMatrix4(W).sub(b0); const u = Math.max(0, Math.min(1, now.copy(goal).sub(b0).dot(b1) / b1.lengthSq())); tipW.copy(b0).addScaledVector(b1, u);
    const amount = k * (this.hold ? 1 - ss(1.25, 1.7, tipW.distanceTo(goal)) : 1 - ss(.55, .95, tipW.distanceTo(goal))); // getroffen: im Moment des Treffers steckt die Klinge im Ziel, danach schwingt sie durch
    if (amount > .01) bend(N.ch, N.sr, N.er, N.handR, now.copy(tipW).applyMatrix4(inv.copy(N.handR.matrixWorld).invert()).clone(), goal, amount);
  }
}
