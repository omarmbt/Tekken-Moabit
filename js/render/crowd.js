// Zuschauer mit wehenden Flaggen. Nur Optik: sie jubeln lauter und höher, wenn viel passiert (excite 0 bis 1).
import * as THREE from 'three';
import { merge, blob, cyl, box, toon, canvasTexture } from './build.js';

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

const SKIN = ['#f0c8a4', '#d9a272', '#b57a4c', '#8a5636', '#5e3a26'], HAIR = ['#17120f', '#3a2418', '#6b4226', '#c9973f'], CLOTH = ['#e5383b', '#2f7fd6', '#ffd21f', '#2a9d5b', '#f2eee6', '#ff7a2f', '#7a4fc0', '#24222c', '#e8567a', '#1f8f88'], BAG = Array.from({ length: 7 }, (_, i) => i);
export class Crowd {
  constructor() { this.t = { value: 0 }; this.e = { value: 0 }; this.flag = 0; this.people = null; this.cloth = null; }
  materials() {
    if (this.people) return; const uni = s => { s.uniforms.uT = this.t; s.uniforms.uE = this.e; };
    // aB = [Takt, Arm-Anteil, Schulterhöhe]: Hüpfen und Arme schwenken
    this.people = toon(); this.people.onBeforeCompile = s => { uni(s); s.vertexShader = 'uniform float uT, uE; attribute vec3 aB;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float j = abs(sin(uT * (3.2 + fract(aB.x * 7.3) * 1.6) + aB.x * 6.28)); transformed.y += j * (.03 + .17 * uE); float sw = sin(uT * 4.1 + aB.x * 9.) * (.14 + .3 * uE) * abs(aB.y); transformed.x += sw * (position.y - aB.z) * step(aB.z, position.y);`); };
    this.cloth = new THREE.MeshStandardMaterial({ map: flagMap(), side: THREE.DoubleSide, roughness: .85, envMapIntensity: .5 }); this.cloth.onBeforeCompile = s => { uni(s); s.vertexShader = 'uniform float uT, uE; attribute vec3 aF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float u = aF.x, w = uT * (5.2 + aF.y) + aF.y * 6.28; float sway = sin(uT * 1.9 + aF.y * 5.) * (.10 + .16 * uE) * (position.y - .9) * .55; transformed.x += sway - u * u * .05; transformed.z += sin(w - u * 6.5) * .13 * u + cos(w * .7 - u * 4.) * .05 * u; transformed.y += sin(w - u * 5. + 1.) * .045 * u - u * u * .05;`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
objectNormal = normalize(vec3(cos(uT * (5.2 + aF.y) + aF.y * 6.28 - aF.x * 6.5) * .75 * min(1., aF.x * 3.), 0., 1.));`); };
  }
  // Eine Reihe Leute. g = Seite der Arena (z zeigt zum Kampf), spots = [[x, z, y?], ...]
  row(g, spots, rnd) {
    this.materials(); const pick = a => a[Math.floor(rnd() * a.length)], parts = [], beat = [], F = { p: [], n: [], u: [], f: [], i: [] }, poles = [], pb = [];
    const push = (list, seed, sh) => { for (const [geo, ...r] of list) { const n = geo.index ? geo.index.count : geo.attributes.position.count, arm = r[4]; parts.push([geo, r[0], r[1], r[2], r[3]]); for (let k = 0; k < n; k++) beat.push(seed, arm || 0, sh); } };
    spots.forEach(([x, z, y = 0], k) => {
      const seed = rnd(), h = .92 + rnd() * .16, sk = pick(SKIN), top = pick(CLOTH), leg = pick(['#24304a', '#2b2b34', '#5a4a3a', '#3d5a80']), hair = pick(HAIR), flag = k % 2 === 0, L = [], Y = v => y + v * h;
      for (const q of [-.09, .09]) L.push([blob(.16, .84 * h, .17, .6, 7), leg, [x + q, Y(.42), z]]); L.push([blob(.42, .66 * h, .27, .65, 9), top, [x, Y(1.1), z]], [blob(.21, .27, .23, .95, 9), sk, [x, Y(1.6), z]]);
      const style = rnd(); if (style < .24) L.push([blob(.27, .33, .27, .9, 9), pick(CLOTH), [x, Y(1.61), z - .035]], [blob(.34, .16, .26, .8, 8), pick(CLOTH), [x, Y(1.42), z]], [blob(.17, .2, .08, .9, 7), sk, [x, Y(1.6), z + .1]]); else if (style < .4) L.push([blob(.25, .13, .26, .8, 8), pick(CLOTH), [x, Y(1.71), z]], [box(.18, .02, .14), '#24222c', [x, Y(1.67), z + .16]]); else L.push([blob(.25, .2, .25, .85, 8), hair, [x, Y(1.69), z - .03]], ...(style > .7 ? [[blob(.24, .38, .12, .8, 7), hair, [x, Y(1.5), z - .11]]] : []));
      for (const e of [-.05, .05]) L.push([blob(.03, .04, .02, 1, 5), '#17121f', [x + e, Y(1.62), z + .112]]); L.push([blob(.07, .045, .02, .9, 5), '#7a1f24', [x, Y(1.53), z + .108]]);
      const up = flag || rnd() < .62; for (const q of [-1, 1]) if (up) L.push([blob(.115, .36, .12, .8, 7), top, [x + q * .25, Y(1.46), z + .02], [0, 0, q * -24], 1, 1], [blob(.09, .34, .09, .85, 7), sk, [x + q * .32, Y(1.76), z + .03], [0, 0, q * 6], 1, 1], [blob(.1, .11, .1, 1, 6), sk, [x + q * .31, Y(1.95), z + .03], undefined, 1, 1]); else L.push([blob(.115, .34, .12, .8, 7), top, [x + q * .25, Y(1.17), z + .02], [0, 0, q * 12]], [blob(.09, .3, .09, .85, 7), sk, [x + q * .2, Y(1.05), z + .17], [70, 0, q * -20]]);
      push(L, seed, Y(1.32));
      if (flag) { // Flagge an der Stange
        const id = BAG[this.flag++ % 7], px = x + .31, y0 = Y(1.9), top_ = y0 + .62, s2 = seed; poles.push([cyl(.014, .014, 1.3, 6), '#e8dcc0', [px, y0, z + .05]]); pb.push(s2);
        const w = 1.02, hh = .68, n = 10, b = F.p.length / 3; for (let r = 0; r <= 2; r++) for (let q = 0; q <= n; q++) { const u = q / n; F.p.push(px + u * w, top_ - r / 2 * hh, z + .05); F.n.push(0, 0, 1); F.u.push((id % 4 + .006 + u * .988) / 4, 1 - (Math.floor(id / 4) + .01 + r / 2 * .98) / 2); F.f.push(u, s2, 0); }
        for (let r = 0; r < 2; r++) for (let q = 0; q < n; q++) { const a = b + r * (n + 1) + q; F.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      }
    });
    const geo = merge(parts); geo.setAttribute('aB', new THREE.Float32BufferAttribute(beat, 3)); g.add(new THREE.Mesh(geo, this.people));
    if (poles.length) { const pg = merge(poles), n = pg.attributes.position.count / poles.length, a = []; pb.forEach(s => { for (let k = 0; k < n; k++) a.push(0, s, 0); }); pg.setAttribute('aF', new THREE.Float32BufferAttribute(a, 3)); const pm = this.poleMat ||= (() => { const m = toon(); m.onBeforeCompile = s => { s.uniforms.uT = this.t; s.uniforms.uE = this.e; s.vertexShader = 'uniform float uT, uE; attribute vec3 aF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT * 1.9 + aF.y * 5.) * (.10 + .16 * uE) * (position.y - .9) * .55;'); }; return m; })(); g.add(new THREE.Mesh(pg, pm));
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(F.p, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(F.n, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(F.u, 2)); fg.setAttribute('aF', new THREE.Float32BufferAttribute(F.f, 3)); fg.setIndex(F.i); g.add(new THREE.Mesh(fg, this.cloth)); }
  }
  update(dt, excite) { this.t.value += dt * (1 + excite * .5); this.e.value += (excite - this.e.value) * (1 - Math.exp(-dt * 5)); }
}
