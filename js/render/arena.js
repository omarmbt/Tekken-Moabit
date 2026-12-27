// Kulisse: blauer Bolzplatz mit Käfigzaun an einer Straße in Moabit, abends. Alle Läden, Namen und Tags sind erfunden.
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
  return canvasTexture(512, 1024, (c) => {
    c.scale(512 / 768, 512 / 768); const W = 768, H = 1536;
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


export const CAGE = { x: 7.5, z: 5.6 };       // Zaun
const STREET = { x: 17.5, z: 16 };            // Häuserfronten

export function buildArena(scene) {
  scene.fog = new THREE.Fog('#a2627f', 18, 60);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(55, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); [[0, '#1d1a4a'], [.35, '#43317a'], [.55, '#a0487f'], [.7, '#f0716a'], [.84, '#ffb066'], [1, '#ffd27a']].forEach(q => g.addColorStop(...q)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff3dc'; for (let i = 0; i < 90; i++) c.fillRect(rnd() * W, rnd() * H * .42, 2, 2);
    c.fillStyle = 'rgba(255,190,150,.4)'; for (let i = 0; i < 16; i++) { const x = rnd() * W, y = H * (.45 + rnd() * .2); for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * 24, y - (j % 2) * 5, 40, 6, 0, 0, 7); c.fill(); } }
  }) })); sky.renderOrder = -2; scene.add(sky);

  // Böden: Straße, Gehweg um den Platz, Gehweg vor den Häusern, blauer Kunststoffboden mit Linien
  const cobble = canvasTexture(256, 256, (c) => { c.fillStyle = '#2b2440'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const v = rnd() * 26; c.fillStyle = `rgb(${82 + v},${72 + v},${102 + v})`; c.beginPath(); c.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 8); c.fill(); } }, { repeat: [22, 20] });
  const paving = canvasTexture(256, 256, (c) => { c.fillStyle = '#4d4562'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 2; y++) for (let x = -1; x < 2; x++) { const v = rnd() * 14; c.fillStyle = `rgb(${142 + v},${122 + v},${138 + v})`; c.fillRect(x * 128 + y * 64 + 3, y * 128 + 3, 122, 122); } }, { repeat: [1, 1] });
  const court = canvasTexture(1024, 768, (c, W, H) => {
    const X = v => (v / CAGE.x + 1) * W / 2, Z = v => (v / CAGE.z + 1) * H / 2, line = f => { c.beginPath(); f(); c.stroke(); };
    c.fillStyle = '#2474d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#1c60bd'; c.fillRect(X(-2.6), Z(-4.9), X(2.6) - X(-2.6), Z(4.9) - Z(-4.9));
    for (let i = 0; i < 5200; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(5,15,70,.12)'; c.fillRect(rnd() * W, rnd() * H, 2.4, 2.4); }
    for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(8,20,80,.10)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 60, 8 + rnd() * 22, rnd() * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#f7f2e6'; c.lineWidth = 7; c.strokeRect(X(-7), Z(-5.1), X(7) - X(-7), Z(5.1) - Z(-5.1)); line(() => { c.moveTo(W / 2, Z(-5.1)); c.lineTo(W / 2, Z(5.1)); }); line(() => c.ellipse(W / 2, H / 2, X(1.7) - W / 2, Z(1.7) - H / 2, 0, 0, 7));
    for (const q of [-1, 1]) line(() => { c.moveTo(X(q * 7), Z(-2.3)); c.lineTo(X(q * 5), Z(-2.3)); c.lineTo(X(q * 5), Z(2.3)); c.lineTo(X(q * 7), Z(2.3)); });
    c.strokeStyle = '#ffd21f'; c.lineWidth = 5; for (const q of [-1, 1]) line(() => c.ellipse(X(q * 7), H / 2, X(3.6) - W / 2, Z(3.6) - H / 2, 0, q > 0 ? Math.PI / 2 : -Math.PI / 2, q > 0 ? Math.PI * 1.5 : Math.PI / 2));
    c.save(); c.translate(W / 2, H / 2); c.scale(1, .97); c.globalAlpha = .9; c.fillStyle = '#f7f2e6'; c.font = `italic 900 92px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('21', 0, 6); c.restore();
  });
  const floor = (map, x, z, y, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x * 2, z * 2), new THREE.MeshToonMaterial({ map })); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m; };
  floor(cobble, STREET.x + 1, STREET.z + 1, -.13);
  const ring = paving.clone(); ring.repeat.set(9.6, 7.8); floor(ring, CAGE.x + 1.9, CAGE.z + 1.9, -.02);
  floor(court, CAGE.x, CAGE.z, 0).receiveShadow = true;

  const facades = BUILDINGS.map(b => new THREE.MeshBasicMaterial({ map: facade(b) }));
  const steel = '#2a4f9e', dark = '#22303a';
  // Zaun: Gittermatte als Textur, von außen unsichtbar, damit die Kamera hindurchsieht
  const mesh = canvasTexture(256, 256, c => { c.clearRect(0, 0, 256, 256); c.strokeStyle = '#7fa6ea'; c.lineWidth = 7; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 256); c.stroke(); } c.lineWidth = 10; c.strokeStyle = '#9cbcf2'; for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(0, i * 128); c.lineTo(256, i * 128); c.stroke(); } });
  const gt = glowTex(), W = 7, HGT = 13.2, sides = [];
  const glow = (g, x, y, z, k, o = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, fog: false })); m.position.set(x, y, z); m.scale.setScalar(k); g.add(m); return m; };
  const glows = [];

  // Eine Seite des Platzes. Lokal: Zaun bei z = 0, Häuser bei z = -deep, Platz in Richtung +z.
  function side({ rot, half, dist, deep, houses, props }) {
    const g = new THREE.Group(), near = new THREE.Group(); g.rotation.y = rot; g.position.set(-Math.sin(rot) * dist * -1, 0, 0);
    g.position.set(Math.sin(rot) * -dist, 0, Math.cos(rot) * -dist); g.add(near); scene.add(g);
    const P = [], N = [], add = (...a) => P.push(a), addN = (...a) => N.push(a), at = houses.map((_, i) => (i - (houses.length - 1) / 2) * W);
    houses.forEach((h, i) => {
      const b = BUILDINGS[h], x = at[i], m = new THREE.Mesh(new THREE.PlaneGeometry(W, HGT), facades[h]); m.position.set(x, HGT / 2 - .1, -deep); g.add(m);
      add(box(W, .3, .5), b.trim, [x, 13.1, -deep + .2]); add(box(W, .16, .3), b.trim, [x, 2.75, -deep + .15]);
      for (const [fx, fy] of [[-.24, 1], [.24, 2]]) if ((i + fy) % 2) {
        const bx = x + fx * W, by = 2.8 + fy * 2.25, z = -deep + .35; add(box(1.5, .1, .75), b.trim, [bx, by, z]);
        for (let k = 0; k < 7; k++) add(box(.04, .75, .04), '#2a2238', [bx - .7 + k * .233, by + .4, z + .35]);
        add(box(1.5, .06, .06), '#2a2238', [bx, by + .8, z + .35]); add(box(1.1, .2, .16), '#a5533c', [bx, by + .62, z + .43]); for (let k = 0; k < 4; k++) add(blob(.3, .26, .26, .9, 6), k % 2 ? '#3f8f5a' : '#e8567a', [bx - .4 + k * .27, by + .8, z + .45]);
      }
      const aw = { 1: ['#2a9d5b', '#fff3dc', 'BÄCKEREI KRÜMEL', '#2a6b4b', '#fff3dc'], 2: ['#e5383b', '#fff3dc', 'SPÄTI ECKE 21', '#ffd21f', '#17121f'], 4: ['#ffd21f', '#20232e', 'IMBISS ZUR SPREE', '#e5383b', '#fff3dc'] }[h];
      if (aw) {
        const w = 5.9, n = 8; for (let k = 0; k < n; k++) { const ax = x - w / 2 + (k + .5) * w / n; add(box(w / n, .05, 1), aw[k % 2], [ax, 2.4, -deep + .55], [22, 0, 0]); add(blob(w / n, .22, .04, .6, 6), aw[k % 2], [ax, 2.16, -deep + 1.02]); }
        const q = sign(aw[2], 4.2, .62, aw[3], aw[4]); q.position.set(x, 3.15, -deep + .42); g.add(q);
      }
    });
    add(box(half * 2 + 20, .13, 3), '#a48b9d', [0, -.075, -deep + 1.5]);
    // Zaun mit Pfosten und unterer Bande
    const t = mesh.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(half * 2 / 1.1, 3.4);
    const fence = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 3.7), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .75, depthWrite: false, fog: false })); fence.position.set(0, 1.85, 0); near.add(fence);
    for (let k = 0; k <= 6; k++) addN(cyl(.045, .045, 3.8, 8), steel, [-half + k * half / 3, 1.9, 0]);
    for (const y of [.35, 1.95, 3.76]) addN(cyl(.03, .03, half * 2, 8), steel, [0, y, 0], [0, 0, 90]);
    addN(box(half * 2, .3, .05), '#16356f', [0, .16, -.02]);
    props(addN, near, g);
    for (const [list, to] of [[P, g], [N, near]]) if (list.length) { const m = merge(list); to.add(new THREE.Mesh(m, toon()), new THREE.Mesh(m, outlineMaterial(.016))); }
    sides.push({ near, nx: Math.sin(rot), nz: Math.cos(rot), dist, fence, shake: 0 });
  }
  const car = (add, x, z, col) => {
    add(blob(3.5, .62, 1.45, .4, 18), col, [x, .36, z]); add(blob(1.95, .72, 1.25, .5, 16), '#1d2340', [x - .12, .86, z]); add(blob(1.7, .14, 1.2, .5, 14), col, [x - .12, 1.18, z]); add(box(.09, .5, 1.27), col, [x - .1, .92, z]);
    for (const wx of [-1.08, 1.08]) { add(cyl(.33, .33, 1.5, 16), '#1b1726', [x + wx, .16, z], [90, 0, 0]); add(cyl(.17, .17, 1.53, 10), '#c9c3cf', [x + wx, .16, z], [90, 0, 0]); }
    add(blob(.12, .16, .3, .7, 8), '#fff3c4', [x + 1.7, .44, z + .45]); add(blob(.1, .14, .3, .7, 8), '#ff4b3e', [x - 1.7, .44, z + .45]); add(box(.3, .035, .03), '#e8e0e8', [x + .1, .5, z + .73]);
  };
  const lamp = (add, near, x, z) => {
    add(cyl(.05, .07, 4.3, 10), dark, [x, 2.15, z]); add(cyl(.13, .17, .4, 10), dark, [x, .2, z]); add(cyl(.24, .13, .42, 6), '#ffe6a0', [x, 4.5, z]); add(cyl(.05, .3, .2, 6), dark, [x, 4.82, z]); glows.push(glow(near, x, 4.5, z + .1, 3.2));
  };
  const tree = (add, x, z, k = 1) => { add(limb(.09, .15, 4.2), '#4a3040', [x, 4.2, z]); for (let i = 0; i < 9; i++) add(blob(1.6 * k, 1.2 * k, 1.5 * k, .9, 9), pick(['#c4572f', '#d9792e', '#b0413a']), [x + (rnd() - .5) * 2, 4.8 + rnd() * 1.5, z + (rnd() - .5) * 1.4]); };
  const bike = (add, x, z) => {
    const rod = (x1, y1, x2, y2, c, r = .02) => { const dx = x2 - x1, dy = y2 - y1; add(cyl(r, r, Math.hypot(dx, dy), 8), c, [(x1 + x2) / 2, (y1 + y2) / 2, z], [0, 0, -Math.atan2(dx, dy) * 180 / Math.PI]); }, R = '#e8567a';
    for (const wx of [x, x + 1.05]) { add(torus(.33, .025, 22), '#1b1726', [wx, .34, z]); for (let k = 0; k < 4; k++) add(box(.008, .64, .008), '#b9b2c4', [wx, .34, z], [0, 0, k * 45]); }
    rod(x, .34, x + .3, .8, R); rod(x + .3, .8, x + .88, .8, R); rod(x + .42, .34, x + .88, .8, R); rod(x + .42, .34, x + .27, .9, R); rod(x, .34, x + .42, .34, R); rod(x + .86, .98, x + 1.05, .34, '#d0c8d8'); rod(x + .8, 1, x + 1, 1.03, '#1b1726'); add(blob(.26, .06, .12, .7, 8), '#1b1726', [x + .25, .93, z]);
  };
  const bins = (add, x, z) => [['#e6b51e', 0], ['#2f6fb0', .75], ['#4a4458', 1.5]].forEach(([c, d]) => { add(box(.62, .95, .62), c, [x + d, .5, z]); add(box(.68, .1, .7), '#2a2438', [x + d, 1.02, z], [4, 0, 0]); });
  const bench = (add, x, z) => { for (const y of [.45, .72, .9]) add(box(1.7, .07, y < .5 ? .42 : .06), '#b0713a', [x, y, y < .5 ? z : z - .22]); for (const q of [-.7, .7]) add(box(.07, .92, .4), dark, [x + q, .45, z - .02]); };
  const banner = (text, w, bg, fg, x, y, g) => { const b = sign(text, w, .72, bg, fg); b.position.set(x, y, .03); g.add(b); };
  const goal = add => {
    for (const x of [-1.5, 1.5]) { add(cyl(.05, .05, 2, 10), '#f2eee6', [x, 1, .62]); add(cyl(.03, .03, 1.95, 8), '#c9d2e6', [x, 1, .08]); add(cyl(.03, .03, .56, 8), '#c9d2e6', [x, 1.98, .35], [90, 0, 0]); }
    add(cyl(.05, .05, 3.1, 10), '#f2eee6', [0, 2, .62], [0, 0, 90]); for (let k = 0; k < 13; k++) add(box(.018, 1.95, .018), '#c9d2e6', [-1.5 + k * .25, 1, .1]); for (let k = 1; k < 7; k++) add(box(3, .018, .018), '#c9d2e6', [0, k * .3, .1]);
  };
  const hoop = add => { add(cyl(.06, .07, 3.4, 10), dark, [0, 1.7, -.25]); add(box(1.5, .95, .06), '#fff3dc', [0, 3.15, .55]); add(box(.55, .4, .02), '#e5383b', [0, 3.0, .59]); add(box(.4, .28, .025), '#fff3dc', [0, 3.0, .592]); add(box(.08, .08, .8), dark, [0, 3.2, .15]); add(torus(.23, .02, 18), '#ff7a2f', [0, 2.75, .85], [90, 0, 0]); };

  side({ rot: 0, half: CAGE.x, dist: CAGE.z, deep: STREET.z - CAGE.z, houses: [0, 1, 2, 3, 4, 5], props(add, near) { car(add, 5.2, -4, '#3f9c8f'); car(add, -4.6, -4, '#e0a02f'); lamp(add, near, -4.4, -1.1); lamp(add, near, 4.4, -1.1); bike(add, .6, -.7); banner('BOLZPLATZ MOABIT', 4.2, '#fff3dc', '#16356f', -2.6, 2.85, near); } });
  side({ rot: Math.PI, half: CAGE.x, dist: CAGE.z, deep: STREET.z - CAGE.z, houses: [3, 5, 4, 1, 0, 2], props(add, near) { car(add, 1.5, -4, '#a13f5b'); car(add, -7, -4, '#5b6fd6'); lamp(add, near, -4.4, -1.1); lamp(add, near, 4.4, -1.1); bench(add, -1.4, -.9); bench(add, 1.2, -.9); banner('KIEZ GEGEN KIEZ', 3.8, '#ffd21f', '#17121f', 3, 2.85, near); } });
  side({ rot: Math.PI / 2, half: CAGE.z, dist: CAGE.x, deep: STREET.x - CAGE.x, houses: [5, 3, 0, 4, 2], props(add, near) { goal(add); hoop(add); tree(add, -4, -3); tree(add, 3.6, -3.4, 1.1); bins(add, -.8, -3.4); } });
  side({ rot: -Math.PI / 2, half: CAGE.z, dist: CAGE.x, deep: STREET.x - CAGE.x, houses: [2, 0, 1, 3, 5], props(add, near) { goal(add); hoop(add); tree(add, 4.2, -3); tree(add, -3.4, -3.4, 1.1); add(cyl(.62, .62, 2.7, 20), '#e8d8c0', [0, 1.35, -4]); add(cyl(.72, .72, .16, 20), '#2f5d50', [0, 2.75, -4]); add(blob(1.2, .6, 1.2, .9, 12), '#2f5d50', [0, 2.85, -4]); add(box(.6, .85, .04), '#e5383b', [0, 1.75, -3.38]); add(blob(.32, .32, .05, 1, 10), '#ffd21f', [0, 1.7, -3.36]); } });

  // Ein Fußball zum Wegkicken (nur Deko, ohne Einfluss auf den Kampf)
  const ballGeo = merge([[blob(.24, .24, .24, 1, 16), '#fdf8ee'], ...[[0, 1, 0], [0, -1, 0], [.9, .4, 0], [-.9, .4, 0], [.3, .4, .87], [.3, -.4, -.87], [-.5, -.4, .75], [-.4, .4, -.8], [.8, -.4, .45]].map(([x, y, z]) => { const l = Math.hypot(x, y, z) / .113; return [blob(.07, .07, .07, 1, 8), '#1b1726', [x / l, y / l, z / l]]; })]);
  const ball = new THREE.Group(); ball.add(new THREE.Mesh(ballGeo, toon()), new THREE.Mesh(ballGeo, outlineMaterial(.008))); ball.children[0].castShadow = true; ball.position.set(-3.2, .12, -2.4); scene.add(ball);
  const bv = new THREE.Vector3(), axis = new THREE.Vector3();

  // Licht: warme Hauptlampe mit Schatten, kühles Gegenlicht
  scene.add(new THREE.HemisphereLight('#c9b6ff', '#5a5a8e', 1.6));
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.3); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 20 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
  const rim = new THREE.DirectionalLight('#ff6f9a', 1.1);
  scene.add(sun, sun.target, rim, rim.target);
  return {
    sun,
    rattle(x, z) { for (const q of sides) if (-(q.nx * x + q.nz * z) > q.dist - 1.4) q.shake = 1; },
    // yaw = Kamerarichtung: das Licht dreht mit, damit die Kämpfer immer gut ausgeleuchtet sind
    update(time, dt, cx, cz, yaw, cam, feet) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      sun.target.position.set(cx, 0, cz); sun.position.set(cx - 3 * c + 6 * s, 8, cz + 3 * s + 6 * c);
      rim.target.position.set(cx, 0, cz); rim.position.set(cx + 4 * c - 5 * s, 3, cz - 4 * s - 5 * c);
      sky.position.set(cam.x, 0, cam.z);
      glows.forEach((g, i) => { g.material.opacity = .85 + .06 * Math.sin(time * 9 + i * 4) * Math.sin(time * 2.3 + i); });
      for (const q of sides) {
        q.near.visible = -(q.nx * cam.x + q.nz * cam.z) < q.dist - .15; // Kamera steht draußen: Zaun und Autos dieser Seite ausblenden
        q.shake *= Math.exp(-dt * 6); q.fence.position.z = Math.sin(time * 60) * .06 * q.shake;
      }
      for (const f of feet) { axis.set(ball.position.x - f.x, 0, ball.position.z - f.z); const d = axis.length(); if (d < .42 && f.y < .4 && d > .01) { axis.multiplyScalar(1 / d); const v = 1.2 + Math.min(9, f.speed * 90); if (bv.dot(axis) < v) { bv.copy(axis).multiplyScalar(v); bv.y = v * .28; } } }
      bv.y -= 11 * dt; ball.position.addScaledVector(bv, dt); const flat = Math.exp(-dt * .9); bv.x *= flat; bv.z *= flat;
      if (ball.position.y < .12) { ball.position.y = .12; bv.y = bv.y < -.6 ? -bv.y * .55 : 0; }
      for (const [p, lim] of [['x', CAGE.x - .75], ['z', CAGE.z - .15]]) if (Math.abs(ball.position[p]) > lim) { ball.position[p] = Math.sign(ball.position[p]) * lim; bv[p] *= -.6; }
      const v = Math.hypot(bv.x, bv.z); if (v > .02) ball.rotateOnWorldAxis(axis.set(bv.z / v, 0, -bv.x / v), v * dt / .12);
    },
  };
}
