// Die kleinen Helfer der Schattentore (Katze, Falke, Lichtwesen) und der Käfig im Wurzeltor. Nur Optik, Regeln in sim/helfer.js.
// Alles wird beim ersten Mal in der Welt gebaut, danach nur noch bewegt. Gleiche Materialart wie der Scooter, also kein neues Grafikprogramm.
import * as THREE from 'three';
import { toon, blob, cyl, torus } from './build.js';
import { fuse, tube, sheet, mix } from './form.js';
import { HELFER } from '../data/helfer.js';
import { HILF, helferDa } from '../sim/helfer.js';

const AUGE = '#1a1220', cone = (r, h) => new THREE.ConeGeometry(r, h, 8);
const augen = (x, y, z, g, c) => [-1, 1].flatMap(k => [[blob(g, g * 1.25, g * .8, 1, 10), c, [x, y, z * k]], [blob(g * .5, g * .8, g * .5, 1, 8), AUGE, [x + g * .42, y, z * k * 1.06]], [blob(g * .2, g * .2, g * .2, 1, 6), '#ffffff', [x + g * .66, y + g * .25, z * k * 1.02]]]);
const fluegel = (l, w, c1, c2, zack) => k => fuse([[sheet(10, 6, (u, v) => { const t = u * l, b = w * Math.sin(Math.PI * Math.min(1, u * .82 + .16)) ** .6 * (1 + zack * Math.abs(Math.sin(u * 14)) * v); return [w * .3 - v * b, Math.sin(u * 2.4) * .05 - u * u * .04, k * (.05 + t)]; }, { twice: true }), (x, y, z) => mix(c1, c2, Math.min(1, Math.abs(z) / l))]]);
// Teile: rumpf, a und b schwingen gegeneinander (Beine oder Flügel), c ist der Schwanz
const BAU = {
  katze() {
    const F = '#f08a2a', W = '#fff1dc', S = '#8a3a12', fell = (x, y, z, a, b) => b < -.45 ? new THREE.Color(W) : mix(F, S, Math.max(0, Math.sin(x * 30) - .55) * 1.6), bein = L => fuse(L.flatMap(([x, z]) => [[cyl(.034, .03, .17, 8), F, [x, -.08, z]], [blob(.085, .06, .075, .9, 8), W, [x + .015, -.165, z]]]));
    return { boden: true, hoch: .19, rumpf: fuse([[blob(.44, .22, .2, .85, 14), fell, [0, .06, 0]], [blob(.25, .23, .25, .9, 14), fell, [.25, .19, 0]], [blob(.11, .085, .13, .9, 10), W, [.355, .145, 0]], [blob(.035, .028, .04, .9, 6), '#e0566a', [.41, .17, 0]], ...[-1, 1].flatMap(k => [[cone(.06, .12), F, [.23, .325, .075 * k], [k * 14, 0, 0]], [cone(.034, .08), '#ffb8a8', [.25, .315, .074 * k], [k * 14, 0, 0]]]), ...augen(.345, .215, .068, .058, '#9dff5a'), [torus(.1, .018), '#7a3cff', [.16, .13, 0], [0, 90, 22]], [blob(.045, .045, .045, 1, 8), '#ffd21f', [.215, .055, 0]]]),
      a: bein([[.13, .06], [-.13, -.06]]), b: bein([[.13, -.06], [-.13, .06]]), c: fuse([[tube([[0, 0, 0], [-.12, .04, 0], [-.19, .16, 0], [-.15, .28, 0]], u => .032 - u * .008, 10, 7), (x, y) => y > .2 ? new THREE.Color(W) : mix(F, S, Math.max(0, Math.sin(y * 50)) * .7)]]), sitz: [-.2, .1, 0] };
  },
  falke() {
    const B = '#3a6ea8', H = '#e8f4ff', G = '#ffc23a', f = fluegel(.46, .2, '#3a6ea8', '#16304f', .22);
    return { hoch: 1.5, rumpf: fuse([[blob(.36, .19, .2, .9, 14), (x, y, z, a, b) => b < -.1 ? mix(H, B, Math.max(0, Math.sin(x * 46)) * .5) : new THREE.Color(B), [0, 0, 0], [0, 0, 10]], [blob(.19, .18, .18, .95, 12), (x, y, z) => y < .05 ? new THREE.Color(H) : new THREE.Color(B), [.17, .08, 0]], [cone(.036, .11), G, [.285, .055, 0], [0, 0, -112]], ...augen(.225, .1, .06, .045, G), [blob(.05, .05, .06, .9, 6), G, [-.02, -.1, .05]], [blob(.05, .05, .06, .9, 6), G, [-.02, -.1, -.05]]]),
      a: f(1), b: f(-1), c: fuse([[sheet(4, 4, (u, v) => [-v * .26, -v * .03, (u - .5) * (.07 + v * .15)], { twice: true }), (x) => mix(B, '#ffffff', x < -.2 ? .9 : 0)]]), sitz: [-.14, 0, 0], flug: 13 };
  },
  licht() {
    const f = fluegel(.3, .17, '#fff6c8', '#ffb84a', 0);
    return { hoch: 1.4, rumpf: fuse([[blob(.27, .29, .27, 1, 16), (x, y) => mix('#fff8d8', '#ffc85a', Math.max(0, -y * 5)), [0, 0, 0]], ...augen(.115, .025, .055, .062, '#ffffff'), [tube([[0, .13, 0], [.02, .2, 0], [.09, .24, 0]], u => .018 - u * .006, 6, 6), '#ffb84a'], [blob(.055, .055, .055, 1, 8), '#7dffe0', [.1, .245, 0]]]),
      a: f(1), b: f(-1), c: fuse([[tube([[0, 0, 0], [-.02, -.1, 0], [-.09, -.17, 0], [-.07, -.25, 0]], u => .06 * (1 - u) + .006, 8, 8), '#ffd98a']]), sitz: [-.02, -.1, 0], flug: 17 };
  },
};
const LEUCHT = { katze: '#1a0a00', falke: '#04101c', licht: '#8a6a20' }, KAEFIG = { x: 5.6, z: -5.7 };
export const kaefigDa = q => q.tor === 0 && !helferDa(q);

export class HelferBild {
  constructor(scene, fx) {
    this.fx = fx; this.box = new THREE.Group(); scene.add(this.box); this.tiere = {};
    for (const art in HELFER) { const B = BAU[art](), m = toon({ emissive: LEUCHT[art], roughness: art === 'licht' ? .4 : .75 }); this.tiere[art] = [0, 1, 2, 3].map(() => { const o = new THREE.Group(), t = {}; for (const n of ['rumpf', 'a', 'b', 'c']) { t[n] = new THREE.Mesh(B[n], m); t[n].castShadow = n === 'rumpf'; o.add(t[n]); } t.c.position.set(...B.sitz); t.a.position.y = t.b.position.y = B.boden ? .02 : .03; o.scale.setScalar(1.15); o.visible = false; this.box.add(o); return { o, t, B }; }); }
    const S = '#3a3550', G = '#8a7cff', P = [[cyl(.46, .5, .08, 18), S, [0, .04, 0]], [cyl(.5, .46, .06, 18), S, [0, 1.12, 0]], [cone(.42, .26), S, [0, 1.27, 0]], [torus(.08, .022, 14), G, [0, 1.46, 0]]]; for (let k = 0; k < 12; k++) P.push([cyl(.018, .018, 1.05, 6), k % 3 ? S : G, [Math.cos(k / 6 * Math.PI) * .42, .58, Math.sin(k / 6 * Math.PI) * .42]]);
    this.kaefig = new THREE.Mesh(fuse(P), toon({ roughness: .4, metalness: .4 })); this.kaefig.position.set(KAEFIG.x, 0, KAEFIG.z); this.kaefig.castShadow = true; this.kaefig.visible = false; this.box.add(this.kaefig); this.ort = [0, 1, 2, 3].map(() => ({ x: 0, y: 1, z: 0, w: 0, neu: true, lauf: 0, art: '' }));
  }
  // pos = Orte der Kämpfer im Bild, vor = Punkt, zu dem es weitergeht (nur für mich)
  update(s, pos, dt, time, me, vor, boden) {
    const q = s.q?.welt ? s.q : null, da = q && helferDa(q), zu = q && kaefigDa(q); this.box.visible = !!q; if (!q) { for (const p of this.ort) p.neu = true; return; }
    if (this.kaefig.visible && da && q.tor === 0) { const { x, z } = KAEFIG; this.fx.ring(x, z, '#fff0a0', .3, 9, .7); this.fx.glow(x, .8, z, 4, '#ffe9a0', .5); this.fx.dust(x, z, 7); for (const p of this.ort) Object.assign(p, { x, y: .7, z, neu: false }); } // der Käfig springt auf
    this.kaefig.visible = zu;
    for (let i = 0; i < 4; i++) {
      const h = q.helf[i], P = this.ort[i], f = s.f[i], art = h?.art, an = !!h && (da ? !(f.fahrt) : zu && i === Math.max(0, me)); for (const n in this.tiere) this.tiere[n][i].o.visible = an && n === art; if (!an) { P.neu = true; continue; }
      const { o, t, B } = this.tiere[art][i]; let x, y, z, w, eil = 5, hin = null;
      if (zu) { x = KAEFIG.x; z = KAEFIG.z; y = B.boden ? .27 : .62; w = Math.atan2(-(pos[i].z - z), pos[i].x - x); P.neu = true; }
      else {
        const a = h.a / HILF.los, d = h.a && s.f[h.z]; const p = pos[i]; w = Math.atan2(-f.fz, f.fx); y = B.hoch;
        if (d && !d.out) { hin = pos[h.z]; const r = Math.hypot(hin.x - p.x, hin.z - p.z) || 1; x = hin.x - (hin.x - p.x) / r * .3; z = hin.z - (hin.z - p.z) / r * .3; if (a > 1) { x = p.x; z = p.z; } y = a > 1 ? B.hoch : B.boden ? .5 + Math.sin(Math.min(1, a) * Math.PI) * .7 : 1.15; w = Math.atan2(-(hin.z - P.z), hin.x - P.x); eil = 15; }
        else { let vx = -f.fx * .75 - f.fz * .75, vz = -f.fz * .75 + f.fx * .75; if (vor && i === me && f.hp > 0) { const dx = vor.x - p.x, dz = vor.z - p.z, r = Math.hypot(dx, dz); if (r > 2) { const k = Math.min(3.2, r - 1) / r; const n = .95 / r; vx = dx * k + dz * n; vz = dz * k - dx * n; w = Math.atan2(-dz, dx); } } x = p.x + vx; z = p.z + vz; }
      }
      const fern = Math.hypot(x - P.x, z - P.z); if (P.neu || fern > 14 || P.art !== art) Object.assign(P, { x, y, z, w, neu: zu, art }); const k = 1 - Math.exp(-dt * (eil + (fern > 2 ? fern * 1.4 : 0))), ax = P.x, az = P.z; P.x += (x - P.x) * k; P.y += (y - P.y) * k; P.z += (z - P.z) * k;
      const v = dt > 0 ? Math.hypot(P.x - ax, P.z - az) / dt : 0, sw = w - P.w; P.w += Math.atan2(Math.sin(sw), Math.cos(sw)) * Math.min(1, dt * 9); P.lauf += dt * Math.min(24, 3 + v * 5);
      const g = B.boden ? boden(P.x, P.z) : 0; o.position.set(P.x, P.y + (B.boden ? -g : Math.sin(time * 2.6 + i) * .07), P.z); o.rotation.set(0, P.w, B.boden && P.y > .35 ? (hin ? -.25 : .1) : B.boden ? 0 : -Math.min(.4, v * .05)); t.rumpf.scale.y = 1 + Math.sin(time * 4 + i) * .02;
      if (B.boden) { const b = v > .3 ? Math.sin(P.lauf) * .75 : 0; t.a.rotation.z = b; t.b.rotation.z = -b; t.c.rotation.set(Math.sin(time * 2.2 + i) * .4, 0, Math.sin(time * 1.7) * .12); }
      else { const b = Math.sin(time * B.flug + i) * (hin ? .25 : .6) + .15; t.a.rotation.x = -b; t.b.rotation.x = b; t.c.rotation.set(Math.sin(time * 3) * .2, 0, Math.sin(time * 2.3 + i) * .15); }
      if (da && (h.voll >= HILF.ladung || h.a && h.a <= HILF.los) && Math.random() < dt * 14) this.fx.glow(P.x + (Math.random() - .5) * .3, P.y + .1 + (Math.random() - .5) * .3, P.z + (Math.random() - .5) * .3, h.zu || !h.a ? 1 : .6, HELFER[art].farbe, .35, 2.5); // voll geladen: leuchtet
    }
  }
  event(e, s) {
    const c = HELFER[s.q.helf[e.who]?.art]?.farbe || '#ffffff', f = s.f[e.who];
    if (e.type === 'hschlag') { const y = 1.05; for (let k = 0; k < (e.zu ? 14 : 5); k++) { const a = Math.random() * 6.3, r = Math.random() * (e.zu ? 1.6 : .4); this.fx.glow(e.x + Math.cos(a) * r, y + (Math.random() - .4) * .9, e.z + Math.sin(a) * r, .7, c, .4); } this.fx.glow(e.x, y, e.z, e.zu ? 5 : 1.8, c, .22); if (e.zu) { this.fx.ring(e.x, e.z, c, .3, 12, .5); this.fx.ring(e.x, e.z, '#ffffff', .2, 7, .4); this.fx.dust(e.x, e.z, 8); } }
    else if (e.type === 'hlevel') { this.fx.ring(f.x, f.z, c, .2, 6, .6); const P = this.ort[e.who]; this.fx.glow(P.x, P.y, P.z, 3, c, .5); }
  }
}
