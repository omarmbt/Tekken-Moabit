// Teilchen auf dem Grafikchip: der Prozessor schreibt jedes Teilchen nur einmal beim Entstehen auf, Flug, Größe, Drehung und Ausblenden rechnet der Grafikchip.
// Alle Bilder liegen auf einem Bogen, darum genügen zwei Zeichenaufrufe für alle zusammen (vorher einer je Teilchen).
// Weiche Teilchen: Rauch und Staub laufen am Boden und an den Figuren aus, statt dort hart abgeschnitten zu sein. Nur Optik.
import * as THREE from 'three';
import { canvasTexture } from './build.js';
import { GROUND } from './crater.js';

const STRIDE = 24, CELL = 256, W = 1024, H = 512, SOFT = { fog: 1, puff: 1 }; // SOFT: läuft auch an Figuren aus
// Ein Bild voller Teilchenbilder. list = { Name: [Kantenlänge, Malfunktion] }, große zuerst
export function atlas(list) {
  const at = {}, order = Object.entries(list).sort((a, b) => b[1][0] - a[1][0]); let cell = 0, sub = 0, last = 0;
  for (const [k, [s]] of order) { const n = CELL / s; if (s !== last || sub >= n * n) { if (last) cell++; sub = 0; last = s; } at[k] = [(cell % (W / CELL)) * CELL + (sub % n) * s, Math.floor(cell / (W / CELL)) * CELL + Math.floor(sub / n) * s, s]; sub++; }
  if (cell >= W * H / CELL / CELL) throw new Error('Teilchenbogen ist voll');
  const tex = canvasTexture(W, H, c => { for (const [k, [s, draw]] of order) { const [x, y] = at[k]; c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); c.translate(x, y); draw(c, s, s); c.restore(); } }); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const uv = {}; for (const k in at) { const [x, y, s] = at[k]; uv[k] = [(x + 1) / W, 1 - (y + s - 1) / H, (s - 2) / W, (s - 2) / H]; } return { tex, uv };
}

const VERT = `attribute vec4 a0, a1, a2, a3, a4, a5; uniform float uT; uniform vec2 uRight; varying vec2 vUv; varying vec4 vCol; varying vec3 vW; varying vec4 vS;
void main() {
  float t = uT - a0.w, life = a2.w; vUv = a5.xy; vCol = vec4(0.); vW = vec3(0.); vS = vec4(0.); if (t >= life || t < 0. || life <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = a0.xyz + a1.xyz * t; float vy = a1.y - a1.w * t, k = t / life, fl = a4.w; p.y = max(a3.w, p.y - .5 * a1.w * t * t);
  bool nah = fl >= 8.; if (nah) { fl -= 8.; p.y += max(.01, a2.x + a2.y * t) * .12; } bool frei = fl >= 4.; if (frei) fl -= 4.; bool richt = fl >= 2.; if (richt) fl -= 2.;
  float rot = richt ? atan(vy, dot(a1.xz, uRight)) + 1.5707963 : a3.x + a3.y * t, sz = max(.01, a2.x + a2.y * t), c = cos(rot), s = sin(rot);
  vec2 q = position.xy * vec2(sz * a2.z, sz); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  vUv = a5.xy + (position.xy + .5) * a5.zw; vCol = vec4(a4.rgb, a3.z * (k > .6 ? (1. - k) / .4 : 1.)); vW = p + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * q.y;
  vS = vec4(fl, frei ? 0. : max(.03, sz * .3), nah ? 1. : 0., a3.w); vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q; gl_Position = projectionMatrix * mv; if (frei) gl_Position.z = -gl_Position.w * .999;
}`;
const FRAG = `uniform sampler2D map; uniform vec4 uBody[4]; varying vec2 vUv; varying vec4 vCol; varying vec3 vW; varying vec4 vS;
void main() {
  vec4 d = texture2D(map, vUv); d.a *= vCol.a; if (d.a < .003) discard;
  if (vS.y > 0.) { d.a *= smoothstep(-.01, vS.y, vW.y - vS.w); if (vS.z > .5) for (int i = 0; i < 4; i++) { vec4 b = uBody[i]; if (b.w > 0.) d.a *= max(smoothstep(b.w * .55, b.w * 1.7, distance(vW.xz, b.xy)), smoothstep(b.z - .1, b.z + .15, vW.y)); } }
  gl_FragColor = vec4(d.rgb * vCol.rgb, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * d.a, d.a * (1. - vS.x));
}`;

class Batch {
  constructor(scene, n, order, U) {
    this.n = n; this.end = new Float32Array(n); this.top = this.low = 0; this.a = this.b = -1;
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const B = this.B = new THREE.InstancedInterleavedBuffer(new Float32Array(n * STRIDE), STRIDE); B.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 6; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(B, 4, i * 4)); g.instanceCount = 0;
    // Farbe mal Deckkraft vorab, so passen leuchtende und deckende Teilchen in einen Aufruf
    const m = this.mesh = new THREE.Mesh(g, U.mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m);
  }
  slot(T) { let i = this.low; while (i < this.n && this.end[i] > T) i++; if (i >= this.n) { let b = 0; for (let k = 1; k < this.n; k++) if (this.end[k] < this.end[b]) b = k; i = b; } else this.low = i + 1; if (i >= this.top) this.top = i + 1; if (this.a < 0) this.a = this.b = i; else { this.a = Math.min(this.a, i); this.b = Math.max(this.b, i); } return i; } // voll: das älteste weicht
  tick(T) { const E = this.end; while (this.top > 0 && E[this.top - 1] <= T) this.top--; for (let i = 0, m = Math.min(this.low, this.top); i < m; i++) if (E[i] <= T) { this.low = i; break; } if (this.low > this.top) this.low = this.top; this.g.instanceCount = this.top; this.mesh.visible = this.top > 0; if (this.a >= 0) { this.B.clearUpdateRanges(); this.B.addUpdateRange(this.a * STRIDE, (this.b - this.a + 1) * STRIDE); this.B.needsUpdate = true; this.a = -1; } }
  clear() { if (!this.end[0]) return; this.end.fill(0); this.B.array.fill(0); this.top = this.low = 0; this.g.instanceCount = 0; this.a = 0; this.b = this.n - 1; }
}

export class Teilchen {
  constructor(scene, bogen) {
    this.uv = bogen.uv; this.T = 1; this.c = new THREE.Color(); this.body = Array.from({ length: 4 }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: bogen.tex }, uT: { value: 1 }, uRight: { value: new THREE.Vector2(1, 0) }, uBody: { value: this.body } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.low = new Batch(scene, 640, 4, this); this.high = new Batch(scene, 512, 5, this);
  }
  // o wie bei Effects.spawn, vx und vz schon mit dem Tempo quer zum Bild
  add(tex, o, vx, vz) {
    const B = (o.order ?? 5) < 5 ? this.low : this.high, life = o.life ?? .25, i = B.slot(this.T), a = B.B.array, k = i * STRIDE, c = this.c.set(o.color || '#ffffff'), uv = this.uv[tex], floor = o.floor ?? .04, y = Math.max(o.y, floor); B.end[i] = this.T + life;
    a[k] = o.x; a[k + 1] = y; a[k + 2] = o.z; a[k + 3] = this.T; a[k + 4] = vx; a[k + 5] = o.vy || 0; a[k + 6] = vz; a[k + 7] = o.g || 0; a[k + 8] = o.size ?? .5; a[k + 9] = o.grow || 0; a[k + 10] = o.aspect ?? 1; a[k + 11] = life;
    a[k + 12] = o.rot || 0; a[k + 13] = o.spin || 0; a[k + 14] = o.alpha ?? 1; a[k + 15] = floor < 0 ? floor : -GROUND.at(o.x, o.z) + Math.min(.04, floor); a[k + 16] = c.r; a[k + 17] = c.g; a[k + 18] = c.b; a[k + 19] = (o.add ? 1 : 0) + (o.align ? 2 : 0) + (o.depth ? 0 : 4) + (SOFT[tex] ? 8 : 0); a[k + 20] = uv[0]; a[k + 21] = uv[1]; a[k + 22] = uv[2]; a[k + 23] = uv[3];
  }
  // Figuren, an denen Rauch und Staub weich auslaufen: [x, z, Scheitelhöhe, Halbmesser]
  bodies(V) { this.body.forEach((b, i) => { const v = V[i], n = v?.nodes; if (!n?.hd || !v.meshes?.length || !v.root.visible) { b.w = 0; return; } const h = n.hd.matrixWorld.elements, p = n.pel.matrixWorld.elements; b.set((h[12] + p[12]) / 2, (h[14] + p[14]) / 2, h[13] + .1, h[13] - p[13] > .3 ? .24 * (v.tall || 1) : 0); }); }
  update(dt, rx, rz) { this.T += dt; const U = this.mat.uniforms; U.uT.value = this.T; U.uRight.value.set(rx, rz); this.low.tick(this.T); this.high.tick(this.T); if (this.T > 900 && !this.low.top && !this.high.top) this.clear(); } // Uhr zurückstellen, sonst wird sie über Stunden ungenau
  clear() { this.low.clear(); this.high.clear(); this.T = 1; }
}
