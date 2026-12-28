// Freilaufende Löwen für die Löwenhöhle. Nur Optik: Sie weichen den Kämpfern aus und bleiben aus dem Blick der Kamera, die Kampflogik kennt sie nicht.
import * as THREE from 'three';
import { toon } from './build.js';
import { GROUND } from './crater.js';
import { fuse, mix, noise } from './form.js';

let file = null; const load = () => file ||= fetch(new URL('../../assets/figuren/loewe.bin', import.meta.url).href + new URL(import.meta.url).search).then(r => { if (!r.ok) throw new Error('loewe ' + r.status); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  H.geo = H.forms.map(f => { const g = new THREE.BufferGeometry(), I = new Int16Array(b, o, f.n * 4), N = new Int8Array(b, o + f.n * 8, f.n * 4), C = new Uint8Array(b, o + f.n * 12, f.n * 4), P = new Float32Array(f.n * 3), M = new Float32Array(f.n * 3), K = new Float32Array(f.n * 3), c = new THREE.Color();
    for (let i = 0; i < f.n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = I[i * 4 + k] / H.scale; M[i * 3 + k] = N[i * 4 + k] / 127; } c.setRGB(C[i * 4] / 255, C[i * 4 + 1] / 255, C[i * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(K, i * 3); }
    for (const [k, a] of [['position', P], ['normal', M], ['color', K]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o + f.n * 16, f.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o + f.n * 20, f.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + f.n * 24, f.t * 3), 1));
    o += f.n * 24 + Math.ceil(f.t * 6 / 4) * 4; return g; }); return H;
}).catch(e => { file = null; throw e; });
const PARENT = { mitte: 'huefte', brust: 'mitte', hals: 'brust', kopf: 'hals', kiefer: 'kopf', schwanz1: 'huefte', schwanz2: 'schwanz1', schwanz3: 'schwanz2' }; for (const s of 'lr') { PARENT['v1' + s] = 'brust'; PARENT['h1' + s] = 'huefte'; for (const a of 'vh') for (const i of [2, 3, 4]) PARENT[a + i + s] = a + (i - 1) + s; }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = { hl: 0, vl: .25, hr: .5, vr: .75 }, STRIDE = 1.25;

class Lion {
  constructor(H, male, size) {
    this.b = {}; const L = Object.keys(H.joints).map(n => { const q = this.b[n] = new THREE.Bone(), p = H.joints[n], e = PARENT[n] && H.joints[PARENT[n]] || [0, 0, 0]; q.position.set(p[0] - e[0], p[1] - e[1], p[2] - e[2]); if (PARENT[n]) this.b[PARENT[n]].add(q); return q; });
    this.m = new THREE.SkinnedMesh(H.geo[male ? 0 : 1], toon({ roughness: .86 })); this.m.add(this.b.huefte); this.m.bind(new THREE.Skeleton(L)); this.m.castShadow = true; this.m.frustumCulled = false; this.m.scale.setScalar(size); this.b.kopf.scale.setScalar(male ? 1.12 : size < .7 ? 1.3 : 1.05);
    Object.assign(this, { size, x: 0, z: 0, yaw: 0, v: 0, ph: 0, lie: 0, roar: 0, turn: 0, look: 0, seed: Math.random() * 9 }); this.y0 = H.joints.huefte[1];
  }
  // down = 0 steht, 1 liegt. look = Kopfdrehung zum Geschehen
  pose(t, dt) {
    const b = this.b, w = Math.min(1, this.v / .5), run = Math.min(1, Math.max(0, this.v - 1.6) / 2), d = this.lie, k = 1 - d, br = Math.sin(t * 1.7 + this.seed), R = this.roar > 0 ? Math.sin(Math.min(1, (1.9 - this.roar) / .4, this.roar / .5) * Math.PI / 2) : 0; this.roar = Math.max(0, this.roar - dt); this.ph += this.v * dt / (STRIDE * this.size * (1 + run * .7)) * Math.PI * 2;
    for (const s of 'lr') { const q = s === 'l' ? 1 : -1;
      for (const a of 'vh') { const f = this.ph + Math.PI * 2 * (run > .5 ? (a === 'v' ? .5 : 0) + (q > 0 ? .1 : 0) : STEP[a + s]), up = Math.max(0, -Math.sin(f)) * w, sw = -Math.cos(f) * (.4 + run * .3) * w;
        if (a === 'v') { b['v1' + s].rotation.set(sw * k - d * 1.25, 0, 0); b['v2' + s].rotation.x = -up * (.85 + run * .6) * k - d * .32; b['v3' + s].rotation.x = up * 1.25 * k + d * .1; b['v4' + s].rotation.x = -up * .3 * k + d * 1.42; }
        else { b['h1' + s].rotation.set(sw * k - d * 1.05, 0, q * d * .2); b['h2' + s].rotation.x = up * .75 * k + d * 1.75; b['h3' + s].rotation.x = -up * .9 * k - d * 2.15; b['h4' + s].rotation.x = up * .3 * k + d * 1.4; } } }
    b.huefte.position.y = this.y0 - d * .6 + Math.abs(Math.sin(this.ph)) * .022 * w * k + run * .05 * Math.sin(this.ph * 1) + br * .004; b.huefte.rotation.set(-d * .1 + run * Math.sin(this.ph + 1) * .12, this.turn * .16, Math.sin(this.ph) * .035 * w * k); b.mitte.rotation.set(-run * Math.sin(this.ph + 1) * .16 + d * .04, -this.turn * .22, 0); b.brust.rotation.set(br * .012 + d * .05, -this.turn * .22, -Math.sin(this.ph) * .04 * w * k);
    b.hals.rotation.set(-.1 - R * .22 + Math.sin(this.ph * 2) * .03 * w - d * .16, this.look * .45, 0); b.kopf.rotation.set(.1 - R * .3 - Math.sin(this.ph * 2) * .03 * w + br * .015 + d * .1, this.look * .55, this.look * .1); b.kiefer.rotation.x = R * .62 + (d && Math.sin(t * .31 + this.seed) > .985 ? .3 : 0) + run * .12;
    const tw = Math.sin(t * 1.3 + this.seed) * .5 + Math.sin(t * 3.1 + this.seed * 2) * .2; b.schwanz1.rotation.set(.1 + run * .8 + d * .55, tw * .35, 0); b.schwanz2.rotation.set(.1 + run * .4 + d * .55, tw * .5, 0); b.schwanz3.rotation.set(-.25, tw * .7, 0);
    this.m.position.set(this.x, (this.h || 0) - GROUND.at(this.x, this.z), this.z); this.m.rotation.y = this.yaw;
  }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function lions(o) {
  const { scene, anim } = o, near = o.sides.find(q => q.nz > .9).near, other = o.sides.find(q => q.nz < -.9).near, walk = [], rest = []; let ready = false;
  load().then(H => {
    const lay = (g, male, x, h, z, yaw, size) => { const l = new Lion(H, male, size); Object.assign(l, { x, z, h, yaw, lie: 1 }); g.add(l.m); rest.push(l); };
    lay(near, true, -.5, 1.83, -3.95, 1.05, 1.12); lay(near, false, -3.75, 1.2, -3.1, .7, .95); lay(other, false, 3.3, 1.18, -2.6, -.9, .95);
    [[true, 1.06], [false, .96], [false, 1], [false, .92], [false, .56]].forEach(([male, size], i) => { const l = new Lion(H, male, size), a = i * 1.35 + .4; Object.assign(l, { x: Math.cos(a) * 8.2, z: Math.sin(a) * 5.8, yaw: a, wait: 0, cub: i === 4 }); l.goal = null; scene.add(l.m); walk.push(l); });
    // Steinerner Wächter hinter dem Thron
    const stone = new THREE.Mesh(fuse([[H.geo[0].clone(), (x, y, z, a, b) => mix('#a87c4e', '#3f2817', .5 - b * .3 + noise(x * 5, y * 5, z * 5) * .4)]]), toon({ roughness: .95 })); stone.position.set(0, .3, -17.4); stone.scale.setScalar(4.3); scene.add(stone); ready = true;
  }).catch(() => { /* ohne Löwen bleibt die Höhle spielbar */ });
  // Ein Platz ist gut, wenn er weit weg von Kämpfern und nicht zwischen Kamera und Kampf liegt
  const front = (x, z, env) => { const cx = env.cam.x - env.x, cz = env.cam.z - env.z, l = Math.hypot(cx, cz) || 1; return ((x - env.x) * cx + (z - env.z) * cz) / l; }, spot = (l, env) => { let best = null, val = -99; for (let i = 0; i < 9; i++) { const a = Math.random() * Math.PI * 2, r = .8 + Math.random() * .3, x = Math.cos(a) * 9.2 * r, z = Math.sin(a) * 6.9 * r, f = Math.min(...env.feet.map(q => Math.hypot(q.x - x, q.z - z)), 9), v = Math.min(f, 5) - Math.max(0, front(x, z, env) + .5) * 2.2 - Math.hypot(x - l.x, z - l.z) * .12 + Math.random(); if (v > val) { val = v; best = [x, z]; } } return best; };
  let roarIn = 5, was = 0;
  anim.push((t, dt, env) => {
    if (!ready) return; const all = [...rest, ...walk]; if (env.mood > .97 && was <= .97) { rest[0].roar = 1.9; walk[0].roar = 1.9; env.say?.('loewe'); } was = env.mood;
    if ((roarIn -= dt) < 0) { const l = all[[0, 0, 3, 3, 4][Math.floor(Math.random() * 5)]]; l.roar = 1.9; roarIn = 9 + Math.random() * 9; env.say?.('loewe'); }
    for (const l of rest) { l.look += (clamp(wrap(Math.atan2(env.x - l.m.parent.getWorldPosition(P).x - l.x, env.z - l.m.parent.getWorldPosition(P).z - l.z) - l.yaw - (l.m.parent === other ? Math.PI : 0)), -1.1, 1.1) - l.look) * Math.min(1, dt * 1.4); l.pose(t, dt); }
    walk.forEach((l, i) => {
      let fear = 0, ax = 0, az = 0; for (const q of env.feet) { const dx = l.x - q.x, dz = l.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < 2.7) { const k = (2.7 - d) / 2.7; fear = Math.max(fear, k); ax += dx / d * k * 2.6; az += dz / d * k * 2.6; } } if (env.boom) { fear = 1; l.wait = 0; l.goal = null; }
      for (const m of walk) if (m !== l) { const dx = l.x - m.x, dz = l.z - m.z, d = Math.hypot(dx, dz) || .01; if (d < 1.9) { ax += dx / d * (1.9 - d); az += dz / d * (1.9 - d); } }
      const f = front(l.x, l.z, env), inWay = f > 1 && Math.abs((l.x - env.x) * (env.cam.z - env.z) - (l.z - env.z) * (env.cam.x - env.x)) / (Math.hypot(env.cam.x - env.x, env.cam.z - env.z) || 1) < 2.6; if (inWay && (!l.goal || front(...l.goal, env) > .5)) { l.goal = spot(l, env); l.wait = 0; } if (inWay) fear = Math.max(fear, .6); // im Bild? dann zügig zur Seite
      let want = 0; if ((l.wait -= dt) <= 0 || fear > .15) { if (l.cub && !fear && Math.random() < dt * .5) l.goal = [clamp(walk[1].x - 1, -9, 9), clamp(walk[1].z - .6, -6.8, 6.8)]; l.goal ||= spot(l, env); let gx = l.goal[0] - l.x, gz = l.goal[1] - l.z; const g = Math.hypot(gx, gz); if (g < .5) { l.goal = null; l.wait = 1.5 + Math.random() * 5; } else {
        // außen herum laufen statt mitten durch den Kampf
        gx /= g; gz /= g; const e = Math.hypot(l.x / 9, l.z / 6.7); if (e < .86) { gx += l.x / 9 * (.95 - e) * 5; gz += l.z / 6.7 * (.95 - e) * 5; } gx += ax * 1.4; gz += az * 1.4; const h = Math.atan2(gx, gz), da = wrap(h - l.yaw), rate = 1.7 + fear * 3.4; l.turn += (clamp(da, -1, 1) - l.turn) * Math.min(1, dt * 5); l.yaw += clamp(da, -rate * dt, rate * dt); want = (l.cub ? 1.35 : .85) * (1 - Math.min(.65, Math.abs(da) * .4)) + fear * 3; } } else l.turn *= 1 - Math.min(1, dt * 4);
      if (l.roar > 0 && !fear) want = 0; l.v += (want - l.v) * Math.min(1, dt * (want > l.v ? 3 : 4)); l.x = clamp(l.x + Math.sin(l.yaw) * l.v * dt, -9.9, 9.9); l.z = clamp(l.z + Math.cos(l.yaw) * l.v * dt, -7.4, 7.4);
      l.look += (clamp(wrap(Math.atan2(env.x - l.x, env.z - l.z) - l.yaw), -.95, .95) * (l.v > 1.5 ? .2 : .9) - l.look) * Math.min(1, dt * 2); l.pose(t + i, dt); l.m.visible = Math.hypot(l.x - env.cam.x, l.z - env.cam.z) > 2.4; // direkt vor der Linse nie
    });
  });
}
const P = new THREE.Vector3();
