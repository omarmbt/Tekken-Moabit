// Straßenkampf auf der echten Karte, nur Optik: Absperrungen an den Seiten der Route, Kampfkreis, Pakete und der Platz zum Halten. Regeln in sim/mission.js, Route in sim/route.js.
// Alles wird einmal vor dem Losgehen gebaut, im Kampf wird nur an- und ausgeschaltet.
import * as THREE from 'three';
import { toon, merge, box } from './build.js';
import { PUNKTE, LAENGE, BREIT, aufRoute, punkt } from '../sim/route.js';
import { streetOf, KREIS, PAKET } from '../sim/mission.js';
import { raus } from '../sim/karte.js';

const RAND = BREIT + .6;
export class Strecke {
  constructor(scene) {
    const g = this.root = new THREE.Group(); scene.add(g); const glanz = (color, opacity, add) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : { polygonOffset: true, polygonOffsetFactor: -3 }) });
    // Rot-weiße Absperrgitter überall dort, wo die Route offen ist, also an Kreuzungen, Plätzen und Lücken zwischen den Häusern
    const L = [], hin = (x, z, a) => { if (aufRoute(x, z).q < RAND - .15 || raus({ x, y: 0, z }, .3)) return; L.push([x, z, a]); };
    for (let d = 0; d <= LAENGE; d += 2.15) { const p = punkt(d); for (const k of [-1, 1]) hin(p.x - p.fz * RAND * k, p.z + p.fx * RAND * k, Math.atan2(-p.fz, p.fx)); }
    for (const [x, z] of PUNKTE) for (let a = 0; a < 6.2; a += 2.15 / RAND) hin(x + Math.cos(a) * RAND, z + Math.sin(a) * RAND, Math.atan2(-Math.cos(a), -Math.sin(a)));
    const frei = []; for (const o of L) if (!frei.some(q => (q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 < 2.4)) frei.push(o);
    const T = [], add = (...a) => T.push(a); for (let i = 0; i < 6; i++) add(box(.34, .24, .05), i % 2 ? '#f2ead8' : '#d0342c', [-.85 + i * .34, .95, 0]); add(box(2.04, .05, .05), '#8a8698', [0, .4, 0]); for (const q of [-.9, .9]) { add(box(.05, 1.06, .05), '#8a8698', [q, .53, 0]); add(box(.1, .06, .6), '#3a3846', [q, .03, 0]); }
    const zaun = new THREE.InstancedMesh(merge(T), toon(), frei.length), o = new THREE.Object3D(), weiss = new THREE.Color('#ffffff'); frei.forEach(([x, z, a], i) => { o.position.set(x, 0, z); o.rotation.y = a; o.updateMatrix(); zaun.setMatrixAt(i, o.matrix); zaun.setColorAt(i, weiss); }); zaun.frustumCulled = false; g.add(zaun);
    const flach = (geo, mat) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.renderOrder = 1; g.add(m); return m; };
    this.rand = flach(new THREE.RingGeometry(.982, 1, 96), glanz('#ff6a4a', .75)); this.platz = flach(new THREE.RingGeometry(.94, 1, 72), glanz('#ffd21f', .9)); this.voll = flach(new THREE.CircleGeometry(1, 48), glanz('#ffd21f', .22));
    const K = merge([[box(.62, .44, .48), '#b07a45', [0, .22, 0]], [box(.64, .45, .1), '#d8b98a', [0, .222, 0]], [box(.2, .14, .02), '#f2ead8', [.16, .28, .245]]]), schein = new THREE.CylinderGeometry(.3, .42, 2.6, 18, 1, true), hell = glanz('#ffd98a', .2, true), stoff = toon();
    this.pakete = Array.from({ length: PAKET.n }, () => { const q = new THREE.Group(), kiste = new THREE.Mesh(K, stoff), licht = new THREE.Mesh(schein, hell), kreis = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), glanz('#7dffb0', .85)); licht.position.y = 1.3; kreis.position.y = .03; kreis.renderOrder = 1; q.add(kiste, licht, kreis); q.userData = { kiste, kreis }; q.visible = false; g.add(q); return q; });
    g.visible = false;
  }
  update(s, time, menu) {
    const q = s.q?.route && !menu ? s.q : null; this.root.visible = !!q; if (!q) return; const S = streetOf(s), an = q.phase === 'fight', halt = an && S.art === 'halten';
    this.rand.visible = an; if (an) { this.rand.position.set(S.x, .03, S.z); this.rand.scale.setScalar(S.r + .45); this.rand.material.opacity = .6 + Math.sin(time * 3) * .15; }
    this.platz.visible = this.voll.visible = halt; if (halt) { this.platz.position.set(S.x, .032, S.z); this.platz.scale.setScalar(KREIS.r * (1 + Math.sin(time * 4) * .012)); this.voll.position.set(S.x, .028, S.z); this.voll.scale.setScalar(Math.max(.01, KREIS.r * Math.min(1, q.halt / KREIS.t))); }
    const chef = an && S.art === 'chef' ? s.f[q.n] : null; if (chef && !chef.out && chef.hp > 0) { this.platz.visible = true; this.platz.position.set(chef.x, .036, chef.z); this.platz.scale.setScalar(1.05 + Math.sin(time * 5) * .06); } // goldener Ring unter dem Boss der Bande
    this.pakete.forEach((m, k) => { const p = an ? q.pakete[k] : null; m.visible = !!p && p.t < PAKET.t; if (!m.visible) return; m.position.set(p.x, 0, p.z); const { kiste, kreis } = m.userData; kiste.position.y = .06 + Math.abs(Math.sin(time * 2.4 + k)) * .1 + p.t / PAKET.t * .5; kiste.rotation.y = time * .8 + k; kreis.scale.setScalar(PAKET.near * (1 - .75 * p.t / PAKET.t)); });
  }
}
