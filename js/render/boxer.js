// Der Boxer: fertige Figur mit eigenem Netz und eigenen Bildern.
// Er bekommt dasselbe Skelett wie alle anderen, nur mit seinen eigenen Maßen. Deshalb gelten für ihn alle Bewegungen des Spiels.
import * as THREE from 'three';
const BASE = 'assets/figuren/boxer/', V = new URL(import.meta.url).search, NAMES = ['pel', 'sp', 'ch', 'hd', 'tail', 'sl', 'el', 'handL', 'sr', 'er', 'handR', 'hl', 'kl', 'al', 'hr', 'kr', 'ar', 'wp'];
let ready = null; const image = f => new THREE.TextureLoader().loadAsync(BASE + f + V).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; });
export const loadBoxer = () => ready ||= Promise.all([fetch(BASE + 'boxer.dat' + V).then(r => { if (!r.ok) throw new Error('boxer ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); /* gepackt, ein Drittel der Größe */ }), image('atlas.webp'), image('haar.webp')]).then(([b, map, hair]) => ({ ...build(b), map, hair })).catch(e => { ready = null; throw e; });
const turn = p => new THREE.Vector3(p[2], p[1], -p[0]); // Datei blickt nach +Z, das Spiel nach +X
function build(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = Object.fromEntries(Object.entries(H.bones).map(([k, p]) => [k, turn(p)]));
  // Weltlage der Gelenke in Ruhe: Ort und Richtung. Glieder zeigen im Spiel nach -y, gebeugt wird um z.
  const at = { pel: new THREE.Vector3((B.LeftUpLeg.x + B.RightUpLeg.x) / 2, B.Hips.y, 0), sp: B.Spine, ch: B.Spine2, hd: B.Neck.clone().lerp(B.Head, .5) }, rot = {}, I = new THREE.Quaternion(), frame = (d, x) => { const Y = d.clone().normalize().negate(), X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(), Z = X.clone().cross(Y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
  for (const k of ['pel', 'sp', 'ch', 'hd']) rot[k] = I; at.tail = at.hd.clone(); rot.tail = I; const len = {};
  for (const [S, s] of [['Left', 'l'], ['Right', 'r']]) {
    const A = B[S + 'Arm'], E = B[S + 'ForeArm'], W = B[S + 'Hand'], up = E.clone().sub(A), fo = W.clone().sub(E), hand = 'hand' + s.toUpperCase(); at['s' + s] = A; at['e' + s] = E; at[hand] = W; rot['s' + s] = frame(up, fo); const x = new THREE.Vector3(1, 0, 0).applyQuaternion(rot['s' + s]); rot['e' + s] = frame(fo, x.addScaledVector(up.clone().normalize(), -.75)); rot[hand] = rot['e' + s];
    const L = B[S + 'UpLeg'], K = B[S + 'Leg'], F = B[S + 'Foot'], T = B[S + 'ToeBase'], front = new THREE.Vector3(T.x - F.x, 0, T.z - F.z).normalize(), th = K.clone().sub(L), sh = F.clone().sub(K); at['h' + s] = L; at['k' + s] = K; at['a' + s] = F; rot['h' + s] = frame(th, front); rot['k' + s] = frame(sh, front); rot['a' + s] = frame(new THREE.Vector3(0, -1, 0), front);
    Object.assign(len, { up: up.length(), fore: fo.length(), thigh: th.length(), shin: sh.length(), ankle: F.y + .0135 });
  }
  const PAR = { sp: 'pel', ch: 'sp', hd: 'ch', tail: 'hd', sl: 'ch', el: 'sl', handL: 'el', sr: 'ch', er: 'sr', handR: 'er', hl: 'pel', kl: 'hl', al: 'kl', hr: 'pel', kr: 'hr', ar: 'kr' }, joints = { pel: [null, at.pel.toArray()], wp: ['handR', [0, -.1, -.01]] }, inverses = [];
  for (const k in PAR) joints[k] = [PAR[k], at[k].clone().sub(at[PAR[k]]).applyQuaternion(rot[PAR[k]].clone().invert()).toArray()];
  at.wp = new THREE.Vector3(...joints.wp[1]).applyQuaternion(rot.handR).add(at.handR); rot.wp = rot.handR; const one = new THREE.Vector3(1, 1, 1); for (const k of NAMES) inverses.push(new THREE.Matrix4().compose(at[k], rot[k], one).invert());
  let o = 4 + n; const geo = H.groups.map(g => {
    const N = g.n, take = (T, l) => { const a = new T(buf, o, l); o += a.byteLength; return a; }, P = take(Uint16Array, N * 4), Q = take(Int8Array, N * 4), U = take(Uint16Array, N * 2), ix = take(Uint8Array, N * 4), we = take(Uint8Array, N * 4), mt = take(Uint8Array, N * 4), tri = take(Uint32Array, g.t * 3), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3).fill(1), mat = new Float32Array(N * 3), head = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const a = i * 4, b = i * 3, x = g.lo[0] + P[a] * g.sc[0], y = g.lo[1] + P[a + 1] * g.sc[1], z = g.lo[2] + P[a + 2] * g.sc[2]; pos[b] = head[a] = z; pos[b + 1] = head[a + 1] = y; pos[b + 2] = head[a + 2] = -x; nor[b] = Q[a + 2] / 127; nor[b + 1] = Q[a + 1] / 127; nor[b + 2] = -Q[a] / 127; mat[b] = mt[a] / 255; head[a + 3] = mt[a + 1]; }
    const q = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aMat', mat, 3], ['aHead', head, 4]]) q.setAttribute(k, new THREE.BufferAttribute(a, s)); q.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); q.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(ix, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(we, 4, true)); q.setIndex(new THREE.BufferAttribute(tri, 1)); return q;
  });
  { // Locken von beiden Seiten: Rückseiten als eigene Dreiecke, damit das Material dasselbe bleibt wie bei allen Figuren
    const h = geo[1], N = h.attributes.position.count, t = h.index.array, T = new Uint32Array(t.length * 2); for (const k in h.attributes) { const a = h.attributes[k], q = new a.array.constructor(a.array.length * 2); q.set(a.array); q.set(k === 'normal' ? a.array.map(v => -v) : a.array, a.array.length); h.setAttribute(k, new THREE.BufferAttribute(q, a.itemSize, a.normalized)); }
    T.set(t); for (let i = 0; i < t.length; i += 3) { T[t.length + i] = t[i] + N; T[t.length + i + 1] = t[i + 2] + N; T[t.length + i + 2] = t[i + 1] + N; } h.setIndex(new THREE.BufferAttribute(T, 1));
  }
  return { names: NAMES, joints, inverses, geometry: geo[0], hairGeo: geo[1], left: new THREE.Matrix4().compose(at.handL, rot.handL, one), tall: 1, len };
}
