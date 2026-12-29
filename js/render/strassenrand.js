// Was am Straßenrand steht und wächst: Bäume mit echten Blättern, Gras, geparkte Autos, weiche Schatten darunter. Nur Formen und Bilder, verteilt werden sie in stadt.js.
import * as THREE from 'three';
import { merge, box, cyl, limb, canvasTexture } from './build.js';

let seed = 17; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
export const WIND = { value: 0 }, BOE = { value: .3 }; // Zeit und Stärke, für alle Blätter und Halme gemeinsam
const wehen = (mat, hoehe, weit) => { mat.onBeforeCompile = s => { s.uniforms.uWind = WIND; s.uniforms.uBoe = BOE; s.vertexShader = 'uniform float uWind, uBoe;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 o = vec3(0.);
#ifdef USE_INSTANCING
o = instanceMatrix[3].xyz;
#endif
float k = max(0., position.y - ${hoehe.toFixed(2)}) * ${weit.toFixed(3)}, a = uWind * (1.5 + uBoe * 2.5) + o.x * .35 + o.z * .27; transformed.x += (sin(a + position.y * 1.3) + .5 * sin(a * 2.7 + position.z * 3.)) * k * (.35 + uBoe); transformed.z += cos(a * .8 + position.x * 2.) * k * (.3 + uBoe * .7); }`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; mat.customProgramCacheKey = () => 'wehen' + hoehe + weit; return mat; };

// ---- Baum: Stamm mit Ästen, dazu Büschel aus gemalten Blättern ----
const stamm = () => { const L = [[limb(.13, .2, 4.2, 0, 7), '#5c4a40', [0, 4.2, 0]], [cyl(.2, .34, .5, 9), '#54433a', [0, .2, 0]]]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr(-.2, .2), n = rr(28, 50); L.push([new THREE.CylinderGeometry(.035, .09, rr(1.6, 2.4), 5, 1, true).translate(0, -1, 0), pick(['#5c4a40', '#665247']), [Math.cos(a) * 1.35, rr(5, 6), Math.sin(a) * 1.35], [Math.sin(a) * n, 0, -Math.cos(a) * n]]); } return merge(L); };
const blattbild = () => canvasTexture(256, 256, (c, W) => { for (let i = 0; i < 330; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 108, x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r, k = .5 + .5 * (1 - (y + r * .2) / W) + rr(-.14, .14), s = rr(7, 13); c.save(); c.translate(x, y); c.rotate(rnd() * 6.283); const v = Math.max(80, Math.min(255, 255 * (k + .12))) | 0; c.fillStyle = `rgb(${v},${v},${v * .92 | 0})`; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .62, s, 0); c.quadraticCurveTo(0, s * .62, -s, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); c.restore(); } });
function krone() {
  const p = [], n = [], u = [], c = [], v = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), M = new THREE.Vector3(0, 6.3, 0);
  for (let i = 0; i < 44; i++) { // Karten in einer unregelmäßigen Kugel, außen dichter
    const y = 1 - (i + .5) / 44 * 1.72, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), r = i % 5 ? rr(.72, 1) : rr(.25, .55); v.set(Math.cos(a) * q * 2.05 * r, y * 1.75 * r, Math.sin(a) * q * 2.05 * r); const s = rr(.8, 1.2), dreh = rnd() * 6.283; X.set(Math.cos(dreh), rr(-.5, .5), Math.sin(dreh)).normalize(); Y.set(rr(-.6, .6), 1, rr(-.6, .6)).cross(X).normalize().cross(X).normalize();
    const k = .55 + .45 * Math.min(1, Math.max(0, (y + .7) / 1.5)) * (.6 + .4 * r); for (const [A, B] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const P = [v.x + (X.x * A + Y.x * B) * s, v.y + (X.y * A + Y.y * B) * s, v.z + (X.z * A + Y.z * B) * s]; p.push(P[0] + M.x, P[1] + M.y, P[2] + M.z); const l = Math.hypot(P[0], P[1] + .4, P[2]) || 1; n.push(P[0] / l, (P[1] + .4) / l, P[2] / l); u.push((A + 1) / 2, (B + 1) / 2); c.push(k, k, k); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, d] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, d)); return g;
}
export const LAUB = ['#7fa04a', '#6f9444', '#8fa850', '#5f8a46', '#a8a648', '#7f9c48', '#c8963e', '#b8743a']; // überwiegend grün, dazwischen herbstlich
export const baum = () => { seed = 17; return { stamm: stamm(), krone: krone(), laub: wehen(new THREE.MeshStandardMaterial({ vertexColors: true, map: blattbild(), alphaTest: .42, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .5 }), 3.5, .02) }; };

// ---- Gras: ein Büschel aus Halmen, die im Wind schwanken ----
export function gras() {
  seed = 23; const p = [], n = [], c = [], C = new THREE.Color(); for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, x = rr(-.2, .2), z = rr(-.2, .2), h = rr(.13, .3), w = .014 + h * .02, b = rr(.03, .13), X = Math.cos(a), Z = Math.sin(a), k = rr(.75, 1.15); C.set(pick(['#5f8240', '#7a9a4c', '#4f7238', '#94a556'])); const A = [x - Z * w, 0, z + X * w], B = [x + Z * w, 0, z - X * w], T = [x + X * b, h, z + Z * b]; for (const [q, f] of [[A, .5], [B, .5], [T, 1.1]]) { p.push(...q); n.push(X * .2, 1, Z * .2); c.push(C.r * k * f, C.g * k * f, C.b * k * f); } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return { form: g, mat: wehen(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .3 }), 0, .35) };
}

// ---- Autos: Seitenansicht als Umriss, ausgeschnitten und in die Breite gezogen, oben schmaler. Weiß wird der Lack, den Rest färbt nichts um ----
const profil = (P, b, eng) => { const s = new THREE.Shape(); P.forEach(([x, y, r], i) => i ? r ? s.quadraticCurveTo(r[0], r[1], x, y) : s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, { depth: b - .1, bevelSize: .05, bevelThickness: .05, bevelSegments: 1, curveSegments: 3 }); g.translate(0, 0, -(b - .1) / 2); const a = g.attributes.position; if (eng) for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) * (1 - eng * Math.max(0, a.getY(i) - .85))); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
const ART = { // [Umriss Karosserie, Umriss Fenster, Länge, Breite, Höhe, Räder]
  limo: [[[-2.1, .34], [-2.14, .72], [-1.98, .9, [-2.12, .88]], [-1.5, .94], [1, .92], [1.86, .8, [1.6, .88]], [2.1, .62, [2.08, .76]], [2.12, .34]], [[-1.62, .92], [-1.02, 1.36, [-1.2, 1.34]], [.05, 1.38], [.95, .9, [.5, 1.3]]], 2.1, 1.72, 1.41, [-1.3, 1.32]],
  kombi: [[[-2.1, .34], [-2.14, .8], [-2.04, .94], [1, .94], [1.8, .84, [1.5, .92]], [2.04, .62, [2.04, .78]], [2.06, .34]], [[-2.02, .94], [-1.78, 1.44, [-1.86, 1.42]], [.1, 1.46], [.98, .92, [.55, 1.36]]], 2.1, 1.74, 1.49, [-1.3, 1.28]],
  bus: [[[-2.4, .36], [-2.42, 1.9], [-2.3, 2.04, [-2.42, 2.04]], [1.3, 2.04], [1.62, 1.9, [1.5, 2.03]], [2.08, 1.06, [1.86, 1.4]], [2.36, .92, [2.3, 1.02]], [2.4, .36]], null, 2.4, 1.86, 2.08, [-1.5, 1.5]],
};
export function auto(art) {
  const [K, F, l, b, h, R] = ART[art], L = [[profil(K, b, 0), '#ffffff']], D = '#141820', G = '#26313f', H = b / 2;
  if (F) { const m = (F[0][0] + F[3][0]) / 2; L.push([profil(F, b - .14, .34), G]); const dach = F.map(([x, y, r]) => [m + (x - m) * .62, y, r]); L.push([box(dach[2][0] - dach[1][0] + .5, .05, b - .46), '#ffffff', [(dach[1][0] + dach[2][0]) / 2, h - .02, 0]]); for (const q of [-1, 1]) for (const x of [-.42, F[1][0] - .1]) L.push([box(.09, .46, .05), '#ffffff', [x, 1.13, q * (H - .15)], [q * -14, 0, 0]]); }
  else { for (const q of [-1, 1]) { L.push([box(.95, .56, .04), G, [1.12, 1.52, q * (H + .01)]], [box(.03, 1.4, .03), '#b8b8b8', [.5, 1.1, q * (H + .01)]], [box(2.3, .03, .03), '#c8c8c8', [-1, 1.2, q * (H + .01)]]); } L.push([box(.05, .82, b - .24), G, [1.87, 1.48, 0], [0, 0, 28]], [box(.04, .6, b - .5), G, [-2.46, 1.56, 0]]); }
  for (const x of R) for (const q of [-1, 1]) { const z = q * (H - .1); L.push([cyl(.4, .4, .26, 10), '#0c0e14', [x, .36, z - q * .05], [90, 0, 0]], [cyl(.33, .33, .24, 12), D, [x, .33, z], [90, 0, 0]], [cyl(.2, .2, .26, 10), '#a4a8b0', [x, .33, z], [90, 0, 0]], [cyl(.06, .06, .28, 6), '#50545e', [x, .33, z], [90, 0, 0]]); }
  for (const q of [-1, 1]) L.push([box(.1, .14, .4), '#f4f1dc', [l - .03, .7, q * (H - .3)]], [box(.08, .16, .34), '#c22a26', [-l - .06, .76, q * (H - .25)]], [box(.14, .12, .2), '#ffffff', [.86, 1, q * (H + .1)]], [box(.16, .03, .03), D, [-.1, .82, q * (H + .01)]], [box(.02, .5, .012), '#8a8a8a', [.42, .66, q * (H + .005)]], [box(.02, .5, .012), '#8a8a8a', [-.5, .66, q * (H + .005)]]);
  L.push([box(.06, .16, b * .5), D, [l + .02, .5, 0]], [box(.04, .12, .5), '#e8e8e4', [l + .06, .5, 0]], [box(.04, .12, .5), '#e8e8e4', [-l - .09, .6, 0]], [box(2 * l - .5, .14, b - .12), D, [0, .32, 0]]); return merge(L.map(([g, ...r]) => [g.index ? g.toNonIndexed() : g, ...r]));
}

// Weicher Schatten unter allem, was dasteht
export const schatten = () => ({ form: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat: new THREE.MeshBasicMaterial({ color: '#0c0a18', transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTexture(64, 64, c => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }) });

// Fahrtwind: dünne Striche, die in der Luft stehen. Wer schnell läuft, fährt oder fliegt, saust an ihnen vorbei
export class Fahrtwind {
  constructor(scene) { const n = 30; this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }), n); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.o = Array.from({ length: n }, () => [Math.random() * 14, Math.random() * 3.6, Math.random() * 14, .5 + Math.random()]); this.v = new THREE.Vector3(); this.war = null; this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.L = new THREE.Vector3(); this.M = new THREE.Matrix4(); }
  update(dt, x, z, cam, aus) {
    if (this.war && dt > 0) { const dx = (x - this.war[0]) / dt, dz = (z - this.war[1]) / dt; if (Math.hypot(dx, dz) < 40) this.v.lerp(this.X.set(dx, 0, dz), 1 - Math.exp(-dt * 5)); } this.war = [x, z]; const s = this.v.length(), k = aus ? 0 : Math.max(0, Math.min(1, (s - 7.5) / 6)); this.m.visible = k > .02; if (!this.m.visible) return; this.m.material.opacity = k * .3;
    const X = this.X.copy(this.v).divideScalar(s), wrap = (a, c) => ((a - c + 7) % 14 + 14) % 14 + c - 7; this.o.forEach((o, i) => { const a = wrap(o[0], x), b = wrap(o[2], z), y = Math.max(.15, cam.y - 1.9 + o[1]), l = (.5 + k * 1.9) * o[3], r = Math.abs((a - x) * X.z - (b - z) * X.x) < .8 ? 0 : 1; this.Z.set(cam.x - a, cam.y - y, cam.z - b); this.Y.crossVectors(this.Z, X).normalize(); this.M.makeBasis(this.L.copy(X).multiplyScalar(l), this.Y.multiplyScalar(.012 * r), this.Z.normalize()); this.M.setPosition(a, y, b); this.m.setMatrixAt(i, this.M); }); this.m.instanceMatrix.needsUpdate = true;
  }
}
