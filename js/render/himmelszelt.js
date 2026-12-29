// Tag, Nacht und Wetter über der offenen Welt: Himmel, Nebel, Licht, Regen, Pfützen, Wetterleuchten. Nur Optik, die Werte kommen aus sim/wetter.js.
// Alles wird beim Laden gebaut und danach nur noch über Zahlen verändert, damit nie ein neues Grafikprogramm entsteht. Lichter werden nie an- oder abgemeldet.
import * as THREE from 'three';
import { canvasTexture } from './build.js';
import { FOG, LIGHT } from './arena.js';
import { FLOOR } from './crater.js';
import { WET } from './decor.js';
import { Spiegel } from './spiegel.js';
import { KARTEN } from '../sim/karte.js';
import { HELL } from './stadt.js';

const C = (...L) => L.map(c => new THREE.Color(c)), mix = (a, b, u) => a + (b - a) * u, T = new THREE.Color(), GRAU = new THREE.Color('#8b93a0');
// Farben bei Nacht, bei Tag, bei Morgen- und Abendrot
const NEBEL = C('#1d1c3c', '#a8bfd4', '#c08a86'), SONNE = C('#cdd6ff', '#fff0d2', '#ffbe88'), OBEN = C('#7484cc', '#b9d2f2', '#c0a4c4'), UNTEN = C('#2c2844', '#7c776c', '#6a5254'), GEGEN = C('#b06aff', '#ffe2b8', '#ff8a5a'), WAND = C('#ffffff', '#fff6e4', '#ffd2ac'), WASSER = C('#ffffff', '#b8dcf0', '#f0b8a0');
const REGEN = 1100, PF = 8;
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);

export class Himmelszelt {
  // M = { boden, waende, wasser, lampen: { punkt, pool, an }, funken, nachthimmel }
  constructor(scene, lights, M) {
    seed = 7; Object.assign(this, { scene, lights, M, nass: 0, blitz: 0, naechster: 6, viel: 1 }); this.ist = null; this.nacht = { fog: [...FOG.stadt], licht: [...LIGHT.stadt] };
    const kuppel = (r, map, o = {}) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0, map, ...o })); m.renderOrder = -1.9 - (330 - r) * .001; m.visible = false; scene.add(m); return m; };
    // Wolken aus vielen weichen Tupfern, unten flach und schattig
    const ballen = (c, x, y, w, h, hell, dunkel) => { for (let i = 0; i < 26; i++) { const u = rr(-1, 1), a = x + u * w, b = y - Math.max(0, 1 - u * u) * h * rnd(), r = h * rr(.35, .8), g = c.createRadialGradient(a, b - r * .25, 0, a, b, r); g.addColorStop(0, hell); g.addColorStop(.55, dunkel); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(a - r, b - r, 2 * r, 2 * r); } };
    this.tag = kuppel(329, canvasTexture(1024, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); for (const q of [[0, '#2f6fbe'], [.4, '#5a97d6'], [.68, '#93bfe4'], [.84, '#c8dcea'], [1, '#d8e0e2']]) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = c.createRadialGradient(300, 170, 4, 300, 170, 150); s.addColorStop(0, '#ffffff'); s.addColorStop(.1, '#fffbe6'); s.addColorStop(.16, 'rgba(255,240,190,.5)'); s.addColorStop(1, 'rgba(255,235,190,0)'); c.fillStyle = s; c.fillRect(150, 20, 300, 300); for (let i = 0; i < 17; i++) { const y = H * rr(.36, .78), k = .5 + (.8 - y / H); ballen(c, rr(110, W - 110), y, rr(50, 110) * k, rr(16, 34) * k, 'rgba(255,255,255,.5)', 'rgba(214,226,240,.2)'); } }));
    this.rot = kuppel(328, canvasTexture(16, 256, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); for (const q of [[0, 'rgba(70,50,110,0)'], [.45, 'rgba(120,70,130,.35)'], [.68, 'rgba(226,110,100,.75)'], [.82, 'rgba(255,170,96,1)'], [1, 'rgba(255,190,120,1)']]) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); }));
    this.decke = kuppel(327, canvasTexture(1024, 512, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); for (const q of [[0, '#6e7682'], [.7, '#8e96a2'], [1, '#a9b0b8']]) g.addColorStop(...q); c.fillStyle = g; c.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { const y = H * rnd() * .9; ballen(c, rr(0, W), y, rr(60, 170), rr(16, 44), i % 2 ? 'rgba(70,76,90,.24)' : 'rgba(200,206,214,.2)', 'rgba(110,118,132,.12)'); } }));
    // Regen: viele dünne Striche rund um die Kamera, dazu Spritzer am Boden. Der Grafikchip bewegt sie allein.
    const p = [], o = [], I = []; for (let i = 0; i < REGEN; i++) { const spritzer = i % 4 === 3 ? 1 : 0, a = [rnd(), rnd(), rnd(), i / REGEN]; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x, y, spritzer); o.push(...a); } const n = i * 4; I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(o, 4)); g.setIndex(I); this.u = { uT: { value: 0 }, uR: { value: 0 }, uW: { value: new THREE.Vector2() }, uF: { value: new THREE.Color('#c4d2e6') } };
    this.regen = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aO; uniform float uT, uR; uniform vec2 uW; varying vec3 vP;
void main() { vec3 B = vec3(26., 15., 26.), c = cameraPosition; vP = vec3(position.xy, position.z); if (aO.w > uR) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (position.z < .5) { vec3 d = normalize(vec3(uW.x, -1., uW.y)), q = aO.xyz * B + d * uT * (15. + aO.w * 5.); q = mod(q - c + B * .5, B) - B * .5 + c; vec3 s = normalize(cross(d, q - c)); q += d * position.y * (.5 + .4 * aO.x) + s * position.x * .013; vP.z = q.y < 0. ? 9. : 0.; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }
  else { float n = uT * 2.4 + aO.w * 61., f = fract(n), k = floor(n); vec2 r = fract(aO.xy + vec2(k * .37, k * .71)), q = mod(r * 18. - c.xz + 9., 18.) - 9. + c.xz; vP = vec3(position.x, position.y * 2. - 1., 1. + f); vec2 w = vec2(position.x, position.y * 2. - 1.) * (.03 + f * .16); gl_Position = projectionMatrix * viewMatrix * vec4(q.x + w.x, .035, q.y + w.y, 1.); } }`, fragmentShader: `uniform vec3 uF; varying vec3 vP;
void main() { float a; if (vP.z > 3.) discard; if (vP.z < .5) a = .42 * (1. - abs(vP.x)) * smoothstep(0., .3, vP.y); else { float r = length(vP.xy); a = smoothstep(.55, .8, r) * smoothstep(1., .85, r) * (2. - vP.z) * .5; } gl_FragColor = vec4(uF, a); }` })); this.regen.frustumCulled = false; this.regen.visible = false; this.regen.renderOrder = 6; scene.add(this.regen);
    // Pfützen auf den Fahrbahnen: feste Plätze, gezeichnet nur die nächsten. Figuren spiegeln sich darin (spiegel.js)
    this.orte = KARTEN.flatMap(K => K.strassen.flatMap(([, ...L]) => L.flatMap(l => { const r = []; for (let i = 2; i < l.length; i += 2) { const [a, b, c, d] = l.slice(i - 2, i + 2).map(v => v / 10), n = Math.hypot(c - a, d - b); for (let u = rr(2, 9); u < n; u += rr(7, 15)) { const q = rr(-2.6, 2.6), w = rr(.9, 2.1), e = rr(.6, 1.2); r.push([a + (c - a) * u / n - (d - b) / n * q, b + (d - b) * u / n + (c - a) / n * q, w, e]); } } return r; })));
    const form = new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2); this.pfuetzen = Array.from({ length: PF }, () => { const m = new THREE.Mesh(form.clone(), this.pm ||= new THREE.MeshStandardMaterial({ color: '#2a2f3c', roughness: .04, metalness: .55, envMapIntensity: 2.6, transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; m.renderOrder = FLOOR + .1; m.receiveShadow = true; scene.add(m); return m; }); this.wo = null;
    this.basis = { rau: Object.fromEntries(Object.entries(M.boden).map(([k, m]) => [k, m.roughness])), farbe: Object.fromEntries(Object.entries(M.boden).map(([k, m]) => [k, m.color.clone()])), punkt: M.lampen.punkt.color.clone(), pool: M.lampen.pool.color.clone() }; this.setz({ tag: 0, rot: 0, wolken: 0, regen: 0, sturm: 0 });
  }
  // w = Werte aus wetterVon, weich nachgeführt. cam = Ort der Kamera, x/z = Figur
  update(w, dt, time, cam, x, z, sparsam, ruhig) {
    const v = this.ist, neu = !v || w.sofort; if (neu) this.nass = w.regen; const k = neu ? 1 : 1 - Math.exp(-dt * .8), q = {}; for (const n of ['tag', 'rot', 'wolken', 'regen', 'sturm']) q[n] = neu ? w[n] : mix(v[n], w[n], k); this.ist = q; this.nass = Math.max(0, Math.min(1, this.nass + dt * (q.regen > .15 ? .07 * q.regen : -.018)));
    this.blitz = Math.max(0, this.blitz - dt * 2.2); let donner = false; if (q.sturm > .5 && !ruhig && (this.naechster -= dt) < 0) { this.naechster = 9 + Math.random() * 14; this.blitz = 1; donner = true; } // Wetterleuchten: selten und weich, im ruhigen Modus gar nicht
    if (!this.war || neu || Math.abs(time - this.war) > .1 || this.blitz > 0) { this.war = time; this.setz(q); }
    this.regen.visible = q.regen > .02; this.u.uT.value = time % 600; this.u.uR.value = q.regen * (sparsam ? .35 : .7 + .3 * q.sturm); const s = .06 + q.sturm * .3; this.u.uW.value.set((w.wind?.[0] || 0) * s, (w.wind?.[1] || 0) * s);
    for (const m of [this.tag, this.rot, this.decke]) m.position.set(cam.x, 0, cam.z); this.tag.rotation.y = time * .0016; this.decke.rotation.y = time * (.003 + q.sturm * .006);
    const da = this.nass > .12 && !sparsam; if (!this.wo || Math.hypot(x - this.wo[0], z - this.wo[1]) > 3 || da !== this.da) { this.wo = [x, z]; this.da = da; const L = da ? this.orte.map(o => [Math.hypot(o[0] - x, o[1] - z), o]).filter(o => o[0] < 26).sort((a, b) => a[0] - b[0]).slice(0, PF).map(o => o[1]) : []; this.pfuetzen.forEach((m, i) => { const o = L[i]; m.visible = !!o; if (!o) return; const a = m.geometry.attributes.position; for (let n = 1; n < a.count; n++) { const w = (n - 1) / 30 * Math.PI * 2, r = 1 + .16 * Math.sin(w * 3 + o[0]) + .1 * Math.sin(w * 5 + o[1] * 2); a.setXYZ(n, Math.cos(w) * r, 0, Math.sin(w) * r); } a.needsUpdate = true; m.position.set(o[0], .008, o[1]); m.scale.set(o[2], 1, o[3]); }); WET.stadt = L; Spiegel.use('stadt'); }
    this.pm.opacity = .72 * Math.min(1, this.nass * 1.6); return donner;
  }
  setz(q) {
    const M = this.M, B = this.basis, W = q.wolken, t = q.tag * (1 - .3 * W), F = FOG.stadt, L = LIGHT.stadt, N = this.nacht, b = this.blitz * .5, f3 = (P, grau = 0) => T.copy(P[0]).lerp(P[1], q.tag).lerp(P[2], q.rot * .6 * (1 - W)).lerp(GRAU, grau * q.tag * W);
    for (const [m, o] of [[this.tag, q.tag * (1 - W * .6)], [this.rot, q.rot * (1 - W * .8) * .8], [this.decke, W * .94]]) { m.material.opacity = o; m.visible = o > .01; } this.decke.material.color.setScalar(mix(.14, .92 - .3 * q.sturm, q.tag) + b);
    const fog = this.lights.fog; F[0] = '#' + f3(NEBEL, .8).getHexString(); F[1] = mix(N.fog[1], 50, t) * (1 - .4 * q.regen); F[2] = mix(N.fog[2], 300, t) * (1 - .34 * q.regen); if (this.lights.id === 'stadt') { const G = this.scene.parent?.fog; if (G) { G.color.set(F[0]); G.near = F[1]; G.far = F[2]; } }
    L[0] = '#' + f3(SONNE, .6).getHexString(); L[1] = mix(N.licht[1], 4.1, q.tag) * (1 - .45 * W * q.tag) + b; L[2] = '#' + f3(OBEN, .5).getHexString(); L[3] = '#' + f3(UNTEN, .2).getHexString(); L[4] = mix(N.licht[4], 2.1, q.tag) * (1 - .12 * W) + b * 2; L[5] = '#' + f3(GEGEN, .8).getHexString(); L[6] = mix(N.licht[6], 1.1, q.tag) * (1 - .3 * W * q.tag);
    if (this.lights.id === 'stadt') { const { sun, hemi, rim } = this.lights; sun.color.set(L[0]); sun.intensity = L[1]; hemi.color.set(L[2]); hemi.groundColor.set(L[3]); hemi.intensity = L[4]; rim.color.set(L[5]); rim.intensity = L[6]; }
    f3(WAND, .5).multiplyScalar(mix(1, 1.75, t) * (1 - .1 * W) + b * .5); for (const m of M.waende) m.color.copy(T); f3(WASSER, .7).multiplyScalar(mix(1, 1.5, t)); M.wasser.color.copy(T);
    HELL.value = q.tag * (1 - .25 * W); const an = 1 - q.tag * .92; M.lampen.punkt.color.copy(B.punkt).multiplyScalar(an); M.lampen.pool.color.copy(B.pool).multiplyScalar(an * (1 + this.nass * .6)); M.lampen.an.color.set('#ffe6a0').lerp(T.set('#c9c6bc'), q.tag); M.funken.opacity = mix(1, .25, q.tag);
    for (const k of ['park', 'spiel', 'sport']) M.boden[k].color.copy(B.farbe[k]).lerp(T.set(k === 'park' ? '#fff8d0' : '#ffffff'), q.tag).multiplyScalar((1 + (k === 'park' ? .35 : .1) * t) * (1 - .22 * this.nass));
    for (const k of ['asphalt', 'gehweg', 'platz', 'weg']) { const m = M.boden[k], n = this.nass * (k === 'weg' ? .5 : 1); m.roughness = mix(B.rau[k], .3, n); m.envMapIntensity = mix(.8, 1.9, n); m.color.copy(B.farbe[k]).lerp(T.set('#fff6d6'), q.tag * .9).multiplyScalar(1 - .4 * n); }
  }
  // Straßenkampf: dieselben Straßen, immer Nacht und trocken
  nachts() { this.ist = null; this.nass = this.blitz = 0; this.regen.visible = false; for (const m of this.pfuetzen) m.visible = false; WET.stadt = []; Spiegel.use('stadt'); this.wo = null; this.setz({ tag: 0, rot: 0, wolken: 0, regen: 0, sturm: 0 }); }
}
