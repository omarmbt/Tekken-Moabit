// Werkzeuge zum Bauen von Formen im Code: viele Teile werden zu einer Form mit Farben pro Punkt verschmolzen.
import * as THREE from 'three';

const grad = new THREE.DataTexture(new Uint8Array([105, 175, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;

export const toon = (opts = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, ...opts });

export function outlineMaterial(width = .013, color = '#14101c', extra = {}) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, ...extra });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'outline' + width;
  return m;
}

// Weiche Form zwischen Kugel (p=1) und Quader (p klein)
export function blob(w, h, d, p = .6, seg = 16) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .75)), a = g.attributes.position;
  const f = v => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i < a.count; i++) a.setXYZ(i, f(a.getX(i)) * w / 2, f(a.getY(i)) * h / 2, f(a.getZ(i)) * d / 2);
  const n = g.attributes.normal, q = 2 / p - 1;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i) * 2 / w, y = a.getY(i) * 2 / h, z = a.getZ(i) * 2 / d, k = v => Math.sign(v) * Math.pow(Math.abs(v), q);
    const v = new THREE.Vector3(k(x) / w, k(y) / h, k(z) / d).normalize(); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
// Arm- oder Beinstück von (0,0,0) nach unten, mit runden Enden
export function limb(r1, r2, len, bulge = 0, seg = 14) {
  const pts = [];
  for (let i = 0; i <= 5; i++) { const t = -Math.PI / 2 + i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(t) * r2, -len + Math.sin(t) * r2)); }
  pts.push(new THREE.Vector2((r1 + r2) / 2 + bulge, -len * .45));
  for (let i = 0; i <= 5; i++) { const t = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0, Math.cos(t) * r1), Math.sin(t) * r1)); }
  return new THREE.LatheGeometry(pts, seg);
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
export const torus = (r, t, a = 20) => new THREE.TorusGeometry(r, t, 6, a);

// parts: [form, farbe, [x,y,z], [rx,ry,rz] in Grad, größe]
export function merge(parts) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const [geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    m.compose(new THREE.Vector3(...pos), q.setFromEuler(e.set(...rot.map(THREE.MathUtils.degToRad))), new THREE.Vector3(...s));
    g.applyMatrix4(m);
    const a = g.attributes; c.set(color);
    for (let i = 0; i < a.position.count; i++) {
      P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); C.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

export function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
