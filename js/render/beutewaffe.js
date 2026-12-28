// Die drei Riesenwaffen (data/beute.js) als eigene Formen. Sie hängen am Waffengelenk, x zeigt vom Griff zur Spitze (Meter). Ersetzen die normale Waffe, siehe partsOf.
import * as THREE from 'three';
import { toon, merge, box, cyl, torus } from './build.js';
import { BEUTE } from '../data/beute.js';

const klinge = (P, d) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .008, bevelSize: .01, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g.index ? g : g; };
// [feste Teile, leuchtende Teile]
const FORM = {
  beton: () => [[[cyl(.024, .028, .98), '#5a5f6b', [.12, 0, 0], [0, 0, 90]], [cyl(.034, .034, .3), '#7a2f22', [-.02, 0, 0], [0, 0, 90]], [cyl(.04, .04, .05), '#ffb02e', [-.36, 0, 0], [0, 0, 90]], [box(.3, .4, .27), '#a7a39b', [.7, 0, 0]], [box(.045, .43, .3), '#e8b21c', [.585, 0, 0]], [box(.045, .43, .3), '#24222a', [.815, 0, 0]],
    ...[[.09, .08], [-.08, -.07], [.02, -.1]].map(([y, z]) => [cyl(.009, .009, .16), '#8a4a2a', [.9, y, z], [0, 0, 90 + y * 200]]), [box(.09, .1, .1), '#8f8b84', [.72, .23, .03], [12, 20, 30]]],
  [[box(.013, .16, .276), 0, [.69, .125, 0], [0, 0, 24]], [box(.013, .13, .276), 0, [.69, -.005, 0], [0, 0, -28]], [box(.013, .15, .276), 0, [.7, -.13, 0], [0, 0, 20]], [box(.07, .012, .276), 0, [.75, .055, 0], [0, 0, 30]], [box(.06, .012, .276), 0, [.64, -.07, 0], [0, 0, 24]]]],
  glut: () => [[[cyl(.02, .023, .25), '#3a2320', [0, 0, 0], [0, 0, 90]], [cyl(.034, .026, .045), '#c9873a', [-.14, 0, 0], [0, 0, 90]], [box(.05, .3, .06), '#c9873a', [.14, 0, 0]], [box(.05, .1, .05), '#8a5524', [.17, .16, 0], [0, 0, -35]], [box(.05, .1, .05), '#8a5524', [.17, -.16, 0], [0, 0, 35]],
    [klinge([[.16, -.05], [.36, -.055], [.4, -.085], [.6, -.06], [.64, -.09], [.86, -.055], [.9, -.075], [1.16, .05], [.95, .062], [.6, .05], [.16, .05]], .022), '#2d2730']],
  [[klinge([[.2, .035], [.6, .037], [.95, .05], [1.18, .052], [.95, .078], [.6, .064], [.2, .06]], .03), 0], [box(.5, .012, .05), 0, [.46, -.008, 0]], [box(.18, .012, .05), 0, [.86, .004, 0], [0, 0, 5]]]],
  nacht: () => [[[cyl(.02, .02, 1.62), '#2b2438', [-.06, 0, 0], [0, 0, 90]], ...[-.4, 0, .4].map(x => [cyl(.027, .027, .06), '#7f78a0', [x, 0, 0], [0, 0, 90]]), [klinge([[-.84, .02], [-.98, .15], [-1.12, .17], [-1.03, .03], [-1.1, -.09], [-.95, -.05], [-.84, -.02]], .018), '#b9b4d6'],
    [cyl(.1, .1, .025, 6), '#4a4260', [.75, 0, 0], [0, 0, 90]], [cyl(.05, .1, .07, 6), '#4a4260', [1.0, 0, 0], [0, 0, -90]], ...[0, 1, 2, 3, 4, 5].map(k => [box(.2, .013, .013), '#7f78a0', [.86, Math.cos(k * 1.047) * .087, Math.sin(k * 1.047) * .087]]), [torus(.045, .01), '#7f78a0', [1.07, 0, 0]]],
  [[cyl(.055, .055, .17, 10), 0, [.86, 0, 0], [0, 0, 90]], [torus(.032, .008), 0, [.4, 0, 0], [0, 90, 0]], [torus(.032, .008), 0, [-.4, 0, 0], [0, 90, 0]]]],
};
const formen = {}; // je Waffe einmal gebaut, alle Figuren teilen sie
export function beuteWaffe(id) {
  const c = BEUTE[id].farbe, hell = '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .12).getHexString(), [fest, licht] = formen[id] ||= (([a, b]) => [merge(a), merge(b.map(([g, , ...r]) => [g, hell, ...r]))])(FORM[id]());
  const g = new THREE.Group(), a = new THREE.Mesh(fest, toon({ roughness: .5, metalness: .35 })), b = new THREE.Mesh(licht, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); a.castShadow = true; for (const m of [a, b]) { m.frustumCulled = false; g.add(m); } g.licht = b.material; return g;
}
