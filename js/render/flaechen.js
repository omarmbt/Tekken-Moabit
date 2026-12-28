// Boss-Kampf: Warnflächen am Boden, laufende Wellen, fallende Brocken und die Einschläge dazu. Nur Optik, die Regeln stehen in sim/boss.js.
// Alles wird beim Laden gebaut und nur ein- und ausgeblendet, damit im Kampf nichts stockt.
import * as THREE from 'three';
import { ELEMENTS } from '../data/elements.js';
import { merge, toon, blob, canvasTexture } from './build.js';
import { eyeOf } from '../sim/fight.js';

const ART = { kreis: 0, ring: 1, bahn: 2, welle: 3, glut: 4 }, FALL = 42; // FALL = so viele Schritte sieht man einen Brocken kommen
const VERT = 'varying vec2 vP; uniform vec2 uS; void main() { vP = position.xz * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// uP = wie weit bis zum Einschlag (0 bis 1): die Fläche füllt sich von innen, ist sie voll, kracht es
const FRAG = `varying vec2 vP; uniform float uM, uP, uR, uI, uT; uniform vec3 uC;
void main() {
  float d = length(vP), a = 0., puls = .5 + .5 * sin(uT * (6. + uP * 16.)); vec3 c = uC;
  if (uM < .5) { float r = smoothstep(uR + .03, uR - .03, d); a = r * (.22 + .3 * step(d, uR * uP)) + smoothstep(.1, .03, abs(d - uR + .06)) * (.7 + .3 * puls); c = mix(c, vec3(1., .75, .4), smoothstep(.14, .02, abs(d - uR * uP)) * r); }
  else if (uM < 1.5) { float w = smoothstep(uI - .03, uI + .03, d) * smoothstep(uR + .03, uR - .03, d); float q = uI + (uR - uI) * (1. - uP); a = w * (.2 + .32 * step(q, d)) + smoothstep(.1, .03, abs(d - uR + .06)) * .8; if (d < uI) { c = vec3(.25, 1., .55); a = .13 + .1 * puls; } if (abs(d - uI) < .09) { c = vec3(.35, 1., .6); a = .95; } }
  else if (uM < 2.5) { float e = min(uR - abs(vP.y), uI - abs(vP.x)), s = fract((vP.x - abs(vP.y) * .8) * .55 - uT * 1.6); a = step(0., e) * (.2 + .26 * step(vP.x, uI * (uP * 2. - 1.)) + .2 * step(s, .3)) + smoothstep(.1, .04, abs(e - .06)) * .8; }
  else if (uM < 3.5) { a = smoothstep(.75, 0., abs(d - uR + .2)) * .7 + smoothstep(.14, .04, abs(d - uR)) * .9; c = mix(c, vec3(1., .95, .8), smoothstep(.12, .02, abs(d - uR))); }
  else { float g = sin(vP.x * 5.1 + uT * 2.1) * sin(vP.y * 4.7 - uT * 1.7) + .6 * sin(vP.x * 11. - uT * 3.) * sin(vP.y * 9. + uT * 2.); a = smoothstep(uR, uR - .5, d) * (.56 + .3 * g) * uP; c = mix(vec3(1., .1, .01), vec3(1., .5, .06), smoothstep(-.4, 1.1, g)); }
  if (a < .01) discard; gl_FragColor = vec4(c, min(a, 1.)); #include <colorspace_fragment>
}`.replace('#include', '\n#include').replace('<colorspace_fragment>', '<colorspace_fragment>\n');

export class Flaechen {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.on = false; this.old = new Map();
    this.boden = Array.from({ length: 34 }, () => { const u = { uM: { value: 0 }, uP: { value: 0 }, uR: { value: 1 }, uI: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color('#ff2a14') }, uS: { value: new THREE.Vector2(1, 1) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 1; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    const wand = canvasTexture(8, 64, (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.55, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = q; c.fillRect(0, 0, W, H); });
    this.wellen = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map: wand, transparent: true, opacity: .75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.renderOrder = 3; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    const stein = merge([[blob(1, .9, .95, .5, 8), '#8a7f74'], [blob(.6, .7, .6, .5, 7), '#6e645c', [.35, .2, .2], [20, 40, 10]], [blob(.55, .5, .6, .5, 7), '#9a8f84', [-.3, -.25, .2], [50, 10, 30]]]);
    this.brocken = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(stein, toon({ emissive: '#000000' })); m.visible = false; scene.add(m); return m; });
  }
  hide() { if (!this.on) return; this.on = false; for (const m of [...this.boden, ...this.wellen, ...this.brocken]) m.visible = false; }
  // alpha glättet zwischen zwei Schritten, puff = nur alle 1/60 s Teilchen
  update(s, alpha, time, dt, fx, menu) {
    const q = s.q; if (!q?.boss || menu) { this.hide(); return; } this.on = true; const f = s.f[q.n], el = ELEMENTS[f.el], sub = s.stop > 0 ? 0 : alpha; let b = 0, w = 0, k = 0;
    for (const z of q.zones) {
      const t = z.t + sub, run = z.art === 'welle' && t >= z.at, glut = z.burn && t >= z.at, m = this.boden[b]; if (!m || t < 0) continue; b++;
      const U = m.material.uniforms, art = glut ? 4 : ART[z.art], r = z.art === 'welle' ? z.r + (run ? z.v * sub : 0) : z.r; U.uM.value = z.art === 'welle' && !run ? 0 : art; U.uP.value = glut ? Math.min(1, (z.at + z.burn - t) / 40) : Math.min(1, t / z.at); U.uT.value = time; U.uC.value.set(run ? el.light : '#ff2a14'); m.visible = true; m.position.set(z.x, .045 + b * .0006, z.z);
      if (z.art === 'bahn') { m.position.x += z.fx * z.l / 2; m.position.z += z.fz * z.l / 2; m.rotation.y = Math.atan2(-z.fz, z.fx); U.uR.value = z.w; U.uI.value = z.l / 2; U.uS.value.set(z.l / 2, z.w); m.scale.set(z.l / 2, 1, z.w); }
      else { const S = r + .4; U.uR.value = r; U.uI.value = z.r0 || 0; U.uS.value.set(S, S); m.rotation.y = 0; m.scale.set(S, 1, S); }
      if (run) { const c = this.wellen[w++]; if (c) { c.visible = true; c.position.set(z.x, 0, z.z); c.scale.set(r, .75 + Math.sin(time * 30) * .06, r); c.material.color.set(el.color); c.material.opacity = Math.min(.8, (z.max - r) * .5); } if (Math.random() < dt * 40) { const a = Math.random() * 6.3; fx.dust(z.x + Math.cos(a) * r, z.z + Math.sin(a) * r, 1); } }
      if (glut && Math.random() < dt * 14) { const a = Math.random() * 6.3, d = Math.sqrt(Math.random()) * r; fx.spawn('fire', { x: z.x + Math.cos(a) * d, y: .2, z: z.z + Math.sin(a) * d, vy: 1.3, size: .5, grow: -.4, life: .5, aspect: .7, depth: true, order: 3 }); }
      if (z.fall && !glut && z.at - t < FALL) { const o = this.brocken[k++], y = (z.at - t) * .34; if (o) { o.visible = true; o.position.set(z.x, y + .4, z.z); o.scale.setScalar(z.r * .8); o.rotation.set(t * .09 + z.id, t * .07, z.id); o.material.color.set(f.el === 'earth' ? '#ffffff' : f.el === 'fire' ? '#7a4034' : '#6a5a8c'); o.material.emissive.set(f.el === 'earth' ? '#000000' : f.el === 'fire' ? '#ff3a08' : el.color).multiplyScalar(f.el === 'dark' ? .4 : .5); if (Math.random() < dt * 45) { if (f.el === 'earth') fx.fog(z.x, y + 1, z.z, .7, '#a89c98', { life: .4, alpha: .4 }); else fx.glow(z.x, y + .8, z.z, 2, el.color, .25, 4); } } }
    }
    for (; b < this.boden.length; b++) this.boden[b].visible = false; for (; w < this.wellen.length; w++) this.wellen[w].visible = false; for (; k < this.brocken.length; k++) this.brocken[k].visible = false;
  }
}

// Ereignisse aus sim/boss.js. true = erledigt
export function bossEvent(V, e, s) {
  const fx = V.fx, f = s.f[s.q.n], el = ELEMENTS[f.el], me = s.f[eyeOf(s, Math.max(0, V.me ?? 0))], beben = (x, z, k) => { const d = Math.hypot(me.x - x, me.z - z); V.shake = Math.max(V.shake, k / (1 + d * .1)); };
  if (e.type === 'bkrach') {
    const n = e.fall ? 6 : 12; fx.ring(e.x, e.z, el.light, e.art === 'ring' ? e.r0 : .5, e.r * 2.4, .45); fx.glow(e.x, .8, e.z, Math.min(9, e.r * 2.2), el.color, .22);
    if (e.art === 'ring') for (let i = 0; i < 26 * fx.k; i++) { const a = i / 26 * 6.283, r = e.r0 + Math.random() * (Math.min(e.r, 9) - e.r0); fx.glow(e.x + Math.cos(a) * r, .5, e.z + Math.sin(a) * r, 2.2, el.color, .35, 4); if (i % 2) fx.dust(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, 2); }
    if (e.k > 0 && !e.fall) V.dent(e.x, e.z, e.k, f.el); else if (e.fall) { fx.scar(e.x, e.z, 1); for (let i = 0; i < 4; i++) { const a = Math.random() * 6.3; fx.rock(e.x, .3, e.z, Math.cos(a) * 3, 3 + Math.random() * 2, Math.sin(a) * 3, .45, .8); } }
    if (f.el === 'fire') for (let i = 0; i < n * fx.k; i++) { const a = Math.random() * 6.3; fx.spawn('fire', { x: e.x + Math.cos(a) * e.r * .4, y: .4, z: e.z + Math.sin(a) * e.r * .4, vx: Math.cos(a) * 2.4, vz: Math.sin(a) * 2.4, vy: 2.6, size: .8, grow: -.5, life: .5, aspect: .7, depth: true, order: 3 }); }
    fx.dust(e.x, e.z, e.fall ? 6 : 14, undefined, 3 + e.r); beben(e.x, e.z, e.fall ? .1 : [.12, .2, .28, .36][Math.max(0, e.k)] || .12); return true;
  }
  if (e.type === 'bzug') { if (e.move === 'b_roar') { fx.ring(f.x, f.z, el.light, .5, 16, .8); fx.glow(f.x, 3, f.z, 8, el.light, .5); V.shake = .16; } else if (e.move === 'b_leap') fx.dust(f.x, f.z, 10); return true; }
  if (e.type === 'bwand') { fx.dust(e.x, e.z, 16, undefined, 5); fx.glow(e.x, 1.6, e.z, 5, '#ffffff', .2); beben(e.x, e.z, .26); return true; }
  if (e.type === 'halbzeit') { fx.ring(f.x, f.z, el.light, .6, 22, 1); fx.ring(f.x, f.z, '#ffffff', .3, 12, .7); fx.dust(f.x, f.z, 16, undefined, 7); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; fx.rock(f.x + Math.cos(a) * 1.5, .3, f.z + Math.sin(a) * 1.5, Math.cos(a) * 4, 5 + Math.random() * 3, Math.sin(a) * 4, 1, 1.1); } V.dent(f.x, f.z, 3, f.el); V.shake = .24; V.zoom = 1; return true; }
  if (e.type === 'gemeinsam') { fx.glow(f.x, f.y + 1, f.z, 5, '#ffe9a0', .4); V.zoom = 1; return true; }
  if (e.type === 'taumel') { fx.guardBreak({ x: e.x, y: 2.4, z: e.z }); fx.ring(e.x, e.z, '#ffd21f', .5, 14, .7); fx.glow(e.x, 2.4, e.z, 7, '#ffe9a0', .4); V.zoom = 1; V.shake = Math.max(V.shake, .16); return true; }
  if (e.type === 'bossda') { fx.ring(f.x, f.z, el.light, .5, 14, .9); fx.dust(f.x, f.z, 18, undefined, 6); V.shake = .2; return true; }
  return false;
}
