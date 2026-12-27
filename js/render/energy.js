// Zusammenhängende Energie: Strahl, Säule, Wirbel, Kugel, Druckwelle, Wasserwelle, Blitz und Nebel.
// Alles wird im Grafikchip aus fließendem Rauschen gezeichnet, in klaren Farbstufen wie im Zeichentrick.
// Aufruf in jedem Takt neu (beam, column, ball ...). Was nicht mehr aufgerufen wird, verschwindet von selbst.
import * as THREE from 'three';
const R = Math.random, TAU = Math.PI * 2;
// Rand, Fläche, Kern
export const TONES = {
  fire: ['#b81a08', '#ff7a12', '#fff3a6'], water: ['#0b46b4', '#2f9dff', '#eefcff'], earth: ['#4a2c18', '#b07f4a', '#f4dca6'], air: ['#2f8f88', '#a8f0e0', '#ffffff'],
  bolt: ['#d08a00', '#ffe21f', '#ffffff'], ghost: ['#0a5a40', '#4fffa8', '#f0fff6'], dark: ['#8a2cff', '#3a0f78', '#08020f'],
};
// Fluss je Element: [Rauschgröße um den Strahl, entlang, Tempo, Drehung, wie zerrissen der Rand ist, Ausbeulung]
const FLOW = { fire: [2.1, 1.5, 3.4, .5, .52, .3], water: [1.5, 1.1, 3.0, 2.2, .3, .16], earth: [3.2, 2.6, 2.4, .3, .62, .34], air: [1.2, 1.4, 2.6, 5.5, .66, .12], bolt: [3.4, 3.2, 7, 0, .5, .3], ghost: [1.4, .9, 1.6, 2.6, .56, .3], dark: [1.7, 1.2, 1.9, 1.6, .5, .34] };
const NOISE = `float h3(vec3 p) { p = fract(p * vec3(.1031, .1130, .1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p) * .55 + n3(p * 2.1 + 7.) * .3 + n3(p * 4.3 + 3.) * .15; }`;
// form: 0 Strahl/Säule (offen), 1 Kugel, 2 Halbkugel-Druckwelle, 3 Wasserwelle
const material = form => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: form === 3 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { T: { value: 0 }, C1: { value: new THREE.Color() }, C2: { value: new THREE.Color() }, C3: { value: new THREE.Color() }, A: { value: new THREE.Vector4() }, B: { value: new THREE.Vector4() }, S: { value: new THREE.Vector4(1, 1, 1, 1) } },
  // A: Rauschen um, entlang, Tempo, Drehung | B: Zerrissenheit, Ausbeulung, Deckkraft, Auflösen 0..1 | S: Länge, Radius vorn, Radius hinten, Kappe
  vertexShader: `uniform float T; uniform vec4 A, B, S; varying vec3 vP, vN, vV; varying vec2 vU; ${NOISE}
void main() { vec3 p = position, n = normal; vU = uv; vP = position;
  ${form === 0 ? `float v = p.y + .5, r = mix(S.y, S.z, v); float cap = S.w > .5 ? sqrt(max(0., 1. - pow(max(0., (v - 1. + S.z * .9 / S.x) / (S.z * .9 / S.x)), 2.))) : 1.; vec3 q = vec3(p.x * A.x, v * S.x * A.y - T * A.z, p.z * A.x); float k = fbm(q) - .5; r *= cap * (1. + k * B.y * 2.); p = vec3(p.x * r, v * S.x, p.z * r); vP = vec3(position.x, v * S.x, position.z);`
    : form === 3 ? `float k = fbm(vec3(uv.x * 7., uv.y * 3. - T * 1.5, T)) - .5; p += n * k * .22;` : `float k = fbm(p * A.x + vec3(0., -T * A.z * .5, T * .4)) - .5; p *= 1. + k * B.y * 1.4;`}
  vec4 w = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * n); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
  fragmentShader: `uniform float T; uniform vec3 C1, C2, C3; uniform vec4 A, B, S; varying vec3 vP, vN, vV; varying vec2 vU; ${NOISE}
void main() { float f = abs(dot(normalize(vN), normalize(vV))), n, b, a;
  ${form === 0 ? `float v = vP.y, u = v / S.x, tw = v * A.w - T * A.w * 1.6, c = cos(tw), s = sin(tw); vec3 q = vec3((vP.x * c - vP.z * s) * A.x, v * A.y - T * A.z, (vP.x * s + vP.z * c) * A.x); n = fbm(q); float st = n3(vec3(q.x * 1.5, q.y * .35, q.z * 1.5));
    b = f * .95 + (n - .5) * 1.1 + (st - .5) * .5; float edge = smoothstep(0., .07, u); a = f * 1.5 + n - B.x * (S.w > .5 ? 1. : 1. + u * 1.4) - (1. - edge) * (S.w > .5 ? 0. : .3) - (S.w > .5 ? 0. : smoothstep(.62, 1., u) * 1.5);`
    : form === 3 ? `n = fbm(vec3(vU.x * 9., vU.y * 4. - T * 2.6, T * .5)); float st = n3(vec3(vU.x * 34., vU.y * 2.5 - T * 3., 1.)); b = .28 + vU.y * .5 + (st - .5) * .55 + (n - .5) * .5 + smoothstep(.80, .97, vU.y) * .8; float e = min(vU.x, 1. - vU.x); a = 1. - B.x * .2 + n * .3 - smoothstep(.1, 0., e - (n - .5) * .1) - smoothstep(.93, 1.02, vU.y + (n - .5) * .22);`
    : form === 1 ? `n = fbm(vP * A.x * 1.6 + vec3(sin(T * .7), -T * A.z * .6, T * .5)); b = f * 1.05 + (n - .5) * 1.25; a = f * 1.9 + n - B.x * .7;`
    : `n = fbm(vP * A.x * 1.8 + vec3(0., -T * A.z * .7, 0.)); b = (1. - f) * .95 + (n - .5) * .9; a = (1. - f) * 1.5 + n - .75 - B.x * .3;`}
  a -= B.w * 1.5; float al = smoothstep(0., .1, a) * B.z; if (al < .01) discard;
  vec3 col = mix(C1, C2, smoothstep(.34, .42, b)); col = mix(col, C3, smoothstep(.80, .90, b)); col = mix(C1 * .55, col, smoothstep(.02, .16, a));
  gl_FragColor = vec4(col, al); #include <colorspace_fragment>
}`.replace(/ #include/g, '\n#include'),
});
const waveGeometry = () => { // Querschnitt: Rücken, Kamm, Überschlag
  const curve = new THREE.CatmullRomCurve3([[-1.9, 0], [-1.25, .16], [-.62, .62], [-.2, 1.15], [.16, 1.5], [.55, 1.62], [.86, 1.44], [.95, 1.16], [.84, .98]].map(([x, y]) => new THREE.Vector3(x, y, 0))), g = new THREE.PlaneGeometry(1, 1, 36, 26), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const s = U.getX(i) * 2 - 1, q = curve.getPoint(U.getY(i)), k = 1 - .42 * s * s * s * s; P.setXYZ(i, q.x - s * s * .35, q.y * k, s * 1.75); } g.computeVertexNormals(); return g;
};
const up = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();

export class Energy {
  constructor(scene) {
    this.scene = scene; this.live = new Map(); this.pool = [[], [], [], []]; this.time = 0;
    this.geo = [new THREE.CylinderGeometry(1, 1, 1, 26, 30, true), new THREE.SphereGeometry(1, 26, 18), new THREE.SphereGeometry(1, 30, 12, 0, TAU, 0, Math.PI / 2), waveGeometry()];
    // Blitze: gezackte Bänder, bei jedem Aufleuchten neu gewürfelt
    this.bolts = Array.from({ length: 26 }, () => { const n = 15, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3)); const c = new Float32Array(n * 4 * 3); c.fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const ix = []; for (const o of [0, n * 2]) for (let i = 0; i < n - 1; i++) ix.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); return { m, n, t: 0 }; }); this.nextBolt = 0;
  }
  clear() { for (const o of this.live.values()) o.ttl = -1; this.update(0); for (const b of this.bolts) { b.t = 0; b.m.visible = false; } }
  get(key, form, id, o = {}) {
    let e = this.live.get(key); if (!e || e.form !== form) { if (e) this.drop(key, e); const m = this.pool[form].pop() || new THREE.Mesh(this.geo[form], material(form)); if (!m.parent) { m.frustumCulled = false; this.scene.add(m); } m.renderOrder = o.order || 3; e = { m, form, age: 0 }; this.live.set(key, e); }
    e.ttl = o.ttl || .05; e.fresh = true; const u = e.m.material.uniforms, F = FLOW[id], T = TONES[id]; if (e.id !== id) { e.id = id; u.C1.value.set(T[0]); u.C2.value.set(T[1]); u.C3.value.set(T[2]); }
    u.A.value.set(F[0], F[1], F[2], F[3]); u.B.value.set(o.tear ?? F[4], F[5], o.alpha ?? 1, 0); e.m.visible = true; return e;
  }
  // Strahl von a nach b (a = Hand, dick; runde Spitze)
  beam(key, id, a, b, r0, r1 = r0, o = {}) { const e = this.get(key, 0, id, o), len = v2.set(b.x - a.x, b.y - a.y, b.z - a.z).length() || .01; e.m.position.set(a.x, a.y, a.z); e.m.quaternion.setFromUnitVectors(up, v2.divideScalar(len)); e.m.scale.set(1, 1, 1); e.m.material.uniforms.S.value.set(len, r0, r1, o.open ? 0 : 1); return e; }
  // Senkrechte Säule oder Wirbel, oben offen und zerrissen
  column(key, id, x, y, z, h, r0, r1, o = {}) { const e = this.get(key, 0, id, o); e.m.position.set(x, y, z); e.m.quaternion.identity(); e.m.scale.set(1, 1, 1); e.m.material.uniforms.S.value.set(h, r0, r1, 0); return e; }
  ball(key, id, x, y, z, r, o = {}) { const e = this.get(key, 1, id, o); e.m.position.set(x, y, z); e.m.quaternion.identity(); e.m.scale.set(r, r * (o.flat || 1), r); return e; }
  // Druckwelle: wächst von selbst und löst sich auf
  dome(key, id, x, z, r, life, o = {}) { const e = this.get(key, 2, id, { ...o, ttl: life }); e.life = life; e.age = 0; e.r = r; e.m.position.set(x, o.y || 0, z); e.m.quaternion.identity(); e.m.scale.setScalar(.01); return e; }
  burst(key, id, x, y, z, r, life, o = {}) { const e = this.get(key, 1, id, { ...o, ttl: life }); e.life = life; e.age = 0; e.r = r; e.m.position.set(x, y, z); e.m.quaternion.identity(); e.m.scale.setScalar(.01); return e; }
  wave(key, id, x, y, z, dx, dz, h, w = 1, o = {}) { const e = this.get(key, 3, id, o); e.m.position.set(x, y, z); e.m.rotation.set(0, Math.atan2(-dz, dx), 0); e.m.scale.set(1.05, h, w); return e; }
  // Blitz von a nach b, mit Ästen
  bolt(a, b, width = .09, life = .1, o = {}) {
    const B = this.bolts[this.nextBolt = (this.nextBolt + 1) % this.bolts.length], P = B.m.geometry.attributes.position, C = B.m.geometry.attributes.color, n = B.n, len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), j = Math.min(.5, len * .11) * (o.wild || 1); if (!this.cam) return; const pts = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1), k = Math.sin(u * Math.PI) ** .4 * j; pts.push([a.x + (b.x - a.x) * u + (R() - .5) * 2 * k, a.y + (b.y - a.y) * u + (R() - .5) * 2 * k, a.z + (b.z - a.z) * u + (R() - .5) * 2 * k]); }
    const out = new THREE.Color(o.color || '#ffd21f'), inn = new THREE.Color(o.core || '#ffffff');
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], r = pts[Math.max(0, i - 1)]; v1.set(q[0] - r[0], q[1] - r[1], q[2] - r[2]); v2.copy(this.cam.position).sub(v3.set(...p)).normalize(); v1.cross(v2).normalize(); const w = width * (1 - .55 * i / n) * (.7 + R() * .6); for (const [L, s, c] of [[0, 1, out], [n * 2, .42, inn]]) for (const q_ of [0, 1]) { const k = L + i * 2 + q_, g = (q_ ? 1 : -1) * w * s; P.setXYZ(k, p[0] + v1.x * g + (L ? v2.x * .01 : 0), p[1] + v1.y * g + (L ? v2.y * .01 : 0), p[2] + v1.z * g + (L ? v2.z * .01 : 0)); C.setXYZ(k, c.r, c.g, c.b); } }
    P.needsUpdate = C.needsUpdate = true; B.t = B.life = life; B.m.visible = true; B.m.material.opacity = 1;
    for (let k = 0; k < (o.arms ?? 2); k++) { const p = pts[3 + Math.floor(R() * (n - 6))], l = len * (.18 + R() * .2); this.bolt({ x: p[0], y: p[1], z: p[2] }, { x: p[0] + (b.x - a.x) / len * l + (R() - .5) * l * 1.6, y: p[1] + (b.y - a.y) / len * l + (R() - .5) * l * 1.6, z: p[2] + (b.z - a.z) / len * l + (R() - .5) * l * 1.6 }, width * .55, life * .8, { ...o, arms: 0 }); }
  }
  drop(key, e) { e.m.visible = false; this.pool[e.form].push(e.m); this.live.delete(key); }
  // hold: Trefferstopp, alles bleibt stehen
  update(dt, cam, hold) {
    if (cam) this.cam = cam; if (!hold) this.time += dt;
    for (const [key, e] of this.live) {
      const u = e.m.material.uniforms; u.T.value = this.time; if (hold && !e.life) continue; e.age += dt;
      if (e.life) { const k = Math.min(1, e.age / e.life), g = 1 - (1 - k) ** 3; e.m.scale.setScalar(Math.max(.01, e.r * g)); u.B.value.w = k * k * .95; if (k >= 1) this.drop(key, e); continue; }
      if (e.fresh) { e.fresh = false; continue; } e.ttl -= dt; if (e.ttl <= 0) { u.B.value.w += dt * 7; if (u.B.value.w > 1 || e.ttl < -.5 || dt === 0) this.drop(key, e); }
    }
    for (const b of this.bolts) if (b.t > 0) { b.t -= dt; b.m.visible = b.t > 0 && (b.life < .08 || Math.floor(b.t * 60) % 4 !== 1); b.m.material.opacity = Math.min(1, b.t / b.life * 1.6); }
  }
}
