// Setzt eine Figur aus den Teilen des Baukastens zusammen: lädt die Dateien, färbt sie ein und formt den Körper.
import { hole } from './datei.js';
import * as THREE from 'three';
import { HAUT } from './build.js';
import { OPTIONS } from '../data/looks.js';
import { LEER, wappenBild, wappenNr } from './wappen.js';
import { loadBoxer } from './boxer.js';
import { partsOf } from '../data/teile.js';
const HAIR = /^(fade|wild|locken|zopf|pferd|dutt|lang)/;
const BASE = 'assets/figuren/', files = new Map(), VERSION = new URL(import.meta.url).search;
const get = (path, kind) => { if (!files.has(path)) files.set(path, hole(BASE + path + VERSION).then(d => kind === 'json' ? JSON.parse(new TextDecoder().decode(d)) : decode(d)).catch(e => { files.delete(path); throw e; })); return files.get(path); };
function decode(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  const take = (T, len) => { const a = new T(buf, o, len); o += a.byteLength; return a; };
  return { f: h.f, n: h.n, lo: h.lo, sc: h.sc, pos: take(Uint16Array, h.n * 4), nor: take(Int8Array, h.n * 4), col: take(Uint8Array, h.n * 4), mat: take(Uint8Array, h.n * 4), idx: take(Uint8Array, h.n * 4), w: take(Uint8Array, h.n * 4), tri: take(h.n < 65536 ? Uint16Array : Uint32Array, h.t * 3) };
}


// ---- Gesicht: Regler aus dem Editor. p = Punkt am Kopf in Ruhe, t = Art (siehe aHead), Ergebnis = Verschiebung ----
const G2 = (v, w) => Math.exp(-(v / w) * (v / w)), SS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function shapeHead(p, L, out) {
  const a = Math.abs(p.z), n = (L.nose - .5) * 2, c = (L.chin - .5) * 2, li = (L.lips - .5) * 2; out.set(0, 0, 0);
  const nw = G2(a, .016) * G2(p.y - .1, .024) * SS(.082, .098, p.x); out.x += .012 * n * nw; out.z += p.z * .7 * n * nw; out.y -= .004 * n * nw;
  const cw = SS(.06, .02, p.y) * SS(-.02, .05, p.x); out.y -= .013 * c * cw; out.x += .008 * c * cw; out.z += p.z * .34 * c * cw;
  const lw = G2(p.y - .0588, .0095) * SS(.03, .016, a) * SS(.075, .092, p.x); out.x += .0045 * li * lw; out.y += (p.y - .0588) * .7 * li * lw;
}

const RAD = Math.PI / 180, eul = a => new THREE.Euler(...(a || [0, 0, 0]).map(v => v * RAD));
function matrices(rig, joints) { const M = {}; for (const n of rig.names) { const [par, pos] = joints[n], m = new THREE.Matrix4().makeRotationFromEuler(eul(rig.bind[n])).setPosition(...pos); M[n] = par ? new THREE.Matrix4().multiplyMatrices(M[par], m) : m; } return M; }

export async function loadModel(L, weapon = L.weapon, ohne = false) {
  if (L.figur === 'boxer') return { L, weapon, boxer: await loadBoxer() };
  const paths = partsOf(L, weapon, ohne), [rig, wrig, ...parts] = await Promise.all([get(L.sex + '/gelenke.json', 'json'), get('w/gelenke.json', 'json'), ...paths.map(p => get(p, 'arrayBuffer'))]);
  return { L, weapon, rig, wrig, parts, paths };
}
// Einzelne Waffe, die man im Kampf aufhebt. bind = Lage des Waffengelenks in der Grundhaltung (fehlt = lose auf dem Boden)
export async function loadWeapon(kind, L, bind, wp = 0) {
  const [wrig, p] = await Promise.all([get('w/gelenke.json', 'json'), get(`w/${kind}.bin`, 'arrayBuffer')]), M = matrices(wrig, wrig.joints).wp.clone().invert(); if (bind) M.premultiply(bind);
  const pal = [null, lin(L?.skin || '#c98d63'), lin('#201814'), lin(L?.main || '#8a1f26'), lin(L?.second || '#26222c'), lin('#3a2212')], nm = new THREE.Matrix3().setFromMatrix4(M), v = new THREE.Vector3(), N = p.n, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mat = new Float32Array(N * 3), head = new Float32Array(N * 4), idx = new Uint8Array(N * 4).fill(wp), wei = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const a = i * 4, b = i * 3, z = p.mat[a + 3]; v.set(p.lo[0] + p.pos[a] * p.sc[0], p.lo[1] + p.pos[a + 1] * p.sc[1], p.lo[2] + p.pos[a + 2] * p.sc[2]); head[a] = v.x; head[a + 1] = v.y; head[a + 2] = v.z; head[a + 3] = 14; v.applyMatrix4(M).toArray(pos, b); v.set(p.nor[a], p.nor[a + 1], p.nor[a + 2]).applyMatrix3(nm).normalize().toArray(nor, b); for (let c = 0; c < 3; c++) { const q = p.col[a + c] / 255; col[b + c] = z ? pal[z][c] * q / .502 : q ** 2.2; mat[b + c] = p.mat[a + c] / 255; } wei[a] = 1; }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aMat', mat, 3], ['aHead', head, 4], ['skinWeight', wei, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(idx, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(p.tri), 1)); return g;
}
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// Muskeln und Proportionen nach der menschlichen Anatomie, über die Grundform gelegt. Je Knochen eine Liste:
// [Höhe am Knochen, Länge, Stärke beim Mann, Stärke bei der Frau, vorn/hinten, seitlich]. Stärke = Anteil der Dicke, > 0 Muskelbauch, < 0 Einschnürung (Gelenk, Sehne).
// vorn/hinten: 1 nur vorn, -1 nur hinten, 0 rundum. seitlich: 1 nur außen, -1 nur innen.
const ARM = [[-.035, .07, .11, .06, 0, 1], [-.105, .028, -.07, -.03, 0, 1], [-.165, .055, .16, .05, 1, 0], [-.125, .06, .17, .06, -1, 0], [-.265, .035, -.09, -.05, 0, 0]], FOREARM = [[-.06, .05, .17, .07, 0, 0], [-.1, .06, .07, .02, 0, 1], [-.225, .05, -.1, -.1, 0, 0]];
const THIGH = [[-.16, .1, .1, .06, 1, 0], [-.12, .1, .05, .07, 0, 1], [-.2, .1, .1, .06, -1, 0], [-.335, .04, .08, .02, 1, -1], [-.41, .035, -.08, -.07, 0, 0]], SHIN = [[-.115, .06, .2, .14, -1, 0], [-.1, .05, .07, .04, 0, 0], [-.3, .08, -.1, -.12, 0, 0]];
const MUSKELN = { sl: ARM, sr: ARM, el: FOREARM, er: FOREARM, hl: THIGH, hr: THIGH, kl: SHIN, kr: SHIN,
  ch: [[.13, .05, .09, 0, 1, 0], [.12, .08, .07, .0, 0, 1], [.1, .08, .05, .02, -1, 0], [-.02, .05, -.05, -.05, 0, 1]], sp: [[.07, .08, -.05, -.09, 0, 1], [.06, .08, -.03, -.05, 0, 0]], pel: [[.0, .07, -.03, .07, 0, 1], [-.06, .06, .06, .09, -1, 0]] };
const mk = [1, 1, 0]; // Dicke vorn/hinten, seitlich und wie schnell sie sich längs ändert (für das Licht)
function muskel(n, l, fem, kraft, aussen) {
  mk[0] = 1; mk[2] = 0; const M = MUSKELN[n]; if (!M) return mk; const r = Math.hypot(l.x, l.z) || 1e-5, cx = l.x / r, cz = l.z / r * (n === 'ch' || n === 'sp' || n === 'pel' ? Math.sign(l.z) : aussen);
  for (const m of M) { const u = (l.y - m[0]) / m[1]; if (u > 2.4 || u < -2.4) continue; let a = m[2 + fem]; if (a > 0) a *= kraft; const c = m[4] * cx + m[5] * cz, w = m[4] || m[5] ? Math.max(0, c / Math.hypot(m[4], m[5])) ** 1.5 : 1, g = a * w * Math.exp(-u * u); mk[0] += g; mk[2] -= g * 2 * u / m[1] * r; } return mk;
}

// Baut Geometrie und Gelenke. Körperform: jeder Punkt wandert vom Knochen weg oder zu ihm hin, Kleidung macht automatisch mit.
export function assemble({ L, weapon, rig, wrig, parts, paths, boxer }) {
  if (boxer) {
    const g = boxer.geometry, A = g.attributes, I = boxer.index ||= [[0, 0], [.011, .011], [.036, .036, 1]].map(q => cluster(A.position.array, A.normal.array, A.aHead.array, A.aMat.array, g.index.array, ...q.slice(0, 2), q[2], A.uv.array)); // Stufen nur einmal rechnen
    const c = k => { const q = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(A)) q.setAttribute(n, a); q.setIndex(new THREE.BufferAttribute(I[k], 1)); return q; }; let { joints, inverses } = boxer;
    if (weapon === 'bogen') { const at = [0, -.088, .018]; joints = { ...joints, wp: ['handL', at] }; inverses = [...inverses]; inverses[boxer.names.indexOf('wp')] = boxer.left.clone().multiply(new THREE.Matrix4().makeTranslation(...at)).invert(); }
    return { ...boxer, joints, inverses, wpR: boxer.joints.wp, geometry: c(0), far: c(1), low: c(2), hairGeo: boxer.hairGeo.clone() };
  }
  const fit = L.fit || 0 /* Training */, mu = L.muscle - .5 + fit * .12, br = L.broad - .4, fat = L.fat - .15, fem = L.sex === 'f', J = structuredClone(rig.joints), sh = br * .062 + Math.max(0, mu) * .022 + fat * .012;
  J.sl[1][2] -= sh; J.sr[1][2] += sh; if (weapon === 'bogen') J.wp = ['handL', [0, -.088, .018]];
  const B0 = matrices(rig, rig.joints), B1 = matrices(rig, J), inv = {}, names = rig.names; for (const n of names) inv[n] = B0[n].clone().invert();
  const W0 = matrices(wrig, wrig.joints).wp.clone().invert(), toWp = new THREE.Matrix4().multiplyMatrices(B1.wp, W0);
  // Dicke je Knochen: [vorn/hinten, seitlich]
  const arm = 1 + mu * (fem ? .34 : .52) + fat * .28 + br * .12, leg = 1 + mu * .26 + fat * .34 + br * .1, ch = [1 + mu * .2 + fat * .26 + br * .1, 1 + br * .2 + mu * .12 + fat * .2], mid = [1 + fat * .72 + mu * .04, 1 + fat * .68 + br * .18];
  const G = { pel: [1 + fat * .34, 1 + fat * .34 + br * .14], sp: mid, ch, hd: [1, 1 + (L.face - .5) * .36 + fat * .1], sl: [arm, arm], sr: [arm, arm], el: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], er: [1 + (arm - 1) * .8, 1 + (arm - 1) * .8], handL: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], handR: [1 + (arm - 1) * .3, 1 + (arm - 1) * .3], hl: [leg, leg], hr: [leg, leg], kl: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], kr: [1 + (leg - 1) * .7, 1 + (leg - 1) * .7], al: [1, 1], ar: [1, 1], tail: [1, 1], wp: [1, 1] };
  const N = parts.reduce((a, p) => a + p.n, 0), T = parts.reduce((a, p) => a + p.tri.length, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mat = new Float32Array(N * 3), headA = new Float32Array(N * 4), hv = new THREE.Vector3(), idx = new Uint8Array(N * 4), wei = new Float32Array(N * 4), tri = new Uint32Array(T);
  const grund = [null, lin(L.skin), lin(L.hair), lin(L.main), lin(L.second), lin(L.eye)], v = new THREE.Vector3(), l = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3().setFromMatrix4(toWp);
  const kraft = .55 + L.muscle * .9 + fit * .9, mn = new THREE.Vector3(); let o = 0, t = 0; const side = { sl: -1, el: -1, handL: -1, sr: 1, er: 1, handR: 1, wp: weapon === 'bogen' ? -1 : 1 }, dirs = new Map(names.map(n => [n, new THREE.Matrix3().setFromMatrix4(B0[n])]));
  parts.forEach((p, k) => {
    const stueck = /_([ohs])\.bin$/.exec(paths[k])?.[1], eigen = stueck && L['f' + stueck], pal = [...grund, lin(eigen || p.f || L.main)]; if (eigen) pal[3] = pal[6]; // Farbe je Stück
    const arms = paths[k].startsWith('w/'), head = paths[k].includes('/kopf'), beard = paths[k].includes('bart'), name = paths[k].split('/')[1].slice(0, -4), code = arms ? 14 : ['arme', 'torso', 'hals', 'haende'].includes(name) ? 12 : HAIR.test(name) ? 13 : 10, ids = arms ? wrig.names : names;
    for (let i = 0; i < p.n; i++) {
      const a = i * 4, b = (o + i) * 3; v.set(p.lo[0] + p.pos[a] * p.sc[0], p.lo[1] + p.pos[a + 1] * p.sc[1], p.lo[2] + p.pos[a + 2] * p.sc[2]); q.set(p.nor[a], p.nor[a + 1], p.nor[a + 2]);
      let shade = 0, blush = 0, kind = 0;
      if (head || beard) { // Art des Punkts: 1 Haut, 2 Bart, 5 Mundhöhle
        l.copy(v).applyMatrix4(inv.hd); kind = !beard && p.mat[a + 2] > 4 ? 5 : 1; const h = (o + i) * 4; headA[h] = l.x; headA[h + 1] = l.y; headA[h + 2] = l.z; headA[h + 3] = beard ? 2 : kind; shapeHead(l, L, hv);
      }
      if (!kind) { const h = (o + i) * 4; headA[h] = v.x; headA[h + 1] = v.y; headA[h + 2] = v.z; const z = p.mat[a + 3]; headA[h + 3] = code === 10 && z === 1 ? 12 : (stueck === 'o' || stueck === 'h') && (z === 3 || z === 6) ? 10.05 + .25 * Math.min(1.6, (p.col[a] + p.col[a + 1] + p.col[a + 2]) / 384) : code; /* 12 = nackte Haut in einem Outfit, 10.05 und mehr = einfärbbarer Stoff mit seiner Helligkeit, darauf kommt das Muster */ }
      if (arms) { v.applyMatrix4(toWp); q.applyMatrix3(nm); }
      else {
        d.set(0, 0, 0);
        for (let j = 0; j < 4; j++) {
          const w = p.w[a + j] / 255; if (!w) continue; const n = ids[p.idx[a + j]], g = G[n]; l.copy(v).applyMatrix4(inv[n]);
          if (head && n === 'hd') { // Wangen, Nase und Bartschatten
            const f = l.x; blush = Math.exp(-(((f - .085) / .03) ** 2 + ((Math.abs(l.z) - .046) / .017) ** 2 + ((l.y - .086) / .012) ** 2)) * (fem ? .75 : .4) + Math.exp(-(((f - .112) / .012) ** 2 + (l.z / .012) ** 2 + ((l.y - .097) / .01) ** 2)) * .4;
            if (L.beard && L.beard !== 'schnurrbart') shade = Math.max(0, Math.min(1, (.079 - l.y + Math.max(0, .03 - f) * 1.3) / .014)) * (l.y > -.02 ? .5 : 0) * (f > -.03 ? 1 : 0);
          }
          let bx = l.x * (g[0] - 1), bz = l.z * (g[1] - 1); if ((n === 'sp' || n === 'pel' || n === 'ch') && fat > 0) { const u = (v.y - 1.08) / .15; bx += Math.max(0, l.x) * fat * 1.05 * Math.exp(-u * u); }
          if (!head && !beard && !L.crew) { const k = muskel(n, l, fem ? 1 : 0, kraft, side[n] || (n === 'hl' || n === 'kl' ? -1 : 1)); if (k[2]) { mn.set(0, -k[2], 0).applyMatrix3(dirs.get(n)); q.addScaledVector(mn, w * (1 + fit * 1.6)); } bx += l.x * (k[0] - 1); bz += l.z * (k[0] - 1); }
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
  const coarse = (cell, fine, flat) => { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(new THREE.BufferAttribute(cluster(pos, nor, headA, mat, tri, cell, fine, flat), 1)); return q; };
  return { geometry: g, wpBind: B1.wp, far: coarse(.0135, .0055), low: coarse(.036, .036, 1), joints: J, wpR: rig.joints.wp, inverses: names.map(n => B1[n].clone().invert()), names, tall: (fem ? .9 : .94) + L.tall * .15 };
}

// Gröbere Dreiecke über denselben Punkten: nahe Punkte mit gleicher Richtung fallen zusammen. Spart auf Entfernung und beim Schatten sehr viel Arbeit.
export function cluster(pos, nor, head, mat, tri, cell, fine, flat, uv) {
  if (!cell) return new Uint32Array(tri);
  const N = pos.length / 3, rep = new Uint32Array(N), M = new Map(), out = new Uint32Array(tri.length); let t = 0;
  for (let i = 0; i < N; i++) { const b = i * 3, w = head[i * 4 + 3], c = w < 5.5 || mat[b + 2] > .1 ? fine : cell, k = ((Math.floor(pos[b] / c) + 512) * 1048576 + (Math.floor((pos[b + 1] + .5) / c) + 64) * 1024 + Math.floor(pos[b + 2] / c) + 512) * 256 + (flat ? 0 : (nor[b] > 0 ? 1 : 0) + (nor[b + 1] > 0 ? 2 : 0) + (nor[b + 2] > 0 ? 4 : 0) + Math.floor(w) * 8) + (uv && !flat ? (Math.floor(uv[i * 2] / 5000) + Math.floor(uv[i * 2 + 1] / 5000) * 14) * 2 ** 44 : 0), r = M.get(k); if (r === undefined) { M.set(k, i); rep[i] = i; } else rep[i] = r; }
  for (let i = 0; i < tri.length; i += 3) { const a = rep[tri[i]], b = rep[tri[i + 1]], c = rep[tri[i + 2]]; if (a !== b && b !== c && a !== c) { out[t++] = a; out[t++] = b; out[t++] = c; } }
  return out.slice(0, t);
}

// ---- Material für die ganze Figur: Rauheit, Metall und Leuchten stehen in jedem Punkt ----
// Licht in zwei klaren Stufen wie im Anime. Augen, Brauen und Mund werden direkt im Grafikchip aufs Gesicht gezeichnet:
// gestochen scharf bei jedem Zoom und frei beweglich für die Mimik.
// Weicher Stoff: Saum von Jacke, Rock und Gürtel weht hinterher (uWeh: Richtung und Zeit). Er bewegt sich nur nach außen, so kommt nie ein Bein durch.
const MORPH = `
if (aHead.w > 9.5 && aHead.w < 10.5 && aMat.y < .5 && aHead.y < 1.04) {
  float h = smoothstep(1.04, .62, aHead.y) * smoothstep(.3, .5, aHead.y), st = length(uWeh.xyz);
  transformed += normalize(normal) * h * min(.055, max(0., dot(normalize(normal), uWeh.xyz)) + st * .22 * (1. + sin(aHead.y * 26. + aHead.x * 9. + aHead.z * 13. - uWeh.w)));
}
if (aHead.w > .5 && aHead.w < 2.5) { // Kiefer und Wangen
  vec3 p = aHead.xyz, o = vec3(0.); float s = p.z < 0. ? -1. : 1., a = abs(p.z), ang = uFace.x, pain = uFace.y, op = uFace.w;
  float mz = uMouth.y, mid = .0588 + uMouth.x * pow(min(a / mz, 1.2), 2.), out_ = smoothstep(mz * .72, mz * 1.5, a), band = .003 + .03 * out_, jw = (1. - smoothstep(mid - band, mid, p.y)) * smoothstep(-.035, .03, p.x) * (1. - .35 * out_) * smoothstep(-.03, .012, p.y);
  o.y -= jw * op * .028 * clamp((p.x + .02) / .12, 0., 1.); o.x -= jw * op * .008; o.y += exp(-pow((p.y - mid - .006) / .007, 2.)) * step(mid, p.y) * (1. - out_) * smoothstep(.06, .09, p.x) * op * .004;
  float wa = exp(-pow((p.y - .092) / .014, 2.) - pow((a - .042) / .016, 2.)); o.y += .004 * pain * wa; o.x += .003 * pain * wa;
  transformed += o;
}`;
// Oberfläche: Kratzer, Dellen, Leder, Stoff, Haarsträhnen. Und Kampfschaden: uDmg 0 bis 1.
// Unter Rissen liegt dunkle Unterkleidung. Nur bei Männern und nur über dem Nabel (y > 1.13) sieht man durch Risse im Stoff Haut.
const NOISE = `float h31(vec3 p) { p = fract(p * vec3(.1031, .1130, .1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { p += 50.; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
const SURFACE = `
if (diffuseColor.a < .35) discard; // Lücken zwischen den Locken des Boxers
float bump = 0., dr = 0., mm = 1., me = 0., glo = 1., hairS = 0.; vec3 leucht = vec3(0.);
{ vec3 p = vHead.xyz, col = diffuseColor.rgb; float w = vHead.w, D = uDmg, near = smoothstep(11., 3., vViewPosition.z); vec3 blood = mix(col * vec3(.45, .30, .30), vec3(.20, .006, .008), uBlood);
if (w > 9.5 && w < 10.5 || w > 13.5) { // Kleidung, Rüstung, Waffen
  bool metal = vMat.y > .5, cloth = vMat.x > .84; float big = vn(p * 9.), mid = vn(p * 34.), fine = vn(p * 130.);
  float g = dot(col, vec3(.3, .6, .1)); col = mix(vec3(g), col, .80);
  // Eigenes Outfit: Muster und besonderer Stoff auf dem einfärbbaren Stoff, uStil = Muster, Stoff, Wappen, Spiegelung
  if (w > 10.02 && w < 10.5 && uStil.x + uStil.y > .5) {
    float hell = min((w - 10.05) * 4., 1.4), px = .0004 + vViewPosition.z * .0007, id = uStil.x; bool arm = abs(p.z) > .215 && p.y > 1.2;
    float u = (arm ? atan(p.x, p.y - 1.465) : atan(p.z, p.x)) / 6.28318, v = arm ? abs(p.z) : p.y, L = arm ? .42 : .95, n = arm ? 8. : 18., m = 0., gl = 0.; // L = Umfang in Metern
    if (id < .5) { if (uStil.y > 2.5) m = smoothstep(px, -px, abs(fract(u * n * .5) - .5) / n * 2. * L - .0028); }
    else if (id < 1.5) m = smoothstep(px, -px, abs(fract(u * n) - .5) / n * L - .007);
    else if (id < 2.5) m = smoothstep(px, -px, abs(fract(v * 12.) - .5) / 12. - .018);
    else if (id < 3.5) { float a = abs(fract(u * n * .5) - .5) / n * 2. * L, b = abs(fract(v * 10.) - .5) / 10.; m = .42 * smoothstep(px, -px, a - .017) + .42 * smoothstep(px, -px, b - .017); m = max(m, .8 * max(smoothstep(px, -px, abs(a - .034) - .0022), smoothstep(px, -px, abs(b - .034) - .0022))); }
    else if (id < 4.5) m = smoothstep(px, -px, abs(fract((v + abs(fract(u * n * .7777778) - .5) * .07) * 11.) - .5) / 11. - .014);
    else if (id < 5.5) { float r = floor(v * 20.); vec2 c = fract(vec2(u * n + .5 * mod(r, 2.), v * 20.)) - .5; m = smoothstep(px, -px, length(c * vec2(L / n, .05)) - .0095); }
    else if (id < 6.5) { vec2 c = abs(fract(vec2(u * n * .5, v * 8.)) - .5); m = smoothstep(px * 9., -px * 9., c.x + c.y - .46) * .85; }
    else if (id < 7.5) { float a = vn(p * vec3(12., 15., 12.) + 3.), b = vn(p * vec3(14., 18., 14.) + 40.); m = smoothstep(.52, .55, a) * .8; col *= 1. - .62 * smoothstep(.56, .59, b); }
    else if (id < 8.5) { float t = arm ? (.66 - abs(p.z)) / .36 : p.y > 1. ? (p.y - .97) / .36 : (p.y - .28) / .5, f = vn(vec3(p.x * 27., p.y * 5., p.z * 27.) + 9.) * .85 + vn(p * vec3(60., 12., 60.)) * .25; m = smoothstep(.02, -.02, t - f * 1.15); vec3 fl = mix(uDritt * vec3(1.25, 1.2, 1.) + vec3(.25, .18, .0), uDritt, smoothstep(.0, .35, t)); col = mix(col, fl * hell, m); m = 0.; }
    else if (id < 9.5) { vec3 c = p * 22., i = floor(c); float h = h31(i + 7.), d = length(fract(c) - .5 - (vec3(h31(i + 1.), h31(i + 2.), h31(i + 3.)) - .5) * .5); m = step(.62, h) * smoothstep(.16 + .10 * h, .05, d); gl = m * .7; col *= .72 + .5 * smoothstep(.4, .75, vn(p * 5. + 2.)); }
    else { float r = abs(vn(p * 13. + 5.) - .5) + abs(vn(p * 29.) - .5) * .25; m = smoothstep(.075, .015, r); gl = m; col *= 1. - .45 * smoothstep(.0, .22, r); }
    col = mix(col, uDritt * hell, m);
    if (uStil.y > 2.5) gl = max(gl, m); else if (uStil.y > 1.5) { me = .92; dr -= .62; } else if (uStil.y > .5) { dr -= .46; me = .18; }
    leucht = uDritt * gl * (uStil.y > 2.5 ? 1.1 : .75);
  }
  if (metal) { float grime = smoothstep(.62, .25, vn(p * 19. + 7.)), sc = smoothstep(.965, 1., sin(dot(p, vec3(290., 190., 90.)) + mid * 7.)) * smoothstep(.5, .7, vn(p * 13. + 3.)); bump = (mid * .0016 + fine * .0004) * near; col *= .62 + .55 * big; col = mix(col, vec3(.055, .042, .032), grime * .55); col += sc * .22 * near; dr = grime * .30 + .10;
    if (vMat.x > .512 && vMat.x < .530) { // Kettenhemd: versetzte Ringe, um den Körper oder den Ärmel gewickelt
      vec2 u = abs(p.z) > .20 && p.y > 1.32 ? vec2(p.z, atan(p.x, p.y - 1.465) * .065) : vec2(atan(p.z, p.x) * .15, p.y); u *= 88.; u.x += .5 * mod(floor(u.y), 2.); float ri = abs(length(fract(u) - .5) - .36), k = smoothstep(.20, .06, ri); col *= mix(.80, .34 + .95 * k, near); bump = k * .0022 * near; } }
  else if (cloth) { bump = (vn(p * vec3(26., 9., 26.)) * .0045 + fine * .0005) * near; col *= (.46 + .40 * mid + .16 * fine) * (.8 + .3 * big); 
    if (vMat.x > .962 && vMat.x < .976) { float u = abs(p.z) > .215 ? atan(p.x, p.y - 1.465) * 1.59 : atan(p.z, p.x) * 3.183, q = fract(u), k = max(fwidth(u), .001); col *= mix(1., .045, smoothstep(.5 - k, .5 + k, q) * smoothstep(1., 1. - k, q)); } }
  else { float cr = smoothstep(.045, .0, abs(vn(p * 30.) - .5)) * smoothstep(.45, .7, big); bump = (fine * .0009 + mid * .0012 - cr * .0016) * near; col *= (.62 + .5 * big) * (1. - .5 * cr); dr = .12 - .1 * fine; }
  if (uStil.z > .5 && w < 10.5 && abs(p.z) < .2 && p.y > 1.1 && p.y < 1.5) { // Wappen: klein auf der Brust, groß auf dem Rücken
    bool vorn = p.x > 0.; vec2 q = vorn ? vec2(-p.z * uStil.w - .082, p.y - 1.365) / .040 : vec2(p.z * uStil.w, p.y - 1.30) / .098;
    if (max(abs(q.x), abs(q.y)) < 1.) { float s = textureLod(uWappen, (vec2(mod(uStil.z, 8.), floor(uStil.z / 8.)) + vec2(.5 + q.x * .5, .5 - q.y * .5)) / 8., clamp(log2(vViewPosition.z * (vorn ? .9 : .4)), 0., 4.)).r, k = smoothstep(.38, .62, s); col = mix(col, uDritt * (.72 + .3 * mid), k); mm *= 1. - k; me *= 1. - k; leucht *= 1. - k; if (uStil.y > 2.5) leucht += uDritt * k * .8; } }
  if (w < 11. && D > .02) {
    float cut = abs(fract(dot(p, vec3(1.9, 3.1, 2.3)) * 1.35) - .5), t = vn(p * 10. + 21.) * .60 + vn(p * 27.) * .28 + vn(p * 78.) * .12 - .30 * D * smoothstep(.055, .0, cut) * smoothstep(.42, .62, vn(p * 5. + 9.)), thr = metal ? mix(.06, .37, D) : mix(.10, .455, D), e = t - thr;
    col *= 1. - D * .55 * smoothstep(.35, .75, vn(p * 6. + 2.)); // Ruß und Staub
    if (e < 0.) { if (uTear > .5 && p.y > 1.13 && !metal) discard; col = vec3(.021, .020, .026) * (.7 + .6 * mid); bump = (fine * .0006 - .003) * near; if (uTear < .5 && uEye.w < .5) bump = 0.; /* Boxer, sehr feines Netz: sonst flimmern die Kanten */ dr = .9; mm = 0.; glo = 0.; }
    else if (e < .045) { float k = 1. - e / .045; if (metal) { col = mix(col, vec3(.55, .53, .50), k * .7); dr = .05; bump -= k * .002 * near; } else col *= 1. - .65 * k * (.5 + .5 * fine); }
  }
} else if (w > 11.5 && w < 12.5 || w > .5 && w < 1.5) { // Haut: Schrammen, blaue Flecken, Schmutz
  bump = vn(p * 210.) * .00025 * near; dr = -.06;
  if (w > 11.) { col *= .86 + .2 * vn(p * 16.); if (D > .05) { float b = smoothstep(.60, .78, vn(p * 8. + 5.)), c1 = abs(fract(dot(p, vec3(2.3, 3.7, -2.9)) * 2.1) - .5), c2 = smoothstep(.016, .004, c1 + (vn(p * 70.) - .5) * .02) * smoothstep(.60, .70, vn(p * 12. + 13.)); col = mix(col, col * vec3(.60, .36, .42), b * D * .85); col = mix(col, blood, c2 * smoothstep(.12, .4, D)); col *= 1. - .35 * D * smoothstep(.5, .8, vn(p * 5. + 31.)); } }
  else { float a = abs(p.z), fr = smoothstep(.03, .05, p.x); vec2 q = vec2(p.z, p.y); col *= 1. - (.16 - .10 * uEye.w) * exp(-pow((a - .052) / .012, 2.) - pow((p.y - .070) / .016, 2.)) * fr; float n = (vn(p * 260.) - .5) * .0016; float skinOnly = 1. - clamp(length(lit) * 6. + shine, 0., 1.);
    vec3 br = col * vec3(.58, .34, .44); col = mix(col, br, smoothstep(.55, .72, D) * smoothstep(.034, .020, length((q - vec2(-.040, .1165)) * vec2(1., 1.15))) * fr * .75 * skinOnly); col = mix(col, br, smoothstep(.35, .5, D) * smoothstep(.018, .006, length(q - vec2(.052, .080))) * fr * .7);
    float c = 9.; if (D > .25) c = min(c, seg(q, vec2(.054, .170), vec2(.038, .143)) - .0011); if (D > .45) { c = min(c, seg(q, vec2(-.030, .098), vec2(-.056, .084)) - .0009); c = min(c, seg(q, vec2(-.032, .090), vec2(-.058, .075)) - .0010); } if (D > .55) c = min(c, max(seg(q, vec2(.0205, .0575), vec2(.0235, mix(.055, .022, smoothstep(.55, .85, D)))) - .0018, 0.)); if (D > .7) c = min(c, seg(q, vec2(-.0055, .089), vec2(-.0065, .068)) - .0014); if (D > .8) c = min(c, seg(q, vec2(.050, .160), vec2(.060, .100)) - .0014);
    if (uNarbe > 0.) { float na = min(seg(q, vec2(.031, .166), vec2(.0445, .137)) - .0007, seg(q, vec2(-.052, .101), vec2(-.036, .082)) - .0005); col = mix(col, col * vec3(1.30, 1.08, 1.04) + vec3(.05, .022, .02), smoothstep(.0012, .0, na) * fr * skinOnly * uNarbe); } // alte Narben ab Level 10
    col = mix(col, blood, smoothstep(.0007, -.0003, c + n) * fr * skinOnly); if (uTear > .5) col *= 1. - .10 * smoothstep(.09, .05, p.y) * (.6 + .4 * vn(p * 300.)); }
} else if (w > 12.5 && w < 13.5 || w > 1.5 && w < 2.5) { // Haar und Bart: feine Strähnen, seidiger Glanzstreifen
  float st = vn(vec3(p.x * 16., p.y * 9., p.z * 230.)) * .5 + vn(vec3(p.x * 210., p.y * 8., p.z * 18.)) * .5, s2 = vn(vec3(p.x * 40., p.y * 20., p.z * 90.)); col *= .50 + .85 * st * (.6 + .6 * s2); bump = st * .0035 * near; dr = .12;
  vec3 V = normalize(vViewPosition), T = normalize((viewMatrix * vec4(.0, 1., 0., 0.)).xyz + normalize(vNormal) * (.10 + .35 * (st - .5))); float k = sqrt(max(0., 1. - pow(dot(T, normalize(V + normalize((viewMatrix * vec4(-.3, .8, .5, 0.)).xyz))), 2.))); hairS = pow(k, 46.) * .24 * (.4 + st) * (w > 12. ? 1. : .4);
}
diffuseColor.rgb = col; }`;
const BUMP = `
if (bump != 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); vec3 gr = sign(dt) * (dFdx(bump) * R1 + dFdy(bump) * R2); normal = normalize(abs(dt) * normal - gr); }`;
const HEADV = 'attribute vec3 aMat; attribute vec4 aHead; varying vec3 vMat; varying vec4 vHead; uniform vec4 uFace, uMouth, uWeh;\n';
const FACE = `
float shine = 0., hr = 1.; vec3 lit = vec3(0.);
if (vHead.w > .5) {
  vec3 p = vHead.xyz; float a = abs(p.z), ang = uFace.x, pain = uFace.y, cl = uFace.z, op = uFace.w, fem = uEye.w; vec3 col = diffuseColor.rgb; float front = smoothstep(.03, .05, p.x);
  float mz = uMouth.y, mid = .0588 + uMouth.x * pow(min(a / mz, 1.2), 2.);
  if (vHead.w < 2.5) { float u = (mid - p.y) / .003; if (op > .05 && u > 0. && u < 1. && a < mz * .98 && p.x > .05) discard; }
  if (vHead.w < 1.5) {
    vec3 ink = vec3(.022, .012, .016), dk = col * vec3(.50, .36, .36);
    // Lippen und Mundlinie
    float lz = 1. - pow(min(a / (mz * .92), 1.), 2.), li = smoothstep(.0012, -.0004, max(p.y - mid - .0052 * lz, mid - .0068 * lz - p.y)) * step(a, mz) * front; col = mix(col, col * vec3(.86, .50, .50) + vec3(.03, 0., .005), li * mix(.30, .72, fem));
    float ln = smoothstep(.00115, .0004, abs(p.y - mid)) * smoothstep(mz * 1.06, mz * .8, a) * front * (1. - smoothstep(.03, .12, op)); col = mix(col, vec3(.13, .03, .035), ln * .9);
    col *= 1. - .20 * smoothstep(.004, .001, abs(p.y - .0475)) * smoothstep(.013, .004, a) * front; // Schatten unter der Unterlippe
    col *= 1. - .30 * smoothstep(.0016, .0004, length(vec2((a - .0058) * .7, p.y - .0905))) * front; // Nasenlöcher
    // Falten: zwischen den Brauen und neben dem Mund, nur bei starker Mimik
    float fr = smoothstep(.0013, .0004, abs(a - .0050 - (p.y - .146) * .16)) * smoothstep(.134, .141, p.y) * smoothstep(.160, .151, p.y); col = mix(col, dk, fr * front * max(smoothstep(.6, 1., ang) * .7, pain * .7));
    float na = smoothstep(.0014, .0004, seg(vec2(a, p.y), vec2(.0175, .088), vec2(.0315, .062))); col = mix(col, dk, na * front * .75 * max(op * .8, pain));
    // ---- Auge: e = Lage im Auge, außen positiv ----
    float W = uEye.x, H = uEye.y; vec2 e = vec2((a - .0385) / W, (p.y - .1205) / H); e.y -= uEye.z * e.x; float u = e.x, au = abs(u), aa = max(fwidth(e.y), .012) * 1.2;
    float T = mix(.84, 1., fem) * pow(max(0., 1. - pow(au, mix(3.2, 2.5, fem))), .60) + .05 * u, B = -.80 * pow(max(0., 1. - pow(au, 2.4)), .72); T -= ang * .46 * smoothstep(.55, -1., u) * (1. - cl); T = max(T, B * .4);
    float sh = B * .62 - .02; T = mix(T, sh, cl); B = mix(B, sh, cl * .96); B += pain * .1 * (1. - cl);
    float in_ = smoothstep(-aa, aa, e.y - B) * smoothstep(-aa, aa, T - e.y) * step(au, 1.) * front;
    vec3 eye = mix(vec3(.80, .77, .78), vec3(.50, .45, .60), smoothstep(.34, .10, T - e.y)); // Augenweiß mit Schatten vom Lid
    vec2 q = (e - vec2(-.07 + uGaze.x * (p.z < 0. ? -1. : 1.), .02 + uGaze.y)) / vec2(mix(.47, .54, fem) * (H / W) * mix(1.12, 1.04, fem), mix(.80, .84, fem)); float d = length(q), ia = max(fwidth(d), .01);
    vec3 ir = uIris * mix(1.55, .30, smoothstep(-.75, .55, q.y)) + vec3(.05) * smoothstep(0., -.8, q.y); ir = mix(ir, uIris * 2.1 + .10, smoothstep(.22, .0, abs(length(q - vec2(0., .1)) - .74)) * smoothstep(-.15, -.55, q.y) * .75); // helle Sichel unten
    ir = mix(ir, vec3(.008, .006, .012), smoothstep(.40 + ia, .40 - ia, length(q * vec2(1., .9)))); ir = mix(ir, uIris * .10, smoothstep(.80 - ia, .88, d)); ir *= mix(1., .55, smoothstep(.32, .06, T - e.y));
    float im = smoothstep(1. + ia, 1. - ia, d); eye = mix(eye, ir, im);
    vec2 g = vec2(q.x * (p.z < 0. ? -1. : 1.), q.y); float hl = max(smoothstep(1. + ia * 4., 1. - ia * 4., length((g - vec2(-.30, .40)) / vec2(.27, .24))), .85 * smoothstep(1. + ia * 8., 1. - ia * 8., length((g - vec2(.34, -.42)) / vec2(.13, .12)))) * im; eye = mix(eye, vec3(1.), hl);
    col = mix(col, eye, in_); lit = eye * in_ * mix(.10, .24, im); shine = hl * in_ * .7; hr = mix(1., .8, in_);
    // Wimpernkranz oben, feine Linie unten, Lidfalte
    float th = (.15 + .17 * smoothstep(-.7, .9, u)) * mix(.92, 1.15, fem) * smoothstep(1.16, .78, au), up_ = smoothstep(T - .035 - aa, T - .035 + aa, e.y) * smoothstep(T + th + aa, T + th - aa, e.y) * step(au, 1.16);
    float wing = seg(vec2(u, e.y), vec2(.86, T + .10), vec2(1.24, mix(.12, .40, fem) * (1. - cl) + T * .4 - .25 * cl)); up_ = max(up_, smoothstep(.075 + aa, .075 - aa, wing + max(0., u - .9) * .13) * step(.8, u));
    float lo = smoothstep(.055 + aa, .055 - aa, abs(e.y - B + .02)) * smoothstep(-.35, .55, u) * step(au, .98) * (1. - cl); float cr = smoothstep(.045 + aa, .045 - aa, abs(e.y - T - th - .20 + .06 * u * u)) * smoothstep(.95, .5, au) * (1. - cl * .7);
    float under = smoothstep(.05 + aa, .05 - aa, abs(e.y - B + .34 - .1 * u * u)) * smoothstep(.8, .3, au) * max(pain, ang * .35);
    col = mix(col, dk, max(cr * .62, under * .6) * front * (1. - in_)); col = mix(col, ink, max(up_, lo * .75) * front); lit *= 1. - up_; shine *= 1. - up_;
    if (pain > .3) { float k = min(seg(vec2(u, e.y), vec2(1.08, .02), vec2(1.42, .30)), seg(vec2(u, e.y), vec2(1.1, -.12), vec2(1.45, -.18))); col = mix(col, dk, smoothstep(.06 + aa, .05 - aa, k) * pain * front * .8); }
    // Augenbraue: geschwungener Strich in Haarfarbe
    float t = (a - .0125) / .0500, yb = mix(.1505, .1540, fem) + .0135 * t - .0125 * t * t + ang * (-.0095 * (1. - t) + .0030 * t) * mix(1., .85, fem) + pain * (.0005 - .0055 * t), bt = mix(.0040, .0023, fem) * smoothstep(-.04, .10, t) * (1. - .80 * t * t) * step(t, 1.); float ba = max(fwidth(p.y), .0003);
    col = mix(col, uHair * .42 + ink * .5, smoothstep(bt + ba, bt - ba, abs(p.y - yb)) * step(-.04, t) * front);
  } else if (vHead.w > 4.5 && vHead.w < 5.5) { // Mundhöhle mit Zähnen und Zunge
    float lo = mid - op * .025, cl = uMouth.z, gap = smoothstep(.0006, .0002, abs(fract(a * 150. + .5) - .5) / 150.);
    float top = mix(mid - .0056, (mid + lo) * .5 + .0004, cl), bot = mix(lo + .0024, (mid + lo) * .5 - .0004, cl); float th = max(smoothstep(top - .0004, top + .0002, p.y), smoothstep(bot + .0004, bot - .0002, p.y));
    col = mix(mix(vec3(.10, .008, .014), vec3(.55, .11, .12), smoothstep(lo + .013, lo + .010, p.y + a * .25)), vec3(.95, .93, .89) * (1. - .13 * gap) * (1. - .4 * smoothstep(mz * .55, mz, a)), th); lit = col * .12;
  }
  diffuseColor.rgb = col;
}`;
// Kante zwischen Licht und Schatten, dazu ein heller Rand gegen das Licht
const TOON = THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotRaw = saturate( dot( geometryNormal, directLight.direction ) ); float dotNL = mix( smoothstep( .06, .34, dotRaw ) * .82, dotRaw, .45 );');
// Heller Rand in der Lichtfarbe der Arena, damit sich die Kämpfer vom Hintergrund abheben. Bei einem Treffer blitzt er auf.
export const RIM = { value: new THREE.Color('#ff9a70') };
const EDGE = `
{ float nv = dot(normal, normalize(vViewPosition)); if (vMat.x > .84 && vHead.w > 9.5 && vHead.w < 10.5) nv = max(nv, .75 * abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)))); // weiter Stoff verzieht sich stark: echte Fläche zählt, sonst leuchten ganze Bahnen hautfarben
  float edge = pow(1. - saturate(nv), 3.2), up_r = .35 + .65 * saturate((vec4(normal, 0.) * viewMatrix).y * .7 + .4); totalEmissiveRadiance += uRim * edge * up_r * .55 + vec3(1., .80, .55) * uFlash * (.07 + edge * 1.3); }`;
export const BLOOD = { value: 1 }; // Schalter in den Einstellungen, gilt für alle Figuren
// Jede Figur hat ein Bild, auch wenn es nur weiß ist: so teilt sich der Boxer die Programme mit allen anderen. Eigene Programme zu bauen dauert beim ersten Mal viele Sekunden.
const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.colorSpace = THREE.SRGBColorSpace; WHITE.needsUpdate = true;
// Muster, Stoff und Wappen aus dem Aussehen in das Material eintragen (nur Zahlen, kein neues Grafikprogramm). Der Boxer hat feste Kleidung.
export function stilen(U, L) { const nr = k => L.figur || L.crew ? 0 : Math.max(0, OPTIONS[k].findIndex(([v]) => v === (L[k] || ''))), w = L.figur || L.crew ? 0 : wappenNr(L.wappen); U.stil.value.set(nr('muster'), nr('stoff'), w, U.stil.value.w); U.dritt.value.set(L.dritt || '#e6dfd2'); U.wappen.value = w ? wappenBild() : LEER; }
export function fighterMaterial(glow) {
  const m = new THREE.MeshStandardMaterial({ map: WHITE, vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .75 }), U = m.userData; U.glow = { value: new THREE.Color(glow) }; U.weh = { value: new THREE.Vector4() }; U.pulse = { value: 1 }; U.flash = { value: 0 };
  U.face = { value: new THREE.Vector4() }; U.mouth = { value: new THREE.Vector4(0, .0215, 0, 1) }; // face: böse, Schmerz, Augen zu, Mund auf | mouth: Mundwinkel, Mundbreite, Zähne zusammen
  U.eye = { value: new THREE.Vector4(.023, .019, .05, 0) }; U.gaze = { value: new THREE.Vector2() }; U.iris = { value: new THREE.Color('#3a6ea5') }; U.dmg = { value: 0 }; U.tear = { value: 0 }; U.narbe = { value: 0 }; U.stil = { value: new THREE.Vector4(0, 0, 0, 1) }; U.dritt = { value: new THREE.Color('#e6dfd2') }; U.wappen = { value: LEER }; U.blood = BLOOD; U.hair = { value: new THREE.Color('#201814') }; // eye: halbe Breite, halbe Höhe, Schräge, 1 = weiblich
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWeh: U.weh, uGlow: U.glow, uPulse: U.pulse, uFace: U.face, uMouth: U.mouth, uEye: U.eye, uGaze: U.gaze, uIris: U.iris, uHair: U.hair, uDmg: U.dmg, uTear: U.tear, uNarbe: U.narbe, uStil: U.stil, uDritt: U.dritt, uWappen: U.wappen, uBlood: U.blood, uFlash: U.flash, uRim: RIM, uGrade: { value: HAUT } });
    s.vertexShader = HEADV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vHead = aHead;' + MORPH);
    s.fragmentShader = 'uniform vec3 uGlow, uIris, uHair, uRim, uDritt; uniform vec4 uStil; uniform sampler2D uWappen; uniform float uFlash, uPulse, uDmg, uTear, uBlood, uNarbe; uniform vec4 uFace, uMouth, uEye; uniform vec2 uGaze; varying vec3 vMat; varying vec4 vHead;\nfloat seg(vec2 p, vec2 a, vec2 b) { vec2 q = b - a; return length(p - a - q * clamp(dot(p - a, q) / dot(q, q), 0., 1.)); }\n' + NOISE + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', TOON).replace('#include <color_fragment>', '#include <color_fragment>\n' + FACE + SURFACE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + BUMP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.x * hr + dr, .08, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vMat.y, me) * mm;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGlow * vMat.z * uPulse * 1.5 * step(.1, vMat.z) * glo + lit + leucht * glo + vec3(shine) + (diffuseColor.rgb * 2. + .10) * hairS; diffuseColor.rgb = mix(diffuseColor.rgb, uGlow * .4, vMat.z * step(.1, vMat.z));' + EDGE);
  };
  return m;
}
// Dunkle Umrisslinie in der Farbe des Teils. Bleibt auf dem Bildschirm etwa gleich dick.
export function inkMaterial(main) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#241b26', side: THREE.BackSide });
  m.onBeforeCompile = s => { s.uniforms.uWeh = main.userData.weh; s.uniforms.uDmg = main.userData.dmg; s.uniforms.uTear = main.userData.tear; s.uniforms.uFace = main.userData.face; s.uniforms.uMouth = main.userData.mouth; s.vertexShader = HEADV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vHead = aHead;' + MORPH + '\nfloat far_ = -(modelViewMatrix * vec4(0., 1., 0., 1.)).z; transformed += normalize(normal) * clamp(far_ * .00066, .0009, .0050) * (aHead.w > 4.5 ? 0. : 1.);'); s.fragmentShader = 'varying vec4 vHead; uniform float uDmg, uTear;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (vHead.w > 4.5 && vHead.w < 5.5) discard; if (uTear > .5 && uDmg > .05 && vHead.y > 1.13 && vHead.w > 9.5 && vHead.w < 10.5) discard;'); };
  return m;
}
