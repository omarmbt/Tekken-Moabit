// Spiegelungen in Pfützen: die sparsame Form der Figur noch einmal auf dem Kopf, gemalt nur dort, wo der Blick eine Pfütze trifft.
// Kein zweites Bild der Szene nötig, höchstens ein Zeichenaufruf je Figur, und nur wenn sie nah an einer Pfütze steht. Nur Optik.
import * as THREE from 'three';
import { WET } from './decor.js';
import { FLOOR } from './crater.js';

const N = 8, wet = Array.from({ length: N }, () => new THREE.Vector4()), U = { uWet: { value: wet }, uT: { value: 0 } }; let list = [];
// Liegt in der Reihe der festen Dinge gleich nach dem Boden (transparent bleibt aus), damit Füße und Kisten davor sie verdecken. BackSide, weil Kopfstehen die Seiten tauscht.
const MAT = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec3 color; varying vec3 vCol; varying vec3 vW; uniform float uT;
#include <skinning_pars_vertex>
void main() {
  #include <begin_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); vec3 n = normalize(mat3(modelMatrix) * objectNormal); vCol = color * (.42 + .3 * max(0., dot(n, vec3(.35, .3, .8))) + .22 * max(0., -n.y)); w.y = -w.y; vW = w.xyz; w.x += sin(w.y * 17. + uT * 2.6) * .012 * min(1., -w.y * 2.); gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: `uniform vec4 uWet[${N}]; varying vec3 vCol; varying vec3 vW;
void main() {
  if (vW.y > 0.) discard; vec2 p = cameraPosition.xz + (vW.xz - cameraPosition.xz) * cameraPosition.y / (cameraPosition.y - vW.y); float a = 0.;
  for (int i = 0; i < ${N}; i++) { vec4 q = uWet[i]; if (q.z <= 0.) continue; vec2 d = (p - q.xy) / q.zw; float r = length(d); if (r > 1.4) continue; float w = atan(d.y, d.x); a = max(a, smoothstep(1.02, .82, r / (1. + .16 * sin(w * 3. + q.x) + .1 * sin(w * 5. + q.y * 2.)))); }
  a *= .62 * exp(vW.y * .55); if (a < .01) discard; gl_FragColor = vec4(vCol, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a = a;
}` });

export const Spiegel = {
  use(id) { list = (WET[id] || []).slice(0, N); wet.forEach((v, i) => list[i] ? v.set(...list[i]) : v.set(0, 0, 0, 0)); },
  mesh(geometry, skeleton) { const m = new THREE.SkinnedMesh(geometry, MAT); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.renderOrder = FLOOR + .2; m.visible = false; return m; },
  // on = Grafik nicht im Sparmodus. Nur wer in der Nähe einer Pfütze steht, wird gespiegelt
  update(views, time, on) { U.uT.value = time; for (const v of views) if (v?.mirror) { const p = v.root.position, h = 1.4 * v.tall; v.mirror.visible = on && !v.first && v.meshes[0]?.visible && list.some(([x, z, w, d]) => Math.abs(p.x - x) < w + h && Math.abs(p.z - z) < d + h); } },
};
