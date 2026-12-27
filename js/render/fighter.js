// Baut eine 3D-Figur aus Formen und bewegt ihre Gelenke. Liest den Kampfzustand nur, verändert ihn nie.
import * as THREE from 'three';
import { toon, outlineMaterial, blob, limb, merge, torus } from './build.js';
import { poseFor, blendTime, SIZE, J, OX, RY } from './poses.js';

const RAD = Math.PI / 180;
const OUT = outlineMaterial(.0125);

// Körpermaße in Metern. Alle sind trainiert, Trefferflächen sind für alle gleich.
const BUILD = {
  m:   { tall: 1,    sh: .262, chest: [.3, .38, .5],    waist: [.24, .25, .355], hip: [.235, .2, .335], delt: .185, arm: [.09, .064, .017], fore: [.068, .046, .015], leg: [.12, .083, .014], shin: [.088, .056, .02], neck: .073, jaw: .2,  hipW: .1 },
  big: { tall: 1.05, sh: .295, chest: [.35, .4, .56],   waist: [.3, .27, .42],   hip: [.265, .21, .37], delt: .215, arm: [.106, .076, .02], fore: [.08, .054, .018],  leg: [.134, .092, .016], shin: [.096, .062, .022], neck: .088, jaw: .22, hipW: .11 },
  f:   { tall: .96,  sh: .222, chest: [.262, .35, .42], waist: [.212, .25, .295], hip: [.235, .2, .335], delt: .155, arm: [.074, .055, .011], fore: [.058, .041, .011], leg: [.115, .078, .013], shin: [.082, .052, .018], neck: .056, jaw: .165, hipW: .1 },
};

function geometries(k, B, el) {
  // NOLINE: Details ohne eigene Umrisslinie, sonst wirken sie im Gesicht wie eine Brille
  const no = (g, c, p, r = [0, 0, 0], sc = 1) => [g, c, p, r, sc, true], female = B === BUILD.f;
  const eye = side => [
    no(blob(.03, .056, .06, .9, 12), '#ffffff', [.132, .016, side * .058], [0, side * -22, 0]),
    no(blob(.018, .038, .03, .9, 10), '#1a1420', [.147, .012, side * .054], [0, side * -18, 0]),
    no(blob(.034, female ? .013 : .02, .08, .6, 10), k.style === 'pony' ? '#a87a2a' : k.hair, [.14, .06, side * .06], [side * -14, side * -20, 0]),
    ...(female ? [no(blob(.03, .013, .07, .7, 8), '#1a1420', [.135, .044, side * .06], [side * -6, side * -22, 0])] : []),
  ];
  const head = [
    [blob(female ? .285 : .3, .33, female ? .255 : .27, .82, 24), k.skin, [0, .01, 0]],
    [blob(.2, .14, B.jaw, .7), k.skin, [.045, female ? -.105 : -.115, 0]],
    [limb(B.neck - .006, B.neck + .004, .13), k.skin, [-.02, -.11, 0]],
    [blob(female ? .038 : .05, .055, female ? .038 : .048, .8, 10), k.skin, [.16, -.025, 0]],
    ...eye(1), ...eye(-1),
    no(blob(.02, .018, .072, .7, 8), female ? '#a5443f' : '#5a2320', [.147, -.09, 0]),
  ];
  if (k.style !== 'scarf') head.push([blob(.045, .075, .03, .8, 10), k.skin, [-.025, 0, female ? .13 : .137]], [blob(.045, .075, .03, .8, 10), k.skin, [-.025, 0, female ? -.13 : -.137]]);
  if (k.beard) head.push([blob(.215, .1, .226, .6, 18), k.beard, [.035, -.145, 0]], no(blob(.03, .022, .1, .7, 8), k.beard, [.148, -.066, 0]),
    no(blob(.05, .2, .03, .5, 10), k.beard, [.018, -.07, .122], [6, 0, 4]), no(blob(.05, .2, .03, .5, 10), k.beard, [.018, -.07, -.122], [-6, 0, 4]));
  if (female && k.style !== 'scarf') head.push(no(blob(.022, .022, .022, 1, 8), '#ffc928', [-.02, -.055, .142]), no(blob(.022, .022, .022, 1, 8), '#ffc928', [-.02, -.055, -.142]));
  let tail = [];
  const cap = [[blob(.31, .19, .276, .95, 22), k.hair, [-.018, .1, 0], [0, 0, 8]], [blob(.17, .28, .272, .85, 16), k.hair, [-.085, .02, 0]],
    [blob(.05, .2, .034, .8, 10), k.hair, [.045, .015, .128], [4, 0, -8]], [blob(.05, .2, .034, .8, 10), k.hair, [.045, .015, -.128], [-4, 0, -8]]];
  if (k.style === 'cap') head.push([blob(.325, .2, .3, .8, 20), k.cap, [-.012, .1, 0]], [blob(.2, .026, .22, .7, 14), k.cap, [.18, .068, 0], [0, 0, -8]],
    [blob(.05, .05, .05, 1, 8), k.topDark, [-.012, .2, 0]], [blob(.1, .12, .275, .7, 12), k.hair, [-.1, .0, 0]], no(blob(.02, .07, .1, .8, 8), k.topDark, [.148, .115, 0]));
  else if (k.style === 'fade') head.push([blob(.3, .16, .262, .62, 20), k.hair, [-.02, .13, 0], [0, 0, 5]], [blob(.13, .24, .272, .7, 14), k.hair, [-.095, .03, 0]], [blob(.12, .07, .2, .6, 12), k.hair, [.095, .172, 0], [0, 0, 14]]);
  else if (k.style === 'pony') { head.push(...cap, [blob(.09, .075, .2, .85, 12), k.hair, [.1, .125, .03], [18, 0, -34]], [blob(.07, .07, .08, .8, 10), k.top, [-.175, .1, 0]]); tail = [[limb(.055, .03, .3, .02), k.hair, [-.02, 0, 0], [0, 0, -14]]]; }
  else if (k.style === 'braid') {
    head.push(...cap); for (const z of [-.08, -.027, .027, .08]) head.push([blob(.26, .05, .042, .8, 12), k.hair, [-.01, .172 - Math.abs(z) * .42, z], [0, 0, 4]]);
    head.push([blob(.06, .06, .07, .8, 10), k.stripe, [-.17, .09, 0]]); for (let i = 0; i < 6; i++) tail.push([blob(.078 - i * .006, .085, .078 - i * .006, .9, 10), k.hair, [-.02 - i * .006, -.03 - i * .062, 0]]); tail.push([blob(.05, .04, .05, .8, 8), k.stripe, [-.055, -.4, 0]]);
  } else if (k.style === 'scarf') head.push([blob(.325, .37, .31, .82, 24), k.scarf, [-.045, .02, 0]], [blob(.27, .1, .26, .7, 18), k.scarf, [.03, .165, 0], [0, 0, -12]], [blob(.22, .11, .24, .7, 18), k.scarf, [.015, -.165, 0], [0, 0, 10]], [blob(.27, .16, .27, .75, 18), k.scarf, [-.015, -.235, 0]]);
  else head.push(no(blob(.2, .05, .16, .9, 12), '#d39a74', [.02, .15, .03]));

  // Schuhe, Beine, Arme. Handbandagen tragen die Farbe des Elements.
  const tee = k.outfit === 'tee', [a1, a2, ab] = B.arm, [f1, f2, fb] = B.fore, [l1, l2, lb] = B.leg, [s1, s2, sb] = B.shin;
  const upper = side => tee
    ? [[limb(a1, a2, .27, ab), k.skin], [blob(B.delt, .17, B.delt, .85, 16), k.top, [0, -.03, 0]], [limb(a1 + .012, a1 + .02, .08), k.top, [0, -.04, 0]], [blob(a1 * 2.5, .035, a1 * 2.5, .75, 16), k.topDark, [0, -.135, 0]]]
    : [[limb(a1 + .004, a2 + .006, .27, ab), k.top], [blob(B.delt, .17, B.delt, .88, 16), k.top, [0, -.035, 0]], no(blob(.05, .22, .02, .5, 10), k.stripe, [0, -.15, side * (a1 + ab * .4 - .006)], [side * 3, 0, 0])];
  const fore = tee ? [[limb(f1, f2, .22, fb), k.skin]] : [[limb(f1 + .006, f2 + .006, .2, fb), k.top], [blob(f2 * 2.3, .045, f2 * 2.3, .6, 12), k.topDark, [0, -.2, 0]], [limb(f2 - .004, f2 - .006, .05), k.skin, [0, -.2, 0]]];
  const hs = female ? .88 : B === BUILD.big ? 1.1 : 1;
  const hand = side => [[blob(.115 * hs, .13 * hs, .125 * hs, .62), k.skin, [0, -.055, 0]], [blob(.045 * hs, .09 * hs, .045 * hs, .8, 10), k.skin, [.055 * hs, -.04, side * -.035], [0, 0, 20]],
    [blob(.127 * hs, .06, .134 * hs, .6, 14), el.color, [0, -.035, 0]], [blob(.1 * hs, .035, .108 * hs, .6, 12), el.light, [0, .012, 0]]];
  const thigh = side => [[limb(l1, l2, .42, lb), k.pants], no(blob(.05, .4, .02, .5, 10), k.stripe, [0, -.21, side * (l1 - .012)], [side * 4.5, 0, 0])];
  const shin = side => [[limb(s1, s2, .36, sb), k.pants], no(blob(.05, .3, .02, .5, 10), k.stripe, [0, -.17, side * (s1 - .004)], [side * 4, 0, 0]), [blob(s2 * 2.35, .045, s2 * 2.35, .6, 12), k.stripe, [0, -.355, 0]]];
  const foot = [[blob(.28, .1, .12, .62), k.shoe, [.055, -.045, 0]], [blob(.13, .11, .11, .7), k.shoe, [-.02, -.005, 0]], [blob(.3, .036, .132, .5), k.sole, [.055, -.09, 0]], no(blob(.09, .02, .07, .6, 8), k.sole, [.08, .008, 0], [0, 0, -16])];

  const [cx, cy, cz] = B.chest, [wx, wy, wz] = B.waist, [hx, hy, hz] = B.hip;
  const chest = [[blob(cx, cy, cz, .68, 22), k.top, [0, .1, 0]], [blob(.19, .13, cz * .74, .75, 16), k.outfit === 'tee' ? k.top : k.topDark, [-.012, .25, 0]]];
  if (k.outfit === 'track') chest.push([blob(B.neck * 2.5, .1, B.neck * 2.6, .7, 14), k.topDark, [.0, .315, 0]], no(blob(.02, .3, .024, .5, 8), k.stripe, [cx / 2 - .006, .1, 0]), no(blob(.022, .055, .1, .5, 8), k.stripe, [cx / 2 - .01, .16, -.115]));
  if (k.outfit === 'tee') chest.push([blob(B.neck * 2.3, .05, B.neck * 2.4, .7, 14), k.topDark, [.0, .305, 0]], no(blob(.02, .1, cz * .62, .4, 12), k.stripe, [cx / 2 - .004, .1, 0]));
  if (k.outfit === 'hoodie') chest.push([blob(.2, .17, .3, .8, 16), k.topDark, [-.12, .265, 0], [0, 0, 24]], [blob(B.neck * 2.6, .08, B.neck * 2.9, .7, 14), k.topDark, [.02, .305, 0]], no(blob(.016, .15, .014, .5, 6), k.stripe, [cx / 2 - .004, .19, .04]), no(blob(.016, .13, .014, .5, 6), k.stripe, [cx / 2 - .004, .2, -.04]));
  if (k.chain) chest.push([torus(.1, .013), k.chain, [.06, .245, 0], [0, 90, 0], [1, 1.15, 1]], [blob(.022, .05, .05, .7, 8), k.chain, [cx / 2 + .012, .135, .0]]);
  return {
    pel: [[blob(hx, hy, hz, .7, 18), k.pants, [0, 0, 0]], [blob(wx + .01, .05, wz + .005, .55, 16), k.stripe, [0, .085, 0]]],
    sp: [[blob(wx, wy, wz, .7, 18), k.top, [0, .06, 0]], [blob(wx + .012, .055, wz + .014, .55, 16), k.topDark, [0, -.02, 0]]],
    ch: chest, hd: head, tail, sl: upper(-1), sr: upper(1), el: fore, er: fore, handL: hand(-1), handR: hand(1),
    hl: thigh(-1), hr: thigh(1), kl: shin(-1), kr: shin(1), al: foot, ar: foot,
  };
}

// Gelenk: [Elternteil, Position]
const rig = B => ({
  pel: ['body', [0, 0, 0]], sp: ['pel', [0, .1, 0]], ch: ['sp', [0, .17, 0]], hd: ['ch', [.015, .46, 0]], tail: ['hd', [-.19, .1, 0]],
  sl: ['ch', [0, .235, -B.sh]], el: ['sl', [0, -.27, 0]], handL: ['el', [0, -.25, 0]],
  sr: ['ch', [0, .235, B.sh]], er: ['sr', [0, -.27, 0]], handR: ['er', [0, -.25, 0]],
  hl: ['pel', [0, -.04, -B.hipW]], kl: ['hl', [0, -.42, 0]], al: ['kl', [0, -.41, 0]],
  hr: ['pel', [0, -.04, B.hipW]], kr: ['hr', [0, -.42, 0]], ar: ['kr', [0, -.41, 0]],
});
// Punkte, die nicht unter den Boden dürfen: [Teil, Versatz, Radius]
const GROUND = [['al', [-.06, -.1, 0], 0], ['al', [.18, -.1, 0], 0], ['ar', [-.06, -.1, 0], 0], ['ar', [.18, -.1, 0], 0], ['kl', [0, 0, 0], .08], ['kr', [0, 0, 0], .08], ['pel', [0, 0, 0], .13], ['ch', [0, .1, 0], .15], ['hd', [0, 0, 0], .15]];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const CAN_FLIP = new Set(['run', 'jump', 'dash', 'airhit', 'getup', 'cineA', 'cineD']);

export class FighterView {
  constructor(scene, data, el) {
    this.scene = scene; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    this.mat = toon(); this.nodes = { body: this.body }; this.geos = []; this.auraParts = [];
    this.auraMat = outlineMaterial(.05, el.color, { transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const B = BUILD[data.build], geo = geometries(data.look, B, el); this.root.scale.setScalar(this.tall = B.tall);
    for (const [name, [parent, pos]] of Object.entries(rig(B))) {
      const n = new THREE.Group(); n.position.set(...pos); this.nodes[parent].add(n); this.nodes[name] = n;
      if (!geo[name].length) continue;
      const g = merge(geo[name]), mesh = new THREE.Mesh(g, this.mat), lg = merge(geo[name].filter(p => !p[5])), line = new THREE.Mesh(lg, OUT);
      mesh.castShadow = true; mesh.frustumCulled = line.frustumCulled = false; this.geos.push(g, lg);
      const halo = new THREE.Mesh(lg, this.auraMat); halo.frustumCulled = halo.visible = false; halo.renderOrder = 2; this.auraParts.push(halo);
      n.add(mesh, line, halo);
    }
    this.limbs = { handL: this.nodes.handL, handR: this.nodes.handR, footR: this.nodes.ar, footL: this.nodes.al };
    this.cur = new Float32Array(SIZE); this.snap = new Float32Array(SIZE);
    this.key = ''; this.blend = 1; this.walk = 0; this.yaw = null; this.flip = 1; this.flash = 0; this.first = true; this.v = new THREE.Vector3(); this.loc = { f: 0, l: 0, el: 'fire' };
  }
  dispose() { this.scene.remove(this.root); this.geos.forEach(g => g.dispose()); this.mat.dispose(); this.auraMat.dispose(); }
  aura(on, left, time) { if (this.auraOn !== on) { this.auraOn = on; for (const h of this.auraParts) h.visible = on; } if (on) this.auraMat.opacity = left < 90 && Math.floor(left / 8) % 2 ? .15 : .55 + Math.sin(time * 11) * .2; }
  hitFlash(power) { this.flash = Math.min(.7, .3 + power * .03); }

  // f = Zustand, p = zwischen zwei Schritten geglättete Position, dt = Sekunden, shake = Zittern beim Trefferstopp
  // camYaw = Blickrichtung der Kamera: die Figur steht spiegelverkehrt, wenn man sonst nur ihren Rücken sähe
  update(f, p, sub, time, dt, shake, camYaw, el, level = 2) {
    const key = f.state + (f.move || ''), L = this.loc; L.el = el; L.level = level;
    const speed = Math.hypot(f.vx, f.vz) || 1e-6, k = 1 - Math.exp(-dt * 12);
    L.f += ((f.vx * f.fx + f.vz * f.fz) / speed - L.f) * k; L.l += ((f.vx * -f.fz + f.vz * f.fx) / speed * this.flip - L.l) * k;
    if (f.state === 'walk') this.walk += dt * 60 * speed * (L.f < -.3 ? -1 : 1); else if (f.state === 'run') this.walk += dt * 60 * speed;
    const target = poseFor(f, f.sf + sub, time, this.walk, L), c = this.cur;
    if (key !== this.key || f.sf + sub < this.lastT) {
      this.snap.set(c); this.blend = 0; this.key = key; this.len = blendTime(f.state);
      // ganze Umdrehungen nicht zurückspulen
      for (const i of [RY, J.pel + 2]) this.snap[i] -= 360 * Math.round((this.snap[i] - target[i]) / 360);
    }
    this.lastT = f.sf + sub;
    this.blend = Math.min(1, this.blend + dt * 60 / this.len);
    const e = this.first ? 1 : this.blend * this.blend * (3 - 2 * this.blend); this.first = false;
    for (let i = 0; i < SIZE; i++) c[i] = this.snap[i] + (target[i] - this.snap[i]) * e;

    const yaw = Math.atan2(-f.fz, f.fx);
    if (this.yaw === null) this.yaw = yaw;
    this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-dt * (f.state === 'attack' ? 30 : 15)));
    const side = Math.sin(this.yaw) * Math.sin(camYaw) + Math.cos(this.yaw) * Math.cos(camYaw); // > 0: Brust zur Kamera
    if (side * this.flip < (CAN_FLIP.has(f.state) ? -.05 : -.45)) this.flip *= -1;

    this.root.position.set(p.x + f.fx * c[OX] + Math.cos(camYaw) * shake, 0, p.z + f.fz * c[OX] - Math.sin(camYaw) * shake);
    this.root.rotation.y = this.yaw; this.root.scale.z = this.flip * this.tall;
    this.body.rotation.y = c[RY] * RAD;
    for (const n in J) { const i = J[n]; this.nodes[n].rotation.set(c[i] * RAD, c[i + 1] * RAD, c[i + 2] * RAD); }
    this.nodes.tail.rotation.z = -.25 - Math.min(.9, speed * 9) * (f.state === 'run' ? 1 : .4) + Math.sin(time * 5.2) * .09 - f.vy * 3;

    this.body.position.y = 0; this.root.updateMatrixWorld(true);
    let min = 9;
    for (const [n, off, r] of GROUND) min = Math.min(min, this.v.set(...off).applyMatrix4(this.nodes[n].matrixWorld).y - r);
    this.body.position.y = (p.y - min) / this.tall; this.root.updateMatrixWorld(true);

    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissive.setRGB(this.flash, this.flash * .85, this.flash * .6);
  }
  limbPosition(name, out) { return out.set(0, -.05, 0).applyMatrix4(this.limbs[name].matrixWorld); }
}
