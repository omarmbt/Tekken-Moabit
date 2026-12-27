// Straßenkulisse: Abend in Moabit. Alle Läden, Namen und Tags sind erfunden.
import * as THREE from 'three';
import { toon, merge, box, cyl, blob, torus, limb, canvasTexture, outlineMaterial } from './build.js';

const FONT = '"Barlow Condensed"';
let seed = 21; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];

function windowPane(c, x, y, w, h, lit) {
  c.fillStyle = '#1b1530'; c.fillRect(x - 5, y - 5, w + 10, h + 10);
  if (lit) {
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, lit[0]); g.addColorStop(1, lit[1]);
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(120,45,30,.35)';
    const k = rnd();
    if (k < .4) { c.fillRect(x, y, w * .22, h); c.fillRect(x + w * .78, y, w * .22, h); }
    else if (k < .6) { c.beginPath(); c.arc(x + w * .62, y + h * .62, w * .16, 0, 7); c.fill(); c.fillRect(x + w * .4, y + h * .74, w * .45, h * .26); }
    else if (k < .8) { c.beginPath(); c.ellipse(x + w * .3, y + h * .8, w * .2, h * .16, 0, 0, 7); c.fill(); }
  } else { c.fillStyle = '#3a3a66'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,150,120,.22)'; c.beginPath(); c.moveTo(x, y + h * .7); c.lineTo(x + w * .7, y); c.lineTo(x + w, y); c.lineTo(x, y + h); c.fill(); }
  c.fillStyle = '#ece0d0'; c.fillRect(x + w / 2 - 2.5, y, 5, h); c.fillRect(x, y + h * .3, w, 5);
}
const LIT = [['#ffe49a', '#ffb347'], ['#fff0c4', '#ffcf6b'], ['#ffc46b', '#f58b3c'], ['#a8e6ff', '#5aa8e8']];

function facade(b) {
  return canvasTexture(768, 1536, (c, W, H) => {
    const floorH = 262, shopH = 330;
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, b.top); g.addColorStop(1, b.wall); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // Putz-Flecken
    c.globalAlpha = .1; for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#000' : '#fff'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 90, 8 + rnd() * 40, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (let f = 0; f < 4; f++) {
      const y = 128 + f * floorH;
      c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, y + 214, W, 8); c.fillStyle = b.trim; c.fillRect(0, y + 200, W, 14);
      for (let i = 0; i < 4; i++) {
        const x = 62 + i * 178;
        c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x - 8, y - 14, 124, 208);
        c.fillStyle = b.trim; c.fillRect(x - 16, y - 20, 124, 208);
        if (b.style === 'gable') { c.beginPath(); c.moveTo(x - 24, y - 20); c.lineTo(x + 46, y - 52); c.lineTo(x + 116, y - 20); c.fill(); } else c.fillRect(x - 24, y - 34, 140, 16);
        windowPane(c, x, y, 92, 166, rnd() < .5 ? pick(LIT) : null);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 20, y + 180, 132, 6);
      }
    }
    // Erdgeschoss
    const y0 = H - shopH; c.fillStyle = b.base; c.fillRect(0, y0, W, shopH);
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = y0 + 46; y < H; y += 46) c.fillRect(0, y, W, 4);
    b.shop(c, y0, W, H);
  });
}

function graffiti(c, text, x, y, size, fill, edge, rot = -.06) {
  c.save(); c.translate(x, y); c.rotate(rot); c.font = `italic 900 ${size}px ${FONT}`; c.lineJoin = 'round'; c.textAlign = 'center';
  c.strokeStyle = '#17121f'; c.lineWidth = size * .3; c.strokeText(text, 5, 6); c.strokeStyle = edge; c.lineWidth = size * .17; c.strokeText(text, 0, 0);
  const g = c.createLinearGradient(0, -size * .7, 0, 0); g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]); c.fillStyle = g; c.fillText(text, 0, 0);
  c.fillStyle = fill[1]; const w = c.measureText(text).width; for (let i = 0; i < 5; i++) c.fillRect(-w / 2 + w * (.1 + i * .19), 0, size * .035, size * (.12 + rnd() * .3));
  c.restore();
}
function shopWindow(c, x, y, w, h, colors) {
  c.fillStyle = '#17121f'; c.fillRect(x - 8, y - 8, w + 16, h + 16);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#ffc861'); c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let s = 0; s < 3; s++) { const sy = y + h * (.42 + s * .27); for (let i = 0; i < w / 17 - 1; i++) { const bh = 24 + rnd() * 20; c.fillStyle = pick(colors); c.fillRect(x + 6 + i * 17, sy - bh, 12, bh); } c.fillStyle = '#6b3a2a'; c.fillRect(x, sy, w, 6); }
}
const door = (c, x, y, w, h, col) => { c.fillStyle = '#17121f'; c.fillRect(x - 7, y - 7, w + 14, h + 7); c.fillStyle = col; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + w / 2 - 3, y, 6, h); for (const k of [.08, .58]) { c.fillRect(x + w * k, y + h * .42, w * .34, h * .46); } c.fillStyle = '#ffd98a'; c.fillRect(x + w * .08, y + 12, w * .34, h * .28); c.fillRect(x + w * .58, y + 12, w * .34, h * .28); };

const GOODS = ['#e5383b', '#2a9d5b', '#2f7fd6', '#ffd21f', '#f58b3c', '#8a4fd1', '#fff'];
const BUILDINGS = [
  { top: '#6d5b8f', wall: '#a9748a', trim: '#e6c3b4', base: '#4d3a55', style: 'flat', shop(c, y, W, H) { graffiti(c, 'NACHTBUS', 270, y + 215, 128, ['#7dffb2', '#1fae86'], '#fff3dc'); door(c, 570, y + 70, 130, 260, '#2f5d50'); } },
  { top: '#75649c', wall: '#d08d72', trim: '#f4d9b8', base: '#7d4a46', style: 'gable', shop(c, y, W, H) { shopWindow(c, 60, y + 95, 250, 170, ['#8b4a2f', '#c97b3f', '#e6b566', '#f4d9b8']); door(c, 350, y + 80, 110, 250, '#7a2e35'); shopWindow(c, 500, y + 95, 210, 170, ['#8b4a2f', '#c97b3f', '#e6b566']); } },
  { top: '#5c5590', wall: '#c4797a', trim: '#f0cdb6', base: '#3b3050', style: 'flat', shop(c, y, W, H) { shopWindow(c, 50, y + 85, 280, 195, GOODS); door(c, 372, y + 75, 116, 255, '#1f3f6b'); shopWindow(c, 530, y + 85, 190, 195, GOODS); } },
  { top: '#665a94', wall: '#b98a63', trim: '#f7e2bd', base: '#5a4452', style: 'gable', shop(c, y, W, H) { door(c, 60, y + 70, 130, 260, '#35506e'); graffiti(c, 'MOABIT', 470, y + 225, 172, ['#ffe04a', '#ff7a2f'], '#fff3dc', -.05); } },
  { top: '#57528a', wall: '#8f6f97', trim: '#dcc3cf', base: '#443552', style: 'flat', shop(c, y, W, H) { shopWindow(c, 60, y + 90, 380, 180, ['#c97b3f', '#e5383b', '#2a9d5b', '#e6b566']); door(c, 540, y + 75, 125, 255, '#6b2c3a'); } },
  { top: '#6a5c93', wall: '#c98579', trim: '#f2d6c0', base: '#4a3a55', style: 'gable', shop(c, y, W, H) { graffiti(c, 'WEDDINGER TOR 7', 300, y + 210, 78, ['#8fd3ff', '#3f7ae0'], '#fff3dc'); door(c, 575, y + 70, 130, 260, '#54633a'); } },
];

function sign(text, w, h, bg, fg) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(Math.round(w * 180), Math.round(h * 180), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = fg; c.font = `italic 900 ${H * .7}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * .54, W - 40);
  }) }));
  return m;
}

const glowTex = () => canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,225,150,1)'); g.addColorStop(.25, 'rgba(255,190,90,.45)'); g.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });

export function buildArena(scene) {
  scene.fog = new THREE.Fog('#a2627f', 13, 46);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(130, 46), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); [[0, '#1d1a4a'], [.4, '#5b3a86'], [.66, '#e0567a'], [.84, '#ff9a5a'], [1, '#ffd27a']].forEach(s => g.addColorStop(...s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff3dc'; for (let i = 0; i < 50; i++) c.fillRect(rnd() * W, rnd() * H * .35, 2, 2);
    c.fillStyle = 'rgba(255,190,150,.4)'; for (let i = 0; i < 12; i++) { const x = rnd() * W, y = H * (.4 + rnd() * .35); for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * 24, y - (j % 2) * 5, 40, 6, 0, 0, 7); c.fill(); } }
  }) })); sky.position.set(0, 17, -30); sky.renderOrder = -2; scene.add(sky);

  // Boden: Gehweg vorn, Straße mit Kopfsteinpflaster, Gehweg hinten
  const paving = canvasTexture(512, 512, (c) => { c.fillStyle = '#4d4562'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const v = rnd() * 16; c.fillStyle = `rgb(${142 + v},${122 + v},${138 + v})`; c.fillRect(x * 128 + (y % 2) * 64 + 3, y * 128 + 3, 122, 122); c.fillStyle = 'rgba(40,25,60,.12)'; if (rnd() < .4) { c.beginPath(); c.ellipse(x * 128 + 90, y * 128 + 60, 34, 16, 1, 0, 7); c.fill(); } } }, { repeat: [16, 3] });
  const cobble = canvasTexture(256, 256, (c) => { c.fillStyle = '#2b2440'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const v = rnd() * 26; c.fillStyle = `rgb(${82 + v},${72 + v},${102 + v})`; c.beginPath(); c.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 8); c.fill(); } }, { repeat: [28, 2.4] });
  const plane = (tex, z0, z1, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(46, z1 - z0), new THREE.MeshToonMaterial({ map: tex })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m; };
  plane(paving, -1.9, 6.7, 0); plane(cobble, -6.2, -1.9, -.12);
  const back = paving.clone(); back.repeat.set(16, .8); plane(back, -8.6, -6.2, 0);

  // Häuserzeile
  const W = 6.6, HGT = 13.2, facades = [];
  BUILDINGS.forEach((b, i) => {
    const x = (i - 2.5) * W + .4, m = new THREE.Mesh(new THREE.PlaneGeometry(W, HGT), new THREE.MeshBasicMaterial({ map: facade(b) }));
    m.position.set(x, HGT / 2, -8.6); scene.add(m); facades.push(x);
  });
  const P = [], add = (...a) => P.push(a);
  add(box(46, .13, .16), '#c2adb0', [0, -.045, -1.95]); add(box(46, .13, .16), '#a890a0', [0, -.045, -6.15]);
  BUILDINGS.forEach((b, i) => {
    const x = facades[i];
    add(box(W, .3, .5), b.trim, [x, 13.1, -8.4]); add(box(W, .16, .3), b.trim, [x, 2.95, -8.45]);
    for (const [fx, fy] of [[-.24, 1], [.24, 2]]) if ((i + fy) % 2) { // Balkone
      const bx = x + fx * W, by = 2.9 + fy * 2.25; add(box(1.5, .1, .75), b.trim, [bx, by, -8.25]);
      for (let k = 0; k < 9; k++) add(box(.035, .75, .035), '#2a2238', [bx - .7 + k * .175, by + .4, -7.9]);
      add(box(1.5, .06, .06), '#2a2238', [bx, by + .8, -7.9]); add(box(1.1, .2, .16), '#a5533c', [bx, by + .62, -7.82]); for (let k = 0; k < 5; k++) add(blob(.26, .24, .24, .9, 8), k % 2 ? '#3f8f5a' : '#e8567a', [bx - .42 + k * .21, by + .8, -7.8]);
    }
  });
  const awning = (x, w, a, b) => { const n = 8; for (let k = 0; k < n; k++) add(box(w / n, .05, 1), k % 2 ? a : b, [x - w / 2 + (k + .5) * w / n, 2.5, -8.05], [22, 0, 0]); for (let k = 0; k < n; k++) add(blob(w / n, .22, .04, .6, 8), k % 2 ? a : b, [x - w / 2 + (k + .5) * w / n, 2.26, -7.58]); };
  awning(facades[2], 5.9, '#e5383b', '#fff3dc'); awning(facades[1], 5.9, '#2a9d5b', '#fff3dc'); awning(facades[4], 3.8, '#ffd21f', '#20232e');

  // Laternen
  const lamps = [-7.4, -.3, 7.2];
  for (const x of lamps) {
    add(cyl(.05, .07, 3.5, 10), '#22303a', [x, 1.75, -2.35]); add(cyl(.13, .17, .4, 10), '#22303a', [x, .2, -2.35]); add(torus(.07, .025, 12), '#22303a', [x, 2.9, -2.35], [90, 0, 0]);
    add(cyl(.24, .13, .42, 6), '#ffe6a0', [x, 3.75, -2.35]); add(cyl(.05, .3, .2, 6), '#22303a', [x, 4.06, -2.35]); add(blob(.08, .12, .08, .9, 8), '#22303a', [x, 4.2, -2.35]);
  }
  // Parkendes Auto (Fantasiemodell)
  const car = (x, z, col, dark) => {
    add(blob(3.5, .62, 1.45, .4, 20), col, [x, .42, z]); add(blob(1.95, .72, 1.25, .5, 18), dark, [x - .12, .92, z]); add(blob(1.7, .14, 1.2, .5, 16), col, [x - .12, 1.24, z]);
    add(box(.09, .5, 1.27), col, [x - .1, .98, z]);
    for (const wx of [-1.08, 1.08]) { add(cyl(.33, .33, .26, 18), '#1b1726', [x + wx, .2, z + .64], [90, 0, 0]); add(cyl(.17, .17, .28, 10), '#c9c3cf', [x + wx, .2, z + .65], [90, 0, 0]); }
    add(blob(.12, .16, .3, .7, 8), '#fff3c4', [x + 1.7, .5, z + .45]); add(blob(.1, .14, .3, .7, 8), '#ff4b3e', [x - 1.7, .5, z + .45]); add(box(.3, .035, .03), '#e8e0e8', [x + .1, .56, z + .73]);
  };
  car(4.6, -3.3, '#3f9c8f', '#1d2340'); car(-5.0, -3.3, '#e0a02f', '#1d2340'); car(11.5, -3.3, '#a13f5b', '#1d2340');
  // Kisten vor dem Späti, Mülltonnen, Fahrrad, Poller
  for (const [x, y, c] of [[-2.75, 0, '#e5383b'], [-2.75, .34, '#e5383b'], [-3.45, 0, '#2f7fd6'], [-.1, 0, '#e5383b'], [-.1, .34, '#2f7fd6']]) { add(box(.6, .32, .42), c, [x, y + .17, -7.2]); add(box(.5, .05, .32), '#1b1726', [x, y + .32, -7.2]); }
  for (const [x, c] of [[8.6, '#e6b51e'], [9.35, '#2f6fb0'], [-9.4, '#4a4458'], [-10.1, '#7a4a2f']]) { add(box(.62, .95, .62), c, [x, .58, -2.7]); add(box(.68, .1, .7), '#2a2438', [x, 1.1, -2.7], [4, 0, 0]); add(cyl(.09, .09, .6, 10), '#1b1726', [x, .09, -2.95], [0, 0, 90]); }
  const wheel = x => { add(torus(.33, .025, 26), '#1b1726', [x, .34, -2.25]); for (let k = 0; k < 5; k++) add(box(.008, .64, .008), '#b9b2c4', [x, .34, -2.25], [0, 0, k * 36]); };
  const rod = (x1, y1, x2, y2, c, r = .02) => { const dx = x2 - x1, dy = y2 - y1; add(cyl(r, r, Math.hypot(dx, dy), 8), c, [(x1 + x2) / 2, (y1 + y2) / 2, -2.25], [0, 0, -Math.atan2(dx, dy) * 180 / Math.PI]); };
  { const x = .35; wheel(x); wheel(x + 1.05); rod(x, .34, x + .3, .8, '#e8567a'); rod(x + .3, .8, x + .88, .8, '#e8567a'); rod(x + .42, .34, x + .88, .8, '#e8567a'); rod(x + .42, .34, x + .27, .9, '#e8567a'); rod(x, .34, x + .42, .34, '#e8567a'); rod(x + .86, .98, x + 1.05, .34, '#d0c8d8'); rod(x + .8, 1, x + 1.0, 1.03, '#1b1726'); add(blob(.26, .06, .12, .7, 8), '#1b1726', [x + .25, .93, -2.25]); }
  // Bäume
  for (const [x, s] of [[-3.5, 1], [10.4, 1.1], [-12.4, 1.1]]) {
    add(limb(.09, .14, 4.2), '#4a3040', [x, 4.2, -2.5]); for (let k = 0; k < 9; k++) add(blob(1.5 * s, 1.15 * s, 1.2 * s, .9, 10), pick(['#c4572f', '#d9792e', '#b0413a']), [x + (rnd() - .5) * 1.9, 4.6 + rnd() * 1.5, -2.6 + (rnd() - .5) * .9]);
    add(box(1, .04, .8), '#3a2c40', [x, .01, -2.45]);
  }
  // Litfaßsäule
  add(cyl(.62, .62, 2.7, 24), '#e8d8c0', [-8.3, 1.35, -7.3]); add(cyl(.72, .72, .16, 24), '#2f5d50', [-8.3, 2.75, -7.3]); add(blob(1.2, .6, 1.2, .9, 14), '#2f5d50', [-8.3, 2.85, -7.3]); add(cyl(.68, .7, .3, 24), '#2f5d50', [-8.3, .15, -7.3]);
  add(box(.6, .85, .04), '#e5383b', [-8.3, 1.75, -6.69]); add(box(.4, .1, .05), '#fff3dc', [-8.3, 1.95, -6.68]); add(blob(.32, .32, .05, 1, 10), '#ffd21f', [-8.3, 1.6, -6.68]);
  // Herbstlaub
  for (let k = 0; k < 46; k++) add(blob(.1, .012, .07, .7, 5), pick(['#d9792e', '#c4572f', '#e6b51e']), [(rnd() - .5) * 18, .008, -1.7 + rnd() * 5.4], [0, rnd() * 360, 0]);

  const g = merge(P), solid = new THREE.Mesh(g, toon()); scene.add(solid);
  scene.add(new THREE.Mesh(g, outlineMaterial(.016)));

  const spaeti = sign('SPÄTI ECKE 21', 4.2, .62, '#ffd21f', '#17121f'); spaeti.position.set(facades[2], 3.3, -8.2);
  const back1 = sign('BÄCKEREI KRÜMEL', 4.2, .56, '#2a6b4b', '#fff3dc'); back1.position.set(facades[1], 3.28, -8.2);
  const imb = sign('IMBISS ZUR SPREE', 3.9, .56, '#e5383b', '#fff3dc'); imb.position.set(facades[4] - .7, 3.28, -8.2);
  scene.add(spaeti, back1, imb);

  const gt = glowTex(), glow = (x, y, z, s, o = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, fog: false })); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); return m; };
  const glows = lamps.map(x => glow(x, 3.75, -2.2, 3.4)); glow(facades[2], 1.6, -7.4, 6, .35);
  // Lichtkegel auf dem Boden
  for (const x of lamps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.4), new THREE.MeshBasicMaterial({ map: gt, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .3 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, -1.2); scene.add(m); }

  // Licht: warme Hauptlampe mit Schatten, kühles Gegenlicht
  scene.add(new THREE.HemisphereLight('#c9b6ff', '#7a4a5e', 1.5));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.3); sun.position.set(-3, 7, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 3.4, bottom: -2.4, near: 1, far: 18 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
  const rim = new THREE.DirectionalLight('#ff6f9a', 1.1); rim.position.set(4, 3, -5);
  scene.add(sun, sun.target, rim);
  return {
    update(time, cx) {
      sun.position.x = cx - 3; sun.target.position.x = cx; sky.position.x = cx * .8;
      glows.forEach((s, i) => { s.material.opacity = .85 + .06 * Math.sin(time * 9 + i * 4) * Math.sin(time * 2.3 + i); });
    }, sun,
  };
}
