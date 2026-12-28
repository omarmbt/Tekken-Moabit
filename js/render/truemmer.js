// Trümmer: Kisten, Tonnen, Waffen und Bodenplatten zerspringen in einzelne Stücke, die fliegen, aufprallen und liegen bleiben.
// Alle Stücke zusammen sind ein Zeichenaufruf. Gerechnet wird nur, was sich noch bewegt. Nur Optik.
import * as THREE from 'three';
import { box, toon } from './build.js';
import { GROUND } from './crater.js';

const MAX = 90, R = Math.random, rr = (a, b) => a + R() * (b - a), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), D = new THREE.Quaternion(), V = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);
// Bruchstück: Quader mit schiefen Ecken, damit nichts nach sauberem Würfel aussieht
function stueck() {
  const g = box(1, 1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = Math.sign(p.getX(i)), y = Math.sign(p.getY(i)), z = Math.sign(p.getZ(i)), h = q => (Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + q)) * 43758.5) % 1; p.setXYZ(i, x * (.5 - h(1) * .16), y * .5, z * (.5 - h(2) * .2)); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g;
}
// Woraus etwas besteht: [Farben, Größe eines Stücks]
const HOLZ = [['#a8743c', '#7a4f26', '#b57f45', '#99683a'], () => [rr(.24, .56), .035, rr(.07, .13)]], BLECH = [['#d8a21c', '#c4921a', '#2b2f3a', '#8a8f9c'], () => [rr(.14, .3), .022, rr(.1, .22)]];
const WAFFE = { schwert: [[.34, .03, .1, '#c9d2e0'], [.28, .03, .1, '#dfe6f0'], [.2, .028, .09, '#b4bdcc'], [.24, .06, .07, '#3a2a22']], hammer: [[.34, .05, .05, '#7a4f26'], [.3, .05, .05, '#8a5a2c'], [.22, .2, .2, '#4a4e5c'], [.16, .16, .18, '#5a5f70'], [.12, .1, .1, '#6a7084']], stab: [[.42, .04, .04, '#8a5a2c'], [.38, .04, .04, '#7a4f26'], [.3, .04, .04, '#99683a'], [.26, .04, .04, '#7a4f26']], bogen: [[.34, .035, .04, '#7a4f26'], [.34, .035, .04, '#8a5a2c'], [.2, .03, .03, '#99683a']] };

export class Truemmer {
  constructor(scene) {
    const m = this.m = new THREE.InstancedMesh(stueck(), toon({ roughness: .85 }), MAX); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; for (let i = 0; i < MAX; i++) { m.setMatrixAt(i, NULL); m.setColorAt(i, C.set('#ffffff')); } m.count = 0; scene.add(m);
    this.L = Array.from({ length: MAX }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), on: false, still: true, t: 0, yaw: 0 })); this.n = 0; this.k = 1;
  }
  wirf(x, y, z, vx, vy, vz, sx, sy, sz, color) {
    const i = this.n = (this.n + 1) % MAX, o = this.L[i]; o.p.set(x, y, z); o.v.set(vx, vy, vz); o.w.set(rr(-9, 9), rr(-9, 9), rr(-9, 9)); o.q.setFromAxisAngle(V.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), rr(0, 6)); o.s.set(sx, sy, sz); o.on = true; o.still = false; o.t = 0; o.yaw = rr(0, 6.28);
    this.m.setColorAt(i, C.set(color).multiplyScalar(rr(.82, 1.12))); this.m.instanceColor.needsUpdate = true; this.m.count = Math.max(this.m.count, i + 1);
  }
  // Kiste oder Tonne zerspringt, die Stücke fliegen weg vom Einschlag (ex, ez)
  kiste(x, z, ex, ez, holz, color) {
    const [F, size] = holz ? HOLZ : BLECH, l = Math.hypot(x - ex, z - ez) || 1, dx = (x - ex) / l, dz = (z - ez) / l, n = Math.round(13 * (.5 + .5 * this.k));
    for (let i = 0; i < n; i++) { const a = rr(0, 6.28), v = rr(.6, 2.6), s = size(); this.wirf(x + Math.cos(a) * .15, rr(.1, .55), z + Math.sin(a) * .15, Math.cos(a) * v + dx * 1.1, rr(1.6, 4.6), Math.sin(a) * v + dz * 1.1, ...s, color && i % 3 ? color : F[i % F.length]); }
  }
  waffe(kind, x, y, z, fx, fz) { for (const [a, b, c, col] of WAFFE[kind] || []) this.wirf(x + rr(-.1, .1), y + rr(-.15, .15), z + rr(-.1, .1), fx * rr(.4, 2.4) + rr(-1.2, 1.2), rr(1.4, 3.6), fz * rr(.4, 2.4) + rr(-1.2, 1.2), a, b, c, col); }
  // Bodenplatten springen aus einem frischen Krater (r = Halbmesser, k = Stärke 0 bis 4)
  platten(x, z, r, k, look) {
    this.weck(x, z, r * 1.25, 1.6 + k * .7); const n = Math.round([0, 4, 6, 9, 12][k] * (.4 + .6 * this.k));
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rr(-.3, .3), v = rr(1, 2.1) + k * .45, s = rr(.12, .2) + k * .03; this.wirf(x + Math.cos(a) * r * .7, .1, z + Math.sin(a) * r * .7, Math.cos(a) * v, rr(2.4, 4.4) + k * .5, Math.sin(a) * v, ...(look.wood ? [s * 3, .035, s * .6] : [s * 1.3, s * .4, s]), i % 2 ? look.top : look.side); }
  }
  // Liegendes in der Nähe wird wieder hochgeschleudert
  weck(x, z, r, power) { for (const o of this.L) if (o.on) { const dx = o.p.x - x, dz = o.p.z - z, d = Math.hypot(dx, dz); if (d < r) { o.still = false; o.t = 0; o.v.set(dx / (d || 1) * power * .8, power * rr(.8, 1.4), dz / (d || 1) * power * .8); o.w.set(rr(-8, 8), rr(-8, 8), rr(-8, 8)); } } }
  update(dt) {
    if (dt <= 0) return; let any = false; dt = Math.min(dt, .05);
    for (let i = 0; i < this.m.count; i++) {
      const o = this.L[i]; if (!o.on || o.still) continue; any = true; o.t += dt; o.v.y -= 12 * dt; o.p.addScaledVector(o.v, dt); const w = o.w.length(); if (w > .01) o.q.premultiply(Q.setFromAxisAngle(V.copy(o.w).divideScalar(w), w * dt));
      const low = o.s.y * .5 + .004 - GROUND.at(o.p.x, o.p.z); // Unterseite, wenn es flach liegt
      const steh = low + Math.min(.09, o.s.x * .16) * Math.min(1, w * .25); if (o.p.y < steh && o.v.y < 0) { o.p.y = steh; o.v.y = o.v.y < -1.2 ? -o.v.y * .32 : 0; o.v.x *= .62; o.v.z *= .62; o.w.multiplyScalar(.5); }
      if (o.p.y < steh + .03 && Math.abs(o.v.y) < .3) { o.q.slerp(D.setFromAxisAngle(UP, o.yaw), 1 - Math.exp(-dt * 16)); o.w.multiplyScalar(Math.exp(-dt * 14)); o.v.x *= Math.exp(-dt * 9); o.v.z *= Math.exp(-dt * 9); if (o.v.x * o.v.x + o.v.z * o.v.z < .002 && o.w.lengthSq() < .05 && o.t > .5) { o.still = true; o.p.y = low; o.q.copy(D); } }
      this.m.setMatrixAt(i, M.compose(o.p, o.q, o.s));
    }
    if (any) this.m.instanceMatrix.needsUpdate = true;
  }
  zeig(on) { this.m.visible = on && this.m.count > 0; }
  clear() { for (const o of this.L) { o.on = false; o.still = true; } for (let i = 0; i < MAX; i++) this.m.setMatrixAt(i, NULL); this.m.instanceMatrix.needsUpdate = true; this.m.count = 0; this.n = -1; }
}
