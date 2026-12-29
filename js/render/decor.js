// Ausstattung der Arenen: Oberfläche des Bodens (Fugen, Pfützen, Glanz), Lichtkegel, Kleinkram und Schwebeteilchen. Alle Schriftzüge sind erfunden.
import * as THREE from 'three';
import { box, cyl, blob, torus, canvasTexture } from './build.js';
import { feld } from './orte.js';
import { schmuck } from './stimmung.js';

let seed = 77; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
// Pfützen und blanke Stellen je Arena: [x, z, Breite, Tiefe] in Metern
export const WET = {
  platz: [[-3.1, 1.9, 1.5, .8], [2.7, -2.3, 1.7, .7], [5.6, 2.8, 1.2, .9], [-6.2, -3.4, 1.4, 1], [.6, 4.6, 1.8, .7], [-1.2, -5.2, 1.3, .6]],
  dach: [[-2.6, -1.7, 1.9, 1], [3.1, 1.5, 1.7, 1.1], [-5.8, 2.9, 1.6, .9], [6, -3.2, 1.8, 1], [.4, 4.7, 2.1, .8], [.9, -4.8, 1.7, .7]],
  spree: [[-4.4, -3.8, 1.3, .5], [3.6, -4.6, 1.6, .5], [5.4, 2.2, 1.1, .4]], ubahn: [], gym: [], ...feld('wet'),
};
const puddle = (c, x, z, w, d, X, Z, k) => { const cx = X(x), cz = Z(z), rx = (X(w) - X(0)) * k, rz = (Z(d) - Z(0)) * k; c.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, r = 1 + .16 * Math.sin(a * 3 + x) + .1 * Math.sin(a * 5 + z * 2); c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx * r, cz + Math.sin(a) * rz * r); } c.closePath(); c.fill(); };

// Letzter Anstrich auf die Bodenfarbe: nasse Stellen dunkler, Lichtflecken unter den Lampen heller
export function finish(id, c, W, H, X, Z) {
  c.save(); c.globalCompositeOperation = 'multiply'; for (const [x, z, w, d] of WET[id]) for (let q = 0; q < 8; q++) { const k = 1.16 - q * .035; c.fillStyle = 'rgba(30,32,54,.085)'; puddle(c, x, z, w, d, X, Z, k); }
  c.globalCompositeOperation = 'soft-light'; const L = { platz: [[-4.4, -7, '#ffd9a0'], [4.4, -7, '#ffd9a0'], [-4.4, 7, '#ffd9a0'], [4.4, 7, '#ffd9a0'], [0, 0, '#fff4e0']], ubahn: [[-5, -4, '#f4fff4'], [5, -4, '#f4fff4'], [-5, 4, '#f4fff4'], [5, 4, '#f4fff4'], [0, 0, '#ffffff']], dach: [[0, 0, '#dfe6ff'], [-8, 0, '#ff9a60'], [8, 0, '#7fc8ff']], spree: [[0, 0, '#fff8e8'], [-6, -6, '#ffe8c0'], [6, -6, '#ffe8c0']], gym: [[0, 0, '#fff0d0'], [-6, 0, '#ffdca8'], [6, 0, '#ffdca8']], ...feld('spots') }[id];
  for (const [x, z, col] of L) { const r = X(4.4) - X(0), g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = .62; c.fillStyle = g; c.fillRect(X(x) - r, Z(z) - r, r * 2, r * 2); }
  c.restore();
}
// Ein Bild für zwei Aufgaben: Rot = Höhe (Fugen, Bretter), Grün = Rauheit (dunkel = spiegelt)
export function surface(id, X0, Z0, bump) {
  return canvasTexture(1024, 768, (c, W, H) => {
    const X = v => (v / X0 + 1) * W / 2, Z = v => (v / Z0 + 1) * H / 2, base = { platz: 185, ubahn: 88, dach: 190, spree: 172, gym: 128, ...feld('rough') }[id], col = (h, r) => `rgb(${h | 0},${r | 0},0)`; c.fillStyle = col(150, base); c.fillRect(0, 0, W, H);
    if (id === 'ubahn') { const n = 34; for (let x = 0; x < n; x++) for (let y = 0; y < n * .75; y++) { c.fillStyle = col(40, 225); c.fillRect(x * W / n, y * W / n, W / n, W / n); c.fillStyle = col(150 + rnd() * 14, base + rnd() * rnd() * 95); c.fillRect(x * W / n + 1.5, y * W / n + 1.5, W / n - 3, W / n - 3); } }
    if (id === 'spree' || id === 'gym') { const n = id === 'gym' ? 30 : 26; for (let y = 0; y < n; y++) { c.fillStyle = col(145 + rnd() * 22, base + rr(-25, 25)); c.fillRect(0, y * H / n, W, H / n); c.fillStyle = col(20, 240); c.fillRect(0, y * H / n - 1, W, 2.4); } if (id === 'gym') { c.fillStyle = col(170, 170); c.fillRect(X(-4.6), Z(-3.4), X(4.6) - X(-4.6), Z(3.4) - Z(-3.4)); } }
    bump?.(c, W, H, X, Z, col, base);
    if (id === 'dach') for (let y = 0; y < 8; y++) { c.fillStyle = col(60, 220); c.fillRect(0, y * H / 8, W, 3); }
    for (let i = 0; i < 9000; i++) { const v = rnd(); c.fillStyle = `rgba(${v * 255 | 0},${150 + v * 90 | 0},0,.16)`; c.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); }
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(150,${rnd() < .5 ? 70 : 240},0,.3)`); g.addColorStop(1, 'rgba(150,150,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const [x, z, w, d] of WET[id]) for (let q = 0; q < 8; q++) { const k = 1.16 - q * .035; c.fillStyle = col(150 - q, base + (34 - base) * (q + 1) / 8); puddle(c, x, z, w, d, X, Z, k); }
  }, { srgb: false });
}

const coneTex = () => canvasTexture(64, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
const softTex = () => canvasTexture(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
// Schwebeteilchen: [Anzahl, Farbe, Größe, Deckkraft, Sinken, Wind]
const MOTES = { platz: [70, '#ffd9a0', .045, .55, -.05, .12], ubahn: [60, '#e8f4ec', .035, .4, -.03, .25], dach: [80, '#a8c0ff', .04, .5, .05, .4], spree: [60, '#fff6d0', .05, .5, .02, .2], gym: [90, '#ffe0b0', .035, .6, -.03, .05], ...feld('motes') };

// Baut alles auf. o = Werkzeug der Arena: scene, anim, glow, glows, CAGE, wing, put, label. Liefert eco(an): im Stromsparmodus entfallen Lichtkegel und Teilchen.
export function dress(id, o) {
  seed = 77; const { scene, anim, glow, glows, CAGE, wing, put, label } = o, soft = softTex(), extra = [];
  const coneMap = coneTex(), cone = (g, x, y, z, h, r, color, op, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .16, r, h, 20, 1, true).translate(0, -h / 2, 0), new THREE.MeshBasicMaterial({ map: coneMap, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.renderOrder = 2; g.add(m); extra.push(m); return m; };
  const flat = (map, w, h, x, y, z, g, opts = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, ...opts })); m.position.set(x, y, z); g.add(m); return m; };
  const poster = (g, x, y, z, w, h, bg, fg, lines, art) => flat(canvasTexture(256, Math.round(256 * h / w), (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, bg[0]); q.addColorStop(1, bg[1]); c.fillStyle = q; c.fillRect(0, 0, W, H); art?.(c, W, H); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach(([t, at, s]) => { c.font = `italic 900 ${s * H}px "Barlow Condensed"`; c.fillText(t, W / 2, at * H, W * .9); }); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 8; c.strokeRect(0, 0, W, H); }), w, h, x, y, z, g);
  // Dampf oder Nebel aus wenigen weichen Bildern
  const vapour = (x, y, z, n, size, rise, color, op, drift = .2) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, transparent: true, depthWrite: false, opacity: 0 })), off = i / n; scene.add(s); extra.push(s); anim.push(t => { const u = (t * .16 + off) % 1; s.position.set(x + Math.sin(t * .5 + i * 2) * drift + u * drift * 2, y + u * rise, z + Math.cos(t * .4 + i) * drift); s.scale.setScalar(size * (.5 + u)); s.material.opacity = op * Math.sin(u * Math.PI); }); } };
  const clock = (g, x, y, z) => { const f = flat(canvasTexture(128, 128, c => { c.fillStyle = '#20242e'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); c.fillStyle = '#fdf8ea'; c.beginPath(); c.arc(64, 64, 55, 0, 7); c.fill(); c.strokeStyle = '#17121f'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.lineWidth = i % 3 ? 3 : 7; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(64, 64); c.lineTo(42, 46); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(84, 28); c.stroke(); }), .95, .95, x, y, z, g, { transparent: true }), s = new THREE.Mesh(box(.02, .36, .01).translate(0, .14, 0), new THREE.MeshBasicMaterial({ color: '#d8262c' })); s.position.z = .02; f.add(s); anim.push(t => { s.rotation.z = -Math.floor(t) * Math.PI / 30; }); };

  if (id === 'platz') {
    for (const rot of [0, Math.PI]) { const { near } = wing(o, rot, CAGE.z), N = []; for (const q of [-1, 1]) { const x = q * (CAGE.x + 1); N.push([cyl(.09, .14, 7.4, 10), '#2b3550', [x, 3.7, -1.6]], [box(1.5, .1, .12), '#2b3550', [x, 7.3, -1.5]], [cyl(.3, .36, .3, 12), '#4a4458', [x, .15, -1.6]]); for (const k of [-.45, .45]) { N.push([box(.62, .42, .2), '#20263a', [x + k, 7.35, -1.36], [28, 0, 0]], [box(.54, .34, .04), '#fff6dc', [x + k, 7.31, -1.24], [28, 0, 0]]); } glows.push(glow(near, x, 7.3, -1.1, 3.8, .9)); cone(near, x, 7.2, -1.2, 9, 3.1, '#ffdca8', .085, -.62, -q * .5); } put(near, N); }
    // Herbstlaub am Zaun
    const L = []; for (let i = 0; i < 90; i++) { const e = rnd() < .5, x = e ? rr(-9.8, 9.8) : (rnd() < .5 ? -1 : 1) * rr(8.4, 9.9), z = e ? (rnd() < .5 ? -1 : 1) * rr(6.1, 7.3) : rr(-7, 7); L.push([box(rr(.07, .13), .006, rr(.05, .09)), ['#c4572f', '#d9922e', '#b0413a', '#8a5a2c'][i % 4], [x, .012 + rnd() * .012, z], [rr(-14, 14), rnd() * 360, rr(-14, 14)]]); } put(scene, L);
  }
  if (id === 'ubahn') {
    const back = -(15.6 - CAGE.z) + .08; for (const rot of [0, Math.PI]) {
      const { g, near } = wing(o, rot, CAGE.z), N = [], S = [];
      const ads = [[['#ff7a2f', '#c4262e'], '#fff3dc', [['DÖNER', .3, .2], ['DELUXE', .5, .2], ['24 STUNDEN', .82, .09]]], [['#1c6fd0', '#0a2a66'], '#ffe04a', [['KIEZ', .3, .24], ['FINALE', .54, .22], ['HEUTE NACHT', .84, .09]]], [['#2a9d5b', '#0e4a3a'], '#fff3dc', [['SPREE', .32, .22], ['SPRUDEL', .55, .18], ['ECHT NASS', .84, .1]]]];
      [-11.8, -7.6, 7.2, 11.6].forEach((x, i) => { const a = ads[(i + (rot ? 1 : 0)) % 3]; N.push([box(1.7, 2.3, .12), '#1c2230', [x, 1.45, back + .02]]); poster(g, x, 1.45, back + .1, 1.5, 2.1, ...a, (c, W, H) => { c.fillStyle = 'rgba(255,255,255,.14)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(W * rnd(), H * rnd(), 60, 20, k, 0, 7); c.fill(); } }); });
      put(g, N); const F = []; for (const x of [-6.5, 0, 6.5]) for (let k = 0; k < 4; k++) F.push([blob(.44, .08, .44, .6, 10), '#e8a01e', [x - .75 + k * .5, .46, -1.75]], [blob(.44, .46, .07, .6, 10), '#e8a01e', [x - .75 + k * .5, .72, -1.96], [-10, 0, 0]], [cyl(.03, .03, .44, 6), '#8f97a8', [x - .75 + k * .5, .22, -1.75]]);
      for (const y of [6.0, 6.18]) F.push([cyl(.07, .07, 34, 8), y > 6.1 ? '#a34a34' : '#8f97a8', [0, y, -1.7 + (y - 6) * 2], [0, 0, 90]]); F.push([box(.95, 1.9, .7), '#c4262e', [-8.2, .95, -1.5]], [box(.62, 1.1, .04), '#ffe9b0', [-8.3, 1.2, -1.13]], ...[0, 1, 2, 3, 4, 5].map(k => [cyl(.07, .07, .2, 8), ['#2a9d5b', '#2f7fd6', '#e8a01e'][k % 3], [-8.52 + (k % 3) * .2, .95 + Math.floor(k / 3) * .4, -1.1]]), [box(.05, 1, .05), '#8f97a8', [2.1, 5.2, -.75]]); put(near, F); clock(near, 2.1, 4.35, -.7);
      const D = flat(canvasTexture(512, 128, (c, W, H) => { c.fillStyle = '#0a0f1c'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffb52e'; c.font = '700 50px "Barlow Condensed"'; c.textBaseline = 'middle'; c.fillText('U9  FINALE', 22, 40); c.fillText('U9  RÜCKKAMPF', 22, 94); c.textAlign = 'right'; c.fillText('1 MIN', W - 22, 40); c.fillText('6 MIN', W - 22, 94); }), 2.4, .6, -1.4, 4.2, -.7, near); void D; void S;
      for (const x of [-5, 5]) cone(g, x, 6, .9, 6, 2.7, '#e8fff0', .06);
      const lamp = glow(g, 0, 6, .9, 3, .5); let on = 1, next = 3; anim.push((t, dt) => { if ((next -= dt) < 0) { on = on ? 0 : 1; next = on ? (rnd() < .4 ? 3 + rnd() * 5 : .06) : .05; } lamp.material.opacity = on * .5; });
    }
  }
  if (id === 'dach') {
    for (const rot of [0, Math.PI]) { const { near } = wing(o, rot, CAGE.z), N = []; for (const x of [-8.4, 7.4]) { N.push([cyl(.28, .28, .7, 14), '#9aa2b4', [x, .35, -1]], [cyl(.4, .4, .08, 14), '#6a7286', [x, .86, -1]], ...[0, 1, 2].map(k => [box(.03, .2, .03), '#6a7286', [x + Math.cos(k * 2.1) * .24, .76, -1 + Math.sin(k * 2.1) * .24]])); vapour(...(rot ? [-x, .9, CAGE.z + 1] : [x, .9, -CAGE.z - 1]), 4, 1.5, 2.6, '#aab4dc', .17); } for (const [x, a] of [[1.7, 24], [2.5, 30]]) N.push([cyl(.03, .03, 1.1, 8), '#8f97a8', [x, .9, -2.2]], [new THREE.SphereGeometry(.42, 14, 6, 0, 6.283, 0, .95), '#d8dce8', [x, 1.5, -2.1], [a + 90, 0, 0]]); N.push([cyl(.09, .09, 18, 8), '#6a7286', [0, .16, -1.95], [0, 0, 90]], [box(1.1, .8, .5), '#5a6480', [-1.9, .4, -2]], [box(.9, .02, .4), '#e8c02e', [-1.9, .82, -2]]); put(near, N); }
    const red = glow(scene, -34, 34, -38, 7, 1); red.material.color.set('#ff3a3a'); anim.push(t => { red.material.opacity = Math.max(0, Math.sin(t * 2.4)) ** 3; });
  }
  if (id === 'spree') {
    const R = []; for (let i = 0; i < 120; i++) { const q = i % 2 ? 1 : -1, x = q * rr(11.6, 17), z = rr(-9.4, -7.6); R.push([cyl(.012, .025, rr(1, 1.9), 5), ['#7a9a4a', '#94aa58', '#5f8040'][i % 3], [x, rr(-.1, .1), z], [rr(-9, 9), 0, rr(-9, 9)]]); if (i % 5 === 0) R.push([cyl(.045, .045, .24, 6), '#6a4428', [x, 1, z]]); } put(scene, R);
    const buoy = (x, z, c) => { const b = put(scene, [[blob(.7, .5, .7, .9, 12), c, [0, .1, 0]], [cyl(.08, .2, .8, 10), c, [0, .6, 0]], [cyl(.1, .1, .14, 10), '#fff3dc', [0, .85, 0]]]); b.position.set(x, -.75, z); anim.push(t => { b.position.y = -.75 + Math.sin(t * 1.1 + x) * .06; b.rotation.z = Math.sin(t * .9 + x) * .12; }); }; buoy(-5.5, -11.4, '#d8362c'); buoy(6.8, -12.6, '#2a9d5b');
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: '#dfe8ea', transparent: true, depthWrite: false, opacity: .3 })); scene.add(s); extra.push(s); s.scale.set(22, 3, 1); anim.push(t => { s.position.set((i * 13 + t * .35) % 78 - 39, .3 + (i % 3) * .25, -19 - (i % 3) * 5); }); }
    const D = put(scene, [[box(1.4, .5, .16), '#fff3dc', [-9.2, 1.0, -7.38]], [torus(.3, .07, 18), '#e5383b', [-6, .72, -7.36]], [cyl(.03, .03, .34, 6), '#fff3dc', [-6, 1.0, -7.36]], [cyl(.16, .16, .1, 14), '#c8a468', [6.2, .05, -6.9]], [torus(.2, .045, 14), '#d8b878', [6.2, .12, -6.9], [90, 0, 0]], [torus(.15, .045, 14), '#c8a468', [6.2, .2, -6.9], [90, 0, 0]]]); void D; label(scene, 'ANLEGER 7', 1.2, .34, '#fff3dc', '#16356f', -9.2, 1.0, -7.29);
  }
  if (id === 'gym') {
    for (const [rot, dist, xs] of [[0, CAGE.z, [-6, 0, 6]], [Math.PI, CAGE.z, [-6, 0, 6]], [Math.PI / 2, CAGE.x, [0]], [-Math.PI / 2, CAGE.x, [0]]]) {
      const { g, near } = wing(o, rot, dist); for (const x of xs) cone(g, x, 6.1, 1.5, 6.1, 2.5, '#ffe0a8', .085);
      if (dist === CAGE.z) { [[-9.6, ['#7d1a1e', '#2a0a10'], '#ffe04a', [['KAMPF', .24, .2], ['NACHT', .44, .2], ['SAMSTAG 21 UHR', .86, .08]]], [-4, ['#20304a', '#0c1220'], '#fff3dc', [['MEISTER', .24, .17], ['DES KIEZES', .84, .11]]], [4.2, ['#e8a01e', '#a8481e'], '#17121f', [['SEIL', .26, .2], ['SPRINGEN', .46, .15], ['MACHT SCHNELL', .86, .08]]], [9.8, ['#2f5d50', '#10241e'], '#ffe9b0', [['ERST', .26, .18], ['AUFWÄRMEN', .46, .14], ['DANN ANGEBEN', .86, .08]]]].forEach(([x, b, f, l]) => poster(g, x, 2.3, -2.2, 1.05, 1.5, b, f, l, (c, W, H) => { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(W / 2, H * .64, W * .26, W * .22, -.3, 0, 7); c.fill(); c.fillRect(W * .5, H * .66, W * .22, W * .2); })); clock(g, -3.4, 4.6, -2.18); }
      const N = []; for (const x of dist === CAGE.z ? [-1, 1.1] : [0]) N.push([blob(.2, .28, .2, .8, 10), '#c4262e', [x, 1.38, .08]], [blob(.2, .28, .2, .8, 10), '#c4262e', [x + .2, 1.3, .08], [0, 0, 14]], [cyl(.07, .08, .1, 10), '#e8e2d4', [x, 1.56, .08]], [cyl(.07, .08, .1, 10), '#e8e2d4', [x + .22, 1.48, .08]]); N.push([box(.5, .5, .03), '#e8f0f4', [2.9, 1.22, .05]], [box(.5, .06, .034), '#2f7fd6', [2.9, 1.05, .05]], ...[0, 1, 2].map(k => [cyl(.045, .045, .24, 10), '#8fd0ff', [-2.7 + k * .16, .14, -.5]])); put(near, N);
    }
  }
  // Schwebeteilchen rund um den Kampf
  const [n, color, size, op, sink, wind] = MOTES[id], P = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) P.set([rr(-9, 9), rr(.1, 4.6), rr(-7, 7)], i * 3); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft, color, size, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); motes.frustumCulled = false; scene.add(motes); extra.push(motes);
  anim.push((t, dt) => { if (!motes.visible) return; for (let i = 0; i < n; i++) { const k = i * 3; P[k] += (wind + Math.sin(t * .7 + i) * .12) * dt; P[k + 1] += (sink + Math.sin(t * .9 + i * 1.7) * .1) * dt; P[k + 2] += Math.cos(t * .6 + i * 2.3) * .1 * dt; if (P[k] > 9) P[k] = -9; if (P[k + 1] < .05) P[k + 1] = 4.6; if (P[k + 1] > 4.8) P[k + 1] = .1; } geo.attributes.position.needsUpdate = true; });
  schmuck(id, o, o, extra);
  return { eco(on) { for (const m of extra) m.visible = !on; } };
}
