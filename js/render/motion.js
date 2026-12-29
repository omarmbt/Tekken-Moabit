// Bewegung mit Gewicht. Drei Bausteine, die über die Haltungen aus poses.js gelegt werden:
// 1. Übergänge mit Schwung: beim Wechsel der Haltung läuft die alte Bewegung weich aus, statt abzubrechen.
// 2. Fester Stand: Füße bleiben am Boden stehen und machen echte Schritte, sobald der Körper zu weit weg ist.
// 3. Federn: Treffer und Tempowechsel schwingen durch Rücken und Kopf nach.
import * as THREE from 'three';
import { J, SIZE, OX, RY } from './poses.js';
import { MOVES } from '../data/moves.js';
import { GROUND } from './crater.js';

const DOWN = new THREE.Vector3(0, -1, 0), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const STAND = new Set(['idle', 'walk', 'block', 'bstun', 'hit', 'attack', 'broken', 'shoot', 'duel', 'throwA', 'hero', 'win', 'crew', 'crouchidle']);
const LOOK = { idle: .6, walk: .6, block: .4, attack: .3, shoot: .5, run: .5, duel: .6, throwA: .4 };
const h = V(), k = V(), a = V(), t = V(), dir = V(), pole = V(), nk = V(), o1 = V(), o2 = V(), q0 = Q(), q1 = Q(), q2 = Q(), q3 = Q(), qa = Q(), inv = new THREE.Matrix4(), m = new THREE.Matrix4(), one = V();
const LOOKQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.17, .03)), smooth = u => u * u * (3 - 2 * u), ONE = Q();

export class Motion {
  constructor() { this.off = new Float32Array(SIZE); this.vel = new Float32Array(SIZE); this.prev = new Float32Array(SIZE); this.pt = new Float32Array(SIZE); this.w = 9; this.foot = [0, 1].map(() => ({ x: 0, z: 0, w: 0, u: 1, dur: .15, fx: 0, fz: 0, up: 0 })); this.drop = 0; this.sx = 0; this.sz = 0; this.px = null; this.vx = this.vz = 0; this.bend = [0, 0]; this.twist = [0, 0]; this.lean = [0, 0]; this.roll = [0, 0]; }

  // Haltung c auf target führen. fresh = neuer Zustand, len = Länge des Übergangs in Schritten
  blend(c, target, fresh, len, dt) {
    const { off, vel, prev, pt } = this, d = dt * 60; if (dt > .5) { off.fill(0); vel.fill(0); c.set(target); prev.set(target); pt.set(target); return; }
    if (fresh) { this.w = 4.6 / len; for (let i = 0; i < SIZE; i++) { let x = c[i] - target[i]; if (i === RY || i === J.pel + 2) x -= 360 * Math.round(x / 360); off[i] = x; vel[i] = Math.max(-9, Math.min(9, vel[i])) * .6; } }
    const w = this.w, e = Math.exp(-w * d); // kritisch gedämpfte Feder: kommt weich an, ohne zu ruckeln
    for (let i = 0; i < SIZE; i++) { const x = off[i], v = fresh ? vel[i] : this.ov?.[i] || 0, b = v + w * x; off[i] = (x + b * d) * e; (this.ov ||= new Float32Array(SIZE))[i] = (v - w * b * d) * e; const n = target[i] + off[i]; if (d > 0) vel[i] = (n - c[i]) / d; c[i] = n; }
  }
  // Stoß durch den Körper, power 0 bis 20, back = nach hinten (hoher Treffer) oder nach vorn zusammenklappen
  jolt(power, back) { const p = Math.min(1.6, .35 + power * .07); this.bend[1] += (back ? 1 : -1) * p * 190; this.twist[1] += (Math.random() - .5) * p * 260; }
  // Rückstoß im Schlagenden: der Körper legt sich in den Treffer
  drive(power, turn) { this.bend[1] -= Math.min(16, power) * 9; this.twist[1] += turn * Math.min(16, power) * 11; }
  spring(s, goal, w, z, dt) { for (let n = Math.max(1, Math.ceil(dt * 120)), d = dt / n; n--;) { s[1] += (w * w * (goal - s[0]) - 2 * z * w * s[1]) * d; s[0] += s[1] * d; } return s[0]; }
  // Nachschwingen auf die fertige Haltung legen
  sway(c, f, L, dt) {
    if (dt > .2) return; const sp = Math.min(1, Math.hypot(f.vx, f.vz) / .06), b = this.spring(this.bend, 0, 17, .32, dt), y = this.spring(this.twist, 0, 15, .35, dt), l = this.spring(this.lean, f.state === 'walk' ? L.f * sp * 9 : 0, 11, .42, dt), r = this.spring(this.roll, f.state === 'walk' ? L.l * sp * 7 : 0, 11, .42, dt);
    c[J.sp + 2] += b * .35 - l * .6; c[J.ch + 2] += b * .45 - l * .3; c[J.hd + 2] += b * .7 + l * .6; c[J.sp + 1] += y * .4; c[J.ch + 1] += y * .5; c[J.hd + 1] -= y * .3; c[J.sp] += r; c[J.hd] -= r * .7;
  }

  // Beine: Füße stehen fest, Knie und Hüfte richten sich danach
  legs(view, f, p, dt) {
    const { thigh: THIGH, shin: SHIN } = view.len, REACH = THIGH + SHIN - .008, N = view.nodes, root = view.root, big = dt > .2, d = Math.max(dt, 1e-5), tall = view.tall, G_ = view.look.big || 1; /* Riesen machen große, langsamere Schritte */ inv.copy(root.matrixWorld).invert();
    if (this.px !== null && dt > 0 && !big) { const e = 1 - Math.exp(-dt * 18); this.vx += ((p.x - this.px) / d - this.vx) * e; this.vz += ((p.z - this.pz) / d - this.vz) * e; } if (big) this.vx = this.vz = 0; this.px = p.x; this.pz = p.z;
    const speed = Math.hypot(this.vx, this.vz), stand = p.y < .02 && STAND.has(f.state) && !f.tilt && !f.salto && !f.sprung, M = f.state === 'attack' ? MOVES[f.move] : null, end = M ? M.start + M.active + 7 : 0, air = p.y > .3;
    const legs = [['hl', 'kl', 'al'], ['hr', 'kr', 'ar']], fk = []; const dreh = view.body.rotation.y, wirbel = !big && Math.abs(dreh - (this.dreh ?? dreh)) / d > 5; this.dreh = dreh; // dreht sich der Körper schnell, dürfen die Füße nicht stehen bleiben, sonst verknoten sich die Beine
    for (let i = 0; i < 2; i++) {
      const F = this.foot[i], A = N[legs[i][2]].getWorldPosition(V()), kicks = M && M.limb === 'footR' && i === 1 && f.sf < end, want = stand && !kicks && !wirbel ? 1 : 0; fk.push(A);
      if (F.w < .04 && want || big || Math.hypot(A.x - F.x, A.z - F.z) > 1.1 * G_) { F.x = A.x; F.z = A.z; F.u = 1; }
      F.w += (want - F.w) * (big ? 1 : 1 - Math.exp(-dt * (want ? 16 : wirbel ? 60 : 26))); F.up = 0; F.want = want;
    }
    for (let i = 0; i < 2 && dt > 0; i++) {
      const F = this.foot[i], G = this.foot[1 - i], A = fk[i]; if (!F.want) continue; const err = Math.hypot(A.x - F.x, A.z - F.z);
      if (F.u >= 1) { const lim = (M ? .09 : speed > .4 ? .12 : f.state === 'idle' ? .07 : .10) * G_, later = Math.hypot(fk[1 - i].x - G.x, fk[1 - i].z - G.z) > err + .02 && G.want; if (err > lim && (G.u >= 1 && !later || err > .42 * G_)) { F.u = 0; F.fx = F.x; F.fz = F.z; F.err = err; F.dur = (M ? .085 : Math.max(.115, .21 - speed * .035)) * Math.sqrt(G_); } }
      if (F.u < 1) { F.u = Math.min(1, F.u + dt / F.dur); const lead = F.dur * (1 - F.u) + (speed > .4 ? F.dur * .55 : 0), s = smooth(F.u); F.x = F.fx + (A.x + this.vx * lead - F.fx) * s; F.z = F.fz + (A.z + this.vz * lead - F.fz) * s; F.up = Math.sin(Math.PI * F.u) * (.035 + .11 * Math.min(1, F.err * 1.6)) * G_; }
    }
    // Hüfte so weit senken, dass beide Füße den Boden erreichen
    let need = 0; const T = [], here = GROUND.at(p.x, p.z); // am Hang eines Kraters steht jeder Fuß auf seiner eigenen Höhe
    for (let i = 0; i < 2; i++) { const F = this.foot[i]; a.copy(fk[i]).applyMatrix4(inv); F.low = Math.max(-.3, Math.min(.3, GROUND.at(F.x, F.z) - here)); t.set(F.x, fk[i].y + F.up - F.low, F.z).applyMatrix4(inv); T.push(t.clone().sub(a).multiplyScalar(F.w).add(a)); h.setFromMatrixPosition(m.multiplyMatrices(inv, N[legs[i][0]].matrixWorld)); const dx = T[i].x - h.x, dz = T[i].z - h.z, flat = Math.min(REACH * .97, Math.hypot(dx, dz)); need = Math.max(need, (h.y - T[i].y - Math.sqrt(REACH * REACH - flat * flat)) * F.w); }
    this.drop += (Math.min(.26 + Math.max(0, this.foot[0].low, this.foot[1].low) * .5, Math.max(0, need)) - this.drop) * (big ? 1 : 1 - Math.exp(-dt * 24)); const both = Math.min(this.foot[0].w, this.foot[1].w);
    const mx = ((T[0].x + T[1].x) / 2 - (o1.copy(fk[0]).applyMatrix4(inv).x + o2.copy(fk[1]).applyMatrix4(inv).x) / 2) * both, mz = ((T[0].z + T[1].z) / 2 - (o1.z + o2.z) / 2) * both, e = big ? 1 : 1 - Math.exp(-dt * 12); this.sx += (mx * .3 - this.sx) * e; this.sz += (mz * .3 - this.sz) * e;
    view.body.position.set(this.sx, view.body.position.y - this.drop, this.sz); root.updateMatrixWorld(true);
    if (this.foot[0].w + this.foot[1].w < .02) return;
    m.multiplyMatrices(inv, N.pel.matrixWorld).decompose(o1, q0, one); const pq = q0.clone().invert();
    for (let i = 0; i < 2; i++) {
      const F = this.foot[i]; if (F.w < .02) continue; const [H, K, A] = legs[i].map(n => N[n]);
      m.multiplyMatrices(inv, H.matrixWorld).decompose(h, q1, one); m.multiplyMatrices(inv, K.matrixWorld).decompose(k, q2, one); m.multiplyMatrices(inv, A.matrixWorld).decompose(a, qa, one); t.copy(T[i]);
      dir.copy(t).sub(h); const len = Math.min(REACH, Math.max(.2, dir.length())); dir.normalize(); t.copy(h).addScaledVector(dir, len);
      pole.copy(k).sub(h).addScaledVector(o2.copy(a).sub(h).normalize(), -k.clone().sub(h).dot(o2)); pole.x += .05; pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const c = Math.max(-1, Math.min(1, (THIGH * THIGH + len * len - SHIN * SHIN) / (2 * THIGH * len))); nk.copy(h).addScaledVector(dir, THIGH * c).addScaledVector(pole, THIGH * Math.sqrt(1 - c * c));
      o1.copy(DOWN).applyQuaternion(q1); o2.copy(nk).sub(h).normalize(); q1.premultiply(q3.setFromUnitVectors(o1, o2)); H.quaternion.copy(pq).multiply(q1);
      o1.copy(DOWN).applyQuaternion(q2); o2.copy(t).sub(nk).normalize(); q2.premultiply(q3.setFromUnitVectors(o1, o2)); K.quaternion.copy(q1).invert().multiply(q2);
      if (F.up > 0) qa.multiply(q3.setFromAxisAngle(o1.set(0, 0, 1), -Math.sin(Math.PI * F.u) * .45 + (F.u > .6 ? Math.sin((F.u - .6) / .4 * Math.PI) * .22 : 0))); const gx = GROUND.at(F.x + .06, F.z) - GROUND.at(F.x - .06, F.z), gz = GROUND.at(F.x, F.z + .06) - GROUND.at(F.x, F.z - .06); if (gx || gz) { o1.set(Math.max(-.6, Math.min(.6, gx / .12)), 1, Math.max(-.6, Math.min(.6, gz / .12))).transformDirection(inv); qa.premultiply(q3.setFromUnitVectors(o2.set(0, 1, 0), o1).slerp(ONE, 1 - F.w)); } /* Sohle liegt am Hang an */ A.quaternion.copy(q2).invert().multiply(qa);
    }
    root.updateMatrixWorld(true);
  }
  // Der Kopf bleibt beim Gegner, auch wenn sich der Rumpf dreht
  gaze(view, f, dt) { const g = LOOK[f.state] || 0; this.g = (this.g || 0) + (g - (this.g || 0)) * (dt > .2 ? 1 : 1 - Math.exp(-dt * 10)); if (this.g < .02) return; const N = view.nodes; inv.copy(view.root.matrixWorld).invert(); m.multiplyMatrices(inv, N.ch.matrixWorld).decompose(o1, q0, one); q1.copy(q0).invert().multiply(LOOKQ); N.hd.quaternion.slerp(q1, this.g); N.hd.updateMatrixWorld(true); }
}
void OX;
