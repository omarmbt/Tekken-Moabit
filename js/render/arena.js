// Kulisse: blauer Bolzplatz mit Käfigzaun an einer Straße in Moabit, abends. Alle Läden, Namen und Tags sind erfunden.
import * as THREE from 'three';
import { toon, merge, box, cyl, blob, torus, limb, canvasTexture } from './build.js';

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

export function facade(b) {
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

export function graffiti(c, text, x, y, size, fill, edge, rot = -.06) {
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
export const BUILDINGS = [
  { top: '#6d5b8f', wall: '#a9748a', trim: '#e6c3b4', base: '#4d3a55', style: 'flat', shop(c, y, W, H) { graffiti(c, 'NACHTBUS', 270, y + 215, 128, ['#7dffb2', '#1fae86'], '#fff3dc'); door(c, 570, y + 70, 130, 260, '#2f5d50'); } },
  { top: '#75649c', wall: '#d08d72', trim: '#f4d9b8', base: '#7d4a46', style: 'gable', shop(c, y, W, H) { shopWindow(c, 60, y + 95, 250, 170, ['#8b4a2f', '#c97b3f', '#e6b566', '#f4d9b8']); door(c, 350, y + 80, 110, 250, '#7a2e35'); shopWindow(c, 500, y + 95, 210, 170, ['#8b4a2f', '#c97b3f', '#e6b566']); } },
  { top: '#5c5590', wall: '#c4797a', trim: '#f0cdb6', base: '#3b3050', style: 'flat', shop(c, y, W, H) { shopWindow(c, 50, y + 85, 280, 195, GOODS); door(c, 372, y + 75, 116, 255, '#1f3f6b'); shopWindow(c, 530, y + 85, 190, 195, GOODS); } },
  { top: '#665a94', wall: '#b98a63', trim: '#f7e2bd', base: '#5a4452', style: 'gable', shop(c, y, W, H) { door(c, 60, y + 70, 130, 260, '#35506e'); graffiti(c, 'MOABIT', 470, y + 225, 172, ['#ffe04a', '#ff7a2f'], '#fff3dc', -.05); } },
  { top: '#57528a', wall: '#8f6f97', trim: '#dcc3cf', base: '#443552', style: 'flat', shop(c, y, W, H) { shopWindow(c, 60, y + 90, 380, 180, ['#c97b3f', '#e5383b', '#2a9d5b', '#e6b566']); door(c, 540, y + 75, 125, 255, '#6b2c3a'); } },
  { top: '#6a5c93', wall: '#c98579', trim: '#f2d6c0', base: '#4a3a55', style: 'gable', shop(c, y, W, H) { graffiti(c, 'WEDDINGER TOR 7', 300, y + 210, 78, ['#8fd3ff', '#3f7ae0'], '#fff3dc'); door(c, 575, y + 70, 130, 260, '#54633a'); } },
];

export function sign(text, w, h, bg, fg) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(Math.round(w * 180), Math.round(h * 180), (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = fg; c.font = `italic 900 ${H * .7}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * .54, W - 40);
  }) }));
  return m;
}

export const glowTex = () => canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,225,150,1)'); g.addColorStop(.25, 'rgba(255,190,90,.45)'); g.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });


import { Crowd } from './crowd.js';
import { RIM } from './model.js';
import { dress, surface, finish } from './decor.js';
import { FLOOR, GROUND } from './crater.js';
import { ORTE, feld } from './orte.js';
import { NATUR } from './natur.js';
import { fuse } from './form.js';
import { buildStadt } from './stadt.js';
import { GROSS, bauBossArena } from './bossarena.js';
// Kleinkram für Straßen, auch für die offene Welt (stadt.js)
export const car = (add, x, z, col) => {
  add(blob(3.5, .62, 1.45, .4, 18), col, [x, .36, z]); add(blob(1.95, .72, 1.25, .5, 16), '#1d2340', [x - .12, .86, z]); add(blob(1.7, .14, 1.2, .5, 14), col, [x - .12, 1.18, z]); add(box(.09, .5, 1.27), col, [x - .1, .92, z]);
  for (const wx of [-1.08, 1.08]) { add(cyl(.33, .33, 1.5, 16), '#1b1726', [x + wx, .16, z], [90, 0, 0]); add(cyl(.17, .17, 1.53, 10), '#c9c3cf', [x + wx, .16, z], [90, 0, 0]); }
  add(blob(.12, .16, .3, .7, 8), '#fff3c4', [x + 1.7, .44, z + .45]); add(blob(.1, .14, .3, .7, 8), '#ff4b3e', [x - 1.7, .44, z + .45]); add(box(.3, .035, .03), '#e8e0e8', [x + .1, .5, z + .73]);
};
export const tree = (add, x, z, k = 1) => { add(limb(.09, .15, 4.2), '#4a3040', [x, 4.2, z]); for (let i = 0; i < 9; i++) add(blob(1.6 * k, 1.2 * k, 1.5 * k, .9, 9), pick(['#c4572f', '#d9792e', '#b0413a']), [x + (rnd() - .5) * 2, 4.8 + rnd() * 1.5, z + (rnd() - .5) * 1.4]); };
export const bins = (add, x, z) => [['#e6b51e', 0], ['#2f6fb0', .75], ['#4a4458', 1.5]].forEach(([c, d]) => { add(box(.62, .95, .62), c, [x + d, .5, z]); add(box(.68, .1, .7), '#2a2438', [x + d, 1.02, z], [4, 0, 0]); });
export const CAGE = { x: 10.1, z: 7.5 };       // Zaun
const STREET = { x: 21, z: 18.5 };            // Häuserfronten

export const ARENAS = { platz: 'Bolzplatz', ubahn: 'Birkenstraße', dach: 'Dach', spree: 'Spreeufer', gym: 'Box-Gym', ...feld('name') };
export const SKY = {
  platz: [[0, '#07080f'], [.35, '#141627'], [.58, '#2a2234'], [.74, '#5a2f34'], [.86, '#8a4a34'], [1, '#a8643c']],
  dach: [[0, '#04050c'], [.4, '#0a0f20'], [.66, '#161c38'], [.8, '#2e2a48'], [.9, '#5a3a48'], [1, '#8a5040']],
  spree: [[0, '#1a222c'], [.4, '#36424e'], [.62, '#5a656c'], [.78, '#8a8a80'], [1, '#a89878']],
};
export const FOG = { platz: ['#2c222c', 13, 50], ubahn: ['#14161c', 11, 40], dach: ['#171a30', 17, 70], spree: ['#6c767a', 17, 74] };
// Licht: [Hauptlicht, Stärke, Himmel, Boden, Stärke, Gegenlicht, Stärke]
export const LIGHT = { platz: ['#ffdcb0', 3.6, '#8a96d0', '#38344a', 1.0, '#ff7a4a', 3.2], ubahn: ['#eef8f0', 3.3, '#a4bcc0', '#46423a', 1.0, '#ffb04a', 2.4], dach: ['#c4d4ff', 3.3, '#6c80c8', '#302a42', .98, '#ff7a3c', 3.6], spree: ['#fff0d8', 3.4, '#a4bccc', '#5a5c4c', 1.1, '#ffc880', 2.2] };

FOG.stadt = ['#1d1c3c', 24, 270]; LIGHT.stadt = ['#cdd6ff', 3.2, '#7484cc', '#2c2844', 1.05, '#b06aff', 3.4]; // offene Welt, gebaut in stadt.js
// Schauplätze im Boss-Kampf, gebaut in bossarena.js, nicht auswählbar
FOG.grube = ['#6a4a4c', 26, 88]; LIGHT.grube = ['#ffd9a8', 3.5, '#a49ac8', '#4c3a34', 1.05, '#ff8a4a', 3.2]; FOG.schmiede = ['#2c1216', 24, 84]; LIGHT.schmiede = ['#ffd0a0', 3.2, '#a8707c', '#5a2c1c', 1.05, '#ff6a2a', 4]; FOG.kaeferwald = ['#3c5a38', 24, 92]; LIGHT.kaeferwald = ['#ffe8b0', 3.5, '#8fc0a0', '#4a4426', 1.1, '#9affc0', 2.6]; FOG.depot = ['#171430', 24, 84]; LIGHT.depot = ['#d4d6ff', 3.3, '#7480cc', '#2c2844', 1.05, '#b06aff', 3.6];
FOG.gym = ['#17130f', 12, 34]; LIGHT.gym = ['#ffe6c0', 3.4, '#b09c8a', '#46362c', 1.0, '#ffa050', 2.6];
Object.assign(SKY, feld('sky')); Object.assign(FOG, feld('fog')); Object.assign(LIGHT, feld('light'));
export function buildLights(scene) {
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), rim = new THREE.DirectionalLight(); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 20 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
  scene.add(hemi, sun, sun.target, rim, rim.target);
  return { hemi, sun, rim, flash(k) { const L = LIGHT[this.id]; hemi.intensity = L[4] * (1 + k * 2.4); rim.intensity = L[6] * (1 + k); }, dimTo(k) { const L = LIGHT[this.id]; sun.intensity = L[1] * k; hemi.intensity = L[4] * (.4 + .6 * k); rim.intensity = L[6] * k; }, use(id) { this.id = id; const L = LIGHT[id]; sun.color.set(L[0]); sun.intensity = L[1]; hemi.color.set(L[2]); hemi.groundColor.set(L[3]); hemi.intensity = L[4]; rim.color.set(L[5]); rim.intensity = L[6]; RIM.value.set(L[5]); scene.fog = new THREE.Fog(...FOG[id]); } };
}

export function buildArena(world, id, lights) { if (id === 'stadt') return buildStadt(world, lights); const g = bauArena(world, id, lights); for (;;) { const q = g.next(); if (q.done) return q.value; } }
// In Häppchen bauen: nach jedem yield darf ein Bild gezeigt werden. So wird die Welt hinter einem Tor fertig, während man noch davor steht (vorbauen in view.js)
export function* bauArena(world, id, lights) {
  if (GROSS.includes(id)) return yield* bauBossArena(world, id, lights); // offene Welt und Boss-Kampf
  const scene = new THREE.Group(); scene.visible = false; world.add(scene); seed = 21; const city = id === 'platz', wild = NATUR[id], { sun, rim } = lights;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: canvasTexture(1024, 512, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); (SKY[id] || [[0, '#151823'], [1, '#2a2f3f']]).forEach(q => g.addColorStop(...q)); c.fillStyle = g; c.fillRect(0, 0, W, H); if (wild) { wild.sky(c, W, H); return; }
    if (id === 'platz' || id === 'dach') { c.fillStyle = '#fff3dc'; for (let i = 0; i < (id === 'dach' ? 260 : 90); i++) c.fillRect(rnd() * W, rnd() * H * (id === 'dach' ? .6 : .42), 2, 2); }
    if (id === 'dach') { c.fillStyle = '#fff6d8'; c.beginPath(); c.ellipse(700, 190, 20, 26, 0, 0, 7); c.fill(); c.fillStyle = '#e8dcb8'; c.beginPath(); c.ellipse(694, 184, 5, 6, 0, 0, 7); c.fill(); }
    if (id !== 'ubahn') { c.fillStyle = id === 'spree' ? 'rgba(255,255,255,.75)' : id === 'dach' ? 'rgba(110,100,170,.35)' : 'rgba(255,190,150,.4)'; for (let i = 0; i < 16; i++) { const x = rnd() * W, y = H * (.45 + rnd() * .2); for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + j * 24, y - (j % 2) * 5, 40, 6, 0, 0, 7); c.fill(); } } }
  }) })); sky.renderOrder = -2; scene.add(sky);

  yield;
  // Böden: Straße, Gehweg um den Platz, Gehweg vor den Häusern, blauer Kunststoffboden mit Linien
  const cobble = canvasTexture(256, 256, (c) => { c.fillStyle = '#2b2440'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const v = rnd() * 26; c.fillStyle = `rgb(${82 + v},${72 + v},${102 + v})`; c.beginPath(); c.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 8); c.fill(); } }, { repeat: [22, 20] });
  const paving = canvasTexture(256, 256, (c) => { c.fillStyle = '#4d4562'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 2; y++) for (let x = -1; x < 2; x++) { const v = rnd() * 14; c.fillStyle = `rgb(${142 + v},${122 + v},${138 + v})`; c.fillRect(x * 128 + y * 64 + 3, y * 128 + 3, 122, 122); } }, { repeat: [1, 1] });
  yield;
  const court = canvasTexture(2048, 1536, c => { const W = 1024, H = 768; c.scale(2, 2); paintCourt(c, W, H); grime(c, W, H, id); finish(id, c, W, H, v => (v / CAGE.x + 1) * W / 2, v => (v / CAGE.z + 1) * H / 2); }); court.anisotropy = 8;
  function paintCourt(c, W, H) {
    const X = v => (v / CAGE.x + 1) * W / 2, Z = v => (v / CAGE.z + 1) * H / 2, line = f => { c.beginPath(); f(); c.stroke(); };
    if (wild) { wild.ground(c, W, H, X, Z); return; } if (!city) { ground(id, c, W, H, X, Z); return; }
    c.fillStyle = '#2474d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#1c60bd'; c.fillRect(X(-3.4), Z(-6.7), X(3.4) - X(-3.4), Z(6.7) - Z(-6.7));
    for (let i = 0; i < 5200; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(5,15,70,.12)'; c.fillRect(rnd() * W, rnd() * H, 1.2, 1.2); }
    for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(8,20,80,.10)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 60, 8 + rnd() * 22, rnd() * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#f7f2e6'; c.lineWidth = 7; c.strokeRect(X(-9.5), Z(-6.9), X(9.5) - X(-9.5), Z(6.9) - Z(-6.9)); line(() => { c.moveTo(W / 2, Z(-6.9)); c.lineTo(W / 2, Z(6.9)); }); line(() => c.ellipse(W / 2, H / 2, X(1.7) - W / 2, Z(1.7) - H / 2, 0, 0, 7));
    for (const q of [-1, 1]) line(() => { c.moveTo(X(q * 9.5), Z(-2.6)); c.lineTo(X(q * 7), Z(-2.6)); c.lineTo(X(q * 7), Z(2.6)); c.lineTo(X(q * 9.5), Z(2.6)); });
    c.strokeStyle = '#ffd21f'; c.lineWidth = 5; for (const q of [-1, 1]) line(() => c.ellipse(X(q * 9.5), H / 2, X(4.4) - W / 2, Z(4.4) - H / 2, 0, q > 0 ? Math.PI / 2 : -Math.PI / 2, q > 0 ? Math.PI * 1.5 : Math.PI / 2));
    c.save(); c.translate(W / 2, H / 2); c.scale(1, .97); c.globalAlpha = .9; c.fillStyle = '#f7f2e6'; c.font = `italic 900 92px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('21', 0, 6); c.restore();
  }
  yield;
  let shine, built; const floor = (map, x, z, y, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x * 2, z * 2), new THREE.MeshStandardMaterial({ map, roughness: .82, envMapIntensity: .5 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = FLOOR; scene.add(m); return m; }; // Böden zuerst, damit Krater sie überschreiben können
  if (city) floor(cobble, STREET.x + 1, STREET.z + 1, -.13);
  const ring = paving.clone(); ring.repeat.set(12.4, 9.8); if (city) floor(ring, CAGE.x + 1.9, CAGE.z + 1.9, -.02);
  yield;
  { const f = floor(court, CAGE.x, CAGE.z, 0), t = surface(id, CAGE.x, CAGE.z, wild?.bump), e = wild?.lit ? canvasTexture(1024, 768, (c, W, H) => wild.lit(c, W, H, v => (v / CAGE.x + 1) * W / 2, v => (v / CAGE.z + 1) * H / 2)) : canvasTexture(2, 2, c => c.fillRect(0, 0, 2, 2)); f.receiveShadow = true; shine = f.material; Object.assign(shine, { emissiveMap: e, emissive: new THREE.Color(wild?.lit ? '#ffffff' : '#000000') }); // jeder Boden hat eine Leuchtkarte, damit alle dasselbe Grafikprogramm nutzen
    Object.assign(f.material, { roughnessMap: t, roughness: 1, bumpMap: t, bumpScale: 1.6, envMapIntensity: ORTE[id]?.shine ?? 1 }); }

  yield;
  const facades = !city && id !== 'spree' ? [] : BUILDINGS.map(b => new THREE.MeshBasicMaterial({ map: facade(b) }));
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
    const fence = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 3.7, Math.round(half * 4), 8), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .75, depthWrite: false, fog: false })); fence.position.set(0, 1.85, 0); near.add(fence);
    for (let k = 0; k <= 6; k++) addN(cyl(.045, .045, 3.8, 8), steel, [-half + k * half / 3, 1.9, 0]);
    for (const y of [.35, 1.95, 3.76]) addN(cyl(.03, .03, half * 2, 8), steel, [0, y, 0], [0, 0, 90]);
    addN(box(half * 2, .3, .05), '#16356f', [0, .16, -.02]);
    props(addN, near, g);
    for (const [list, to] of [[P, g], [N, near]]) if (list.length) { const m = merge(list); const o = new THREE.Mesh(m, toon()); o.receiveShadow = false; to.add(o); }
    sides.push({ near, nx: Math.sin(rot), nz: Math.cos(rot), dist, fence, shake: 0 });
  }
  const lamp = (add, near, x, z) => {
    add(cyl(.05, .07, 4.3, 10), dark, [x, 2.15, z]); add(cyl(.13, .17, .4, 10), dark, [x, .2, z]); add(cyl(.24, .13, .42, 6), '#ffe6a0', [x, 4.5, z]); add(cyl(.05, .3, .2, 6), dark, [x, 4.82, z]); glows.push(glow(near, x, 4.5, z + .1, 3.2));
  };
  const bike = (add, x, z) => {
    const rod = (x1, y1, x2, y2, c, r = .02) => { const dx = x2 - x1, dy = y2 - y1; add(cyl(r, r, Math.hypot(dx, dy), 8), c, [(x1 + x2) / 2, (y1 + y2) / 2, z], [0, 0, -Math.atan2(dx, dy) * 180 / Math.PI]); }, R = '#e8567a';
    for (const wx of [x, x + 1.05]) { add(torus(.33, .025, 22), '#1b1726', [wx, .34, z]); for (let k = 0; k < 4; k++) add(box(.008, .64, .008), '#b9b2c4', [wx, .34, z], [0, 0, k * 45]); }
    rod(x, .34, x + .3, .8, R); rod(x + .3, .8, x + .88, .8, R); rod(x + .42, .34, x + .88, .8, R); rod(x + .42, .34, x + .27, .9, R); rod(x, .34, x + .42, .34, R); rod(x + .86, .98, x + 1.05, .34, '#d0c8d8'); rod(x + .8, 1, x + 1, 1.03, '#1b1726'); add(blob(.26, .06, .12, .7, 8), '#1b1726', [x + .25, .93, z]);
  };
  const bench = (add, x, z) => { for (const y of [.45, .72, .9]) add(box(1.7, .07, y < .5 ? .42 : .06), '#b0713a', [x, y, y < .5 ? z : z - .22]); for (const q of [-.7, .7]) add(box(.07, .92, .4), dark, [x + q, .45, z - .02]); };
  const banner = (text, w, bg, fg, x, y, g) => { const b = sign(text, w, .72, bg, fg); b.position.set(x, y, .03); g.add(b); };
  const goal = add => {
    for (const x of [-1.5, 1.5]) { add(cyl(.05, .05, 2, 10), '#f2eee6', [x, 1, .62]); add(cyl(.03, .03, 1.95, 8), '#c9d2e6', [x, 1, .08]); add(cyl(.03, .03, .56, 8), '#c9d2e6', [x, 1.98, .35], [90, 0, 0]); }
    add(cyl(.05, .05, 3.1, 10), '#f2eee6', [0, 2, .62], [0, 0, 90]); for (let k = 0; k < 13; k++) add(box(.018, 1.95, .018), '#c9d2e6', [-1.5 + k * .25, 1, .1]); for (let k = 1; k < 7; k++) add(box(3, .018, .018), '#c9d2e6', [0, k * .3, .1]);
  };
  const hoop = add => { add(cyl(.06, .07, 3.4, 10), dark, [0, 1.7, -.25]); add(box(1.5, .95, .06), '#fff3dc', [0, 3.15, .55]); add(box(.55, .4, .02), '#e5383b', [0, 3.0, .59]); add(box(.4, .28, .025), '#fff3dc', [0, 3.0, .592]); add(box(.08, .08, .8), dark, [0, 3.2, .15]); add(torus(.23, .02, 18), '#ff7a2f', [0, 2.75, .85], [90, 0, 0]); };

  const anim = [], people = [], crowd = new Crowd();
  // Zuschauer in zwei Reihen, mit Lücken
  const fans = (g, half, z, n, skip = () => false) => { const L = []; for (const row of [0, 1]) for (let i = 0; i < n; i++) { const x = -half + (i + .5 + row * .5) * half * 2 / n + (rnd() - .5) * .3; if (x < half && !skip(x) && rnd() < .9) L.push([x, z - row * .75 - rnd() * .15]); } crowd.row(g, L, rnd); };
  yield;
  if (city) {
  side({ rot: 0, half: CAGE.x, dist: CAGE.z, deep: STREET.z - CAGE.z, houses: [2, 0, 1, 2, 3, 4, 5], props(add, near) { car(add, 5.2, -4, '#3f9c8f'); car(add, -4.6, -4, '#e0a02f'); lamp(add, near, -4.4, -1.1); lamp(add, near, 4.4, -1.1); bike(add, .6, -.7); banner('BOLZPLATZ MOABIT', 4.2, '#fff3dc', '#16356f', -2.6, 2.85, near); } });
  side({ rot: Math.PI, half: CAGE.x, dist: CAGE.z, deep: STREET.z - CAGE.z, houses: [4, 3, 5, 4, 1, 0, 2], props(add, near) { car(add, 1.5, -4, '#a13f5b'); car(add, -7, -4, '#5b6fd6'); lamp(add, near, -4.4, -1.1); lamp(add, near, 4.4, -1.1); bench(add, -1.4, -.9); bench(add, 1.2, -.9); banner('KIEZ GEGEN KIEZ', 3.8, '#ffd21f', '#17121f', 3, 2.85, near); } });
  side({ rot: Math.PI / 2, half: CAGE.z, dist: CAGE.x, deep: STREET.x - CAGE.x, houses: [1, 5, 3, 0, 4, 2], props(add, near) { goal(add); hoop(add); tree(add, -4, -3); tree(add, 3.6, -3.4, 1.1); bins(add, -.8, -3.4); } });
  side({ rot: -Math.PI / 2, half: CAGE.z, dist: CAGE.x, deep: STREET.x - CAGE.x, houses: [2, 0, 1, 3, 5, 4], props(add, near) { goal(add); hoop(add); tree(add, 4.2, -3); tree(add, -3.4, -3.4, 1.1); add(cyl(.62, .62, 2.7, 20), '#e8d8c0', [0, 1.35, -4]); add(cyl(.72, .72, .16, 20), '#2f5d50', [0, 2.75, -4]); add(blob(1.2, .6, 1.2, .9, 12), '#2f5d50', [0, 2.85, -4]); add(box(.6, .85, .04), '#e5383b', [0, 1.75, -3.38]); add(blob(.32, .32, .05, 1, 10), '#ffd21f', [0, 1.7, -3.36]); } });

  sides.forEach((q, i) => fans(q.near, i < 2 ? CAGE.x - .5 : CAGE.z - .5, -1.3, i < 2 ? 12 : 8, x => i > 1 && Math.abs(x) < 1.7));
  } else { const r = (wild?.set || SETS[id])({ scene, crowd, shine, lights, wing, put, label, sun, sides, glow, glows, anim, facades, CAGE, fans, people }); built = r?.next ? yield* r : r; }

  yield;
  // Ein Fußball zum Wegkicken (nur Deko, ohne Einfluss auf den Kampf)
  const ballGeo = merge([[blob(.24, .24, .24, 1, 16), '#fdf8ee'], ...[[0, 1, 0], [0, -1, 0], [.9, .4, 0], [-.9, .4, 0], [.3, .4, .87], [.3, -.4, -.87], [-.5, -.4, .75], [-.4, .4, -.8], [.8, -.4, .45]].map(([x, y, z]) => { const l = Math.hypot(x, y, z) / .113; return [blob(.07, .07, .07, 1, 8), '#1b1726', [x / l, y / l, z / l]]; })]);
  const ball = new THREE.Group(); ball.add(new THREE.Mesh(ballGeo, toon())); ball.children[0].castShadow = true; ball.position.set(-3.2, .12, -2.4); ball.visible = city; scene.add(ball);
  const bv = new THREE.Vector3(), axis = new THREE.Vector3();

  // Zerstörbares am Rand: geht kaputt, wenn jemand dagegen fliegt oder in der Nähe etwas einschlägt
  const tin = id === 'ubahn' || id === 'gym', wreck = wild ? fuse(wild.wreck()) : merge(tin ? [[cyl(.2, .24, .7, 12), '#c4921a', [0, .13, 0], [90, 0, 30], [1, 1, .55]], [cyl(.25, .25, .05, 14), '#2b2f3a', [.42, .03, .2], [8, 0, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [box(.12, .02, .09), i % 2 ? '#e8e2d4' : '#6a7a5a', [Math.cos(i) * .4, .02, Math.sin(i * 1.7) * .4], [0, i * 50, 0]])] : Array.from({ length: 11 }, (_, i) => [box(.2 + (i % 4) * .09, .035, .11), ['#a8743c', '#7a4f26', '#b57f45'][i % 3], [Math.cos(i * 2.4) * (.08 + i * .035), .03 + (i % 3) * .035, Math.sin(i * 2.4) * (.08 + i * .035)], [(i % 3) * 9 - 9, i * 67, (i % 4) * 8 - 12]]));
  const props = [], P_ = (x, z, big) => { const L = [], w = big ? .62 : .5; if (wild) L.push(...wild.prop(big)); else if (id === 'dach' || id === 'platz' || id === 'spree') { const hue = ['#a8743c', '#b57f45', '#99683a', '#ad7a40']; L.push([box(w - .03, w - .03, w - .03), '#4a2f1a', [0, w / 2, 0]]); for (let k = 0; k < 4; k++) { const y = (k + .5) * w / 4, h = w / 4 - .014; L.push([box(w, h, w - .02), hue[(k + (big ? 1 : 0)) % 4], [0, y, 0]], [box(w - .02, h, w), hue[(k + 2) % 4], [0, y, 0]], [box(h, .012, w), hue[(k + 1) % 4], [(k - 1.5) * w / 4, w, 0]]); } for (const y of [.05, w - .05]) for (const q of [-1, 1]) { L.push([box(w + .03, .09, .05), '#7a4f26', [0, y, q * w / 2]], [box(.05, .09, w + .03), '#7a4f26', [q * w / 2, y, 0]]); } L.push([box(.07, w * 1.15, .04), '#7a4f26', [0, w / 2, w / 2 + .005], [0, 0, 45]], [box(.07, w * 1.15, .04), '#7a4f26', [0, w / 2, -w / 2 - .005], [0, 0, 45]]); } else L.push([cyl(.23, .2, .78, 16), '#d8a21c', [0, .39, 0]], [cyl(.25, .25, .06, 16), '#2b2f3a', [0, .8, 0]], [cyl(.236, .23, .12, 16), '#2b2f3a', [0, .52, 0]]);
    const m = new THREE.Mesh((wild ? fuse : merge)(L), toon()); m.castShadow = true; m.position.set(x, 0, z); m.rotation.y = rnd() * 1.2 - .6; scene.add(m); const wr = new THREE.Mesh(wreck, m.material); wr.position.set(x, 0, z); wr.rotation.y = rnd() * 6; wr.receiveShadow = true; wr.visible = false; scene.add(wr); props.push({ m, w: wr, x, z, ok: true, color: ORTE[id]?.dust || (id === 'ubahn' ? '#d8a21c' : '#a8743c') }); };
  for (const [x, z, k] of [[-9.55, -6.95, 1], [-8.95, -7.05, 0], [9.6, 6.9, 1], [9.0, 7.1, 0], [9.55, -6.9, 0], [-9.55, 6.95, 1], [-3.4, -7.1, 0], [3.7, 7.1, 0], [3.2, -7.1, 1], [-9.6, 2.9, 0], [9.6, -2.9, 0]]) P_(x, z, k);

  yield;
  const env = { x: 0, z: 0, cam: { x: 0, y: 2, z: 9 }, feet: [], mood: 0, boom: 0, rumble: 0, flash: 0, say: null }; // Austausch mit den Natur-Arenen: Stimmung und Einschläge hinein, Beben, Blitzlicht und Geräusche heraus
  const decor = dress(id, { scene, sides, anim, glow, glows, CAGE, wing, put, label });

  return {
    root: scene, props, crowd, env, eco(on) { decor.eco(on); built?.eco?.(on); },
    audience(on) { for (const g of people) g.visible = on; }, // im Warteraum ist das Gym leer, beim Kampf voll
    reset() { for (const p of props) { p.ok = true; p.m.visible = true; p.w.visible = false; } for (const q of sides) if (q.bent) { q.bent = false; const P = q.fence.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0); P.needsUpdate = true; } },
    // liefert alles, was im Umkreis kaputtgeht
    smash(x, z, r) { const out = props.filter(p => p.ok && Math.hypot(p.x - x, p.z - z) < r); for (const p of out) { p.ok = false; p.m.visible = false; p.w.visible = true; } return out; },
    // Zaun: wackelt und bleibt verbeult, je härter der Aufprall, desto tiefer
    rattle(x, z, power = 8) { for (const q of sides) if (-(q.nx * x + q.nz * z) > q.dist - 1.4) { q.shake = 1; if (!q.fence) continue; const u = x * q.nz - z * q.nx, P = q.fence.geometry.attributes.position, k = Math.min(.3, .05 + power * .014); for (let i = 0; i < P.count; i++) { const g = Math.exp(-((P.getX(i) - u) ** 2) / .7 - ((P.getY(i) + .85) ** 2) / .8); P.setZ(i, Math.max(-.5, P.getZ(i) - k * g)); } P.needsUpdate = true; q.bent = true; } },
    // yaw = Kamerarichtung: das Licht dreht mit, damit die Kämpfer immer gut ausgeleuchtet sind
    update(time, dt, cx, cz, yaw, cam, feet, staff = []) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      sun.target.position.set(cx, 0, cz); sun.position.set(cx - 3 * c + 6 * s, 8, cz + 3 * s + 6 * c);
      rim.target.position.set(cx, 0, cz); rim.position.set(cx + 4 * c - 5 * s, 3, cz - 4 * s - 5 * c);
      sky.position.set(cam.x, 0, cam.z); env.x = cx; env.z = cz; env.cam = cam; env.feet = staff.length ? [...feet, ...staff] : feet; env.rumble = Math.max(0, env.rumble - dt * .9); for (const f of anim) f(time, dt, env); env.boom = 0;
      if (env.calm) env.flash = 0; if (env.flash > 0) { env.flash = Math.max(0, env.flash - dt * 3.2); lights.flash(env.flash); sky.material.color.setScalar(1 + env.flash * 1.6); }
      glows.forEach((g, i) => { g.material.opacity = .85 + .06 * Math.sin(time * 9 + i * 4) * Math.sin(time * 2.3 + i); });
      for (const q of sides) {
        q.near.visible = -(q.nx * cam.x + q.nz * cam.z) < q.dist - .15; // Kamera steht draußen: Zaun und Autos dieser Seite ausblenden
        q.shake *= Math.exp(-dt * 6); if (q.fence) q.fence.position.z = Math.sin(time * 60) * .06 * q.shake;
      }
      if (city) for (const f of feet) { axis.set(ball.position.x - f.x, 0, ball.position.z - f.z); const d = axis.length(); if (d < .42 && f.y < .4 && d > .01) { axis.multiplyScalar(1 / d); const v = 1.2 + Math.min(9, f.speed * 90); if (bv.dot(axis) < v) { bv.copy(axis).multiplyScalar(v); bv.y = v * .28; } } }
      bv.y -= 11 * dt; ball.position.addScaledVector(bv, dt); const flat = Math.exp(-dt * .9); bv.x *= flat; bv.z *= flat;
      const low = .12 - GROUND.at(ball.position.x, ball.position.z); if (ball.position.y < low) { ball.position.y = low; bv.y = bv.y < -.6 ? -bv.y * .55 : 0; }
      for (const [p, lim] of [['x', CAGE.x - .75], ['z', CAGE.z - .15]]) if (Math.abs(ball.position[p]) > lim) { ball.position[p] = Math.sign(ball.position[p]) * lim; bv[p] *= -.6; }
      const v = Math.hypot(bv.x, bv.z); if (v > .02) ball.rotateOnWorldAxis(axis.set(bv.z / v, 0, -bv.x / v), v * dt / .12);
    },
  };
}

// ---- Böden der anderen Arenen ----
function ground(id, c, W, H, X, Z) {
  const speck = (n, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(rnd() * W, rnd() * H, 1.3, 1.3); } };
  if (id === 'gym') {
    c.fillStyle = '#5a3d28'; c.fillRect(0, 0, W, H); for (let y = 0; y < 30; y++) { let x = -rnd() * 160; while (x < W) { const w = 120 + rnd() * 120, v = rnd() * 22; c.fillStyle = `rgb(${128 + v},${88 + v},${56 + v})`; c.fillRect(x + 1, y * H / 30 + 1, w - 2, H / 30 - 2); x += w; } }
    c.fillStyle = '#7d2226'; c.fillRect(X(-4.6), Z(-3.4), X(4.6) - X(-4.6), Z(3.4) - Z(-3.4)); c.strokeStyle = '#e8dfcc'; c.lineWidth = 8; c.strokeRect(X(-4.4), Z(-3.2), X(4.4) - X(-4.4), Z(3.2) - Z(-3.2)); for (const x of [-1.5, 1.5]) { c.strokeStyle = 'rgba(20,6,6,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(x), Z(-3.4)); c.lineTo(X(x), Z(3.4)); c.stroke(); }
    c.fillStyle = '#e8dfcc'; c.font = `italic 900 84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('U9 GYM', W / 2, H / 2 + 6);
  } else if (id === 'ubahn') {
    c.fillStyle = '#6f6a62'; c.fillRect(0, 0, W, H); const n = 34; for (let x = 0; x < n; x++) for (let y = 0; y < n * .75; y++) { const v = rnd() * 16; c.fillStyle = `rgb(${188 + v},${180 + v},${166 + v})`; c.fillRect(x * W / n + 1.5, y * W / n + 1.5, W / n - 3, W / n - 3); }
    speck(5000, 'rgba(255,255,255,.13)', 'rgba(40,30,20,.13)'); for (const q of [-1, 1]) { c.fillStyle = '#f4f1e6'; c.fillRect(0, Z(q * 6.95) - 14, W, 28); c.fillStyle = '#c9c2b0'; for (let x = 0; x < W; x += 12) c.fillRect(x, Z(q * 6.95) - 11, 6, 22); }
    c.strokeStyle = '#0f6f8f'; c.lineWidth = 9; c.beginPath(); c.arc(W / 2, H / 2, 112, 0, 7); c.stroke(); c.fillStyle = '#0f6f8f'; c.font = `italic 900 96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('U9', W / 2, H / 2 + 6);
  } else if (id === 'dach') {
    c.fillStyle = '#4c4a5c'; c.fillRect(0, 0, W, H); for (let y = 0; y < 8; y++) { const v = rnd() * 10; c.fillStyle = `rgb(${72 + v},${70 + v},${88 + v})`; c.fillRect(0, y * H / 8 + 2, W, H / 8 - 4); c.fillStyle = 'rgba(20,16,34,.5)'; c.fillRect(0, y * H / 8, W, 4); } speck(9000, 'rgba(200,200,230,.10)', 'rgba(10,8,24,.22)');
    for (let i = 0; i < 12; i++) { c.fillStyle = 'rgba(120,140,200,.10)'; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 30 + rnd() * 80, 12 + rnd() * 30, rnd() * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#ffd21f'; c.lineWidth = 12; c.beginPath(); c.arc(W / 2, H / 2, 150, 0, 7); c.stroke(); c.fillStyle = '#f4efe2'; c.font = `italic 900 170px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', W / 2, H / 2 + 10);
  } else {
    c.fillStyle = '#8a6a46'; c.fillRect(0, 0, W, H); const n = 26; for (let y = 0; y < n; y++) { let x = -rnd() * 200; while (x < W) { const w = 170 + rnd() * 130, v = rnd() * 26; c.fillStyle = `rgb(${164 + v},${122 + v},${78 + v * .8})`; c.fillRect(x + 1.5, y * H / n + 1.5, w - 3, H / n - 3); c.fillStyle = 'rgba(70,40,15,.6)'; c.fillRect(x + 7, y * H / n + H / n / 2 - 2, 4, 4); c.fillRect(x + w - 11, y * H / n + H / n / 2 - 2, 4, 4); c.strokeStyle = 'rgba(90,55,25,.25)'; c.lineWidth = 1.4; for (let k = 0; k < 2; k++) { const yy = y * H / n + 6 + rnd() * (H / n - 12); c.beginPath(); c.moveTo(x + 14, yy); c.bezierCurveTo(x + w * .3, yy + 4, x + w * .6, yy - 4, x + w - 14, yy); c.stroke(); } x += w; } }
    c.strokeStyle = 'rgba(255,248,230,.85)'; c.lineWidth = 8; c.beginPath(); c.arc(W / 2, H / 2, 120, 0, 7); c.stroke();
  }
}

// ---- Kulissen der anderen Arenen. Teile einer Seite verschwinden, sobald die Kamera dahinter steht. ----
const put = (g, list, opts) => { if (!list.length) return null; const m = new THREE.Mesh(merge(list), toon(opts)); g.add(m); return m; };
function wing(o, rot, dist) { const g = new THREE.Group(), near = new THREE.Group(); g.rotation.y = rot; g.position.set(Math.sin(rot) * -dist, 0, Math.cos(rot) * -dist); g.add(near); o.scene.add(g); o.sides.push({ near, nx: Math.sin(rot), nz: Math.cos(rot), dist, fence: null, shake: 0 }); return { g, near }; }
const label = (g, text, w, h, bg, fg, x, y, z) => { const b = sign(text, w, h, bg, fg); b.position.set(x, y, z); g.add(b); return b; };
const SETS = {
  ubahn(o) {
    const { CAGE } = o, tile = canvasTexture(512, 512, (c, W, H) => { c.fillStyle = '#0c4f63'; c.fillRect(0, 0, W, H); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = rnd() * 22; c.fillStyle = y === 5 || y === 6 ? `rgb(${236},${214 + v * .3},${120 + v})` : `rgb(${22 + v},${116 + v},${140 + v})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } });
    // Bahnsteig, Gleise, Wände mit Kacheln, Decke
    const edge = CAGE.z + 2.1, rail = edge + 1.75, all = []; all.push([box(60, .5, edge * 2), '#a59c8a', [0, -.26, 0]], [box(60, .1, 40), '#2b2a2e', [0, -1.15, 0]], [box(60, .4, 40), '#d9d4c6', [0, 6.6, 0]]);
    for (const q of [-1, 1]) { all.push([box(60, .06, .34), '#f4f1e6', [0, .0, q * (edge - .2)]]); for (const k of [-.72, .72]) all.push([box(60, .13, .09), '#9aa0aa', [0, -1.02, q * (rail + k)]]); for (let x = -26; x <= 26; x += 1.3) all.push([box(.26, .1, 2.3), '#4a3a2c', [x, -1.09, q * rail]]); for (let x = -21; x <= 21; x += 7) all.push([box(.24, .3, 38), '#b8b2a2', [x, 6.32, 0]]); }
    put(o.scene, all).renderOrder = FLOOR; const wallZ = 15.6;
    for (const q of [-1, 1]) {
      const t = tile.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(15, 2); const w = new THREE.Mesh(new THREE.PlaneGeometry(60, 7.8), new THREE.MeshStandardMaterial({ map: t, roughness: .35, envMapIntensity: .8 })); w.position.set(0, 2.6, q * -wallZ); w.rotation.y = q > 0 ? 0 : Math.PI; o.scene.add(w);
      const { g, near } = wing(o, q > 0 ? 0 : Math.PI, CAGE.z), back = -(wallZ - CAGE.z) + .06; for (const x of [-14, -4.7, 4.7, 14]) label(g, 'BIRKENSTRASSE', 5.2, .95, '#0b3f8f', '#ffffff', x, 2.5, back); label(g, 'U9 ZUM FINALE', 4.2, .8, '#ff7a2f', '#fff3dc', 9.4, 3.8, back); label(g, 'MOABIT IST MEHR', 4.4, .8, '#ffd21f', '#17121f', 0, 3.8, back); label(g, 'SPÄTI IM ZWISCHENGESCHOSS', 4.6, .8, '#e5383b', '#fff3dc', -9.4, 3.8, back);
      const N = []; for (const x of [-9.8, -3.3, 3.3, 9.8]) N.push([cyl(.26, .26, 6.6, 20), '#d8672a', [x, 3.2, -.75]], [cyl(.4, .28, .5, 20), '#e8d9a8', [x, 6.1, -.75]], [cyl(.3, .3, .24, 20), '#e8d9a8', [x, .12, -.75]]); for (const x of [-6.5, 6.5]) { N.push([box(2.6, .62, .1), '#0b3f8f', [x, 3.9, -.75]], [box(.05, 2.2, .05), '#9aa0aa', [x - 1.1, 5.2, -.75]], [box(.05, 2.2, .05), '#9aa0aa', [x + 1.1, 5.2, -.75]]); label(near, 'BIRKENSTRASSE', 2.5, .5, '#0b3f8f', '#ffffff', x, 3.9, -.68); } put(near, N);
      o.fans(near, CAGE.x + 1.5, -.75, 11, x => [-9.8, -3.3, 3.3, 9.8].some(p => Math.abs(x - p) < .5));
      const L = []; for (const x of [-15, -5, 5, 15]) { L.push([box(4.4, .1, .3), '#ffffff', [x, 6.1, .9]]); } const lm = new THREE.Mesh(merge(L), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); g.add(lm); for (const x of [-5, 5]) o.glows.push(o.glow(g, x, 6, .9, 5, .5));
    }
    // Zug, der regelmäßig durchfährt
    const T = []; for (let k = 0; k < 3; k++) { const x = k * 12.4; T.push([box(12, 2.7, 2.2), '#f2c21a', [x, 1.05, 0]], [box(12.02, .3, 2.24), '#2b2f3a', [x, -.2, 0]], [box(12.02, .16, 2.24), '#ffffff', [x, .55, 0]]); for (let w = 0; w < 5; w++) for (const q of [-1, 1]) T.push([box(1.35, 1, .04), '#bfe6ff', [x - 4.7 + w * 2.35, 1.45, q * 1.12]], [box(.7, 1.9, .05), '#d9a90f', [x - 3.5 + w * 2.35, .85, q * 1.115]]); }
    const train = put(o.scene, T, { emissive: '#3a2f10' }); train.position.set(80, 0, -rail); let at = 6, dir = -1;
    o.anim.push((t, dt) => { at -= dt; if (at < 0) { train.position.x += dir * dt * 26; if (Math.abs(train.position.x) > 90) { dir *= -1; train.position.z = -Math.sign(train.position.z) * rail; train.position.x = -dir * 88; at = 9 + rnd() * 6; } } });
    for (const q of [-1, 1]) { const { near, g } = wing(o, q > 0 ? Math.PI / 2 : -Math.PI / 2, CAGE.x + 6.5); const N = []; for (let k = 0; k < 9; k++) N.push([box(6, .22, .5), '#b5ad9b', [0, .11 + k * .22, -.25 - k * .5]]); for (const x of [-3.1, 3.1]) N.push([cyl(.05, .05, 6, 8), '#c9ced8', [x, 1.9, -2.3], [66, 0, 0]], [box(.24, 7, .24), '#0f6f8f', [x, 3, .2]]); put(near, N); label(near, 'AUSGANG', 3, .7, '#2b2f3a', '#ffffff', 0, 4.4, .1); const e = new THREE.Group(); e.position.z = 5.4; near.add(e); o.fans(e, CAGE.z - .6, -.4, 8); void g; }
  },
  // Box-Gym: Arena und zugleich Warteraum für Online-Kämpfe. Backstein, Ringseile, Säcke, Spinde.
  gym(o) {
    const { CAGE } = o, brick = canvasTexture(512, 512, (c, W, H) => { c.fillStyle = '#2a1c18'; c.fillRect(0, 0, W, H); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = rnd() * 34; c.fillStyle = `rgb(${92 + v},${48 + v * .6},${38 + v * .5})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(10,6,6,${rnd() * .25})`; c.fillRect(rnd() * W, rnd() * H, 20 + rnd() * 90, 6 + rnd() * 60); } });
    put(o.scene, [[box(26, .3, 21), '#1d1a1c', [0, 6.7, 0]], [box(26, .4, 21), '#241a16', [0, -.22, 0]], ...[-8, -3, 3, 8].map(x => [box(.3, .4, 21), '#3a3036', [x, 6.4, 0]])]).renderOrder = FLOOR;
    const bag = (N, x, z) => N.push([cyl(.02, .02, 3.6, 6), '#8f97a8', [x, 4.6, z]], [cyl(.24, .24, 1.25, 16), '#4a1c1e', [x, 2.2, z]], [cyl(.245, .245, .1, 16), '#17121f', [x, 2.7, z]], [cyl(.245, .245, .1, 16), '#17121f', [x, 1.75, z]]);
    for (const [rot, half, dist] of [[0, 12.5, CAGE.z], [Math.PI, 12.5, CAGE.z], [Math.PI / 2, 10.2, CAGE.x], [-Math.PI / 2, 10.2, CAGE.x]]) {
      const { g, near } = wing(o, rot, dist), t = brick.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(half / 2, 1.7); const w = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 7), new THREE.MeshStandardMaterial({ map: t, roughness: .95 })); w.position.set(0, 3.3, -2.3); g.add(w); const N = [], L = [];
      for (const y of [.55, 1.0, 1.45]) N.push([cyl(.03, .03, half * 1.7, 8), y === 1 ? '#e8e2d4' : '#b0242c', [0, y, 0], [0, 0, 90]]); for (const x of [-half * .84, half * .84]) N.push([box(.24, 1.7, .24), '#2b2b34', [x, .85, 0]]);
      if (dist === CAGE.z) { for (const x of [-7.5, -5.8, 6, 7.7]) bag(N, x, -1.3); for (let k = 0; k < 7; k++) N.push([box(.72, 2.1, .5), k % 3 ? '#3b5568' : '#5a3a3a', [-2.4 + k * .76, 1.05, -1.95]], [box(.05, .16, .04), '#c9ced8', [-2.15 + k * .76, 1.1, -1.68]]); N.push([box(3.4, .08, .5), '#7a5030', [0, .5, -1.2]], [box(.08, .5, .4), '#2b2b34', [-1.5, .25, -1.2]], [box(.08, .5, .4), '#2b2b34', [1.5, .25, -1.2]]); label(g, rot ? 'NUR GEMEINSAM STARK' : 'U9 BOXCLUB MOABIT', 5.6, .95, rot ? '#ffd21f' : '#7d1a1e', rot ? '#17121f' : '#fff3dc', 0, 3.7, -2.2); label(g, 'KEINE AUSREDEN', 3, .62, '#17121f', '#ffd21f', -6.6, 3.9, -2.2); label(g, 'RESPEKT', 2.4, .62, '#e8e2d4', '#17121f', 6.8, 3.9, -2.2); }
      else { for (const z of [-3, 3]) { N.push([cyl(.05, .05, 2.2, 8), '#c9ced8', [z, .9, -1.4], [0, 0, 90]]); for (const q of [-.95, -.8, .8, .95]) N.push([cyl(.36, .36, .1, 18), '#22252e', [z + q, .9, -1.4], [0, 0, 90]]); N.push([box(1.5, .14, .45), '#b0242c', [z, .5, -1.4]], [box(.1, .5, .3), '#2b2b34', [z - .6, .25, -1.4]], [box(.1, .5, .3), '#2b2b34', [z + .6, .25, -1.4]]); } label(g, 'TRAIN HART, KÄMPF FAIR', 5, .8, '#17121f', '#ff9a4a', 0, 3.6, -2.2); }
      for (const x of [-6, 0, 6]) if (Math.abs(x) < half - 2) { L.push([box(1.5, .08, .26), '#ffffff', [x, 6.2, 1.5]]); o.glows.push(o.glow(g, x, 6.05, 1.5, 3.4, .5)); } g.add(new THREE.Mesh(merge(L), new THREE.MeshBasicMaterial({ color: '#fff0cf' }))); put(near, N);
      const e = new THREE.Group(); near.add(e); o.people.push(e); if (dist === CAGE.z) o.fans(e, 9.4, -.6, 12, x => Math.abs(x) < 1.9 || [-7.5, -5.8, 6, 7.7].some(p => Math.abs(x - p) < .45)); else o.fans(e, 6.8, -.6, 9, x => Math.abs(x) > 1.6 && Math.abs(x) < 4.4);
    }
  },
  dach(o) {
    const { CAGE } = o, win = canvasTexture(256, 512, (c, W, H) => { c.fillStyle = '#1a1c3a'; c.fillRect(0, 0, W, H); for (let y = 0; y < 22; y++) for (let x = 0; x < 9; x++) { c.fillStyle = rnd() < .42 ? pick(['#ffd98a', '#ffc46b', '#fff0c4', '#a8d6ff']) : '#262a52'; c.fillRect(8 + x * 28, 8 + y * 23, 15, 13); } });
    // Stadt ringsum in der Tiefe
    for (let k = 0; k < 46; k++) { const a = k / 46 * 6.283 + rnd() * .1, R = 27 + rnd() * 26, h = 12 + rnd() * 20, w = 5 + rnd() * 6, t = win.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(w / 4), Math.round(h / 9)); const m = new THREE.Mesh(box(w, h, w * .9), new THREE.MeshBasicMaterial({ map: t, color: '#9a94c8' })); m.position.set(Math.cos(a) * R, h / 2 - 15 + (R - 27) * .14, Math.sin(a) * R); m.rotation.y = -a; o.scene.add(m); }
    // Fernsehturm-artige Silhouette ist bewusst ein Fantasieturm
    put(o.scene, [[cyl(.5, 1.4, 34, 14), '#8e8ab8', [-34, 4, -38]], [blob(5.4, 3.4, 5.4, .8, 18), '#c9c4e8', [-34, 21, -38]], [cyl(.1, .3, 12, 8), '#e5383b', [-34, 28, -38]]]);
    put(o.scene, [[box(CAGE.x * 2 + 4.8, 14, CAGE.z * 2 + 4.8), '#5b4458', [0, -7.03, 0]]]).renderOrder = FLOOR;
    for (const [rot, half, dist] of [[0, CAGE.x, CAGE.z], [Math.PI, CAGE.x, CAGE.z], [Math.PI / 2, CAGE.z, CAGE.x], [-Math.PI / 2, CAGE.z, CAGE.x]]) {
      const { near } = wing(o, rot, dist); o.fans(near, half - .3, -.65, dist === CAGE.z ? 9 : 7, x => dist === CAGE.z ? Math.abs(x + 4.6) < 1.1 || Math.abs(x - 4.2) < 1.1 || Math.abs(x) < .4 : Math.abs(x) > 1.0 && Math.abs(x) < 3.9 + 0); const N = [[box(half * 2 + 4.8, .95, .3), '#7a4a4a', [0, .46, -2.25]], [box(half * 2 + 5, .1, .46), '#b89a94', [0, .98, -2.25]]];
      if (dist === CAGE.z) { for (const x of [-4.6, 4.2]) N.push([box(1.5, 2.1, .9), '#8c4f48', [x, 1.05, -1.6]], [box(1.66, .16, 1.06), '#b89a94', [x, 2.16, -1.6]], ...[-.45, 0, .45].map(k => [cyl(.13, .15, .5, 10), '#b5603c', [x + k, 2.45, -1.6]])); N.push([cyl(.03, .04, 3.6, 8), '#c9ced8', [0, 1.8, -.8]], ...[2.4, 2.8, 3.2, 3.5].map((y, i) => [cyl(.014, .014, 1.3 - i * .22, 6), '#c9ced8', [0, y, -.8], [0, 0, 90]])); }
      else { N.push([box(2.4, 1.3, 1), '#8f97a8', [-2.4, .65, -.8]], [cyl(.42, .42, .1, 20), '#3a4050', [-2.9, .7, -.28], [90, 0, 0]], [cyl(.42, .42, .1, 20), '#3a4050', [-1.9, .7, -.28], [90, 0, 0]], [cyl(.95, .95, 1.8, 20), '#a8743c', [2.6, 1.9, -.7]], [cyl(.05, 1.05, .6, 20), '#5a3a2c', [2.6, 3.1, -.7]]); for (const [x, z] of [[-.6, -.5], [.6, -.5], [-.6, .5], [.6, .5]]) N.push([box(.1, 1, .1), '#5a3a2c', [2.6 + x, .5, -.7 + z]]); }
      put(near, N); if (dist === CAGE.z) label(near, rot ? 'KIEZ ÜBER ALLEM' : 'MOABIT BEI NACHT', 4.6, .8, '#17121f', rot ? '#ff6fa8' : '#6fe0ff', 0, 1.7, -1.2);
      // Lichterkette
      const B = []; for (let k = 0; k <= 16; k++) { const u = k / 16; B.push([blob(.1, .13, .1, 1, 8), pick(['#ffd98a', '#ff9f6a', '#fff0c4']), [-half + u * half * 2, 3.1 - Math.sin(u * Math.PI * 2) ** 2 * .45, -1.2]]); } near.add(new THREE.Mesh(merge(B), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))); const Q = []; for (const x of [-half, 0, half]) Q.push([cyl(.03, .04, 3.2, 8), '#3a3f55', [x, 1.6, -1.2]]); put(near, Q); o.glows.push(o.glow(near, -half * .6, 3, -1.1, 2.6, .7), o.glow(near, half * .6, 3, -1.1, 2.6, .7));
    }
  },
  spree(o) {
    const { CAGE } = o, wt = canvasTexture(512, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2f7f9a'); g.addColorStop(1, '#246a88'); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let i = 0; i < 240; i++) { c.strokeStyle = i % 3 ? 'rgba(190,235,240,.35)' : 'rgba(10,50,80,.35)'; c.lineWidth = 2 + rnd() * 2; const x = rnd() * W, y = rnd() * H, w = 20 + rnd() * 50; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 7, x + w, y); c.stroke(); } }); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(14, 9);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(150, 90), new THREE.MeshStandardMaterial({ map: wt, roughness: .18, metalness: .25, envMapIntensity: 1.1 })); water.rotation.x = -Math.PI / 2; water.position.set(0, -.8, -30); o.scene.add(water); o.anim.push((t, dt) => { wt.offset.x += dt * .02; wt.offset.y = Math.sin(t * .4) * .01; });
    put(o.scene, [[box(CAGE.x * 2 + 4, .3, CAGE.z * 2 + .4), '#7a5a38', [0, -.16, 0]], ...[-8, -4, 0, 4, 8].map(x => [cyl(.2, .2, 1.6, 10), '#5a3f26', [x, -.8, -CAGE.z - .1]]), [box(90, .7, 24), '#7f9a55', [0, -.38, 12.4 + CAGE.z]], [box(90, .72, 3), '#d8c9a0', [0, -.37, CAGE.z + 2.8]]]).renderOrder = FLOOR;
    const tree = (N, x, z, k = 1) => { N.push([limb(.1, .17, 3.4), '#5a4030', [x, 3.3, z]]); for (let i = 0; i < 8; i++) N.push([blob(1.9 * k, 1.5 * k, 1.8 * k, .9, 9), pick(['#5f9a3f', '#74ad4a', '#4c8338']), [x + (rnd() - .5) * 2.2, 3.9 + rnd() * 1.7, z + (rnd() - .5) * 1.8]]); };
    // Wasserseite: Geländer, Ausflugsboot, Brücke, anderes Ufer
    { const { g, near } = wing(o, 0, CAGE.z), N = []; for (let x = -10.5; x <= 10.5; x += 1.5) N.push([cyl(.045, .045, 1.1, 8), '#2f4a58', [x, .55, 0]]); for (const y of [.45, .8, 1.1]) N.push([cyl(.03, .03, 21, 8), '#2f4a58', [0, y, 0], [0, 0, 90]]); for (const x of [-7.5, 0, 7.5]) { N.push([cyl(.05, .07, 3.6, 10), '#2f4a58', [x, 1.8, -.2]], [blob(.42, .42, .42, 1, 12), '#fff3c8', [x, 3.7, -.2]]); } put(near, N); label(near, 'BADEN VERBOTEN', 2.4, .6, '#fff3dc', '#e5383b', 3.7, .95, .05);
      const F = []; for (let k = 0; k < 13; k++) { const x = (k - 6) * 7; F.push([box(6.6, 7 + (k * 5 % 4), 6), pick(['#d9a88a', '#e8c79a', '#c98579', '#cdb3c4', '#e3d3b8']), [x, 2.6 + (k * 5 % 4) / 2, -42]], [box(6.8, .4, 6.2), '#8a4f3f', [x, 6.4 + (k * 5 % 4), -42]]); for (let w = 0; w < 12; w++) F.push([box(.8, 1.1, .1), '#5f7f98', [x - 2.2 + (w % 4) * 1.5, 1.4 + Math.floor(w / 4) * 2, -38.95]]); } F.push([box(100, 1.6, 8), '#8a8070', [0, -.6, -40]]); for (let k = 0; k < 9; k++) tree(F, (k - 4) * 9 + 3, -36.6, 1.1); put(g, F);
      const K = [[box(70, .8, 4.4), '#b06a4a', [0, 4.4, -26]], [box(70, .5, .4), '#8a4f3a', [0, 5, -23.9]]]; for (const x of [-24, -8, 8, 24]) K.push([box(2.6, 6.4, 4), '#b06a4a', [x, 1.2, -26]], [cyl(.9, 1.1, 5, 14), '#c47a56', [x, 6.4, -26]], [cyl(.02, 1.2, 1.6, 14), '#5f3a34', [x, 9.6, -26]]); put(g, K);
      const boat = put(g, [[blob(9, 1.5, 2.6, .5, 20), '#f7f2e6', [0, .1, 0]], [box(6.4, 1, 2), '#2a62c4', [-.4, 1.1, 0]], [box(6.8, .14, 2.4), '#ffffff', [-.4, 1.68, 0]], ...[-2.6, -1.3, 0, 1.3].map(x => [box(.9, .5, 2.04), '#bfe6ff', [x, 1.2, 0]]), [box(9.02, .16, 2.62), '#e5383b', [0, .3, 0]]]); boat.position.set(-30, -.5, -13); o.anim.push((t, dt) => { boat.position.x += dt * 1.5; if (boat.position.x > 44) boat.position.x = -44; boat.position.y = -.5 + Math.sin(t * 1.3) * .06; boat.rotation.z = Math.sin(t) * .012; }); }
    // Parkseite: Wiese, Bäume, Bänke, dahinter Häuser
    { const { g, near } = wing(o, Math.PI, CAGE.z), N = []; o.fans(near, CAGE.x - .3, -.75, 13); for (const x of [-10, -5.6, 5.2, 10.4]) tree(N, x, -4.4 - rnd() * 1.5); for (const x of [-2.6, 2.4]) { for (const y of [.45, .72, .9]) N.push([box(1.8, .07, y < .5 ? .42 : .06), '#b0713a', [x, y, y < .5 ? -2.2 : -2.42]]); for (const q of [-.75, .75]) N.push([box(.07, .92, .4), '#22303a', [x + q, .45, -2.22]]); } N.push([box(1.5, 1.6, 1.2), '#e5383b', [0, .8, -4.2]], [box(1.8, .1, 1.7), '#fff3dc', [0, 1.95, -3.9]], ...[-.8, .8].map(x => [cyl(.03, .03, .7, 6), '#fff3dc', [x, 1.6, -3.3]])); put(near, N); label(near, 'EIS & POMMES', 1.5, .4, '#fff3dc', '#e5383b', 0, 1.2, -3.58);
      [0, 1, 2, 3, 4, 5].forEach((h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 13.2), o.facades[h]); m.position.set((i - 2.5) * 7, 6.4, -12); g.add(m); }); }
    for (const q of [1, -1]) { const { near } = wing(o, q * Math.PI / 2, CAGE.x), N = []; o.fans(near, 2.6, -.9, 4); for (let x = -7.5; x <= 7.5; x += 1.25) N.push([cyl(.045, .045, 1.1, 8), '#2f4a58', [x, .55, 0]]); for (const y of [.45, .8, 1.1]) N.push([cyl(.03, .03, 15, 8), '#2f4a58', [0, y, 0], [0, 0, 90]]); const back = q > 0 ? -1 : 1; tree(N, 6.5 * back, -5); tree(N, 9 * back, -8); N.push([blob(2.6, .5, 1.2, .7, 14), '#e07a1f', [-3 * back, -.55, -4]], [box(1.6, .1, .3), '#7a5a38', [-3 * back, -.3, -4]]); put(near, N); }
  },
};

// Gebrauchsspuren über jedem Boden: Dreck, Schlieren, feine Risse, zum Rand hin dunkler
function grime(c, W, H, id) {
  c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = { platz: '#c4c0ca', ubahn: '#98948c', dach: '#c8c4d2', gym: '#c0b8b0', spree: '#aaa49c', ...feld('grime') }[id]; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 110, g = c.createRadialGradient(x, y, 0, x, y, r), a = .05 + rnd() * .15; g.addColorStop(0, `rgba(38,30,26,${a})`); g.addColorStop(.6, `rgba(48,38,32,${a * .5})`); g.addColorStop(1, 'rgba(60,50,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 34; i++) { c.strokeStyle = `rgba(20,16,18,${.05 + rnd() * .13})`; c.lineWidth = .8 + rnd() * 3; let x = rnd() * W, y = rnd() * H, a = rnd() * 6.3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (rnd() - .5) * .5; x += Math.cos(a) * 26; y += Math.sin(a) * 26; c.lineTo(x, y); } c.stroke(); }
  for (let i = 0; i < 12; i++) { c.strokeStyle = 'rgba(12,9,12,.6)'; c.lineWidth = .9; let x = rnd() * W, y = rnd() * H, a = rnd() * 6.3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 12; k++) { a += (rnd() - .5) * 1.3; x += Math.cos(a) * 13; y += Math.sin(a) * 13; c.lineTo(x, y); } c.stroke(); }
  for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(20,16,18,${rnd() * .24})`; c.fillRect(rnd() * W, rnd() * H, .5 + rnd() * 1.2, .5 + rnd()); }
  const g = c.createRadialGradient(W / 2, H / 2, H * .22, W / 2, H / 2, W * .62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, ORTE[id] ? '#8e8890' : '#6c6674'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
}
