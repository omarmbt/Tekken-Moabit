// Körper wie beim Menschen: Arme und Beine gehen nicht durch den eigenen Körper, Knie und Ellbogen beugen nur in ihre Richtung.
// Läuft nach allen anderen Bewegungen über die fertige Haltung. Nur Optik, die Kampflogik merkt davon nichts.
// Die Maße (Dicke von Rumpf, Armen, Beinen) kommen aus der Form der Figur, deshalb passt es zu jedem Körperbau.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), RAD = Math.PI / 180;
export const SOFT = .012; // so tief darf Haut an Haut drücken (Meter)
const TRUNK = ['pel', 'sp', 'ch'], ARMS = [['sl', 'el', 'handL'], ['sr', 'er', 'handR']], LEGS = [['hl', 'kl', 'al'], ['hr', 'kr', 'ar']];
const BONES = ['pel', 'sp', 'ch', 'hd', 'sl', 'el', 'handL', 'sr', 'er', 'handR', 'hl', 'kl', 'al', 'hr', 'kr', 'ar'];
const quantil = (a, q) => { if (!a.length) return 0; a.sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), glatt = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// Dicke der Körperteile aus der Form messen: Rumpf als drei flache Säulen, Glieder als runde Stäbe
export function messen(geometry, names, inverses, joints) {
  const p = geometry.attributes.position, si = geometry.attributes.skinIndex, sw = geometry.attributes.skinWeight, v = V(), pts = Object.fromEntries(BONES.map(n => [n, []]));
  for (let i = 0; i < p.count; i++) { let b = 0, w = 0, sum = 0; for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); sum += x; if (x > w) { w = x; b = si.getComponent(i, k); } } const n = names[b]; if (w < sum * .6 || !pts[n]) continue; v.fromBufferAttribute(p, i).applyMatrix4(inverses[b]); pts[n].push([v.x, v.y, v.z]); }
  const M = {}, up = { pel: joints.sp[1][1], sp: joints.ch[1][1], ch: Math.max(joints.sl[1][1], .1) };
  for (const n of TRUNK) { const y0 = n === 'pel' ? -.06 : 0, y1 = up[n], L = pts[n].filter(q => q[1] > y0 && q[1] < y1), X = L.map(q => q[0]), a = quantil(X, .06), b = quantil(X, .94); M[n] = { y0, y1, cx: clamp((a + b) / 2, -.03, .07), rx: Math.max(.09, (b - a) / 2), rz: Math.max(n === 'pel' ? .13 : .1, quantil(L.map(q => Math.abs(q[2])), .88)) }; }
  const dick = (list, lo, hi, d) => quantil(list.filter(q => q[1] < lo && q[1] > hi).map(q => Math.hypot(q[0], q[2])), .6) || d;
  M.up = Math.min(.075, dick([...pts.sl, ...pts.sr], -.1, -.24, .05)); M.fore = Math.min(.06, dick([...pts.el, ...pts.er], -.04, -.22, .042)); M.thigh = Math.min(.1, dick([...pts.hl, ...pts.hr], -.16, -.36, .075)); M.shin = Math.min(.08, dick([...pts.kl, ...pts.kr], -.06, -.34, .055)); M.hand = clamp(dick([...pts.handL, ...pts.handR], -.02, -.2, .045), .035, .085); M.head = .1;
  const hand = quantil([...pts.handL, ...pts.handR].map(q => -q[1]), .8); M.reach = clamp(hand * .75, .07, .18); return M;
}

const m = new THREE.Matrix4(), inv = new THREE.Matrix4(), d = V(), n1 = V(), n2 = V(), c1 = V(), c2 = V(), o1 = V(), o2 = V(), s = V(), e = V(), w = V(), t = V(), q0 = Q(), q1 = Q(), q2 = Q(), q3 = Q(), one = V();
const TEIL = [0, .3, .6, .85, 1];
// Waffen als Stäbe entlang ihrer Längsachse: von wo bis wo (Meter ab der Hand), Dicke. Nah an der Hand wird nicht geprüft.
const WAFFE = { schwert: [-.16, 1.1, .02], hammer: [-.43, .64, .02, .72, .12], stab: [-.95, .95, .024], bogen: [-.72, .72, .02] }, NAH = .16;
// Nächste Punkte zweier Strecken, Ergebnis in c1 und c2, dazu die Stellen u und v (0 bis 1)
const near = { u: 0, v: 0 };
function strecken(a, b, p, q) {
  n1.copy(b).sub(a); n2.copy(q).sub(p); d.copy(a).sub(p); const A = n1.lengthSq(), E = n2.lengthSq(), f = n2.dot(d), c = n1.dot(d), B = n1.dot(n2), D = A * E - B * B; let u = D > 1e-9 ? clamp((B * f - c * E) / D, 0, 1) : .5, v = (B * u + f) / E;
  if (v < 0) { v = 0; u = clamp(-c / A, 0, 1); } else if (v > 1) { v = 1; u = clamp((B - c) / A, 0, 1); } c1.copy(a).addScaledVector(n1, u); c2.copy(p).addScaledVector(n2, v); near.u = u; near.v = v; return c1.distanceTo(c2);
}

export class Koerper {
  constructor() { this.M = null; this.P = Object.fromEntries(BONES.map(n => [n, V()])); this.R = Object.fromEntries(BONES.map(n => [n, Q()])); this.tip = [V(), V()]; this.toe = [V(), V()]; this.inv = TRUNK.map(() => new THREE.Matrix4()); this.mat = TRUNK.map(() => new THREE.Matrix4()); this.kopf = V(); }
  // Gelenke in Koordinaten der Figur (ungespiegelt, ohne Größe)
  lesen(view) {
    const N = view.nodes, { P, R } = this; inv.copy(view.root.matrixWorld).invert(); for (const n of BONES) { m.multiplyMatrices(inv, N[n].matrixWorld).decompose(P[n], R[n], one); const k = TRUNK.indexOf(n); if (k >= 0) { this.mat[k].copy(m); this.inv[k].copy(m).invert(); } }
    this.kopf.set(0, .115, .0).applyQuaternion(R.hd).add(P.hd); for (let i = 0; i < 2; i++) { this.tip[i].set(0, -this.M.reach, 0).applyQuaternion(R[ARMS[i][2]]).add(P[ARMS[i][2]]); this.toe[i].set(.15, -.05, 0).applyQuaternion(R[LEGS[i][2]]).add(P[LEGS[i][2]]); }
  }
  // Wie tief steckt ein Punkt (Radius r) im Rumpf oder Kopf? Richtung hinaus in d
  rumpf(p, r, out) {
    let best = 0; for (let k = 0; k < 3; k++) { const B = this.M[TRUNK[k]]; o1.copy(p).applyMatrix4(this.inv[k]); if (o1.y < B.y0 - r || o1.y > B.y1 + r) continue; const x = o1.x - B.cx, z = o1.z, g = Math.hypot(x / (B.rx + r), z / (B.rz + r)); if (g >= 1) continue; const l = Math.hypot(x, z), over = Math.max(0, B.y0 - o1.y, o1.y - B.y1) / r, tief = (l < 1e-4 ? B.rx + r : (1 / g - 1) * l) * Math.sqrt(1 - over * over); if (tief > best) { best = tief; if (l < 1e-4) out.set(1, 0, 0); else out.set(x / l, 0, z / l); out.transformDirection(this.mat[k]); } }
    const l = o1.copy(p).sub(this.kopf).length(), D = this.M.head + r - l; if (D > best) { best = D; out.copy(o1).divideScalar(l || 1); } return best;
  }
  // Alles, was sich schneidet, und alle Winkel, die ein Mensch nicht kann. Nur zum Prüfen (tools/anatomie.html)
  pruefen(view) {
    this.lesen(view); const { P, M } = this, F = {}, add = (k, x) => { if (x > (F[k] || 0)) F[k] = x; }, o = V();
    for (let i = 0; i < 2; i++) {
      const [S, E, H] = ARMS[i], a = 'LR'[i]; for (const u of TEIL) { t.copy(P[E]).lerp(this.tip[i], u); add('arm' + a + '/rumpf', this.rumpf(t, u < .8 ? M.fore : M.hand * .8, o)); }
      for (let k = 0; k < 2; k++) { const [h, g, f] = LEGS[k]; add('arm' + a + '/schenkel' + 'LR'[k], M.fore + M.thigh - strecken(P[E], this.tip[i], P[h], P[g])); add('arm' + a + '/wade' + 'LR'[k], M.fore + M.shin - strecken(P[E], this.tip[i], P[g], P[f])); }
      t.copy(P[ARMS[1 - i][0]]).lerp(P[ARMS[1 - i][1]], .35); add('arm' + a + '/oberarm', M.fore + M.up - strecken(P[E], this.tip[i], t, P[ARMS[1 - i][1]]));
      for (const [k, x] of Object.entries(this.winkel(S, E, 1))) add('ellbogen' + a + '_' + k, x); for (const [k, x] of Object.entries(this.winkel(LEGS[i][0], LEGS[i][1], -1))) add('knie' + a + '_' + k, x);
      const [h, g, f] = LEGS[i], [h2, g2, f2] = LEGS[1 - i]; add('wade' + a + '/schenkel', M.shin + M.thigh - strecken(P[g], P[f], o.copy(P[h2]).lerp(P[g2], .3), P[g2]));
      if (this.rumpf(P[g], M.shin, o) > .03) add('knie' + a + '/rumpf', this.rumpf(P[g], M.shin, o));
    }
    if (WAFFE[view.weapon] && !view.beute) { m.multiplyMatrices(inv, view.nodes.wp.matrixWorld).decompose(s, q1, one); w.set(1, 0, 0).applyQuaternion(q1); add('waffe', this.steckt(view.weapon, s, w, e)); this.spitze = s.clone().addScaledVector(w, .7); } { const l = strecken(P.el, this.tip[0], P.er, this.tip[1]), D = Math.max(M.fore, M.hand); add('arme', (near.u > .75 ? D : M.fore) + (near.v > .75 ? D : M.fore) - l); } add('waden', 2 * M.shin - strecken(P.kl, P.al, P.kr, P.ar)); add('schenkel', 2 * M.thigh - strecken(o1.copy(P.hl).lerp(P.kl, .5), P.kl, o2.copy(P.hr).lerp(P.kr, .5), P.kr)); return F;
  }
  // Scharnier: quer = seitlich abgeknickt, falsch = überstreckt, stark = weiter gebeugt als möglich (Grad)
  winkel(S, E, sign) { o1.copy(DOWN).applyQuaternion(this.R[E]).applyQuaternion(q0.copy(this.R[S]).invert()); const beugt = Math.acos(clamp(-o1.y, -1, 1)) / RAD, vor = o1.x * sign; return { quer: Math.asin(clamp(Math.abs(o1.z), 0, 1)) / RAD, falsch: vor < 0 ? Math.asin(clamp(-vor, 0, 1)) / RAD : 0, stark: Math.max(0, beugt - 150) }; }

  // Haltung berichtigen. Erst Winkel und Rumpf, dann Arme gegeneinander und gegen die Beine
  // nur = Nummer eines Arms: nur diesen berichtigen (zweite Hand an der Waffe)
  loesen(view, nur = -1) {
    if (!this.M) return; if (nur < 0) this.lesen(view); const { P, M } = this, allein = nur >= 0, faust = Math.max(M.fore, M.hand) /* Boxhandschuhe sind dicker als der Arm */, rag = view.rag.busy || allein;
    if (!rag) for (let i = 0; i < 2; i++) this.knick(LEGS[i], -1);
    if (!allein) for (let i = 0; i < 2; i++) this.knick(ARMS[i], 1);
    for (let n = 0; n < (allein ? 14 : 8); n++) {
      let tief = 0;
      if (!rag) { // Beine auseinander: jedes weicht halb aus
        const [a, b] = LEGS; for (const [g, h, r, lo] of [[1, 1, 2 * M.shin, 0], [0, 0, 2 * M.thigh, .5], [1, 0, M.shin + M.thigh, .3], [0, 1, M.shin + M.thigh, .3]]) {
          s.copy(P[a[g]]); e.copy(P[b[h]]); if (!g) s.lerp(P[a[1]], lo); if (!h) e.lerp(P[b[1]], lo); const l = strecken(s, P[a[g + 1]], e, P[b[h + 1]]), x = r - SOFT - l; if (x <= 0) continue; tief = Math.max(tief, x); w.copy(c1).sub(c2); if (l < .01) w.copy(P[a[0]]).sub(P[b[0]]); w.normalize().multiplyScalar(x * .5); const u = near.u, v = near.v;
          this.stoss(a, g, u, w, 1); this.stoss(b, h, v, w, -1); }
        this.laenge(a, view.len.thigh, view.len.shin); this.laenge(b, view.len.thigh, view.len.shin);
      }
      for (let i = 0; i < 2; i++) { if (allein && i !== nur) continue; const L = ARMS[i], E = L[1], T = this.tip[i], o = ARMS[1 - i];
        let x = 0, wo = 0; for (const u of TEIL) { t.copy(P[E]).lerp(T, u); const y = this.rumpf(t, u < .8 ? M.fore : M.hand * .8, o2) - SOFT; if (y > x) { x = y; wo = u; w.copy(o2); } } // die tiefste Stelle zuerst, tief drin lieber zur eigenen Seite hinaus
        if (x > 0) { tief = Math.max(tief, x); s.copy(P[L[0]]).sub(P[o[0]]).normalize(); w.addScaledVector(s, glatt(.03, .09, x) * .9).normalize(); this.stoss(L, 1, wo * 1.25, w.multiplyScalar(x), 1); this.laenge(L, view.len.up, view.len.fore, i); }
        for (const [a, b, r, wer] of [[LEGS[0][0], LEGS[0][1], M.thigh, 0], [LEGS[1][0], LEGS[1][1], M.thigh, 0], [LEGS[0][1], LEGS[0][2], M.shin, 0], [LEGS[1][1], LEGS[1][2], M.shin, 0], [o[0], o[1], M.up, 0], [o[1], '', M.fore, 1]]) {
          if (wer && i && !allein) continue; const B = b ? P[b] : this.tip[1 - i]; s.copy(P[a]); if (a === o[0]) s.lerp(B, .35); const l = strecken(P[E], T, s, B), x = (near.u > .75 ? faust : M.fore) + (wer && near.v > .75 ? faust : r) - SOFT - l; if (x <= 0) continue; tief = Math.max(tief, x); w.copy(c1).sub(c2); if (l < .01) w.set(1, 0, 0); w.normalize(); if (!wer && a !== o[0]) w.addScaledVector(n1.copy(P[L[0]]).sub(P[o[0]]).normalize(), glatt(.03, .09, x) * .9).normalize(); /* tief im Bein: zur eigenen Seite hinaus */ w.multiplyScalar(wer && !allein ? x * .5 : x); const u = near.u, v = near.v; this.stoss(L, 1, u * 1.25, w, 1); this.laenge(L, view.len.up, view.len.fore, i); if (wer && !allein) { this.stoss(o, 1, v * 1.25, w, -1); this.laenge(o, view.len.up, view.len.fore, 1 - i); }
        }
      }
      if (tief < .002) break;
    }
    this.schreiben(view, rag, nur);
  }
  // Glied an der Stelle u (0 = oberes, 1 = unteres Gelenk) verschieben. g = 0 Oberteil, 1 Unterteil
  stoss(L, g, u, v, k) { const { P } = this; if (!g) { P[L[1]].addScaledVector(v, k / Math.max(.4, u)); return; } const a = Math.max(0, 1 - u), q = a * a + u * u; P[L[1]].addScaledVector(v, k * a / q); P[L[2]].addScaledVector(v, k * u / q); }
  // Knochen behalten ihre Länge
  laenge(L, l1, l2, arm = -1) { const { P } = this, A = P[L[0]], B = P[L[1]], C = P[L[2]]; for (let n = 0; n < 2; n++) { n1.copy(C).sub(A); const l = n1.length(), max = l1 + l2 - .002, min = Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * .86); if (l > max || l < min) C.copy(A).addScaledVector(n1.divideScalar(l || 1), clamp(l, min, max)); B.sub(A).setLength(l1).add(A); n2.copy(C).sub(B); C.copy(B).addScaledVector(n2.normalize(), l2); } if (arm >= 0) this.tip[arm].set(0, -this.M.reach, 0).applyQuaternion(this.R[L[2]]).add(C); }
  // Beugt das Gelenk in die falsche Richtung, wird es auf die andere Seite gespiegelt. Gestreckt ist beides gleich, deshalb springt nichts.
  knick(L, sign) { const { P, R } = this, [A, B, C] = L; n1.copy(P[C]).sub(P[A]); const l = n1.length(); if (l < .05) return; n1.divideScalar(l); o1.copy(P[B]).sub(P[A]); o1.addScaledVector(n1, -o1.dot(n1)); o2.set(-sign, 0, 0).applyQuaternion(R[A]); o2.addScaledVector(n1, -o2.dot(n1)); if (o2.lengthSq() < .04) return; o2.normalize(); const x = o1.dot(o2); if (x < 0) P[B].addScaledVector(o2, -2 * x); }
  // Punkte zurück in Drehungen: Oberteil dreht sich um die eigene Achse, bis das Gelenk wie ein Scharnier beugt. Hand und Fuß behalten ihre Richtung.
  schreiben(view, rag, nur) {
    const N = view.nodes, { P, R } = this;
    for (let i = 0; i < 4; i++) {
      const bein = i > 1; if (bein && rag || nur >= 0 && i !== nur) continue; const L = bein ? LEGS[i - 2] : ARMS[i], [A, B, C] = L, par = bein ? 'pel' : 'ch';
      q1.copy(R[A]); o1.copy(DOWN).applyQuaternion(q1); o2.copy(P[B]).sub(P[A]).normalize(); q1.premultiply(q3.setFromUnitVectors(o1, o2));
      o2.copy(P[C]).sub(P[B]).normalize(); t.copy(o2).applyQuaternion(q0.copy(q1).invert()); const sg = bein ? -1 : 1, flex = Math.hypot(t.x, t.z), roll = clamp(Math.atan2(-t.z * sg, t.x * sg), bein ? -1.2 : -1.5, bein ? 1.2 : 1.5) * glatt(.08, .4, flex); q1.multiply(q3.setFromAxisAngle(c1.set(0, 1, 0), roll));
      q2.copy(R[B]); o1.copy(DOWN).applyQuaternion(q2); q2.premultiply(q3.setFromUnitVectors(o1, o2)); q2.multiply(q3.setFromAxisAngle(c1.set(0, 1, 0), roll * (bein ? 1 : .55)));
      N[A].quaternion.copy(q0.copy(R[par]).invert()).multiply(q1); N[B].quaternion.copy(q0.copy(q1).invert()).multiply(q2); N[C].quaternion.copy(q0.copy(q2).invert()).multiply(R[C]); N[A].updateMatrixWorld(true);
    }
  }
  // Die zweite Hand liegt an der Waffe: der Ellbogen schwenkt so um die Linie Schulter bis Hand, dass der Arm am Körper vorbeigeht.
  // Geht das nicht, lässt die Hand los und der Arm nimmt die Haltung von vorher (alt) ein.
  greifen(view, i, alt, dt) {
    if (!this.M) return; this.lesen(view); const { P, M } = this, L = ARMS[i], [S, E, H] = L, W = this.griff ||= { a: 0, los: 0 }, k = dt > .2 ? 1 : 1 - Math.exp(-dt * 20), T = this.tip[i], N = view.nodes, l = view.len;
    s.copy(P[S]); e.copy(P[E]); w.copy(P[H]); n1.copy(w).sub(s).normalize(); const nx = n1.clone(), mitte = s.clone().addScaledVector(nx, e.clone().sub(s).dot(nx)), arm = e.clone().sub(mitte), ziel = w.clone(), hand = T.clone(), von = P[ARMS[1 - i][0]].clone().lerp(P[ARMS[1 - i][1]], .35);
    const probe = x => { e.copy(arm).applyAxisAngle(nx, x).add(mitte); let sum = 0, max = 0; for (const u of TEIL) { t.copy(e).lerp(hand, u); const y = Math.max(0, this.rumpf(t, u < .8 ? M.fore : M.hand * .8, o2) - SOFT); sum += y; max = Math.max(max, y); } const y = Math.max(0, M.fore + M.up - SOFT - strecken(e, hand, von, P[ARMS[1 - i][1]])); return [sum + y, Math.max(max, y)]; };
    let best = 9, wahl = 0; for (let n = -6; n <= 6; n++) { const [c] = probe(n * .32), kost = c + Math.abs(n) * .004 + Math.abs(n * .32 - W.a) * .012; if (kost < best) { best = kost; wahl = n * .32; } }
    W.a += (wahl - W.a) * k; const rest = probe(W.a)[1]; W.los += (glatt(.035, .09, rest) - W.los) * k; P[E].copy(e); P[H].copy(ziel); this.schreiben(view, true, i);
    if (W.los > .01) L.forEach((n, j) => N[n].quaternion.slerp(alt[j], W.los)); N[S].updateMatrixWorld(true); this.lesen(view); this.loesen(view, i); void l;
  }
  // Tiefste Stelle der Waffe im eigenen Körper. Richtung a, Hand h. Ergebnis: Tiefe, Stelle in this.wo, Weg hinaus in out
  steckt(art, h, a, out) {
    const { P, M } = this, [lo, hi, dick, kopf, rund] = WAFFE[art]; let best = 0;
    const punkt = (x, r) => { t.copy(h).addScaledVector(a, x); let y = this.rumpf(t, r, o2) - SOFT; if (y > best) { best = y; this.wo = x; out.copy(o2); } for (const [g, k, f] of LEGS) for (const [p, q, R] of [[P[g], P[k], M.thigh], [P[k], P[f], M.shin]]) { o1.copy(q).sub(p); const u = clamp(c1.copy(t).sub(p).dot(o1) / o1.lengthSq(), 0, 1); c1.copy(t).sub(p).addScaledVector(o1, -u); const l = c1.length(); y = R * .85 + r - SOFT - l; if (y > best) { best = y; this.wo = x; out.copy(c1).divideScalar(l || 1); } } };
    for (let x = lo; x <= hi + .01; x += .09) if (Math.abs(x) >= NAH) punkt(x, dick); if (kopf) punkt(kopf, rund); return best;
  }
  // Waffe in der Hand so weit drehen, dass sie am eigenen Körper vorbeigeht
  waffe(view, dt) {
    const art = view.weapon, N = view.nodes, W = this.weg ||= Q(); if (!this.M || !WAFFE[art] || view.beute) return; this.lesen(view); const links = art === 'bogen', par = links ? 'handL' : 'handR', h = this.hand ||= V(), a = this.achse ||= V(), aus = this.aus ||= V(), R = this.lage ||= Q(), Z = this.ziel ||= Q();
    m.multiplyMatrices(inv, N.wp.matrixWorld).decompose(h, R, one); a.set(1, 0, 0).applyQuaternion(R); Z.identity(); s.copy(this.P[links ? 'sl' : 'sr']).sub(this.P[links ? 'sr' : 'sl']).normalize();
    for (let n = 0; n < 8; n++) { const x = this.steckt(art, h, a, aus); if (x < .003) break; aus.addScaledVector(s, glatt(.05, .14, x) * .9); aus.addScaledVector(a, -aus.dot(a)); if (aus.lengthSq() < .02) aus.copy(s).addScaledVector(a, -s.dot(a)); aus.normalize(); o1.copy(a).multiplyScalar(Math.abs(this.wo)).addScaledVector(aus, (x + .004) * Math.sign(this.wo)).normalize(); Z.premultiply(q0.setFromUnitVectors(a, o1)); a.copy(o1); }
    const grad = 2 * Math.acos(clamp(Math.abs(Z.w), 0, 1)); if (grad > 1.25) Z.slerp(q0.identity(), 1 - 1.25 / grad); // weiter dreht kein Handgelenk
    W.slerp(Z, dt > .2 ? 1 : 1 - Math.exp(-dt * 70)); if (Math.abs(W.w) > .99999) return; N.wp.quaternion.copy(q0.copy(this.R[par]).invert()).multiply(q1.copy(W).multiply(R)); N.wp.updateMatrixWorld(true);
  }
}
