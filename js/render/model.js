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
  const G = { pel: [1 + fat * .34, 1 + fat * .34 + br * .14], sp: mid, ch, hd: [1, 1 + (L.face - .5) * .2 + fat * .1], sl: [arm, arm], sr: [arm, arm], el: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], er: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], handL: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], handR: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], hl: [leg, leg], hr: [leg, leg], kl: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], kr: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], al: [1, 1], ar: [1, 1], tail: [1, 1], wp: [1, 1] };
  const N = parts.reduce((a, p) => a + p.n, 0), T = parts.reduce((a, p) => a + p.tri.length, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mat = new Float32Array(N * 3), idx = new Uint8Array(N * 4), wei = new Float32Array(N * 4), tri = new Uint32Array(T);
  const pal = [null, lin(L.skin), lin(L.hair), lin(L.main), lin(L.second), lin(L.eye)], v = new THREE.Vector3(), l = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3().setFromMatrix4(toWp);
  let o = 0, t = 0; const side = { sl: -1, el: -1, handL: -1, sr: 1, er: 1, handR: 1, wp: weapon === 'bogen' ? -1 : 1 }, dirs = new Map(names.map(n => [n, new THREE.Matrix3().setFromMatrix4(B0[n])]));
  parts.forEach((p, k) => {
    const arms = paths[k].startsWith('w/'), head = paths[k].includes('/kopf'), ids = arms ? wrig.names : names;
    for (let i = 0; i < p.n; i++) {
      const a = i * 4, b = (o + i) * 3; v.set(p.lo[0] + p.pos[a] * p.sc[0], p.lo[1] + p.pos[a + 1] * p.sc[1], p.lo[2] + p.pos[a + 2] * p.sc[2]); q.set(p.nor[a], p.nor[a + 1], p.nor[a + 2]);
      let shade = 0, blush = 0;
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
        v.add(d);
      }
      pos[b] = v.x; pos[b + 1] = v.y; pos[b + 2] = v.z; q.normalize(); nor[b] = q.x; nor[b + 1] = q.y; nor[b + 2] = q.z;
      const z = p.mat[a + 3]; for (let c = 0; c < 3; c++) { const s = p.col[a + c] / 255; col[b + c] = z ? pal[z][c] * s / .502 : s ** 2.2; }
      if (z === 1) { if (blush) { col[b + 1] *= 1 - .28 * blush; col[b + 2] *= 1 - .3 * blush; } if (shade) for (let c = 0; c < 3; c++) col[b + c] += (pal[2][c] * .6 + col[b + c] * .25 - col[b + c]) * shade; }
      mat[b] = p.mat[a] / 255; mat[b + 1] = p.mat[a + 1] / 255; mat[b + 2] = p.mat[a + 2] / 255;
      for (let j = 0; j < 4; j++) { idx[(o + i) * 4 + j] = arms ? names.indexOf('wp') : p.idx[a + j]; wei[(o + i) * 4 + j] = arms ? (j ? 0 : 1) : p.w[a + j] / 255; }
    }
    for (let i = 0; i < p.tri.length; i++) tri[t++] = p.tri[i] + o; o += p.n;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wei, 4)); g.setIndex(new THREE.BufferAttribute(tri, 1));
  return { geometry: g, joints: J, inverses: names.map(n => B1[n].clone().invert()), names, tall: (fem ? .9 : .94) + L.tall * .15 };
}

// Ein Material für alles: Rauheit, Metall und Leuchten stehen in jedem Punkt der Figur.
export function fighterMaterial(glow) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .75 }); m.userData.glow = { value: new THREE.Color(glow) }; m.userData.pulse = { value: 1 };
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = m.userData.glow; s.uniforms.uPulse = m.userData.pulse;
    s.vertexShader = 'attribute vec3 aMat; varying vec3 vMat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;');
    s.fragmentShader = 'uniform vec3 uGlow; uniform float uPulse; varying vec3 vMat;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGlow * vMat.z * uPulse * 1.5; diffuseColor.rgb = mix(diffuseColor.rgb, uGlow * .4, vMat.z);');
  };
  return m;
}
