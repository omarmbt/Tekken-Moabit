// Leute, die durch die offene Welt laufen: nur Optik, nie ein Ziel, nie im Weg. Alle zusammen ein Zeichenaufruf, Arme und Beine schwingt der Grafikchip.
// Sie bleiben kurz stehen, wenn man an ihnen vorbeigeht, spannen bei Regen Schirme auf und laufen weg, sobald gekämpft wird.
import { hole } from './datei.js';
import * as THREE from 'three';
import { toon, merge, cyl } from './build.js';
import { STRASSEN, inWand } from '../sim/karte.js';

const MAX = 14, HAUT = ['#f0c6a2', '#d9a676', '#c08a5c', '#94603e', '#6a4530'], HAAR = ['#120e0c', '#1c1411', '#2c1c14', '#4a3020', '#7a5a34'], OBEN = ['#5a6a86', '#a8433c', '#c9a25a', '#4c7a5c', '#8a8074', '#d8d2c4', '#3f6488', '#8a5a7a', '#34373f', '#d08a4a'], HOSE = ['#26303f', '#3a4658', '#4a4a4e', '#5a4c3a', '#1f2229'], TUCH = ['#2f3b4c', '#a85a4c', '#c9a03a', '#46594e'], SCHIRM = ['#c23a32', '#2f5f9a', '#d8a83a', '#2a2a34', '#3f8a6a', '#8a4a8a'], pick = a => a[Math.floor(Math.random() * a.length)];
let laden = null; const formen = () => laden ||= hole(new URL('../../assets/figuren/passanten.bin', import.meta.url).href + new URL(import.meta.url).search).then(b => { const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; return H.map(h => { const q = { ...h, pos: new Int16Array(b, o, h.n * 4), nor: new Int8Array(b, o + h.n * 8, h.n * 4), col: new Uint8Array(b, o + h.n * 12, h.n * 4), tri: new Uint16Array(b, o + h.n * 16, h.t * 3) }; o += h.n * 16 + Math.ceil(h.t * 6 / 4) * 4; return q; }); }).catch(() => []);
// Stellen auf den Straßen, an denen jemand loslaufen kann
const STELLEN = STRASSEN.flatMap(S => S.linien.flatMap(p => { const L = []; for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (let d = 4; d < l; d += 9) L.push({ p, i, d, kiez: S.kiez, x: p[i] + (p[i + 2] - p[i]) * d / l, z: p[i + 1] + (p[i + 3] - p[i + 1]) * d / l }); } return L; }));

export class Passanten {
  constructor(scene, schatten) {
    this.P = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, 0)); this.Q = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, 0)); this.L = Array.from({ length: MAX }, () => ({ an: false, k: 0 })); this.t = 0; this.schirm = 0;
    const m = this.mat = toon({ roughness: .9, envMapIntensity: 1 }); m.onBeforeCompile = s => { s.uniforms.uP = { value: this.P }; s.uniforms.uQ = { value: this.Q }; s.vertexShader = `uniform vec4 uP[${MAX}], uQ[${MAX}]; attribute vec3 aG;
vec2 dreh(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
` + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb; vColor.a = 1.;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
int gi = int(aG.x + .5); vec4 gp = uP[gi], gq = uQ[gi]; float gs = clamp(position.x / .045, -1., 1.), gb = sin(gp.w) * gs, ga = aG.z > .5 ? 0. : smoothstep(.93, .8, position.y) * gb * .52 * gq.y, gr = aG.z > .5 ? 0. : -gb * .5 * gq.y * aG.y, gk = aG.z > .5 ? 0. : smoothstep(.54, .42, position.y) * max(0., cos(gp.w) * gs) * .95 * gq.y;
if (aG.y > .02) { ga = 0.; gk = 0.; } objectNormal.zy = dreh(objectNormal.zy, ga + gr - gk); objectNormal.xz = vec2(objectNormal.x * cos(gp.z) + objectNormal.z * sin(gp.z), -objectNormal.x * sin(gp.z) + objectNormal.z * cos(gp.z));`).replace('#include <begin_vertex>', `vec3 transformed = position;
if (aG.z > .5) { transformed.xz *= gq.z; transformed.y = mix(1.1, transformed.y, gq.z); if (gq.z < .02) transformed = vec3(0., 1., 0.); }
else { vec2 v = transformed.zy; v.y -= .49; v = dreh(v, -gk); v.y += .49; if (aG.y > .02) { v.y -= 1.4; v = dreh(v, gr); v.y += 1.4; } else { v.y -= .9; v = dreh(v, ga); v.y += .9; } transformed.zy = v; }
transformed.y += (abs(cos(gp.w)) - 1.) * .035 * gq.y; transformed.z += max(0., transformed.y - .9) * gq.w; transformed *= gq.x; transformed.xz = vec2(transformed.x * cos(gp.z) + transformed.z * sin(gp.z), -transformed.x * sin(gp.z) + transformed.z * cos(gp.z)) + gp.xy;`).replace('dreh(objectNormal.zy', 'dreh(objectNormal.zy'); }; m.customProgramCacheKey = () => 'passanten';
    this.o = new THREE.Mesh(new THREE.BufferGeometry(), m); this.o.frustumCulled = false; this.o.receiveShadow = true; this.o.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); this.o.geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); this.o.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array(12).fill(1), 4)); this.o.geometry.setAttribute('aG', new THREE.Float32BufferAttribute(Array(9).fill(0), 3)); scene.add(this.o);
    this.S = new THREE.InstancedMesh(schatten.form, schatten.mat, MAX); this.S.frustumCulled = false; this.S.renderOrder = 1; this.S.count = 0; scene.add(this.S); this.sm = new THREE.Matrix4(); formen().then(M => { if (M.length) this.bauen(M); });
  }
  bauen(M) { // vierzehn verschiedene Leute, jeder mit eigenen Farben, dazu je ein Schirm
    const S = merge([[new THREE.ConeGeometry(.62, .26, 10, 1, true), '#ffffff', [.06, 2.12, .05]], [cyl(.012, .012, 1.05, 5), '#404048', [.06, 1.62, .05]]]), sn = S.attributes.position.count, wer = Array.from({ length: MAX }, (_, i) => M[i % M.length]), N = wer.reduce((a, m) => a + m.n + sn, 0), T = wer.reduce((a, m) => a + m.t * 3 + sn * 2, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Uint8Array(N * 4).fill(255), g = new Float32Array(N * 3), tri = new Uint32Array(T), c = new THREE.Color(); let v = 0, t = 0;
    wer.forEach((m, k) => {
      const pal = [null, pick(HAUT), pick(OBEN), pick(HOSE), pick(HAAR), pick(TUCH)].map(h => h && c.set(h).toArray()), h = .94 + Math.random() * .1; for (let i = 0; i < m.t * 3; i++) tri[t++] = m.tri[i] + v;
      for (let i = 0; i < m.n; i++, v++) { for (let q = 0; q < 3; q++) { pos[v * 3 + q] = m.pos[i * 4 + q] / 1e4 * h; nor[v * 3 + q] = m.nor[i * 4 + q] / 127; } const p = pal[m.col[i * 4 + 3]]; for (let q = 0; q < 3; q++) { const s = m.col[i * 4 + q] / 255; col[v * 4 + q] = Math.min(255, 255 * Math.sqrt(p ? p[q] * s * 3.2 : s ** 2.2)); } g[v * 3] = k; g[v * 3 + 1] = m.pos[i * 4 + 3] / 1000; }
      c.set(SCHIRM[k % SCHIRM.length]); const a = S.attributes, f = [c.r, c.g, c.b]; for (let i = 0; i < sn; i += 3) tri.set([v + i, v + i + 1, v + i + 2, v + i + 2, v + i + 1, v + i], t), t += 6; // von beiden Seiten zu sehen
      for (let i = 0; i < sn; i++, v++) { for (let q = 0; q < 3; q++) { pos[v * 3 + q] = a.position.array[i * 3 + q]; nor[v * 3 + q] = a.normal.array[i * 3 + q]; const w = a.color.array[i * 3 + q]; col[v * 4 + q] = 255 * Math.sqrt(w > .9 ? f[q] : w); } g[v * 3] = k; g[v * 3 + 2] = 1; }
    });
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); G.setAttribute('aG', new THREE.BufferAttribute(g, 3)); G.setIndex(new THREE.BufferAttribute(tri, 1)); this.o.geometry.dispose(); this.o.geometry = G; this.da = true;
  }
  // Abstand zur Straßenmitte, sodass man auf dem Gehweg vor den Häusern läuft. 0 = hier geht es nicht
  rand(x, z, nx, nz) { let w = 0; for (let d = 2.5; d < 17; d += .75) if (inWand(x + nx * d, 1, z + nz * d)) { w = d; break; } const o = w - 1.9; return !w || o < 3 ? 0 : o; }
  neu(o, x, z, yaw, offen, erst) {
    if (!this.nah || erst || Math.hypot(x - this.nah.x, z - this.nah.z) > 15) this.nah = { x, z, L: STELLEN.filter(s => offen >> s.kiez & 1 && Math.hypot(s.x - x, s.z - z) < 72) }; const L = this.nah.L; if (!L.length) return;
    for (let n = 0; n < 12; n++) {
      const s = L[Math.floor(Math.random() * L.length)], d = Math.hypot(s.x - x, s.z - z); if (d > 72 || d < (erst ? 9 : 26)) continue; if (!erst && d < 50 && ((s.x - x) * -Math.sin(yaw) + (s.z - z) * -Math.cos(yaw)) / d > .45) continue; // nicht vor den Augen auftauchen
      const { p, i } = s, l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), dx = (p[i + 2] - p[i]) / l, dz = (p[i + 3] - p[i + 1]) / l, q = Math.random() < .5 ? 1 : -1, r = this.rand(s.x, s.z, -dz * q, dx * q); if (!r) continue;
      Object.assign(o, { an: true, k: erst ? 1 : 0, p, i, d: s.d, seite: q, off: r, will: r, vor: Math.random() < .5 ? 1 : -1, v: 1.15 + Math.random() * .5, x: s.x - dz * q * r, z: s.z + dx * q * r, a: 0, ph: Math.random() * 6, amp: 1, halt: 0, warte: 0, n: 0 }); o.a = Math.atan2(dx * o.vor, dz * o.vor); return;
    }
  }
  // w: { n = wie viele, regen, flucht = in der Nähe wird gekämpft, offen = Kieze }
  update(dt, x, z, yaw, w) {
    if (!this.da) return; const erst = !this.lief || Math.hypot(x - this.lief[0], z - this.lief[1]) > 60; this.lief = [x, z]; this.schirm += ((w.regen > .3 ? 1 : 0) - this.schirm) * (1 - Math.exp(-dt * 3)); let c = 0;
    this.L.forEach((o, k) => {
      const Q = this.Q[k], P = this.P[k]; if (erst) o.an = false; if (!o.an) { Q.x = 0; if (k < w.n && !(w.flucht && !erst) && (erst || Math.random() < dt * 2)) this.neu(o, x, z, yaw, w.offen, erst); return; }
      const dxs = o.x - x, dzs = o.z - z, weit = Math.hypot(dxs, dzs); if (weit > 82 || o.k <= 0 && o.weg) { o.an = o.weg = false; Q.x = 0; return; } if (k >= w.n && weit > 24) o.weg = true; o.k = Math.max(0, Math.min(1, o.k + (o.weg ? -dt : dt) * 1.6));
      const p = o.p, l = Math.hypot(p[o.i + 2] - p[o.i], p[o.i + 3] - p[o.i + 1]) || 1, dx = (p[o.i + 2] - p[o.i]) / l, dz = (p[o.i + 3] - p[o.i + 1]) / l, angst = w.flucht && weit < 34; if (angst && !o.angst) { o.vor = dx * dxs + dz * dzs > 0 ? 1 : -1; } o.angst = angst;
      if (!angst && weit < 2.4 && o.warte <= 0 && o.halt <= 0) { o.halt = 1.8; o.warte = 12; } o.halt -= dt; o.warte -= dt; const steht = o.halt > 0 && !angst, v = angst ? 4.6 : steht ? 0 : o.v * (w.regen > .5 ? 1.35 : 1); o.d += v * o.vor * dt;
      if (o.d < 0 || o.d > l) { const n = o.i + 2 * o.vor; if (n >= 0 && n + 3 < p.length) { o.i = n; const L = Math.hypot(p[n + 2] - p[n], p[n + 3] - p[n + 1]); o.d = o.vor > 0 ? 0 : L; } else { o.vor *= -1; o.d = Math.max(0, Math.min(l, o.d)); } }
      if (--o.n < 0) { o.n = 25; const r = this.rand(p[o.i] + dx * (o.d + o.vor * 2.5), p[o.i + 1] + dz * (o.d + o.vor * 2.5), -dz * o.seite, dx * o.seite); if (r) o.will = r; else { o.vor *= -1; } } o.off += Math.max(-dt * 1.4, Math.min(dt * 1.4, o.will - o.off));
      let tx = p[o.i] + dx * o.d - dz * o.seite * o.off, tz = p[o.i + 1] + dz * o.d + dx * o.seite * o.off; const mx = tx - o.x, mz = tz - o.z, m = Math.hypot(mx, mz), g = Math.min(1, dt * (v + 1.2) / (m || 1)); o.x += mx * g; o.z += mz * g; if (weit < .8 && weit > .01) { o.x += dxs / weit * dt * 2.5; o.z += dzs / weit * dt * 2.5; }
      const will = steht ? Math.atan2(-dxs, -dzs) : m > .004 ? Math.atan2(mx, mz) : o.a; o.a += Math.atan2(Math.sin(will - o.a), Math.cos(will - o.a)) * (1 - Math.exp(-dt * 7)); o.amp += ((steht ? 0 : angst ? 1.7 : 1) - o.amp) * (1 - Math.exp(-dt * 8)); o.ph += dt * v * (angst ? 3 : 4.3);
      P.set(o.x, o.z, o.a, o.ph); Q.set(o.k, o.amp, angst ? 0 : this.schirm, angst ? .16 : .02 * o.amp); this.sm.makeScale(.5 * o.k, 1, .5 * o.k); this.sm.setPosition(o.x, .03, o.z); this.S.setMatrixAt(c++, this.sm);
    }); this.S.count = c; this.S.instanceMatrix.needsUpdate = true;
  }
}
