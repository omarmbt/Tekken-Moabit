// Krater: je stärker der Angriff, desto größer und tiefer. Nur Optik, die Kampflogik kennt keinen Schaden am Boden.
// Echte Mulden im sonst flachen Boden: Böden zeichnen zuerst (renderOrder FLOOR), danach überschreibt die Mulde dort Farbe und Tiefe.
// Weil die Mulde nach innen gewölbt ist und nur ihre Vorderseite zeichnet, sieht man sie genau durch die Öffnung.
// Figuren, Ball und Schatten fragen GROUND.at(x, z), wie tief der Boden dort liegt.
import * as THREE from 'three';
import { merge, box, toon, canvasTexture } from './build.js';
import { feld } from './orte.js';

export const FLOOR = -1.5, GROUND = { at: () => 0 };
const MAX = 7, SEG = 22, RINGS = [1, .9, .74, .54, .3], R = Math.random, rr = (a, b) => a + R() * (b - a);
// Größe je Stärke: [Halbmesser, Tiefe]. 0 = Aufschlag nach hartem Treffer, 1 bis 3 = Stufe des Spezialangriffs, 4 = Teamangriff Stufe 3
const SIZE = [[.42, .06], [.8, .13], [1.25, .23], [1.95, .34], [2.35, .4]];
// Je Arena: Schichten von der Kante bis zur Mitte, Oberseite und Bruchkante der Schollen, Holz splittert statt zu brechen
const LOOK = {
  platz: { rings: ['#8f93a8', '#5d6072', '#6a5344', '#4a382e', '#2c2220'], top: '#2a62b4', side: '#74788c' },
  stadt: { rings: ['#6a6878', '#4a4858', '#5a463a', '#3e3028', '#241d1e'], top: '#4c4a5c', side: '#6c6a7a' },
  grube: { rings: ['#9a8a70', '#7a6448', '#5e4632', '#46332a', '#2a1f1c'], top: '#8b7a62', side: '#8f8d88' },
  schmiede: { rings: ['#5a5660', '#3c3640', '#7a2c14', '#c4501a', '#ff9a3a'], top: '#4c4854', side: '#6a6470' },
  depot: { rings: ['#6a6480', '#4a4460', '#4a3a3c', '#342a30', '#1c1822'], top: '#5a546c', side: '#7a7490' },
  ubahn: { rings: ['#c2b8a4', '#8f8778', '#6c665c', '#4a4540', '#2a2726'], top: '#b4ab9a', side: '#8a8274' },
  dach: { rings: ['#7d7a90', '#5a5668', '#6e4a42', '#4a3432', '#241d24'], top: '#54516a', side: '#7a6a70' },
  spree: { rings: ['#b98a56', '#7a5634', '#4c3420', '#22343c', '#12262e'], top: '#a87c4e', side: '#d0a468', wood: true },
  gym: { rings: ['#a87a4c', '#6e4a2c', '#4a3826', '#5a5450', '#2a2624'], top: '#94683f', side: '#c49a62', wood: true }, ...feld('crater'),
};

// Was nach dem Einschlag in der Mulde bleibt, je Element: [Tiefe 0..1, Drehung, Deckkraft am Anfang und später, Sekunden bis dahin]
const REST = { fire: [.62, 0, 1, .55, 24], water: [.34, 0, .86, .86, 1], earth: [1, 0, 1, 1, 1], air: [.5, 3.2, .9, .3, 7], bolt: [.6, 0, 1, .45, 12], ghost: [.42, .5, .95, .6, 20], dark: [.5, -1.1, 1, .85, 20] };
const swirl = (c, n, turns, w, cols) => { c.lineCap = 'round'; for (let i = 0; i < n; i++) { c.strokeStyle = cols[i % cols.length]; for (let k = 0; k < 40; k++) { const p = q => { const a = i / n * 6.283 + q * turns, r = 14 + q * 104; return [128 + Math.cos(a) * r, 128 + Math.sin(a) * r]; }; c.lineWidth = w * Math.sin((k + 1) / 41 * Math.PI) + 1; c.beginPath(); c.moveTo(...p(k / 40)); c.lineTo(...p((k + 1) / 40)); c.stroke(); } } };
const disc = (c, stops) => { const g = c.createRadialGradient(128, 128, 4, 128, 128, 127); stops.forEach(s => g.addColorStop(...s)); c.fillStyle = g; c.fillRect(0, 0, 256, 256); };
const PAINT = {
  fire: c => { disc(c, [[0, '#ffe27a'], [.3, '#ff9a2a'], [.65, '#e0400c'], [1, 'rgba(90,14,4,.9)']]); for (let i = 0; i < 120; i++) { const a = R() * 6.3, r = Math.sqrt(R()) * 124, s = rr(7, 20); c.fillStyle = `rgba(${28 + R() * 26},${12 + R() * 8},10,${rr(.7, .96)})`; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(128 + Math.cos(a) * r + Math.cos(k * 1.05 + a) * s * rr(.6, 1), 128 + Math.sin(a) * r + Math.sin(k * 1.05 + a) * s * rr(.6, 1)); c.fill(); } },
  air: c => { disc(c, [[0, 'rgba(240,255,252,.85)'], [.4, 'rgba(170,230,220,.35)'], [1, 'rgba(150,220,210,.1)']]); swirl(c, 9, 4.2, 9, ['rgba(255,255,255,.9)', 'rgba(127,216,200,.8)']); },
  bolt: c => { disc(c, [[0, 'rgba(255,250,200,1)'], [.3, 'rgba(255,214,40,.55)'], [1, 'rgba(90,70,20,.15)']]); for (const [w, col] of [[9, 'rgba(255,200,20,.55)'], [3.4, '#fffbe0']]) for (let i = 0; i < 11; i++) { let a = i / 11 * 6.283, x = 128, y = 128; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); for (let k = 1; k < 8; k++) { const q = a + Math.sin(i * 7 + k * 5) * .5; x += Math.cos(q) * 16; y += Math.sin(q) * 16; c.lineTo(x, y); } c.stroke(); } },
  ghost: c => { disc(c, [[0, 'rgba(230,255,240,.95)'], [.35, 'rgba(95,240,160,.75)'], [1, 'rgba(12,60,44,.65)']]); swirl(c, 5, 2.6, 22, ['rgba(200,255,225,.5)', 'rgba(20,90,66,.5)']); c.fillStyle = 'rgba(6,40,30,.8)'; for (const [x, y, r] of [[104, 112, 13], [152, 112, 13], [128, 152, 17]]) { c.beginPath(); c.ellipse(x, y, r * .75, r, 0, 0, 7); c.fill(); } },
  dark: c => { disc(c, [[0, '#000000'], [.42, '#07020f'], [.7, '#3a0f78'], [.88, '#8a3ff0'], [1, 'rgba(120,40,240,.35)']]); swirl(c, 7, 3.4, 8, ['rgba(190,120,255,.55)', 'rgba(10,0,24,.8)']); },
};
// Felsspitzen, die bei Erde aus der Mulde ragen
const spikes = () => merge(Array.from({ length: 15 }, (_, i) => { const a = i / 15 * 6.283 * 3, q = i < 3 ? .16 : i < 8 ? .42 : .72, h = rr(.5, 1) * (1.25 - q); return [new THREE.ConeGeometry(rr(.09, .17), h, 5).translate(0, h / 2, 0), ['#a8703c', '#7a4c2a', '#c08a50', '#5e3a22'][i % 4], [Math.cos(a) * q, -(1 - q * q) * .25 - .06, Math.sin(a) * q], [Math.sin(a) * q * 34, 0, -Math.cos(a) * q * 34]]; }));

function bowl(L) {
  const P = [], C = [], c = new THREE.Color(), edge = Array.from({ length: SEG }, () => rr(.88, 1.08)), wild = RINGS.map((q, k) => Array.from({ length: SEG }, () => k ? [q * rr(.86, 1.12), rr(-.12, .12)] : [1, 0])), pt = (k, i) => {
    i %= SEG; if (k === RINGS.length) return [0, -1, 0]; const [q, w] = wild[k][i], a = i / SEG * Math.PI * 2 + w, r = q * (1 + (edge[i] - 1) * q); return [Math.cos(a) * r, q === 1 ? 0 : -(1 - q * q), Math.sin(a) * r];
  };
  const tri = (a, b, d, k) => { c.set(L.rings[Math.max(0, Math.min(4, k + (R() < .3 ? (R() < .5 ? -1 : 1) : 0)))]).multiplyScalar(rr(.72, 1.18)); for (const p of [a, b, d]) { P.push(...p); C.push(c.r, c.g, c.b); } };
  for (let k = 0; k < RINGS.length; k++) for (let i = 0; i < SEG; i++) { const a = pt(k, i), b = pt(k, i + 1), d = pt(k + 1, i), e = pt(k + 1, i + 1); tri(a, d, b, k); if (k < RINGS.length - 1) tri(b, d, e, k); }
  // Brocken in der Mulde. Das Netz wird in der Höhe stark gestaucht, darum sind sie hier entsprechend höher.
  for (let i = 0; i < 16; i++) { const a = R() * 6.3, q = Math.sqrt(R()) * .72, s = rr(.03, .1) * (i < 3 ? 1.1 : .8), b = (L.wood ? box(s * 3, s * 5, s * .8) : box(s * 1.3, s * 6, s)).rotateY(R() * 6).rotateX(rr(-.2, .2)).translate(Math.cos(a) * q, -(1 - q * q) + s * 1.6, Math.sin(a) * q).toNonIndexed(), p = b.attributes.position; c.set(i % 3 ? L.side : L.top).multiplyScalar(rr(.6, .95)); for (let v = 0; v < p.count; v++) { P.push(p.getX(v), p.getY(v), p.getZ(v)); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
// Aufgeworfener Rand: gekippte Schollen oder gesplitterte Bretter, dazu loser Schutt
function rim(L) {
  const N = [], deg = 180 / Math.PI;
  if (L.wood) for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + rr(-.1, .1), x = Math.cos(a) * rr(.95, 1.06), z = Math.sin(a) * rr(.95, 1.06), side = Math.abs(Math.cos(a)), l = rr(.22, .5) * (.4 + side * .6), up = rr(12, 48) * (Math.cos(a) > 0 ? -1 : 1); N.push([box(l, .035, rr(.08, .15)), i % 3 ? L.top : L.side, [x, .05 + l * .18, z], [rr(-9, 9), rr(-14, 14), up]]); }
  else for (let i = 0; i < 26; i++) { const big = i % 5 < 2, a = i / 26 * Math.PI * 2 + rr(-.12, .12), d = big ? rr(.99, 1.08) : rr(.95, 1.22), w = big ? rr(.2, .34) : rr(.08, .2), t = big ? rr(.14, .25) : rr(.07, .16), h = rr(.04, .09), tilt = rr(6, 42), at = [Math.cos(a) * d, .045 + h * .3, Math.sin(a) * d], q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.15, .15), rr(-.3, .3), -tilt / deg)))), rot = [q.x * deg, q.y * deg, q.z * deg]; N.push([box(t, h, w), L.side, at, rot], [box(t * .98, .012, w * .98), L.top, [at[0], at[1] + h * .5 + .002, at[2]], rot]); }
  for (let i = 0; i < 18; i++) { const a = R() * 6.3, d = rr(1.05, 1.55), s = rr(.03, .09); N.push([L.wood ? box(s * 2, s * .5, s * .7) : box(s, s * .8, s * 1.2), i % 2 ? L.side : L.rings[1], [Math.cos(a) * d, s * .3, Math.sin(a) * d], [rr(0, 90), rr(0, 90), rr(0, 90)]]); }
  return merge(N);
}
// Risse und Staub rund um die Mulde, in der Mitte frei. Kante der Mulde bei 1 / 1.7 des halben Bildes.
const ringTex = () => canvasTexture(512, 512, (c, W) => {
  const m = W / 2, e = m / 1.7; let g = c.createRadialGradient(m, m, e * .9, m, m, e * 1.5); g.addColorStop(0, 'rgba(14,9,14,.78)'); g.addColorStop(.35, 'rgba(20,14,18,.36)'); g.addColorStop(1, 'rgba(30,22,24,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); c.lineCap = 'round';
  for (let i = 0; i < 17; i++) { let a = i / 17 * 6.283 + rr(-.15, .15), x = m + Math.cos(a) * e * .92, y = m + Math.sin(a) * e * .92; const n = 7, L = rr(.3, .72) * e; for (let k = 0; k < n; k++) { const X = x, Y = y; a += rr(-.4, .4); x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; for (const [col, o] of [['rgba(255,255,255,.22)', 2], ['rgba(14,9,16,.95)', 0]]) { c.strokeStyle = col; c.lineWidth = 8 * (1 - k / n) + 1; c.beginPath(); c.moveTo(X + o, Y + o); c.lineTo(x + o, y + o); c.stroke(); } } }
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(m, m, e * .9, 0, 7); c.fill();
});

export class Craters {
  constructor(scene, X, Z) {
    this.X = X; this.Z = Z; this.sets = {}; this.id = null; this.off = false; const map = ringTex(), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), stub = this.set('platz');
    const inner = toon({ roughness: .95 }), outer = toon({ roughness: .9 }); inner.depthFunc = THREE.AlwaysDepth;
    // Füllungen: eine Form und ein Material je Element, die Mulde tauscht sie nur aus
    const pool = new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2); pool.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pool.attributes.position.count * 3).fill(1), 3)); this.rest = { pool, spikes: spikes(), tex: Object.fromEntries(Object.entries(PAINT).map(([k, f]) => [k, canvasTexture(256, 256, f)])) };
    this.list = Array.from({ length: MAX }, (_, i) => {
      const hole = new THREE.Mesh(stub[0].hole, inner), edge = new THREE.Mesh(stub[0].edge, outer), glow = new THREE.Mesh(pool, new THREE.MeshBasicMaterial({ map: this.rest.tex.fire, transparent: true, depthWrite: false })), wet = new THREE.Mesh(pool, toon({ color: '#2f7fc0', roughness: .05, metalness: .2, envMapIntensity: 1.6, transparent: true, opacity: .84, depthWrite: false })), ring = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      hole.renderOrder = FLOOR + .5; hole.receiveShadow = edge.receiveShadow = true; ring.position.y = .01 + i * .0004; const rocks = new THREE.Mesh(this.rest.spikes, outer); rocks.receiveShadow = wet.receiveShadow = true; for (const m of [hole, edge, ring, glow, wet, rocks]) { m.visible = false; scene.add(m); } return { hole, edge, ring, glow, wet, rocks, el: null, el2: null, age: 0, puff: 0, x: 0, z: 0, r: 0, d: 0, r0: 0, d0: 0, r1: 0, d1: 0, t: 1, on: false, n: 0 };
    });
    this.n = 0; GROUND.at = (x, z) => this.at(x, z);
  }
  set(id) { return this.sets[id] ||= [0, 1].map(() => ({ hole: bowl(LOOK[id]), edge: rim(LOOK[id]) })); }
  use(id) { if (this.id === id) return; this.id = id; const S = this.set(id); this.list.forEach((c, i) => { c.hole.geometry = S[i % 2].hole; c.edge.geometry = S[i % 2].edge; }); this.clear(); }
  clear() { for (const c of this.list) this.drop(c); }
  drop(c) { c.on = false; c.el = c.el2 = null; for (const m of [c.hole, c.edge, c.ring, c.glow, c.wet, c.rocks]) m.visible = false; }
  // Wie tief liegt der Boden hier? 0 = eben
  at(x, z) { if (this.off) return 0; let h = 0; for (const c of this.list) if (c.on) { const q = ((x - c.x) ** 2 + (z - c.z) ** 2) / (c.r * c.r || 1); if (q < 1) h = Math.max(h, c.d * (1 - q)); } return h; }
  // Einschlag der Stärke k (siehe SIZE). Trifft er einen alten Krater, wächst dieser: Mulden dürfen sich nie überlappen.
  // el = Element des Angriffs, el2 = Element des Partners beim Teamangriff
  hit(x, z, k, el = null, el2 = null) {
    let [r, d] = SIZE[k]; const top = SIZE[Math.min(4, k + 1)], lim = (v, L, q) => Math.max(-L + q, Math.min(L - q, v)); let c = null;
    for (let again = true; again;) { again = false; for (const o of this.list) if (o.on && o !== c && Math.hypot(o.x - x, o.z - z) < (o.r1 + r) * 1.08) {
      const big = o.r1 >= r, w = o.r1 * o.r1 / (o.r1 * o.r1 + r * r); r = Math.max(o.r1, r, Math.min(top[0], Math.hypot(o.r1, r * .8))); d = Math.max(o.d1, d, Math.min(top[1], o.d1 + d * .5)); if (!c || big) { x = o.x * w + x * (1 - w); z = o.z * w + z * (1 - w); } if (c) this.drop(o); else c = o; again = true; break; } }
    if (!c) { c = this.list.find(o => !o.on) || this.list.reduce((a, b) => a.r1 * 9 + a.n < b.r1 * 9 + b.n ? a : b); c.r = c.d = 0; c.turn = LOOK[this.id].wood ? Math.floor(R() * 2) * Math.PI : R() * 6.3; }
    x = lim(x, this.X - .15, r); z = lim(z, this.Z - .15, r); Object.assign(c, { x, z, r0: c.r, d0: c.d, r1: r, d1: d, t: 0, on: true, n: ++this.n }); if (el) { c.el = el; c.el2 = el2; c.age = c.puff = 0; if (this.rest.tex[el]) c.glow.material.map = this.rest.tex[el]; } this.place(c); return c;
  }
  place(c) {
    const u = Math.min(1, c.t / .2), e = 1 - (1 - u) ** 3; c.r = Math.max(.05, c.r0 + (c.r1 - c.r0) * e); c.d = Math.max(.01, c.d0 + (c.d1 - c.d0) * e);
    for (const m of [c.hole, c.edge, c.ring]) { m.position.x = c.x; m.position.z = c.z; m.rotation.y = c.turn; m.visible = !this.off; }
    c.hole.scale.set(c.r, c.d, c.r); c.edge.scale.set(c.r, .25 + c.d * 2.2, c.r); c.ring.scale.set(c.r * 3.4, 1, c.r * 3.4);
    const S = REST[c.el], m = !S ? null : c.el === 'water' ? c.wet : c.el === 'earth' ? c.rocks : c.glow; for (const q of [c.glow, c.wet, c.rocks]) q.visible = q === m && !this.off; if (!m) return; m.position.set(c.x, -c.d * S[0] * (m === c.rocks ? 0 : 1), c.z); if (m === c.rocks) { m.rotation.y = c.turn; m.scale.set(c.r * .8, c.r * .62 * e, c.r * .8); } else m.scale.set(c.r * .97, 1, c.r * .97);
  }
  // off = im Menü ist der Boden heil
  update(dt, off, fx) { if (off !== this.off) { this.off = off; for (const c of this.list) if (c.on) this.place(c); } for (const c of this.list) if (c.on && c.t < .2) { c.t += dt; this.place(c); } if (!off) for (const c of this.list) if (c.on && c.el) this.live(c, dt, fx); }
  // Leben in der Mulde: Glut glimmt, Wasser kräuselt sich, Wirbel drehen, dazu anfangs ein paar Teilchen
  live(c, dt, fx) {
    const S = REST[c.el]; c.age += dt; const u = Math.min(1, c.age / S[4]), op = S[2] + (S[3] - S[2]) * u, fl = c.el === 'fire' ? .9 + .1 * Math.sin(c.age * 5.3) : c.el === 'bolt' ? .86 + .14 * Math.sin(c.age * 9) : 1; c.glow.material.opacity = op * fl; c.glow.rotation.y += S[1] * dt * (1 - u * .75); if (c.el === 'water') c.wet.position.y = -c.d * (S[0] + Math.exp(-c.age * 1.6) * .55) + Math.sin(c.age * 2.2) * .006;
    if (!fx || c.age > 16 || (c.puff -= dt) > 0) return; c.puff = (.1 + c.age * .035) / fx.k; const el = c.el2 && R() < .5 ? c.el2 : c.el, a = R() * 6.3, q = Math.sqrt(R()) * c.r * .7, p = { x: c.x + Math.cos(a) * q, y: .02, z: c.z + Math.sin(a) * q, depth: true, order: 3 };
    if (el === 'fire') { fx.spawn('spark', { ...p, vy: rr(.8, 1.8), vx: rr(-.2, .2), vz: rr(-.2, .2), size: .07, aspect: .5, life: rr(.5, 1), color: '#ffb040', add: true }); if (R() < .4) fx.fog(p.x, .15, p.z, c.r * .5, '#3a3236', { vy: .7, life: 1.5, alpha: .28 }); }
    else if (el === 'water') { fx.spawn('drop', { ...p, vy: rr(.7, 1.5), g: 6, size: .05, life: .5, color: '#a8ecff', aspect: .8 }); if (this.id === 'vulkan') fx.fog(p.x, .15, p.z, c.r * .6, '#e8eef0', { vy: 1, life: 1.4, alpha: .4 }); }
    else if (el === 'earth') { if (c.age < 3) fx.fog(p.x, .1, p.z, c.r * .5, '#b89a78', { vy: .35, life: 1.2, alpha: .3 }); }
    else if (el === 'air') fx.spawn('fog', { ...p, y: .1, vx: -Math.sin(a) * 1.8, vz: Math.cos(a) * 1.8, vy: .7, size: c.r * .3, grow: .5, life: .7, alpha: .3, color: '#dffcf4', rot: R() * 6 });
    else if (el === 'bolt') { if (c.age < 9) fx.spawn('bolt', { ...p, y: rr(.05, .25), size: rr(.12, .24), life: .1, rot: R() * 6 }); }
    else if (el === 'ghost') { fx.fog(p.x, .1, p.z, c.r * .45, '#7dffc0', { vy: .45, life: 1.3, alpha: .26 }); if (R() < .12) fx.spawn('ghost', { ...p, y: .1, vy: .7, size: .2, life: 1.2, alpha: .75 }); }
    else fx.fog(p.x, .1, p.z, c.r * .45, '#4a1a90', { vx: -Math.cos(a) * .5, vz: -Math.sin(a) * .5, vy: .3, life: 1, alpha: .42 });
  }
}
