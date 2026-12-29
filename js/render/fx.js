// Treffer-Effekte und Teilchen: Comic-Sterne, Splitter, Staub, Comic-Wörter, Bodenringe und Felsen.
import * as THREE from 'three';
import { canvasTexture, blob, merge, toon } from './build.js';
import { Energy } from './energy.js';
import { ELEMENTS } from '../data/elements.js';
import { GROUND } from './crater.js';
import { Teilchen, atlas } from './teilchen.js';

const INK = '#17121f', R = Math.random;
const star = (c, W, points, r1, r2, fill, edge) => {
  c.beginPath(); for (let i = 0; i < points * 2; i++) { const r = (i % 2 ? r2 : r1 * (.82 + .18 * ((i * 7) % 5) / 4)) * W, a = i / points * Math.PI; c.lineTo(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r); } c.closePath();
  if (edge) { c.strokeStyle = edge; c.lineWidth = W * .035; c.lineJoin = 'round'; c.stroke(); } c.fillStyle = fill; c.fill();
};
const word = (t, col) => canvasTexture(384, 192, (c, W, H) => {
  c.translate(W / 2, H / 2); c.rotate(-.1); c.font = 'italic 900 128px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = 34; c.strokeText(t, 4, 6, W - 50); c.strokeStyle = '#fff3dc'; c.lineWidth = 14; c.strokeText(t, 0, 0, W - 50); c.fillStyle = col; c.fillText(t, 0, 0, W - 50);
});
const T = (d, s = 128) => canvasTexture(s, s, d);
const drop = (c, k, dy) => { c.beginPath(); c.moveTo(64, 8 + dy); c.bezierCurveTo(64 + 14 * k, 40, 64 + 46 * k, 58, 64 + 40 * k, 90); c.bezierCurveTo(64 + 30 * k, 124, 64 - 30 * k, 124, 64 - 40 * k, 90); c.bezierCurveTo(64 - 44 * k, 66, 64 - 16 * k, 54, 64, 8 + dy); c.fill(); };
const layers = (c, list) => list.forEach(([k, col, dy]) => { c.fillStyle = col; drop(c, k, dy); });

// Trefferfunken aus dem Shop: tint = Farben der Funken, glow = Lichtschein, tex = zusätzliche Teilchen
const SPARKS = {
  gold: { tint: ['#ffd21f', '#fff0a0', '#ffae1f'], glow: '#ffd21f' },
  neon: { tint: ['#ff3df0', '#3df0ff', '#8a5aff'], glow: '#ff3df0' },
  sterne: { tint: ['#fff0a0'], glow: '#ffe27a', tex: 'dizzy', n: 3, g: 6, size: .17, life: .55 },
  konfetti: { tex: 'papier', n: 7, g: 5, size: .07, aspect: .6, life: .8, col: ['#ff4a4a', '#ffd21f', '#3fcf6a', '#3d9bff', '#ff6ad5'] },
  blitz: { tint: ['#ffe21f', '#ffffff'], glow: '#ffe21f', tex: 'bolt', n: 2, g: 2, size: .26, life: .3 },
};
export class Effects {
  constructor(scene) {
    this.scene = scene; this.k = 1; this.live = []; this.free = { true: [], false: [] }; this.rx = 1; this.rz = 0; this.v = new THREE.Vector3();
    this.en = new Energy(scene); const bogen = atlas({ // Teilchenbilder: [Kantenlänge, Malfunktion]
      drop: [64, (c, W) => { const g = c.createRadialGradient(W * .42, W * .4, 2, W / 2, W / 2, W * .42); g.addColorStop(0, '#d0201c'); g.addColorStop(.5, '#8e0a0c'); g.addColorStop(1, '#4a0306'); c.fillStyle = g; c.beginPath(); c.moveTo(W / 2, W * .04); c.quadraticCurveTo(W * .86, W * .52, W * .72, W * .78); c.arc(W / 2, W * .72, W * .22, .2, 2.94); c.quadraticCurveTo(W * .14, W * .52, W / 2, W * .04); c.fill(); }],
      fog: [256, (c, W) => { for (let i = 0; i < 46; i++) { const a = R() * 6.3, r = R() ** .6 * W * .27, x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r, q = W * (.10 + R() * .12), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } }],
      hit: [256, (c, W) => { const m = W / 2; c.translate(m, m); let g = c.createRadialGradient(0, 0, 0, 0, 0, m); g.addColorStop(0, 'rgba(255,244,220,1)'); g.addColorStop(.16, 'rgba(255,206,130,.95)'); g.addColorStop(.42, 'rgba(255,110,40,.34)'); g.addColorStop(1, 'rgba(190,30,10,0)'); c.fillStyle = g; c.fillRect(-m, -m, W, W); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + R() * .3, r = m * (.45 + R() * .53), w = .03 + R() * .045; const q = c.createLinearGradient(0, 0, Math.cos(a) * r, Math.sin(a) * r); q.addColorStop(0, 'rgba(255,250,235,1)'); q.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(Math.cos(a - w * 3) * m * .13, Math.sin(a - w * 3) * m * .13); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + w * 3) * m * .13, Math.sin(a + w * 3) * m * .13); c.fill(); } }],
      block: [256, (c, W) => { const m = W / 2; c.translate(m, m); let g = c.createRadialGradient(0, 0, 0, 0, 0, m); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(170,225,255,.9)'); g.addColorStop(.5, 'rgba(50,140,255,.3)'); g.addColorStop(1, 'rgba(30,90,255,0)'); c.fillStyle = g; c.fillRect(-m, -m, W, W); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * .4, r = m * (.5 + R() * .45); g = c.createLinearGradient(0, 0, Math.cos(a) * r, Math.sin(a) * r); g.addColorStop(0, 'rgba(240,250,255,1)'); g.addColorStop(1, 'rgba(90,180,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(Math.cos(a - .5) * m * .1, Math.sin(a - .5) * m * .1); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a + .5) * m * .1, Math.sin(a + .5) * m * .1); c.fill(); } }],
      // Druckwelle in der Luft, heller Kern und lange Lichtstrahlen für harte Treffer
      shock: [256, (c, W) => { const m = W / 2, g = c.createRadialGradient(m, m, m * .55, m, m, m); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,225,180,.28)'); g.addColorStop(.84, 'rgba(255,250,240,1)'); g.addColorStop(.92, 'rgba(255,190,120,.35)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); }],
      ray: [256, (c, W) => { const m = W / 2; for (const [w, l, a] of [[.12, 1, .5], [.045, .92, 1]]) for (const q of [-1, 1]) { const g = c.createLinearGradient(m, 0, m + q * m * l, 0); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(m, m - W * w); c.lineTo(m + q * m * l, m); c.lineTo(m, m + W * w); c.fill(); } }],
      shard: [64, (c, W) => { const g = c.createLinearGradient(0, 0, 0, W); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(.6, '#ff9a3a'); g.addColorStop(1, '#fff4d0'); c.fillStyle = g; c.beginPath(); c.moveTo(32, 0); c.lineTo(37, 54); c.arc(32, 56, 5, 0, 3.14); c.closePath(); c.fill(); }],
      spark: [64, c => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.beginPath(); c.moveTo(32, 0); c.lineTo(38, 54); c.arc(32, 56, 6, 0, 3.14); c.closePath(); c.fill(); }],
      papier: [64, c => { c.fillStyle = '#fff'; c.fillRect(14, 4, 36, 56); }],
      puff: [128, (c) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, d = i ? 20 : 0, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 26 + (i * 7 % 5) * 3, v = y > 66 ? 205 : 250, g = c.createRadialGradient(x, y - 5, 1, x, y, r); g.addColorStop(0, `rgba(${v},${v},${v},.75)`); g.addColorStop(.6, `rgba(${v},${v},${v},.34)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } }],
      glow: [128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }],
      fire: [128, c => layers(c, [[1.12, '#8f1a2c', 0], [.94, '#ff5a1f', 8], [.62, '#ffb21f', 34], [.34, '#fff6c4', 60]])],
      water: [128, c => layers(c, [[1.12, '#123a8f', 0], [.94, '#2f9dff', 8], [.6, '#8fe0ff', 38], [.3, '#ffffff', 66]])],
      bolt: [128, c => { const p = [[70, 0], [38, 58], [62, 56], [44, 128], [94, 44], [68, 48], [92, 0]]; const d = () => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); }; c.lineJoin = 'round'; d(); c.strokeStyle = '#7a4a00'; c.lineWidth = 9; c.stroke(); c.fillStyle = '#ffe21f'; c.fill(); c.translate(66, 60); c.scale(.55, .8); c.translate(-66, -60); d(); c.fillStyle = '#fff'; c.fill(); }],
      schnitt: [128, c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 64); c.quadraticCurveTo(64, 48, 128, 64); c.quadraticCurveTo(64, 80, 0, 64); c.fill(); }], // weiß, wird je Element eingefärbt
      slash: [128, c => { for (const [k, col] of [[1, '#1a0833'], [.72, '#8a3ff0'], [.34, '#f4e0ff']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 64); c.quadraticCurveTo(64, 64 - 22 * k, 128, 64); c.quadraticCurveTo(64, 64 + 22 * k, 0, 64); c.fill(); } }],
      dizzy: [128, (c, W) => { star(c, W, 5, .46, .2, '#ffd21f', INK); }],
    });
    this.tex = { bogen: bogen.tex, // Comic-Wörter bleiben einzelne Bilder, es sind immer nur wenige
      peng: word('PENG!', '#ffd21f'), daneben: word('DANEBEN!', '#7dffb0'), hook: word('BÄM!', '#e5383b'), high: word('ZACK!', '#ffd21f'), spin: word('WUMMS!', '#2f9dff'), ko: word('PATSCH!', '#e5383b'), break: word('KNACK!', '#4fc3ff'), perfekt: word('PERFEKT!', '#ffffff'),
      ...Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => ['word_' + k, word(e.word, e.color)])),
    };
    this.gpu = new Teilchen(scene, bogen);
    const ringTex = T((c) => { c.lineWidth = 26; c.strokeStyle = '#999'; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.lineWidth = 11; c.strokeStyle = '#fff'; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); }, 256);
    const flat = map => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 9, life: 1 }; };
    this.rings = Array.from({ length: 5 }, () => flat(ringTex)); this.nextRing = 0;
    this.hole = flat(T(c => { const g = c.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, '#000'); g.addColorStop(.66, '#07020f'); g.addColorStop(.8, '#6a1fd0'); g.addColorStop(.88, '#d08aff'); g.addColorStop(1, 'rgba(120,40,240,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }, 256)).m;
    // Felsen aus Pflastersteinen
    const rock = merge([[blob(.62, .5, .56, .42, 10), '#8a8a8a'], [blob(.4, .3, .4, .45, 8), '#b0b0b0', [.16, .2, .1], [20, 30, 10]], [blob(.3, .26, .34, .45, 8), '#666666', [-.22, -.1, .16], [10, 60, 20]]]), mat = this.fels = toon({ color: '#ffe8ff' });
    this.rocks = Array.from({ length: 14 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(rock, mat)); g.visible = false; scene.add(g); return { g, t: 9, life: 1, v: new THREE.Vector3(), s: 1 }; }); this.nextRock = 0;
    // Bleibende Schäden im Boden: Risse und Krater
    const crack = big => T((c, W) => { const m = W / 2; if (big) { const g = c.createRadialGradient(m, m, 0, m, m, W * .34); g.addColorStop(0, 'rgba(14,9,18,.92)'); g.addColorStop(.55, 'rgba(24,16,28,.72)'); g.addColorStop(1, 'rgba(30,20,34,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); } c.lineCap = 'round'; c.lineJoin = 'round'; const n = big ? 13 : 8; for (let i = 0; i < n; i++) { const pts = []; let a = i / n * 6.283 + R() * .4, r = W * (big ? .1 : .02), x = m + Math.cos(a) * r, y = m + Math.sin(a) * r, L = W * (.24 + R() * .22); for (let k = 0; k < 9; k++) { pts.push([x, y]); a += (R() - .5) * .75; x += Math.cos(a) * L / 8; y += Math.sin(a) * L / 8; } for (const [col, w] of [['rgba(255,255,255,.28)', 1.5], ['rgba(16,10,20,.95)', 1]]) pts.forEach(([px, py], k) => { if (!k) return; c.strokeStyle = col; c.lineWidth = (big ? 11 : 7) * (1 - k / 9.5) * w; c.beginPath(); c.moveTo(pts[k - 1][0] + (w > 1 ? 2 : 0), pts[k - 1][1] + (w > 1 ? 2 : 0)); c.lineTo(px + (w > 1 ? 2 : 0), py + (w > 1 ? 2 : 0)); c.stroke(); }); if (i % 2) { const [bx, by] = pts[4]; let b = a + 1, X = bx, Y = by; c.lineWidth = big ? 5 : 3; c.beginPath(); c.moveTo(X, Y); for (let k = 0; k < 4; k++) { b += (R() - .5); X += Math.cos(b) * L / 12; Y += Math.sin(b) * L / 12; c.lineTo(X, Y); } c.stroke(); } } }, 512);
    const cr = [crack(false), crack(true)]; this.scars = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cr[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.y = .012 + i * .0006; m.visible = false; scene.add(m); return m; }); this.crackTex = cr; this.nextScar = 0;
    const splat = T((c, W) => { c.fillStyle = 'rgba(74,5,8,.9)'; const m = W / 2; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = W * (.15 + .05 * Math.sin(a * 3 + 1) + .035 * Math.sin(a * 7) + (i % 5 === 0 ? .06 : 0)); c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } c.fill(); for (let i = 0; i < 26; i++) { const a = R() * 6.3, r = W * (.2 + R() * .28); c.beginPath(); c.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, 2 + R() * 7, 1.5 + R() * 3, a, 0, 7); c.fill(); } }, 256);
    this.stains = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: splat, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.x = -Math.PI / 2; m.position.y = .022 + i * .0004; m.visible = false; scene.add(m); return m; }); this.nextStain = 0; this.blood = true;
    // Riesige Kugel für Stufe 3, dazu ein großer Brocken für Erde
    this.orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: T((c) => { const g = c.createRadialGradient(100, 96, 8, 128, 128, 122); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#e8e8e8'); g.addColorStop(.62, '#b4b4b4'); g.addColorStop(1, '#808080'); c.fillStyle = INK; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 119, 0, 7); c.fill(); }, 256), transparent: true, depthWrite: false, fog: false })); this.orb.visible = false; this.orb.renderOrder = 3; scene.add(this.orb);
    this.boulder = new THREE.Group(); this.boulder.add(new THREE.Mesh(rock, mat)); this.boulder.visible = false; scene.add(this.boulder);
  }
  // vr = Tempo nach rechts im Bild, vx/vz = Tempo in der Welt
  spawn(tex, o) {
    if (this.leise < 1) o = { ...o, alpha: (o.alpha ?? 1) * this.leise };
    if (this.mute && o.pop) return; if (this.gpu.uv[tex]) { const v = o.vr || 0; this.gpu.add(tex, o, (o.vx || 0) + this.rx * v, (o.vz || 0) + this.rz * v); return; }
    const s = this.free[!!o.add].pop() || new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending })), m = s.material;
    m.map = this.tex[tex]; m.depthTest = !!o.depth; m.color.set(o.color || '#ffffff'); m.rotation = o.rot || 0; s.position.set(o.x, o.y, o.z); s.renderOrder = o.order ?? 5;
    this.scene.add(s);
    const p = { s, add: false, t: 0, life: .25, vx: 0, vy: 0, vz: 0, g: 0, size: .5, grow: 0, aspect: 1, spin: 0, alpha: 1, floor: .04, ...o };
    if (o.vr) { p.vx += this.rx * o.vr; p.vz += this.rz * o.vr; }
    if (p.align) m.rotation = Math.atan2(p.vy, p.vx * this.rx + p.vz * this.rz) + Math.PI / 2; this.live.push(p);
  }
  // Schlaggewicht auf dem Boden: Staub in Richtung des Rückstoßes, wenn jemand über den Boden rutscht
  skid(x, z, vx, vz) { for (const q of [-1, 1]) this.spawn('fog', { x: x + vz * q * 2.4, y: .07, z: z - vx * q * 2.4, vx: vx * 14 + (R() - .5) * .5, vz: vz * 14 + (R() - .5) * .5, vy: .3 + R() * .3, size: .2 + R() * .12, grow: .9, life: .36 + R() * .16, alpha: .34, color: '#b9b0b4', rot: R() * 6, depth: true, order: 3 }); }
  // Riss (level 1, 2) oder Krater (level 3), bleibt bis zum nächsten Kampf
  scar(x, z, level) { if (GROUND.at(x, z) > .02) return; const m = this.scars[this.nextScar = (this.nextScar + 1) % this.scars.length], s = [.8, 1.5, 2.8, 5][level]; m.material.map = this.crackTex[level > 2 ? 1 : 0]; m.material.opacity = level ? .92 : .6; m.position.x = x; m.position.z = z; m.rotation.z = R() * 6.3; m.scale.setScalar(s); m.visible = true; }
  sweep(x, z, r) { for (const m of [...this.scars, ...this.stains]) if (m.visible && Math.hypot(m.position.x - x, m.position.z - z) < r + m.scale.x * .3) m.visible = false; } // im Krater ist die alte Oberfläche weg
  heal() { for (const m of [...this.scars, ...this.stains]) m.visible = false; }
  fog(x, y, z, size, color, o = {}) { this.spawn('fog', { x, y, z, size, grow: size * .5, life: .7, alpha: .8, color, spin: (R() - .5) * 1.2, rot: R() * 6, depth: true, order: 4, ...o }); }
  ring(x, z, color, size = .5, grow = 9, life = .5) { const r = this.rings[this.nextRing = (this.nextRing + 1) % this.rings.length]; r.m.position.set(x, .03, z); r.m.material.color.set(color); Object.assign(r, { t: 0, life, size, grow }); }
  rock(x, y, z, vx, vy, vz, size = 1, life = .9) { const r = this.rocks[this.nextRock = (this.nextRock + 1) % this.rocks.length]; r.g.position.set(x, y, z); r.g.rotation.set(R() * 6, R() * 6, R() * 6); r.v.set(vx, vy, vz); Object.assign(r, { t: 0, life, s: size }); return r; }

  hit(e, f, el, spark) {
    if (SPARKS[spark] && !e.quiet) { this.sparks(SPARKS[spark], e, f); spark = SPARKS[spark]; } else spark = null; const tint = i => spark?.tint?.[i % spark.tint.length];
    const k = .36 + e.power * .034, dir = Math.sign(f.fx * this.rx + f.fz * this.rz) || 1;
    if (this.blood && !e.quiet && !e.kind) this.bleed(e, f);
    const hard = e.power >= 9 || e.ko, P = { x: e.x, y: e.y, z: e.z }; // leicht: kurzer Funke. hart: Druckwelle, Lichtstrahl quer zum Schlag, mehr Funken
    this.spawn('hit', { ...P, size: k * (hard ? .8 : .62), grow: hard ? 1.6 : 1.1, life: hard ? .15 : .11, rot: R() * 6, color: e.quiet ? el.light : undefined, add: true }); this.glow(e.x, e.y, e.z, hard ? .85 : .5, e.quiet ? el.light : spark?.glow || '#ffb070', hard ? .18 : .11);
    if (hard) { this.spawn('shock', { ...P, size: .22, grow: e.ko ? 9 : 6 + e.power * .1, life: .2, alpha: .85, add: true }); for (let i = 0; i < (e.ko ? 3 : 2); i++) this.spawn('ray', { ...P, size: .1, grow: .25, aspect: (e.ko ? 26 : 13 + e.power * .5) / (1 + i * .7), life: .13 + i * .04, rot: i ? R() * 3.1 : Math.PI / 2 + (R() - .5) * .7, color: e.quiet ? el.light : '#ffe2b8', add: true }); }
    const n = Math.round((3 + e.power * .75) * this.k);
    for (let i = 0; i < n; i++) { const a = (R() - .5) * (hard ? 2.6 : 1.9), v = (hard ? 3.4 : 2.4) + R() * R() * (hard ? 7 : 4); this.spawn(spark?.tint ? 'spark' : 'shard', { ...P, color: tint(i), vr: Math.cos(a) * v * dir, vy: Math.sin(a) * v + .8, g: 9, size: .12 + R() * .16, aspect: .42, life: .18 + R() * .26, align: true, add: true }); }
    const w = e.quiet ? null : e.ko ? 'ko' : null;
    if (w) this.spawn(w, { x: e.x + this.rx * dir * .25, y: Math.min(e.y + .6, 1.95), z: e.z + this.rz * dir * .25, size: .56, aspect: 2, grow: .35, life: .62, vy: .5, order: 7, pop: true });
  }
  // Perfekter Block: Lichtring genau dort, wo es klirrt, Lichtstern und ein Funkenregen nach allen Seiten. Im ruhigen Modus nur ein weicher Ring, im Akku-Modus halb so viele Funken
  klirr(e) {
    const P = { x: e.x, y: e.y, z: e.z }; this.spawn('shock', { ...P, size: .2, grow: this.calm ? 3 : 7.5, life: .3, alpha: this.calm ? .4 : .95, add: true }); if (this.calm) return;
    for (const rot of [0, Math.PI / 2, .75]) this.spawn('ray', { ...P, size: .09, grow: .2, aspect: rot === .75 ? 12 : 22, life: .16, rot, color: '#fff6d8', add: true });
    for (let i = 0, n = Math.round(24 * this.k); i < n; i++) { const a = i / n * 6.283 + R() * .3, v = 2.2 + R() * 5; this.spawn('shard', { ...P, vr: Math.cos(a) * v, vy: Math.sin(a) * v + 1.6, g: 10, size: .1 + R() * .14, aspect: .36, life: .28 + R() * .34, align: true, color: i % 3 ? '#ffd27a' : '#ffffff', add: true }); }
  }
  // Gekaufte Trefferfunken: ein paar besondere Teilchen zusätzlich
  sparks(S, e, f) {
    const hard = e.power >= 9 || e.ko, dir = Math.sign(f.fx * this.rx + f.fz * this.rz) || 1, n = S.tex ? Math.ceil((hard ? S.n * 2 : S.n) * this.k) : 0;
    for (let i = 0; i < n; i++) { const a = (R() - .5) * 2.4, v = 1.6 + R() * (hard ? 4 : 2.4); this.spawn(S.tex, { x: e.x, y: e.y, z: e.z, vr: Math.cos(a) * v * dir, vy: Math.sin(a) * v + 1.4, g: S.g, size: S.size * (.7 + R() * .6), aspect: S.aspect || 1, life: S.life * (.7 + R() * .6), rot: R() * 6, spin: (R() - .5) * 14, color: S.col?.[i % S.col.length], order: 6 }); }
  }
  // Blut (abschaltbar): Tropfen in Schlagrichtung und ein Fleck am Boden
  bleed(e, f) {
    const n = e.ko ? 26 : Math.round(3 + e.power * .9), dx = f.fx, dz = f.fz; for (let i = 0; i < n; i++) { const v = .6 + R() * 3.4, a = (R() - .5) * 1.5, c = Math.cos(a), s = Math.sin(a); this.spawn('drop', { x: e.x, y: e.y, z: e.z, vx: (dx * c - dz * s) * v, vz: (dz * c + dx * s) * v, vy: R() * 3 - .2, g: 11, size: .035 + R() * R() * .09, life: .35 + R() * .3, aspect: .7, rot: R() * 6, depth: true, order: 4 }); }
    if (e.power > 7 || e.ko) for (let i = 0; i < (e.ko ? 3 : 1); i++) { const m = this.stains[this.nextStain = (this.nextStain + 1) % this.stains.length], d = .3 + R() * .9; m.position.x = e.x + dx * d + (R() - .5) * .4; m.position.z = e.z + dz * d + (R() - .5) * .4; m.rotation.z = R() * 6.3; m.scale.setScalar(.22 + R() * .4); m.visible = GROUND.at(m.position.x, m.position.z) < .02; }
  }
  block(e) { const k = 1 + (e.power || 5) * .03; this.spawn('block', { x: e.x, y: e.y, z: e.z, size: .42 * k, grow: 1.6, life: .15, rot: R() * 6, add: true }); this.spawn('shock', { x: e.x, y: e.y, z: e.z, size: .16, grow: 3.2 * k, life: .15, alpha: .6, color: '#8fd0ff', add: true }); for (let i = 0; i < 5 * this.k; i++) { const a = R() * 6.3, v = 1.6 + R() * 2.6; this.spawn('shard', { x: e.x, y: e.y, z: e.z, vr: Math.cos(a) * v, vy: Math.sin(a) * v, g: 7, size: .1 + R() * .08, aspect: .4, life: .16 + R() * .14, align: true, add: true, color: '#7fc4ff' }); } }
  guardBreak(e) {
    this.spawn('block', { x: e.x, y: e.y, z: e.z, size: .9, grow: 3, life: .22, rot: R() * 6 }); this.ring(e.x, e.z, '#8fd8ff', .4, 7, .4);
    for (let i = 0; i < 16; i++) { const a = R() * 6.3, v = 2 + R() * 5; this.spawn('block', { x: e.x, y: e.y, z: e.z, vr: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, g: 11, size: .14 + R() * .16, life: .4 + R() * .25, rot: R() * 6, spin: 12 }); }
    this.spawn('break', { x: e.x, y: Math.min(e.y + .35, 1.62), z: e.z, size: .62, aspect: 2, grow: .3, life: .85, vy: .35, order: 7, pop: true });
  }
  // Sterne kreisen um den Kopf, solange man taumelt
  dizzy(p, time) { for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.1; this.spawn('dizzy', { x: p.x + Math.cos(a) * .3, y: p.y + .3 + Math.sin(a * 2) * .03, z: p.z + Math.sin(a) * .3, size: .17, life: .06, depth: true, order: 4 }); } }
  dust(x, z, n = 5, color = '#c9d6f2', spread = 3) { for (let i = 0; i < n; i++) { const a = R() * 6.3, v = spread * (.4 + R() * .6) * .6; this.spawn('puff', { x: x + Math.cos(a) * .2, y: .08, z: z + Math.sin(a) * .2, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: .5 + R() * .5, size: .2 + R() * .2, grow: .9, life: .36 + R() * .2, alpha: .55, rot: R() * 6, color, depth: true, order: 4 }); } }
  glow(x, y, z, size, color, life = .16, order = 6) { if (this.calm) size *= .6; this.spawn('glow', { x, y, z, size, grow: -size * 1.5, life, color, add: true, order, depth: order < 5 }); }

  update(dt, cam, hold) {
    this.en.update(dt, cam, hold); this.gpu.update(dt, this.rx, this.rz);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i], m = p.s.material, q = p.s.position; p.t += dt;
      if (p.t >= p.life) { this.scene.remove(p.s); this.free[!!p.add].push(p.s); this.live.splice(i, 1); continue; }
      p.vy -= p.g * dt; q.x += p.vx * dt; q.z += p.vz * dt; q.y = Math.max(p.floor, q.y + p.vy * dt); if (p.align) m.rotation = Math.atan2(p.vy, p.vx * this.rx + p.vz * this.rz) + Math.PI / 2; else m.rotation += p.spin * dt;
      const k = p.t / p.life, pop = p.pop ? Math.min(1, p.t * 12) * (1 + .35 * Math.max(0, 1 - p.t * 7)) : 1, sz = Math.max(.01, (p.size + p.grow * p.t) * pop);
      p.s.scale.set(sz * p.aspect, sz, 1); m.opacity = p.alpha * (k > .6 ? (1 - k) / .4 : 1);
    }
    for (const r of this.rings) { r.t += dt; r.m.visible = r.t < r.life; if (r.m.visible) { r.m.scale.setScalar(r.size + r.grow * r.t); r.m.material.opacity = 1 - r.t / r.life; } }
    for (const r of this.rocks) {
      r.t += dt; r.g.visible = r.t < r.life; if (!r.g.visible) continue;
      r.v.y -= 13 * dt * (r.still ? 0 : 1); r.g.position.addScaledVector(r.v, dt); const low = .12 * Math.min(1, r.s * 2) - GROUND.at(r.g.position.x, r.g.position.z); if (r.g.position.y < low && r.v.y < 0) { r.g.position.y = low; r.v.y *= -.4; r.v.x *= .7; r.v.z *= .7; }
      r.g.rotation.x += r.v.z * dt * 2; r.g.rotation.z -= r.v.x * dt * 2; r.g.scale.setScalar(r.s * Math.min(1, (r.life - r.t) * 5));
    }
  }
  clear() { this.en.clear(); this.gpu.clear(); for (const p of this.live) { this.scene.remove(p.s); this.free[!!p.add].push(p.s); } this.live.length = 0; for (const r of [...this.rings, ...this.rocks]) r.t = 9; this.hole.visible = this.orb.visible = this.boulder.visible = false; }
}
