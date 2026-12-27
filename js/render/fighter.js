// Baut eine 3D-Figur aus Formen und bewegt ihre Gelenke. Liest den Kampfzustand nur, verändert ihn nie.
import * as THREE from 'three';
import { toon, outlineMaterial, blob, limb, merge, box, torus } from './build.js';
import { poseFor, blendTime, SIZE, J, OX, RY } from './poses.js';

const RAD = Math.PI / 180;
const OUT = outlineMaterial(.0125);

function geometries(k) {
  // NOLINE: Details ohne eigene Umrisslinie, sonst wirken sie im Gesicht wie eine Brille
  const NOLINE = true, no = (g, c, p, r = [0, 0, 0], sc = 1) => [g, c, p, r, sc, NOLINE];
  const eye = side => [
    no(blob(.03, .056, .06, .9, 12), '#ffffff', [.132, .016, side * .058], [0, side * -22, 0]),
    no(blob(.018, .038, .03, .9, 10), '#1a1420', [.147, .012, side * .054], [0, side * -18, 0]),
    no(blob(.034, .02, .08, .6, 10), k.hair, [.14, .058, side * .06], [side * -14, side * -20, 0]),
  ];
  const head = [
    [blob(.3, .33, .27, .82, 24), k.skin, [0, .01, 0]],
    [blob(.2, .14, .2, .7), k.skin, [.045, -.115, 0]],
    [limb(.062, .07, .13), k.skin, [-.02, -.11, 0]],
    [blob(.05, .06, .048, .8, 10), k.skin, [.163, -.025, 0]],
    [blob(.045, .075, .03, .8, 10), k.skin, [-.025, 0, .137]], [blob(.045, .075, .03, .8, 10), k.skin, [-.025, 0, -.137]],
    ...eye(1), ...eye(-1),
    no(blob(.02, .016, .075, .7, 8), '#5a2320', [.148, -.09, 0]),
  ];
  if (k.beard) head.push([blob(.215, .1, .226, .6, 18), k.beard, [.035, -.145, 0]], no(blob(.03, .022, .1, .7, 8), k.beard, [.148, -.066, 0]),
    no(blob(.05, .2, .03, .5, 10), k.beard, [.018, -.07, .122], [6, 0, 4]), no(blob(.05, .2, .03, .5, 10), k.beard, [.018, -.07, -.122], [-6, 0, 4]));
  if (k.head === 'cap') head.push([blob(.325, .2, .3, .8, 20), k.cap, [-.012, .1, 0]], [blob(.2, .026, .22, .7, 14), k.cap, [.18, .068, 0], [0, 0, -8]],
    [blob(.05, .05, .05, 1, 8), k.topDark, [-.012, .2, 0]], [blob(.1, .12, .275, .7, 12), k.hair, [-.1, .0, 0]], [blob(.02, .07, .1, .8, 8), k.topDark, [.148, .115, 0]]);
  else head.push([blob(.3, .16, .262, .62, 20), k.hair, [-.02, .13, 0], [0, 0, 5]], [blob(.13, .24, .272, .7, 14), k.hair, [-.095, .03, 0]], [blob(.12, .07, .2, .6, 12), k.hair, [.095, .172, 0], [0, 0, 14]]);

  const upperArm = [[limb(.082, .062, .27, .006), k.top], [box(.03, .21, .012), k.stripe, [0, -.13, 0]]];
  const stripeArm = side => [[limb(.083, .063, .27, .006), k.top], [blob(.05, .25, .02, .5, 10), k.stripe, [0, -.13, side * .07], [side * 3, 0, 0]]];
  const fore = [[limb(.062, .048, .2, .008), k.top], [blob(.112, .04, .112, .6, 12), k.topDark, [0, -.2, 0]], [limb(.04, .036, .06), k.skin, [0, -.2, 0]]];
  const hand = side => [[blob(.115, .13, .125, .62), k.glove, [0, -.055, 0]], [blob(.045, .09, .045, .8, 10), k.glove, [.055, -.04, side * -.035], [0, 0, 20]],
    [blob(.12, .03, .128, .6, 10), k.topDark, [0, .0, 0]]];
  const stripeLeg = side => [[limb(.108, .078, .42, .01), k.pants], [blob(.05, .42, .02, .5, 10), k.stripe, [0, -.21, side * .092], [side * 4, 0, 0]]];
  const shin = side => [[limb(.08, .056, .36, .014), k.pants], [blob(.05, .32, .02, .5, 10), k.stripe, [0, -.17, side * .074], [side * 3, 0, 0]], [blob(.13, .045, .13, .6, 12), k.stripe, [0, -.355, 0]]];
  const foot = [[blob(.28, .1, .12, .62), k.shoe, [.055, -.045, 0]], [blob(.13, .11, .11, .7), k.shoe, [-.02, -.005, 0]], [blob(.3, .036, .132, .5), k.sole, [.055, -.09, 0]], [blob(.09, .02, .07, .6, 8), k.sole, [.08, .008, 0], [0, 0, -16]]];

  const chest = [
    [blob(.27, .36, .45, .66, 20), k.top, [0, .1, 0]],
    [blob(.2, .12, .4, .7, 16), k.topDark, [-.01, .245, 0]],
    [blob(.15, .1, .17, .7, 14), k.topDark, [.005, .315, 0]],
    [blob(.02, .32, .024, .5, 8), k.stripe, [.133, .1, 0]],
    [blob(.022, .055, .1, .5, 8), k.stripe, [.126, .15, -.115]],
  ];
  if (k.chain) chest.push([torus(.1, .013), k.chain, [.055, .245, 0], [0, 90, 0], [1, 1.15, 1]], [blob(.022, .05, .05, .7, 8), k.chain, [.145, .135, .0]]);
  return {
    pel: [[blob(.235, .2, .34, .68, 18), k.pants, [0, 0, 0]], [blob(.24, .05, .345, .55, 16), k.stripe, [0, .085, 0]]],
    sp: [[blob(.235, .24, .355, .68, 18), k.top, [0, .06, 0]], [blob(.245, .05, .365, .55, 16), k.topDark, [0, -.02, 0]]],
    ch: chest, hd: head, sl: stripeArm(-1), sr: stripeArm(1), el: fore, er: fore, handL: hand(-1), handR: hand(1),
    hl: stripeLeg(-1), hr: stripeLeg(1), kl: shin(-1), kr: shin(1), al: foot, ar: foot,
  };
}

// Gelenk: [Elternteil, Position]
const RIG = {
  pel: ['body', [0, 0, 0]], sp: ['pel', [0, .1, 0]], ch: ['sp', [0, .17, 0]], hd: ['ch', [.015, .46, 0]],
  sl: ['ch', [0, .235, -.235]], el: ['sl', [0, -.27, 0]], handL: ['el', [0, -.25, 0]],
  sr: ['ch', [0, .235, .235]], er: ['sr', [0, -.27, 0]], handR: ['er', [0, -.25, 0]],
  hl: ['pel', [0, -.04, -.1]], kl: ['hl', [0, -.42, 0]], al: ['kl', [0, -.41, 0]],
  hr: ['pel', [0, -.04, .1]], kr: ['hr', [0, -.42, 0]], ar: ['kr', [0, -.41, 0]],
};
// Punkte, die nicht unter den Boden dürfen: [Teil, Versatz, Radius]
const GROUND = [['al', [-.06, -.1, 0], 0], ['al', [.18, -.1, 0], 0], ['ar', [-.06, -.1, 0], 0], ['ar', [.18, -.1, 0], 0], ['kl', [0, 0, 0], .08], ['kr', [0, 0, 0], .08], ['pel', [0, 0, 0], .13], ['ch', [0, .1, 0], .15], ['hd', [0, 0, 0], .15]];

export class FighterView {
  constructor(scene, data) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    this.mat = toon(); this.nodes = { body: this.body };
    const geo = geometries(data.look);
    for (const [name, [parent, pos]] of Object.entries(RIG)) {
      const n = new THREE.Group(); n.position.set(...pos); this.nodes[parent].add(n); this.nodes[name] = n;
      const g = merge(geo[name]), mesh = new THREE.Mesh(g, this.mat);
      mesh.castShadow = true; mesh.frustumCulled = false;
      const line = new THREE.Mesh(merge(geo[name].filter(p => !p[5])), OUT); line.frustumCulled = false;
      n.add(mesh, line);
    }
    this.limbs = { handL: this.nodes.handL, handR: this.nodes.handR, footR: this.nodes.ar, footL: this.nodes.al };
    this.cur = new Float32Array(SIZE); this.snap = new Float32Array(SIZE);
    this.key = ''; this.blend = 1; this.walk = 0; this.facing = 0; this.turn = 0; this.flash = 0; this.first = true; this.v = new THREE.Vector3();
  }
  hitFlash(power) { this.flash = Math.min(.7, .3 + power * .03); }

  // f = Zustand, x/y = zwischen zwei Schritten geglättete Position, dt = Sekunden, shake = Zittern beim Trefferstopp
  update(f, x, y, sub, time, dt, shake) {
    const key = f.state + (f.move || '');
    if (key !== this.key || f.sf + sub < this.lastT) { this.snap.set(this.cur); this.blend = 0; this.key = key; this.len = blendTime(f.state); }
    this.lastT = f.sf + sub;
    this.blend = Math.min(1, this.blend + dt * 60 / this.len);
    if (f.state === 'walkF') this.walk += dt * 60 * .042; else if (f.state === 'walkB') this.walk -= dt * 60 * .034;
    const target = poseFor(f, f.sf + sub, time, this.walk), e = this.first ? 1 : this.blend * this.blend * (3 - 2 * this.blend), c = this.cur;
    this.first = false;
    // Drehung um die eigene Achse nicht zurückspulen
    if (this.snap[RY] > 200 && target[RY] < 100) this.snap[RY] -= 360;
    if (this.snap[J.pel + 2] - target[J.pel + 2] > 200) this.snap[J.pel + 2] -= 360;
    for (let i = 0; i < SIZE; i++) c[i] = this.snap[i] + (target[i] - this.snap[i]) * e;

    if (f.facing !== this.facing) { if (this.facing) this.turn = Math.PI; this.facing = f.facing; }
    this.turn *= Math.exp(-dt * 16);
    this.root.position.set(x + c[OX] * f.facing + shake, 0, 0);
    this.root.scale.x = f.facing;
    this.body.rotation.y = this.turn + c[RY] * RAD;
    for (const n in J) { const i = J[n]; this.nodes[n].rotation.set(c[i] * RAD, c[i + 1] * RAD, c[i + 2] * RAD); }

    this.body.position.y = 0; this.root.updateMatrixWorld(true);
    let min = 9;
    for (const [n, off, r] of GROUND) min = Math.min(min, this.v.set(...off).applyMatrix4(this.nodes[n].matrixWorld).y - r);
    this.body.position.y = y - min; this.root.updateMatrixWorld(true);

    this.flash = Math.max(0, this.flash - dt * 7);
    this.mat.emissive.setRGB(this.flash, this.flash * .85, this.flash * .6);
  }
  limbPosition(name, out) { return out.set(0, -.05, 0).applyMatrix4(this.limbs[name].matrixWorld); }
}
