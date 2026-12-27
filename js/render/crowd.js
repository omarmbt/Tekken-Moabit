// Zuschauer mit wehenden Flaggen. Nur Optik: sie jubeln lauter und höher, wenn viel passiert (excite 0 bis 1).
import * as THREE from 'three';
import { merge, cyl, toon, canvasTexture } from './build.js';

// Flaggen in einem gemeinsamen Bild, 4 x 2 Felder zu 192 x 128
const star = (c, x, y, r, n = 5, inner = .4, rot = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
const bars = (c, W, H, ...cols) => cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * H / cols.length, W, H / cols.length + 1); });
const wedge = (c, W, H, col, k = 1 / 3) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * k, H / 2); c.lineTo(0, H); c.fill(); };
const moon = (c, x, y, r, col, back, dx, r2) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = back; c.beginPath(); c.arc(x + dx, y, r2, 0, 7); c.fill(); };
const FLAGS = [
  (c, W, H) => { bars(c, W, H, '#111111', '#ffffff', '#149954'); wedge(c, W, H, '#e4312b'); }, // Palästina
  (c, W, H) => { c.fillStyle = '#1f8fe0'; c.fillRect(0, 0, W, H); for (const [col, w] of [['#f7d618', .36], ['#ce1021', .22]]) { c.strokeStyle = col; c.lineWidth = H * w; c.beginPath(); c.moveTo(-10, H + 7); c.lineTo(W + 10, -7); c.stroke(); } c.fillStyle = '#f7d618'; star(c, W * .17, H * .25, H * .19); }, // DR Kongo
  (c, W, H) => { bars(c, W, H, '#d21034', '#ffffff', '#111111'); wedge(c, W, H, '#007229'); }, // Sudan
  (c, W, H) => { c.fillStyle = '#e30a17'; c.fillRect(0, 0, W, H); moon(c, W * .34, H / 2, H * .25, '#ffffff', '#e30a17', H * .0625, H * .2); c.fillStyle = '#ffffff'; star(c, W * .53, H / 2, H * .125, 5, .382, Math.PI); }, // Türkei
  (c, W, H) => { bars(c, W, H, '#ed2024', '#ffffff', '#278e43'); c.fillStyle = '#febd11'; star(c, W / 2, H / 2, H * .25, 21, .62); }, // Kurdistan
  (c, W, H) => { c.fillStyle = '#006633'; c.fillRect(0, 0, W / 2, H); c.fillStyle = '#ffffff'; c.fillRect(W / 2, 0, W / 2, H); c.save(); c.fillStyle = '#d21034'; c.beginPath(); c.arc(W / 2, H / 2, H * .25, .72, 5.56); c.arc(W / 2 + H * .0625, H / 2, H * .2, 5.42, .86, true); c.closePath(); c.fill(); star(c, W * .555, H / 2, H * .125, 5, .382, Math.PI); c.restore(); }, // Algerien
  (c, W, H) => { // weiße Friedenstaube mit Ölzweig
    c.fillStyle = '#3f9be0'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(W * .24, H * .42); c.quadraticCurveTo(W * .3, H * .3, W * .38, H * .4); c.quadraticCurveTo(W * .42, H * .12, W * .66, H * .08); c.quadraticCurveTo(W * .62, H * .3, W * .58, H * .42); c.quadraticCurveTo(W * .74, H * .5, W * .86, H * .44); c.quadraticCurveTo(W * .8, H * .72, W * .6, H * .76); c.quadraticCurveTo(W * .4, H * .82, W * .33, H * .56); c.quadraticCurveTo(W * .3, H * .5, W * .24, H * .42); c.fill();
    c.strokeStyle = '#cfe6f7'; c.lineWidth = 2.5; for (const k of [0, .06, .12]) { c.beginPath(); c.moveTo(W * (.47 + k), H * .42); c.quadraticCurveTo(W * (.5 + k), H * .28, W * (.58 + k * .5), H * (.16 + k)); c.stroke(); } c.fillStyle = '#17324a'; c.beginPath(); c.arc(W * .3, H * .41, 2.6, 0, 7); c.fill(); c.fillStyle = '#f0a02f'; c.beginPath(); c.moveTo(W * .245, H * .4); c.lineTo(W * .205, H * .45); c.lineTo(W * .25, H * .46); c.fill();
    c.strokeStyle = '#2f8f3f'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * .215, H * .44); c.quadraticCurveTo(W * .17, H * .54, W * .12, H * .7); c.stroke(); c.fillStyle = '#2f8f3f'; for (const [x, y, a] of [[.19, .5, .6], [.155, .5, 2.4], [.17, .6, .6], [.125, .6, 2.4], [.145, .7, .6]]) { c.beginPath(); c.ellipse(W * x, H * y, 8, 3.4, a, 0, 7); c.fill(); }
  },
];
let atlas = null; const flagMap = () => atlas ||= canvasTexture(768, 256, c => { for (let i = 0; i < 8; i++) { c.save(); c.translate(i % 4 * 192, Math.floor(i / 4) * 128); c.beginPath(); c.rect(0, 0, 192, 128); c.clip(); FLAGS[i % FLAGS.length](c, 192, 128); c.restore(); } });

const SKIN = ['#f0c6a2', '#d9a676', '#c08a5c', '#94603e', '#6a4530'], HAIR = ['#120e0c', '#1c1411', '#2c1c14', '#4a3020', '#7a5a34'], TOP = ['#34373f', '#50545e', '#34496a', '#6a2c30', '#4c5a40', '#8a8074', '#b4b0a6', '#7a583a', '#24262c', '#983a32', '#3f6488'], LEG = ['#1f2229', '#2a3448', '#3a3f47', '#4a4034', '#17181c'], SCARF = ['#2f3b4c', '#7c6a5c', '#5a2f38', '#8f8a80', '#24262c', '#46594e'];
// Leute aus tools/figuren/leute.py: fertige Haltungen, jeder bekommt eigene Farben
let people = null; const load = () => people ||= fetch(new URL('../../assets/figuren/leute.bin', import.meta.url).href + new URL(import.meta.url).search).then(r => { if (!r.ok) throw new Error('leute ' + r.status); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; return H.map(h => { const q = { ...h, pos: new Int16Array(b, o, h.n * 4), nor: new Int8Array(b, o + h.n * 8, h.n * 4), col: new Uint8Array(b, o + h.n * 12, h.n * 4), tri: new Uint16Array(b, o + h.n * 16, h.t * 3) }; o += h.n * 16 + Math.ceil(h.t * 6 / 4) * 4; return q; }); }).catch(() => { people = null; return []; });
export class Crowd {
  constructor() { this.t = { value: 0 }; this.e = { value: 0 }; this.flag = 0; this.people = null; this.cloth = null; }
  materials() {
    if (this.people) return; const uni = s => { s.uniforms.uT = this.t; s.uniforms.uE = this.e; };
    // aB = [Takt, Arm-Anteil, Schulterhöhe]: Hüpfen und Arme schwenken
    this.people = toon({ roughness: .9, envMapIntensity: 1.5 }); this.people.onBeforeCompile = s => { uni(s); s.vertexShader = 'uniform float uT, uE; attribute vec3 aB;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb; vColor.a = 1.;').replace('#include <begin_vertex>', `#include <begin_vertex>
float j = abs(sin(uT * (3.2 + fract(aB.x * 7.3) * 1.6) + aB.x * 6.28)); transformed.y += j * (.012 + .16 * uE) * smoothstep(0., .5, uE + aB.y * .0 + .15); float br = sin(uT * 1.3 + aB.x * 20.); transformed.x += br * .018 * max(0., position.y - aB.z + 1.1); transformed.z += sin(uT * .9 + aB.x * 11.) * .014 * max(0., position.y - aB.z + 1.1); float sw = sin(uT * 4.1 + aB.x * 9.) * (.05 + .22 * uE) * abs(aB.y); transformed.x += sw * (position.y - aB.z) * step(aB.z, position.y);`); };
    this.cloth = new THREE.MeshStandardMaterial({ map: flagMap(), side: THREE.DoubleSide, roughness: .85, envMapIntensity: .5 }); this.cloth.onBeforeCompile = s => { uni(s); s.vertexShader = 'uniform float uT, uE; attribute vec3 aF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float u = aF.x, w = uT * (5.2 + aF.y) + aF.y * 6.28; float sway = sin(uT * 1.9 + aF.y * 5.) * (.10 + .16 * uE) * (position.y - .9) * .55; transformed.x += sway - u * u * .05; transformed.z += sin(w - u * 6.5) * .13 * u + cos(w * .7 - u * 4.) * .05 * u; transformed.y += sin(w - u * 5. + 1.) * .045 * u - u * u * .05;`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
objectNormal = normalize(vec3(cos(uT * (5.2 + aF.y) + aF.y * 6.28 - aF.x * 6.5) * .75 * min(1., aF.x * 3.), 0., 1.));`); };
  }
  // Eine Reihe Leute. g = Seite der Arena (z zeigt zum Kampf), spots = [[x, z, y?], ...]
  row(g, spots, rnd) {
    this.materials(); const pick = a => a[Math.floor(rnd() * a.length)], F = { p: [], n: [], u: [], f: [], i: [] }, poles = [], pb = [], who = [];
    spots.forEach(([x, z, y = 0], k) => {
      const flag = k % 2 === 0, w = { x, y, z, flag, seed: rnd(), h: .95 + rnd() * .11, turn: (rnd() - .5) * .5, kind: rnd(), cols: [null, pick(SKIN), pick(TOP), pick(LEG), pick(HAIR), pick(SCARF)] }; who.push(w);
      if (flag) { // Flagge an der Stange
        w.turn *= .3; const id = this.flag++ % 7, px = x + (.31 * Math.cos(w.turn) + .05 * Math.sin(w.turn)) * w.h, y0 = y + 1.93 * w.h, top_ = y0 + .62, s2 = w.seed; poles.push([cyl(.013, .013, 1.3, 6), '#6b5a44', [px, y0, z + .05]]); pb.push(s2);
        const W = 1.02, hh = .68, n = 10, b = F.p.length / 3; for (let r = 0; r <= 2; r++) for (let q = 0; q <= n; q++) { const u = q / n; F.p.push(px + u * W, top_ - r / 2 * hh, z + .05); F.n.push(0, 0, 1); F.u.push((id % 4 + .006 + u * .988) / 4, 1 - (Math.floor(id / 4) + .01 + r / 2 * .98) / 2); F.f.push(u, s2, 0); }
        for (let r = 0; r < 2; r++) for (let q = 0; q < n; q++) { const a = b + r * (n + 1) + q; F.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      }
    });
    load().then(M => { if (M.length) g.add(new THREE.Mesh(gather(M, who), this.people)); });
    if (poles.length) { const pg = merge(poles), n = pg.attributes.position.count / poles.length, a = []; pb.forEach(s => { for (let k = 0; k < n; k++) a.push(0, s, 0); }); pg.setAttribute('aF', new THREE.Float32BufferAttribute(a, 3)); const pm = this.poleMat ||= (() => { const m = toon(); m.onBeforeCompile = s => { s.uniforms.uT = this.t; s.uniforms.uE = this.e; s.vertexShader = 'uniform float uT, uE; attribute vec3 aF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT * 1.9 + aF.y * 5.) * (.10 + .16 * uE) * (position.y - .9) * .55;'); }; return m; })(); g.add(new THREE.Mesh(pg, pm));
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(F.p, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(F.n, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(F.u, 2)); fg.setAttribute('aF', new THREE.Float32BufferAttribute(F.f, 3)); fg.setIndex(F.i); g.add(new THREE.Mesh(fg, this.cloth)); }
  }
  update(dt, excite) { this.t.value += dt * (1 + excite * .5); this.e.value += (excite - this.e.value) * (1 - Math.exp(-dt * 5)); }
}
// Alle Leute einer Reihe in einer Form: ein einziger Zeichenaufruf
function gather(M, who) {
  const f = M.filter(m => m.flag), o = M.filter(m => !m.flag), L = who.map(w => { const a = w.flag ? f : o; return a[Math.floor(w.kind * a.length)]; }), N = L.reduce((a, m) => a + m.n, 0), T = L.reduce((a, m) => a + m.t * 3, 0), pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), col = new Uint8Array(N * 4), beat = new Float32Array(N * 3), tri = new Uint32Array(T), c = new THREE.Color(); let v = 0, t = 0;
  who.forEach((w, k) => {
    const m = L[k], C = Math.cos(w.turn), S = Math.sin(w.turn), pal = w.cols.map(h => h && c.set(h).toArray());
    for (let i = 0; i < m.t * 3; i++) tri[t++] = m.tri[i] + v;
    for (let i = 0; i < m.n; i++, v++) {
      const a = i * 4, b = v * 3, x = m.pos[a] / 1e4 * w.h, y = m.pos[a + 1] / 1e4 * w.h, z = m.pos[a + 2] / 1e4 * w.h; pos[b] = w.x + x * C + z * S; pos[b + 1] = w.y + y; pos[b + 2] = w.z - x * S + z * C;
      nor[v * 4] = m.nor[a] * C + m.nor[a + 2] * S; nor[v * 4 + 1] = m.nor[a + 1]; nor[v * 4 + 2] = -m.nor[a] * S + m.nor[a + 2] * C; const p = pal[m.col[a + 3]]; for (let q = 0; q < 3; q++) { const s = m.col[a + q] / 255; col[v * 4 + q] = Math.min(255, 255 * Math.sqrt(p ? p[q] * s * 3.4 : s ** 2.2)); }
      beat[b] = w.seed; beat[b + 1] = m.pos[a + 3] / 1000; beat[b + 2] = w.y + 1.4 * w.h;
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(beat, 3)); g.setIndex(new THREE.BufferAttribute(tri, 1)); return g;
}
