// Boxsack: steht in der Grafik an der Stelle eines Kämpfers und kann alles, was View von einer Figur erwartet, tut dabei aber fast nichts.
// Hängt er, schwingt er nach Treffern aus. Bei einem Spezialangriff reißt er ab, fliegt durch die Szene und bleibt liegen, dann kommt ein neuer herunter.
import * as THREE from 'three';
import { merge, toon, cyl, blob, box } from './build.js';
import { BAG_DOWN } from '../sim/fight.js';
const TOP = 6.2, HANG = 4.72, ROPE = .95; let parts = null; // Formen gibt es nur einmal für alle Säcke
function shapes() {
  const ropes = [0, 90, 180, 270].map(a => { const w = a * Math.PI / 180; return [cyl(.012, .012, .5, 6), '#9aa0aa', [Math.cos(w) * .13, ROPE, Math.sin(w) * .13], [Math.sin(w) * 26, 0, -Math.cos(w) * -26]]; });
  return parts ||= { stand: merge([[cyl(.05, .06, 2.72, 10), '#2b2f3a', [.85, 1.36, 0]], [box(.95, .07, .08), '#2b2f3a', [.42, 2.72, 0]], [box(.08, .5, .06), '#2b2f3a', [.68, 2.52, 0], [0, 0, -40]], [box(1.1, .09, .95), '#4c4854', [.95, .045, 0]], [box(1, .03, .85), '#e07a1f', [.95, .1, 0]]]), mat: toon({ roughness: .45 }), chain: merge([[cyl(.018, .018, HANG - 1.15, 6), '#9aa0aa', [0, (1.15 - HANG) / 2, 0]]]), body: merge([[cyl(.3, .29, 1.35, 28), '#8e1f23'], [blob(.6, .2, .6, .9, 20), '#7a181c', [0, -.67, 0]], [blob(.6, .2, .6, .9, 20), '#7a181c', [0, .67, 0]], [cyl(.305, .305, .1, 28), '#17121f', [0, .49, 0]], [cyl(.3, .3, .1, 28), '#17121f', [0, -.5, 0]], [cyl(.306, .306, .3, 28), '#e8e2d4', [0, .05, 0]], ...ropes]) };
}
export class BagView {
  constructor(scene, f) { // f.shell: unsichtbare Hülle für Mitspieler
    this.scene = scene; this.meshes = []; this.look = {}; this.ready = Promise.resolve(); this.flash = this.wear = 0; this.isBag = !!f.bag; this.root = new THREE.Group(); this.yaw = 0; this.s = { x: 0, z: 0, vx: 0, vz: 0 }; this.spin = 0; scene.add(this.root);
    const n = this.root; this.nodes = { pel: n, hd: n, al: n, ar: n, wp: n }; if (!this.isBag) { this.root.visible = false; return; }
    const P = shapes(), M = this.mat = P.mat.clone(); this.body = new THREE.Mesh(P.body, M); this.body.castShadow = true; this.root.add(this.body); this.chain = new THREE.Mesh(P.chain, M); this.top = f.fuss ? 2.72 : TOP; this.hang = f.fuss ? 2.72 - TOP + HANG : HANG; this.chain.position.set(f.hx, this.top, f.hz); if (f.fuss) { this.chain.scale.y = .01; this.stand = new THREE.Mesh(P.stand, M); this.stand.castShadow = true; this.stand.position.set(f.hx, 0, f.hz); this.stand.rotation.y = f.hx > 0 ? 0 : Math.PI; scene.add(this.stand); } scene.add(this.chain); this.hx = f.hx; this.hz = f.hz;
  }
  push(x, z, power) { const k = .35 + power * .07; this.s.vx += x * k; this.s.vz += z * k; }
  show(on) { this.root.visible = on && this.isBag; if (this.chain) this.chain.visible = on; if (this.stand) this.stand.visible = on; }
  // Steht der Sack zwischen Kamera und Kämpfer, wird er durchsichtig
  clear(way, dt) { if (!this.isBag) return; const M = this.mat, o = M.opacity + ((way ? .1 : 1) - M.opacity) * (1 - Math.exp(-dt * 9)); M.opacity = o > .98 ? 1 : o; M.transparent = M.opacity < 1; M.depthWrite = !M.transparent; }
  update(f, p, sub, time, dt) {
    if (!this.isBag) { this.root.position.set(p.x, 0, p.z); return; }
    const S = this.s, C = this.chain, R = this.root, t = f.sf + sub; for (const [k, v] of [['x', 'vx'], ['z', 'vz']]) { S[v] += (-S[k] * 13 - S[v] * 1.3) * dt; S[k] = Math.max(-1.1, Math.min(1.1, S[k] + S[v] * dt)); }
    C.rotation.set(-S.z, 0, S.x);
    if (f.state === 'cineD') { this.spin += dt * 7; R.position.set(p.x, Math.max(.35, p.y + 1), p.z); R.rotation.set(Math.sin(this.spin * .7) * .5, this.spin * .4, Math.min(1, t / 20) * (this.spin % 6.283)); return; }
    if (f.state === 'down' && t < BAG_DOWN[0]) { const u = Math.min(1, t / 14); R.position.set(p.x, .32 + p.y + Math.sin(u * Math.PI) * .45, p.z); R.rotation.set(0, this.spin * .4, Math.PI / 2 + (1 - u) * 2); return; }
    const u = f.state === 'down' ? Math.min(1, (t - BAG_DOWN[0]) / (BAG_DOWN[1] - BAG_DOWN[0] - 6)) : 1, up = (1 - u) * (1 - u) * 5; // der neue Sack kommt von der Decke
    C.position.y = this.top + up; R.position.set(0, -this.hang, 0).applyEuler(C.rotation).add(C.position); R.rotation.copy(C.rotation); this.spin = 0;
  }
  limbPosition(name, out) { return out.copy(this.root.position); }
  struck() {} hitFlash() {} landed() {} hurt() {} aura() {} detail() {} arm() {} reshape() { return this.ready; } prepare() { return this.ready; }
  dispose() { this.scene.remove(this.root); if (this.stand) this.scene.remove(this.stand); if (this.chain) { this.scene.remove(this.chain); this.mat.dispose(); } }
}
