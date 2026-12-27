// Krater: je stärker der Angriff, desto größer und tiefer. Nur Optik, die Kampflogik kennt keinen Schaden am Boden.
// Echte Mulden im sonst flachen Boden: Böden zeichnen zuerst (renderOrder FLOOR), danach überschreibt die Mulde dort Farbe und Tiefe.
// Weil die Mulde nach innen gewölbt ist und nur ihre Vorderseite zeichnet, sieht man sie genau durch die Öffnung.
// Figuren, Ball und Schatten fragen GROUND.at(x, z), wie tief der Boden dort liegt.
import * as THREE from 'three';
import { merge, box, toon, canvasTexture } from './build.js';

export const FLOOR = -1.5, GROUND = { at: () => 0 };
const MAX = 7, SEG = 22, RINGS = [1, .9, .74, .54, .3], R = Math.random, rr = (a, b) => a + R() * (b - a);
// Größe je Stärke: [Halbmesser, Tiefe]. 0 = Aufschlag nach hartem Treffer, 1 bis 3 = Stufe des Spezialangriffs, 4 = Teamangriff Stufe 3
const SIZE = [[.42, .06], [.8, .13], [1.25, .23], [1.95, .34], [2.35, .4]];
// Je Arena: Schichten von der Kante bis zur Mitte, Oberseite und Bruchkante der Schollen, Holz splittert statt zu brechen
const LOOK = {
  platz: { rings: ['#8f93a8', '#5d6072', '#6a5344', '#4a382e', '#2c2220'], top: '#2a62b4', side: '#74788c' },
  ubahn: { rings: ['#c2b8a4', '#8f8778', '#6c665c', '#4a4540', '#2a2726'], top: '#b4ab9a', side: '#8a8274' },
  dach: { rings: ['#7d7a90', '#5a5668', '#6e4a42', '#4a3432', '#241d24'], top: '#54516a', side: '#7a6a70' },
  spree: { rings: ['#b98a56', '#7a5634', '#4c3420', '#22343c', '#12262e'], top: '#a87c4e', side: '#d0a468', wood: true },
  gym: { rings: ['#a87a4c', '#6e4a2c', '#4a3826', '#5a5450', '#2a2624'], top: '#94683f', side: '#c49a62', wood: true },
};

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
    this.list = Array.from({ length: MAX }, (_, i) => {
      const hole = new THREE.Mesh(stub[0].hole, inner), edge = new THREE.Mesh(stub[0].edge, outer), ring = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      hole.renderOrder = FLOOR + .5; hole.receiveShadow = edge.receiveShadow = true; ring.position.y = .01 + i * .0004; for (const m of [hole, edge, ring]) { m.visible = false; scene.add(m); } return { hole, edge, ring, x: 0, z: 0, r: 0, d: 0, r0: 0, d0: 0, r1: 0, d1: 0, t: 1, on: false, n: 0 };
    });
    this.n = 0; GROUND.at = (x, z) => this.at(x, z);
  }
  set(id) { return this.sets[id] ||= [0, 1].map(() => ({ hole: bowl(LOOK[id]), edge: rim(LOOK[id]) })); }
  use(id) { if (this.id === id) return; this.id = id; const S = this.set(id); this.list.forEach((c, i) => { c.hole.geometry = S[i % 2].hole; c.edge.geometry = S[i % 2].edge; }); this.clear(); }
  clear() { for (const c of this.list) this.drop(c); }
  drop(c) { c.on = false; c.hole.visible = c.edge.visible = c.ring.visible = false; }
  // Wie tief liegt der Boden hier? 0 = eben
  at(x, z) { if (this.off) return 0; let h = 0; for (const c of this.list) if (c.on) { const q = ((x - c.x) ** 2 + (z - c.z) ** 2) / (c.r * c.r || 1); if (q < 1) h = Math.max(h, c.d * (1 - q)); } return h; }
  // Einschlag der Stärke k (siehe SIZE). Trifft er einen alten Krater, wächst dieser: Mulden dürfen sich nie überlappen.
  hit(x, z, k) {
    let [r, d] = SIZE[k]; const top = SIZE[Math.min(4, k + 1)], lim = (v, L, q) => Math.max(-L + q, Math.min(L - q, v)); let c = null;
    for (let again = true; again;) { again = false; for (const o of this.list) if (o.on && o !== c && Math.hypot(o.x - x, o.z - z) < (o.r1 + r) * 1.08) {
      const big = o.r1 >= r, w = o.r1 * o.r1 / (o.r1 * o.r1 + r * r); r = Math.max(o.r1, r, Math.min(top[0], Math.hypot(o.r1, r * .8))); d = Math.max(o.d1, d, Math.min(top[1], o.d1 + d * .5)); if (!c || big) { x = o.x * w + x * (1 - w); z = o.z * w + z * (1 - w); } if (c) this.drop(o); else c = o; again = true; break; } }
    if (!c) { c = this.list.find(o => !o.on) || this.list.reduce((a, b) => a.r1 * 9 + a.n < b.r1 * 9 + b.n ? a : b); c.r = c.d = 0; c.turn = LOOK[this.id].wood ? Math.floor(R() * 2) * Math.PI : R() * 6.3; }
    x = lim(x, this.X - .15, r); z = lim(z, this.Z - .15, r); Object.assign(c, { x, z, r0: c.r, d0: c.d, r1: r, d1: d, t: 0, on: true, n: ++this.n }); this.place(c); return c;
  }
  place(c) {
    const u = Math.min(1, c.t / .2), e = 1 - (1 - u) ** 3; c.r = Math.max(.05, c.r0 + (c.r1 - c.r0) * e); c.d = Math.max(.01, c.d0 + (c.d1 - c.d0) * e);
    for (const m of [c.hole, c.edge, c.ring]) { m.position.x = c.x; m.position.z = c.z; m.rotation.y = c.turn; m.visible = !this.off; }
    c.hole.scale.set(c.r, c.d, c.r); c.edge.scale.set(c.r, .25 + c.d * 2.2, c.r); c.ring.scale.set(c.r * 3.4, 1, c.r * 3.4);
  }
  // off = im Menü ist der Boden heil
  update(dt, off) { if (off !== this.off) { this.off = off; for (const c of this.list) if (c.on) this.place(c); } for (const c of this.list) if (c.on && c.t < .2) { c.t += dt; this.place(c); } }
}
