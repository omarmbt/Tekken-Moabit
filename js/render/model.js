// Setzt eine Figur aus den Teilen des Baukastens zusammen: lädt die Dateien, färbt sie ein und formt den Körper.
import * as THREE from 'three';

const BASE = 'assets/figuren/', files = new Map(), VERSION = new URL(import.meta.url).search;
const get = (path, kind) => { if (!files.has(path)) files.set(path, fetch(BASE + path + VERSION).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r[kind](); }).then(d => kind === 'json' ? d : decode(d)).catch(e => { files.delete(path); throw e; })); return files.get(path); };
function decode(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  const take = (T, len) => { const a = new T(buf, o, len); o += a.byteLength; return a; };
  return { n: h.n, lo: h.lo, sc: h.sc, pos: take(Uint16Array, h.n * 4), nor: take(Int8Array, h.n * 4), col: take(Uint8Array, h.n * 4), mat: take(Uint8Array, h.n * 4), idx: take(Uint8Array, h.n * 4), w: take(Uint8Array, h.n * 4), tri: take(h.n < 65536 ? Uint16Array : Uint32Array, h.t * 3) };
}

const HIDES_TOP = ['cap', 'muetze', 'strohhut', 'hijab'];
// Welche Teile braucht dieses Aussehen? weapon kann vom Kampf vorgegeben sein
export function partsOf(L, weapon = L.weapon) {
  const p = ['kopf' + L.smile, 'hals', weapon === 'box' ? 'boxhandschuhe' : 'haende', L.outfit];
  if (['klinge', 'berserker', 'kampfanzug', 'champion'].includes(L.outfit)) p.push('arme'); if (L.outfit === 'berserker' || (L.outfit === 'kampfanzug' && L.sex === 'm')) p.push('torso');
  if (L.hat !== 'hijab' && L.style !== 'glatze') {
    const top = !HIDES_TOP.includes(L.hat);
    if (L.style === 'locken') { if (top) p.push('locken'); else p.push('fade'); } else p.push(L.style);
    if (top && ['fade', 'wild', 'dutt'].includes(L.style)) p.push(L.style + '_oben'); if (['zopf', 'pferd'].includes(L.style)) p.push(L.style + '_hinten');
  }
  if (L.hat) p.push(L.hat); if (L.sex === 'm') { if (L.beard === 'kurz') p.push('bart_kurz'); if (L.beard === 'voll') p.push('bart_voll'); if (L.beard === 'schnurrbart') p.push('schnurrbart'); }
  if (weapon === 'bogen') p.push('koecher');
  const list = p.map(q => `${L.sex}/${q}.bin`); if (weapon !== 'box') list.push(`w/${weapon}.bin`); return list;
}

// ---- Gesicht: Regler aus dem Editor. p = Punkt am Kopf in Ruhe, t = Art (siehe aHead), Ergebnis = Verschiebung ----
const G2 = (v, w) => Math.exp(-(v / w) * (v / w)), SS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, EYE = [.0765, .1255, .0325];
function shapeHead(p, t, L, out) {
  const s = Math.sign(p.z) || 1, a = Math.abs(p.z), e = (L.eyes - .5) * .62, n = (L.nose - .5) * 2, c = (L.chin - .5) * 2, li = (L.lips - .5) * 2; out.set(0, 0, 0);
  const ex = p.x - EYE[0], ey = p.y - EYE[1], ez = a - EYE[2], w = t >= 3 ? 1 : p.x > .02 ? Math.exp(-(ex * ex * .5 + ey * ey + ez * ez) / .00075) : 0; out.x += ex * e * w * .7; out.y += ey * e * w; out.z += ez * e * w * s;
  if (t < 3) {
    const nw = G2(a, .017) * G2(p.y - .106, .024) * SS(.078, .096, p.x); out.x += .013 * n * nw; out.z += p.z * .75 * n * nw; out.y -= .004 * n * nw;
    const cw = SS(.064, .02, p.y) * SS(-.02, .05, p.x); out.y -= .015 * c * cw; out.x += .009 * c * cw; out.z += p.z * .3 * c * cw;
    const lw = G2(p.y - .0588, .0095) * SS(.036, .022, a) * SS(.07, .09, p.x); out.x += .0065 * li * lw; out.y += (p.y - .0588) * .95 * li * lw;
  }
}

const RAD = Math.PI / 180, eul = a => new THREE.Euler(...(a || [0, 0, 0]).map(v => v * RAD));
function matrices(rig, joints) { const M = {}; for (const n of rig.names) { const [par, pos] = joints[n], m = new THREE.Matrix4().makeRotationFromEuler(eul(rig.bind[n])).setPosition(...pos); M[n] = par ? new THREE.Matrix4().multiplyMatrices(M[par], m) : m; } return M; }

export async function loadModel(L, weapon = L.weapon) {
  const paths = partsOf(L, weapon), [rig, wrig, ...parts] = await Promise.all([get(L.sex + '/gelenke.json', 'json'), get('w/gelenke.json', 'json'), ...paths.map(p => get(p, 'arrayBuffer'))]);
  return { L, weapon, rig, wrig, parts, paths };
}
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// Baut Geometrie und Gelenke. Körperform: jeder Punkt wandert vom Knochen weg oder zu ihm hin, Kleidung macht automatisch mit.
export function assemble({ L, weapon, rig, wrig, parts, paths }) {
  const mu = L.muscle - .5, br = L.broad - .4, fat = L.fat - .15, fem = L.sex === 'f', J = structuredClone(rig.joints), sh = br * .062 + Math.max(0, mu) * .022 + fat * .012;
  J.sl[1][2] -= sh; J.sr[1][2] += sh; if (weapon === 'bogen') J.wp = ['handL', [0, -.088, .018]];
  const B0 = matrices(rig, rig.joints), B1 = matrices(rig, J), inv = {}, names = rig.names; for (const n of names) inv[n] = B0[n].clone().invert();
  const W0 = matrices(wrig, wrig.joints).wp.clone().invert(), toWp = new THREE.Matrix4().multiplyMatrices(B1.wp, W0);
  // Dicke je Knochen: [vorn/hinten, seitlich]
  const arm = 1 + mu * (fem ? .34 : .52) + fat * .28 + br * .12, leg = 1 + mu * .26 + fat * .34 + br * .1, ch = [1 + mu * .2 + fat * .26 + br * .1, 1 + br * .2 + mu * .12 + fat * .2], mid = [1 + fat * .72 + mu * .04, 1 + fat * .68 + br * .18];
  const G = { pel: [1 + fat * .34, 1 + fat * .34 + br * .14], sp: mid, ch, hd: [1, 1 + (L.face - .5) * .36 + fat * .1], sl: [arm, arm], sr: [arm, arm], el: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], er: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], handL: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], handR: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], hl: [leg, leg], hr: [leg, leg], kl: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], kr: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], al: [1, 1], ar: [1, 1], tail: [1, 1], wp: [1, 1] };
  const N = parts.reduce((a, p) => a + p.n, 0), T = parts.reduce((a, p) => a + p.tri.length, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mat = new Float32Array(N * 3), headA = new Float32Array(N * 4), hv = new THREE.Vector3(), idx = new Uint8Array(N * 4), wei = new Float32Array(N * 4), tri = new Uint32Array(T);
  const pal = [null, lin(L.skin), lin(L.hair), lin(L.main), lin(L.second), lin(L.eye)], v = new THREE.Vector3(), l = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3().setFromMatrix4(toWp);
  let o = 0, t = 0; const side = { sl: -1, el: -1, handL: -1, sr: 1, er: 1, handR: 1, wp: weapon === 'bogen' ? -1 : 1 }, dirs = new Map(names.map(n => [n, new THREE.Matrix3().setFromMatrix4(B0[n])]));
  parts.forEach((p, k) => {
    const arms = paths[k].startsWith('w/'), head = paths[k].includes('/kopf'), beard = paths[k].includes('bart'), ids = arms ? wrig.names : names;
    for (let i = 0; i < p.n; i++) {
      const a = i * 4, b = (o + i) * 3; v.set(p.lo[0] + p.pos[a] * p.sc[0], p.lo[1] + p.pos[a + 1] * p.sc[1], p.lo[2] + p.pos[a + 2] * p.sc[2]); q.set(p.nor[a], p.nor[a + 1], p.nor[a + 2]);
      let shade = 0, blush = 0, kind = 0;
      if (head || beard) { // Art des Punkts: 1 Haut, 2 Braue, 3 Auge, 4 Lid
        l.copy(v).applyMatrix4(inv.hd); const z = p.mat[a + 3], near = Math.hypot(l.x - EYE[0], l.y - EYE[1], Math.abs(l.z) - EYE[2]) < .0235; kind = beard ? 1 : p.mat[a + 2] > 4 ? 5 : p.mat[a + 2] > 0 ? 4 : z === 5 || z === 0 && near ? 3 : z === 2 ? 2 : 1; const h = (o + i) * 4; headA[h] = l.x; headA[h + 1] = l.y; headA[h + 2] = l.z; headA[h + 3] = kind; shapeHead(l, kind, L, hv);
      }
      if (arms) { v.applyMatrix4(toWp); q.applyMatrix3(nm); }
      else {
        d.set(0, 0, 0);
        for (let j = 0; j < 4; j++) {
          const w = p.w[a + j] / 255; if (!w) continue; const n = ids[p.idx[a + j]], g = G[n]; l.copy(v).applyMatrix4(inv[n]);
          if (head && n === 'hd') { // Wangen, Nase und Bartschatten
            const f = l.x; blush = Math.exp(-(((f - .085) / .03) ** 2 + ((Math.abs(l.z) - .042) / .02) ** 2 + ((l.y - .088) / .02) ** 2)) * .5 + Math.exp(-(((f - .115) / .015) ** 2 + (l.z / .016) ** 2 + ((l.y - .098) / .014) ** 2)) * .5;
            if (L.beard && L.beard !== 'schnurrbart') shade = Math.max(0, Math.min(1, (.079 - l.y + Math.max(0, .03 - f) * 1.3) / .014)) * (l.y > -.02 ? .5 : 0) * (f > -.03 ? 1 : 0);
          }
          let bx = l.x * (g[0] - 1), bz = l.z * (g[1] - 1); if ((n === 'sp' || n === 'pel' || n === 'ch') && fat > 0) { const u = (v.y - 1.08) / .15; bx += Math.max(0, l.x) * fat * 1.05 * Math.exp(-u * u); }
          l.set(bx, 0, bz).applyMatrix3(dirs.get(n)); d.addScaledVector(l, w); if (side[n]) d.z += side[n] * sh * w; else if (n === 'ch') d.z += Math.sign(v.z) * Math.min(1, Math.abs(v.z) / .2) * sh * .55 * w;
        }
        v.add(d); if (kind) v.add(hv);
      }
      pos[b] = v.x; pos[b + 1] = v.y; pos[b + 2] = v.z; q.normalize(); nor[b] = q.x; nor[b + 1] = q.y; nor[b + 2] = q.z;
      const z = p.mat[a + 3]; for (let c = 0; c < 3; c++) { const s = p.col[a + c] / 255; col[b + c] = z ? pal[z][c] * s / .502 : s ** 2.2; }
      if (z === 1) { if (blush) { col[b + 1] *= 1 - .28 * blush; col[b + 2] *= 1 - .3 * blush; } if (shade) for (let c = 0; c < 3; c++) col[b + c] += (pal[2][c] * .6 + col[b + c] * .25 - col[b + c]) * shade; }
      mat[b] = p.mat[a] / 255; mat[b + 1] = p.mat[a + 1] / 255; mat[b + 2] = p.mat[a + 2] / 255;
      for (let j = 0; j < 4; j++) { idx[(o + i) * 4 + j] = arms ? names.indexOf('wp') : p.idx[a + j]; wei[(o + i) * 4 + j] = arms ? (j ? 0 : 1) : p.w[a + j] / 255; }
    }
    for (let i = 0; i < p.tri.length; i++) tri[t++] = p.tri[i] + o; o += p.n;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aHead', new THREE.BufferAttribute(headA, 4)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wei, 4)); g.setIndex(new THREE.BufferAttribute(tri, 1));
  return { geometry: g, joints: J, inverses: names.map(n => B1[n].clone().invert()), names, tall: (fem ? .9 : .94) + L.tall * .15 };
}

// Ein Material für alles: Rauheit, Metall und Leuchten stehen in jedem Punkt der Figur.
export function fighterMaterial(glow) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .75 }); m.userData.glow = { value: new THREE.Color(glow) }; m.userData.pulse = { value: 1 };
  m.userData.face = { value: new THREE.Vector4() }; m.userData.mouth = { value: new THREE.Vector4(0, .0215, 0, 1) }; // face: böse, Schmerz, Augen zu, Mund auf | mouth: Mundwinkel, Mundbreite, Zähne zusammen, Augengröße
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = m.userData.glow; s.uniforms.uPulse = m.userData.pulse; s.uniforms.uFace = m.userData.face; s.uniforms.uMouth = m.userData.mouth;
    s.vertexShader = 'attribute vec3 aMat; attribute vec4 aHead; varying vec3 vMat; varying vec4 vHead; uniform vec4 uFace, uMouth;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vMat = aMat; vHead = aHead;
if (aHead.w > .5) { // Mimik: Brauen, Lider, Kiefer
  vec3 p = aHead.xyz, o = vec3(0.); float s = p.z < 0. ? -1. : 1., a = abs(p.z), ang = uFace.x, pain = uFace.y, cl = uFace.z, op = uFace.w;
  if (aHead.w < 2.5) {
    float br = aHead.w > 1.5 ? 1. : .75 * exp(-pow((p.y - .149) / .013, 2.)) * smoothstep(.0, .05, p.x), inn = 1. - smoothstep(.010, .048, a);
    o.y += br * (ang * (-.0105 * inn + .0045 * (1. - inn)) + pain * (-.0085 + .007 * inn)); o.z -= s * br * .0032 * inn * max(ang, pain); o.x += br * .0022 * inn * ang;
  }
  if (aHead.w < 1.5) {
    float mz = uMouth.y, mid = .0588 + uMouth.x * pow(min(a / mz, 1.2), 2.), out_ = smoothstep(mz * .72, mz * 1.5, a), band = .003 + .03 * out_, jw = (1. - smoothstep(mid - band, mid, p.y)) * smoothstep(-.035, .03, p.x) * (1. - .35 * out_) * smoothstep(-.03, .012, p.y);
    o.y -= jw * op * .03 * clamp((p.x + .02) / .12, 0., 1.); o.x -= jw * op * .010; float up = exp(-pow((p.y - mid - .006) / .007, 2.)) * step(mid, p.y) * (1. - out_) * smoothstep(.06, .09, p.x); o.y += up * op * .0045;
    float co = exp(-pow((a - mz) / .009, 2.) - pow((p.y - mid) / .01, 2.)) * smoothstep(.05, .08, p.x); o.y -= co * (ang * .0042 + pain * .003); o.z += s * co * .004 * uMouth.z * op; o.y += .0045 * pain * exp(-pow((p.y - .092) / .014, 2.) - pow((a - .042) / .016, 2.)); o.x += .003 * pain * exp(-pow((p.y - .092) / .014, 2.) - pow((a - .042) / .016, 2.));
  }
  if (aHead.w > 3.5 && aHead.w < 4.5) { // Lider drehen sich um den Augapfel, innen bei Wut stärker
    vec2 q = p.xy - vec2(.0765, .1255); float in_ = clamp(.5 - (a - .0325) / .028, 0., 1.), t = q.y > 0. ? -(cl * .80 + ang * (1. - cl) * (.10 + .30 * in_)) : cl * .24 + ang * .05; float c = cos(t), n = sin(t); o.xy += (vec2(q.x * c - q.y * n, q.x * n + q.y * c) - q) * uMouth.w;
  }
  transformed += o;
}`);
    s.fragmentShader = 'uniform vec3 uGlow; uniform float uPulse; uniform vec4 uFace, uMouth; varying vec3 vMat; varying vec4 vHead;\nfloat seg(vec2 p, vec2 a, vec2 b) { vec2 q = b - a; return length(p - a - q * clamp(dot(p - a, q) / dot(q, q), 0., 1.)); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float shine = 0., hr = 1.;
if (vHead.w > .5) {
  vec3 p = vHead.xyz; float a = abs(p.z), ang = uFace.x, pain = uFace.y, op = uFace.w; vec3 col = diffuseColor.rgb;
  if (vHead.w < 1.5) {
    float mz = uMouth.y, mid = .0588 + uMouth.x * pow(min(a / mz, 1.2), 2.), front = smoothstep(.02, .05, p.x);
    float fr = smoothstep(.0014, .0004, abs(a - .0052 - (p.y - .146) * .14)) * smoothstep(.130, .138, p.y) * smoothstep(.166, .154, p.y); col *= 1. - .62 * fr * front * max(ang, pain * .8);
    float wr = smoothstep(.0011, .0003, abs(fract((p.y - .118) * 150.) - .5) / 150.) * step(.119, p.y) * step(p.y, .136) * step(a, .010); col *= 1. - .4 * wr * front * pain;
    float na = smoothstep(.0016, .0004, seg(vec2(a, p.y), vec2(.0185, .094), vec2(.0335, .064))); col *= 1. - na * front * (.10 + .42 * max(op, pain) + .16 * ang);
    float cr = smoothstep(.0013, .0004, abs(length(vec2(a - .0325, p.y - .1275) * vec2(.82, 1.)) - .0205)) * step(p.y, .1215); col *= 1. - .34 * cr * front * (.25 + .75 * pain);
    float cr2 = min(seg(vec2(a, p.y), vec2(.051, .128), vec2(.060, .133)), seg(vec2(a, p.y), vec2(.051, .125), vec2(.061, .1235))); col *= 1. - .5 * smoothstep(.0012, .0003, cr2) * pain;
    float u = (mid - p.y) / .003; if (op > .03 && u > 0. && u < 1. && a < mz * .98 && p.x > .05) discard; // offener Mund: Blick auf die Mundhöhle
  } else if (vHead.w > 4.5) { // Mundhöhle mit Zähnen und Zunge
    float mz = uMouth.y, mid = .0588 + uMouth.x * pow(min(a / mz, 1.2), 2.), lo = mid - op * .026, cl = uMouth.z, gap = smoothstep(.0006, .0002, abs(fract(a * 165. + .5) - .5) / 165.);
    float top = mix(mid - .0062, (mid + lo) * .5 + .0004, cl), bot = mix(lo + .0042, (mid + lo) * .5 - .0004, cl); float th = max(smoothstep(top - .0004, top + .0002, p.y), smoothstep(bot + .0004, bot - .0002, p.y));
    col = mix(mix(vec3(.10, .008, .014), vec3(.50, .09, .10), smoothstep(lo + .013, lo + .009, p.y + a * .25)), vec3(.95, .92, .86) * (1. - .22 * gap) * (1. - .45 * smoothstep(mz * .55, mz, a)), th);
  } else if (vHead.w > 2.5 && vHead.w < 3.5) { // Auge: Schatten vom Lid, Glanzpunkte, Ring um die Iris
    vec2 e = vec2(a - .0325, p.y - .1255); float r = length(e); col *= 1. - .5 * smoothstep(.0005, .0085, e.y); if (r < .0118 && p.x > .085) { col *= .78 + .5 * smoothstep(.002, -.007, e.y); col = mix(col, vec3(.01), smoothstep(.0080, .0093, r) * smoothstep(.0118, .0108, r) * .85); }
    vec2 g = vec2(p.z - (p.z < 0. ? -.0325 : .0325), e.y); shine = max(smoothstep(.0031, .0023, length(g - vec2(-.0032, .0036))), .8 * smoothstep(.0016, .0011, length(g - vec2(.0034, -.0030)))) * step(.085, p.x);
  }
  diffuseColor.rgb = col;
}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x * hr;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGlow * vMat.z * uPulse * 1.5 * step(.1, vMat.z) + vec3(shine * .95); diffuseColor.rgb = mix(diffuseColor.rgb, uGlow * .4, vMat.z * step(.1, vMat.z));');
  };
  return m;
}
