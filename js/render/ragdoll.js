// Fallende und liegende Figuren: das Skelett folgt der Schwerkraft statt einer festen Haltung.
// 16 Punkte an den Gelenken hängen mit festen Abständen zusammen, Knie und Ellbogen knicken nur in die richtige Richtung.
// Die Hüfte folgt der Kampflogik, damit Treffer online bei beiden gleich sitzen. Alles andere schwingt frei. Nur Optik.
import * as THREE from 'three';
import { GROUND } from './crater.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4();
const PTS = { pel: ['pel', 0, .13], ch: ['ch', 0, .12], neck: ['hd', 0, .11], head: ['hd', .14, .115], sl: ['sl', 0, .09], el: ['el', 0, .05], hL: ['handL', -.06, .055], sr: ['sr', 0, .09], er: ['er', 0, .05], hR: ['handR', -.06, .055], hl: ['hl', 0, .1], kl: ['kl', 0, .065], al: ['al', 0, .085], hr: ['hr', 0, .1], kr: ['kr', 0, .065], ar: ['ar', 0, .085] };
const NAMES = Object.keys(PTS), IX = Object.fromEntries(NAMES.map((n, i) => [n, i])), N = NAMES.length;
const BONES = [['pel', 'ch'], ['ch', 'neck'], ['neck', 'head'], ['ch', 'sl'], ['ch', 'sr'], ['neck', 'sl'], ['neck', 'sr'], ['sl', 'sr'], ['pel', 'hl'], ['pel', 'hr'], ['hl', 'hr'], ['ch', 'hl'], ['ch', 'hr'], ['sl', 'el'], ['el', 'hL'], ['sr', 'er'], ['er', 'hR'], ['hl', 'kl'], ['kl', 'al'], ['hr', 'kr'], ['kr', 'ar']].map(([a, b]) => [IX[a], IX[b]]);
// Mindestabstände: Rücken, Hals, Arme und Beine falten sich nicht ganz zusammen, Beine und Arme nicht durch den Körper
const FAR = [['pel', 'neck', .9, 'ch'], ['ch', 'head', .86, 'neck'], ['sl', 'hL', .42, 'el'], ['sr', 'hR', .42, 'er'], ['hl', 'al', .5, 'kl'], ['hr', 'ar', .5, 'kr']].map(([a, b, k, m]) => [IX[a], IX[b], k, IX[m]]), CLEAR = [['kl', 'kr', .15], ['al', 'ar', .14], ['hL', 'ch', .17], ['hR', 'ch', .17], ['el', 'ch', .2], ['er', 'ch', .2], ['hL', 'head', .16], ['hR', 'head', .16], ['kl', 'ch', .34], ['kr', 'ch', .34]].map(([a, b, d]) => [IX[a], IX[b], d]);
const LIMP = new Set(['airhit', 'down', 'ko']), STEP = 1 / 120, GRAV = 21, a = V(), b = V(), c = V(), up = V(), side = V(), front = V(), inv = M4(), m = M4(), q = Q(), qb = Q();
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z)), FOOT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.42);

export class Ragdoll {
  constructor() { this.p = Array.from({ length: N }, V); this.o = Array.from({ length: N }, V); this.now = Array.from({ length: N }, V); this.was = Array.from({ length: N }, V); this.len = new Float32Array(BONES.length); this.w = 0; this.on = false; this.acc = 0; this.lastT = -1; this.g = GRAV; this.fly = false; }
  get busy() { return this.w > .02; }
  read(view) { [this.now, this.was] = [this.was, this.now]; NAMES.forEach((n, i) => { const [bone, y] = PTS[n]; this.now[i].set(0, y, 0).applyMatrix4(view.nodes[bone].matrixWorld); }); }
  // Von der laufenden Bewegung übernehmen: gleiche Lage, gleicher Schwung, dazu der Stoß des Treffers
  begin(f, dt) {
    const s = STEP / Math.max(dt, 1 / 120); for (let i = 0; i < N; i++) { this.p[i].copy(this.now[i]); this.o[i].copy(this.now[i]).addScaledVector(a.copy(this.now[i]).sub(this.was[i]).clampLength(0, .12), -s); }
    BONES.forEach(([x, y], i) => { this.len[i] = this.p[x].distanceTo(this.p[y]); }); this.on = true; this.acc = 0;
  }
  push(f) { // Stoß: hoher Treffer reißt den Kopf mit, tiefer die Beine
    const v = Math.hypot(f.vx, f.vz) || 1, x = f.vx / v, z = f.vz / v, low = f.hitLevel === 'low', k = Math.min(1.4, .7 + v * 8) * (f.vy > .11 ? .62 : 1), hit = (n, s, y, t = 0) => { this.o[IX[n]].x -= (x * s - z * t) * k * STEP; this.o[IX[n]].z -= (z * s + x * t) * k * STEP; this.o[IX[n]].y -= y * k * STEP; }, r = (Math.random() - .5) * 2.4;
    if (low) { for (const n of ['al', 'ar']) hit(n, -3.4, 2.2, r); for (const n of ['kl', 'kr']) hit(n, -1.8, 1.4); hit('neck', 1.6, 0); hit('head', 2, 0); } else { hit('head', 5, .8, r); hit('neck', 3.6, .6, r * .5); hit('sl', 2.8 + r, .4); hit('sr', 2.8 - r, .4); for (const n of ['hL', 'hR']) hit(n, .6, 2.6, r); for (const n of ['al', 'ar']) hit(n, -1.4, 1.2 + Math.random()); }
  }
  near(i, j, d, only) { const A = this.p[i], B = this.p[j]; a.copy(B).sub(A); const l = a.length() || 1e-5; if (only && l >= d) return; a.multiplyScalar((l - d) / l * .5); if (i === 0) B.addScaledVector(a, -2); else if (j === 0) A.addScaledVector(a, 2); else { A.add(a); B.sub(a); } }
  sim(hip) {
    const { p, o } = this;
    for (let i = 1; i < N; i++) { const P = p[i], O = o[i], r = PTS[NAMES[i]][2], down = P.y < r + .012 - GROUND.at(P.x, P.z), k = down ? .80 : .994; a.copy(P).sub(O).clampLength(0, .1); O.copy(P); P.x += a.x * k; P.z += a.z * k; P.y += a.y * .994 - this.g * STEP * STEP; }
    o[0].copy(p[0]); p[0].lerp(hip, .35);
    for (let n = 0; n < 7; n++) {
      BONES.forEach(([x, y], i) => this.near(x, y, this.len[i])); for (const [x, y, k, mid] of FAR) this.near(x, y, k * (p[x].distanceTo(p[mid]) + p[y].distanceTo(p[mid])), true); for (const [x, y, d] of CLEAR) this.near(x, y, d, true);
      // Knie nach vorn, Ellbogen nach hinten
      up.copy(p[1]).sub(p[0]).normalize(); side.copy(p[IX.hr]).sub(p[IX.hl]).normalize(); front.crossVectors(up, side).multiplyScalar(this.hand).normalize();
      for (const [h, k, e] of [['hl', 'kl', 'al'], ['hr', 'kr', 'ar']]) { a.copy(p[IX[h]]).add(p[IX[e]]).multiplyScalar(.5); const s = c.copy(p[IX[k]]).sub(a).dot(front); if (s < .015) { p[IX[k]].addScaledVector(front, (.015 - s) * .6); p[IX[e]].addScaledVector(front, (s - .015) * .4); } }
      up.copy(p[2]).sub(p[1]).normalize(); side.copy(p[IX.sr]).sub(p[IX.sl]).normalize(); front.crossVectors(up, side).multiplyScalar(this.hand).normalize();
      for (const [h, k, e] of [['sl', 'el', 'hL'], ['sr', 'er', 'hR']]) { a.copy(p[IX[h]]).add(p[IX[e]]).multiplyScalar(.5); const s = c.copy(p[IX[k]]).sub(a).dot(front); if (s > -.01) { p[IX[k]].addScaledVector(front, -(s + .01) * .5); p[IX[e]].addScaledVector(front, (s + .01) * .4); } }
      for (let i = 1; i < N; i++) { const r = PTS[NAMES[i]][2] - GROUND.at(p[i].x, p[i].z); if (p[i].y < r) p[i].y = r; }
    }
  }
  // f = Kampfzustand, pos = Ort der Figur. Wird nach der normalen Haltung aufgerufen und legt sich darüber.
  update(view, f, pos, t, dt) {
    if (dt > .2) { this.w = 0; this.on = false; this.read(view); return; }
    const limp = LIMP.has(f.state); this.hand = Math.sign(view.flip) || 1; if (!this.on) { this.read(view); if (!limp) { this.lastT = t; return; } }
    const fresh = limp && f.state === 'airhit' && (this.state !== 'airhit' || t < this.lastT - 2); if (limp && !this.on) { this.begin(f, dt); this.w = 0; } if (fresh) this.push(f);
    const frozen = limp && t === this.lastT; this.state = f.state; this.lastT = t; this.w += ((limp ? 1 : 0) - this.w) * (limp ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 9)); if (!limp && this.w < .02) { this.w = 0; this.on = false; this.read(view); return; }
    // In der Luft fliegt der ganze Körper mit, sonst würde er an der Hüfte hängen. Erst am Boden zieht die volle Schwerkraft.
    const c0 = this.carry ||= V(); if (limp) { if (this.fly) { c.copy(pos).sub(c0); if (c.lengthSq() < 4) for (let i = 0; i < N; i++) { this.p[i].add(c); this.o[i].add(c); } } c0.copy(pos); this.fly = true; const air = Math.min(1, pos.y / .35); this.g = GRAV * (1 - air) + 3.5 * air; } else this.fly = false;
    if (limp && !frozen) { const fall = f.state === 'airhit' ? Math.max(0, 1 - t / 22) : 0; b.set(pos.x, pos.y + .14 * view.tall + .72 * fall * fall, pos.z); this.acc = Math.min(.05, this.acc + dt); while (this.acc >= STEP) { this.acc -= STEP; this.sim(b); } }
    this.apply(view);
  }
  // Aus den Punkten wieder Knochenwinkel machen, im Raum der Figur (die kann gespiegelt sein)
  apply(view) {
    const B = view.nodes, w = this.w, L = this.loc ||= Array.from({ length: N }, V); inv.copy(view.root.matrixWorld).invert(); for (let i = 0; i < N; i++) L[i].copy(this.p[i]).applyMatrix4(inv); const P = n => L[IX[n]];
    const frame = (y, z) => { const Y = y.clone().normalize(), X = V().crossVectors(Y, z).normalize(), Z = V().crossVectors(X, Y); return basis(X, Y, Z); };
    const right = V().copy(P('hr')).sub(P('hl')), rs = V().copy(P('sr')).sub(P('sl')), pel = frame(V().copy(P('ch')).sub(P('pel')), right), ch = frame(V().copy(P('neck')).sub(P('ch')), rs), sp = pel.clone().slerp(ch, .5), hd = frame(V().copy(P('head')).sub(P('neck')), rs);
    const limb = (s, k, e, q0, sign) => { // sign 1: Ellbogen beugt nach vorn, -1: Knie nach hinten
      const u = V().copy(P(k)).sub(P(s)).normalize(), l = V().copy(P(e)).sub(P(k)).normalize(), X = l.clone().addScaledVector(u, -l.dot(u)).multiplyScalar(sign).addScaledVector(front.set(1, 0, 0).applyQuaternion(q0), .12); X.addScaledVector(u, -X.dot(u)).normalize(); const Y = u.clone().negate(), Z = V().crossVectors(X, Y), up_ = basis(X, Y, Z), y2 = l.negate(), x2 = V().crossVectors(y2, Z).normalize(); return [up_, basis(x2, y2, V().crossVectors(x2, y2))]; };
    const [sl, el] = limb('sl', 'el', 'hL', ch, 1), [sr, er] = limb('sr', 'er', 'hR', ch, 1), [hl, kl] = limb('hl', 'kl', 'al', pel, -1), [hr, kr] = limb('hr', 'kr', 'ar', pel, -1), set = (n, world, parent) => B[n].quaternion.slerp(qb.copy(parent).invert().multiply(world), w);
    q.copy(view.body.quaternion); view.body.position.lerp(P('pel'), w); set('pel', pel, q); set('sp', sp, pel); set('ch', ch, sp); set('hd', hd, ch); set('sl', sl, ch); set('el', el, sl); set('sr', sr, ch); set('er', er, sr); set('hl', hl, pel); set('kl', kl, hl); set('hr', hr, pel); set('kr', kr, hr); for (const n of ['al', 'ar']) B[n].quaternion.slerp(FOOT, w); for (const n of ['handL', 'handR']) B[n].quaternion.slerp(qb.identity(), w); view.root.updateMatrixWorld(true);
  }
}
